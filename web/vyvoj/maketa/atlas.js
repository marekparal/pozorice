(() => {
  'use strict';
  const byId=id=>document.getElementById(id), map=byId('map'), view=byId('viewport');
  if(!view || !window.houses)return;
  const stage=document.createElement('div');stage.id='atlas-maketa';stage.hidden=true;map.after(stage);
  const picker=document.createElement('div');picker.className='atlas-perspective';picker.setAttribute('role','group');picker.setAttribute('aria-label','Pohled na zástavbu');
  const buttons=['Schéma shora','3D maketa'].map((name,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=name;
    b.onclick=()=>choose(!!i);picker.append(b);return b;
  });
  view.append(picker);
  const note=document.createElement('div');note.className='atlas-model-note';note.setAttribute('role','status');note.hidden=true;view.append(note);
  const settings=document.createElement('details');settings.className='atlas-model-settings';
  settings.innerHTML='<summary>Ovládání makety</summary><label>Přiblížit místo <select><option value="">Vyberte místo</option><option value="all">Celá obec</option><option value="church">Okolí kostela</option><option value="jezera">Jezera</option></select></label><label><input type="checkbox" checked> Koruny stromů od roku 2024</label><label><input type="checkbox" checked> Zvednout půdorysy z roku 1826 na 6 m</label><p>Dvojklikem přiblížíte vybrané místo. Všechna období používají dnešní terén. U historických půdorysů je výška schematická. Na snímku roku 1953 mohou být zachycené i zaniklé stavby. Koruny jsou odvozené z ortofota a výšky porostu. Barvy jsou ilustrativní.</p><p>Podklady ČÚZK, RÚIAN, CENIA, GEODIS BRNO, VGHMÚř Dobruška a <a href="https://www.openstreetmap.org/copyright">přispěvatelé OpenStreetMap</a>. Historické ortofoto podle <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>';
  const aside=document.querySelector('aside');aside.prepend(settings);
  const [trees,raised]=settings.querySelectorAll('input');
  const places={all:[1552,1592,1],church:[299,1756,8],jezera:[1049,829,8]};
  settings.querySelector('select').onchange=e=>{if(places[e.target.value])houses.setMapPose(...places[e.target.value]);e.target.value='';draw();};
  settings.oninput=e=>{if(e.target.tagName==='INPUT')draw();};
  const params=new URLSearchParams(location.search);
  let wanted=params.get('pohled')==='maketa',sharedYear=params.has('rok') || wanted;
  let scene=null,loading=null,task=0,error='',bounds=null,dead=false;
  const dependencies=new Map();
  function script(path) {
    if(!dependencies.has(path))dependencies.set(path,new Promise((resolve,reject)=>{
      const el=document.createElement('script');el.src=path;el.onload=resolve;
      el.onerror=()=>{dependencies.delete(path);el.remove();reject(Error(path));};document.head.append(el);
    }));
    return dependencies.get(path);
  }
  const safePlanHash=hash=>hash==='#plan'||hash==='#simulace';
  function remember(){
    // The archive loader applies the incoming year after the registry is ready.
    if(!houses.state.archive)return;
    const url=new URL(location.href);
    if(wanted)url.searchParams.set('pohled','maketa');else url.searchParams.delete('pohled');
    if(sharedYear)url.searchParams.set('rok',houses.state.year);
    if(safePlanHash(url.hash) && (houses.state.year!==2026 || houses.state.compareSites)){
      url.hash='';url.searchParams.delete('lokalita');
    }
    if(houses.state.compareSites && !url.hash)url.hash='rozdily';
    else if(!houses.state.compareSites && url.hash==='#rozdily')url.hash='';
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  function choose(value) {
    wanted=value;sharedYear=true;error='';remember();refresh();draw();
  }
  function unavailable(){
    wanted=false;error='3D se nepodařilo zobrazit. Časová osa pokračuje ve schématu shora.';
    remember();refresh();draw();
  }
  function start(){
    if(loading || scene || dead)return;
    loading=(async()=>{
      await script('../3D/three.min.js');
      await Promise.all([script('../3D/OrbitControls.js'),script('maketa/geometrie.js?v=1'),script('maketa/atlas-scena.js?v=2')]);
      // Wait for the registry before joining its records to the meshes.
      if(!houses.catalog.length)return;
      scene=await createAtlasScene(stage,(x,z,level)=>houses.setMapPose(x,z,level),
        (id,old)=>houses.pickModel(id,old),()=>{dead=true;unavailable();});
    })().catch(unavailable).finally(()=>{loading=null;refresh();if(scene && wanted)draw();});
  }
  function refresh(){
    const active=houses.active && wanted, ready=active && !!scene && !dead;
    stage.hidden=!ready;picker.hidden=!houses.active;settings.hidden=!ready;
    document.body.classList.toggle('atlas-show-model',ready);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(wanted===!!i)));
    buttons[1].disabled=dead;
    const s=houses.state;
    const caption=s.compareSites?'Porovnání půdorysů 1826 × dnes':s.year===1826?'Katastr 1826 · '+(raised.checked?'schematická výška 6 m':'půdorysy na terénu'):
      s.year===1953?'Letecký snímek 1953 · dochované domy':s.year>=2024?'Podklad a zeleň 2024 · stavby podle časové osy':'Dnešní terén · stavby podle časové osy';
    const msg=active?(ready?caption:'Připravuji maketu…'):error;
    note.hidden=!houses.active || !msg;if(note.textContent!==msg)note.textContent=msg;
  }
  function sync(d) {
    bounds=d;
    if(task)return;
    task=requestAnimationFrame(()=>{
      task=0;refresh();if(!houses.active)return;
      if(sharedYear)remember();
      if(!wanted)return;
      if(!scene){if(houses.catalog.length)start();return;}
      scene.update(bounds,houses.state,trees.checked,raised.checked);
    });
  }
  window.atlasMaketa={sync,openHouse(b){
    const [e,n]=BuildingsCore.center(b);
    houses.setMapPose(e+585181.312524671,-1158921.9314414328-n,12);
    byId('houseCard').hidden=true;choose(true);
  }};
  // Entering an archive-photo or comment view leaves the building projection available on return.
  new MutationObserver(()=>{refresh();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  const scenarioLink=document.querySelector('.housing-scenario a');
  if(scenarioLink){
    scenarioLink.textContent='Ukázat v maketě';
    scenarioLink.addEventListener('click',e=>{
      if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();choose(true);scenarioLink.closest('details')?.removeAttribute('open');
    });
  }
  refresh();draw();
})();