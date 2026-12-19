# Předávací protokol

Stav k 19. 12. 2026. Protokol říká, co se předává, co k tomu nepatří a co musí
rozhodnout nebo doplnit ten, kdo web převezme. Technický návod je v `README.md`.

## Co se předává

Celý web je ve složce `web/` a běží jen ze souborů, bez databáze a přihlašování.

| Část | Složka | Stav |
| --- | --- | --- |
| rozcestník | `web/index.html` | hotový |
| 3D model obce | `web/3D/` | hotový; jízdní řády autobusů prošlé (viz Známé nedostatky) |
| historický atlas | `web/vyvoj/` | hotový; komentáře k domům jen jako archiv ke čtení |
| voda v krajině | `web/voda/` | hotový; formuláře fungují jen s volitelným PHP |
| rozpočet obce 2024–2026 | `web/rozpocet/` | stav dat k 2. 12. 2026 |
| zaniklá osada Poustka | `web/poustka/` | hotová |
| hrad Vildenberk | `web/vildenberk/` | hotový |

K tomu nástroje v `tools/`, volitelné služby v PHP ve `web/api/` a týdenní obnova
dat v `.github/workflows/refresh.yml`.

## Co se nepředává

- Databáze, uživatelské účty a přihlašování původního webu. Projekt je nepotřebuje.
- Psaní nových komentářů v atlasu. Dosavadní komentáře jsou v `web/data/comments.json`.
- Neveřejné a rozpracované části původního webu (pozemky, rozpracovaná skladba
  rozpočtu, správcovské nástroje atlasu).
- Klíče a hesla. V repozitáři žádné nejsou.

## Co musí nový správce rozhodnout a doplnit

1. **Adresa webu.** Kanonické odkazy, značky pro sdílení a `sitemap.xml` zatím
   ukazují na původní adresu `https://arcs.cz/pozorice`. Před zveřejněním ji změní
   jeden příkaz:
   `python tools/set_site_url.py https://www.example.cz/slozka`
   Jedno místo příkaz nezmění: dokument `web/voda/pro-zastupitele.pdf` (a jeho
   shodná kopie `zadrzet-vodu-nad-jezerami.pdf`) obsahuje odkaz na původní adresu
   a popisek „Místní trasy dle ARCS“. Jeho zdrojová předloha v projektu není;
   dokument je potřeba upravit v editoru PDF, nebo vytvořit znovu.
2. **Provozovatel a kontakt.** Web neuvádí, kdo ho provozuje, a nemá vlastní
   kontakt. Doplnit:
   - e-mail provozovatele do položky `kontakt` ve `web/config.js` (ukáže se ve Vodě
     místo vypnutých formulářů);
   - jméno provozovatele do textů o zpracování osobních údajů u formulářů ve
     `web/voda/prehled.html` a `web/voda/pro-zastupitele.html` (dnes „provozovatel
     tohoto webu“);
   - patičku Vody, která dnes říká „Nezávislá soukromá iniciativa, není oficiálním
     webem městyse Pozořice“, pokud to po převzetí přestane platit.
3. **Licence.** Projekt nemá stanovenou licenci. Zda a jakou dostane kód, texty,
   kresby a model, rozhodne nový správce.
4. **Podmínky cizích podkladů.** Mapy, data a knihovny třetích stran jsou
   v projektu ponechané tak, jak je používal původní web. Přehled je
   v `docs/zdroje-a-licence.md`. U řádků označených „ověřit“ (vojenské letecké
   snímky, staré mapy VÚGTK, meliorace, jízdní řády a polohy vozidel KORDIS,
   kalendář svozu, názvy keší) nejsou podmínky užití výslovně uvedené a potvrdit
   si je musí ten, kdo web provozuje.
5. **Formuláře a PHP.** Bez PHP web funguje, jen bez živých poloh autobusů a bez
   formulářů. Kdo PHP zapne, stává se správcem osobních údajů z formulářů
   (jméno, kontakt, text) a vyplní `web/api/config.php` podle vzoru
   `config.example.php`, včetně adresy pro upozornění (`voda_mail_to`).
6. **Zprávy z obce v 3D modelu** (`web/data/civic.json`, `region-civic.json`) se
   píší ručně a stárnou tiše. Buď je udržovat, nebo panel vypnout.
7. **Jmenované osoby.** Stránky uvádějí jen veřejné úřední a firemní kontakty
   a jména autorů zveřejněných prací a výroků. Archiv komentářů obsahuje
   přezdívky návštěvníků původního webu. Zda je ponechat, je na novém správci.

## Obnova dat a spolupráce přes git

- Kalendář svozu odpadu a sezónní družicové snímky obnovuje jednou týdně
  GitHub Actions a změny samo uloží do repozitáře. Jde spustit i ručně
  (Actions → Obnova dat → Run workflow) nebo vypnout v nastavení repozitáře.
  Na server se obnovená data dostanou až dalším nasazením složky `web/`.
- Původní autor může na projektu dál pracovat. Jeho úpravy přicházejí jako
  commity v tomto repozitáři; kdo má vlastní kopii (fork), převezme si je
  běžným `git pull` nebo žádostí o začlenění a sám rozhodne, které chce.
- Úpravy nového správce patří přímo do složky `web/`. Skript
  `tools/import_from_arcs.py` slouží jen k přenosu z původního umístění a po
  úplném převzetí ho lze smazat.

## Známé nedostatky

- **Jízdní řády v 3D modelu platily do 12. 12. 2026.** Autobusy podle nich se od
  té doby nezobrazují. Veřejný balíček dopravce z 18. 12. 2026 je neúplný (chybí
  `trips.txt`); až bude úplný, obnoví je `python tools/build_transit.py`.
- Stránka Vildenberk vypíše do konzole prohlížeče chybu; model se přesto zobrazí.
- Projekt nemá automatické testy.

## Co nebylo vyzkoušeno

- Nasazení na IIS. Nastavení typů souborů v `README.md` je podle dokumentace.
- `tools/build_transit.py` na úplných datech dopravce; prošel jen na zkušebním vzorku.
- Běh týdenní obnovy v GitHub Actions; stejný skript prošel při ručním spuštění.
