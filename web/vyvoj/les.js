'use strict';
const el = id => document.getElementById(id);
const years = ['katastr','1953','2016','2018','2020','2022','current'];
const title = key => ({relief:'Stínovaný reliéf · DMR 5G',kurovec:'Kůrovec · 9/2021', '1953-color':'1953 · AI kolorace',katastr:'Stabilní katastr',current:'Aktuální ortofoto'}[key] || key);
const layerChoices = ['katastr','1953','1953-color',...years.slice(2),'kurovec','relief'];
const roadViews = ['roads','westTracks','eastTracks','nwTracks','seTracks'];
const roadNote = 'Výřez 3 × 2 km. Přepněte na dnešní a historické cesty pro srovnání průběhu nebo na terénní stopy pro prohlídku svahu. Výraznost rýhy vypovídá o jejím tvaru. Její původ a stáří vyžadují další doklad.';
const views = {
  roads: {box:'0 0 1500 1000',left:'relief',right:'relief',note:roadNote},
  nwTracks: {box:'245 0 195 205',left:'relief',right:'relief',note:roadNote},
  seTracks: {box:'1290 780 210 220',left:'relief',right:'relief',note:roadNote},
  westTracks: {box:'290 300 285 410',left:'relief',right:'relief',note:roadNote},
  eastTracks: {box:'1240 365 240 265',left:'relief',right:'relief',note:roadNote},
  beetle: {box:'0 0 1500 1000',left:'2020',right:'kurovec',note:"Modrá značí těžbu v převážně jehličnatých porostech od září 2020 do září 2021, oranžová nově zjištěné souše k září 2021. Podklad: ortofoto 2020. Příčinu poškození jednotlivých stromů družicová mapa neurčuje."},
  color1953: {box:'0 0 1500 1000',left:'1953',right:'1953-color',note:'Stejný snímek z roku 1953. Vlevo je černobílý originál, vpravo dodatečná AI kolorace. Barevné odstíny jsou odhadem.'},
  whole: {box:'0 0 1500 1000',left:'katastr',right:'current',note:'Celý výřez sahá od okraje Jezer k lesu kolem Vildenberku a Žalmanovy studánky. Katastr ukazuje lesní pozemky už v 19. století. Jednotlivé koruny lze porovnávat na leteckých snímcích.'},
  change: {box:'1050 0 450 300',left:'2018',right:'2020',note:'Severovýchodní část výřezu, 900 × 600 m. V roce 2018 vede cesta podél tmavého souvislého porostu. V roce 2020 je vpravo od středu dobře vidět nepravidelný okraj zbývajících korun a otevřená plocha.'},
  later: {box:'1050 0 450 300',left:'2020',right:'2022',note:'Stejný svah, 900 × 600 m. Světlá plocha z roku 2020 je v roce 2022 zelenější. Uvnitř zůstávají patrné jednotlivé tmavší skupiny. Pro posouzení mladých stromků by pomohla fotografie ze země.'}
};
let generation=0, timer=null, playing=false;
const ready = new Map();
function load(key){
  if(!ready.has(key))ready.set(key,new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve(img.src);img.onerror=()=>{ready.delete(key);reject(Error())};
    img.src='maps/les-'+key+(key==='1953-color'?'.png':'.webp');
  }));
  return ready.get(key);
}
function stop(){playing=false;clearTimeout(timer);el('play').textContent='▶ Přehrát roky vpravo';el('play').setAttribute('aria-pressed','false')}
async function render(){
  const id=++generation, left=el('left').value, right=el('right').value;
  const identical = left===right;
  el('handle').hidden=identical;
  el('rightTitle').hidden=identical;
  el('split').disabled=identical;
  el('msg').textContent='Načítám mapy…';
  try{
    const [a,b]=await Promise.all([load(left),load(right)]);if(id!==generation)return;
    el('leftImage').setAttribute('href',a);el('rightImage').setAttribute('href',b);
    el('leftTitle').textContent=title(left);el('rightTitle').textContent=title(right);el('msg').textContent='';el('km-legend').hidden=left!=='kurovec' && right!=='kurovec';
    if(playing)timer=setTimeout(()=>{const n=years.indexOf(right)+1;if(n===years.length){stop();return}el('right').value=years[n];render()},2200);
  }catch{if(id===generation){stop();el('msg').textContent='Snímek se nepodařilo načíst. Zvolte období znovu.'}}
}
function slide(value){
  const at=Math.max(0,Math.min(100,value));el('split').value=String(at);
  el('cover').style.clipPath='inset(0 '+(100-at)+'% 0 0)';el('handle').style.left=at+'%';
}
let customRoadSelection=false;
const roadChecks=ForestRoadLayers.checkboxes(el('roadMode'),[],keys=>{
  customRoadSelection=true;
  showRoads(keys);
});
const roadImages = new Map();
for(const key of Object.keys(ForestRoadLayers.layers)){
  const image=document.createElementNS('http://www.w3.org/2000/svg','image');
  image.setAttribute('width','1500');
  image.setAttribute('height','1000');
  image.setAttribute('href','maps/les-'+key+'.svg');
  el('roadOverlay').append(image);
  roadImages.set(key,image);
}
function showRoads(keys){
  el('roadKey').hidden=!keys.length;
  ForestRoadLayers.legend(el('roadKey'),keys);
  for(const [key,image] of roadImages) image.style.display=keys.includes(key)?'':'none';
}

