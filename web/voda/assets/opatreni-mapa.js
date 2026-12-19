(async function () {
  "use strict";
  const panel = document.getElementById("mapka-opatreni");
  const canvas = panel.querySelector(".mapa-box");
  const overview = panel.querySelector("button");
  const message = panel.querySelector("[role=status]");
  try {
    const response = await fetch("data/geo/opatreni.geojson?v=vrchni-lany-1");
    if (!response.ok) throw new Error("GeoJSON");
    const data = await response.json();
    const map = L.map(canvas, { scrollWheelZoom: false, fadeAnimation: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    const bounds = L.latLngBounds([]);
    for (const feature of data.features) {
      const p = feature.properties;
      const row = document.getElementById("vpo-" + p.vpo_cislo);
      if (!row || !feature.geometry || p.presnost === "neznama") continue;
      const [lon, lat] = feature.geometry.coordinates;
      const label = "VPO " + p.vpo_cislo + " · " + p.nazev;
      const number = document.createElement("span");
      number.textContent = p.vpo_cislo;
      const icon = L.divIcon({ className: "vpo-bod", html: number, iconSize: null });
      const marker = L.marker([lat, lon], { icon, title: label, alt: label }).addTo(map);
      bounds.extend(marker.getLatLng());
      const detail = document.createElement("div");
      const heading = document.createElement("strong");
      heading.textContent = label;
      const location = document.createElement("p");
      location.textContent = p.stav_text + " · " + p.trat_lokalita;
      const link = document.createElement("a");
      link.href = "#" + row.id;
      link.textContent = "Podrobnosti v tabulce";
      link.addEventListener("click", () => { row.tabIndex = -1; row.focus(); });
      detail.append(heading, location, link);
      marker.bindPopup(detail, { maxWidth: 250 });
      const cell = row.querySelector(".num");
      const show = document.createElement("a");
      show.href = "#mapka-opatreni";
      show.textContent = cell.textContent;
      show.setAttribute("aria-label", "Zobrazit na mapě: " + label);
      show.addEventListener("click", () => {
        map.setView(marker.getLatLng(), 16, { animate: false });
        marker.openPopup();
        canvas.focus({ preventScroll: true });
      });
      cell.replaceChildren(show);
    }
    function reset() {
      map.closePopup();
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: false });
    }
    reset();
    overview.hidden = false;
    overview.addEventListener("click", reset);
    message.textContent = "";
  } catch {
    canvas.hidden = true;
    message.textContent = "Mapku se nepodařilo načíst. Popis míst najdete v tabulce níže.";
  }
})();
