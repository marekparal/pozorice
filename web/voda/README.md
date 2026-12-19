# Voda v krajině Pozořic – samostatný web

Nezávislý statický web o zadržování vody v krajině Pozořic a osady Jezera.
Je to samostatná část webu Pozořice: s ostatními částmi sdílí jen `../config.js`
(přepínač volitelných PHP služeb) a odkaz zpět na rozcestník.

## Co je uvnitř

| Cesta | Obsah |
| --- | --- |
| `index.html` | úvod s interaktivní animací lesního deště |
| `prehled.html` | příběh, mapa, tabulka VPO, co udělat, příklady, peníze, zapojit se, zdroje |
| `pro-zastupitele.html` + `pro-zastupitele.pdf` | podklad pro zastupitelstvo, tři usnesení, FAQ, podpis pod podnět |
| `mapa.html` | mapa na celou obrazovku (OSM / ortofoto ČÚZK / ZTM ČÚZK, vrstvy); překryvy: I.–III. vojenské mapování (VÚGTK Chartae Antiquae, XYZ dlaždice), ortofoto 50. let (CENIA WMS jen v EPSG:5514, převod po dlaždicích přes proj4 v `map.js`), reliéf DMR 5G a katastr (ČÚZK WMS); `?pohled=jezera-1840|jezera-1953|relief` |
| `metody.html` | Vaľo (jáma–hráz–jáma), Kubín, Malík (Model Živá krajina), Kravčík; co z toho plyne pro Pozořice |
| `kontakty.html` | veřejné úřední kontakty (LČR LS Bučovice, AOPK JM, Živá krajina, SPÚ, mikroregion, správci dat), ověřeno 27. 10. 2026 |
| `plan.html` | plán práce (kroky se stavem, kdo, termín), jak web používat, novinky |
| `assets/img/jezera-1953.jpg`, `jezera-dnes.jpg` | stejný výřez Jezer 1,4 × 0,8 km (CENIA 1953 CC BY 4.0 / ČÚZK ortofoto), posuvník „1953 / dnes“ na úvodu a na stránce Jezera; `og.jpg` náhled pro sdílení |
| `sitemap.xml` | seznam stránek pro vyhledávače (`robots.txt` patří do kořene domény, tady není) |
| `odeslat.php`, `assets/formular.js` | příjem formulářů (volitelné PHP) a jejich náhrada větou s kontaktem, když PHP není; viz Formuláře |
| `tools/apply_meta.py` | sjednotí navigaci všech stránek a vloží canonical + Open Graph (blok `<!-- meta:share -->`); spustit po přidání stránky |
| `jezera.html` | článek o Jezerech, trati Haltýře a zástavbě (první verze) |
| `v-obci.html` | voda v obci: podíl střech a zpevněných cest, roční odtok, kalkulačka deště, mapa střech a cest, kam teče splašková a dešťová voda; `assets/v-obci.js`, `assets/v-obci.css` |
| `tools/build_obec.py` | z OpenStreetMap spočítá střechy a zpevněné cesty → `data/geo/strechy.geojson`, `data/geo/zpevnene.geojson`, `data/voda-v-obci.json`; čísla v textu `v-obci.html` jsou psaná ručně, po přegenerování je srovnat |
| `dekujeme.html` | potvrzení po odeslání formuláře |
| `assets/` | `style.css`, `map.js` (Leaflet), `site.js`, SVG schémata |
| `data/*.csv` | **jediný zdroj pravdy** pro tabulky a mapu (z rešerše 27. 10. 2026) |
| `data/opatreni-souradnice.csv` | orientační polohy opatření + jak byly odhadnuty |
| `data/*.json`, `data/geo/*.geojson` | generováno skripty, needitovat ručně |
| `podklad/*.md` | rešerše, karta Pozořicka, podklad, zadání, zdroje (vstupní balíček) |
| `tools/build_data.py` | CSV → JSON/GeoJSON + vloží tabulky do HTML mezi `<!-- build:... -->` |
| `tools/osm_fetch.py` | stáhne toky, plochy, les, hranici a body z OpenStreetMap |
| `tools/make_pdf.js` | připraví kopii aktuálního barevného PDF pro menu |

## Technologie

Čisté HTML/CSS/JS bez build kroku a bez npm závislostí; Leaflet 1.9 z CDN
(unpkg, s integrity hash). Zadání doporučovalo Astro; zvoleno je jednodušší
řešení, které běží kdekoli (Netlify, Cloudflare Pages, GitHub Pages, obyčejný
Apache) a nepotřebuje nic instalovat. Markdown v `podklad/` zůstává jako
dokumentace, obsah stránek je psaný ručně v HTML.

## Práce s obsahem

