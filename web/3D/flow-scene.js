'use strict';
const initialConsumption=(()=>{
  const q=new URLSearchParams(location.search);
  if(FlowAtlas.readState()||q.get('panel')!=='spotreba'||q.get('forest')==='1')return null;
  const s=FlowAtlas.series.find(s=>s.id===q.get('measure'))||FlowAtlas.series.find(s=>s.id==='water_billed_total');
  const years=FlowAtlas.yearsOf(s),year=years.includes(Number(q.get('year')))?Number(q.get('year')):years.at(-1);
  return {s,year,period:q.get('period')==='day'?'day':'year',map:null,current:true};
})();
if(FlowAtlas.readState()||initialConsumption){
  if(!initialConsumption)document.body.classList.add('historicFlow');
  const panel=document.querySelector('#balanceBody');
  panel.setAttribute('aria-label','Spotřeba v prostoru');
  panel.innerHTML='<a id="sceneBack">← Mapa 2D</a><div class="sceneFields"><label>Ukazatel<select id="sceneSeries"><option value="">Bez výběru</option></select></label><label>Rok dat<select id="sceneYear"></select></label></div><div class="sceneActions"><button id="sceneDay">Průměrný den</button><button id="sceneAnnual">Celý rok</button><button id="sceneFocus">Ke kostelu</button></div><div aria-live="polite"><strong id="sceneValue"></strong><p id="sceneCaption"></p><p id="sceneLegend"></p></div><details id="sceneDetail"><summary>Zdroj a význam údaje</summary><p id="sceneNote"></p><a id="sceneSource" target="_blank" rel="noopener"></a><p>Současné budovy slouží jako měřítko i nad historickým snímkem. U energie představuje krychle odhad SECAP za zvolenou skupinu v celém městysi.</p><a href="../3D/">Současný model obce →</a></details>';

  const credit=document.createElement('p');credit.innerHTML='Ortofoto a výškopis © <a href="https://geoportal.cuzk.gov.cz/">ČÚZK</a> · <a href="https://creativecommons.org/licenses/by/4.0/deed.cs">CC BY 4.0</a>. ';
  document.querySelector('#sceneDetail').append(credit);
  document.querySelector('#sceneBack').href='../vyvoj/';
} else {
  const body=document.querySelector('#balanceBody'),label=document.createElement('label'),select=document.createElement('select');
  select.id='sceneSeries';label.textContent='Ukazatel ';label.append(select);body.append(label);select.add(new Option('Bez výběru',''));
  fillSeries(select);
  let revision=0;
  select.onchange=async()=>{
    const version=++revision,s=FlowAtlas.series.find(item=>item.id===select.value);
    if(!s)return;
    const year=FlowAtlas.yearsOf(s).at(-1),map=await FlowAtlas.chooseMap(year);
    if(version!==revision)return;
    if(map===null){select.value='';return;}
    location.assign(FlowAtlas.stateURL('../3D/',s,year,'year',map));
  };
}
function fillSeries(select){
  const groups=new Map();
  for(const s of FlowAtlas.series){
    if(!groups.has(s.group)){const g=document.createElement('optgroup');g.label=s.group;groups.set(s.group,g);select.append(g);}
    groups.get(s.group).append(new Option(s.label,s.id));
  }
}

