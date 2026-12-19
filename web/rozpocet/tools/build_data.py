"""Stáhne rozpočtová data městyse Pozořice z Monitoru MF a uloží data/rozpocet.json.

Použití (z kořene repa):
    python pozorice/rozpocet/tools/build_data.py            # stáhne nová data
    python pozorice/rozpocet/tools/build_data.py --offline  # použije tools/cache/

Monitor (monitor.statnipokladna.gov.cz) vrací konsolidované údaje z výkazu FIN 2-12 M
(schválený rozpočet, rozpočet po změnách, skutečnost) a ze čtvrtletní rozvahy (dluh,
peníze na účtech). Ručně ověřené údaje o smlouvách jsou v data/smlouvy.json.

Rozpad paragraf × položka (za co se v paragrafu platilo) API nedává; bere se z otevřených
dat Monitoru (extrakt FIN 2-12 M, ~25 MB zip za období). Z extraktu se uloží jen řádky
Pozořic do tools/cache/finm-RRMM.csv. Extrakty MF vydává se zpožděním; když pro období
ještě není, rok zůstane jen na úrovni paragrafů.
"""
from __future__ import annotations

import argparse
import io
import json
import ssl
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ICO = "00282375"
API = "https://monitor.statnipokladna.gov.cz/api"
FINM = "https://monitor.statnipokladna.gov.cz/data/extrakty/csv/FinM/20{yy}_{mm}_Data_CSUIS_FINM.zip"
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "tools" / "cache"
OUT = ROOT / "data" / "rozpocet.json"

# Období Monitoru: RRMM. Roky 2020-2025 celé, 2026 průběžně.
YEARS = {"2020": "2012", "2021": "2112", "2022": "2212", "2023": "2312", "2024": "2412", "2025": "2512", "2026": "2610"}
ITEM_YEARS = tuple(YEARS)  # rozpad paragrafů na položky pro všechny roky, kde MF extrakt už vydalo
PERIOD_LABEL = {"2026": "k 31. 10. 2026"}
# Paragraf 6330 = převody mezi vlastními účty; konsolidovaná data Monitoru ho vynechávají.
CONSOLIDATION_PARAGRAPHS = {"6330"}

# Za co obec platí: výdajové položky -> srozumitelné skupiny. Rozhoduje první shoda prefixu.
SPEND_KINDS = [
    ("mzdy", "Mzdy, odměny zastupitelů, pojistné", ("50",)),
    ("energie", "Energie, voda, paliva", ("515",)),
    ("material", "Materiál a drobné vybavení", ("513",)),
    ("opravy", "Opravy a údržba", ("5171",)),
    ("sluzby", "Služby", ("516",)),
    ("uroky", "Úroky z úvěrů", ("514",)),
    ("prispevky", "Příspěvky škole a školce na provoz", ("5331", "5336")),
    ("obce", "Příspěvky obcím, kraji a svazkům", ("532", "6341", "6349")),
    ("spolky", "Dotace spolkům, církvím a lidem", ("52", "54", "6329")),
    ("dane", "Daně a vratky", ("536",)),
    ("stavby", "Stavby", ("6121",)),
    ("technika", "Stroje, auta, technika a software", ("611", "612")),
    ("pozemky", "Pozemky", ("6130",)),
    ("ostatni", "Ostatní", ("",)),
]

# Oblasti výdajů: první cifry paragrafu -> srozumitelný název. Pořadí = pořadí v legendě tabulek.
AREAS = [
    ("skola", "Základní škola a vzdělávání", ("31", "32")),
    ("doprava", "Silnice, chodníky, doprava", ("22",)),
    ("bydleni", "Byty a nebytové prostory", ("361",)),
    ("komunal", "Osvětlení, hřbitov, údržba obce", ("36",)),
    ("kultura", "Kultura, Dělnický dům, zpravodaj", ("33",)),
    ("sport", "Sport a volný čas", ("34",)),
    ("zdravi", "Zdravotní středisko", ("35",)),
    ("odpady", "Odpady, zeleň, příroda", ("37",)),
    ("voda", "Voda a kanalizace", ("23",)),
    ("energie", "Energie a úspory", ("21",)),
    ("social", "Sociální služby", ("4",)),
    ("hasici", "Hasiči a bezpečnost", ("5",)),
    ("urad", "Úřad a zastupitelstvo", ("61",)),
    ("finance", "Pojištění, DPH, rezerva, pomoc jiným", ("6",)),
    ("zemedelstvi", "Zemědělství", ("1",)),
]

# Skupiny příjmů podle položek rozpočtové skladby.
INCOME_GROUPS = [
    ("sdilene", "Sdílené daně (DPH, daně z příjmů)", lambda c: c in {"1111", "1112", "1113", "1121", "1211"}),
    ("nemovitosti", "Daň z nemovitých věcí", lambda c: c == "1511"),
    ("poplatky", "Poplatky a ostatní daně", lambda c: c.startswith("1")),
    ("vlastni", "Služby, nájmy, úroky", lambda c: c.startswith("21")),
    ("ostatni", "Vratky, vypořádání, ostatní", lambda c: c.startswith("2")),
    ("majetek", "Prodej majetku a dary", lambda c: c.startswith("3")),
    ("obce", "Příspěvky okolních obcí", lambda c: c in {"4121", "4221"}),
    ("dotace", "Dotace státu, kraje a EU", lambda c: c.startswith("4")),
]


def ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # type: ignore

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


CTX = ssl_context()


def fetch(path: str, name: str, offline: bool):
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / f"{name}.json"
    if offline:
        return json.loads(cached.read_text(encoding="utf-8"))
    req = urllib.request.Request(f"{API}/{path}", headers={"User-Agent": "Mozilla/5.0 (rozpocet-pozorice)", "Accept": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60, context=CTX) as resp:
                raw = resp.read().decode("utf-8")
            data = json.loads(raw)
            cached.write_text(raw, encoding="utf-8")
            return data
        except Exception as exc:  # síť bývá pomalá, zkusit znovu
            if attempt == 3:
                raise
            print(f"  {name}: {exc}, znovu…", file=sys.stderr)
            time.sleep(2 + attempt * 2)


def mil(value: float) -> float:
    return round(value / 1e6, 3)


def triple(budget: dict) -> dict:
    return {"schvaleny": mil(budget["approved"]), "upraveny": mil(budget["afterChanges"]), "skutecnost": mil(budget["reality"])}


def leaves(node: dict, size: int):
    code = str(node.get("code", ""))
    if len(code) == size:
        yield node
        return
    for child in node.get("children") or []:
        yield from leaves(child, size)


def area_of(code: str) -> str:
    for key, _, prefixes in AREAS:
        if any(code.startswith(p) for p in prefixes):
            return key
    raise ValueError(f"paragraf {code} nemá oblast")


def income_group_of(code: str) -> str:
    for key, _, test in INCOME_GROUPS:
        if test(code):
            return key
    raise ValueError(f"položka {code} nemá skupinu")


def kind_of(code: str) -> str:
    for key, _, prefixes in SPEND_KINDS:
        if any(code.startswith(p) for p in prefixes):
            return key
    raise AssertionError(code)


def fetch_finm(period: str, offline: bool) -> list[list[str]] | None:
    """Řádky výdajů Pozořic z extraktu FIN 2-12 M: [paragraf, položka, schválený, po změnách, skutečnost] v Kč."""
    cached = CACHE / f"finm-{period}.csv"
    # uzavřený rok (prosinec) se nemění, stačí ho stáhnout jednou
    if cached.exists() and (offline or period.endswith("12")):
        lines = cached.read_text(encoding="utf-8").splitlines()
    elif offline:
        return None
    else:
        url = FINM.format(yy=period[:2], mm=period[2:])
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (rozpocet-pozorice)"})
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=120, context=CTX) as resp, tempfile.TemporaryFile() as tmp:
                    while chunk := resp.read(1 << 20):
                        tmp.write(chunk)
                    tmp.seek(0)
                    with zipfile.ZipFile(tmp) as zf:
                        member = next(n for n in zf.namelist() if n.startswith("FINM201_"))
                        with zf.open(member) as fh:
                            lines = [ln.rstrip("\r\n") for ln in io.TextIOWrapper(fh, encoding="utf-8") if f";{ICO};" in ln]
                break
            except urllib.error.HTTPError as exc:
                if exc.code == 404:
                    print(f"  extrakt FIN 2-12 M za {period} MF ještě nevydalo, rok bez položek", file=sys.stderr)
                    return None
                raise
            except (TimeoutError, OSError) as exc:  # velký soubor, server občas uvázne
                if attempt == 3:
                    raise
                print(f"  extrakt {period}: {exc}, znovu…", file=sys.stderr)
                time.sleep(3 + attempt * 3)
        cached.write_text("\n".join(lines) + "\n", encoding="utf-8")
    rows = []
    for ln in lines:
        f = [x.strip() for x in ln.split(";")]
        # 000200 = tabulka výdajů; sloupce: … paragraf, položka, schválený, po změnách, výsledek od počátku roku
        if f[1] != "000200" or f[4] != ICO or f[8] in CONSOLIDATION_PARAGRAPHS:
            continue
        rows.append([f[8], f[9], f[10], f[11], f[12]])
    return rows


def nonzero(b: dict) -> bool:
    return bool(b["approved"] or b["afterChanges"] or b["reality"])


