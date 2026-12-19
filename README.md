# Pozořice – mapy, model a data o obci

Sada samostatných webových stránek o městysi Pozořice: 3D model obce, historický
atlas, voda v krajině, rozpočet, zaniklá osada Poustka a hrad Vildenberk.
Rozcestník je `web/index.html`.

Celý web je ve složce `web/` a běží **jen ze souborů**: stačí ji nahrát na jakýkoli
hosting. Nepotřebuje databázi, přihlašování ani sestavení (build). Dvě funkce navíc
(živé polohy autobusů, formuláře ve Vodě) jsou volitelné a potřebují PHP; bez něj
se samy skryjí.

## Co je kde

| Cesta | Obsah |
| --- | --- |
| `web/index.html` | rozcestník s devíti dlaždicemi |
| `web/3D/` | 3D model obce (three.js): terén, domy, služby, spotřeba, svoz odpadu, zprávy z obce, sezónní družicové snímky |
| `web/vyvoj/` | historický atlas (mapy 1826–dnes, vývoj zástavby, les, zeleň) |
| `web/voda/` | web o zadržování vody v krajině; vlastní návod je ve `web/voda/README.md` |
| `web/rozpocet/` | rozpočet obce 2024–2026; návod ve `web/rozpocet/README.md` |
| `web/poustka/`, `web/vildenberk/` | zaniklá osada Poustka, hrad Vildenberk (jedna stránka o 12 MB s vloženým modelem) |
| `web/data/` | data, která 3D model a atlas čtou za běhu (viz Data) |
| `web/config.js` | jediné nastavení webu: přepínač volitelného PHP a kontakt na provozovatele |
| `web/api/` | volitelné služby v PHP (nad soubory, bez databáze) |
| `tools/` | obnova dat a jízdních řádů, změna adresy webu, převzetí z původního umístění |
| `.github/workflows/refresh.yml` | týdenní obnova dat přes GitHub Actions |
| `docs/predavaci-protokol.md` | co se předává a co musí nový správce rozhodnout a doplnit |
| `docs/zdroje-a-licence.md` | odkud jsou mapy, data a knihovny a za jakých podmínek je jejich poskytovatelé dávají |

## Náhled na vlastním počítači

```
python -m http.server 8000 --directory web
```

a otevřít `http://localhost:8000/`. Přímo ze souboru (`file://`) stránky data
nenačtou. S volitelným PHP: `php -S 127.0.0.1:8000 -t web`.

## Nasazení

Nahrát obsah složky `web/` do libovolné složky na serveru. Odkazy mezi stránkami
jsou relativní, web tedy funguje v kořeni domény i v podsložce.

1. **Adresa webu.** Kanonické odkazy, značky pro sdílení a `sitemap.xml` obsahují
   celou adresu. Před nahráním ji nastavte:
   `python tools/set_site_url.py https://www.example.cz/pozorice`
   (adresa složky `web/` na serveru, bez lomítka na konci; dnešní hodnota je v `tools/site.json`).
2. **Typy souborů.** Server musí umět vydat `.json`, `.geojson`, `.gpx`, `.webp`,
   `.md` a `.mp4`. Apache a nginx to umí. IIS neznámé přípony odmítne (404);
   do `web.config` ve složce webu pak patří:

   ```xml
   <configuration>
     <system.webServer>
       <staticContent>
         <remove fileExtension=".json" /><mimeMap fileExtension=".json" mimeType="application/json" />
         <remove fileExtension=".geojson" /><mimeMap fileExtension=".geojson" mimeType="application/geo+json" />
         <remove fileExtension=".gpx" /><mimeMap fileExtension=".gpx" mimeType="application/gpx+xml" />
         <remove fileExtension=".webp" /><mimeMap fileExtension=".webp" mimeType="image/webp" />
         <remove fileExtension=".md" /><mimeMap fileExtension=".md" mimeType="text/markdown; charset=utf-8" />
       </staticContent>
     </system.webServer>
   </configuration>
   ```

   Tento úryvek nebyl na IIS vyzkoušen; web byl ověřen na Apache a na místním serveru.
3. **Co nahrávat nemusíte:** `web/api/` (pokud nechcete PHP), `web/*/tools/`
   a soubory `README.md`. Složku `web/voda/podklad/` nahrajte, stránky Vody na dva
   její soubory odkazují.

Bez PHP jsou ve složce `web/api/` jen neaktivní soubory. Kdo je nahraje na server,
kde PHP neběží, měl by složku vynechat, aby server nevydával zdrojový kód skriptů
(neobsahují hesla, jen je to zbytečné).

## Data