function mountFlowScene({scene,material,terrainHeight,controls,camera,schedule,renderer,historical}){
  const {series,records,fmt,yearsOf,nearest,measure,stateURL,photoURL,chooseMap}=FlowAtlas;
  const $=id=>document.getElementById(id),geom=new THREE.BoxGeometry(1,1,1);
  const surface=new THREE.MeshBasicMaterial({transparent:true,opacity:.92,depthWrite:false});
  const cube=new THREE.Mesh(geom,surface);
  const carriers=[
    ['energy_electricity','Elektřina','#c08016'],['energy_gas','Zemní plyn','#3977a4'],
    ['energy_coal','Uhlí','#484443'],['energy_wood','Dřevo','#59804b']
  ];
  const layers=carriers.map(([,label,color])=>{
    const mesh=new THREE.Mesh(geom,new THREE.MeshBasicMaterial({color}));
    mesh.name=label;cube.add(mesh);return mesh;
  });
  const mix=document.createElement('div');mix.id='energyMix';$('sceneLegend').after(mix);
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom),new THREE.LineBasicMaterial({color:0xffe475})));
  scene.add(cube);
  // Local coordinates are metres, with the soles at y=0.
  const person=new THREE.Group();person.name='Postava · 1,75 m';
  const ink=new THREE.MeshBasicMaterial({color:0x162d39});
  const ball=new THREE.SphereGeometry(1,16,12);
  function oval(px,py,pz,rx,ry,rz){
    const part=new THREE.Mesh(ball,ink);
    part.position.set(px,py,pz);part.scale.set(rx,ry,rz);person.add(part);
  }
  function limb(a,b,r1,r2){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start);
    const part=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,axis.length(),12),ink);
    part.position.copy(start).lerp(end,.5);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());person.add(part);
  }
  oval(0,1.625,0,.097,.125,.10);
  limb([0,1.42,0],[0,1.54,0],.065,.06);
  oval(0,1.22,0,.205,.285,.115);oval(0,.94,0,.155,.185,.105);
  for(const side of [-1,1]){
    limb([side*.165,1.39,0],[side*.244,1.10,0],.068,.048);
    limb([side*.244,1.10,0],[side*.255,.85,.025],.049,.037);
    oval(side*.255,.825,.025,.042,.065,.038);
    limb([side*.079,.94,0],[side*.107,.50,.015],.091,.061);
    limb([side*.107,.50,.015],[side*.126,.075,0],.063,.043);
    oval(side*.126,.045,.044,.058,.045,.108);
  }
  scene.add(person);
  const [east,north]=records.anchor,x=east+584642.312524671,z=-1160420.9314414328-north;
  let state=historical,version=0,edge=0;
  fillSeries($('sceneSeries'));
  const tag=document.createElement('span');tag.id='cubeTag';tag.hidden=true;renderer.domElement.after(tag);
  const projected=new THREE.Vector3();
  function mark(viewport){
    person.rotation.y=Math.atan2(camera.position.x-person.position.x,camera.position.z-person.position.z);
    projected.copy(cube.position);projected.y+=edge/2;projected.project(camera);
    const {width,height,left,top}=viewport;
    tag.hidden=!cube.visible||Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1;
    if(!tag.hidden){tag.style.left=(left+(projected.x+1)*width/2)+'px';tag.style.top=(top+(1-projected.y)*height/2)+'px';}
  }
  function place(){
    cube.position.set(x,terrainHeight(x,z)+edge/2,z);
    const px=x-edge/2-1.25,pz=z+edge/2+.5;
    person.position.set(px,terrainHeight(px,pz),pz);person.visible=cube.visible;
  }
  function focus(){
    const distance=Math.max(42,edge*2.9);
    controls.target.set(x,terrainHeight(x,z)+Math.max(3,edge*.36),z);
    camera.position.copy(controls.target).add(new THREE.Vector3(-distance*.74,distance*1.12,-distance*.88));
    controls.update();schedule();
  }
  function refresh(){
    const {s,year,period,map}=state,m=measure(s,year,period);
    edge=m.edge??0;cube.visible=edge>0;cube.scale.setScalar(edge);place();
    surface.color.setHex(s.unit==='MWh'?0xe4aa4e:s.unit==='m³'?0x3dafe2:0x27db97);
    $('sceneSeries').value=s.id;$('sceneYear').replaceChildren(...yearsOf(s).map(y=>new Option(y,y)));$('sceneYear').value=year;
    for(const [id,p] of [['sceneDay','day'],['sceneAnnual','year']]){
      $(id).disabled=s.period==='state';$(id).setAttribute('aria-pressed',s.period!=='state'&&period===p);
    }
    $('sceneValue').textContent=fmt(m.value)+' '+s.unit+(s.period==='state'?'':period==='day'?' / den':' / rok');
    tag.textContent=s.label.split(' · ')[0]+' · '+fmt(m.value)+' '+s.unit;
    $('sceneCaption').textContent=(s.group==='Energie'?'Odhad SECAP ':'Bilance ')+year+(state.current?' · současný model obce':' · letecký snímek '+map);
    $('sceneLegend').textContent=m.edge===null?'Samostatný ukazatel bez krychle':('Hrana '+fmt(edge,1)+' m · '+(s.unit==='m³'?'skutečný objem vody':s.unit==='MWh'?'1 m³ značky = 1 MWh':'1 m³ značky = 1 t'));
    $('sceneNote').textContent=[s.note,s.detailByYear?.[year]].filter(Boolean).join(' ');
    if(cube.visible)$('sceneLegend').textContent+=' · postava 1,75 m';
    const total=s.id==='energy_residential';
    surface.visible=!total;
    mix.replaceChildren();
    let bottom=-.5;
    carriers.forEach(([id,label,color],i)=>{
      const layer=layers[i];layer.visible=total;
      if(s.id===id)surface.color.set(color);
      if(!total)return;
      const source=series.find(item=>item.id===id),amount=measure(source,year,period).value;
      const fraction=amount/m.value;
      layer.scale.y=fraction;layer.position.y=bottom+fraction/2;bottom+=fraction;
      const row=document.createElement('div'),swatch=document.createElement('i');
      swatch.style.background=color;row.append(swatch,label+' · '+fmt(amount,period==='day'?2:0)+' MWh · '+fmt(100*fraction,1)+' %');mix.append(row);
    });
    const households=({2010:649,2022:738})[year];
    if(households&&(total||carriers.some(([id])=>id===s.id))){
      const amount=total?measure(series.find(item=>item.id==='energy_electricity'),year,period).value:m.value;
      const average=document.createElement('p');
      average.textContent=(total||s.id==='energy_electricity'?'Elektřina':carriers.find(([id])=>id===s.id)[1])+' v průměru na domácnost: '+fmt(1000*amount/households,period==='day'?1:0)+' kWh/'+(period==='day'?'den':'rok')+' ('+households+' domácností v modelu).';mix.append(average);
    }
    $('sceneSource').href=s.source;$('sceneSource').textContent=s.sourceLabel+' ↗';
    $('sceneBack').href='../vyvoj/';
    history.replaceState(null,'',state.current?'../3D/?'+new URLSearchParams({panel:'spotreba',measure:s.id,year,period}):stateURL('../3D/',s,year,period,map));schedule();
  }
  async function change(s,year){
    if(state.current){state={...state,s,year};refresh();return;}
    const id=++version;
    const map=state.year===year?state.map:await chooseMap(year);
    if(id!==version)return;
    if(map===null){statusBox.textContent='';refresh();return}
    if(map!==state.map){
      statusBox.textContent='Načítám snímek '+map+'…';
      try{
        const image=await loadImage(photoURL(map));if(id!==version)return;
        const texture=new THREE.Texture(image);texture.needsUpdate=true;texture.anisotropy=material.map.anisotropy;
        const old=material.map;material.map=texture;material.needsUpdate=true;old.dispose();
      }catch{if(id===version){refresh();statusBox.textContent='Snímek se nepodařilo načíst. Zkuste změnu roku znovu.'}return}
    }
    statusBox.textContent='';state={s,year,map,period:state.period};refresh();
  }
  $('sceneSeries').onchange=e=>{if(!e.target.value){location.assign('../3D/');return;}const s=series.find(item=>item.id===e.target.value);change(s,nearest(yearsOf(s),state.year))};
  $('sceneYear').onchange=e=>change(state.s,Number(e.target.value));
  $('sceneDay').onclick=()=>{state.period='day';refresh()};
  $('sceneAnnual').onclick=()=>{state.period='year';refresh()};
  $('sceneFocus').onclick=focus;
  renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Prostorová mapa. Šipky otočí pohled, plus a minus mění vzdálenost.');
  renderer.domElement.addEventListener('keydown',e=>{
    const deltas={ArrowLeft:[-.14,0,1],ArrowRight:[.14,0,1],ArrowUp:[0,-.1,1],ArrowDown:[0,.1,1],'+':[0,0,.8],'=':[0,0,.8],'-':[0,0,1.25]};
    if(!deltas[e.key])return;e.preventDefault();const [a,b,k]=deltas[e.key],sp=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    sp.theta+=a;sp.phi=Math.max(.1,Math.min(controls.maxPolarAngle,sp.phi+b));sp.radius=Math.max(controls.minDistance,Math.min(controls.maxDistance,sp.radius*k));
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sp));controls.update();schedule();
  });
  refresh();
  return {focus,place,mark,pick(ray,limit=Infinity){const hit=cube.visible&&ray.intersectObject(cube,false)[0];if(!hit||hit.distance>limit)return false;$('balanceSection').open=true;$('sceneDetail').open=true;return true}};
}