def build(offline: bool) -> dict:
    years = {}
    spend_names: dict[str, str] = {}
    for year, period in YEARS.items():
        q = f"obdobi={period}&ic={ICO}&uzemi=true"
        p = fetch(f"rozpocet/druhovy?{q}&cast=p", f"druh-p-{period}", offline)
        v = fetch(f"rozpocet/druhovy?{q}&cast=v", f"druh-v-{period}", offline)
        entry = {
            "obdobi": PERIOD_LABEL.get(year, f"rok {year}"),
            "prijmy": triple(p["budget"]),
            "vydaje": triple(v["budget"]),
            "tridy_prijmu": {str(c["code"]): triple(c["budget"]) for c in p["children"]},
            "tridy_vydaju": {str(c["code"]): triple(c["budget"]) for c in v["children"]},
        }
        odv = fetch(f"rozpocet/odvetvovy?{q}&cast=v", f"odv-{period}", offline)
        paragraphs = []
        for leaf in leaves(odv, 4):
            if not nonzero(leaf["budget"]):
                continue
            code = str(leaf["code"])
            paragraphs.append({"kod": code, "nazev": leaf["name"], "oblast": area_of(code), **triple(leaf["budget"])})
        entry["paragrafy"] = paragraphs
        items = []
        for leaf in leaves(p, 4):
            if not nonzero(leaf["budget"]):
                continue
            code = str(leaf["code"])
            items.append({"kod": code, "nazev": leaf["name"], "skupina": income_group_of(code), **triple(leaf["budget"])})
        entry["polozky_prijmu"] = items
        # výdaje podle druhu: [položka, schválený, po změnách, skutečnost]
        kinds = []
        for leaf in leaves(v, 4):
            if not nonzero(leaf["budget"]):
                continue
            code = str(leaf["code"])
            spend_names[code] = leaf["name"]
            t = triple(leaf["budget"])
            kinds.append([code, t["schvaleny"], t["upraveny"], t["skutecnost"]])
        entry["druhy_vydaju"] = kinds
        check = round(sum(x["skutecnost"] for x in paragraphs), 2)
        if abs(check - entry["vydaje"]["skutecnost"]) > 0.05:
            print(f"  POZOR {year}: součet paragrafů {check} ≠ výdaje {entry['vydaje']['skutecnost']}", file=sys.stderr)
        if year in ITEM_YEARS and (rows := fetch_finm(period, offline)) is not None:
            by_par: dict[str, list] = {}
            for par, pol, a, b, c in rows:
                # záporná čísla mají v některých extraktech znaménko za číslem: "429.00-"
                vals = [round((-float(x[:-1]) if x.endswith("-") else float(x)) / 1e6, 3) for x in (a, b, c)]
                if any(vals):
                    by_par.setdefault(par, []).append([pol, *vals])
            for para in paragraphs:
                lst = sorted(by_par.pop(para["kod"], []), key=lambda r: -r[3])
                diff = sum(r[3] for r in lst) - para["skutecnost"]
                if abs(diff) > 0.005:
                    print(f"  POZOR {year} § {para['kod']}: položky {diff:+.3f} mil. proti paragrafu", file=sys.stderr)
                para["polozky"] = lst
            if by_par:
                print(f"  POZOR {year}: paragrafy jen v extraktu {sorted(by_par)}", file=sys.stderr)
            entry["polozky_v_paragrafech"] = True
        years[year] = entry
        print(f"{year}: příjmy {entry['prijmy']['skutecnost']:.1f}, výdaje {entry['vydaje']['skutecnost']:.1f} mil. Kč"
              + (", s položkami v paragrafech" if entry.get("polozky_v_paragrafech") else ""))

    for y in years.values():  # názvy položek z paragrafů, které v druhovém členění daného roku nebyly
        for para in y["paragrafy"]:
            for r in para.get("polozky", []):
                if r[0] not in spend_names:
                    raise SystemExit(f"položka {r[0]} nemá název")

    debt = fetch(f"ucetni-jednotka/vyvoj-dluh-stav-bu?ic={ICO}", "dluh", offline)
    dluh = sorted(
        ({"rok": d["year"], "dluh": mil(d["deptOrg"]), "ucty": mil(d["balanceOrg"])} for d in debt),
        key=lambda d: d["rok"],
    )
    return {
        "zdroj": "Monitor státní pokladny (MF ČR), výkaz FIN 2-12 M a rozvaha, konsolidované údaje",
        "stazeno": time.strftime("%Y-%m-%d"),
        "jednotka": "mil. Kč",
        "oblasti": [{"klic": k, "nazev": n} for k, n, _ in AREAS],
        "skupiny_prijmu": [{"klic": k, "nazev": n} for k, n, _ in INCOME_GROUPS],
        "za_co": [{"klic": k, "nazev": n} for k, n, _ in SPEND_KINDS],
        "polozky_vydaju": {c: [spend_names[c], kind_of(c)] for c in sorted(spend_names)},
        "polozky_zdroj": "Rozpad paragrafů na položky: otevřená data Monitoru, extrakt FIN 2-12 M (bez převodů mezi vlastními účty, § 6330).",
        "roky": years,
        "dluh": dluh,
        "dluh_pozn": "Dluh a peníze na účtech podle rozvahy ke konci roku; rok 2026 = poslední čtvrtletní rozvaha (30. 9. 2026).",
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", action="store_true", help="nepřipojovat se, použít tools/cache")
    args = parser.parse_args()
    data = build(args.offline)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"zapsáno {OUT.relative_to(ROOT.parents[1])} ({OUT.stat().st_size // 1024} kB)")


if __name__ == "__main__":
    main()
