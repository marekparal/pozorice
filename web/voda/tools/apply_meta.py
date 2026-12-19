"""Sjednotí navigaci a doplní sdílecí metadata (canonical, Open Graph, favicon) do všech stránek webu.
Spouštět ze složky webu: python tools/apply_meta.py ."""
import re, sys, pathlib

ROOT = pathlib.Path(sys.argv[1])
BASE = "https://arcs.cz/pozorice/voda/"
PAGES = {
    "zasova-zubri.html": ("Zašová a Zubří. Jak lesní půda po těžbě znovu přijímá déšť | Voda v krajině Pozořic", "zasova-zubri.html", True),
    "rajecka-dolina.html": ("Fačkov a voda na lesních cestách v Piskové dolině | Voda v krajině Pozořic", "rajecka-dolina.html", True),
    "index.html": ("Pozořice: Jak zadržet vodu v lese", "", True),
    "prehled.html": ("Přehled opatření | Voda v krajině Pozořic", "prehled.html", True),
    "pro-zastupitele.html": ("Podklad pro zastupitele | Voda v krajině Pozořic", "pro-zastupitele.html", True),
    "mapa.html": ("Mapa | Voda v krajině Pozořic", "mapa.html", True),
    "jezera.html": ("Jezera bez jezer | Voda v krajině Pozořic", "jezera.html", True),
    "v-obci.html": ("Voda v obci: střechy, cesty a kanalizace | Voda v krajině Pozořic", "v-obci.html", True),
    "metody.html": ("Metody a lidé | Voda v krajině Pozořic", "metody.html", True),
    "kontakty.html": ("Kontakty | Voda v krajině Pozořic", "kontakty.html", True),
    "plan.html": ("Plán práce | Voda v krajině Pozořic", "plan.html", True),
    "dekujeme.html": ("Děkujeme | Voda v krajině Pozořic", "dekujeme.html", False),
}
SHARE_IMAGES = {
    "index.html": ("assets/img/pozorice-lesni-dest-jama-hraz-jama.jpg", "3D řez lesním svahem nad Jezerami. Po dešti se voda drží v jámách nad lesní cestou i pod ní."),
}
FAVICON = "<link rel=\"icon\" href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2c4 6 7 9.5 7 13a7 7 0 0 1-14 0c0-3.5 3-7 7-13z' fill='%232b6f9e'/%3E%3C/svg%3E\">"

# položky menu: (text, href, třída) – class "sek" = na mobilu skryté druhotné kotvy
MENU = [
    ("Příběh", "prehled.html#pribeh", "sek"), ("Mapa", "prehled.html#mapa", ""), ("Schváleno", "prehled.html#schvaleno", "sek"),
    ("Proč to nejde", "prehled.html#realita", "sek"),
    ("Co udělat", "prehled.html#co-udelat", ""), ("Měření", "prehled.html#mereni", "sek"), ("Jinde", "prehled.html#jinde", "sek"), ("Peníze", "prehled.html#penize", "sek"),
    ("Zapojit se", "prehled.html#zapojit-se", ""),
    ("Pro zastupitele", "pro-zastupitele.html", "strong"), ("Jezera", "jezera.html", ""), ("V obci", "v-obci.html", ""), ("Metody", "metody.html", ""),
    ("Kontakty", "kontakty.html", ""), ("Plán", "plan.html", ""), ("Mapa", "mapa.html", "mapa-full"),
]

def nav_for(fname):
    out = []
    for text, href, cls in MENU:
        if cls == "mapa-full":
            if fname != "mapa.html":
                continue
            cls = ""
        if fname == "prehled.html" and href.startswith("prehled.html#"):
            href = href[len("prehled.html"):]
        if fname == "mapa.html" and href == "prehled.html#mapa":
            continue
        cur = ' aria-current="page"' if href == fname else ""
        c = f' class="{cls}"' if cls else ""
        out.append(f'<a{c} href="{href}"{cur}>{text}</a>')
    return '<nav class="menu" aria-label="Hlavní navigace">\n    ' + "".join(out[:9]) + "\n    " + "".join(out[9:]) + "\n  </nav>"

for fname, (ogtitle, path, index) in PAGES.items():
    p = ROOT / fname
    s = p.read_text(encoding="utf-8")
    # navigace
    s, n = re.subn(r'<nav class="menu"[^>]*>.*?</nav>', nav_for(fname), s, count=1, flags=re.S)
    # stará metadata pryč (idempotence)
    s = re.sub(r'\n<!-- meta:share -->.*?<!-- /meta:share -->', "", s, flags=re.S)
    m = re.search(r'<meta name="description" content="([^"]*)">', s)
    desc = m.group(1) if m else ""
    url = BASE + path
    image_path, image_alt = SHARE_IMAGES.get(
        fname, ("assets/img/og.jpg", "Jezera u Pozořic na leteckém snímku z roku 1953")
    )
    has_icon = 'rel="icon"' in s
    block = [
        "<!-- meta:share -->",
        f'<link rel="canonical" href="{url}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:locale" content="cs_CZ">',
        '<meta property="og:site_name" content="Voda v krajině Pozořic">',
        f'<meta property="og:title" content="{ogtitle}">',
        f'<meta property="og:description" content="{desc}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{BASE}{image_path}">',
        '<meta property="og:image:type" content="image/jpeg">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{image_alt}">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="theme-color" content="#1d4f72">',
    ]
    if not index:
        block.append('<meta name="robots" content="noindex">')
    if not has_icon:
        block.append(FAVICON)
    block.append("<!-- /meta:share -->")
    match = re.search(r'<link rel="stylesheet" href="assets/style\.css(?:\?[^"]*)?">', s)
    if not match:
        raise SystemExit(f"{fname}: chybí odkaz na style.css")
    anchor = match[0]
    s = s.replace(anchor, anchor + "\n" + "\n".join(block), 1)
    p.write_text(s, encoding="utf-8", newline="\n")
    print(f"{fname}: nav {'ok' if n else 'CHYBI'}, meta ok")
