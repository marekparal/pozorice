#!/usr/bin/env python3
"""Spočítá střechy a zpevněné cesty v obci Pozořice z OpenStreetMap pro stránku v-obci.html.

Výstupy:
  data/geo/strechy.geojson    půdorysy budov uvnitř hranice obce
  data/geo/zpevnene.geojson   zpevněné komunikace (linie, třída, odhad šířky, příznak "v zástavbě")
  data/voda-v-obci.json       souhrn ploch a předpokladů výpočtu

Použití:
  python tools/build_obec.py               # stáhne čerstvá data z Overpass
  python tools/build_obec.py --cache F     # použije uloženou odpověď Overpass (soubor F)

Metoda: plocha střech = součet půdorysů budov. Plocha vozovek = délka × typická šířka
podle třídy cesty (SIRKY níže); chodníky podél silnic OSM většinou nemá, proto je výsledek
spíš dolní odhad. "V zástavbě" = úsek, který má do 60 m aspoň 3 budovy.
Licence dat: © přispěvatelé OpenStreetMap, ODbL.
"""
import argparse
import json
import math
import os
import urllib.parse
import urllib.request
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OVERPASS = "https://overpass-api.de/api/interpreter"
UA = "voda-pozorice-site/0.1 (statický web, kontakt v README)"
QUERY = """[out:json][timeout:170];
relation(442068)->.r;
.r map_to_area->.a;
(.r; way["building"](area.a); relation["building"](area.a); way["highway"](area.a); way["amenity"="parking"](area.a););
out geom;"""

# typická šířka zpevnění v metrech podle třídy OSM
SIRKY = {"secondary": 6.5, "tertiary": 6.0, "residential": 5.0, "living_street": 5.0, "unclassified": 5.0,
         "service": 3.5, "track": 3.0, "cycleway": 3.0, "footway": 1.8, "steps": 1.8}
NAZVY = {"secondary": "silnice II. třídy", "tertiary": "silnice III. třídy", "residential": "místní ulice",
         "living_street": "místní ulice", "unclassified": "místní ulice", "service": "účelové a příjezdové cesty",
         "track": "zpevněné polní a lesní cesty", "cycleway": "cyklostezky", "footway": "chodníky a pěšiny",
         "steps": "chodníky a pěšiny"}
ZPEVNENE = {"asphalt", "concrete", "paving_stones", "sett", "paved", "concrete:plates", "cobblestone"}
BEZ_UDAJE_ZPEVNENE = {"secondary", "tertiary", "residential", "living_street", "unclassified", "service", "cycleway", "footway", "steps"}

# předpoklady bilance (uvedené i na stránce)
SRAZKY_MM = 550
K_STRECHY = 0.9
K_CESTY = 0.8
# katastr nemovitostí, k. ú. Pozořice 726907, ČÚZK, stav 17. 11. 2026 (m2)
KATASTR = {"stav": "2026-11-17", "celkem": 15487755, "les": 10746282, "orna": 2773735, "zahrady": 736627,
           "zastavena_plocha_a_nadvori": 347145, "silnice": 126892, "ostatni_komunikace": 252202,
           "vodni_plochy": 27048, "budov_v_katastru": 1034}

R = 6371008.8
LAT0 = math.radians(49.21)


def xy(p):
    return (R * math.cos(LAT0) * math.radians(p["lon"]), R * math.radians(p["lat"]))


def area(pts):
    return abs(sum(pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1] for i in range(len(pts) - 1))) / 2


def centroid(pts):
    n = len(pts) - 1
    return (sum(p[0] for p in pts[:n]) / n, sum(p[1] for p in pts[:n]) / n)


