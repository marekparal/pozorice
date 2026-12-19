/* Mapa pro web Voda v krajině Pozořic. Leaflet 1.9 (CDN), data v data/geo/*.geojson.
   Polohy opatření jsou orientační – viz data/opatreni-souradnice.csv.
   Překryvné rastry (celá obrazovka): staré mapy VÚGTK (Chartae Antiquae), ortofoto 50. let CENIA
   (WMS jen v S-JTSK, převádíme po dlaždicích přes proj4), reliéf LiDAR a katastr ČÚZK. */
(function () {
  "use strict";

  var BARVY = { realizovano: "#2f8f4e", nerealizovano: "#c8671f", stav: "#5b6b73", neznama: "#9a9a9a" };
  var STAV_CLS = { realizovano: "stav-ok", nerealizovano: "stav-ne", stav: "stav-info" };
  var JTSK = "+proj=krovak +lat_0=49.5 +lon_0=24.8333333333333 +alpha=30.2881397527778 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=570.8,85.7,462.8,4.998,1.587,5.261,3.56 +units=m +no_defs";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var vpoDetail = {"101":"vpo-101-ctvrte.html","122":"vpo-122-vrchni-lany.html"};

  function popupOpatreni(p) {
    var presnost = p.presnost === "neznama" ? "poloha neznámá, bod je zástupný" : "poloha orientační";
    return (
      "<h4>VPO " + esc(p.vpo_cislo) + " · " + esc(p.nazev) + "</h4>" +
      '<span class="stav ' + (STAV_CLS[p.stav_2026] || "") + '">' + (vpoDetail[p.vpo_cislo] ? "Dokončení celého opatření nedoloženo" : esc(p.stav_text)) + "</span><br>" +
      "<b>Trať:</b> " + esc(p.trat_lokalita) + "<br>" +
      "<b>Typ:</b> " + esc(p.typ_text) + "<br>" +
      (p.poznamka ? "<b>Poznámka:</b> " + esc(p.poznamka) + "<br>" : "") +
      "<b>Zdroj stavu:</b> " + esc(p.zdroj_stavu) + "<br>" +
      "<small>⚠ " + presnost + ": " + esc(p.poznamka_polohy) + "</small>" +
      (vpoDetail[p.vpo_cislo] ? "<p><a href='" + vpoDetail[p.vpo_cislo] + "'>Porovnat návrh s ortofotem</a></p>" : "")
    );
  }

  function vrstvaOpatreni(data) {
    return L.geoJSON(data, {
      pointToLayer: function (f, latlng) {
        var p = f.properties;
        var barva = p.presnost === "neznama" ? BARVY.neznama : BARVY[p.stav_2026] || BARVY.neznama;
        return L.circleMarker(latlng, {
          radius: p.typ === "uses" ? 7 : 9, color: "#fff", weight: 2, fillColor: barva, fillOpacity: 0.95,
          dashArray: p.presnost === "neznama" ? "3 3" : null
        });
      },
      onEachFeature: function (f, layer) {
        layer.bindPopup(popupOpatreni(f.properties), { maxWidth: 320 });
        layer.bindTooltip("VPO " + f.properties.vpo_cislo, { direction: "top", offset: [0, -8] });
      }
    });
  }

  function vrstvaToky(data, hlavni) {
    return L.geoJSON(data, {
      filter: function (f) { return hlavni ? !!f.properties.nazev : true; },
      style: function (f) {
        return { color: f.properties.zatrubneno ? "#8aa9bf" : "#2b6f9e", weight: f.properties.nazev ? 2.5 : 1.2,
                 opacity: 0.9, dashArray: f.properties.zatrubneno ? "4 4" : null };
      },
      onEachFeature: function (f, layer) {
        if (f.properties.nazev) layer.bindTooltip(f.properties.nazev + (f.properties.zatrubneno ? " (zatrubněno)" : ""), { sticky: true });
      }
    });
  }

  function vrstvaPlochy(data) {
    return L.geoJSON(data, {
      style: { color: "#2b6f9e", weight: 1, fillColor: "#5a9fd0", fillOpacity: 0.6 },
      onEachFeature: function (f, layer) {
        var p = f.properties;
        layer.bindTooltip((p.nazev || "vodní plocha bez názvu") + (p.typ ? " · " + p.typ : ""), { sticky: true });
      }
    });
  }

  function vrstvaLes(data) {
    return L.geoJSON(data, { style: { color: "#3d6b3a", weight: 0.6, fillColor: "#3d6b3a", fillOpacity: 0.18, interactive: false } });
  }

  function vrstvaHranice(data) {
    return L.geoJSON(data, { style: { color: "#1f2a2e", weight: 2, dashArray: "6 4", fill: false, interactive: false } });
  }

  function vrstvaBody(data) {
    return L.geoJSON(data, {
      pointToLayer: function (f, latlng) {
        var p = f.properties;
        var ikona = p.typ === "spring" ? "◉" : p.typ === "peak" ? "▲" : "●";
        var html = '<span style="font-size:11px;color:#1f2a2e;background:rgba(255,255,255,.75);padding:0 3px;border-radius:3px;white-space:nowrap">' +
          ikona + " " + esc(p.nazev || "") + (p.vyska ? " " + esc(p.vyska) + " m" : "") + "</span>";
        return L.marker(latlng, { icon: L.divIcon({ className: "", html: html, iconAnchor: [6, 8] }), interactive: false });
      },
      filter: function (f) { return !!f.properties.nazev; }
    });
  }

  function nacti(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });
  }

  /* WMS, který umí jen S-JTSK (EPSG:5514), vykreslený do dlaždic Web Mercatoru.
     Pro každou dlaždici si vyžádáme výřez v S-JTSK a nakreslíme ho na canvas afinní transformací
     spočítanou z rohů (odchylka od afinity je na 1 km pod jeden pixel). Pixely se nečtou, CORS nevadí. */
  var Wms5514 = L.GridLayer.extend({
    options: { tileSize: 256, imgPx: 384, pad: 0.03, pane: "rastr" },
    createTile: function (coords, done) {
      var tile = document.createElement("canvas");
      var size = this.getTileSize();
      tile.width = size.x; tile.height = size.y;
      var self = this;
      if (!window.proj4) { setTimeout(function () { done(new Error("proj4 chybí"), tile); }, 0); return tile; }

      var b = this._tileCoordsToBounds(coords);
      var rohy = [b.getNorthWest(), b.getNorthEast(), b.getSouthEast(), b.getSouthWest()].map(function (ll) {
        return proj4("EPSG:4326", "EPSG:5514", [ll.lng, ll.lat]);
      });
      var xs = rohy.map(function (p) { return p[0]; }), ys = rohy.map(function (p) { return p[1]; });
      var minx = Math.min.apply(null, xs), maxx = Math.max.apply(null, xs), miny = Math.min.apply(null, ys), maxy = Math.max.apply(null, ys);
      var px = (maxx - minx) * this.options.pad, py = (maxy - miny) * this.options.pad;
      minx -= px; maxx += px; miny -= py; maxy += py;
      var W = this.options.imgPx, H = this.options.imgPx;
      var url = this.options.url + (this.options.url.indexOf("?") < 0 ? "?" : "&") +
        "SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&STYLES=&FORMAT=" + encodeURIComponent(this.options.format || "image/jpeg") +
        "&LAYERS=" + encodeURIComponent(this.options.layers) + "&SRS=EPSG:5514&WIDTH=" + W + "&HEIGHT=" + H +
        "&BBOX=" + [minx, miny, maxx, maxy].map(function (v) { return v.toFixed(2); }).join(",");

      /* pixel obrázku (u,v) -> S-JTSK -> WGS84 -> pixel dlaždice */
      var origin = L.point(coords.x * size.x, coords.y * size.y);
      function doTile(u, v) {
        var x = minx + (u / W) * (maxx - minx), y = maxy - (v / H) * (maxy - miny);
        var ll = proj4("EPSG:5514", "EPSG:4326", [x, y]);
        return self._map.project(L.latLng(ll[1], ll[0]), coords.z).subtract(origin);
      }
      var p0 = doTile(0, 0), pu = doTile(W, 0), pv = doTile(0, H);
      var a = (pu.x - p0.x) / W, bb = (pu.y - p0.y) / W, c = (pv.x - p0.x) / H, d = (pv.y - p0.y) / H;

      var img = new Image();
      img.onload = function () {
        var ctx = tile.getContext("2d");
        ctx.setTransform(a, bb, c, d, p0.x, p0.y);
        ctx.drawImage(img, 0, 0, W, H);
        done(null, tile);
      };
      img.onerror = function () { done(new Error("WMS 5514 " + url), tile); };
      img.src = url;
      return tile;
    }
  });

  function porovnaniMap(map, ctrl) {
    var wrapper = L.DomUtil.create("div", "leaflet-pane mapa-porovnani-vyrez", map.getPane("mapPane"));
    var pane = map.createPane("porovnani", wrapper);
    var panel = L.DomUtil.create("div", "mapa-porovnani", map.getContainer());
    panel.innerHTML = '<label>Přechod mezi mapami <input type="range" min="0" max="100" value="50" disabled></label>' +
      '<div class="mapa-porovnani-popis"><span>Podklad</span><span>Překryv</span></div>';
    var input = panel.querySelector("input");
    var layers = [];
    var active = null;
    L.DomEvent.disableClickPropagation(panel);
    L.DomEvent.disableScrollPropagation(panel);

    function umistiVyrez() {
      var origin = map.containerPointToLayerPoint([0, 0]);
      var size = map.getSize();
      wrapper.style.left = origin.x + "px";
      wrapper.style.top = origin.y + "px";
      wrapper.style.width = size.x + "px";
      wrapper.style.height = size.y + "px";
      pane.style.left = -origin.x + "px";
      pane.style.top = -origin.y + "px";
    }

    function prekresliPrechod() {
      var center = Number(input.value) * 1.2 - 10;
      var start = Math.max(0, center - 10);
      var end = Math.min(100, center + 10);
      wrapper.style.maskImage = "linear-gradient(to right, transparent " + start + "%, black " + end + "%)";
      input.setAttribute("aria-valuetext", input.value + " % od levého okraje");
    }

    function obnovOvladani() {
      input.disabled = active === null;
      panel.title = input.disabled ? "V panelu Vrstvy mapy zapněte mapový překryv." : "";
    }

    function pridej(layer, name) {
      layers.push(layer);
      ctrl.addOverlay(layer, name);
      layer.on("add", function () {
        active = layer;
        obnovOvladani();
        queueMicrotask(function () {
          if (active !== layer) return;
          layers.forEach(function (other) { if (other !== layer) map.removeLayer(other); });
        });
      });
      layer.on("remove", function () {
        if (active !== layer) return;
        active = layers.find(function (other) { return map.hasLayer(other); }) || null;
        obnovOvladani();
      });
      return layer;
    }

    map.on("move resize viewreset", umistiVyrez);
    input.addEventListener("input", prekresliPrechod);
    umistiVyrez();
    prekresliPrechod();
    obnovOvladani();
    return pridej;
  }

  function prekryvneRastry(map, ctrl) {
    map.createPane("rastr");
    map.getPane("rastr").style.zIndex = 360; /* katastr nad porovnáním map (350), pod vektory (400) */
    var attrVugtk = 'Staré mapy: <a href="https://chartae-antiquae.cz/cs/mapsets/" rel="noopener">Chartae Antiquae</a>, VÚGTK';
    var pridej = porovnaniMap(map, ctrl);

    function chartae(sada, popis) {
      var l = L.tileLayer("https://www.chartae-antiquae.cz/TMS/" + sada + "/{z}/{x}/{y}", {
        pane: "porovnani", maxNativeZoom: 16, maxZoom: 19, attribution: attrVugtk
      });
      return pridej(l, popis);
    }
    chartae("Military1", "Staré mapy: I. vojenské mapování (1764–1783)");
    var m2 = chartae("Military2", "Staré mapy: II. vojenské mapování (1836–1852)");
    chartae("Military3", "Staré mapy: III. vojenské mapování (1876–1880)");

    var orto50 = null;
    if (window.proj4) {
      proj4.defs("EPSG:5514", JTSK);
      orto50 = new Wms5514({
        url: "https://gis.cenia.cz/mapcache/ortofotomapa_historicka/wms", layers: "orto", format: "image/jpeg",
        pane: "porovnani", maxZoom: 19,
        attribution: 'Historická ortofotomapa © <a href="https://cenia.gov.cz" rel="noopener">CENIA</a> 2010 a © GEODIS BRNO, spol. s r.o. (CC BY 4.0)'
      });
      pridej(orto50, "Ortofoto 50. let (CENIA, snímky 1952–54)");
    }

    var relief = L.tileLayer.wms("https://ags.cuzk.gov.cz/arcgis2/services/dmr5g/ImageServer/WMSServer", {
      layers: "dmr5g:GrayscaleHillshade", format: "image/png", transparent: true, version: "1.3.0",
      pane: "porovnani", maxZoom: 19, attribution: 'Reliéf DMR 5G © <a href="https://geoportal.cuzk.gov.cz" rel="noopener">ČÚZK</a>'
    });
    pridej(relief, "Reliéf z LiDARu (ČÚZK DMR 5G) – hráze, meze, úvozy");

    var katastr = L.tileLayer.wms("https://services.cuzk.gov.cz/wms/wms.asp", {
      layers: "hranice_parcel,parcelni_cisla", format: "image/png", transparent: true, version: "1.3.0",
      pane: "rastr", minZoom: 15, maxZoom: 19, attribution: 'Katastrální mapa © <a href="https://services.cuzk.gov.cz" rel="noopener">ČÚZK</a>'
    });
    ctrl.addOverlay(katastr, "Katastrální mapa (ČÚZK, od přiblížení 15)");

    return { m2: m2, orto50: orto50, relief: relief, pridej: pridej };
  }

  /* opts: { full: bool, base: 'osm'|'orto', dataPrefix } */
  window.vodaMapa = function (elId, opts) {
    opts = opts || {};
    var base = (opts.base === "orto") ? "orto" : "osm";
    var prefix = opts.dataPrefix || "data/geo/";

    var osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">přispěvatelé OpenStreetMap</a>'
    });
    var orto = L.tileLayer("https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19, attribution: 'Ortofoto &copy; <a href="https://geoportal.cuzk.gov.cz">ČÚZK</a>'
    });
    var ztm = L.tileLayer("https://ags.cuzk.gov.cz/arcgis1/rest/services/ZTM_WM/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19, attribution: 'Základní topografická mapa &copy; <a href="https://geoportal.cuzk.gov.cz">ČÚZK</a>'
    });

    var map = L.map(elId, { layers: [base === "orto" ? orto : osm], scrollWheelZoom: !!opts.full });
    map.setView([49.213, 16.80], 13);
    L.control.scale({ imperial: false }).addTo(map);

    var podklady = { "OpenStreetMap": osm, "Ortofoto ČÚZK": orto, "Topografická mapa ČÚZK": ztm };
    var prekryvy = {};
    function selectedView() {
      var fragment = location.hash.slice(1);
      if (["relief", "jezera-1840", "jezera-1826", "jezera-rybnik", "jezera-vojenske"].includes(fragment)) return fragment;
      return new URLSearchParams(location.search).get("pohled");
    }
    var requestedView = opts.full ? selectedView() : null;
    if (opts.full) {
      window.addEventListener("hashchange", function () {
        if (selectedView() !== requestedView) location.reload();
      });
    }
    var rybnikPohled = ["jezera-1826", "jezera-rybnik", "jezera-vojenske"].includes(requestedView);
    var navrhyAopk = requestedView === "aopk-opatreni";
    var aopkPohled = requestedView === "aopk" || navrhyAopk;
    var ctrl = L.control.layers(podklady, prekryvy, { collapsed: !opts.layersPanel && (!opts.full || aopkPohled || window.matchMedia("(max-width: 680px)").matches) }).addTo(map);
    var rastry = opts.full ? prekryvneRastry(map, ctrl) : null;
    if (opts.layersPanel) {
      opts.layersPanel.appendChild(ctrl.getContainer());
    }

    /* Rychlé pohledy: ?pohled=jezera-1840 | jezera-1953 | relief (jen celá obrazovka) */
    var pohled = rybnikPohled ? requestedView : (aopkPohled ? "aopk" : null);
    if (rybnikPohled && opts.layersPanel) document.querySelector(".map-guide").open = false;
    if (aopkPohled) {
      var info = document.querySelector(".map-guide, .mapa-cela-info");
      info.open = false;
      if (opts.layersPanel) {
        info.querySelector(".map-topic-aopk").open = true;
      } else {
        info.querySelector("summary").textContent = "Pasport AOPK · legenda a stažení dat";
      }
    }
    if (rastry) {
      var jezera = L.latLng(49.2171, 16.7961);
      if (requestedView === "jezera-1840") { pohled = requestedView; map.setView(jezera, 16); rastry.m2.addTo(map); }
      else if (requestedView === "jezera-1953" && rastry.orto50) { pohled = requestedView; map.setView(jezera, 16); rastry.orto50.addTo(map); }
      else if (requestedView === "relief") { pohled = requestedView; map.setView(jezera, 15); rastry.relief.addTo(map); }
    }

    var lesniPohled = requestedView === "lesni-trasy";
    if (lesniPohled) pohled = "lesni-trasy";
    var jamyPohled = requestedView === "jamy";
    var vpoPohled = requestedView === "vpo-101" || requestedView === "vpo-122";
    if (jamyPohled || vpoPohled) {
      pohled = requestedView;
      if (opts.layersPanel) document.querySelector(".map-guide").open = false;
      if (vpoPohled) { map.removeLayer(osm); orto.addTo(map); }
    }
    var ulohy = [
      nacti(prefix + "meliorace.geojson").then(function (data) {
        var layer = L.geoJSON(data, {
          style: { color: "#85460b", dashArray: "5 3", weight: 2, fillOpacity: 0.22 },
          onEachFeature: function (feature, polygon) {
            polygon.bindPopup("Historicky odvodněná plocha · " + esc(feature.properties.rok) +
              "<br>Orientační rozsah. Zdroj: Zemědělská vodohospodářská správa/Ministerstvo zemědělství.");
          }
        });
        if (!pohled) layer.addTo(map);
        ctrl.addOverlay(layer, "Historicky odvodněné plochy (ZVHS/MZe)");
      }),
      nacti(prefix + "nalezy.geojson").then(function (data) {
        var layer = L.geoJSON(data, {
          onEachFeature: function (feature, bod) {
            var p = feature.properties;
            bod.bindPopup([p.typ, p.datum, p.voda].filter(Boolean).map(esc).join("<br>"));
          }
        });
        if (!pohled) layer.addTo(map);
        ctrl.addOverlay(layer, "Ověřené terénní nálezy (" + data.features.length + ")");
      }),
      nacti(prefix + "hranice.geojson").then(function (d) { var l = vrstvaHranice(d).addTo(map); ctrl.addOverlay(l, "Hranice obce"); function obec() { map.fitBounds(l.getBounds(), { padding: [10, 10] }); }
        if (opts.planNaUvodu) {
          var button = document.getElementById("cela-obec");
          button.disabled = false; button.onclick = obec;
        } else if (!pohled || (aopkPohled && !navrhyAopk)) obec(); }),
      nacti(prefix + "opatreni.geojson?v=vpo-obrys1").then(function (d) { var l = vrstvaOpatreni(d); if (!aopkPohled && !rybnikPohled && !jamyPohled && !vpoPohled) l.addTo(map); ctrl.addOverlay(l, "Vodní opatření z ÚP 2009 (orientačně)"); l.bringToFront && l.bringToFront(); }),
      nacti(prefix + "toky.geojson").then(function (d) { var l = vrstvaToky(d, !opts.full); if (!aopkPohled && !rybnikPohled) l.addTo(map); ctrl.addOverlay(l, "Vodní toky (OSM)"); }),
      nacti(prefix + "vodni-plochy.geojson").then(function (d) { var l = vrstvaPlochy(d).addTo(map); ctrl.addOverlay(l, "Vodní plochy (OSM)"); })
    ];
    if (opts.full) {
      ulohy.push(nacti(prefix + "jezera-rybnik-1826.geojson").then(function (data) {
        var otisk = L.imageOverlay(data.podklad.soubor, data.podklad.meze, {
          pane: "porovnani", attribution: 'Císařský otisk 1826: ČÚZK / <a href="https://mapy.jmk.cz/geoportal/DATA/MAPOVE-SLUZBY.aspx">JMK</a>',
          alt: "Císařský otisk Jezer s vodní parcelou číslo 70"
        });
        rastry.pridej(otisk, "Císařský otisk 1826 · náves Jezer");
        var rybnik = L.geoJSON(data, {
          style: {color:"#07546c", weight:3, fillColor:"#42c4d3", fillOpacity:0.15},
          onEachFeature: function (f, layer) {
            layer.bindTooltip("Vodní parcela č. 70 · 1826");
            layer.bindPopup('<b>Vodní parcela č. 70 v Jezerách</b><br>Přibližně 290 m² u dnešních ulic Jezerská a Na rybníku. Obrys je překreslený z císařského otisku.<br><a href="jezera.html#rybnik-1826">Výřez a prameny</a>');
          }
        });
        ctrl.addOverlay(rybnik, "Historický rybníček · Jezera 1826");
        if (rybnikPohled) {
          if (requestedView === "jezera-1826") otisk.addTo(map);
          if (requestedView === "jezera-vojenske") rastry.m2.addTo(map).setOpacity(1);
          rybnik.addTo(map);
          map.setView(rybnik.getBounds().getCenter(), 18, {animate:false});
        } else if (requestedView === "jezera-1840") rybnik.addTo(map);
      }));
      ulohy.push(nacti(prefix + "aopk-opatreni.geojson").then(function (data) {
        var skupiny = { skupina: [], usek: [], prekazka: [] };
        data.features.forEach(function (f) { skupiny[f.properties.druh].push(f); });
        var popisy = { skupina: "Pouze skupina opatření", usek: "Návrhy na úsecích", prekazka: "Návrhy na překážkách" };
        var cil = new URLSearchParams(location.search).get("objekt");
        var vybrany, rozsah = L.latLngBounds([]);
        Object.keys(skupiny).forEach(function (klic) {
          var prvky = skupiny[klic];
          if (!prvky.length) return;
          var vrstva = L.geoJSON(prvky, {
            attribution: '<a href="https://tokyamokrady.aopk.gov.cz/datove-sady">© AOPK ČR</a>',
            style: function () {
              if (klic === "prekazka") return {};
              return klic === "skupina" ? {color:"#59646a", weight:4, dashArray:"5 6"} : {color:"#007856", weight:6};
            },
            pointToLayer: function (f, ll) {
              return L.circleMarker(ll, {radius:9, color:"#fff", weight:2.5, fillColor:"#aa184a", fillOpacity:1});
            },
            onEachFeature: function (f, l) {
              var p = f.properties;
              var polozky = [];
              if (p.typ) polozky.push(esc(p.typ));
              if (p.opatreni) polozky.push("<b>Návrh</b><br>" + esc(p.opatreni));
              if (p.jine) polozky.push(esc(p.jine));
              if (p.doplneni) polozky.push(esc(p.doplneni));
              function priorita(value) { return "Priorita " + esc(value) + " z 3 (1 = nejvyšší)"; }
              if (p.priorita) polozky.push(priorita(p.priorita));
              Object.entries(p.podrobnosti || {}).forEach(function (polozka) {
                var d = polozka[1];
                var podrobnosti = [d.jine, d.doplneni].filter(Boolean).map(esc);
                if (d.priorita) podrobnosti.push(priorita(d.priorita));
                polozky.push("<b>Opatření " + esc(polozka[0]) + "</b><br>" + podrobnosti.join("<br>"));
              });
              if (p.skupina) polozky.push("<b>Skupina opatření</b><br>" + esc(p.skupina));
              if (p.duvod_5 || p.duvod_7) polozky.push(esc(p.duvod_5 || p.duvod_7));
              if (klic === "skupina") polozky.push("Konkrétní opatření není v záznamu vyplněno.");
              polozky.push('<a href="https://data.nature.cz/ds/' + encodeURIComponent(p.sada) +
                '">Zdroj: AOPK ČR</a> · ID ' + esc(p.id));
              l.bindTooltip(esc(p.tok || p.typ || "Vodní tok"), {sticky:true});
              l.bindPopup("<h4>" + esc(p.tok || "Vodní tok") + "</h4>" + polozky.join("<br>"), {maxHeight:260});
              if (p.id === cil) vybrany = l;
            }
          });
          ctrl.addOverlay(vrstva, "AOPK · " + popisy[klic] + " (" + prvky.length + ")");
          rozsah.extend(vrstva.getBounds());
          if (navrhyAopk) vrstva.addTo(map);
        });
        if (navrhyAopk && rozsah.isValid()) {
          if (vybrany && vybrany.getLatLng) map.setView(vybrany.getLatLng(), 16, {animate:false});
          else map.fitBounds(vybrany ? vybrany.getBounds() : rozsah, {padding:[30,30], maxZoom:16, animate:false});
          if (vybrany) vybrany.openPopup();
        }
      }));
      ulohy.push(nacti(prefix + "aopk-pasport.geojson").then(function (data) {
        var popisy = { usek: "Úseky toků", propustek: "Propustky", prekazka: "Ostatní příčné překážky", vypust: "Výpusti" };
        var skupiny = { usek: [], propustek: [], prekazka: [], vypust: [] };
        data.features.forEach(function (f) {
          var p = f.properties;
          var klic = p.druh === "prekazka" && /propustek/i.test(p.typ) ? "propustek" : p.druh;
          skupiny[klic].push(f);
        });
        Object.keys(skupiny).forEach(function (klic) {
          var prvky = skupiny[klic];
          if (!prvky.length) return;
          var vrstva = L.geoJSON(prvky, {
            attribution: '<a href="https://tokyamokrady.aopk.gov.cz/datove-sady">© AOPK ČR</a>',
            style: function (f) {
              if (f.properties.druh === "usek") return { color: "#77399b", weight: 5, opacity: 0.85 };
              return {};
            },
            pointToLayer: function (f, ll) {
              var barva = { propustek: "#b94e0b", prekazka: "#263c51", vypust: "#007866" }[klic];
              return L.circleMarker(ll, { radius: 6, color: "#fff", weight: 2, fillColor: barva, fillOpacity: 1 });
            },
            onEachFeature: function (f, l) {
              var p = f.properties;
              var detaily = [p.typ, p.tok, p.stav, p.breh, p.prumer, p.datum && "Mapováno " + p.datum].filter(Boolean);
              l.bindPopup("<b>" + (p.druh === "usek" ? "Úsek toku" : p.druh === "vypust" ? "Výpusť" : "Příčná překážka") +
                "</b><br>" + detaily.map(esc).join("<br>") + '<br><a href="https://data.nature.cz/ds/' +
                encodeURIComponent(p.sada) + '">Zdroj: AOPK ČR</a> · ID ' + esc(p.id));
            }
          });
          ctrl.addOverlay(vrstva, "AOPK · " + popisy[klic] + " (" + prvky.length + ")");
          if (aopkPohled && !navrhyAopk) vrstva.addTo(map);
        });
        var potrubi = skupiny.usek.filter(function (f) { return /zatrubněn/i.test(f.properties.typ); });
        document.getElementById("aopk-souhrn").textContent =
          "Úseky v obci: " + skupiny.usek.length + " (z toho zatrubněné: " + potrubi.length +
          "). Příčné překážky: " + (skupiny.propustek.length + skupiny.prekazka.length) +
          " (z toho propustky: " + skupiny.propustek.length + "). Evidované výpusti: " + skupiny.vypust.length + ".";
      }));
      ulohy.push(nacti(prefix + "les.geojson").then(function (d) { var l = vrstvaLes(d); if (!pohled) l.addTo(map); ctrl.addOverlay(l, "Les (OSM) – správce ověřujeme"); }));
      ulohy.push(nacti(prefix + "body.geojson").then(function (d) { var l = vrstvaBody(d); ctrl.addOverlay(l, "Vrcholy a studánky (OSM)"); }));
    }
    if (opts.full || opts.planNaUvodu) {
      ulohy.push(nacti(prefix + "jamy-plan.geojson").then(function (data) {
        var navrhy = L.featureGroup();
        data.features.forEach(function (f) {
          var p = f.properties, pilot = p.druh === "pilot";
          var title = pilot ? "První etapa · 50 m na S3" : p.kod + " · " + p.nazev;
          var popup = "<h4>" + esc(title) + "</h4>" + (pilot
            ? "První etapa zahrnuje šest mělkých jam s příčnými hrázkami. Polohu jam upřesní správce lesa a zhotovitel.<br><a href='pro-zastupitele.pdf?v=3a66c5cb'>Podklad pro zastupitele (PDF)</a>"
            : "Trasa navazující etapy · " + esc(p.delka) + " m. Součást návrhu pro tři linky v celkové délce 1 024 m.<br><a href='hlavni-faze.html#trasa-" + encodeURIComponent(p.kod) + "'>Popis trasy a návrh prací</a>");
          var line = L.geoJSON(f, { style: {color: pilot ? "#9d3313" : "#66388c", weight: pilot ? 9 : 5, opacity: .95, dashArray: pilot ? null : "9 4"} });
          line.bindPopup(popup).bindTooltip(title, {sticky:true}).addTo(navrhy);
          if (pilot || p.kod !== "S3") {
            var coords = f.geometry.coordinates, c = coords[Math.floor(coords.length/2)];
            var badge = L.divIcon({className:"", iconSize:[pilot?72:35,24], iconAnchor:[pilot?36:17,12],
              html:'<span style="display:block;text-align:center;border-radius:12px;border:2px solid white;box-shadow:0 1px 4px #444;color:white;font:700 12px/20px system-ui;background:' + (pilot?"#923014":"#5c317c") + '">' + (pilot?"S3 · 50 m":esc(p.kod)) + '</span>'});
            L.marker([c[1],c[0]],{icon:badge,title:title,alt:title}).bindPopup(popup).addTo(navrhy);
          }
        });
        ctrl.addOverlay(navrhy, "Náš plán · jáma–hráz–jáma (první úsek a navazující etapa)");
        if (!pohled || jamyPohled) navrhy.addTo(map);
        function zobrazPlan() {
          navrhy.addTo(map);
          map.fitBounds(navrhy.getBounds(), {padding:[36,42],maxZoom:17});
        }
        if (opts.planNaUvodu) {
          var button = document.getElementById("lesni-plan");
          button.disabled = false; button.onclick = zobrazPlan;
        }
        if (jamyPohled || opts.planNaUvodu) zobrazPlan();
      }));
    }
    if (opts.full) {
      ulohy.push(nacti(prefix + "vpo-101-122.geojson").then(function (data) {
        var target = L.latLngBounds([]);
        var plochy = L.geoJSON(data, {
          style:function(f){return {color:f.properties.vpo==="122"?"#9a4e03":"#285b44",weight:3,fillOpacity:.18};},
          onEachFeature:function(f,l){
            var p=f.properties, detail=vpoDetail[p.vpo];
            l.bindTooltip("VPO "+p.vpo+" · "+p.nazev,{sticky:true});
            l.bindPopup("<h4>"+esc(p.nazev)+"</h4>VPO "+esc(p.vpo)+" · orientační obrys podle výkresu 1c.<br><a href='"+detail+"'>Porovnat návrh s ortofotem</a>");
            if(requestedView==="vpo-"+p.vpo) target.extend(l.getBounds());
          }
        });
        ctrl.addOverlay(plochy,"Čtvrtě a Vrchní lány · plochy z výkresu 1c");
        if (!pohled || vpoPohled) plochy.addTo(map);
        if (vpoPohled && target.isValid()) map.fitBounds(target,{padding:[32,32],maxZoom:18});
      }));
      ulohy.push(nacti("lesni-trasy/trasy.geojson?v=057e9fc1b").then(function (data) {
        var trasy = L.geoJSON(data, {
          style: function(f){return {color:f.properties.poradi<3?"#a53709":"#594886",weight:4,dashArray:"7 4"};},
          pointToLayer:function(f,ll){
            var p=f.properties, color=p.poradi<3?"#a53709":"#594886";
            var icon=L.divIcon({className:"les-bod",iconSize:[30,30],iconAnchor:[15,15],html:'<span style="display:grid;place-items:center;background:'+color+';color:white;border:2px solid white;border-radius:50%;height:26px;width:26px;font:bold 16px system-ui;box-shadow:0 1px 4px #333">'+esc(p.poradi)+'</span>'});
            return L.marker(ll,{icon:icon,title:"Pořadí "+p.poradi+" · "+p.id+" · "+p.nazev});
          },
          onEachFeature: function (f, l) {
            var p = f.properties;
            l.bindPopup("<b>"+esc(p.poradi)+". "+esc(p.id)+" · "+esc(p.nazev)+"</b><br>"+esc(p.duvod)+"<br>"+esc(p.delka_m)+" m · sklon "+esc(p.sklon_pct)+" %<br><a href='lesni-trasy/#"+encodeURIComponent(p.id)+"'>Profil a mapa trasy</a>");
          }
        });
        ctrl.addOverlay(trasy,"Lesní trasy · mapované úseky a profily");
        if (lesniPohled) { trasy.addTo(map); map.fitBounds(trasy.getBounds(), {padding:[35,35],maxZoom:16});
          var idBodu=new URLSearchParams(location.search).get("bod");
          trasy.eachLayer(function(l){if(l.feature.geometry.type==="Point" && l.feature.properties.id===idBodu){map.setView(l.getLatLng(),17);l.openPopup();}}); }
      }));
      ulohy.push(nacti("../vyvoj/zmeny.geojson").then(function(data){
        var zmeny=L.geoJSON(data,{
          style: function(f){return {color:f.properties.typ==="les"?"#cc6400":"#197791",weight:2,fillOpacity:0.12};},
          onEachFeature:function(f,l){var p=f.properties;l.bindPopup(esc(p.id)+" · "+esc(p.nazev)+"<br>"+esc(p.od)+"–"+esc(p.do)+"<br><a href='../vyvoj/zelen.html#"+encodeURIComponent(p.id)+"'>Porovnat nálety</a>");}
        });
        ctrl.addOverlay(zmeny,"Změny porostu a zástavby z atlasu zeleně");
        if(lesniPohled)zmeny.addTo(map);
      }));
    }
    Promise.all(ulohy).catch(function (e) {
      console.error(e);
      var el = document.getElementById(elId);
      var w = document.createElement("div");
      w.className = "pozn silna";
      w.style.cssText = "position:absolute;z-index:1000;top:.5rem;left:3rem;right:.5rem";
      w.textContent = "Některá data mapy se nepodařilo načíst (" + e.message + "). Otevřete web přes http://, ne přímo ze souboru.";
      el.appendChild(w);
    });
    return map;
  };
})();
