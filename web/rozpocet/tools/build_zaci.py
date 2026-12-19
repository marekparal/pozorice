"""Žáci ZŠ Pozořice a narozené děti ve spádových obcích -> data/zaci.json.

Použití (z kořene repa):
    python pozorice/rozpocet/tools/build_zaci.py            # z cache (tools/cache/csu-narozeni.json)
    python pozorice/rozpocet/tools/build_zaci.py --refresh  # znovu stáhne ČSÚ (~760 MB CSV, jen se proteče)

Narození: ČSÚ, otevřená data OBY01B01 „Základní údaje o pohybu obyvatel podle obcí (roční údaje)“,
ukazatel 4355ZN Živě narození (podle bydliště matky). Žáci: výroční zprávy ZŠ a MŠ Pozořice
(zspozorice.cz), ručně v ZACI níže.

Výhled je hrubý odhad, ne prognóza. Pro školní rok S (září S):
  1. stupeň (1.–5. roč.) ~ narození v Pozořicích a Kovalovicích v letech S-10 .. S-6,
  2. stupeň (6.–9. roč.) ~ narození ve všech pěti obcích v letech S-14 .. S-11
     (Sivice, Tvarožná a Viničné Šumice mají vlastní 1. stupeň, jejich žáci přecházejí od 6. třídy).
Koeficient = skutečný počet žáků / tento základ. Zahrnuje přistěhované děti, děti z jiných obcí,
odchody na víceletá gymnázia i odklady. Střední varianta = průměr let 2022–2024, nízká = průměr
2014–2024, vysoká = rok 2024. Pro roky narození po 2025 se bere průměr 2023–2025.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import ssl
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "tools" / "cache" / "csu-narozeni.json"
OUT = ROOT / "data" / "zaci.json"
CSV_URL = "https://data.csu.gov.cz/opendata/sady/OBY01B01/distribuce/csv"

OBCE = [  # kód ČSÚ, název, odkud do pozořické školy
    ("583677", "Pozořice", "od 1. třídy"),
    ("583227", "Kovalovice", "od 1. třídy"),
    ("583863", "Sivice", "od 6. třídy"),
    ("584037", "Tvarožná", "od 6. třídy"),
    ("584126", "Viničné Šumice", "od 6. třídy"),
]
FIRST_STAGE = ("583677", "583227")
EXTRA = {"CZ064": "Jihomoravský kraj"}

# Výroční zprávy ZŠ a MŠ Pozořice: počty žáků (vč. cizinců), 1. a 2. stupeň, kapacita v rejstříku, prvňáci, třídy.
VZ = "https://www.zspozorice.cz/2019/08/27/vyrocni-zpravy/"
ZACI = [
    # rok S, 1. st., 2. st., kapacita, nastoupilo do 1. roč., tříd (z průměru žáků na třídu; None = nejde spočítat)
    (2012, 147, 165, 500, 44, None),
    (2013, 157, 178, 500, 32, None),
    (2014, 175, 192, 500, 43, 17),
    (2015, 205, 171, 500, 48, 16),
    (2016, 214, 202, 500, 39, 17),
    (2017, 210, 231, 500, 44, 18),
    (2018, 210, 232, 500, 37, 20),
    (2019, 201, 278, 600, 29, 22),
    (2020, 206, 308, 600, 51, 26),
    (2021, 230, 327, 600, 52, 27),
    (2022, 233, 367, 600, 48, 29),
    (2023, 240, 355, 600, 45, 31),
    (2024, 268, 334, 600, 55, 34),
]
LAST_BIRTH_YEAR = 2025
HORIZON = 2036


def ssl_context() -> ssl.SSLContext:
    try:
        import certifi  # type: ignore
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


def download() -> dict:
    """Proteče celé CSV ČSÚ a nechá jen živě narozené (celkem) ve vybraných územích."""
    want = {c for c, _, _ in OBCE} | set(EXTRA)
    births: dict[str, dict[str, int]] = {}
    req = urllib.request.Request(CSV_URL, headers={"User-Agent": "Mozilla/5.0 (rozpocet-pozorice)"})
    with urllib.request.urlopen(req, timeout=900, context=ssl_context()) as resp:
        rd = csv.reader(io.TextIOWrapper(resp, encoding="utf-8", newline=""))
        hdr = next(rd)
        i_ind, i_sex, i_year, i_code, i_val = (hdr.index("IndicatorType"), hdr.index("POHL2"),
                                               hdr.index("CasR"), 7, hdr.index("Hodnota"))
        for row in rd:
            if row[i_ind] == "4355ZN" and row[i_sex] == "0" and row[i_code] in want:
                births.setdefault(row[i_code], {})[row[i_year]] = round(float(row[i_val]))
    data = {"zdroj": CSV_URL, "narozeni": births}
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return data


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    args = ap.parse_args()
    src = download() if args.refresh or not CACHE.exists() else json.loads(CACHE.read_text(encoding="utf-8"))
    B = {c: {int(y): v for y, v in d.items()} for c, d in src["narozeni"].items()}
    years = list(range(2000, LAST_BIRTH_YEAR + 1))
    recent = range(LAST_BIRTH_YEAR - 2, LAST_BIRTH_YEAR + 1)
    assumed = {c: sum(B[c][y] for y in recent) / len(recent) for c, _, _ in OBCE}

    def births(codes, y0, y1):
        tot, guess = 0.0, False
        for y in range(y0, y1 + 1):
            for c in codes:
                if y in B[c]:
                    tot += B[c][y]
                else:
                    tot += assumed[c]
                    guess = True
        return tot, guess

    all5 = [c for c, _, _ in OBCE]
    base1 = lambda S: births(FIRST_STAGE, S - 10, S - 6)
    base2 = lambda S: births(all5, S - 14, S - 11)

    zaci, r1, r2 = [], {}, {}
    for S, i1, i2, kap, prv, tr in ZACI:
        row = {"S": S, "rok": f"{S}/{str(S + 1)[2:]}", "st1": i1, "st2": i2, "celkem": i1 + i2,
               "kapacita": kap, "prvnaci": prv, "tridy": tr}
        if S - 14 >= years[0]:
            b1, b2 = base1(S)[0], base2(S)[0]
            r1[S], r2[S] = i1 / b1, i2 / b2
            row.update(zaklad1=round(b1), zaklad2=round(b2), k1=round(r1[S], 3), k2=round(r2[S], 3))
        zaci.append(row)

    obs = sorted(r1)
    mean = lambda d, ks: sum(d[k] for k in ks) / len(ks)
    scen = {
        "nizka": (mean(r1, obs), mean(r2, obs)),
        "stredni": (mean(r1, obs[-3:]), mean(r2, obs[-3:])),
        "vysoka": (r1[obs[-1]], r2[obs[-1]]),
    }
    vyhled = []
    for S in range(ZACI[-1][0] + 1, HORIZON + 1):
        (b1, g1), (b2, g2) = base1(S), base2(S)
        row = {"S": S, "rok": f"{S}/{str(S + 1)[2:]}", "zaklad1": round(b1), "zaklad2": round(b2),
               "predpoklad1": g1, "predpoklad2": g2}
        for k, (k1, k2) in scen.items():
            row[k] = {"st1": round(b1 * k1), "st2": round(b2 * k2), "celkem": round(b1 * k1 + b2 * k2)}
        vyhled.append(row)

    out = {
        "pozn": "generováno tools/build_zaci.py, needitovat ručně",
        "zdroje": {"narozeni": src["zdroj"], "zaci": VZ},
        "obce": [{"kod": c, "nazev": n, "skola": s} for c, n, s in OBCE],
        "roky": years,
        "narozeni": {c: [B[c].get(y) for y in years] for c in all5},
        "kraj": {"nazev": EXTRA["CZ064"], "narozeni": [B["CZ064"].get(y) for y in years]},
        "predpoklad_narozeni": {c: round(v, 1) for c, v in assumed.items()},
        "koeficienty": {k: {"st1": round(a, 3), "st2": round(b, 3)} for k, (a, b) in scen.items()},
        "zaci": zaci,
        "vyhled": vyhled,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"zapsáno {OUT.relative_to(ROOT.parents[1])}")
    for k, (a, b) in scen.items():
        print(f"  koeficient {k}: 1. st. {a:.2f}, 2. st. {b:.2f}")
    for r in zaci:
        if "k1" in r:
            print(f"  {r['rok']}: 1. st. {r['st1']} / {r['zaklad1']} = {r['k1']:.2f}   2. st. {r['st2']} / {r['zaklad2']} = {r['k2']:.2f}")
    for r in vyhled:
        m = r["stredni"]
        print(f"  {r['rok']}: {r['nizka']['celkem']}–{r['vysoka']['celkem']} (střed {m['celkem']} = {m['st1']} + {m['st2']})"
              f"{' *' if r['predpoklad1'] or r['predpoklad2'] else ''}")


if __name__ == "__main__":
    main()