| Soubor | Co to je | Jak se obnovuje |
| --- | --- | --- |
| `web/data/waste.json` | kalendář svozu odpadu | automaticky z veřejného kalendáře obce (Google Calendar, iCal) |
| `web/data/seasons/` | čtyři sezónní družicové snímky + `manifest.json` | automaticky (Sentinel-2 přes Microsoft Planetary Computer, ESA WorldCover) |
| `web/data/civic.json`, `region-civic.json` | zprávy z obce a z okolí v 3D modelu | **ručně**; žádný automatický zdroj nemají |
| `web/3D/transit.json` | výřez jízdních řádů autobusů (IDS JMK) pro 3D model, s omezenou platností | ručně: `python tools/build_transit.py` po každé změně jízdních řádů |
| `web/data/comments.json` | komentáře k domům v atlasu, archiv z původního webu | neobnovuje se; atlas je ukazuje jen ke čtení |
| ostatní data ve `web/3D/`, `web/vyvoj/`, `web/voda/data/`, `web/rozpocet/data/` | terén, budovy, mapy, tabulky | jednorázově připravená; postupy jsou v návodech jednotlivých částí |

Automatická obnova (svoz odpadu a snímky) jde spustit třemi způsoby:

- ručně: `php tools/refresh.php` (PHP 8.2+ s rozšířeními `curl` a `gd`) a změněné
  soubory ve `web/data/` nahrát na server;
- **GitHub Actions**: `.github/workflows/refresh.yml` to dělá každé pondělí a změny
  sám uloží do repozitáře; na server je pak musí dostat nasazení. Kdo automatiku
  nechce, soubor smaže;
- na serveru s PHP: plánovač hostingu volá `api/refresh.php?key=…` (viz níže).

Když se kalendář svozu neobnoví déle než 35 dní, 3D model ho přestane ukazovat jako
aktuální. Zprávy z obce stárnou tiše: kdo web převezme, měl by je buď udržovat, nebo
panel vypnout.

## Volitelné služby v PHP

Potřebují PHP 8.2+ a zapisovatelnou pracovní složku. Databázi nepoužívají.

1. Ve `web/config.js` nastavit `php: true`.
2. `web/api/config.example.php` zkopírovat jako `web/api/config.php` a vyplnit
   (`config.php` do gitu nepatří).
3. Na serveru bez `.htaccess` (IIS, nginx) nastavit `var_dir` mimo složku webu.

| Služba | Co dělá |
| --- | --- |
| `api/transit.php` | živé polohy autobusů v 3D modelu; sběr je společný pro všechny návštěvníky a nejvýš jednou za pět minut |
| `voda/odeslat.php` | přijme formuláře „pamětníci“ a „podnět“, uloží je do souboru v pracovní složce, volitelně pošle upozornění e-mailem |
| `api/refresh.php?key=…` | obnova dat přes web pro plánovač hostingu; bez klíče v `config.php` je vypnutá, složka `web/data/` musí být zapisovatelná |

Formuláře ukládají jméno, kontakt a text, který člověk napíše. Kdo web provozuje, je
správcem těchto údajů a měl by v textu u formulářů uvést sebe.

Bez PHP se formuláře nahradí větou s kontaktem. Ten se bere z položky `kontakt` ve
`web/config.js` (e-mail provozovatele); dokud je prázdná, věta odkazuje na stránku
s veřejnými kontakty.

## Na co web sahá ven

Stránky si za běhu načítají: mapové dlaždice a služby (OpenStreetMap, ČÚZK, CENIA,
VÚGTK), knihovnu Leaflet a proj4 z CDN (unpkg, jsDelivr), písmo z Google Fonts a
počasí z Open-Meteo. Bez připojení k nim fungují stránky jen zčásti (chybí podkladové
mapy). Web neměří návštěvnost a neukládá cookies.

## Známé nedostatky

- **Jízdní řády v 3D modelu platily do 12. 12. 2026** a autobusy podle nich se od té
  doby nezobrazují. Obnovit je zatím nešlo: veřejný balíček dopravce z 18. 12. 2026
  neobsahuje soubor `trips.txt`. Až bude úplný, stačí spustit `python tools/build_transit.py`.
- Stránka Vildenberk vypíše do konzole prohlížeče chybu
  `THREE.Object3D.add: object not an instance of THREE.Object3D`; model se přesto zobrazí.
- Web neuvádí, kdo ho provozuje, a nemá vlastní kontakt. Doplnit ho musí ten, kdo
  ho zveřejní (viz `docs/predavaci-protokol.md`).
- Projekt nemá automatické testy. Před vydáním byl prověřen procházením všech
  odkazů a ručním průchodem stránek.

## Odkud projekt je

Vznikl jako součást webu arcs.cz a byl z něj vyčleněn. Skript
`tools/import_from_arcs.py` přenáší změny z původního umístění do tohoto
repozitáře; kdo projekt převezme, ho nepotřebuje a může ho smazat. Další úpravy
původního autora přicházejí jako běžné commity, které si lze převzít přes git.

## Licence

Projekt nemá stanovenou licenci. O tom, zda a jakou dostane, rozhodne ten, kdo
ho převezme. Mapy, data a knihovny třetích stran mají vlastní podmínky – přehled
a povinné uvedení zdrojů je v `docs/zdroje-a-licence.md`.
