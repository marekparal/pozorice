const $=id=>document.getElementById(id);
const years=FlowAtlas.mapYears;
const periods=[{
  id:'1826', label:'1826',
  text:'Stabilní katastr · Pozořice a Jezera. Barevné půdorysy ukazují domy a hospodářské stavby při mapování roku 1826. Zdroj: císařské otisky ČÚZK, souvislá mapa Jihomoravského kraje.'
}, ...[
  {
    "id": "surveyII",
    "label": "II. mapování",
    "text": "II. vojenské mapování z první poloviny 19. století. Na mapě jsou Pozořice (Posořitz) a Jezera (Jesera). Západní část výřezu nemá v této službě pokrytí.",
    "source": "https://gis.cenia.cz/mapcache/II_vojenske_mapovani/wms?service=WMS&version=1.1.1&request=GetMap&layers=II_vojenske_mapovani&styles=&srs=EPSG%3A5514&bbox=-586842.312524671%2C-1162120.9314414328%2C-582442.312524671%2C-1158720.9314414328&width=1100&height=850&format=image%2Fpng"
  },
  {
    "id": "surveyIII",
    "label": "III. mapování",
    "text": "Speciální mapa III. vojenského mapování v měřítku 1 : 75 000. Je dobře vidět spojení Pozořic, Jezer a okolních obcí. Rok vydání místního listu není ověřen.",
    "source": "https://gis.cenia.cz/mapcache/III_vojenske_mapovani/wms?service=WMS&version=1.1.1&request=GetMap&layers=III_vojenske_mapovani&styles=&srs=EPSG%3A5514&bbox=-586842.312524671%2C-1162120.9314414328%2C-582442.312524671%2C-1158720.9314414328&width=1100&height=850&format=image%2Fpng"
  }
],{id:'historical',label:'1953',text:'Letecký snímek Pozořic a Jezer z roku 1953. Rok ověřen pro celý výřez ve vrstvě CENIA Roky snímkování.'},...years.map(y=>({id:String(y),label:String(y),text:y===2024?'Ortofoto ČÚZK · 17. června 2024. Datum snímkování je shodné na všech devíti mapových listech tohoto výřezu.':'Archivní ortofoto ČÚZK · ročníková vrstva '+y+'. Sledujte změny ulic, střech, zahrad a okrajů zástavby.'}))];
const canvas=$('map'),ctx=canvas.getContext('2d'),images=new Map();
let index=0,reference=periods.length-1,zoom=1,panX=0,panY=0,playing=false,timer=null,revision=0,drag=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('time').max=periods.length-1;
periods.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.id==='current'?'Nejnovější':p.label;b.title=p.label;b.onclick=()=>{stop();select(i)};$('ticks').append(b);const option=new Option(p.label,i);$('reference').add(option)});
$('reference').selectedIndex = reference;
function load(id){if(images.has(id))return images.get(id);const promise=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{images.delete(id);reject(new Error('Mapový snímek se nepodařilo načíst. Zvolte období znovu.'))};im.src=periods.find(period=>period.id===id)?.source || 'maps/'+id+'.webp'});images.set(id,promise);return promise}
let currentImage=null,referenceImage=null,cadastreImage=null;
async function select(i,flowYear){index=Number(i);window.flows?.mapChanged(periods[index],flowYear);const r=++revision,p=periods[index];$('time').value=index;$('period').textContent=p.label;$('description').textContent=p.text;$('leftTag').textContent=p.label;$('position').textContent=(index+1)+' / '+periods.length;[...$('ticks').children].forEach((b,j)=>{b.classList.toggle('active',j===index);b.setAttribute('aria-pressed',j===index)});$('status').textContent='Načítám snímek…';currentImage=null;draw();try{const im=await load(p.id);if(r!==revision)return;currentImage=im;$('status').textContent='';$('play').disabled=false;draw();if(playing)schedule()}catch(e){if(r===revision){$('status').textContent=e.message;stop()}}}
function dimensions(){const w=canvas.clientWidth,h=canvas.clientHeight;const scale=Math.min(w/4400,h/3400)*zoom;return{w,h,iw:4400*scale,ih:3400*scale,x:w/2-2200*scale+panX,y:h/2-1700*scale+panY}}
// S-JTSK bounds shared with the aerial photographs and the 1826 overview.
const cadastreBounds = [-586842.312524671,-1162120.9314414328,-582442.312524671,-1158720.9314414328];
let detailKey = '', detailImage = null, detailTimer = null;
function paintSheet(image, id, d) {
  ctx.drawImage(image, d.x, d.y, d.iw, d.ih);
  if (id !== '1826' || zoom < 1.6) return;
  const left = Math.max(0,d.x), top = Math.max(0,d.y);
  const right = Math.min(d.w,d.x+d.iw), bottom = Math.min(d.h,d.y+d.ih);
  if (right <= left || bottom <= top) return;
  const [west,south,east,north] = cadastreBounds;
  const mapX = x => west + (east-west)*(x-d.x)/d.iw;
  const mapY = y => north - (north-south)*(y-d.y)/d.ih;
  const bbox = [mapX(left),mapY(bottom),mapX(right),mapY(top)].map(n=>n.toFixed(2)).join(',');
  const density = Math.min(2, window.devicePixelRatio || 1, 2200/(right-left), 2200/(bottom-top));
  const width = Math.max(1,Math.round((right-left)*density));
  const height = Math.max(1,Math.round((bottom-top)*density));
  const key = [bbox,width,height].join('/');
  if (key === detailKey) {
    if (detailImage) ctx.drawImage(detailImage,left,top,right-left,bottom-top);
    return;
  }
  detailKey = key;
  detailImage = null;
  clearTimeout(detailTimer);
  detailTimer = setTimeout(() => {
    const query = new URLSearchParams({service:'WMS',request:'GetMap',version:'1.3.0',
      layers:'Cisarske_otisky',styles:'',crs:'EPSG:5514',bbox,width,height,format:'image/jpeg'});
    const detail = new Image();
    detail.onload = () => {
      if (detailKey !== key) return;
      detailImage = detail;
      draw();
    };
    // The verified local overview remains visible if the live service is unavailable.
    detail.src = 'https://mapy1.jmk.cz/erdas-iws/ogc/wms/JMK_CO?' + query;
  }, 350);
}
function draw(){const d=dimensions(),ratio=devicePixelRatio||1;if(canvas.width!==Math.round(d.w*ratio)||canvas.height!==Math.round(d.h*ratio)){canvas.width=Math.round(d.w*ratio);canvas.height=Math.round(d.h*ratio)}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#d8d9cb';ctx.fillRect(0,0,d.w,d.h);if(window.houses?.active){window.houses.sync();window.houses.draw(ctx,d);return}if(currentImage)paintSheet(currentImage,periods[index].id,d);if($('compare').checked&&referenceImage){const split=d.w*Number($('split').value)/100;ctx.save();ctx.beginPath();ctx.rect(split,0,d.w-split,d.h);ctx.clip();paintSheet(referenceImage,periods[reference].id,d);ctx.restore();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(split,0);ctx.lineTo(split,d.h);ctx.stroke()}window.paintArchiveSketch?.(ctx,d);if($('cadastre').checked&&cadastreImage)ctx.drawImage(cadastreImage,d.x,d.y,d.iw,d.ih);window.flows?.paint(d,Boolean(currentImage))}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{if(index===periods.length-1){stop();return}select(index+1)},Number($('speed').value))}
function stop(){playing=false;clearTimeout(timer);$('play').textContent='▶ Přehrát vývoj';$('play').setAttribute('aria-pressed','false')}
$('play').onclick=()=>{if(playing){stop();return}playing=true;$('play').textContent='Ⅱ Pozastavit';$('play').setAttribute('aria-pressed','true');if(index===periods.length-1)select(0);else schedule()};
$('time').oninput=e=>{stop();select(e.target.value)};$('speed').onchange=()=>{if(playing)schedule()};
let refRevision=0;
async function updateReference(){const r=++refRevision;reference=Number($('reference').value);referenceImage=null;$('rightTag').hidden=!$('compare').checked;$('compareLabel').hidden=!$('compare').checked;$('swipe').hidden=!$('compare').checked;$('rightTag').textContent=periods[reference].label;draw();if(!$('compare').checked)return;try{const im=await load(periods[reference].id);if(r===refRevision){referenceImage=im;draw()}}catch(e){$('status').textContent=e.message}}
$('compare').onchange=()=>{stop();updateReference()};$('reference').onchange=updateReference;$('split').oninput=draw;
$('cadastre').onchange=async()=>{if($('cadastre').checked&&!cadastreImage)try{cadastreImage=await load('cadastre')}catch(e){$('status').textContent=e.message;$('cadastre').checked=false}draw()};
function zoomAt(f,x=canvas.clientWidth/2,y=canvas.clientHeight/2){const old=zoom;zoom=Math.max(1,Math.min(window.flows?.enabled ? 80 : window.houses?.active ? 48 : 8,zoom*f));const k=zoom/old;panX=x-canvas.clientWidth/2-(x-canvas.clientWidth/2-panX)*k;panY=y-canvas.clientHeight/2-(y-canvas.clientHeight/2-panY)*k;if(zoom===1){panX=0;panY=0}draw()}
$('zoomIn').onclick=()=>zoomAt(1.4);$('zoomOut').onclick=()=>zoomAt(1/1.4);$('reset').onclick=()=>{zoom=1;panX=panY=0;draw()};
canvas.addEventListener('wheel',e=>{e.preventDefault();const rect=canvas.getBoundingClientRect();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX-rect.left,e.clientY-rect.top)},{passive:false});
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;panX+=e.clientX-drag.x;panY+=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};draw()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onkeydown=e=>{if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();if(['+','='].includes(e.key))zoomAt(1.4);if(e.key==='-')zoomAt(1/1.4);if(e.key==='ArrowLeft')panX+=50;if(e.key==='ArrowRight')panX-=50;if(e.key==='ArrowUp')panY+=50;if(e.key==='ArrowDown')panY-=50;draw()};
for(const id of ['sourcesOpen','historyOpen','creditsOpen'])$(id).onclick=()=>{stop();$('sources').showModal()};$('close').onclick=()=>$('sources').close();$('sources').onclick=e=>{if(e.target===$('sources')){const r=$('sources').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('sources').close()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});new ResizeObserver(draw).observe($('viewport'));if(reduced)$('speed').value='5000';select(0);
