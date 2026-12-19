# Zadání: web „Voda pro Roketnici“ (pracovní název)

Alternativní názvy: „Jezera bez jezer“, „Pozořice, voda, les“, „Roketnice.voda“. Doména k rozhodnutí; doporučení: vlastní doména mimo doménu obce, aby web nebyl vnímán jako oficiální hlas úřadu.

## 1. Cíl a publikum

**Cíl:** z rozptýlených faktů udělat jedno místo, kde si zastupitel, soused, revírník nebo úředník AOPK za pět minut přečte, co je v Pozořicích s vodou, co už obec schválila, co se dá udělat a za co. Druhotný cíl: sbírat lidi (mapování, pamětníci, podpisy pod podnět zastupitelstvu).

**Publikum, v tomto pořadí:**
1. Zastupitelé a rada městyse Pozořice (15 lidí) – potřebují jednostránkový podklad a tři usnesení.
2. Obyvatelé Pozořic a Jezer (2 400) – příběh místa, mapa, „co můžu udělat já“.
3. Odborní partneři (LČR, AOPK, MENDELU, kraj, SPÚ) – věcná stránka, zdroje, kontakty.
4. Sousední obce mikroregionu Roketnice – replikovatelnost.

**Tón:** věcný, místní, bez aktivistického slovníku, bez nepřátel. Obec je partner, ne protistrana; starostka už vodu na Jezerách sama navrhla. Každé číslo má zdroj. Pochybnosti se přiznávají („ověřujeme“), ne zamlčují.

## 2. Struktura (jednostránkový web s kotvami + 3 samostatné podstránky)

```
/                  Hlavní stránka (scroll)
  #pribeh          Jezera 1710 → 2026: od šesti rybníčků k zástavbě
  #mapa            Interaktivní mapa
  #schvaleno       Co už obec schválila (tabulka VPO se stavem)
  #co-udelat       Tři kroky: les · Jezera · pole
  #jinde           Jak to dělají jinde (Beskydy, Zdoňov, Běhařovice, Gelnica)
  #penize          Kdo to zaplatí (programy + termíny)
  #zapojit-se      Co můžete udělat vy (HydroMAP, pamětníci, podnět)
  #zdroje          Zdroje
/pro-zastupitele   Podklad (HTML + PDF ke stažení), tři usnesení, FAQ
/mapa              Mapa na celou obrazovku s přepínáním vrstev
/jezera            Samostatný příběh Jezer: historie, staré mapy, zástavba, Haltýře
```

## 3. Obsah jednotlivých sekcí

### #pribeh – „Jezera bez jezer“
Časová osa (horizontální, 6–8 bodů):
- 1710 – osada Jezera založena na panské mýtině, jméno podle četných jezírek
- 1836–52 – II. vojenské mapování (sem patří overlay staré mapy)
- 1942/47 – sloučení s Pozořicemi
- 1970s – meliorace (systematická drenáž, ÚP ji zmiňuje jako stávající)
- 2009 – ÚP: 8 vodních opatření jako VPO
- 2016 – Změna č. 1: bydlení v trati Haltýře (1.6), tam kde ÚP má nádrž
- 2023–24 – nádrž Panská zahrada, 10,5 mil. Kč
- 2026 – zbývajících 7 opatření čeká; sucho pokračuje
Pod osou: citace starostky ze zpravodaje 3/2023 (parafráze, s odkazem). Název ulic „Na rybníčku“ a „Na rybníku“ jako důkaz, že rybníčky byly.

### #mapa – Interaktivní mapa (Leaflet / MapLibre)
Vrstvy (přepínatelné):
1. Podklad: OpenStreetMap / mapy.cz (API) / ČÚZK ortofoto (WMS `https://ags.cuzk.gov.cz/arcgis2/services/ORTOFOTO/MapServer/WMSServer`).
2. Historie: II. vojenské mapování a císařské otisky – ČÚZK Archivní mapy nabízí WMS/WMTS (ověřit aktuální URL na archivnimapy.cuzk.gov.cz); fallback: georeferencovaný screenshot z mapy.cz vrstvy „19. století“ s uvedením zdroje.
3. Vodní opatření z ÚP 2009 (GeoJSON z `data/opatreni-up.csv` po doplnění souřadnic): barva podle stavu – zelená realizováno, oranžová nerealizováno, šedá nejisté po Změně č. 2. Popup: číslo VPO, název, trať, stav, zdroj.
4. Toky: Roketnice, Pozořický, Tvaroženský, Kovalovický, Hostěnický, Vítovický potok (OSM waterway data přes Overpass).
5. Les: hranice lesa (OSM landuse=forest), s poznámkou o správci (LČR – ověřujeme); návrh první etapy na S3 (ručně zakreslená linie, jen po dohodě s LČR).
6. Zástavba: zastavitelné plochy na Jezerách (K1, K2, K3, L1, L2, P1–P5) – z výkresu ÚP, orientačně.
7. ÚSES: K 132, RBC 201 Vítovické údolí, LBC Čtvrtě, LBK 7 Niva Roketnice.
Interakce: kliknutí na opatření otevře kartu; tlačítko „Nahlásit, co jste viděli“ vede na HydroMAP.

