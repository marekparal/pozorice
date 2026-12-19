"""Postaví index pro vyhledávání ve společné liště (assets/nav.js) -> data/hledani.json.

Spouštět ze složky webu po každé změně textů:
    python tools/build_search.py .
    python tools/build_search.py . --bump   # navíc přepíše nav.js?v=... ve všech stránkách (po změně nav.js)

Každá stránka se rozdělí podle nadpisů (h1-h4, summary) a snímků prezentace; záznam nese adresu
s kotvou, název stránky, nadpis a text. Popisky fází obou animací se berou z jejich skriptů."""
import hashlib, json, pathlib, re, sys
from html.parser import HTMLParser

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")

# název stránky ve výsledcích hledání (stejné pořadí jako mapa webu v assets/nav.js)
PAGES = [
    ("index.html", "Úvod: Voda v krajině Pozořic"),
    ("prehled.html", "Přehled opatření"),
    ("zkusebni-linka.html", "Prezentace pro zastupitelstvo"),
    ("pro-zastupitele.html", "Podklad pro zastupitele"),
    ("plan.html", "První etapa v lese · 50 m na S3"),
    ("lesni-dest.html", "Animace: jámy nad lesní cestou"),
    ("odvodneni-lesa.html", "3D animace: odtok po lesních cestách"),
    ("svaznice.html", "Animace: rozrušení staré svážnice"),
    ("hlavni-faze.html", "Navazující etapa · linky S3–S5"),
    ("dotace-lesni-linka.html", "Rozpočet a dotace"),
    ("lesni-trasy/index.html", "Kudy voda odtéká z lesa"),
    ("lesni-trasy/les-nad-jezery.html", "Lesní cesty nejblíž Jezerům"),
    ("jezera.html", "Jezera: historie a zástavba"),
    ("v-obci.html", "Voda v obci"),
    ("mapa.html", "Mapa"),
    ("metody.html", "Metody a lidé"),
    ("mereni.html", "Co víme o odtoku z lesních cest"),
    ("boserpalske-mlaky.html", "Boserpalské mláky"),
    ("velky-javornik-mosty.html", "Velký Javorník a revír Mosty"),
    ("zasova-zubri.html", "Zašová a Zubří"),
    ("rajecka-dolina.html", "Fačkov, Pisková dolina"),
    ("plan-praci.html", "Plán práce a novinky"),
    ("kontakty.html", "Kontakty"),
]
# fáze animací žijí ve skriptech: [čas, 'štítek', 'nadpis', 'text']
JS_CHAPTERS = {"lesni-dest.html": "assets/lesni-dest.js", "svaznice.html": "assets/svaznice.js"}

SKIP = {"script", "style", "noscript", "svg", "nav", "footer", "select", "button", "title", "template", "iframe"}
HEAD = {"h1", "h2", "h3", "h4", "summary"}
IDTAGS = {"section", "article", "div", "details", "main", "aside", "figure", "table", "ul", "ol", "dl"} | HEAD
VOID = {"img", "br", "hr", "meta", "link", "input", "source", "col", "wbr", "area", "base", "embed", "track"}


