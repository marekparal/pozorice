#!/usr/bin/env python3
"""Stáhne podkladová geodata z OpenStreetMap a uloží je jako GeoJSON do data/.

Výstupy:
  data/geo/hranice.geojson     hranice k. ú. / obce Pozořice (Nominatim, relace 442068)
  data/geo/toky.geojson        vodní toky v okolí (Overpass, waterway=*)
  data/geo/vodni-plochy.geojson vodní plochy (natural=water)
  data/geo/les.geojson         lesní plochy (landuse=forest, natural=wood)
  data/geo/body.geojson        vrcholy, studánky, sídla (orientační body)

Použití:
  python tools/osm_fetch.py            # stáhne čerstvá data
  python tools/osm_fetch.py --cache D  # použije uložené odpovědi overpass*.json, nominatim.json z adresáře D

Licence dat: © přispěvatelé OpenStreetMap, ODbL. Na webu je uvedena v patičce mapy.
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "geo")
UA = "voda-pozorice-site/0.1 (statický web, kontakt v README)"
OVERPASS = "https://overpass-api.de/api/interpreter"
BBOX = "49.19,16.72,49.26,16.86"  # jih, západ, sever, východ

QUERIES = {
    "overpass.json": f'[out:json][timeout:120];(way["waterway"]({BBOX}););out geom;',
    "overpass2.json": f'[out:json][timeout:120];(node["place"]({BBOX});way["natural"="water"]({BBOX});way["landuse"="forest"]({BBOX});way["natural"="wood"]({BBOX}););out geom;',
    "overpass3.json": f'[out:json][timeout:120];(node["natural"="peak"]({BBOX});node["natural"="spring"]({BBOX}););out geom;',
}
NOMINATIM = "https://nominatim.openstreetmap.org/search?q=Pozo%C5%99ice%2C%20Brno-venkov&format=geojson&polygon_geojson=1&limit=3"


def fetch(url, data=None):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read().decode("utf-8"))


def load(name, cache):
    if cache:
        with open(os.path.join(cache, name), encoding="utf-8") as f:
            return json.load(f)
    if name == "nominatim.json":
        return fetch(NOMINATIM)
    body = urllib.parse.urlencode({"data": QUERIES[name]}).encode()
    return fetch(OVERPASS, body)


def way_feature(e, props):
    coords = [[round(p["lon"], 6), round(p["lat"], 6)] for p in e["geometry"]]
    closed = len(coords) > 3 and coords[0] == coords[-1]
    geom = {"type": "Polygon", "coordinates": [coords]} if closed else {"type": "LineString", "coordinates": coords}
    return {"type": "Feature", "id": f"way/{e['id']}", "properties": props, "geometry": geom}


def point_in_ring(lon, lat, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-12) + xi:
            inside = not inside
        j = i
    return inside


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", help="adresář s uloženými odpověďmi")
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)

    nom = load("nominatim.json", args.cache)
    boundary = next(f for f in nom["features"] if f["properties"].get("osm_type") == "relation")
    ring = boundary["geometry"]["coordinates"][0]
    write("hranice.geojson", [{
        "type": "Feature", "properties": {"nazev": "Pozořice – hranice obce", "zdroj": "OpenStreetMap, relace 442068"},
        "geometry": boundary["geometry"],
    }])

    o1 = load("overpass.json", args.cache)["elements"]
    toky = [way_feature(e, {"nazev": e["tags"].get("name", ""), "typ": e["tags"].get("waterway", ""), "zatrubneno": e["tags"].get("tunnel") == "culvert"})
            for e in o1 if e["type"] == "way" and e.get("geometry")]
    write("toky.geojson", toky)

    o2 = load("overpass2.json", args.cache)["elements"]
    plochy, les, sidla = [], [], []
    for e in o2:
        t = e.get("tags", {})
        if e["type"] == "way" and t.get("natural") == "water":
            plochy.append(way_feature(e, {"nazev": t.get("name", ""), "typ": t.get("water", "")}))
        elif e["type"] == "way" and (t.get("landuse") == "forest" or t.get("natural") == "wood"):
            les.append(way_feature(e, {"nazev": t.get("name", "")}))
        elif e["type"] == "node" and t.get("place"):
            sidla.append({"type": "Feature", "properties": {"nazev": t.get("name", ""), "typ": t["place"]},
                          "geometry": {"type": "Point", "coordinates": [e["lon"], e["lat"]]}})
    for f in plochy:
        c = f["geometry"]["coordinates"][0][0]
        f["properties"]["v_katastru"] = point_in_ring(c[0], c[1], ring)
    write("vodni-plochy.geojson", plochy)
    write("les.geojson", les)

    o3 = load("overpass3.json", args.cache)["elements"]
    body = sidla + [{
        "type": "Feature",
        "properties": {"nazev": e["tags"].get("name", ""), "typ": e["tags"]["natural"], "vyska": e["tags"].get("ele")},
        "geometry": {"type": "Point", "coordinates": [e["lon"], e["lat"]]},
    } for e in o3 if e["type"] == "node" and e["tags"].get("natural") in ("peak", "spring")]
    write("body.geojson", body)
    print("hotovo:", OUT)


def write(name, features):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"type": "FeatureCollection", "zdroj": "OpenStreetMap © přispěvatelé, ODbL", "features": features},
                  f, ensure_ascii=False, separators=(",", ":"))
    print(f"{name}: {len(features)} prvků, {os.path.getsize(path)//1024} kB")


if __name__ == "__main__":
    sys.exit(main())