1. Upravit CSV v `data/` (oddělovač `;`, UTF-8, v textech nepoužívat `;`).
2. `python tools/build_data.py` – přegeneruje JSON a tabulky v `prehled.html`
   a `pro-zastupitele.html`. Nová stránka: přidat do `PAGES` a `MENU` v `tools/apply_meta.py`,
   spustit `python tools/apply_meta.py .` a doplnit `sitemap.xml`.
3. `node tools/make_pdf.js` –
   zkopíruje tiskový materiál `zadrzet-vodu-nad-jezerami.pdf` na adresu `pro-zastupitele.pdf` používanou v menu.
4. Lokální náhled: `python -m http.server 8080` v této složce a otevřít
   `http://localhost:8080/`. Mapa přes `file://` nenačte GeoJSON.

Geodata z OSM obnoví `python tools/osm_fetch.py` (Overpass bývá přetížený,
skript zkoušet opakovaně nebo použít `--cache`).

## Společná lišta, mapa webu a hledání

Všechny stránky (i prezentace, animace a `lesni-trasy/`) vkládají v hlavičce
`assets/nav.js`. Skript nahradí původní menu jednotnou lištou: šest skupin
navigace, drobečky „kde jsem“, hledání (klávesa `/`) a dole pás „kam dál“ s
předchozí a další stránkou a s mapou celého webu. Bez JavaScriptu zůstává
původní menu z HTML.

- **Nová stránka:** přidat `<script src="assets/nav.js?v=…"></script>` za
  `</title>`, zapsat ji do pole `MAPA` v `assets/nav.js` a do `PAGES` v
  `tools/build_search.py`.
- **Po změně textů:** `python tools/build_search.py .` přestaví index
  `data/hledani.json` (stránky se dělí podle nadpisů h1/h2 a snímků prezentace).
- **Po změně `nav.js`:** `python tools/build_search.py . --bump` přepíše
  `?v=` ve všech stránkách (CDN drží staré soubory).
- **Animace v prezentaci:** `lesni-dest.html?embed=1` a `svaznice.html?embed=1`
  běží v `zkusebni-linka.html` v rámu. V tomto režimu `nav.js` lištu nevkládá,
  roztáhne přehrávač a klávesy PageUp/PageDown, F a šipky na konci animace
  předává prezentaci.

## Formuláře

Formuláře „pamětníci“ a „podnět“ (v `prehled.html` a `pro-zastupitele.html`)
odesílají na `odeslat.php`. Ten běží jen tam, kde je PHP a kde je v
`../config.js` nastaveno `php: true`: odpověď uloží do souboru ve složce
`../api/var/voda/` (není dostupná z webu) a přesměruje na `dekujeme.html`.
Databázi ani přihlášení nepotřebuje. Bez PHP skript `assets/formular.js`
formuláře nahradí větou s e-mailem provozovatele (`kontakt` v `../config.js`),
a když vyplněný není, s odkazem na `kontakty.html`. Text o GDPR je u obou
formulářů; kdo web provozuje, odpovídá za uložené odpovědi a měl by v něm
uvést sebe.

## Co je potřeba ověřit před zveřejněním

- Úplné znění ÚP po Změně č. 2 (2022): platnost VPO 89–96, 98, 122
  (`https://www.slapanice.cz/progres/lib/files.php?id=14630`, stáhnout ručně).
- Správce/vlastník lesa (katastr) – web zatím píše „ověřujeme“.
- Přesné polohy opatření z výkresu 1c ÚP; dnes jsou orientační
  (`data/opatreni-souradnice.csv`, sloupec `poznamka_polohy`).
- Historické odvodnění: data/geo/meliorace.geojson obsahuje oba celé polygony ZV010 z okresu Brno-venkov, které protínají hranici Pozořic (stavby 0075 a 0078). Zdroj: Zemědělská vodohospodářská správa/Ministerstvo zemědělství, archiv Data meliorací. Výchozí projekt pro Mergin Maps a postup sběru jsou v data/pozorice-mergin.zip. Ověřené nálezy ze synchronizované kopie převede tools/export_nalezy.py.
- Císařské otisky ČÚZK jsou jen v aplikaci Archiv (tokeny), ne jako služba.
- Kontakt na provozovatele: web žádný neuvádí. Doplnit `kontakt` v `../config.js`
  a jméno provozovatele do textů o GDPR u obou formulářů.
- Adresa webu v `tools/apply_meta.py` (`BASE`), viz `tools/set_site_url.py` v kořeni projektu.

## Licence dat

Toky, plochy, les, hranice a body: © přispěvatelé OpenStreetMap, ODbL.
Ortofoto a ZTM: ČÚZK (dlaždice z `ags.cuzk.gov.cz`, podmínky ČÚZK).
Tabulky: ÚP Pozořice 2009 a další zdroje uvedené v `podklad/05-zdroje.md`.