def inside(pt, poly):
    x, y = pt
    c = False
    for i in range(len(poly) - 1):
        x1, y1 = poly[i]
        x2, y2 = poly[i + 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def ll(p):
    return [round(p["lon"], 5), round(p["lat"], 5)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache")
    a = ap.parse_args()
    if a.cache:
        d = json.load(open(a.cache, encoding="utf-8"))
    else:
        req = urllib.request.Request(OVERPASS, data=urllib.parse.urlencode({"data": QUERY}).encode(), headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=200) as r:
            d = json.load(r)
    els = d["elements"]
    stav_osm = d.get("osm3s", {}).get("timestamp_osm_base", "")[:10]

    rel = next(e for e in els if e["type"] == "relation" and e.get("tags", {}).get("boundary") == "administrative")
    segs = [[xy(p) for p in m["geometry"]] for m in rel["members"] if m["type"] == "way" and m.get("role") in ("outer", "")]
    ring = segs.pop(0)
    while segs:
        for i, s in enumerate(segs):
            if s[0] == ring[-1]:
                ring += s[1:]; segs.pop(i); break
            if s[-1] == ring[-1]:
                ring += s[::-1][1:]; segs.pop(i); break
        else:
            raise SystemExit("hranici obce se nepodařilo složit")

    # budovy
    feats, cents, plochy = [], [], []
    for e in els:
        t = e.get("tags", {})
        if "building" not in t:
            continue
        rings = []
        if e["type"] == "way":
            rings = [("outer", e["geometry"])]
        else:
            rings = [(m.get("role") or "outer", m["geometry"]) for m in e["members"] if m["type"] == "way" and m.get("geometry")]
        rings = [(r, g) for r, g in rings if len(g) > 3 and g[0] == g[-1]]
        outer = [g for r, g in rings if r != "inner"]
        if not outer:
            continue
        c = centroid([xy(p) for p in outer[0]])
        if not inside(c, ring):
            continue
        pl = sum(area([xy(p) for p in g]) * (-1 if r == "inner" else 1) for r, g in rings)
        cents.append(c); plochy.append(pl)
        coords = [[ll(p) for p in g] for g in outer[:1]] + [[ll(p) for p in g] for r, g in rings if r == "inner"]
        feats.append({"type": "Feature", "properties": {"m2": round(pl)}, "geometry": {"type": "Polygon", "coordinates": coords}})
    plochy.sort()

    # mřížka pro rychlé hledání budov v okolí
    grid = defaultdict(list)
    for c in cents:
        grid[(int(c[0] // 60), int(c[1] // 60))].append(c)

    def v_zastavbe(pt):
        gx, gy = int(pt[0] // 60), int(pt[1] // 60)
        n = 0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for c in grid.get((gx + dx, gy + dy), ()):
                    if math.dist(pt, c) <= 60:
                        n += 1
                        if n >= 3:
                            return True
        return False

    # zpevněné komunikace
    delky = defaultdict(lambda: [0.0, 0.0])  # třída -> [celkem m, v zástavbě m]
    lines = []
    for e in els:
        t = e.get("tags", {})
        hw = t.get("highway")
        if e["type"] != "way" or hw not in SIRKY:
            continue
        s = t.get("surface")
        if not (s in ZPEVNENE or (s is None and hw in BEZ_UDAJE_ZPEVNENE)):
            continue
        g = e["geometry"]
        run, run_z = [], None
        for i in range(len(g) - 1):
            p1, p2 = xy(g[i]), xy(g[i + 1])
            mid = ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
            ok = inside(mid, ring)
            z = v_zastavbe(mid) if ok else None
            if ok:
                L = math.dist(p1, p2)
                delky[hw][0] += L
                if z:
                    delky[hw][1] += L
            if z != run_z and run:
                if run_z is not None:
                    lines.append((hw, run_z, run))
                run = []
            if not run:
                run = [ll(g[i])]
            run.append(ll(g[i + 1]))
            run_z = z
        if run and run_z is not None:
            lines.append((hw, run_z, run))
    zp = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"t": NAZVY[hw], "z": 1 if z else 0, "w": SIRKY[hw]},
         "geometry": {"type": "LineString", "coordinates": c}} for hw, z, c in lines]}

    # parkoviště
    park = 0.0
    for e in els:
        if e["type"] == "way" and e.get("tags", {}).get("amenity") == "parking":
            pts = [xy(p) for p in e["geometry"]]
            if pts[0] == pts[-1] and inside(centroid(pts), ring):
                park += area(pts)

    tridy = defaultdict(lambda: {"km": 0.0, "km_zastavba": 0.0, "ha": 0.0, "ha_zastavba": 0.0})
    for hw, (L, Lz) in delky.items():
        r = tridy[NAZVY[hw]]
        r["km"] += L / 1000; r["km_zastavba"] += Lz / 1000
        r["ha"] += L * SIRKY[hw] / 1e4; r["ha_zastavba"] += Lz * SIRKY[hw] / 1e4
    tridy["parkoviště"] = {"km": 0, "km_zastavba": 0, "ha": park / 1e4, "ha_zastavba": park / 1e4}
    for r in tridy.values():
        for k in r:
            r[k] = round(r[k], 2)
    souhrn = {
        "zdroj": "OpenStreetMap (Overpass), stav " + stav_osm,
        "predpoklady": {"srazky_mm_rok": SRAZKY_MM, "soucinitel_strechy": K_STRECHY, "soucinitel_cesty": K_CESTY, "sirky_m": SIRKY},
        "katastr_m2": KATASTR,
        "strechy": {"pocet": len(plochy), "ha": round(sum(plochy) / 1e4, 2), "median_m2": round(plochy[len(plochy) // 2])},
        "zpevnene": {"ha": round(sum(r["ha"] for r in tridy.values()), 2),
                     "ha_zastavba": round(sum(r["ha_zastavba"] for r in tridy.values()), 2), "tridy": dict(tridy)},
    }
    out = os.path.join(ROOT, "data")
    dump = lambda o, p: json.dump(o, open(os.path.join(out, p), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, separators=(",", ":"))
    dump({"type": "FeatureCollection", "features": feats}, "geo/strechy.geojson")
    dump(zp, "geo/zpevnene.geojson")
    json.dump(souhrn, open(os.path.join(out, "voda-v-obci.json"), "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
    print(json.dumps(souhrn["strechy"]), json.dumps(souhrn["zpevnene"], ensure_ascii=True))


if __name__ == "__main__":
    main()
