"""Import webu Pozořice z původního umístění (projekt arcs.cz) do tohoto repozitáře.

Slouží jen autorovi, dokud web žije souběžně i na arcs.cz. Kdo projekt převezme,
tento skript nepotřebuje: vše, co web tvoří, je už ve složce web/.

Spuštění z kořene repozitáře:
    python tools/import_from_arcs.py D:/arcs            # zkopíruje a upraví
    python tools/import_from_arcs.py D:/arcs --check    # nic nezapisuje, jen vypíše rozdíly

Co dělá:
  1. zkopíruje složky podle MAP (bez EXCLUDE),
  2. v textových souborech provede vyjmenované úpravy PATCHES (počet výskytů musí sedět),
  3. absolutní odkazy /pozorice/... přepíše na relativní, aby web běžel v jakékoli složce,
  4. veřejnou adresu https://arcs.cz/pozorice nahradí adresou z tools/site.json,
  5. vypíše přehled a zbylé stopy po původním umístění.
Nikdy nic nemaže. Soubory uvedené v REPLACED jsou v tomto repozitáři napsané znovu
a import je nepřepisuje; hlídá jen, zda se jejich předloha mezitím nezměnila.
"""
import hashlib
import json
import pathlib
import re
import sys

REPO = pathlib.Path(__file__).resolve().parent.parent
WEB = REPO / 'web'
ARCS_URL = 'https://arcs.cz/pozorice'

MAP = [  # (zdroj v arcs, cíl v repozitáři)
    ('app/pozorice-vyvoj', 'web/vyvoj'),
    ('app/voda-pozorice', 'web/voda'),
    ('pozorice', 'web'),
]
LIB = ['PozoriceWaste.php', 'PozoriceSeasons.php', 'PozoriceTransit.php', 'PozoriceTransitStream.php']

EXCLUDE = [  # regulární výrazy nad cestou zdroje
    r'(^|/)__pycache__/', r'\.pyc$', r'(^|/)\.arcs-deploy-[^/]*\.tmp$',
    r'^pozorice/index\.php$',                    # rozcestník závislý na arcs; zde web/index.html
    r'^pozorice/pozemky/',                       # neveřejná část
    r'^pozorice/vildenbek/',                     # stará kopie s přesměrováním
    r'^pozorice/3D/seasons/',                    # výchozí snímky; aktuální jsou ve web/data/seasons
    r'^pozorice/rozpocet/tools/(deploy\.py|deployed\.json|cache/)',
    r'^pozorice/rozpocet/(data/skladba\.json|tools/build_skladba\.py)$',  # nezveřejněná rozpracovaná část
    r'^app/pozorice-vyvoj/(dodatek-admin\.php|admin-appendix\.js|rso-core\.js)$',
    r'^app/voda-pozorice/robots\.txt$',          # robots.txt platí jen v kořeni domény
]

REPLACED = {  # zdroj -> SHA-256 předlohy, ze které vznikla zdejší verze
    'app/pozorice-vyvoj/comments.js': '1addcb28a330875611aa86ffce2c87bb9737ac9e24c04f9ddd92db794d2b575a',
    'app/voda-pozorice/odeslat.php': '82ff6ac20d78c0f34b51d217de5adc3ad985663c71bbd78bee5122056405434a',
    # návody přepsané pro samostatný projekt (bez nasazování arcs a nepřevzatých částí)
    'app/voda-pozorice/README.md': 'ca33d2bf9535e214cf7a411cf7943f6a97b244c26f01e19616360c31270b07ba',
    'pozorice/rozpocet/README.md': '2b062c2da4d31b1780882f11fb2809d560d7c0ca5b0b3f4f09e38f1c824353c5',
}

TEXT = {'.html', '.js', '.mjs', '.css', '.json', '.geojson', '.php', '.xml', '.txt', '.md', '.svg', '.csv', '.py', '.webmanifest', '.gpx'}
RELATIVE = {'.html', '.js', '.mjs', '.css'}  # kde se přepisují absolutní cesty

# Skripty, které se načítají ze stránky v jiné hloubce, než je jejich složka
# (cesty ve skriptu se počítají od stránky, ne od souboru skriptu).
DEPTH = {
    'vyvoj/maketa/atlas.js': 1,
    'vyvoj/maketa/pohled.js': 1,
    'voda/assets/map.js': 1,
}