### #schvaleno – tabulka
Převzít tabulku z `03-podklad-zastupitelstvo.md`. Nad tabulkou věta: „Pro veřejně prospěšná opatření může obec pozemky vyvlastnit a má předkupní právo. Tento nástroj má 17 let.“ Pod tabulkou výrazná poznámka: „Stav po Změně č. 2 (2022) ověřujeme.“

### #co-udelat – tři karty
1. **Les:** jáma–hráz–jáma, 1 km linek, 300 jam, partner LČR + Kubín + MENDELU. Ilustrace: schematický řez linkou (jáma – hrázka – jáma), SVG.
2. **Jezera:** najít šest rybníčků, jeden vrátit. Kroky: staré mapy → pamětníci → AOPK PPK.
3. **Pole:** poldry a příkopy z ÚP přes KPÚ a kraj.

### #jinde – 4 karty s čísly
Beskydy 615 jam/1,5 km · Gelnica 60 % → ~100 % · Zdoňov 1 000 m³ v jedné lokalitě, top 10 Stockholm Water Prize · Běhařovice 8 mokřadů, Cena za krajinu 2024. Vše z `data/priklady-cr.csv`.

### #penize
Tabulka z `01-reserse-ceska-krajina.md`, část 5. Zvýraznit termíny: krajská výzva (zpravidla leden–březen), MZe nádrže (září–říjen), OPŽP (poslední výzvy období). Datum aktualizace.

### #zapojit-se
- Stáhnout HydroMAP a projít „svůj“ úsek potoka (odkaz na AOPK).
- Formulář „Pamatujete si rybníčky na Jezerách?“ (jméno nepovinné, popis místa, případně foto) – ukládat jednoduše (Netlify Forms / Formspree / Supabase).
- Podnět zastupitelstvu: text ke stažení + možnost připojit podpis (jméno, ulice). Pozor: GDPR, uvést účel a správce.
- Kontakt na provozovatele webu, ne na úřad.

### /pro-zastupitele
HTML verze podkladu + PDF, tři usnesení v citovatelném znění, FAQ: „Kolik to stojí obec?“ (projektová dokumentace, zbytek dotace), „Kdo to postaví?“ (Rezekvítek, Aquasys, místní firmy), „Co na to LČR?“ (precedens Beskydy, Jizerky), „Nebude to zdržovat výstavbu?“ (VPO jsou v ÚP od 2009; Haltýře je jediný střet, řešitelný etapizací).

### /jezera
Dlouhý článek: historie, staré mapy side-by-side (slider), současná zástavba K1/K2/K3/L1/L2/P1–P5 s čísly RD, trať Haltýře (prameniště + nádrž VPO 90 vs. bydlení 1.6), co se stane s odtokem při zastavění (regulativ 10 l/s/ha a součinitel 0,4 z ÚP – obec si to sama uložila), návrh: vrátit jednu vodní plochu před další etapou výstavby.

## 4. Technologie (doporučení)

- **Generátor:** Astro (nebo 11ty) – statický web, Markdown jako zdroj obsahu (tyto soubory jdou použít přímo), rychlý na mobilu.
- **Mapa:** Leaflet + leaflet-side-by-side (slider starých map), GeoJSON v `/public/data/`. MapLibre, pokud bude WMTS ČÚZK.
- **Data:** CSV v tomto balíčku → převést na JSON při buildu; jeden zdroj pravdy pro tabulky i mapu.
- **Formuláře:** Netlify Forms nebo Formspree (bez vlastního backendu). Pokud sbírat podpisy, Supabase s RLS.
- **Hosting:** Netlify / Cloudflare Pages, vlastní doména.
- **Grafika:** 2–3 vlastní SVG (řez linkou, schéma malého vodního cyklu, mapa mikroregionu). Žádné stock fotky; vlastní fotky z terénu (Roketnice, Jezera, paseky).
- **Jazyk:** čeština; žádná angličtina v UI.
- **Přístupnost:** kontrast, popisky map, tabulky čitelné i bez mapy.
- **SEO:** title „Voda v krajině Pozořic“, strukturovaná data pro článek, sitemap.

## 5. Co nedělat

- Nepsat, že lesy patří LČR / že VPO platí, dokud se to neověří – používat „ověřujeme“.
- Nepřipisovat nikomu výroky, které nejsou ve zdroji; starostku citovat jen parafrází s odkazem na zpravodaj.
- Nekreslit navržený úsek do mapy jako „plán“, dokud není dohoda s LČR – jen „návrh k jednání“.
- Nepoužívat fotky lidí bez souhlasu.
- Nekopírovat text z ÚP ani zpravodaje doslova v dlouhých pasážích; parafrázovat a odkazovat.
- Nestavět web jako kampaň proti výstavbě; postavit ho jako „voda před další etapou“.

## 6. Minimální první verze (1 den práce agenta)

1. Hlavní stránka s časovou osou, tabulkou VPO a třemi kartami „co udělat“.
2. Mapa s podkladem, toky z OSM a 10 body opatření (souřadnice zatím orientační z názvů tratí – označit jako přibližné).
3. /pro-zastupitele s podkladem a PDF.
4. Formulář „pamětníci“.
Staré mapy, side-by-side slider a /jezera článek jako druhá iterace.
