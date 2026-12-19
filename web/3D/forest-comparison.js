'use strict';

// Use the same registered image space as the orthophotos and the 2D atlas.
function createForestComparison({ui, surface, legacy, renderer, schedule, focusSlope, initialMode}) {
  const panel = document.createElement('div');
  panel.innerHTML = `<fieldset id="forestRoadChecks" style="display:grid;gap:4px;margin:6px 0"><legend>Cesty a linky</legend></fieldset>
    <label><input type="checkbox" id="forestOSMLayers"> Vrstvy OpenStreetMap</label>
    <button type="button" data-slope="west">Západní svah</button>
    <button type="button" data-slope="east">Východní svah</button>
    <label>Další výřezy <select aria-label="Další výřezy stop"><option value="">Vybrat…</option><option value="nw">Severozápadní svah</option><option value="se">Jihovýchodní svah</option></select></label>
    <p class="forest-note" role="status"></p>
    <details><summary>Podle čeho se linky rozlišují</summary>
    <p class="forest-note">Historické cesty dokládá zákres na císařském otisku nebo čitelná trasa na ortofotu z roku 1953 se shodou v dnešní mapě. Oba podklady lze nahoře zvolit v nabídce Snímek.</p>
    <p class="forest-note">Zřetelné stopy mají alespoň 40 m a v příčných řezech medián zahloubení alespoň 30 cm oproti bokům vzdáleným 6 m. V alespoň 65 % řezů je zahloubení přes 15 cm. Kratší nebo méně výrazné stopy jsou tečkované. Obě skupiny měří úseky od 25 m mimo desetimetrový pás dnešních komunikací.</p>
    <p class="forest-note">Stáří a využití jednotlivých rýh vyžadují další doklad. Kilometráže historické a dnešní sítě se částečně překrývají.</p></details>`;
  const placesPanel = ui.querySelector('details');
  ui.querySelector('#forestState').after(panel);
  placesPanel.after(panel.querySelector('details'));
  const osm=panel.querySelector('#forestOSMLayers');
  osm.checked=initialMode==='legacy';
  function showOSM(){
    legacy.visible=osm.checked;
    document.body.classList.toggle('forest-road-comparison',!osm.checked);
    schedule();
  }
  osm.onchange=showOSM;
  showOSM();
  const status = panel.querySelector('[role="status"]');
  const checks=ForestRoadLayers.checkboxes(panel.querySelector('#forestRoadChecks'),
    initialMode==='both'?Object.keys(ForestRoadLayers.layers):[],show);
  const layers = new Map();
  let revision = 0;

  function getLayer(key) {
    if (layers.has(key)) return layers.get(key);
    const pending = (async () => {
      const image = new Image(1500,1000);
      image.src = '../vyvoj/maps/les-' + key + '.svg';
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1500;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d');
      ctx.shadowColor = '#fff';
      ctx.shadowBlur = 2;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const map = new THREE.CanvasTexture(canvas);
      map.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
      const material = new THREE.MeshBasicMaterial({
        map, transparent:true, depthWrite:false, polygonOffset:true,
        polygonOffsetFactor:-4, polygonOffsetUnits:-4
      });
      const layer = new THREE.Mesh(surface.geometry,material);
      layer.renderOrder = 7 + Object.keys(ForestRoadLayers.layers).indexOf(key);
      layer.visible = false;
      layer.userData.roadKey=key;
      surface.add(layer);
      return layer;
    })().catch(error => {
      layers.delete(key);
      throw error;
    });
    layers.set(key,pending);
    return pending;
  }

  async function show(keys) {
    const version = ++revision;
    for (const child of surface.children) {
      if (child.userData.roadKey && !keys.includes(child.userData.roadKey)) child.visible=false;
    }
    status.textContent = keys.length ? 'Načítám zákres na terén…' : '';
    schedule();
    const results=await Promise.allSettled(keys.map(getLayer));
    if(version!==revision)return;
    const visible=[],failed=[];
    results.forEach((result,index)=>{
      const key=keys[index];
      if(result.status==='fulfilled'){
        result.value.visible=true;
        visible.push(key);
      }else failed.push(ForestRoadLayers.layers[key].label);
    });
    ForestRoadLayers.legend(status,visible);
    if(visible.includes('clear') || visible.includes('possible')) status.append(' Výraznost rýhy popisuje tvar. Její původ a stáří zůstávají otevřené.');
    if(visible.includes('historic')) status.append(' Historický zákres vychází ze stabilního katastru a snímku z roku 1953. Asi 6,2 km leží do 15 m od dnešních cest a pěšin ČÚZK.');
    if(failed.length)status.append(' Nepodařilo se načíst '+failed.join(', ')+'. Zkuste příslušnou vrstvu znovu zaškrtnout.');
    schedule();
  }
  function goToSlope(side) {
    focusSlope(side);
  }
  for (const button of panel.querySelectorAll('[data-slope]')) button.onclick=()=>goToSlope(button.dataset.slope);
  const more=panel.querySelector('select[aria-label]');
  more.onchange=()=>{if(more.value) goToSlope(more.value); more.value='';};
  show(checks.selected());
}