SEP = '　/　'
VODA_FOOTER = ['index', 'jezera', 'kontakty', 'metody', 'plan-praci', 'plan', 'prehled', 'pro-zastupitele', 'v-obci']
VODA_FORMS = ['prehled', 'pro-zastupitele']

PATCHES = [  # (cíl, původní text, nový text, očekávaný počet výskytů)
    # 3D model: data ze souborů místo služeb arcs, živé autobusy jen se zapnutým PHP
    ('web/3D/index.html', '<title>Pozořice ve 3D · ARCS</title>', '<title>Pozořice ve 3D</title>', 1),
    ('web/3D/index.html', '<header><small>ARCS / ATLAS KRAJINY</small>', '<header><small>ATLAS KRAJINY</small>', 1),
    ('web/3D/index.html', '<script src="three.min.js">', '<script src="../config.js"></script><script src="three.min.js">', 1),
    ('web/3D/civic.js', "fetch('/api/pozorice-civic.php'", "fetch('../data/civic.json'", 1),
    ('web/3D/region-civic.js', "json('/api/pozorice-region-civic.php')", "json('../data/region-civic.json')", 1),
    ('web/3D/waste.js', "fetch('/api/pozorice-waste.php'", "fetch('../data/waste.json'", 1),
    # statický soubor se obnovuje po dnech, ne po hodinách: stáří kalendáře smí být 35 dní místo 7
    ('web/3D/waste.js', '>604800)state=', '>3024000)state=', 1),
    # obnova běží dávkově (tools/refresh.php), ne při požadavku návštěvníka: snese delší čekání na spojení
    ('web/api/lib/PozoriceWaste.php', 'CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>10,', 'CURLOPT_CONNECTTIMEOUT=>15,CURLOPT_TIMEOUT=>30,', 1),
    ('web/api/lib/PozoriceSeasons.php', 'CURLOPT_CONNECTTIMEOUT=>5,', 'CURLOPT_CONNECTTIMEOUT=>15,', 1),
    ('web/3D/seasons.js', "'/api/pozorice-seasons.php?image='+", "'../data/seasons/'+", 1),
    ('web/3D/seasons.js', "fetch('/api/pozorice-seasons.php'", "fetch('../data/seasons/manifest.json'", 1),
    ('web/3D/transit-client.js', "'/api/pozorice-transit.php'", "'../api/transit.php'", 2),
    ('web/3D/live-scene.js', "enabled:()=>$('liveBus').checked", "enabled:()=>window.POZORICE_WEB?.php===true&&$('liveBus').checked", 1),
    # atlas: komentáře jen ke čtení ze souboru, bez přihlášení a správy z arcs
    ('web/vyvoj/index.html', '<link rel="stylesheet" href="/assets/css/text-comments.css">', '', 1),
    ('web/vyvoj/index.html', '<script src="/assets/js/meme-social.js"></script>', '', 1),
    ('web/vyvoj/index.html', '<script src="admin-appendix.js?v=20261103-compact"></script>', '', 1),
    ('web/vyvoj/index.html', '<link rel="stylesheet" href="comments.css?v=20261103-sidebar">',
     '<link rel="stylesheet" href="comments.css?v=20261103-sidebar"><link rel="stylesheet" href="comments-static.css?v=1">', 1),
    ('web/vyvoj/index.html', '<script src="comments.js?v=20261103-sidebar"></script>', '<script src="comments.js?v=static1"></script>', 1),
    ('web/vyvoj/index.html', 'og:site_name" content="Arcs.cz"', 'og:site_name" content="Pozořice"', 1),
    ('web/vyvoj/revize.html', 'og:site_name" content="Arcs.cz"', 'og:site_name" content="Pozořice"', 1),
    ('web/vyvoj/zelen.html', 'Historické mapy městyse na ARCS</a>', 'Historické mapy městyse</a>', 1),
    ('web/vyvoj/les-app.js', ".includes('/pozorice/3d/')", ".includes('/3d/')", 1),
    # hlavičky a patičky s odkazem na arcs
    ('web/poustka/index.html', ' | ARCS</title>', '</title>', 1),
    ('web/poustka/index.html', '<header><a href="/">ARCS</a>', '<header><a href="/pozorice/">Pozořice</a>', 1),
    ('web/poustka/index.html', '<footer>ARCS' + SEP, '<footer>Pozořice' + SEP, 1),
    ('web/rozpocet/index.html', ' | ARCS</title>', '</title>', 1),
    ('web/rozpocet/index.html', '<header><a href="/">ARCS</a>' + SEP, '<header>', 1),
    ('web/rozpocet/index.html', ' · <a href="/">ARCS</a></footer>', '</footer>', 1),
    ('web/voda/assets/nav.js', '["/pozorice/vyvoj/", "Pozořice v čase', '["../vyvoj/", "Pozořice v čase', 1),
    ('web/voda/assets/nav.js', '<li><a href="/">arcs.cz</a></li><li><a href="/pozorice/">Pozořice</a></li>',
     '<li><a href="\' + BASE + \'../">Pozořice</a></li>', 1),
    ('web/voda/lesni-trasy/body-po-desti.gpx', 'creator="ARCS"', 'creator="Pozořice"', 1),
] + [
    ('web/voda/%s.html' % name, ' na ARCS<br>', '<br>', 1) for name in VODA_FOOTER
] + [  # formuláře: bez PHP je nahradí odkaz na kontakt
    ('web/voda/%s.html' % name, '<script src="assets/site.js"', '<script src="../config.js"></script><script src="assets/formular.js?v=2"></script><script src="assets/site.js"', 1)
    for name in VODA_FORMS
]

