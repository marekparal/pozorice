# Zdroje a licence

Přehled je sestavený z popisků, které jsou přímo na stránkách. Kdo web zveřejní
na jiné adrese, musí popisky zdrojů na stránkách zachovat. Řádky označené
**ověřit** nemají otevřenou licenci výslovně uvedenou nebo se ji nepodařilo
dohledat; podmínky si u poskytovatele potvrdí ten, kdo web bude provozovat.

## Vlastní práce

Zdrojový kód, vlastní texty, kresby, schémata, animace, 3D model a ručně sestavené
tabulky (`web/voda/data/*.csv`, `web/rozpocet/data/smlouvy.json`,
`web/data/civic.json`) **nemají stanovenou licenci**. Rozhodne o ní ten, kdo projekt
převezme. Fakta v tabulkách pocházejí z veřejných zdrojů uvedených u tabulek.

## Mapy a data třetích stran

| Zdroj | Kde se používá | Podmínky |
| --- | --- | --- |
| ČÚZK – Ortofoto ČR, ZTM, DMR 5G, DMP 1G, katastrální mapa, RÚIAN, archivní ortofota | 3D model (terén, budovy), atlas (výřezy map ve `web/vyvoj/maps/`), Voda, Poustka | CC BY 4.0, uvádět „© ČÚZK“ |
| OpenStreetMap | cesty, toky, plochy, budovy; podkladová mapa | ODbL, uvádět „© přispěvatelé OpenStreetMap“ |
| CENIA a GEODIS BRNO – historická ortofotomapa 50. let | atlas, Voda, les 1953 | CC BY 4.0, uvádět „© CENIA 2010 a © GEODIS BRNO, spol. s r.o. 2010“ |
| Ministerstvo obrany ČR (VGHMÚř Dobruška) – podkladové letecké snímky 50. let | tytéž vrstvy | uvádět „© MO ČR 2009“; **ověřit** podmínky pro uložené výřezy |
| VÚGTK – Chartae Antiquae (I.–III. vojenské mapování) | mapa Vody, načítá se za běhu ze serveru VÚGTK | **ověřit** podmínky užití; v projektu nejsou uložené kopie |
| AOPK ČR | návrhy opatření a související vrstvy ve Vodě a u Poustky | CC BY 4.0, uvádět „© AOPK ČR“ |
| Copernicus Sentinel-2 (přes Microsoft Planetary Computer) | sezónní snímky ve `web/data/seasons/` | volné užití, uvádět „Contains modified Copernicus Sentinel data“ |
| ESA WorldCover 2021 | maska krajinného pokryvu u sezónních snímků | CC BY 4.0, uvádět „© ESA WorldCover project 2021“ |
| Monitor státní pokladny (Ministerstvo financí), Registr smluv, ČSÚ | Rozpočet | veřejná otevřená data, uvádět zdroj |
| Zemědělská vodohospodářská správa / Ministerstvo zemědělství – data meliorací | Voda (`meliorace.geojson`, balíček pro Mergin Maps) | uvádět zdroj; **ověřit** podmínky dalšího šíření |
| KORDIS JMK – jízdní řády IDS JMK (veřejný GTFS) | `web/3D/transit.json` | **ověřit** licenci u poskytovatele, uvádět zdroj |
| KORDIS JMK – polohy vozidel | živé autobusy (jen se zapnutým PHP), načítá se za běhu | **ověřit**; data se čtou z veřejné mapy dopravce, licence není uvedena |
| OSRM (router.project-osrm.org) nad daty OpenStreetMap | průběh tras autobusů mezi zastávkami v `web/3D/transit.json` | ODbL, uvádět „© přispěvatelé OpenStreetMap“ |
| kalendář svozu odpadu městyse Pozořice (veřejný Google kalendář) | `web/data/waste.json` | veřejně zveřejněné termíny; **ověřit** s obcí, že s převzetím souhlasí |
| Open-Meteo | počasí v 3D modelu, načítá se za běhu | CC BY 4.0, bezplatně pro nekomerční užití |
| názvy a přibližné polohy keší (geocaching) | vrstva ve 3D modelu (`web/3D/geocaching-data.js`) | **ověřit**; jde o opis veřejného seznamu, ne o vlastní data |
| územní plán Pozořic a další podklady | tabulky a texty Vody | zdroje jsou vyjmenované ve `web/voda/podklad/05-zdroje.md` |

## Knihovny

| Knihovna | Kde | Licence |
| --- | --- | --- |
| three.js + OrbitControls | `web/3D/three.min.js`, `web/3D/OrbitControls.js`, vloženo i ve `web/vildenberk/index.html` | MIT |
| proj4js | `web/3D/vendor/proj4.js`, jinde z CDN jsDelivr | MIT (`web/3D/vendor/proj4-LICENSE.md`) |
| SunCalc | `web/3D/vendor/suncalc.js` | BSD 2-Clause (`web/3D/vendor/suncalc-LICENSE.txt`) |
| Leaflet 1.9.4 | z CDN unpkg | BSD 2-Clause |
| písma DM Sans a Playfair Display | z Google Fonts | SIL Open Font License 1.1 |

## Osobní údaje

Stránky uvádějí veřejné úřední a firemní kontakty (lékaři, lékárna, úřady, správci
lesa a dat) tak, jak je tyto subjekty samy zveřejňují. `web/data/comments.json`
obsahuje komentáře návštěvníků původního webu pod přezdívkou.
