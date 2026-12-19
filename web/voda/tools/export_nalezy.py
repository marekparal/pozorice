"""Export ověřených bodů ze synchronizované místní kopie projektu Mergin Maps.

Použití: python tools/export_nalezy.py cesta/k/teren.gpkg data/geo/nalezy.geojson
Závislost: python -m pip install fiona
Po kontrole změny nasadit GeoJSON společně s mapou.
"""
import argparse
import json
from pathlib import Path

import fiona


def export(source, destination):
    features = []
    with fiona.open(source, layer="nalezy") as records:
        fields = {"typ", "datum", "voda", "overeno"}
        if records.crs.to_epsg() != 4326 or not fields.issubset(records.schema["properties"]):
            raise ValueError("Očekává se vrstva nalezy ze šablony Pozořice v EPSG:4326.")
        for record in records:
            props = record["properties"]
            if props["overeno"] != 1:
                continue
            geometry = record["geometry"]
            if not geometry or geometry.type != "Point":
                raise ValueError("Ověřenému nálezu chybí bodová poloha.")
            features.append({
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": list(geometry.coordinates[:2])},
                "properties": {key: props[key] for key in ("typ", "datum", "voda")},
            })
    tmp = destination.with_suffix(".tmp")
    tmp.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    export(args.source, args.destination)
