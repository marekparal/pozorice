/* Voda v krajině Pozořic – společná lišta všech stránek.
   Jedna mapa webu (MAPA) → hlavní navigace, drobečky „kde jsem", vyhledávání a patička „kam dál".
   Skript se vkládá do <head> každé stránky; bez JavaScriptu zůstává původní menu v HTML.
   ?embed=1: stránka s animací běží uvnitř prezentace (bez lišty, klávesy posílá prezentaci).
   Index pro hledání staví tools/build_search.py do data/hledani.json. */
(function () {
  "use strict";
  var script = document.currentScript;
  var BASE = new URL("../", script.src).href;
  var html = document.documentElement;
  var params = new URLSearchParams(location.search);

  /* ---------- animace vložená do prezentace ---------- */
  if (params.get("embed") === "1") {
    html.classList.add("pv-embed");
    var es = document.createElement("style");
    es.textContent = "#pageMode,#full{display:none!important}html.pv-embed{overflow:hidden}";
    document.head.appendChild(es);
    var up = function (msg) { if (window.parent !== window) window.parent.postMessage(msg, location.origin); };
    var playBtn = function () { return document.getElementById("play"); };
    var playing = function () { var b = playBtn(); return !!b && /^Pozastavit/.test(b.getAttribute("aria-label") || ""); };
    document.addEventListener("DOMContentLoaded", function () {
      var p = document.getElementById("player");
      if (!p) return;
      if (document.getElementById("pageMode")) { p.classList.add("full-page"); html.classList.add("page-open"); }
      else p.classList.add("full");
    });
    window.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key, d = 0;
      if (k === "Escape") { e.stopImmediatePropagation(); return; }
      if (e.target && e.target.closest && e.target.closest("select")) return;
      if (k === "PageDown") d = 1;
      else if (k === "PageUp") d = -1;
      else if ((k === "ArrowRight" || k === "ArrowLeft") && !e.shiftKey) {
        var r = document.querySelector("#scrub,#time");
        if (r && k === "ArrowRight" && Number(r.value) >= Number(r.max) - 0.06) d = 1;
        if (r && k === "ArrowLeft" && Number(r.value) <= 0.06) d = -1;
      } else if (k === "f" || k === "F") { e.preventDefault(); e.stopImmediatePropagation(); up({ pv: "fs" }); return; }
      if (d) { e.preventDefault(); e.stopImmediatePropagation(); up({ pv: "slide", d: d }); }
    }, true);
    window.addEventListener("message", function (e) {
      if (e.origin !== location.origin || !e.data) return;
      var b = playBtn();
      if (!b) return;
      if (e.data.pv === "pause" && playing()) b.click();
      if (e.data.pv === "play" && !playing()) b.click();
    });
    return;
  }

  /* ---------- mapa webu ---------- */
  var MAPA = [
    { id: "prehled", t: "Přehled", items: [
      ["index.html", "Úvod: Voda v krajině Pozořic"],
      ["prehled.html", "Přehled opatření"],
      ["prehled.html#pribeh", "Příběh: od rybníčků k zástavbě"],
      ["prehled.html#mapa", "Mapa opatření"],
      ["prehled.html#schvaleno", "Co už obec schválila"],
      ["prehled.html#realita", "Proč to nejde samo"],
      ["prehled.html#co-udelat", "Co udělat: les · Jezera · pole"],
      ["prehled.html#lide-a-voda", "Kdo se vodě věnuje"],
      ["prehled.html#mereni", "Co se dá změřit"],
      ["prehled.html#jinde", "Jak to dělají jinde"],
      ["prehled.html#penize", "Kdo to zaplatí"],
      ["prehled.html#zdroje", "Zdroje"]
    ] },
    { id: "zastupitele", t: "Pro zastupitele", items: [
      ["zkusebni-linka.html", "Prezentace: Jáma–hráz–jáma nad Jezerami"],
      ["pro-zastupitele.html", "Podklad a tři usnesení"],
      ["pro-zastupitele.pdf?v=3a66c5cb", "Barevný podklad k tisku (PDF, 8 stran)"]
    ] },
    { id: "les", t: "Les", items: [
      ["plan.html", "První etapa v lese · 50 m na S3"],
      ["lesni-dest.html", "Animace: jámy nad lesní cestou"],
      ["odvodneni-lesa.html", "3D animace: odtok po lesních cestách"],
      ["svaznice.html", "Animace: rozrušení staré svážnice"],
      ["hlavni-faze.html", "Navazující etapa · linky S3–S5"],
      ["dotace-lesni-linka.html", "Rozpočet a dotace"],
      ["lesni-trasy/index.html", "Kudy voda odtéká z lesa"],
      ["lesni-trasy/les-nad-jezery.html", "Lesní cesty nejblíž Jezerům"]
    ] },
    { id: "obec", t: "Obec", items: [
      ["jezera.html", "Jezera: historie a zástavba"],
      ["../vyvoj/", "Pozořice v čase · mapa růstu obce"],
      ["v-obci.html", "Voda v obci: střechy, cesty, kanalizace"],
      ["mapa.html", "Mapa na celou obrazovku"]
    ] },
    { id: "priklady", t: "Příklady a metody", items: [
      ["metody.html", "Metody a lidé: Vaľo, Kubín, Malík"],
      ["mereni.html", "Co víme o odtoku z lesních cest"],
      ["boserpalske-mlaky.html", "Boserpalské mláky (Slovenský ráj)"],
      ["velky-javornik-mosty.html", "Velký Javorník a revír Mosty"],
      ["zasova-zubri.html", "Zašová a Zubří"],
      ["rajecka-dolina.html", "Fačkov, Pisková dolina"]
    ] },
    { id: "projekt", t: "O projektu", items: [
      ["plan-praci.html", "Plán práce a novinky"],
      ["kontakty.html", "Kontakty: na koho se obrátit"],
      ["prehled.html#zapojit-se", "Co můžete udělat vy"],
      ["dekujeme.html", "Děkujeme", "skryte"]
    ] }
  ];

  /* ---------- kde jsem ---------- */
  var rel = location.href.split(/[?#]/)[0];
  rel = rel.indexOf(BASE) === 0 ? rel.slice(BASE.length) : "";
  if (rel === "" || rel === "index.htm") rel = "index.html";
  if (rel === "lesni-trasy/") rel = "lesni-trasy/index.html";
  var here = null, hereGroup = null, order = [];
  MAPA.forEach(function (g) {
    g.items.forEach(function (it) {
      var plain = it[0].indexOf("#") < 0;
      if (plain && it[0].charAt(0) !== "/" && !/\.pdf(?:[?#]|$)/.test(it[0]) && it[2] !== "skryte") order.push({ g: g, it: it });
      if (plain && it[0] === rel) { here = it; hereGroup = g; }
    });
  });
  var kompakt = rel === "zkusebni-linka.html";   /* prezentace: lišta se nelepí, kvůli výšce snímku */
  var bezPaticky = rel === "mapa.html";

  function url(href) { return (href.charAt(0) === "/" ? location.origin : BASE) + href; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- styly ---------- */
  html.classList.add("pv-on");
  var gs = document.createElement("style");
  gs.textContent =
    "html.pv-on header.top{display:none!important}" +
    "html.pv-on{scroll-padding-top:calc(var(--pv-h,4.6rem) + .6rem)}" +
    "#pv-bar{display:block;position:sticky;top:0;z-index:1100}" +
    "#pv-bar.pv-kompakt{position:relative}" +
    "#pv-dal{display:block;clear:both}" +
    "html:fullscreen #pv-bar,html:fullscreen #pv-dal,html.page-open #pv-bar,html:has(main.full) #pv-bar{display:none}" +
    "html.pv-on body:has(>main.map-stage){height:calc(100vh - var(--pv-h,4.6rem));height:calc(100dvh - var(--pv-h,4.6rem))}" +
    "@media print{#pv-bar,#pv-dal{display:none!important}}";
  document.head.appendChild(gs);

  var TOKENS = ":host{--ink:#1f2a2e;--soft:#4b5a60;--paper:#fbfaf6;--paper2:#f1efe7;--line:#d9d5c8;--voda:#2b6f9e;--vodad:#1d4f72;--les:#2f5d4b;" +
    "font:15px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans',sans-serif;color:var(--ink);text-align:left}" +
    "*{box-sizing:border-box}[hidden]{display:none!important}a{color:inherit}button{font:inherit;color:inherit;cursor:pointer}" +
    "a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #c17826;outline-offset:1px}";

  var CSS = TOKENS +
    ".bar{background:rgba(251,250,246,.97);border-bottom:1px solid var(--line)}" +
    ".row{display:flex;align-items:center;gap:6px;max-width:76rem;margin:0 auto;padding:0 14px;min-height:46px}" +
    ".brand{display:flex;align-items:center;gap:7px;font:700 17px/1.15 Georgia,'Times New Roman','Noto Serif',serif;text-decoration:none;margin-right:auto;white-space:nowrap;padding:6px 0}" +
    ".brand svg{width:22px;height:22px;flex:none}" +
    ".groups{display:flex;align-items:center;gap:1px}" +
    ".g{position:relative}" +
    ".gb{border:0;background:none;padding:4px 6px;font-size:13px;border-radius:5px;color:var(--soft);white-space:nowrap}" +
    ".gb:hover,.g.open .gb{background:var(--paper2);color:var(--ink)}" +
    ".gb[aria-current]{color:var(--vodad);font-weight:650;box-shadow:inset 0 -3px 0 var(--voda)}" +
    ".gb::after{content:'';display:inline-block;margin-left:6px;border:4px solid transparent;border-top-color:currentColor;border-bottom:0;vertical-align:middle;opacity:.6}" +
    ".dd{display:none;position:absolute;top:100%;left:0;min-width:17rem;max-width:min(24rem,92vw);margin:0;padding:6px;list-style:none;background:#fffefa;border:1px solid var(--line);border-radius:8px;box-shadow:0 10px 28px rgba(31,42,46,.18)}" +
    ".g.vpravo .dd{left:auto;right:0}" +
    ".g.open .dd{display:block}" +
    ".dd a{display:block;padding:4px 8px;font-size:13px;border-radius:5px;text-decoration:none;color:var(--ink)}" +
    ".dd a:hover{background:var(--paper2)}" +
    ".dd a[aria-current]{background:#e4eef4;color:var(--vodad);font-weight:650}" +
    ".dd .kotva a{padding-left:22px;color:var(--soft);font-size:14px}" +
    ".hledat,.burger{display:flex;align-items:center;gap:6px;border:1px solid #b9c4c0;background:#fff;border-radius:999px;padding:4px 8px;font-size:13px;min-height:26px;white-space:nowrap}" +
    ".hledat:hover,.burger:hover{border-color:var(--voda);color:var(--vodad)}" +
    ".hledat svg{width:16px;height:16px}" +
    ".hledat kbd{font:12px system-ui,sans-serif;color:var(--soft);border:1px solid var(--line);border-radius:4px;padding:0 4px}" +
    ".burger{display:none}" +
    ".crumb{background:var(--paper2);border-top:1px solid #e6e2d6;font-size:13px;color:var(--soft)}" +
    ".crumb ol{display:flex;flex-wrap:wrap;align-items:center;gap:2px 0;list-style:none;margin:0 auto;padding:4px 14px;max-width:76rem}" +
    ".crumb li+li::before{content:'›';margin:0 7px;color:#8b9796}" +
    ".crumb a,.crumb button{text-decoration:underline;text-decoration-color:#b9c4c0;text-underline-offset:2px;border:0;background:none;padding:0;font-size:12px;color:inherit}" +
    ".crumb a:hover,.crumb button:hover{color:var(--vodad)}" +
    ".crumb [aria-current]{color:var(--ink);font-weight:650}" +
    "@media(max-width:1020px){" +
    ".burger{display:flex}.hledat kbd{display:none}" +
    ".groups{display:none;position:absolute;left:0;right:0;top:46px;flex-direction:column;align-items:stretch;gap:0;background:#fffefa;border-bottom:1px solid var(--line);box-shadow:0 14px 28px rgba(31,42,46,.2);max-height:calc(100vh - 60px);max-height:calc(100dvh - 60px);overflow:auto;padding:4px 10px 14px}" +
    ".bar{position:relative}.bar.menu .groups{display:flex}" +
    ".gb{width:100%;text-align:left;padding:7px 5px 3px;font-weight:700;color:var(--ink);cursor:default;background:none!important;box-shadow:none!important}.gb::after{display:none}" +
    ".dd,.g.open .dd{display:block;position:static;border:0;box-shadow:none;padding:0;max-width:none;background:none}" +
    ".dd .kotva{display:none}" +
    "}" +
    "@media(max-width:600px){.crumb ol{flex-wrap:nowrap}.crumb li{white-space:nowrap}.crumb li.voda{display:none}.crumb li:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}}" +
    "@media(max-width:430px){.brand{font-size:15px}.hledat span{display:none}.row{padding:0 10px}.crumb ol{padding:4px 10px}}" +
    /* hledání */
    "dialog{border:0;border-radius:12px;padding:0;width:min(46rem,calc(100vw - 20px));max-height:min(44rem,calc(100vh - 40px));max-height:min(44rem,calc(100dvh - 40px));margin-top:5vh;box-shadow:0 24px 70px rgba(0,0,0,.35);color:var(--ink);background:#fffefa;overflow:hidden}" +
    "dialog[open]{display:flex;flex-direction:column}" +
    "dialog::backdrop{background:rgba(20,35,32,.5)}" +
    ".q{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line)}" +
    ".q svg{width:20px;height:20px;flex:none;color:var(--soft)}" +
    ".q input{flex:1;min-width:0;font:inherit;font-size:18px;border:0;background:none;color:inherit;padding:4px 0;outline:none}" +
    ".q button{border:1px solid #b9c4c0;background:#fff;border-radius:6px;padding:3px 7px;font-size:13px}" +
    ".vysl{overflow:auto;padding:6px;margin:0;list-style:none;flex:1}" +
    ".vysl a{display:block;padding:9px 10px;border-radius:7px;text-decoration:none}" +
    ".vysl a:hover,.vysl a.akt{background:#e4eef4}" +
    ".vysl .kde{font-size:12.5px;color:var(--soft)}" +
    ".vysl .nad{font-weight:650;color:var(--vodad);margin:1px 0}" +
    ".vysl .uk{font-size:14px;color:var(--soft)}" +
    ".vysl mark{background:#ffe9a8;color:inherit;border-radius:2px;padding:0 1px}" +
    ".info{padding:10px 16px;font-size:13.5px;color:var(--soft);border-top:1px solid var(--line)}" +
    ".rozc{padding:8px 16px 14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:4px 18px}" +
    ".rozc b{display:block;margin:8px 0 2px;font-size:13px;color:var(--soft);text-transform:uppercase;letter-spacing:.04em}" +
    ".rozc a{display:block;padding:3px 0;text-decoration:none}.rozc a:hover{text-decoration:underline}";

  var CSS_DAL = TOKENS +
    "nav{margin:38px 0 0;background:var(--paper2);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}" +
    ".in{max-width:76rem;margin:0 auto;padding:18px 16px 22px}" +
    ".pager{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 16px}" +
    ".pager a{flex:1 1 15rem;display:block;padding:6px 9px;font-size:13px;border:1px solid #b9c4c0;border-radius:9px;background:#fffefa;text-decoration:none}" +
    ".pager a:hover{border-color:var(--voda)}" +
    ".pager small{display:block;font-size:12.5px;color:var(--soft)}" +
    ".pager b{color:var(--vodad)}" +
    ".pager .dalsi{text-align:right}" +
    "h2{font:700 13px/1.2 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.05em;color:var(--soft);margin:0 0 8px}" +
    ".cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(13.5rem,1fr));gap:14px 22px}" +
    ".cols b{display:block;margin:0 0 3px;font-size:14px}" +
    ".cols a{display:block;padding:2px 0;font-size:14px;color:var(--soft);text-decoration:none}" +
    ".cols a:hover{color:var(--vodad);text-decoration:underline}" +
    ".cols a[aria-current]{color:var(--ink);font-weight:650}" +
    ".cols a[aria-current]::before{content:'● ';color:var(--voda);font-size:10px;vertical-align:1px}";

  var IKONA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c4 6 7 9.5 7 13a7 7 0 0 1-14 0c0-3.5 3-7 7-13z" fill="#2b6f9e"/></svg>';
  var LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.6-4.6"/></svg>';

  /* ---------- lišta ---------- */
  var host = document.createElement("div");
  host.id = "pv-bar";
  if (kompakt) host.className = "pv-kompakt";
  var root = host.attachShadow({ mode: "open" });

  function polozka(it) {
    if (it[2] === "skryte") return "";
    var kotva = it[0].indexOf("#") > 0;
    var cur = !kotva && it[0] === rel ? ' aria-current="page"' : "";
    return '<li' + (kotva ? ' class="kotva"' : "") + '><a href="' + esc(url(it[0])) + '"' + cur + ' data-h="' + esc(it[0]) + '">' + esc(it[1]) + "</a></li>";
  }
  var groupsHtml = MAPA.map(function (g, i) {
    var cur = hereGroup === g ? ' aria-current="true"' : "";
    return '<div class="g' + (i >= MAPA.length - 2 ? " vpravo" : "") + '" data-g="' + g.id + '"><button type="button" class="gb" aria-expanded="false"' + cur + ">" + esc(g.t) + '</button><ul class="dd">' + g.items.map(polozka).join("") + "</ul></div>";
  }).join("");

  var crumbs = '<li><a href="' + BASE + '../">Pozořice</a></li>' +
    '<li class="voda"><a href="' + esc(url("index.html")) + '">Voda v krajině Pozořic</a></li>';
  if (hereGroup) {
    crumbs += '<li><button type="button" data-open="' + hereGroup.id + '">' + esc(hereGroup.t) + "</button></li>";
    crumbs += '<li><span aria-current="page" id="tady">' + esc(rel === "index.html" ? "Úvod" : here[1]) + "</span></li>";
  } else {
    crumbs += '<li><span aria-current="page">' + esc((document.title || "").split(/\s[|·–]\s/)[0]) + "</span></li>";
  }

  root.innerHTML = "<style>" + CSS + "</style>" +
    '<div class="bar"><div class="row">' +
    '<a class="brand" href="' + esc(url("index.html")) + '">' + IKONA + "Voda v krajině Pozořic</a>" +
    '<nav class="groups" aria-label="Hlavní navigace">' + groupsHtml + "</nav>" +
    '<button type="button" class="hledat" aria-haspopup="dialog" title="Hledat v celém webu (klávesa /)">' + LUPA + "<span>Hledat</span><kbd>/</kbd></button>" +
    '<button type="button" class="burger" aria-expanded="false">Menu</button>' +
    "</div>" +
    '<nav class="crumb" aria-label="Kde právě jste"><ol>' + crumbs + "</ol></nav></div>" +
    '<dialog aria-label="Hledání v celém webu"><div class="q">' + LUPA +
    '<input type="search" placeholder="Hledat v celém webu: bagr, dotace, Jezera, svážnice…" autocomplete="off" spellcheck="false" aria-label="Hledaný výraz">' +
    '<button type="button" class="zavrit">Zavřít</button></div>' +
    '<ul class="vysl" role="listbox" aria-label="Výsledky"></ul><div class="rozc"></div><div class="info" aria-live="polite"></div></dialog>';

  html.appendChild(host);

  var bar = root.querySelector(".bar");
  var burger = root.querySelector(".burger");
  var gEls = Array.prototype.slice.call(root.querySelectorAll(".g"));
  var uzky = window.matchMedia("(max-width:1020px)");

  function zavriVse(krome) {
    gEls.forEach(function (g) {
      if (g === krome) return;
      g.classList.remove("open");
      g.firstChild.setAttribute("aria-expanded", "false");
    });
  }
  function otevri(g, ano) {
    if (ano) zavriVse(g);
    g.classList.toggle("open", ano);
    g.firstChild.setAttribute("aria-expanded", String(ano));
  }
  function menu(ano) {
    bar.classList.toggle("menu", ano);
    burger.setAttribute("aria-expanded", String(ano));
    burger.textContent = ano ? "Zavřít" : "Menu";
  }
  gEls.forEach(function (g) {
    var cas;
    g.firstChild.addEventListener("click", function () {
      if (uzky.matches) return;
      otevri(g, !(g.classList.contains("open") && g.dataset.klik === "1"));
      g.dataset.klik = g.classList.contains("open") ? "1" : "";
    });
    g.addEventListener("pointerenter", function (e) {
      if (uzky.matches || e.pointerType !== "mouse") return;
      clearTimeout(cas); g.dataset.klik = ""; otevri(g, true);
    });
    g.addEventListener("pointerleave", function (e) {
      if (uzky.matches || e.pointerType !== "mouse") return;
      cas = setTimeout(function () { if (g.dataset.klik !== "1") otevri(g, false); }, 220);
    });
  });
  burger.addEventListener("click", function () { menu(!bar.classList.contains("menu")); });
  document.addEventListener("pointerdown", function (e) {
    if (e.target === host) return;
    zavriVse(null); gEls.forEach(function (g) { g.dataset.klik = ""; });
    if (bar.classList.contains("menu")) menu(false);
  });
  root.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    zavriVse(null); if (bar.classList.contains("menu")) menu(false);
  });
  root.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a");
    if (a && a.closest(".groups")) { zavriVse(null); menu(false); }
    var o = e.target.closest && e.target.closest("[data-open]");
    if (o) {
      if (uzky.matches) { menu(true); return; }
      var g = root.querySelector('.g[data-g="' + o.dataset.open + '"]');
      otevri(g, true); g.dataset.klik = "1"; g.firstChild.focus();
    }
  });

  function vyska() { html.style.setProperty("--pv-h", host.offsetHeight + "px"); }
  vyska();
  if ("ResizeObserver" in window) new ResizeObserver(vyska).observe(host);

  /* ---------- hledání ---------- */
  var dlg = root.querySelector("dialog"), inp = dlg.querySelector("input"), vysl = dlg.querySelector(".vysl"), info = dlg.querySelector(".info"), rozc = dlg.querySelector(".rozc");
  var index = null, nacitam = false, akt = -1;

  rozc.innerHTML = MAPA.map(function (g) {
    return "<div><b>" + esc(g.t) + "</b>" + g.items.filter(function (it) { return it[0].indexOf("#") < 0 && it[2] !== "skryte"; }).map(function (it) {
      return '<a href="' + esc(url(it[0])) + '">' + esc(it[1]) + "</a>";
    }).join("") + "</div>";
  }).join("");

  /* malá písmena bez diakritiky, délka textu se nemění (kvůli pozicím pro úryvek) */
  function fold(s) {
    return s.toLowerCase().replace(/[^\u0000-\u007f]/g, function (c) {
      var d = c.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return d.length === c.length ? d : c;
    });
  }
  /* hrubé odříznutí české koncovky: „svážnici" najde „svážnice", „bagrem" najde „bagr" */
  function kmen(w) {
    if (w.length < 5 || /^\d/.test(w)) return w;
    var k = w.replace(/(ami|emi|ymi|imi|ych|ich|ach|ech|eho|emu|ove|ovi|ou|em|um|om|ym|im|am|mi|ho|mu)$/, "");
    if (k.length < 4) k = w;
    var k2 = k.replace(/[aeiouy]+$/, "");
    return k2.length >= 4 ? k2 : k;
  }
  function nacti() {
    if (index || nacitam) return;
    nacitam = true;
    info.textContent = "Načítám index…";
    var den = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    fetch(url("data/hledani.json?v=d7ad8c89&d=" + den)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
      index = data.map(function (e) {
        return { u: e.u, p: e.p, h: e.h || "", t: e.t || "", fp: fold(e.p), fh: fold(e.h || ""), ft: fold(e.t || "") };
      });
      nacitam = false; hledej();
    }).catch(function () { nacitam = false; info.textContent = "Index hledání se nepodařilo načíst. Zkuste to prosím znovu."; });
  }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function hledej() {
    var q = fold(inp.value).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; });
    akt = -1;
    if (!q.length) { vysl.innerHTML = ""; vysl.hidden = true; rozc.hidden = false; info.textContent = index ? "Napište aspoň dvě písmena. Hledá se v textech všech stránek i ve snímcích prezentace." : info.textContent; return; }
    if (!index) { nacti(); return; }
    var res = q.map(function (w) { return new RegExp("(^|[^a-z0-9])" + reEsc(kmen(w)), "g"); });
    var out = [];
    index.forEach(function (e) {
      var body = 0, prvni = -1;
      for (var i = 0; i < res.length; i++) {
        var re = res[i], b = 0, m;
        re.lastIndex = 0; if (re.test(e.fh)) b += 20;
        re.lastIndex = 0; if (re.test(e.fp)) b += 4;
        re.lastIndex = 0; var n = 0;
        while ((m = re.exec(e.ft)) && n < 4) { if (n === 0 && (prvni < 0 || i === 0)) prvni = m.index + m[1].length; n++; }
        b += n * 2;
        if (!b) return;
        body += b;
      }
      out.push({ e: e, b: body, pos: prvni });
    });
    out.sort(function (a, b) { return b.b - a.b; });
    var celkem = out.length;
    out = out.slice(0, 40);
    function znac(text, od, kolik) {
      var kus = text.slice(od, od + kolik), f = fold(kus), znacky = [];
      res.forEach(function (re) { var m; re.lastIndex = 0; while ((m = re.exec(f))) { var s = m.index + m[1].length, k = s; while (k < f.length && /[a-z0-9\u0080-￿]/.test(f[k])) k++; znacky.push([s, k]); if (m.index === re.lastIndex) re.lastIndex++; } });
      znacky.sort(function (a, b) { return a[0] - b[0]; });
      var h = "", p = 0;
      znacky.forEach(function (z) { if (z[0] < p) return; h += esc(kus.slice(p, z[0])) + "<mark>" + esc(kus.slice(z[0], z[1])) + "</mark>"; p = z[1]; });
      return h + esc(kus.slice(p));
    }
    vysl.innerHTML = out.map(function (o, i) {
      var e = o.e, od = 0, uk = "", cil = url(e.u), slovo = "";
      if (o.pos >= 0) {
        od = Math.max(0, o.pos - 70);
        if (od > 0) { var sp = e.t.indexOf(" ", od); if (sp > 0 && sp < o.pos) od = sp + 1; }
        uk = (od > 0 ? "… " : "") + znac(e.t, od, 210) + (od + 210 < e.t.length ? " …" : "");
        var k = o.pos; while (k < e.t.length && /[^\s.,;:!?()„“"·–]/.test(e.t[k])) k++;
        slovo = e.t.slice(o.pos, k);
      } else if (e.t) uk = esc(e.t.slice(0, 200)) + (e.t.length > 200 ? " …" : "");
      if (slovo && "fragmentDirective" in document && !/zkusebni-linka/.test(e.u)) cil += (e.u.indexOf("#") < 0 ? "#" : "") + ":~:text=" + encodeURIComponent(slovo).replace(/-/g, "%2D");
      return '<li role="option"><a href="' + esc(cil) + '" data-i="' + i + '"><div class="kde">' + esc(e.p) + '</div><div class="nad">' + znac(e.h || e.p, 0, 200) + '</div><div class="uk">' + uk + "</div></a></li>";
    }).join("");
    vysl.hidden = false; rozc.hidden = true; vysl.scrollTop = 0;
    info.textContent = celkem ? (celkem > 40 ? "Zobrazeno prvních 40 z " + celkem + " míst. Zpřesněte dotaz." : "Nalezeno míst: " + celkem + ". Šipkami ↑ ↓ vyberete, Enter otevře.") : "Nic nenalezeno. Zkuste kratší slovo nebo jiný tvar.";
  }
  function oznac(n) {
    var a = vysl.querySelectorAll("a");
    if (!a.length) return;
    akt = (n + a.length) % a.length;
    Array.prototype.forEach.call(a, function (x, i) { x.classList.toggle("akt", i === akt); });
    a[akt].scrollIntoView({ block: "nearest" });
  }
  function hledani() {
    zavriVse(null); menu(false);
    if (document.fullscreenElement) return;
    if (!dlg.open) dlg.showModal();
    inp.focus(); inp.select();
    nacti(); hledej();
  }
  var odklad;
  inp.addEventListener("input", function () { clearTimeout(odklad); odklad = setTimeout(hledej, 90); });
  inp.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); oznac(akt + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); oznac(akt - 1); }
    else if (e.key === "Enter") { var a = vysl.querySelectorAll("a"); if (a.length) { e.preventDefault(); a[akt < 0 ? 0 : akt].click(); } }
  });
  /* klávesy z dialogu nesmí dojít ke stránce (prezentace a animace mají vlastní zkratky) */
  ["keydown", "keyup", "keypress"].forEach(function (t) { dlg.addEventListener(t, function (e) { e.stopPropagation(); }); });
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg || (e.target.closest && e.target.closest(".zavrit"))) { dlg.close(); return; }
    if (e.target.closest && e.target.closest("a")) setTimeout(function () { dlg.close(); }, 0);
  });
  root.querySelector(".hledat").addEventListener("click", hledani);
  window.addEventListener("keydown", function (e) {
    var t = e.target;
    var pise = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "")) && t.type !== "range";
    if ((e.key === "/" && !pise && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K"))) {
      if (dlg.open) return;
      e.preventDefault(); e.stopImmediatePropagation(); hledani();
    }
  }, true);

  /* ---------- po načtení stránky: patička „kam dál", sekce úvodní stránky ---------- */
  function hotovo() {
    if (!bezPaticky) {
      var dal = document.createElement("div");
      dal.id = "pv-dal";
      var r2 = dal.attachShadow({ mode: "open" });
      var i = -1;
      order.forEach(function (o, n) { if (o.it === here) i = n; });
      var pager = "";
      if (i > 0) pager += '<a class="pred" href="' + esc(url(order[i - 1].it[0])) + '"><small>← Předchozí · ' + esc(order[i - 1].g.t) + "</small><b>" + esc(order[i - 1].it[1]) + "</b></a>";
      if (i >= 0 && i < order.length - 1) pager += '<a class="dalsi" href="' + esc(url(order[i + 1].it[0])) + '"><small>' + esc(order[i + 1].g.t) + " · Další →</small><b>" + esc(order[i + 1].it[1]) + "</b></a>";
      if (i < 0) pager += '<a href="' + esc(url("index.html")) + '"><small>Zpět</small><b>Úvod: Voda v krajině Pozořic</b></a>';
      var cols = MAPA.map(function (g) {
        return "<div><b>" + esc(g.t) + "</b>" + g.items.filter(function (it) { return it[2] !== "skryte" && (it[0].indexOf("#") < 0 || g.id !== "prehled"); }).map(function (it) {
          return '<a href="' + esc(url(it[0])) + '"' + (it[0] === rel ? ' aria-current="page"' : "") + ">" + esc(it[1]) + "</a>";
        }).join("") + "</div>";
      }).join("");
      r2.innerHTML = "<style>" + CSS_DAL + '</style><nav aria-label="Kam dál"><div class="in"><div class="pager">' + pager + '</div><h2>Celý web Voda v krajině Pozořic</h2><div class="cols">' + cols + "</div></div></nav>";
      var foot = document.querySelector("body > footer");
      if (foot) foot.parentNode.insertBefore(dal, foot); else document.body.appendChild(dal);
    }
    /* přehled: drobečky ukazují sekci, kterou právě čtete */
    if (rel === "prehled.html" && "IntersectionObserver" in window) {
      var tady = root.getElementById("tady"), nazvy = {};
      MAPA.forEach(function (g) { g.items.forEach(function (it) { var m = /^prehled\.html#(.+)$/.exec(it[0]); if (m && !nazvy[m[1]]) nazvy[m[1]] = it[1]; }); });
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (!x.isIntersecting) return;
          tady.textContent = nazvy[x.target.id];
          Array.prototype.forEach.call(root.querySelectorAll(".dd a"), function (a) {
            if (a.dataset.h === "prehled.html#" + x.target.id) a.setAttribute("aria-current", "true");
            else if (a.dataset.h.indexOf("prehled.html#") === 0) a.removeAttribute("aria-current");
          });
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      Object.keys(nazvy).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
    }
    vyska();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hotovo); else hotovo();
})();
