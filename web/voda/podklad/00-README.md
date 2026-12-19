# Export: Voda v krajině Pozořic – podklady pro stavbu webu

Stav k 27. 10. 2026. Rešerše vznikla v chatu s Claudem (Pozořicko). Všechno v tomto balíčku je buď citováno ze zdroje s URL, nebo výslovně označeno jako odhad / hypotéza / otevřená otázka. Agent, který z toho staví web, by neměl povyšovat odhady na fakta.

## Obsah balíčku

| Soubor | Co obsahuje | K čemu na webu |
| --- | --- | --- |
| `01-reserse-ceska-krajina.md` | Celostátní kontext: metoda jáma–hráz–jáma (Vaľo, Kubín), Živá voda / model Živá krajina (Malík), sítě (ČSOP, Adapterra, HydroMAP, Ľudia a voda), dotační programy | Sekce „Jak to dělají jinde“, „Peníze“ |
| `02-karta-pozoricko.md` | Lokální rešerše: území, Roketnice, Jezera, lesy a vlastníci, územní plán 2009 + Změny 1 a 2, střet voda × zástavba, partneři, otevřené otázky | Hlavní obsah webu, mapa, časová osa |
| `03-podklad-zastupitelstvo.md` | Jednostránkový podklad pro zastupitelstvo městyse (tabulka VPO, první lesní úsek, Jezera, partneři, tři usnesení) | Sekce „Pro zastupitele“ + PDF ke stažení |
| `04-zadani-web.md` | Návrh webu: cíl, publikum, struktura stránek, obsah, mapové vrstvy, technologie, tón, co nedělat | Zadání pro agenta |
| `05-zdroje.md` | Všechny zdroje s URL, včetně toho, co se nepodařilo otevřít | Sekce „Zdroje“, fact-check |
| `06-sekce-realita.md` | Proč sedm opatření leží (ÚP nic nestaví, Panská zahrada 10 let, poldry na cizích polích, Haltýře) a doporučené opravy počtů | Sekce „Proč to nejde samo“, hlavička, tabulka VPO, Peníze |
| `data/opatreni-up.csv` | Vodní opatření z ÚP Pozořice 2009 (VPO) se stavem | Mapová vrstva + tabulka |
| `data/partneri-dotace.csv` | Partneři, programy, role, odkazy | Sekce „Peníze a partneři“ |
| `data/priklady-cr.csv` | Realizované příklady v ČR/SK s čísly | Sekce „Jak to dělají jinde“ |

## Dvě věci, které agent musí vědět

1. **Vlastník lesa** je hypotéza na úrovni „velmi pravděpodobně“: Lesy ČR, LS Bučovice (honitba „Pozořice – les“ 577 ha). Není ověřeno v katastru. Na webu psát „lesy ve správě Lesů ČR (ověřujeme)“, dokud se nepotvrdí.
2. **Úplné znění ÚP po Změně č. 2 (2022)** se nepodařilo stáhnout (robots). Tabulka VPO vychází z ÚP 2009. Zpráva o uplatňování 2013 říká, že Změna č. 1 „prověří potřebu zachování nezrealizovaných VPS a VPO“ – některá opatření tedy mohla být ze změn vypuštěna. Před publikací je nutné otevřít soubor https://www.slapanice.cz/progres/lib/files.php?id=14630 ručně a tabulku zkontrolovat.

## Souřadnice a mapy

Souřadnice jednotlivých opatření nejsou v balíčku – ÚP je má jen ve výkresech (1b, 1c), které jsou PDF na webu městyse a ORP Šlapanice. Agent by měl: (a) stáhnout výkres VPS/VPO (1c) z https://pozorice.cz nebo https://www.slapanice.cz/platna-upd-pozorice, (b) georeferencovat nebo ručně odečíst polohu tratí (Kopaniny, Vinohrádky, V pekle, Kněží hora, Haltýře, Panská zahrada, Vrchní lány, Čtvrtě) a (c) uložit jako GeoJSON. Orientační bod: Pozořice 49.2097 N, 16.7908 E; pramen Roketnice 49.2332 N, 16.7933 E (Wikipedie).
