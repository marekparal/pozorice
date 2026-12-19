#!/usr/bin/env python3
"""Změní veřejnou adresu webu v kanonických odkazech, sdílecích značkách a mapách stránek.

Použití:  python tools/set_site_url.py https://www.example.cz/pozorice

Adresa je adresa složky web/ na cílovém serveru, bez lomítka na konci. Odkazy mezi stránkami
jsou relativní a adresu nepotřebují; mění se jen místa, kde musí být adresa celá
(rel=canonical, og:url, JSON-LD, sitemap.xml). Aktuální hodnota je v tools/site.json.
"""
import json
import pathlib
import re
import sys

REPO = pathlib.Path(__file__).resolve().parent.parent
TEXT = {'.html', '.xml', '.txt', '.json', '.js', '.mjs', '.css', '.md', '.gpx', '.webmanifest', '.py'}


def main():
    if len(sys.argv) != 2 or not re.fullmatch(r'https?://[^\s/]+(/[^\s?#]*)?', sys.argv[1]):
        sys.exit(__doc__)
    new = sys.argv[1].rstrip('/')
    conf = REPO / 'tools/site.json'
    old = json.loads(conf.read_text(encoding='utf-8'))['siteUrl'].rstrip('/')
    if old == new:
        sys.exit('Adresa je už nastavená: ' + new)
    pattern = re.compile(re.escape(old) + r'(?![\w.-])')
    files = hits = 0
    for path in sorted((REPO / 'web').rglob('*')):
        if not path.is_file() or path.suffix.lower() not in TEXT:
            continue
        raw = path.read_bytes()
        try:
            text = raw.decode('utf-8')
        except UnicodeDecodeError:
            continue
        changed, count = pattern.subn(new, text)
        if count:
            path.write_bytes(changed.encode('utf-8'))
            files += 1
            hits += count
    conf.write_text(json.dumps({'siteUrl': new}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{old} -> {new}: {hits} míst v {files} souborech')


if __name__ == '__main__':
    main()
