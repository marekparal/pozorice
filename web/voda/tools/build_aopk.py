"""Export dat AOPK pro Pozořice. Vstupem jsou 130.zip, 135.zip a 137.zip
z https://data.nature.cz/ds/{id}/download. Použití: python build_aopk.py ADRESAR_ZIP
Závislosti: pyshp >= 2.3, shapely >= 2 a pyproj >= 3. Výstup používá WGS 84.
"""
import argparse
import json
import re
import shutil
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import shapefile
from pyproj import CRS, Transformer
from shapely.geometry import MultiLineString, mapping, shape
from shapely.ops import transform

GEO = Path(__file__).resolve().parents[1] / "data" / "geo"
LAYERS = {
    130: ("usek", "ID_USEK", {"typ": "TYP_USEKU"}),
    135: ("prekazka", "ID_PREK", {"typ": "PREK_TYP", "stav": "PREK_STAV"}),
    139: ("usek", "ID_USEK_VT", {"skupina": "OP_SKUPINA", "opatreni": "OP_KONKRET",
                                  "duvod_5": "OP_KONKR_1", "duvod_7": "OP_KONKR_2"}),
    140: ("prekazka", "ID_PREK", {"typ": "PREK_TYP", "opatreni": "PREK_OPATR", "jine": "PREK_OP_JI",
                                  "priorita": "PREK_OP_PR", "doplneni": "PREK_OP_DO"}),
    137: ("vypust", "ID_VYPUST", {"breh": "VYPUST_BRE", "prumer": "VYPUST_PRU"}),
}


def local_features(archives, dataset, boundary):
    category, id_field, details = LAYERS[dataset]
    with TemporaryDirectory(dir=archives) as tmp, ZipFile(archives / f"{dataset}.zip") as archive:
        shp, = (Path(name) for name in archive.namelist() if name.endswith(".shp"))
        base = Path(tmp) / "data"
        for suffix in (".shp", ".shx", ".dbf", ".prj", ".cpg"):
            with archive.open(shp.with_suffix(suffix).as_posix()) as src, base.with_suffix(suffix).open("wb") as dst:
                shutil.copyfileobj(src, dst)
        crs = CRS.from_wkt(base.with_suffix(".prj").read_text())
        to_source = Transformer.from_crs(4326, crs, always_xy=True)
        to_wgs = Transformer.from_crs(crs, 4326, always_xy=True)
        bounds = transform(to_source.transform, boundary).bounds
        encoding = base.with_suffix(".cpg").read_text().strip()
        with shapefile.Reader(str(base.with_suffix(".shp")), encoding=encoding) as reader:
            for row in reader.iterShapeRecords(bbox=bounds):
                geom = transform(to_wgs.transform, shape(row.shape.__geo_interface__))
                geom = geom.intersection(boundary)
                if geom.is_empty:
                    continue
                if dataset in (130, 139) and geom.geom_type not in ("LineString", "MultiLineString"):
                    lines = [g for g in getattr(geom, "geoms", []) if g.geom_type == "LineString"]
                    if not lines:
                        continue
                    geom = MultiLineString(lines)
                record = row.record.as_dict()
                props = {"druh": category, "sada": dataset}
                for key, field in {"id": id_field, "tok": "NAZEV_TOK", "datum": "DATUM", **details}.items():
                    value = record[field]
                    if value is not None and str(value).strip():
                        props[key] = str(value).strip()
                if dataset in (139, 140):
                    for key in ("opatreni", "jine", "doplneni", "priorita", "duvod_5", "duvod_7"):
                        if props.get(key, "").casefold() in ("0", "-1", "nerelevantní", "bez návrhu opatření"):
                            props.pop(key, None)
                    if dataset == 140 and not (props.get("opatreni") or props.get("jine") or props.get("doplneni")):
                        continue
                    if dataset == 139:
                        notes = {}
                        for field, value in record.items():
                            match = re.fullmatch(r"OP_(\d+)_(\d+)_(PRI?|DOP?|JIN?)", field)
                            if not match or value is None or str(value).strip() in ("", "0", "-1"):
                                continue
                            group, number, suffix = match.groups()
                            key = {"PR": "priorita", "DO": "doplneni", "JI": "jine"}[suffix[:2]]
                            notes.setdefault(f"{group}.{number}", {})[key] = str(value).strip()
                        if notes:
                            props["podrobnosti"] = notes
                        if not (props.get("opatreni") or notes):
                            if not props.get("skupina"):
                                continue
                            props["druh"] = "skupina"
                yield {"type": "Feature", "geometry": mapping(geom), "properties": props}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archivy", type=Path)
    parser.add_argument("--opatreni", action="store_true", help="Návrhy opatření ze souborů 139.zip a 140.zip")
    args = parser.parse_args()
    datasets = (139, 140) if args.opatreni else (130, 135, 137)
    boundary = shape(json.loads((GEO / "hranice.geojson").read_text(encoding="utf-8"))["features"][0]["geometry"])
    features = [f for dataset in datasets for f in local_features(args.archivy, dataset, boundary)]
    result = {
        "type": "FeatureCollection", "name": "Návrhy opatření AOPK v Pozořicích" if args.opatreni else "Pasportizace vodních toků v Pozořicích",
        "zdroj": "© AOPK ČR", "licence": "https://creativecommons.org/licenses/by/4.0/",
        "sady": [f"https://data.nature.cz/ds/{i}" for i in datasets],
        "zpracovani": "Výběr atributů a ořez na hranici obce z OpenStreetMap (relace 442068).",
        "datum_exportu": date.today().isoformat(), "features": features,
    }
    output = GEO / ("aopk-opatreni.geojson" if args.opatreni else "aopk-pasport.geojson")
    output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
    for dataset in datasets:
        print(dataset, sum(f["properties"]["sada"] == dataset for f in features))


if __name__ == "__main__":
    main()