LIB_PATCHES = [
    ('namespace Konstelace;', 'namespace Pozorice;'),
    ('\\Konstelace\\', '\\Pozorice\\'),
    ('ARCS-Pozorice-Waste/1.0', 'Pozorice-Web-Waste/1.0'),
    ('ARCS-Pozorice-Seasons/1.0', 'Pozorice-Web-Seasons/1.0'),
    ('ARCS-Pozorice/1.0', 'Pozorice-Web/1.0'),
]

ABS = re.compile(r'''(?P<q>["'`(])/(?P<root>pozorice|voda-pozorice)(?P<rest>/[^"'`)\s>]*|(?=["'`)?#]))''')
ANCHOR = re.compile(r'''(?P<a><a\b[^>]*?\shref=")https://arcs\.cz/(?P<root>pozorice|voda-pozorice)(?P<rest>/[^"]*)?(?=")''')
B64 = r'[A-Za-z0-9+/]'
LEFT = [  # jen jádro; okolí se k nálezu přidá až při výpisu
    ('abs', re.compile(r'''["'`(=]/(?:pozorice|voda-pozorice|api|assets|app|content|vito|public|admin)(?:/[^"'`)\s>]{0,60})?''')),
    ('root', re.compile(r'''href=["']/["']''')),
    ('arcs', re.compile(r'(?<!%s)(?:ARCS|Arcs\.cz|arcs\.cz(?!/pozorice))(?!%s)|@arcs\b' % (B64, B64))),
    ('ns', re.compile(r'Konstelace')),
]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def excluded(src):
    return any(re.search(p, src) for p in EXCLUDE)


def depth(dest):
    """Počet složek mezi souborem a web/."""
    rel = dest.relative_to(WEB).as_posix()
    return DEPTH.get(rel, rel.count('/'))


