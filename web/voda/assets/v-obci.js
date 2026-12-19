/* Stránka Voda v obci: kalkulačka deště a mapa střech a zpevněných cest. Čistý JS + Leaflet. */
(function () {
  "use strict";
  var BARVA_STRECHY = "#b8782a", BARVA_CESTY = "#2b6f9e";

  function cislo(n) {
    var z = n >= 1000 ? Math.round(n / 10) * 10 : Math.round(n);
    return z.toLocaleString("cs-CZ");
  }

  function kalkulacka(d) {
    var box = document.getElementById("vo-dest");
    if (!box) return;
    var vstup = box.querySelector("input"), out = box.querySelector("output");
    var haS = d.strechy.ha, haC = d.zpevnene.ha_zastavba;
    var kS = d.predpoklady.soucinitel_strechy, kC = d.predpoklady.soucinitel_cesty;
    function prepocet() {
      var mm = Number(vstup.value);
      var s = haS * 10 * mm * kS, c = haC * 10 * mm * kC, vse = s + c; // 1 mm na 1 ha = 10 m3
      out.textContent = mm + " mm";
      box.querySelector("[data-v=strechy]").textContent = cislo(s) + " m³";
      box.querySelector("[data-v=cesty]").textContent = cislo(c) + " m³";
      box.querySelector("[data-v=celkem]").textContent = cislo(vse) + " m³";
      box.querySelector("[data-v=dum]").textContent = cislo(d.strechy.median_m2 * mm * kS) + " l";
      var cisteren = vse / 10;
      box.querySelector("[data-v=veta]").textContent = "To je asi " + cislo(cisteren) + " cisternových vozů po 10 m³" +
        (mm >= 20 ? ". Takový déšť přichází při silné bouřce během hodiny nebo dvou." : ".");
    }
    vstup.addEventListener("input", prepocet);
    prepocet();
  }

  function mapa(d) {
    var el = document.getElementById("vo-mapa");
    if (!el || !window.L) return;
    var map = L.map(el, { scrollWheelZoom: false }).setView([49.2105, 16.7925], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" rel="noopener">přispěvatelé OpenStreetMap</a>'
    }).addTo(map);
    map.on("focus click", function () { map.scrollWheelZoom.enable(); });
    var mm = d.predpoklady.srazky_mm_rok, kS = d.predpoklady.soucinitel_strechy;

    function nacti(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }

    nacti("data/geo/hranice.geojson").then(function (g) {
      L.geoJSON(g, { style: { color: "#4b5a60", weight: 1.5, dashArray: "5 4", fill: false }, interactive: false }).addTo(map);
    }).catch(function () {});

    nacti("data/geo/zpevnene.geojson").then(function (g) {
      L.geoJSON(g, {
        style: function (f) {
          return { color: BARVA_CESTY, weight: Math.max(2, f.properties.w * 0.7), opacity: f.properties.z ? 0.85 : 0.4, lineCap: "butt" };
        },
        onEachFeature: function (f, l) {
          l.bindPopup("<h4>" + f.properties.t + "</h4>Počítaná šířka zpevnění " + String(f.properties.w).replace(".", ",") + " m · " +
            (f.properties.z ? "v zástavbě" : "mimo zástavbu"));
        }
      }).addTo(map);
    }).catch(function () { el.insertAdjacentHTML("afterend", '<p class="pozn">Vrstvu cest se nepodařilo načíst.</p>'); });

    nacti("data/geo/strechy.geojson").then(function (g) {
      L.geoJSON(g, {
        style: { color: "#fff", weight: 0.6, fillColor: BARVA_STRECHY, fillOpacity: 0.9 },
        onEachFeature: function (f, l) {
          var m2 = f.properties.m2;
          l.bindPopup("<h4>Střecha " + m2.toLocaleString("cs-CZ") + " m²</h4>Za rok z ní steče asi " +
            Math.round(m2 * mm / 1000 * kS).toLocaleString("cs-CZ") + " m³ vody (půdorys budovy × " + mm + " mm × " + String(kS).replace(".", ",") + ").");
        }
      }).addTo(map);
    }).catch(function () { el.insertAdjacentHTML("afterend", '<p class="pozn">Vrstvu střech se nepodařilo načíst.</p>'); });
  }

  fetch("data/voda-v-obci.json").then(function (r) { return r.json(); }).then(function (d) {
    kalkulacka(d);
    mapa(d);
  }).catch(function () {
    var box = document.getElementById("vo-dest");
    if (box) box.insertAdjacentHTML("beforeend", '<p class="pozn">Data pro výpočet se nepodařilo načíst.</p>');
  });
})();