function preset(name){
  stop();const v=views[name];for(const id of ['base','cover','roadOverlay','pins'])el(id).setAttribute('viewBox',v.box);
  for(const id of ['base','cover','roadOverlay','pins'])el(id).setAttribute('preserveAspectRatio',(roadViews.includes(name)||name==='whole'||name==='color1953'||name==='beetle')?'xMidYMid meet':'xMidYMid slice');
  el('left').value=v.left;el('right').value=v.right;el('caption').textContent=v.note;
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
  if(!customRoadSelection)roadChecks.set(roadViews.includes(name)?Object.keys(ForestRoadLayers.layers):[]);
  showRoads(roadChecks.selected());
  slide(50);render();
}
for(const id of ['left','right']){
  for(const key of layerChoices)el(id).add(new Option(title(key),key));
  el(id).onchange=()=>{stop();render()};
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>preset(b.dataset.view));
el('split').oninput=e=>slide(Number(e.target.value));
el('labels').onchange=e=>el('pins').style.display=e.target.checked?'':'none';
function drag(e){const r=el('map').getBoundingClientRect();slide((e.clientX-r.left)/r.width*100)}
el('map').onpointerdown=e=>{el('map').setPointerCapture(e.pointerId);drag(e)};
el('map').onpointermove=e=>{if(el('map').hasPointerCapture(e.pointerId))drag(e)};
el('play').onclick=()=>{if(playing){stop();return}playing=true;el('right').value='1953';el('play').textContent='Ⅱ Pozastavit';el('play').setAttribute('aria-pressed','true');render()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
document.querySelector('a[href="#cesty"]').addEventListener('click',()=>preset('roads'));
preset(location.hash==='#cesty'?'roads':location.hash==='#kolorace-1953'?'color1953':'change');

for (const trigger of document.querySelectorAll('[data-open]')) {
  const panel=el(trigger.dataset.open);
  trigger.addEventListener('click',()=>panel.showModal());
  panel.querySelector('[data-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('click',event=>{
    if(event.target!==panel)return;
    const bounds=panel.getBoundingClientRect();
    if(event.clientX<bounds.left || event.clientX>bounds.right)panel.close();
  });
}
for(const button of document.querySelectorAll('[data-view],#play')){
  button.addEventListener('click',()=>el('tools').close());
}
if (document.getElementById('exit-focus')) {
const fullButton=el('full'), exitFocus=el('exit-focus');
function syncFullscreen(){
  const fallback=document.body.classList.contains('map-focus');
  const active=Boolean(document.fullscreenElement)||fallback;
  const label=active?'Ukončit celou obrazovku':'Celá obrazovka';
  fullButton.setAttribute('aria-label',label);fullButton.title=label;
  fullButton.setAttribute('aria-pressed',String(active));
  exitFocus.hidden=!fallback;
}
function leaveFocus(){document.body.classList.remove('map-focus');syncFullscreen();fullButton.focus()}
exitFocus.onclick=leaveFocus;
fullButton.onclick=async()=>{
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(document.fullscreenEnabled){
    try{await document.querySelector(".viewer").requestFullscreen();return}catch{}
  }
  document.body.classList.add('map-focus');syncFullscreen();exitFocus.focus();
};
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('map-focus'))leaveFocus()});

}