def relativize(text, dest, log):
    prefix = '../' * depth(dest)

    def sub(m):
        rest = (m.group('rest') or '').lstrip('/')
        if m.group('root') == 'voda-pozorice':
            rest = 'voda/' + rest
        out = (prefix + rest) or './'
        log.append((dest.relative_to(WEB).as_posix(), m.group(0)[1:], out))
        return m.group('q') + out

    def anchor(m):
        rest = (m.group('rest') or '').lstrip('/')
        if m.group('root') == 'voda-pozorice':
            rest = 'voda/' + rest
        out = (prefix + rest) or './'
        log.append((dest.relative_to(WEB).as_posix(), m.group(0)[len(m.group('a')):], out))
        return m.group('a') + out
    text = ABS.sub(sub, text)
    if dest.suffix.lower() == '.html':  # odkazy uvnitř webu relativně; kanonické adresy zůstávají absolutní
        text = ANCHOR.sub(anchor, text)
    return text


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    check = '--check' in sys.argv
    if not args:
        sys.exit(__doc__)
    arcs = pathlib.Path(args[0])
    site = json.loads((REPO / 'tools/site.json').read_text(encoding='utf-8'))['siteUrl'].rstrip('/')

    plan, skipped, replaced = [], [], []
    for src_dir, dest_dir in MAP:
        for p in sorted((arcs / src_dir).rglob('*')):
            if not p.is_file():
                continue
            src = p.relative_to(arcs).as_posix()
            if src.startswith('pozorice/') and src_dir != 'pozorice':
                continue
            if excluded(src):
                skipped.append(src)
                continue
            dest = REPO / dest_dir / p.relative_to(arcs / src_dir)
            if src in REPLACED:
                replaced.append((src, sha(p.read_bytes())))
                continue
            plan.append((p, dest, src))
    for name in LIB:
        plan.append((arcs / 'src' / name, WEB / 'api/lib' / name, 'src/' + name))

    patches = {}
    for target, old, new, count in PATCHES:
        patches.setdefault(target, []).append((old, new, count))
    used, errors, rewrites, changed, total = set(), [], [], 0, 0
    for p, dest, src in plan:
        data = p.read_bytes()
        rel = dest.relative_to(REPO).as_posix()
        if dest.suffix.lower() in TEXT:
            try:
                text = data.decode('utf-8')
            except UnicodeDecodeError:
                text = None
            if text is not None:
                for old, new, count in patches.get(rel, []):
                    found = text.count(old)
                    if found != count:
                        errors.append(f'{rel}: "{old[:60]}" nalezeno {found}x, cekano {count}x')
                    text = text.replace(old, new)
                    used.add(rel)
                if src.startswith('src/'):
                    for old, new in LIB_PATCHES:
                        text = text.replace(old, new)
                elif dest.suffix.lower() in RELATIVE:
                    text = relativize(text, dest, rewrites)
                text = text.replace('https://arcs.cz/voda-pozorice', ARCS_URL + '/voda')
                if site != ARCS_URL:
                    text = text.replace(ARCS_URL, site)
                data = text.encode('utf-8')
        total += len(data)
        if not dest.exists() or dest.read_bytes() != data:
            changed += 1
            if not check:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
    errors += [f'{t}: uprava se nepouzila (soubor chybi)' for t in patches if t not in used]

    report = [f'souboru {len(plan)}, velikost {total / 1e6:.1f} MB, zmeneno {changed}' + (' (jen kontrola)' if check else '')]
    report.append(f'vynechano {len(skipped)} souboru:')
    groups = {}
    for s in skipped:
        key = next(p for p in EXCLUDE if re.search(p, s))
        groups[key] = groups.get(key, 0) + 1
    report += [f'  {n:5d}  {k}' for k, n in groups.items()]
    report.append('nahrazeno vlastni verzi:')
    for src, digest in replaced:
        state = 'beze zmeny' if REPLACED[src] == digest else 'PREDLOHA SE ZMENILA ' + digest
        report.append(f'  {src}: {state}')
    report.append(f'prepsanych absolutnich odkazu: {len(rewrites)}')
    detail = ['== prepsane odkazy'] + [f'{f}: {a} -> {b}' for f, a, b in rewrites]

    detail.append('== zbytky')
    left = {}
    for p in sorted(WEB.rglob('*')):
        if not p.is_file() or p.suffix.lower() not in TEXT or p.stat().st_size > 20_000_000:
            continue
        try:
            text = p.read_text(encoding='utf-8')
        except UnicodeDecodeError:
            continue
        rel = p.relative_to(WEB).as_posix()
        for name, rx in LEFT:
            hits = list(rx.finditer(text))
            if hits:
                left[name] = left.get(name, 0) + len(hits)
                for m in hits[:40]:
                    around = text[max(0, m.start() - 40):m.end() + 40].replace('\n', ' ')
                    detail.append(f'{name} {rel}: {around.strip()}')
    report.append('zbytky po puvodnim umisteni: ' + (', '.join(f'{k} {v}' for k, v in left.items()) or 'zadne'))
    big = sorted(((p.stat().st_size, p.relative_to(REPO).as_posix()) for p in WEB.rglob('*') if p.is_file()), reverse=True)[:12]
    report.append('nejvetsi soubory:')
    report += [f'  {s / 1e6:6.1f} MB  {n}' for s, n in big]
    if errors:
        report.append('CHYBY:')
        report += ['  ' + e for e in errors]
    (REPO / 'tools/import-report.txt').write_text('\n'.join(report + detail) + '\n', encoding='utf-8')
    print('\n'.join(report).encode('ascii', 'replace').decode())
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
