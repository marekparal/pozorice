#!/usr/bin/env python3
"""Jediný zdroj pravdy jsou CSV v data/. Tento skript z nich vyrobí:

  data/opatreni.json, data/partneri.json, data/priklady.json  – pro mapu a skripty
  data/geo/opatreni.geojson                                    – body opatření (orientační polohy)
  HTML tabulky v *.html mezi značkami <!-- build:NAZEV --> a <!-- /build:NAZEV -->

Spuštění: python tools/build_data.py   (bez závislostí, Python 3.8+)
"""
import csv
import html
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

STAV = {
    "realizovano": ("Realizováno", "stav-ok"),
    "nerealizovano": ("Nerealizováno", "stav-ne"),
    "stav": ("Stávající prvek ÚSES", "stav-info"),
}
TYP = {
    "poldr_mokrad": "poldr / mokřad", "revitalizace": "revitalizace toku", "revitalizace_nadrz": "revitalizace + nádrž",
    "prikop": "záchytný příkop", "mokrad_ip": "interakční prvek s mokřadem", "uses": "ÚSES", "zalesneni": "ochranné zalesnění",
}


def read_csv(name):
    with open(os.path.join(DATA, name), encoding="utf-8", newline="") as f:
        return [{k: (v or "").strip() for k, v in row.items()} for row in csv.DictReader(f, delimiter=";")]


def e(s):
    return html.escape(s, quote=False)


