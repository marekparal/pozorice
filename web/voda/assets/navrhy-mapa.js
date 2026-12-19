(() => {
  "use strict";
  const section = document.getElementById("mapa-navrhu");
  const canvas = section.querySelector(".mapa-box");
  if (!window.L) {
    canvas.hidden = true;
    return;
  }
  const map = L.map(canvas, { scrollWheelZoom: false, fadeAnimation: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  const beetleControls = document.getElementById("kurovec-cesty");
  const beetle = L.imageOverlay("assets/kurovec-cesty-2021.png", [[49.18170338770662, 16.7431640625], [49.26780455063753, 16.875]], {
    interactive: false, alt: "Holiny a souše zachycené k září 2021"
  });
  map.createPane("kurovec").style.zIndex = 350;
  map.getPane("kurovec").style.pointerEvents = "none";
  beetle.options.pane = "kurovec";
  beetle.on("error", () => {
    beetleControls.querySelector("small").textContent = "Kůrovcovou vrstvu se nepodařilo načíst. Zkuste stránku obnovit.";
  });
  const toggle = beetleControls.querySelector("input");
  function updateBeetle() {
    if (toggle.checked) beetle.addTo(map);
    else beetle.remove();
  }
  toggle.addEventListener("change", updateBeetle);
  updateBeetle();
  beetleControls.hidden = false;
  const forestRoadBounds = L.latLngBounds([]);
  beetleControls.querySelector("button").addEventListener("click", () => fit(forestRoadBounds));
  const distances = L.layerGroup();
  const walk = L.layerGroup();
  const pairs = [
    [[49.2209959,16.7926453],[49.2211010,16.7927957],16],
    [[49.2265483,16.7987300],[49.2283952,16.7999518],224],
    [[49.2248771,16.7887056],[49.2216953,16.7890782],355]
  ];
  for (const [road, edge, metres] of pairs) {
    L.polyline([road,edge], {color:"#573579",weight:3,dashArray:"5 6"})
      .bindTooltip(metres+" m k holině (2021)")
      .bindPopup("Přibližná nejkratší vzdálenost od cesty k mapovanému okraji holiny: "+metres+" m. Spojnice nemodeluje proudění vody.")
      .addTo(distances);
  }
  const pointsL1 = JSON.parse(section.querySelector("#tip-L1").dataset.line);
  function stop(point, label, description, direction) {
    L.circleMarker(point,{radius:6,color:"#fff",weight:2,fillColor:"#185644",fillOpacity:1})
      .bindTooltip(label,{permanent:true,direction,offset:[direction==="left"?-6:6,0]})
      .bindPopup(description).addTo(walk);
  }
  stop(pointsL1[0],"Horní konec"," Na 100 m cesta klesá asi o 10,5 m.","right");
  stop(pairs[0][0],"Okraj holiny","Zde je kolej nejblíž bývalé holině (asi 16 m).","right");
  const end = pointsL1[pointsL1.length-1];
  stop(end,"Dolní konec","Dolní konec mapovaného úseku leží směrem k zástavbě.","left");
  const a = L.CRS.EPSG3857.project(L.latLng(pointsL1[6]));
  const b = L.CRS.EPSG3857.project(L.latLng(pointsL1[7]));
  const angle = Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;
  const icon = L.divIcon({className:"",iconSize:[22,22],html:'<span style="display:block;text-align:center;color:#185644;font:bold 22px/22px sans-serif;text-shadow:0 0 3px white;transform:rotate('+angle+'deg)">↑</span>'});
  L.marker(pointsL1[7],{icon,interactive:false,keyboard:false}).addTo(walk);
  function showAnnotations() {
    if (toggle.checked && map.getZoom()>=15) distances.addTo(map);
    else distances.remove();
    if (map.getZoom()>=17) walk.addTo(map);
    else walk.remove();
  }
  map.on("zoomend",showAnnotations);
  toggle.addEventListener("change",showAnnotations);
  beetleControls.querySelector("[data-walk]").addEventListener("click",()=>{
    map.closePopup();
    toggle.checked=true;
    updateBeetle();
    map.fitBounds(L.latLngBounds([...pointsL1,pairs[0][1]]),{padding:[55,42],maxZoom:18,animate:false});
    showAnnotations();
    canvas.scrollIntoView({block:"center"});
  });
  const groups = new Map();
  const all = L.latLngBounds([]);
  for (const entry of section.querySelectorAll("details")) {
    const { oblast, lat, lon } = entry.dataset;
    const pos = L.latLng(Number(lat), Number(lon));
    if (!groups.has(oblast)) groups.set(oblast, L.latLngBounds([]));
    groups.get(oblast).extend(pos);
    all.extend(pos);
    const summary = entry.querySelector("summary");
    const badge = summary.querySelector("b").cloneNode(true);
    const title = summary.textContent.trim();
    const icon = L.divIcon({ className: "navrhy-bod " + oblast.toLowerCase(), html: badge, iconSize: [34,28] });
    const marker = L.marker(pos, { icon, title, alt: title }).addTo(map);
    const popup = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;
    const contents = entry.querySelectorAll("p, svg");
    popup.append(heading, ...Array.from(contents, node => node.cloneNode(true)));
    if (entry.dataset.line) {
      const points = JSON.parse(entry.dataset.line);
      const segment = L.polyline(points, { color: "#963f21", weight: 6, opacity: 0.95 }).addTo(map);
      segment.bindTooltip(title);
      segment.bindPopup(popup.cloneNode(true), { maxWidth: 290, maxHeight: 260 });
      groups.get(oblast).extend(segment.getBounds());
      all.extend(segment.getBounds());
      forestRoadBounds.extend(segment.getBounds());
    }
    marker.bindPopup(popup, { maxWidth: 285, maxHeight: 210 });
    const show = document.createElement("button");
    show.type = "button";
    show.textContent = "Přiblížit na mapě";
    show.addEventListener("click", () => {
      canvas.scrollIntoView({ block: "center" });
      canvas.focus({ preventScroll: true });
      map.setView(pos, 16, { animate: false });
      marker.openPopup();
    });
    entry.append(show);
  }
  function fit(bounds) {
    map.closePopup();
    map.fitBounds(bounds, { padding: [24,24], maxZoom: 16, animate: false });
  }
  fit(all);
  const controls = section.querySelector(".navrhy-volby");
  controls.hidden = false;
  for (const button of controls.querySelectorAll("button")) {
    button.addEventListener("click", () => fit(groups.get(button.dataset.oblast) || all));
  }
})();
