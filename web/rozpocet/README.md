# Rozpočet Pozořic 2024–2026

Statická stránka: rozpočty městyse Pozořice, plán a skutečnost, výdaje podle oblastí,
příjmy, stavba základní školy, úvěry, dotace a smlouvy. Grafy jsou čisté SVG/HTML bez knihoven.

| Soubor | Obsah |
| --- | --- |
| `index.html` | texty stránky; čísla v textu jsou psaná ručně (ověřená 2. 12. 2026) |
| `assets/rozpocet.js` | grafy, tabulky, filtry; čte oba JSON soubory |
| `assets/rozpocet.css` | vzhled (paleta ověřená validátorem dataviz, světlý režim jako ostatní stránky o Pozořicích) |
| `data/rozpocet.json` | **generováno** z Monitoru MF skriptem `tools/build_data.py`, needitovat ručně |
| `data/smlouvy.json` | **ručně** sepsané smlouvy, dodatky, dotace, úvěry, podíly obcí, dotace spolkům, připravované akce |
| `tools/build_data.py` | stáhne konsolidované údaje z API Monitoru (`monitor.statnipokladna.gov.cz/api`) |
| `assets/zaci.js` | grafy „Kolik dětí bude do školy chodit“ (narození v 5 obcích, žáci + odhad); samostatně vedle rozpocet.js |
| `data/zaci.json` | **generováno** `tools/build_zaci.py`: narození ČSÚ (OBY01B01, cache `tools/cache/csu-narozeni.json`), žáci z výročních zpráv ZŠ (ručně ve skriptu), odhad do 2036/37 |

## Aktualizace

1. Nový měsíc v Monitoru: v `tools/build_data.py` změnit období roku 2026 (`"2026": "2610"` = říjen)
   a `PERIOD_LABEL` a spustit `python web/rozpocet/tools/build_data.py` (stažená data si ukládá do `tools/cache/`,
   složka vznikne při prvním spuštění). Až bude rok 2026 uzavřený, použít `2612` a přidat 2027.
2. Ručně srovnat čísla v textu `index.html` (KPI dlaždice, odstavce) s novým JSON.
3. Nové usnesení zastupitelstva (dodatky ke smlouvě o dílo na školu atd.) dopsat do `data/smlouvy.json`.
4. Zvednout `?v=` u CSS/JS v `index.html` a u `data/*.json` v `rozpocet.js` (prohlížeče a CDN drží staré soubory).

## API Monitoru (zjištěno z frontendu)

- `rozpocet/druhovy?obdobi=RRMM&ic=00282375&uzemi=true&cast=p|v` – příjmy/výdaje podle druhu (třída → položka)
- `rozpocet/odvetvovy?obdobi=RRMM&ic=00282375&uzemi=true&cast=v` – výdaje podle paragrafů
- `ucetni-jednotka/vyvoj-dluh-stav-bu?ic=00282375` – dluh a peníze na účtech podle rozvahy (poslední rok = poslední čtvrtletí)
- `obdobi` – seznam období (`loadID`)
- API nedává rozpad paragraf × položka (parametr `paragraf` ignoruje). Ten bere `build_data.py` z otevřených dat:
  `data/extrakty/csv/FinM/RRRR_MM_Data_CSUIS_FINM.zip` (~25 MB, soubor `FINM201_*.csv`, tabulka `000200` = výdaje),
  řádky Pozořic se ukládají do `tools/cache/finm-RRMM.csv`. Paragraf 6330 (převody mezi vlastními účty) se vynechává,
  pak součty sedí s API na korunu. Záporná čísla mají znaménko za číslem (`429.00-`). Extrakt za rok 2026 MF zatím
  nevydalo (k 2. 12. 2026 je poslední 2025_12); jakmile vyjde, stačí znovu spustit `build_data.py`.
- Smlouvy v `data/smlouvy.json` mají ručně doplněné `paragrafy`, `polozka`, `prijmy`, `sekce` a `prubeh` (dodatky):
  podle nich stránka propojuje smlouvy s rozbalenými paragrafy a ukazuje detail smlouvy.

## Zdroje mimo Monitor

Rozpočty, rozpočtová opatření, závěrečné účty a FIN 2-12 na pozorice.cz (stránky „Rozpočet a rozpočtová
opatření 2024/2025/2026“), výpisy usnesení zastupitelstva, tabule Modernizačního fondu a publicita IROP
na stránce „Přístavba ZŠ Pozořice“, registr smluv přes Hlídač státu. Obec bez rozšířené působnosti
nemusí smlouvy do registru vkládat, proto jsou hlavním zdrojem usnesení.