def write_json(name, obj):
    with open(os.path.join(DATA, name), "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def inject(page, blocks):
    path = os.path.join(ROOT, page)
    with open(path, encoding="utf-8") as f:
        src = f.read()
    out = src
    for name, body in blocks.items():
        pat = re.compile(r"(<!-- build:%s -->)(.*?)(<!-- /build:%s -->)" % (name, name), re.S)
        if pat.search(out):
            out = pat.sub(lambda m: m.group(1) + "\n" + body + "\n" + m.group(3), out)
    if out != src:
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(out)
        print("aktualizováno:", page)


def main():
    souradnice = {r["vpo_cislo"]: r for r in read_csv("opatreni-souradnice.csv")}
    opatreni = []
    for r in read_csv("opatreni-up.csv"):
        s = souradnice.get(r["vpo_cislo"], {})
        r["lat"] = float(s["lat"]) if s.get("lat") else None
        r["lon"] = float(s["lon"]) if s.get("lon") else None
        r["presnost"] = s.get("presnost", "")
        r["poznamka_polohy"] = s.get("poznamka_polohy", "")
        r["typ_text"] = TYP.get(r["typ"], r["typ"])
        r["stav_text"] = STAV.get(r["stav_2026"], (r["stav_2026"], ""))[0]
        opatreni.append(r)
    partneri = read_csv("partneri-dotace.csv")
    priklady = read_csv("priklady-cr.csv")

    write_json("opatreni.json", opatreni)
    write_json("partneri.json", partneri)
    write_json("priklady.json", priklady)
    os.makedirs(os.path.join(DATA, "geo"), exist_ok=True)
    with open(os.path.join(DATA, "geo", "opatreni.geojson"), "w", encoding="utf-8", newline="\n") as f:
        json.dump({
            "type": "FeatureCollection",
            "poznamka": "Polohy jsou orientační. Body VPO 101 a 122 vycházejí z výkresu 1c, ostatní mají vlastní poznámku k poloze.",
            "features": [{
                "type": "Feature", "id": r["vpo_cislo"],
                "properties": {k: r[k] for k in ("vpo_cislo", "typ", "typ_text", "nazev", "trat_lokalita", "stav_2026", "stav_text",
                                                 "zdroj_stavu", "poznamka", "presnost", "poznamka_polohy")},
                "geometry": {"type": "Point", "coordinates": [r["lon"], r["lat"]]},
            } for r in opatreni if r["lat"] is not None],
        }, f, ensure_ascii=False, separators=(",", ":"))

    # --- tabulka VPO ---
    rows = []
    for r in opatreni:
        if r["typ"] == "uses" and r["stav_2026"] == "stav":
            continue
        label, cls = STAV.get(r["stav_2026"], (r["stav_2026"], ""))
        name = e(r["nazev"])
        detail = {"101": "vpo-101-ctvrte.html", "122": "vpo-122-vrchni-lany.html"}.get(r["vpo_cislo"])
        if detail:
            name = f'<a href="{detail}">{name}</a>'
            label = "Dokončení nedoloženo"
        pozn = r["poznamka"].replace(" · ", "<br>")
        rows.append(
            f'<tr id="vpo-{e(r["vpo_cislo"])}"><td class="num">{e(r["vpo_cislo"])}</td><td>{name}<br><small>{e(r["typ_text"])}</small></td>'
            f'<td>{e(r["trat_lokalita"])}</td><td><span class="stav {cls}">{e(label)}</span></td>'
            f'<td><small>{pozn or "—"}<br>Zdroj: {e(r["zdroj_stavu"])}</small></td></tr>')
    vpo_table = ('<table class="tab vpo"><thead><tr><th>VPO č.</th><th>Opatření</th><th>Trať / místo</th><th>Stav podle ÚP 2009 / ověřeno 2026</th><th>Poznámka a zdroj</th></tr></thead>'
                 '<tbody>' + "".join(rows) + '</tbody></table>')

    # --- stručná tabulka pro zastupitele (bez poznámek) ---
    rows = []
    for r in opatreni:
        if r["typ"] == "uses" and r["stav_2026"] == "stav":
            continue
        label, cls = STAV.get(r["stav_2026"], (r["stav_2026"], ""))
        rows.append(f'<tr><td class="num">{e(r["vpo_cislo"])}</td><td>{e(r["nazev"])}</td><td>{e(r["trat_lokalita"])}</td>'
                    f'<td><span class="stav {cls}">{e(label)}</span></td></tr>')
    vpo_short = ('<table class="tab vpo"><thead><tr><th>VPO č.</th><th>Opatření</th><th>Trať / místo</th><th>Stav podle ÚP 2009 / ověřeno 2026</th></tr></thead>'
                 '<tbody>' + "".join(rows) + '</tbody></table>')

    # --- programy (peníze) ---
    rows = []
    for p in partneri:
        if p["typ"] not in ("dotace", "stat"):
            continue
        link = f'<a href="{e(p["kontakt_url"])}" rel="noopener">{e(p["nazev"])}</a>' if p["kontakt_url"] else e(p["nazev"])
        rows.append(f'<tr><td>{link}</td><td>{e(p["role_pro_pozorice"])}</td><td>{e(p["co_kryje"]) or "—"}</td>'
                    f'<td>{e(p["podminky_terminy"]).replace(" · ", "<br>") or "—"}</td></tr>')
    programy = ('<table class="tab"><thead><tr><th>Program</th><th>K čemu v Pozořicích</th><th>Co kryje</th><th>Podmínky a termíny</th></tr></thead>'
                '<tbody>' + "".join(rows) + '</tbody></table>')

    # --- partneři (ostatní) ---
    rows = []
    for p in partneri:
        if p["typ"] in ("dotace", "stat"):
            continue
        link = f'<a href="{e(p["kontakt_url"])}" rel="noopener">{e(p["nazev"])}</a>' if p["kontakt_url"] else e(p["nazev"])
        rows.append(f'<tr><td>{link}</td><td>{e(p["role_pro_pozorice"])}</td><td>{e(p["podminky_terminy"]).replace(" · ", "<br>") or "—"}</td></tr>')
    partneri_t = ('<table class="tab"><thead><tr><th>Kdo</th><th>Co může přinést</th><th>Poznámka</th></tr></thead>'
                  '<tbody>' + "".join(rows) + '</tbody></table>')

    # --- příklady odjinud: karty ---
    cards = []
    for p in priklady:
        cisla = "".join(f"<li>{e(c.strip())}</li>" for c in p["cisla"].split("·"))
        title = e(p["lokalita"])
        if p.get("detail_url"):
            detail = html.escape(p["detail_url"], quote=True)
            title = f'<a href="{detail}">{title}</a>'
        cards.append(f'<article class="karta"><h3>{title} <small>({e(p["zeme"])}, {e(p["rok"])})</small></h3>'
                     f'<p class="kdo">{e(p["kdo"])}</p><p>{e(p["opatreni"])}</p><ul class="cisla">{cisla}</ul>'
                     f'<p><a href="{e(p["zdroj_url"])}" rel="noopener">Zdroj</a></p></article>')
    priklady_t = '<div class="karty">' + "".join(cards) + '</div>'

    inject("prehled.html", {"vpo": vpo_table, "programy": programy, "partneri": partneri_t, "priklady": priklady_t})
    inject("pro-zastupitele.html", {"vpo-kratce": vpo_short, "programy": programy})
    print("data: %d opatření, %d partnerů, %d příkladů" % (len(opatreni), len(partneri), len(priklady)))


if __name__ == "__main__":
    main()