class Page(HTMLParser):
    def __init__(self, url, label):
        super().__init__(convert_charrefs=True)
        self.url, self.label = url, label
        self.entries = []
        self.skip_tag, self.skip_depth = None, 0
        self.ids = []          # otevřené blokové prvky: (tag, id nebo None)
        self.in_head = None    # právě čtený nadpis
        self.cur = None
        self.start(None, "")

    def start(self, anchor, heading):
        self.cur = {"a": anchor, "h": heading, "t": []}
        self.entries.append(self.cur)

    def anchor(self):
        for _, ident in reversed(self.ids):
            if ident:
                return ident
        return None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth += 1
            return
        # aria-live = text, který přepisuje skript (titulek fáze animace, počítadlo snímků)
        if tag in SKIP or a.get("aria-live") or (tag == "header" and "top" in (a.get("class") or "").split()):
            self.skip_tag, self.skip_depth = tag, 1
            return
        if tag == "img" and a.get("alt"):
            self.cur["t"].append(a["alt"])
        if tag in VOID:
            return
        # nový záznam začíná u h1/h2; u drobnějších nadpisů jen když mají vlastní kotvu.
        # Jinak zůstanou součástí nadřazeného oddílu, aby dotaz o více slovech našel celý snímek či oddíl.
        own = a.get("id") or (tag == "summary" and self.ids and self.ids[-1][0] == "details" and self.ids[-1][1])
        if tag in HEAD and (tag in ("h1", "h2") or own):
            anchor = a.get("id") or self.anchor()
            self.start(anchor, "")
            self.in_head = tag
        elif tag == "section" and a.get("id"):
            self.start(a["id"], a.get("aria-label") or "")
            self.cur["sec"] = True
        if tag in IDTAGS and tag not in HEAD:
            self.ids.append((tag, a.get("id")))
        (self.cur["t"] if not self.in_head else self.cur.setdefault("hb", [])).append(" ")

    def handle_endtag(self, tag):
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_depth -= 1
                if self.skip_depth == 0:
                    self.skip_tag = None
            return
        if tag == self.in_head:
            self.cur["h"] = " ".join("".join(self.cur.pop("hb", [])).split())
            self.in_head = None
            return
        for i in range(len(self.ids) - 1, -1, -1):
            if self.ids[i][0] == tag:
                closed = self.ids[i]
                del self.ids[i:]
                if closed[0] == "section" and closed[1]:
                    self.start(self.anchor(), "")
                break
        self.cur["t"].append(" ")

    def handle_data(self, data):
        if self.skip_tag:
            return
        (self.cur.setdefault("hb", []) if self.in_head else self.cur["t"]).append(data)


def page_entries(rel, label):
    src = (ROOT / rel).read_text(encoding="utf-8")
    src = re.sub(r"data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+", "", src)   # vložené obrázky jen zdržují parser
    p = Page(rel, label)
    p.feed(src)
    out = []
    for e in p.entries:
        text = " ".join("".join(e["t"]).split())
        head = e["h"]
        if not text and (not head or e.get("sec")):   # prázdný obal sekce: text nese až nadpis uvnitř
            continue
        url = rel + ("#" + e["a"] if e["a"] else "")
        if out and not head and out[-1]["u"] == url:
            out[-1]["t"] = (out[-1]["t"] + " " + text).strip()
            continue
        out.append({"u": url, "p": label, "h": head, "t": text})
    js = JS_CHAPTERS.get(rel)
    if js:
        code = (ROOT / js).read_text(encoding="utf-8")
        for m in re.finditer(r"\[\s*[\d.]+\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\]", code):
            label2, title, text = (x.replace("\\'", "'") for x in m.groups())
            out.append({"u": rel, "p": label, "h": f"{title} (fáze animace: {label2})", "t": text})
    return out


def main():
    known = dict(PAGES)
    rels = [r for r, _ in PAGES]
    for f in sorted(ROOT.glob("*.html")) + sorted(ROOT.glob("lesni-trasy/*.html")):
        rel = f.relative_to(ROOT).as_posix()
        if rel not in known and rel != "dekujeme.html":
            print("POZOR: stránka není v PAGES (a nejspíš ani v mapě webu v assets/nav.js):", rel)
            rels.append(rel)
    entries = []
    for rel in rels:
        if not (ROOT / rel).exists():
            print("POZOR: chybí", rel)
            continue
        label = known.get(rel) or rel
        got = page_entries(rel, label)
        entries += got
        print(f"{rel:36} {len(got):3} záznamů")
    out = ROOT / "data" / "hledani.json"
    out.write_text(json.dumps(entries, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"-> {out} · {len(entries)} záznamů · {out.stat().st_size // 1024} kB")

    if "--bump" in sys.argv:
        v = hashlib.sha256((ROOT / "assets" / "nav.js").read_bytes()).hexdigest()[:8]
        n = 0
        for f in list(ROOT.glob("*.html")) + list(ROOT.glob("lesni-trasy/*.html")):
            s = f.read_bytes().decode("utf-8")           # bajty: zachovat konce řádků
            s2 = re.sub(r"(assets/nav\.js)(\?v=[\w.-]*)?", r"\1?v=" + v, s)
            if s2 != s:
                f.write_bytes(s2.encode("utf-8"))
                n += 1
        print(f"nav.js?v={v} · přepsáno stránek: {n}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
