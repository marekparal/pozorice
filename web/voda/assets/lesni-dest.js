/* Voda v krajině Pozořic – animovaný řez svahem. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), tag = $('tag'), machineSelect = $('machineSelect');
const end = 112, jobs = [], xs = [-2.8, 1.35, 5.82];
for (const x of xs) for (const z of [-2.04, 2.06]) jobs.push({x,z,cut:0,bank:0});
const chapters = [
  [0,'Celistvý svah','Voda v celistvém svahu','Pod kořeny zůstává voda v pórech půdy. Úzký tyrkysový pás v řezu vyznačuje hladinu podzemní vody. Nad ním i pod ním jsou vidět vrstvy zeminy.'],
  [6,'Kácení','Traktor kácí stromy v trase cesty','Kácecím ramenem bere lesní traktor stromy jeden po druhém. Kmeny padají k zemi a za traktorem opouštějí svah.'],
  [15,'Zářez cesty','Cesta protíná svah','Při vyhloubení cesty se odkryje stěna svahu. Mělká podpovrchová voda teď může vyvěrat přímo do koleje.'],
  [21,'Odtok','Voda odtéká podél cesty','Voda vytéká ze stěny zářezu, stáčí se do koleje – cesty (která vede dolů po vrstevnici) a odtéká podél cesty pryč z lesa.'],
  [33,'Pokles hladiny','Ve svahu ubývá voda','Po dešti vysychá svrchní půda. V řezu jsou vidět široké, mělké kořeny smrku a hlouběji větvené kořeny buku, které ještě dosáhnou na vláhu.'],
  [39,'Úbytek stromů','Les během suchých let řídne','Na tomto svahu trpí suchem nejdřív mělce kořenící smrky. Některé ztratí jehličí a padnou. Při delším suchu začínají chřadnout i buky.'],
  [46,'Bagr','Lžíce mění tvar terénu','Bagr pracuje z cesty. Nad zářezem i pod cestou hloubí oddělené jámy. Zeminu ukládá na jejich spodní okraj, kde vznikají nízké hrázky.'],
  [48,'Jámy 1','První dvojice jam','Bagr zastavuje na prvním místě. Vyhloubí jámu nad cestou, otočí se a druhou vykope pod cestou.'],
  [58,'Jámy 2','Druhá dvojice jam','O kus dál po cestě vznikají další dvě jámy. Lžíce ukládá vytěženou zeminu na spodní okraj každé z nich.'],
  [68,'Jámy 3','Třetí dvojice jam','Na poslední zastávce dokončí bagr horní a dolní jámu. V řezu na okraji svahu je vidět jejich dno i hrázka.'],
  [80,'Druhý déšť','Stejný déšť, jiná cesta vody','Voda ze svahu přitéká do horních jam. Mělkými svody z koleje teče další voda do dolních jam. Hladiny postupně stoupají.'],
  [93,'Vsak','Voda má čas vsáknout','Po dešti hladiny pomalu klesají. Voda proniká dnem i boky jam do okolní půdy. Kolik se jí zdrží, záleží na půdě, terénu a síle deště.'],
  [101,'Obnova lesa','Les po několika letech','V dalších vegetačních obdobích se koruny přeživších stromů znovu zelenají. Na světlinách postupně vyrůstají mladé stromky.']
];
const scrub=$('scrub'), play=$('play'), clock=$('clock');
scrub.max=end;
const player=$('player'),modeButton=$('pageMode');
let nativeFullPage=false;
function setPageMode(expanded){
 player.classList.toggle('full-page',expanded);
 document.documentElement.classList.toggle('page-open',expanded);
 modeButton.setAttribute('aria-pressed',String(expanded));
 modeButton.textContent=expanded?'Zpět na stránku':'Celá stránka';
}
function leavePageMode(){
 setPageMode(false);
 if(document.fullscreenElement===player)document.exitFullscreen().catch(()=>{});
 modeButton.focus({preventScroll:true});
}
modeButton.addEventListener('click',()=>{
 if(player.classList.contains('full-page')){leavePageMode();return;}
 setPageMode(true);
 // The viewport layout also works in mobile browsers without native fullscreen.
 if(document.fullscreenEnabled && player.requestFullscreen)player.requestFullscreen().catch(()=>{});
});
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement===player){
  nativeFullPage=true;
  if(!player.classList.contains('full-page'))leavePageMode();
 }else if(nativeFullPage){
  nativeFullPage=false;setPageMode(false);modeButton.focus({preventScroll:true});
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape' && player.classList.contains('full-page')){e.preventDefault();leavePageMode();}
});
let t=0, running=false, prev=null, chapter=-1, frame=0;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const steps=$('steps');
function formatTime(seconds){
 const whole=Math.floor(seconds);
 return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
}
const chapterButtons=chapters.map(([time,label])=>{
 const marker=document.createElement('span');
 marker.className='phase';marker.style.left=(time/end*100)+'%';
 const button=document.createElement('button');
 button.type='button';button.textContent=label;
 button.title=formatTime(time)+' · '+label;
 button.setAttribute('aria-label',label+', '+formatTime(time));button.onclick=()=>seek(time);
 marker.append(button);steps.append(marker);return button;
});
function layoutPhases(){
 const width=steps.clientWidth;if(!width)return;
 const ends=[];
 chapterButtons.forEach((button,i)=>{
  const anchor=chapters[i][0]*width/end, size=button.offsetWidth;
  const left=Math.max(-7,Math.min(width+7-size,anchor-size/2));
  let row=ends.findIndex(right=>right+5<=left);
  if(row===-1)row=ends.length;
  ends[row]=left+size;
  button.parentElement.style.setProperty('--label-left',(left-anchor)+'px');
  button.parentElement.style.setProperty('--row',(row*33)+'px');
 });
 steps.style.height=(ends.length*33+5)+'px';
}
new ResizeObserver(layoutPhases).observe(scrub);layoutPhases();
const clamp=v=>Math.max(0,Math.min(1,v));
const ramp=(v,a,b)=>clamp((v-a)/(b-a));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a,b,f)=>a+(b-a)*f;
function chapterAt(time){let i=0;while(i+1<chapters.length && time>=chapters[i+1][0])i++;return i;}
const accessCaptions={
  'Bagr':['Minibagr vyjíždí nad jámy','Z cesty vyjede po dvou šikmých deskách. Nad jámami pokračuje po podélných fošnách. Přístup na konkrétním úseku domluví zhotovitel se správcem lesa.'],
  'Jámy 1':['Horní jámy','Minibagr postupuje po deskách nad zářezem. Z horní strany vyhloubí první a druhou jámu.'],
  'Jámy 2':['Z horní strany zpět na cestu','Po třetí horní jámě minibagr zacouvá po fošnách k nájezdu a po stejných dvou deskách sjede na cestu. Pak začne hloubit spodní jámy.'],
  'Jámy 3':['Dolní jámy z cesty','Minibagr postupuje po cestě od nájezdu a dokončuje spodní řadu jam.']
};
function upperAccess(){return machineSelect.value==='mini-upper';}
function updateCaption(){
  const i=chapterAt(t);
  if(i!==chapter){chapter=i;
    const copy=upperAccess()&&accessCaptions[chapters[i][1]];
    $('title').textContent=copy?copy[0]:chapters[i][2];$('caption').textContent=copy?copy[1]:chapters[i][3];chapterButtons.forEach((b,k)=>b.setAttribute('aria-current',String(k===i)));}
  scrub.value=t;scrub.style.setProperty('--progress',(100*t/end)+'%');
  clock.textContent=formatTime(t)+' / '+formatTime(end);
  scrub.setAttribute('aria-valuetext',formatTime(t)+', '+chapters[i][1]);
}
const sensorPanel=$('sensorPanel'), sensorToggle=$('toggleSensors'), sensorRain=$('sensorRain');
let refreshStations=()=>{};
function updateBalance(){
 const runoff=Number(sensorRain.value)*300*.20;
 const stored=Math.min(runoff,6*200);
 const litres=new Intl.NumberFormat('cs-CZ');
 for(const [id,volume] of [['sensorBefore',runoff],['sensorHeld',stored],['sensorAfter',runoff-stored]]){
   $(id).textContent=litres.format(volume)+' l';
 }
}
sensorRain.addEventListener('change',updateBalance);updateBalance();
sensorToggle.addEventListener('click',()=>{
 sensorPanel.hidden=!sensorPanel.hidden;
 sensorToggle.setAttribute('aria-pressed',String(!sensorPanel.hidden));
 player.classList.toggle('measuring',!sensorPanel.hidden);refreshStations();
});
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false});}
catch(e){stage.textContent='3D zobrazení vyžaduje WebGL. Jednotlivé kroky si můžete projít tlačítky pod obrázkem.';play.disabled=true;scrub.disabled=true;$('resetView').disabled=true;$('toggleLabels').disabled=true;$('guide').hidden=true;chapterButtons.forEach((b,i)=>b.onclick=()=>{t=chapters[i][0];updateCaption();});updateCaption();return;}
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
stage.prepend(renderer.domElement);renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Prostorový řez lesním svahem, cestou a dvěma řadami retenčních jam.');
const canvas=renderer.domElement;
canvas.tabIndex=0;canvas.setAttribute('aria-describedby','guide');
const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-10,10,6,-6,.1,100);
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const hemi=new THREE.HemisphereLight(0xeaf4ff,0xc3ab92,.51);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffedd0,.72);sun.position.set(-4,10,6);scene.add(sun);
const mat=(c,opts={})=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true,...opts});
const basic=(color,opts={})=>new THREE.MeshBasicMaterial({color,...opts});
const cube=new THREE.BoxGeometry(1,1,1), sphere=new THREE.IcosahedronGeometry(1,0);
function mesh(g,m,parent=scene){const o=new THREE.Mesh(g,m);parent.add(o);return o;}
function box(par,xyz,scale,m){const o=mesh(cube,m,par);o.position.set(...xyz);o.scale.set(...scale);return o;}
function cylinder(r1,r2,h,n=8){return new THREE.CylinderGeometry(r1,r2,h,n);}
function rod(par,from,to,r,m){const a=vec(...from),b=vec(...to),o=mesh(cylinder(r,r,1,7),m,par);o.scale.y=a.distanceTo(b);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(vec(0,1,0),b.sub(a).normalize());return o;}
let seed=175;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const noise=(x,z)=>Math.sin(x*11.41+z*13.78)*Math.cos(x*4.7-z*6.26);
const X=6,Z=4.4,lip=-1.11,wall=-.83;
const natural=(x,z)=>2.22-.40*z-.055*x+.045*Math.sin(x*1.06+z*.8);
const road=x=>1.53-.055*x;
let roadCut=1;
function cutProfile(x,z){
  if(z<lip || z>1.57)return natural(x,z);
  if(z<wall)return mix(natural(x,lip),road(x),(z-lip)/(wall-lip));
  if(z>1.22)return mix(road(x)-.035,natural(x,1.57),(z-1.22)/.35);
  return road(x)-.035*(z-wall)/(1.22-wall);
}
function base(x,z){return mix(natural(x,z),cutProfile(x,z),roadCut);}
function ground(x,z){
 let y=base(x,z);
 for(const p of jobs){
   const dx=(x-p.x)/1.28,dz=(z-p.z)/.82,r2=dx*dx+dz*dz;
   if(r2<1)y-=p.cut*1.05*(1-r2)*(1-r2);
   const a=(x-p.x)/1.29,b=(z-p.z-.76)/.34,b2=a*a+b*b;
   if(b2<1)y+=p.bank*.47*(1-b2)**1.75;
   if(p.z>0 && Math.abs(x-p.x)<.28 && z>.12 && z<1.88)y-=p.cut*.13*(1-((x-p.x)/.28)**2)*Math.sin(Math.PI*(z-.12)/1.76);
 }
 return y;
}
function gridSurface(){
 const nx=86,nz=72,positions=[],colors=[],indices=[];
 const palette=['#647f4c','#6c8954','#7a925a','#916f4e','#ab8c66','#80674c'].map(c=>new THREE.Color(c));
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const x=mix(-X,X,i/nx),z=mix(-Z,Z,j/nz);
   positions.push(x,base(x,z),z);colors.push(1,1,1);
   if(i<nx && j<nz){const a=j*(nx+1)+i;indices.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
 }
 const g=new THREE.BufferGeometry();g.setIndex(indices);
 const pos=new THREE.Float32BufferAttribute(positions,3),col=new THREE.Float32BufferAttribute(colors,3);g.setAttribute('position',pos);g.setAttribute('color',col);
 const temp=new THREE.Color();
 function update(){
  for(let k=0;k<pos.count;k++){
    const x=pos.getX(k),z=pos.getZ(k),y=ground(x,z),delta=Math.abs(y-base(x,z));
    pos.setY(k,y);
    const trail=z>=wall&&z<=1.39,cutFace=z>=lip&&z<wall;
    temp.copy(palette[trail?4:cutFace?3:1]).lerp(palette[trail?5:0],.2+.17*noise(x,z));
    if(trail && (Math.abs(z+.47)<.12||Math.abs(z-.47)<.12))temp.multiplyScalar(.78);
    if(roadCut<1 && (trail||cutFace))temp.lerp(palette[1],1-roadCut);
    temp.lerp(palette[3],clamp(delta*6));temp.multiplyScalar(1+.045*noise(x,z));col.setXYZ(k,temp.r,temp.g,temp.b);
  }
  pos.needsUpdate=col.needsUpdate=true;g.computeVertexNormals();
 }
 mesh(g,mat(0xffffff,{vertexColors:true}));update();return update;
}
const updateTop=gridSurface();
const bottom=-.83;
function edge(axis,fixed){
 const n=axis==='x'?94:112,half=axis==='x'?Z:X,vertices=[],colors=[],indices=[];
 const shades=['#634633','#9e7550','#b39670','#947c60','#786c5e'].map(v=>new THREE.Color(v));
 const xy=s=>axis==='x'?[fixed,s]:[s,fixed];
 const boundary=(k,x,z)=>[0,0, .37+.03*Math.sin(x+z),-.13+.05*Math.sin(1.7*z+x),bottom][k];
 for(let k=0;k<4;k++)for(let i=0;i<=n;i++){
  const [x,z]=xy(mix(-half,half,i/n)),a=vertices.length/3;
  for(let l=0;l<2;l++){vertices.push(x,0,z);const c=shades[k].clone().multiplyScalar(1+.075*noise(x+.4*k,z));colors.push(c.r,c.g,c.b);}
  if(i<n)indices.push(a,a+1,a+2,a+2,a+1,a+3);
 }
 const g=new THREE.BufferGeometry(),pos=new THREE.Float32BufferAttribute(vertices,3);g.setAttribute('position',pos);g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);
 function update(){
  for(let k=0;k<4;k++)for(let i=0;i<=n;i++){
   const a=2*(k*(n+1)+i),x=pos.getX(a),z=pos.getZ(a),h=ground(x,z);
   const levels=[h,Math.min(h-.10,natural(x,z)-.19),Math.min(h-.15,boundary(2,x,z)),Math.min(h-.19,boundary(3,x,z)),bottom];
   pos.setY(a,levels[k]);pos.setY(a+1,levels[k+1]);
  }pos.needsUpdate=true;g.computeVertexNormals();
 }
 mesh(g,mat(0xffffff,{vertexColors:true,side:THREE.DoubleSide}));update();return update;
}
const edges=[edge('x',X),edge('x',-X),edge('z',Z),edge('z',-Z)];
// A soft contact shadow anchors the exposed soil block.
const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
const sc=shadowCanvas.getContext('2d'),gr=sc.createRadialGradient(64,64,12,64,64,64);gr.addColorStop(0,'rgba(47,55,42,.42)');gr.addColorStop(.7,'rgba(47,55,42,.24)');gr.addColorStop(1,'rgba(47,55,42,0)');sc.fillStyle=gr;sc.fillRect(0,0,128,128);
const sh=mesh(new THREE.PlaneGeometry(21,15),basic(0xffffff,{map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=bottom-.06;
const bark=mat(0x73563d),leafColors=[0x345f4c,0x416d52,0x507b58,0x658260],crowns=[];
// A single tapered mesh per tree keeps the root collar and branching roots connected.
const rootWood=basic(0xbc9064,{side:THREE.DoubleSide});
function treeRoots(x,z,h,spruce){
 const xFace=Math.abs(x)===X,zFace=Math.abs(z)===Z,onFace=xFace||zFace;
 const top=natural(x,z)-.025, positions=[],indices=[];
 const spread=(spruce?.62:.30)*h, depth=(spruce?.16:.61)*h;
 function point(distance,drop,angle){
  // On a section face the visible branches lie in the cutting plane.
  const dx=xFace?0:distance*Math.cos(angle), dz=zFace?0:distance*Math.sin(angle);
  const px=Math.max(-X,Math.min(X,x+dx)),pz=Math.max(-Z,Math.min(Z,z+dz));
  const y=Math.max(bottom+.055,natural(px,pz)-drop);
  return vec(px-x+(xFace?Math.sign(x)*.030:0),y-top,pz-z+(zFace?Math.sign(z)*.030:0));
 }
 function segment(a,b,r1,r2){
  const along=b.clone().sub(a);if(along.lengthSq()<.00001)return;
  along.normalize();const u=vec(1,0,0);if(Math.abs(along.x)>.86)u.set(0,0,1);
  u.cross(along).normalize();const v=along.clone().cross(u),start=positions.length/3;
  for(const [p,r] of [[a,r1],[b,r2]])for(let k=0;k<5;k++){
   const angle=2*Math.PI*k/5,w=p.clone().addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle));
   positions.push(w.x,w.y,w.z);
  }
  for(let k=0;k<5;k++){const a0=start+k,b0=start+(k+1)%5;indices.push(a0,b0,b0+5,a0,b0+5,a0+5);}
 }
 const collar=vec(0,.018,0),fork=point(0,depth*.27,0);
 segment(collar,fork,.054*h,.038*h);
 const arms=onFace?4:6;
 for(let i=0;i<arms;i++){
  const angle=onFace?(xFace?Math.PI/2:0)+(i%2)*Math.PI:2*Math.PI*i/arms+.32;
  const outer=!onFace||i<2,reach=spread*(outer?1:.55),d=depth*(outer?.70:1.15);
  const bend=point(reach*.34,d*.54,angle),elbow=point(reach*.69,d*.70,angle),tip=point(reach,d*.92,angle);
  segment(fork,bend,.037*h,.027*h);segment(bend,elbow,.027*h,.018*h);segment(elbow,tip,.018*h,.006*h);
  segment(bend,point(reach*.44,d*1.11,angle+.18),.018*h,.005*h);
  segment(elbow,point(reach*.78,d*1.15,angle-.15),.013*h,.004*h);
 }
 if(!spruce)segment(fork,point(.035,depth*1.17,0),.029*h,.006*h);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
 const o=mesh(geo,rootWood);o.position.set(x,top,z);return o;
}
function tree(x,z,h,stress,type,sproutAt=null){
 const root=new THREE.Group();root.position.set(x,natural(x,z)-.025,z);scene.add(root);
 const trunk=mesh(cylinder(.038*h,.060*h,.79*h,7),bark,root);trunk.position.y=.395*h;
 const foliage=mat(leafColors[Math.floor(rand()*4)]);
 if(type==='fir'){
  for(let j=0;j<3;j++){const o=mesh(new THREE.ConeGeometry((.29-j*.055)*h,.49*h,7),foliage,root);o.position.y=h*(.45+j*.19);o.rotation.y=rand();}
 }else{
  for(let j=0;j<5;j++){const a=j*2.4,dy=j===4?.90:.66+.11*rand(),px=j===4?0:.17*Math.cos(a),pz=j===4?0:.17*Math.sin(a);
  rod(root,[0,h*.39,0],[px*h,dy*h,pz*h],.021*h,bark);
  const o=mesh(sphere,foliage,root);o.position.set(px*h,dy*h,pz*h);o.scale.set(.24*h,.27*h,.23*h);o.rotation.y=a;}
 }
 const clusters=root.children.filter(o=>o.material===foliage).map(o=>[o,o.scale.clone()]);
 crowns.push({root,roots:treeRoots(x,z,h,type==='fir'),spruce:type==='fir',foliage,original:foliage.color.clone(),stress,clusters,sproutAt});
}
for(const [x,z,h,s] of [[-X,-3.36,2.35,.25],[-4.3,-3.25,2.05,.58],[-3.6,-4.02,2.55,.7],[-2.3,-3.55,2,.82],[-1.1,-4.05,2.7,.25],[.1,-3.25,1.85,.72],[1.05,-3.9,2.55,.88],[2.45,-3.57,2.1,.29],[3.6,-3.95,2.4,.82],[X,-3.30,2.05,.85],[-5.4,3.15,1.95,.58],[-4.15,Z,1.64,.83],[-.95,Z,1.52,.38],[X,3.41,1.52,.48]])tree(x,z,h,s,x===X?(z<0?'fir':'round'):z===Z?(x<-2?'fir':'round'):rand()>.42?'fir':'round');
// The continuous woodland includes the future road and both sides of its cut.
const extraStands=[
 [-5.65,-2.55,1.62,.34],[-4.65,-1.64,1.45,.43],[-3.54,-2.34,1.92,.81],
 [-2.56,-1.78,1.34,.85],[-1.87,-2.69,1.6,.75],[-.91,-1.73,1.37,.48],
 [-.21,-2.38,1.9,.62],[1.28,-2.11,1.53,.81],[2.21,-2.77,1.59,.77],
 [3.27,-1.9,1.34,.47],[4.33,-2.56,1.63,.67],[5.43,-1.88,1.44,.83],
 [-5.38,-.62,1.8,.38],[-4.21,.55,1.32,.52],[-3.33,-.26,1.77,.45],[-2.57,.86,1.56,.62],
 [-1.62,-.65,1.95,.48],[-.53,.35,1.36,.54],[.68,-.41,1.82,.56],[1.89,.77,1.53,.48],
 [2.86,-.49,1.81,.50],[3.96,.32,1.48,.52],[5.19,-.28,1.65,.47],
 [-5.54,2.05,1.59,.51],[-4.53,2.48,1.22,.52],[-3.18,1.94,1.59,.81],
 [-2.42,3.27,1.48,.41],[-1.71,2.23,1.28,.74],[-.43,2.76,1.35,.46],
 [.57,1.91,1.51,.76],[1.74,2.28,1.31,.81],[2.52,Z,1.52,.55],
 [3.56,2.29,1.22,.58],[4.59,3.15,1.47,.55],[5.38,2.06,1.32,.84]
];
extraStands.forEach(([x,z,h,stress],i)=>tree(x,z,h,stress,i%3===1?'round':'fir'));
// Forestry tractor and winch. All poses use the playhead so seeking reverses the work.
const routeTrees=crowns.filter(c=>c.root.position.z>lip&&c.root.position.z<1.57).sort((a,b)=>a.root.position.x-b.root.position.x);
const sectionPlanes=[new THREE.Plane(vec(1,0,0),X),new THREE.Plane(vec(-1,0,0),X)];
renderer.localClippingEnabled=true;
const forestryPaint=color=>mat(color,{clippingPlanes:sectionPlanes});
const iron=forestryPaint(0x2b3934), tires=forestryPaint(0x242a29), greenBody=forestryPaint(0x59782a);
const safetyOrange=forestryPaint(0xe78c32),cabGlass=forestryPaint(0x8ab4ba),timber=forestryPaint(0x664332),endGrain=forestryPaint(0xe7b777);
const tractor=new THREE.Group();scene.add(tractor);
box(tractor,[0,.41,0],[1.53,.25,.66],iron);
box(tractor,[.44,.68,0],[.83,.38,.64],greenBody);
box(tractor,[-.28,.72,0],[.74,.24,.7],greenBody);
box(tractor,[-.26,1.04,0],[.61,.54,.56],cabGlass);
for(const x of [-.57,.05])for(const z of [-.29,.29])box(tractor,[x,1.04,z],[.055,.60,.055],iron);
box(tractor,[-.26,1.36,0],[.83,.09,.77],safetyOrange);
box(tractor,[.55,.99,-.24],[.065,.36,.065],iron);
for(const z of [-.22,.22])box(tractor,[.862,.70,z],[.045,.12,.13],endGrain);
box(tractor,[-.84,.4,0],[.17,.49,.69],safetyOrange);
const wheels=[];
for(const [x,r] of [[-.47,.39],[.54,.285]])for(const side of [-1,1]){
 const wheel=new THREE.Group();tractor.add(wheel);wheel.position.set(x,r,side*.42);
 const tire=mesh(cylinder(r,r,.20,14),tires,wheel);tire.rotation.x=Math.PI/2;
 const rim=mesh(cylinder(r*.51,r*.51,.22,12),greenBody,wheel);rim.rotation.x=Math.PI/2;
 for(let j=0;j<10;j++){const a=j*Math.PI/5,shoe=box(wheel,[r*Math.cos(a),r*Math.sin(a),0],[.048,.11,.214],tires);shoe.rotation.z=a;}
 wheels.push({wheel,r});
}
const tractorBoom=mesh(cylinder(.065,.085,1,7),greenBody), tractorStick=mesh(cylinder(.046,.062,1,7),safetyOrange);
const head=new THREE.Group();scene.add(head);
box(head,[0,.14,0],[.18,.33,.20],safetyOrange);
for(const z of [-.13,.13])box(head,[.07,.16,z],[.23,.055,.055],iron);
const blade=mesh(cylinder(.17,.17,.036,12),iron,head);
function alignLink(part,a,b){
 part.position.copy(a).lerp(b,.5);part.scale.y=a.distanceTo(b);part.quaternion.setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize());
}
const loggingStart=6, loggingEnd=15, startX=-7.32, exitX=10.3;
const tractorSpeed=(exitX-startX)/(loggingEnd-loggingStart), headReach=.96;
routeTrees.forEach((c,i)=>{
 const x=c.root.position.x,z=c.root.position.z,h=c.root.children[0].geometry.parameters.height;
 const stemRadius=c.root.children[0].geometry.parameters.radiusBottom;
 const stump=mesh(cylinder(stemRadius,stemRadius*1.09,.15,8),timber);stump.position.set(x,natural(x,z)+.065,z);
 const cap=mesh(cylinder(stemRadius*.98,stemRadius*.98,.012,8),endGrain,stump);cap.position.y=.077;
 const log=new THREE.Group();scene.add(log);
 const stem=mesh(cylinder(stemRadius*.70,stemRadius,h,8),timber,log);stem.rotation.z=Math.PI/2;
 for(const sign of [-1,1]){
  const r=stemRadius*(sign>0?.99:.69),disc=mesh(cylinder(r,r,.014,8),endGrain,log);
  disc.rotation.z=Math.PI/2;disc.position.x=sign*h/2;
 }
 const cable=mesh(cylinder(.014,.014,1,5),iron);
 c.harvest={i,x,z,h,stump,log,cable,cut:loggingStart+(x-headReach-startX)/tractorSpeed};
});
function updateTractor(time){
 const x=mix(startX,exitX,ramp(time,loggingStart,loggingEnd)),z=0;
 const y=natural(x,z);tractor.position.set(x,y,z);tractor.rotation.z=-.055;tractor.rotation.x=.16;
 const active=time>=loggingStart&&time<loggingEnd;
 tractor.visible=tractorBoom.visible=tractorStick.visible=head.visible=active;
 if(active){
  for(const {wheel,r} of wheels)wheel.rotation.z=-x/r;
  // The chassis travels at constant speed while the head reaches each trunk.
  const nextIndex=routeTrees.findIndex(tree=>tree.harvest.cut>time);
  const next=routeTrees[nextIndex<0?routeTrees.length-1:nextIndex].harvest;
  const previous=routeTrees[Math.max(0,next.i-1)].harvest;
  const between=time>=previous.cut&&time<next.cut;
  const progress=between?ramp(time,previous.cut,next.cut):0;
  const swing=smooth(ramp(progress,.13,.90));
  const hx=between?mix(previous.x,next.x,swing):x+headReach;
  const hz=between?mix(previous.z,next.z,swing):next.z;
  const lift=between?.36*Math.sin(Math.PI*swing):0;
  const target=vec(hx,natural(hx,hz)+.10+lift,hz);
  head.position.copy(target);
  const pivot=vec(x+.14,y+.86,z),elbow=vec(x+.56,y+1.36,hz*.45);
  alignLink(tractorBoom,pivot,elbow);alignLink(tractorStick,elbow,target.clone().add(vec(0,.27,0)));
 }
 for(const c of routeTrees){
  const {i,x:tx,z:tz,h,stump,log,cable,cut}=c.harvest;
  const age=time-cut,fall=ramp(age,.02,.38),laid=age>=.38;
  c.root.visible=!laid;c.root.rotation.z=fall*fall*(Math.PI/2-.045);
  c.root.position.y=natural(tx,tz)-.025+.10*fall;
  c.roots.visible=time<loggingEnd+.6;stump.visible=age>=.02&&time<loggingEnd+1.6;
  if(stump.visible)stump.position.y=base(tx,tz)+.065;
  log.visible=cable.visible=laid&&active&&x<9.95;
  if(!log.visible)continue;
  const haul=smooth(ramp(age,.38,.94)),lane=(i%4-1.5)*.15;
  const bundleX=x-1.34-h/2-(Math.floor(i/4)*.19);
  const lx=mix(tx-h/2,bundleX,haul),lz=mix(tz,z+lane,haul);
  const ly=natural(lx,lz)+.11+.10*Math.floor(i/4)*haul;
  log.position.set(lx,ly,lz);log.rotation.z=-.055;
  alignLink(cable,vec(x-.85,y+.45,z),vec(lx+h*.42,ly+.005,lz));
 }
}

const smallMats=[mat(0x718a56),mat(0x899458),mat(0x667b4c),mat(0x9a9680)];
for(let i=0;i<110;i++){
 const x=mix(-5.9,5.9,rand()),z=mix(-4.3,4.3,rand());
 if(z>-3.0&&z<3.05)continue;
 const o=mesh(sphere,smallMats[i%4]);o.position.set(x,natural(x,z)+.03,z);o.scale.set(.09+rand()*.13,.05+rand()*.09,.09+rand()*.11);
}

// The boom and stick are solved against the bucket tooth in a vertical plane.
const chassis=new THREE.Group();scene.add(chassis);
const yellow=mat(0xe5a629),yellowLight=mat(0xffc951),rubber=mat(0x333d39),steel=mat(0x66736d),glass=mat(0x476971),soilLoad=mat(0x826142);
const heavyTracks=new THREE.Group();chassis.add(heavyTracks);
for(const side of [-1,1]){
 box(heavyTracks,[0,.17,side*.36],[1.48,.32,.24],rubber);
 for(let i=0;i<7;i++)box(heavyTracks,[-.65+i*.215,.17,side*.491],[.14,.14,.024],steel);
}
const turret=new THREE.Group();turret.position.y=.34;chassis.add(turret);
const heavyDeck=new THREE.Group();turret.add(heavyDeck);
box(heavyDeck,[-.08,.21,0],[1.10,.37,.76],yellow);
box(heavyDeck,[-.37,.54,-.03],[.46,.30,.67],yellowLight);
box(heavyDeck,[.07,.70,.22],[.50,.64,.45],rubber);
box(heavyDeck,[.09,.75,.23],[.48,.45,.47],glass);
box(heavyDeck,[.09,1.01,.22],[.57,.07,.53],yellowLight);
const pivot=[.32,.49,-.18],upper=new THREE.Group(),stick=new THREE.Group(),bucket=new THREE.Group();
turret.add(upper);upper.position.set(...pivot);upper.add(stick);stick.add(bucket);
const A=1.58,B=1.30;stick.position.x=A;bucket.position.x=B;
rod(upper,[0,0,0],[.52,.18,0],.112,yellow);
rod(upper,[.52,.18,0],[A,0,0],.093,yellow);
rod(upper,[.11,-.05,.09],[1.19,.045,.09],.036,steel);
rod(stick,[0,0,0],[B,0,0],.082,yellow);
rod(stick,[.10,.085,.075],[.95,.085,.075],.03,steel);
for(const node of [upper,stick,bucket]){const o=mesh(cylinder(.115,.115,.25,10),rubber,node);o.rotation.x=Math.PI/2;}
// Backhoe bucket: the open mouth and teeth face the stick and chassis (-x).
const tooth=vec(-.39,-.23,0);
const shell=new THREE.Shape();
shell.moveTo(-.02,.10);
shell.quadraticCurveTo(.26,.12,.26,-.11);
shell.quadraticCurveTo(.23,-.37,-.17,-.30);
shell.lineTo(-.32,-.24);shell.lineTo(-.30,-.20);
shell.quadraticCurveTo(.16,-.34,.19,-.11);
shell.quadraticCurveTo(.20,.03,-.02,.04);shell.closePath();
const scoop=mesh(new THREE.ExtrudeGeometry(shell,{depth:.40,bevelEnabled:false}),steel,bucket);
scoop.position.z=-.20;
const cheek=new THREE.Shape();
cheek.moveTo(-.02,.08);cheek.lineTo(-.30,-.22);
cheek.quadraticCurveTo(.27,-.42,.23,-.07);
cheek.quadraticCurveTo(.22,.10,-.02,.08);
const sidePlate=new THREE.ExtrudeGeometry(cheek,{depth:.026,bevelEnabled:false});
for(const z of [-.20,.174])mesh(sidePlate,steel,bucket).position.z=z;
for(const z of [-.15,0,.15])box(bucket,[tooth.x+.075,tooth.y,z],[.15,.045,.055],steel);
const clod=mesh(sphere,soilLoad,bucket);clod.position.set(-.075,-.14,0);
const falling=mesh(sphere,soilLoad);const vScratch=vec(0,0,0);
const workMeter=$('workMeter'), meterInk=workMeter.getContext('2d');
const baseSecondsPerPit=Math.ceil(300/15)*45+10*60;
const miniMaxSeconds=baseSecondsPerPit+55*60;
const transportCost=2*Math.max(1000,2*25*20); // Delivery and collection, each a round trip.
const crownsFormat=new Intl.NumberFormat('cs-CZ');
function hoursMinutes(seconds){
 const minutes=Math.round(seconds/60);
 return Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
}
const workRates={mini:{secondsPerPit:baseSecondsPerPit+15*60,hourlyRate:800*1.21},heavy:{secondsPerPit:90*60/28,hourlyRate:2178}};
let displayedWorkSeconds=-1;
// Both machines use the same joint solver and work on the same six pits.
const miniTracks=new THREE.Group(),miniDeck=new THREE.Group();
chassis.add(miniTracks);turret.add(miniDeck);
const miniPaint=mat(0xf2a142),jacket=mat(0xde6741),blueWorkwear=mat(0x364d64),skin=mat(0xce9872),helmet=mat(0xf7d771);
for(const side of [-1,1]){
 box(miniTracks,[-.03,.15,side*.25],[1.03,.27,.17],rubber);
 for(const x of [-.39,-.19,.02,.23,.35]){
  const hub=mesh(cylinder(.083,.083,.025,9),steel,miniTracks);
  hub.rotation.x=Math.PI/2;hub.position.set(x,.15,side*.338);
 }
}
box(miniTracks,[.50,.11,0],[.10,.19,.73],steel);
box(miniDeck,[-.06,.09,0],[.84,.18,.54],miniPaint);
box(miniDeck,[-.32,.26,-.02],[.35,.22,.49],miniPaint);
box(miniDeck,[-.17,.37,.09],[.29,.07,.25],rubber);
box(miniDeck,[-.31,.52,.09],[.055,.29,.25],rubber);
// Open seat with a seated operator, two joysticks and exposed footrests.
box(miniDeck,[-.17,.57,.09],[.20,.32,.245],jacket);
const headMini=mesh(sphere,skin,miniDeck);headMini.position.set(-.16,.82,.09);headMini.scale.set(.108,.135,.105);
const hardHat=mesh(cylinder(.085,.125,.065,10),helmet,miniDeck);hardHat.position.set(-.16,.93,.09);
for(const side of [-1,1]){
 const z=.09+side*.087;
 rod(miniDeck,[-.18,.405,z],[.042,.385,z],.061,blueWorkwear);
 rod(miniDeck,[.042,.385,z],[.095,.19,z],.043,blueWorkwear);
 box(miniDeck,[.13,.176,z],[.13,.058,.09],rubber);
 rod(miniDeck,[-.16,.664,z+side*.04],[-.04,.53,z+side*.05],.04,jacket);
 rod(miniDeck,[-.04,.53,z+side*.05],[.074,.535,z+side*.06],.031,skin);
 rod(miniDeck,[.093,.24,z+side*.06],[.074,.54,z+side*.06],.019,rubber);
}
const requestedMachine=new URLSearchParams(location.search).get('stroj');
machineSelect.value=requestedMachine==='velky'?'heavy':requestedMachine==='shora'?'mini-upper':'mini';
function pilotMachine(){return machineSelect.value!=='heavy';}
const upperLane=-3.23;
const upperDeckY=x=>natural(x,upperLane)+.18;
const mats=new THREE.Group();scene.add(mats);
// Both tracks follow the same centreline as the chassis.
const rampFoot=vec(-5.83,road(-5.83)+.018,1.19);
const shoulder=vec(-4.92,natural(-4.92,-2.38)+.24,-2.38);
const joinX=xs[0]-.36;
const landing=vec(joinX,upperDeckY(joinX),upperLane);
const control=shoulder.clone().lerp(rampFoot,(upperLane-shoulder.z)/(rampFoot.z-shoulder.z));
control.y=upperDeckY(control.x);
const incline=new THREE.LineCurve3(rampFoot,shoulder);
const approach=new THREE.CurvePath();
approach.add(incline);
approach.add(new THREE.QuadraticBezierCurve3(shoulder,control,landing));
const inclineEnd=incline.getLength()/approach.getLength();
const bench=x=>vec(x,upperDeckY(x),upperLane);
const plankMaterials=[0xc39a68,0xac8054,0xbe8f5b,0xae885e].map(color=>mat(color));
function layBoard(point,start,end,side,index){
 const vertices=[],indices=[];
 const width=.105+.007*Math.sin(index*1.74+side),thickness=.075;
 for(let i=0;i<=8;i++){
  const t=mix(start,end,i/8),p=point(t);
  const tangent=point(Math.min(end,t+.001)).sub(point(Math.max(start,t-.001)));
  const length=Math.hypot(tangent.x,tangent.z);
  for(const [edge,dy] of [[-1,0],[1,0],[1,-thickness],[-1,-thickness]]){
   const d=side*.1875+edge*width;
   vertices.push(p.x-d*tangent.z/length,p.y+dy,p.z+d*tangent.x/length);
  }
  if(i)for(let k=0;k<4;k++){
   const a=4*(i-1)+k,b=4*(i-1)+(k+1)%4;
   indices.push(a,b,a+4,b,b+4,a+4);
  }
 }
 indices.push(0,3,1,1,3,2,32,33,35,33,34,35);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 mesh(geometry,plankMaterials[(index+(side===1?1:0))%plankMaterials.length],mats);
}
const approachPoint=t=>approach.getPoint(t);
for(const side of [-1,1]){
 const seams=[0,inclineEnd,mix(inclineEnd,1,.52+side*.035),1];
 for(let i=1;i<seams.length;i++)layBoard(approachPoint,seams[i-1]+.0005,seams[i]-.0005,side,i);
 const benchSeams=[joinX,-1.5+.14*side,.5+.18*side,2.6-.16*side,4.25+.12*side,X];
 for(let i=1;i<benchSeams.length;i++)layBoard(bench,benchSeams[i-1]+.006,benchSeams[i]-.006,side,i);
}
// Give the illustrative route clearance in the upper-access variant.
const roadsideTrees=crowns.map(tree=>{
 const {x,z}=tree.root.position;
 const rampX=mix(rampFoot.x,shoulder.x,(z-rampFoot.z)/(shoulder.z-rampFoot.z));
 const nearRamp=z<lip&&z>shoulder.z&&Math.abs(x-rampX)<.68;
 const nearBench=Math.abs(z-upperLane)<.53;
 return {tree,x,z,accessX:nearRamp?rampX+Math.sign(x-rampX||1)*.83:x,
  accessZ:nearBench?upperLane+(z>upperLane?.61:-.61):z};
}).filter(p=>p.x!==p.accessX||p.z!==p.accessZ);
const topFirst=[jobs[0],jobs[2],jobs[4],jobs[1],jobs[3],jobs[5]];
function workOrder(){return upperAccess()?topFirst:jobs;}
function setRig(){
 const mini=pilotMachine();
 heavyTracks.visible=heavyDeck.visible=!mini;miniTracks.visible=miniDeck.visible=mini;
 turret.position.y=mini?.255:.34;
 upper.position.set(mini?.23:pivot[0],mini?.28:pivot[1],mini?-.13:pivot[2]);
 bucket.scale.setScalar(mini?.72:1);
 for(const {tree,x,z,accessX,accessZ} of roadsideTrees){
  const tx=upperAccess()?accessX:x,tz=upperAccess()?accessZ:z;
  tree.root.position.set(tx,natural(tx,tz)-.025,tz);
  tree.roots.position.copy(tree.root.position);
 }
 chapter=-1;
 displayedWorkSeconds=-1;
}
machineSelect.addEventListener('change',()=>{setRig();draw();});
setRig();
function updateWorkMeter(visible,pitsWorked){
 workMeter.hidden=!visible;
 if(!visible)return;
 const {secondsPerPit,hourlyRate}=workRates[pilotMachine()?'mini':'heavy'];
 const seconds=Math.round(pitsWorked*secondsPerPit);
 if(seconds===displayedWorkSeconds)return;
 displayedWorkSeconds=seconds;
 const money=Math.round(seconds*hourlyRate/3600);
 const minutes=Math.floor(seconds/60),remainder=seconds%60;
 const pilot=pilotMachine();
 const height=pilot?130:96;
 if(workMeter.height!==2*height)workMeter.height=2*height;
 const upperSeconds=Math.round(pitsWorked*miniMaxSeconds);
 const time=pilot?hoursMinutes(seconds)+'–'+hoursMinutes(upperSeconds):String(minutes).padStart(2,'0')+':'+String(remainder).padStart(2,'0');
 const totalLow=money+transportCost,totalHigh=Math.round(upperSeconds*hourlyRate/3600)+transportCost;
 const totalRange=crownsFormat.format(totalLow)+(totalHigh===totalLow?'':'–'+crownsFormat.format(totalHigh))+' Kč';
 workMeter.setAttribute('aria-label',pilot?'Minibagr, práce '+time+' (h:min). Dovoz a odvoz 2 000 Kč. Celkem '+totalRange+' včetně DPH.':'Velký bagr, '+minutes+' min '+remainder+' s, '+money+' Kč včetně DPH, bez dopravy.');
 const g=meterInk;g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,190,height);
 g.fillStyle='#163d35';g.beginPath();g.roundRect(0,0,190,height,8);g.fill();
 g.fillStyle='#d8e7da';g.font='600 13px system-ui';g.fillText(pilot?'Minibagr · 968 Kč/h':'Velký bagr · 2 178 Kč/h',12,18);
 g.save();g.translate(27,48);g.strokeStyle='#bdd9c9';g.lineWidth=1.5;
 g.beginPath();g.arc(0,0,16,0,2*Math.PI);g.stroke();
 for(let k=0;k<12;k++){g.save();g.rotate(k*Math.PI/6);g.beginPath();g.moveTo(0,-14);g.lineTo(0,-12);g.stroke();g.restore();}
 g.rotate(seconds*2*Math.PI/3600);g.strokeStyle='#a9e9be';g.lineWidth=2.2;
 g.beginPath();g.moveTo(0,1.5);g.lineTo(0,-11);g.stroke();g.restore();
 if(pilot){
  g.fillStyle='#fff';g.font='bold 16px monospace';g.fillText(time,51,45);
  g.fillStyle='#d8e7da';g.font='12px system-ui';g.fillText('Práce (h:min)',51,62);
  g.fillText('Dovoz a odvoz   2 000 Kč',12,83);
  g.fillText(upperAccess()?'Bez přípravy přístupu · s DPH':'Celkem včetně DPH',12,102);
  g.fillStyle='#b1efc2';g.font='bold 19px system-ui';g.fillText(totalRange,12,123);
  return;
 }
 g.fillStyle='#fff';g.font='bold 22px monospace';g.fillText(time,54,45);
 g.font='12px system-ui';g.fillStyle='#c8dfd3';g.fillText('min:s',128,44);
 g.fillStyle='#b1efc2';g.font='bold 21px system-ui';g.fillText(money+' Kč',54,69);
 g.fillStyle='#d8e7da';g.font='12px system-ui';g.fillText('Včetně DPH · bez dopravy',12,87);
}
const returnStart=36,descentStart=39,returnEnd=42;
function workProgress(time){
 if(!upperAccess())return clamp((time-24)/30)*6;
 return 3*ramp(time,24,returnStart)+3*ramp(time,returnEnd,54);
}
function machine(time){
 const u=workProgress(time),idx=Math.min(5,Math.floor(u)),part=u-idx,order=workOrder(),p=order[idx],prior=order[Math.max(0,idx-1)];
 const mini=pilotMachine(),size=mini?.75:1,passes=mini?4:2;
 const settle=smooth(part/.19),offset=mini?.36:.60;
 const above=upperAccess();
 const lane=job=>mini?(job.z<0?(above?upperLane:-.73):.92):0;
 const firstLower=above&&idx===3;
 const fromZ=firstLower?rampFoot.z:idx?lane(prior):above?upperLane:0;
 let cz=mix(fromZ,lane(p),settle);
 const fromX=firstLower?rampFoot.x:idx?prior.x-offset:-5.6;
 let cx=mix(fromX,p.x-offset,settle);
 if(time<24)cx=mix(-5.6,fromX,smooth((time-22)/2));
 if(time>=54)cx=mix(p.x-offset,5.9,smooth((time-54)/2));
 const returning=above&&time>=returnStart&&time<returnEnd;
 const upperStand=above&&(p.z<0||returning);
 let standY=upperStand?upperDeckY(cx):road(cx)-.015;
 let heading=0,grade=0;
 const ascending=above&&idx===0&&part<.19;
 if(returning&&time<descentStart){
  cx=mix(prior.x-offset,joinX,smooth(ramp(time,returnStart,descentStart)));
  cz=upperLane;standY=upperDeckY(cx);
 }else if(ascending||returning){
  const progress=ascending?smooth(ramp(time,22.15,24+.19*4)):1-smooth(ramp(time,descentStart,returnEnd));
  const point=approach.getPoint(progress),direction=approach.getTangent(progress);
  cx=point.x;cz=point.z;standY=point.y;
  heading=-Math.atan2(direction.z,direction.x);
  grade=Math.atan2(direction.y,Math.hypot(direction.x,direction.z))*(1-smooth(ramp(progress,.94,1)));
 }else if(firstLower&&part<.19){
  const direction=incline.getTangent(0);
  heading=-Math.atan2(direction.z,direction.x)*(1-settle);
  grade=Math.atan2(direction.y,Math.hypot(direction.x,direction.z))*(1-settle);
  standY=mix(rampFoot.y,road(cx)-.015,settle);
 }
 chassis.rotation.set(0,heading,grade,'YZX');
 chassis.position.set(cx,standY,cz);
 mats.visible=above&&time>=22&&time<56;
 const visible=time>=22 && time<56;
 chassis.visible=visible;updateWorkMeter(visible,u);
 // Enter and leave the illustrated slice at its ends.
 const appear=Math.min(ramp(time,22,22.45),1-ramp(time,55.45,56));chassis.scale.setScalar(size*(.001+.999*appear));
 const ang=job=>-Math.atan2(job.z-lane(job),offset);
 turret.rotation.y=returning
  ?ang(prior)*(1-smooth(ramp(time,returnStart,returnStart+.55)))
  :mix(idx&&!firstLower?ang(prior):0,ang(p),settle);
 const strokes=clamp((part-.19)/.81)*passes,stroke=Math.min(passes-1,Math.floor(strokes)),s=strokes-stroke;
 let deformation=false;
 order.forEach((job,i)=>{
  const cut=i<idx?1:i>idx?0:(stroke+smooth(ramp(s,.18,.45)))/passes;
  const bank=i<idx?1:i>idx?0:(stroke+smooth(ramp(s,.72,.90)))/passes;
  if(Math.abs(cut-job.cut)+Math.abs(bank-job.bank)>.00001)deformation=true;
  job.cut=cut;job.bank=bank;
 });
 if(deformation){updateTop();edges.forEach(fn=>fn());}
 if(!visible){falling.visible=false;return;}
 const range=Math.hypot(offset,p.z-cz),dumpRange=Math.hypot(offset,p.z+.76-cz);
 const mountHeight=(turret.position.y+upper.position.y)*size;
 const referenceY=above?standY:road(cx);
 const localGround=base(p.x,p.z)-referenceY-mountHeight;
 const digY=localGround-(stroke+.9)*.98/passes;
 const bankY=base(p.x,p.z+.76)-referenceY-mountHeight+.48;
 if(above&&part>=.19){
  const dump=smooth(ramp(s,.60,.72))*(1-smooth(ramp(s,.89,1)));
  turret.rotation.y=-Math.atan2(p.z+.76*dump-cz,p.x-cx);
 }
 const poses=[
  [0,range-.04,localGround+.42,.48],
  [.18,range+.07,localGround-stroke*.80/passes,.83],
  [.45,range-.18,digY+.08,upperStand?.30:-.55],
  [.60,range-.30,localGround+.65,-.88],
  [.72,dumpRange-.14,bankY+.24,-.88],
  [.89,dumpRange-.14,bankY+.18,1.12],
  [1,range-.04,localGround+.42,.48]
 ];
 let j=1;while(j<poses.length-1&&s>poses[j][0])j++;
 const a=poses[j-1],b=poses[j],f=smooth(ramp(s,a[0],b[0]));
 const working=above?smooth(ramp(part,.11,.19))*(1-smooth(ramp(part,.988,1))):1;
 const pitch=mix(-.55,mix(a[3],b[3],f),working),cs=Math.cos(pitch),sn=Math.sin(pitch);
 // Solve for the wrist so rotating the bucket keeps the teeth on the stroke.
 const tx=mix(1.15,mix(a[1],b[1],f)/size-upper.position.x-bucket.scale.x*(tooth.x*cs-tooth.y*sn),working);
 const ty=mix(.25,mix(a[2],b[2],f)/size-bucket.scale.y*(tooth.x*sn+tooth.y*cs),working);
 const elbow=-Math.acos(Math.max(-1,Math.min(1,(tx*tx+ty*ty-A*A-B*B)/(2*A*B))));
 const shoulder=Math.atan2(ty,tx)-Math.atan2(B*Math.sin(elbow),A+B*Math.cos(elbow));
 upper.rotation.z=shoulder;stick.rotation.z=elbow;bucket.rotation.z=pitch-shoulder-elbow;
 const load=smooth(ramp(s,.24,.43))*(1-smooth(ramp(s,.73,.86)));
 clod.scale.set(.23*load,.145*load,.18*load);clod.visible=load>.01;
 falling.visible=s>.74&&s<.90&&part>.19;
 if(falling.visible){
  bucket.localToWorld(vScratch.copy(tooth));const fall=ramp(s,.74,.90);
  falling.position.copy(vScratch);falling.position.y=mix(vScratch.y,ground(p.x,p.z+.76),fall*fall);
  falling.scale.set(.20,.19,.21).multiplyScalar((1-.6*fall)*(mini?.54:1));
 }
}
const aqua=basic(0x38b9c0,{side:THREE.DoubleSide}),glint=basic(0xb8f0df);
const pools=jobs.map(p=>{
 const n=52,pos=new THREE.Float32BufferAttribute(new Float32Array((n+1)*3),3),ind=[];
 for(let i=0;i<n;i++)ind.push(0,1+i,1+(i+1)%n);
 const g=new THREE.BufferGeometry();g.setAttribute('position',pos);g.setIndex(ind);
 const o=mesh(g,aqua);o.frustumCulled=false;
 const glints=Array.from({length:3},()=>mesh(sphere,glint));
 return (level,time)=>{
  o.visible=level>.002;glints.forEach(m=>m.visible=o.visible);if(!o.visible)return;
  const h=ground(p.x,p.z)+level*.74, centerX=p.x;
  pos.setXYZ(0,centerX,h,p.z);
  // Each ray stops where the horizontal water plane meets the excavated floor.
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,dx=1.28*Math.cos(a),dz=.82*Math.sin(a);
   let lo=0,hi=1;
   for(let k=0;k<9;k++){const mid=(lo+hi)/2;if(ground(centerX+dx*mid,p.z+dz*mid)<h)lo=mid;else hi=mid;}
   const r=dx>0?Math.min(lo,(X-centerX)/dx):lo;
   pos.setXYZ(i+1,centerX+dx*r,h,p.z+dz*r);
  }pos.needsUpdate=true;
  glints.forEach((m,i)=>{const x=centerX+[-.21,.04,-.06][i]*level,z=p.z+[-.11,.06,.18][i]*level;
   m.position.set(x,h+.012,z);m.scale.set((.09+.035*Math.sin(time*2+i))*level,.008,.015*level);});
 };
});
const saplings=[
 [-2.4,-3.23,1.15,'fir',95.5],[-1.60,3.08,1.04,'round',96.2],
 [1.20,3.63,1.21,'round',97.0],[3.78,-3.48,1.17,'fir',97.7],
 [5.24,3.73,1.06,'fir',98.5]
];
for(const [x,z,h,type,start] of saplings)tree(x,z,h,0,type,start);
const springGreen=new THREE.Color(0x548653);
const youngGreen=new THREE.Color(0x69a04e);
const dryColor=new THREE.Color(0xab8052);
function vegetation(time){

 const recovery=smooth(ramp(time,95,102.5));
 for(const [i,c] of crowns.entries()){
  if(c.harvest)continue;
  if(c.sproutAt!==null){
   const growth=smooth(ramp(time,c.sproutAt,c.sproutAt+5));
   c.roots.visible=c.root.visible=growth>.005;c.roots.scale.setScalar(growth);
   c.root.scale.set(growth*.96,growth,growth*.96);
   c.foliage.color.copy(youngGreen).lerp(c.original,.30*growth);
   continue;
  }
  const dryness=c.spruce?smooth(ramp(time,26.5,32)):smooth(ramp(time,32,38));
  const affected=c.stress>=(c.spruce?.67:.79);
  const loss=affected?smooth(c.spruce?ramp(time,29,33):ramp(time,34,38)):0;
  c.foliage.color.copy(c.original).lerp(dryColor,clamp(c.stress*dryness+.18*loss)*(1-recovery)).lerp(springGreen,.48*recovery);
  for(const [o,scale] of c.clusters)o.scale.copy(scale).multiplyScalar(1-.28*c.stress*dryness*(1-recovery)-.68*loss);
  const start=(c.spruce?32.9:36.6)+(i%4)*.24;
  const fall=affected?ramp(time,start,start+1.25):0;
  c.root.rotation.z=(c.root.position.x<-1?1:-1)*1.53*fall*fall;
  const decay=affected?smooth(ramp(time,start+1.9,start+3.7)):0;
  const scale=1-decay;
  c.root.scale.setScalar(scale);c.root.visible=scale>.005;
  // Buried roots stay in place when the stem falls, and decay afterwards.
  const rootScale=1-(affected?smooth(ramp(time,start+3,start+6)):0);
  c.roots.visible=rootScale>.005;c.roots.scale.setScalar(rootScale);
 }
}
const rainCount=400,rainPos=new THREE.Float32BufferAttribute(new Float32Array(rainCount*6),3);
const rg=new THREE.BufferGeometry();rg.setAttribute('position',rainPos);
const rm=new THREE.LineBasicMaterial({color:0x648e9c,transparent:true,opacity:.66,depthWrite:false});
const rain=new THREE.LineSegments(rg,rm);rain.frustumCulled=false;scene.add(rain);
const drops=Array.from({length:rainCount},()=>[mix(-X,X,rand()),mix(-Z,Z,rand()),rand(),mix(.85,1.12,rand())]);
function rainfall(time,intensity){
 rain.visible=intensity>.001;if(!rain.visible)return;
 const count=Math.ceil(rainCount*intensity);rg.setDrawRange(0,count*2);
 for(let i=0;i<count;i++){const [x,z,off,v]=drops[i],f=(time*v*.84+off)%1;
  const y=mix(6.2,ground(x,z)+.02,f),xx=x+(1-f)*.28;
  rainPos.setXYZ(2*i,xx,y,z);rainPos.setXYZ(2*i+1,xx+.018,y+.21,z);
 }rainPos.needsUpdate=true;
}
// The arrows represent invisible water vapour; cloud droplets are shown higher up.
function weatherSpriteTexture(width,height,paint){
 const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
 paint(sheet.getContext('2d'));
 return new THREE.CanvasTexture(sheet);
}
const vapourMap=weatherSpriteTexture(64,120,ctx=>{
 ctx.lineJoin='round';ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(29,108);ctx.bezierCurveTo(58,81,9,65,26,39);
 ctx.quadraticCurveTo(36,24,34,12);ctx.moveTo(21,27);ctx.lineTo(34,12);ctx.lineTo(44,29);
 ctx.strokeStyle='rgba(248,255,248,.9)';ctx.lineWidth=10;ctx.stroke();
 ctx.strokeStyle='#24796f';ctx.lineWidth=6;ctx.stroke();
});
const cloudMap=weatherSpriteTexture(256,128,ctx=>{
 // Overlapping shaded lobes give a soft, sunlit top and a flatter cloud base.
 for(const [x,y,rx,ry] of [[70,82,56,24],[107,64,45,43],[151,50,44,41],[190,69,42,31],[137,83,74,23]]){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const shade=ctx.createRadialGradient(-.18,-.54,.08,0,0,1);
  shade.addColorStop(0,'#fffdf0');shade.addColorStop(.58,'#f6f7ef');
  shade.addColorStop(.87,'#c4d4d5');shade.addColorStop(1,'rgba(177,196,201,0)');
  ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
});
function airSprite(map){
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
 scene.add(sprite);sprite.visible=false;return sprite;
}
const vapourSources=jobs.map((pit,i)=>{
 const x=pit.x+(i>=4?-.65:.65),z=pit.z-.66;
 return {sprite:airSprite(vapourMap),x,z};
});
const smallClouds=[[-3.65,7.38,-2.35,2.55],[.20,7.18,1.35,1.85],[2.65,7.95,-2.25,2.10]].map(([x,y,z,width])=>({sprite:airSprite(cloudMap),x,y,z,width}));
const weatherLabel=$('weatherLabel');
function cloudCover(story){
 const early=1-smooth(ramp(story,10,15));
 const returning=smooth(ramp(story,53,55.8));
 return Math.max(early,returning);
}
function microclimate(story,rainStrength){
 // The second shower is over; damp soil continues to supply moisture during drainage.
 const wet=smooth(ramp(story,67.8,72))*(1-.64*smooth(ramp(story,80,91)));
 for(const [i,source] of vapourSources.entries()){
  const sprite=source.sprite;sprite.visible=wet>.005;
  if(!sprite.visible)continue;
  const age=((story-68)*.32+i*.38+4)%1;
  const y=ground(source.x,source.z)+.25+age*1.35;
  sprite.position.set(source.x+.20*age,y,source.z+.05*Math.sin(age*5+i));
  sprite.material.opacity=.92*wet*Math.sin(Math.PI*age);
  sprite.scale.set(.54,1.00,1);
 }
 const form=cloudCover(story);
 for(const [i,cloud] of smallClouds.entries()){
  const sprite=cloud.sprite;sprite.visible=form>.005;
  if(!sprite.visible)continue;
  const drift=.65*Math.sin(t*.095+i*.8);
  sprite.position.set(cloud.x+drift,cloud.y+.08*Math.sin(story*.32+i),cloud.z);
  const width=cloud.width*(.64+.36*form);sprite.scale.set(width,width*.50,1);
  sprite.material.opacity=form*(.83+.15*rainStrength);
 }
}
function weather(time,story){
 const storm=a=>smooth(ramp(a,-.35,1.6))*(1-smooth(ramp(a,10,13)));
 const opening=(.28+.39*smooth(ramp(time,0,1.2)))*(1-smooth(ramp(time,3.8,5.8)));
 const rainStrength=Math.max(opening,storm(story),storm(story-56));
 rainfall(t,rainStrength);
 microclimate(story,rainStrength);
 const phase=chapters[chapter][1];
 let note='';
 if(rainStrength>.08)note='Déšť z oblaků nad svahem';
 else if(phase==='Úbytek stromů'||phase==='Pokles hladiny')note='Vysychající půda · slabší výpar';
 else if(story>=69)note='Výpar z vlhké půdy ochlazuje povrch';
 weatherLabel.hidden=!labelsVisible||!note;
 if(!weatherLabel.hidden)weatherLabel.textContent=note;
}
function droplets(n,color,size){
 const o=new THREE.InstancedMesh(sphere,basic(color),n);o.frustumCulled=false;scene.add(o);
 const dummy=new THREE.Object3D();let count=0;
 return {begin(){count=0;},add(x,y,z,scale=1){dummy.position.set(x,y,z);dummy.scale.setScalar(size*scale);dummy.updateMatrix();o.setMatrixAt(count++,dummy.matrix);},end(){o.count=count;o.visible=count>0;o.instanceMatrix.needsUpdate=true;}};
}
const runoff=droplets(250,0x4fb7c9,.043),seep=droplets(210,0x267e80,.044),foam=droplets(40,0xd0f5e7,.066);
function follow(points,f){
 const k=clamp(f)*(points.length-1),i=Math.min(points.length-2,Math.floor(k)),u=k-i;
 return points[i].map((v,j)=>mix(v,points[i+1][j],u));
}
// A continuous rill makes the direction change at the cut visible between moving highlights.
const waterways=[];
function waterway(points,r,color){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>vec(...p)),false,'centripetal');
 const m=mesh(new THREE.TubeGeometry(curve,Math.max(14,points.length*3),r,6,false),basic(color,{transparent:true,depthWrite:false}));
 waterways.push(m);
}
const rut=[];
for(let x=-5.7;x<X;x+=.25)rut.push([x,road(x)+.025,-.57+.037*Math.sin(2*x)]);
rut.push([X,road(X)+.025,-.59]);
waterway(rut,.055,0x207e99);
// Straight lines parallel to the hillside terminate exactly on the cut profile.
function bankOutlet(x,fraction){
 const z=mix(lip,wall,fraction);
 return {x,z,y:cutProfile(x,z)};
}
function incomingY(mouth,z){return mouth.y+.40*(mouth.z-z);}
const bankFractions=[.10,.36,.63,.89];
const sectionLanes=[];
for(const side of [-1,1])for(const fraction of bankFractions){
 const mouth=bankOutlet(side*X,fraction);
 // After excavation the upper pit may intercept a straight line earlier.
 // Locate the first intersection with its final floor.
 let intercept=mouth.z;
 for(let z=-Z;z<mouth.z;z+=.018){
  const p=jobs[jobs.length-2],r=((mouth.x-p.x)/1.28)**2+((z-p.z)/.82)**2;
  if(r<1 && natural(mouth.x,z)-1.05*(1-r)**2<=incomingY(mouth,z)){intercept=z;break;}
 }
 sectionLanes.push({mouth,side,intercept});
}
const outlets=Array.from({length:22},(_,i)=>bankOutlet(mix(-X+.08,X-.08,i/21),bankFractions[(i*3)%4]));
function particles(time){
 runoff.begin();seep.begin();foam.begin();
 const first=smooth(ramp(time,1,5))*(1-smooth(ramp(time,12.8,16)));
 const second=smooth(ramp(time,56.8,60))*(1-smooth(ramp(time,67,71)));
 const crossX=X+.018;
 // The shallow flow on the exposed section reaches the cut wall before it turns along the road.
 waterways.forEach(m=>{m.visible=first>.05;m.material.opacity=.74*first;});
 for(let l=0;l<sectionLanes.length;l++){
  const {mouth,side,intercept}=sectionLanes[l],count=18,amount=Math.max(first,second);
  const endZ=second>0?intercept:mouth.z;
  for(let i=0;i<Math.ceil(count*amount);i++){
   const f=(time*.185+i/count+l*.153)%1,z=mix(-Z,endZ,f);
   seep.add(side*(X+.033),incomingY(mouth,z),z,.85);
  }
 }
 for(let l=0;l<outlets.length;l++){
  const m=outlets[l],disturbed=jobs.some(p=>p.z<0&&Math.abs(m.x-p.x)<1.14);
  const amount=Math.max(first,disturbed?0:second*.72);if(amount<.01)continue;
  foam.add(m.x,m.y+.012,m.z+.020,.65+.25*Math.sin(time*5+l));
  // Only exposed water turns down the bank and then into the rut.
  for(let i=0;i<Math.ceil(5*amount);i++){
   const f=(time*.52+i/5+l*.137)%1;
   const z=f<.70?mix(m.z,wall,f/.70):mix(wall,-.57,(f-.70)/.30);
   runoff.add(m.x,cutProfile(m.x,z)+.024,z+.010,.83);
  }
 }
 for(let i=0;i<Math.ceil(48*first);i++){const f=(time*.13+i/48)%1,x=mix(-5.8,6,f),z=-.57+.07*Math.sin(x*2+i%2);runoff.add(x,road(x)+.04,z,1.22);}
 for(const p of jobs){
  for(let i=0;i<Math.ceil(15*second);i++){const f=(time*.23+i/15)%1;
   const [x,z]=p.z<0?follow([[p.x-.45,-4],[p.x-.26,-3.12],[p.x,-2.65],[p.x,-2.05]],f):follow([[p.x-1.7,-.52],[p.x-.6,-.35],[p.x,.02],[p.x,.78],[p.x,1.51],[p.x,p.z]],f);
   runoff.add(x,ground(x,z)+.04,z);
  }
 }
 const soak=smooth(ramp(time,61,69))*(1-.6*smooth(ramp(time,74,78)));
 for(const p of jobs.slice(-2))for(let l=0;l<3;l++)for(let i=0;i<Math.ceil(9*soak);i++){
  const f=(time*.15+i/9+l*.19)%1,z=p.z+(l-1)*(.13+.47*f),y=ground(X,p.z)+.12-.97*f;
  if(y>bottom+.04)seep.add(crossX,y,z,.86);
 }
 runoff.end();seep.end();foam.end();
}

function waterLevel(x,z,time,nearPit){
 const loss=smooth(ramp(time,20,34));
 const recharge=smooth(ramp(time,80,96));
 const nearCut=Math.exp(-((z+.7)**2)/6);
 const wet=1.41-.25*z-.042*x+.055*Math.sin(z*1.2+x*.4);
 return Math.max(bottom+.07,Math.min(ground(x,z)-.08,wet-.47*roadCut*nearCut-loss*(1.12+.28*nearCut)+recharge*nearPit*.40));
}
function pitInfluence(x,z){
 return Math.max(...jobs.map(p=>Math.exp(-((x-p.x)**2)/2.6-((z-p.z)**2)/1.5)));
}
function waterSection(side,sign=1){
 const segments=84,g=new THREE.BufferGeometry(),index=[];
 const pos=new THREE.Float32BufferAttribute(new Float32Array((segments+1)*9),3);
 const colors=[],tones=[0x287473,0x4eaba5,0x86cec2].map(c=>new THREE.Color(c));
 for(let i=0;i<=segments;i++){
  for(const c of tones)colors.push(c.r,c.g,c.b);
  if(i<segments)for(let j=0;j<2;j++){const a=3*i+j;index.push(a,a+3,a+1,a+1,a+3,a+4);}
 }
 g.setAttribute('position',pos);g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(index);
 const surface=mesh(g,basic(0xffffff,{vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.88,depthWrite:false}));surface.frustumCulled=false;
 const outline=new THREE.BufferGeometry(),linePos=new THREE.Float32BufferAttribute(new Float32Array((segments+1)*3),3);
 outline.setAttribute('position',linePos);const line=new THREE.Line(outline,new THREE.LineBasicMaterial({color:0x90e1cd}));line.frustumCulled=false;scene.add(line);
 const profile=Array.from({length:segments+1},(_,i)=>{
  const x=side==='x'?sign*X:mix(-X,X,i/segments),z=side==='z'?sign*Z:mix(-Z,Z,i/segments);
  return {x,z,nearPit:pitInfluence(x,z)};
 });
 return time=>{
  const dryWidth=mix(.21,.038,smooth(ramp(time,20,34)));
  const rechargeWidth=.115*smooth(ramp(time,80,96));
  for(let i=0;i<=segments;i++){
   const {x,z,nearPit}=profile[i];
   const xx=x+(side==='x'?sign*.024:0),zz=z+(side==='z'?sign*.024:0),y=waterLevel(x,z,time,nearPit);
   const lower=Math.max(bottom+.012,y-dryWidth-rechargeWidth*nearPit);
   pos.setXYZ(3*i,xx,lower,zz);pos.setXYZ(3*i+1,xx,mix(lower,y,.52),zz);pos.setXYZ(3*i+2,xx,y,zz);
   linePos.setXYZ(i,xx,y+.006,zz);
  }
  pos.needsUpdate=linePos.needsUpdate=true;
 };
}
const saturatedFaces=[waterSection('x'),waterSection('z'),waterSection('x',-1),waterSection('z',-1)];
// During the longer drought the machine clock stays before arrival.
function landscapeTime(time){return time<6?time:Math.max(6,time-6);}
function sceneTime(time){
 time=landscapeTime(time);
 if(time<27)return time-12;
 if(time<40)return mix(15,22,(time-27)/13);
 return time-18;
}
const mark=vec(0,0,0);
let labelsVisible=false;
function callout(story){
 if(!labelsVisible){tag.hidden=true;return;}
 const edgeX=Math.sin(azimuth)>=0?X:-X;
 const p=jobs[5],cur=workOrder()[Math.min(5,Math.floor(workProgress(story)))];
 const time=landscapeTime(t),phase=chapters[chapter][1];
 const shallow=['Mělké kořeny smrku',X,natural(X,-3.30)-.23,-3.30],deep=['Hlubší kořeny buku',X,natural(X,3.41)-.78,3.41];
 const dig=upperAccess()&&story>=returnStart&&story<returnEnd
  ?[story<descentStart?'Zpět po fošnách':'Sjezd na cestu',chassis.position.x,chassis.position.y+.78,chassis.position.z]
  :[phase,cur.x,ground(cur.x,cur.z)+.16,cur.z];
 const markers={
  'Celistvý svah':['Hladina podzemní vody',edgeX,waterLevel(edgeX,-2.9,time,pitInfluence(edgeX,-2.9)),-2.9],
  'Kácení':['Kácení v trase cesty',head.position.x,head.position.y+.5,head.position.z],
  'Zářez cesty':['Zářez cesty',X,base(X,wall),wall],
  'Odtok':['Vývěr v zářezu',X,road(X)+.42,-1],
  'Pokles hladiny':time<29?['Pokles hladiny',edgeX,waterLevel(edgeX,-2.9,time,pitInfluence(edgeX,-2.9)),-2.9]:time<31?shallow:deep,
  'Úbytek stromů':time<36.5?shallow:deep,
  'Bagr':['Příjezd bagru',chassis.position.x,chassis.position.y+.8,chassis.position.z],
  'Jámy 1':dig,'Jámy 2':dig,'Jámy 3':dig,
  'Druhý déšť':['Voda v jámě',p.x,base(p.x,p.z)-.32,p.z],
  'Vsak':['Vsak do půdy',X,ground(X,p.z)-.37,p.z],
  'Obnova lesa':['Mladé stromky',1.2,natural(1.2,3.63)+1.05*smooth(ramp(time,97,102)),3.63]
 };
 const [label,x,y,z]=markers[phase];mark.set(x,y,z).project(camera);
 const w=stage.clientWidth,h=stage.clientHeight;
 tag.hidden=(phase==='Obnova lesa'&&time<98)||(phase==='Kácení'&&(head.position.x < -X || head.position.x > X));tag.textContent=label;
 tag.style.left=Math.max(60,Math.min(w-64,(mark.x+1)*w/2))+'px';
 tag.style.top=Math.max(27,Math.min(h-8,(1-mark.y)*h/2-14))+'px';
 if(!tag.hidden&&!weatherLabel.hidden&&tag.offsetLeft-tag.offsetWidth/2<weatherLabel.offsetLeft+weatherLabel.offsetWidth+4&&tag.offsetTop+16>weatherLabel.offsetTop){
  tag.style.top=(weatherLabel.offsetTop-18)+'px';
 }
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
 renderer.setSize(w,h,false);
 draw();
}
const defaultAzimuth=Math.atan2(13.8,15), orbitRadius=Math.hypot(13.8,7,15);
const defaultElevation=Math.asin(7/orbitRadius);
let azimuth=defaultAzimuth,elevation=defaultElevation;
function frameScene(story){
 const aspect=stage.clientWidth/stage.clientHeight;
 const detail=smooth(ramp(story,22,25))*(1-smooth(ramp(story,51.5,56)));
 const target=vec(mix(0,chassis.position.x+.35,detail),mix(2.85,road(chassis.position.x)+.55,detail),-.03);
 if(upperAccess()&&detail){
  target.y+=detail*(chassis.position.y-road(chassis.position.x));
  target.z+=detail*chassis.position.z*.60;
 }
 const time=landscapeTime(t);
 const rootsDetail=smooth(ramp(time,33,36))*(1-smooth(ramp(time,37.5,40)));
 target.lerp(vec(5.05,2.05,-.12),rootsDetail);
 const logging=smooth(ramp(t,loggingStart-.1,loggingStart+.8))*(1-smooth(ramp(t,loggingEnd-1.8,loggingEnd)));
 target.lerp(vec(Math.max(-4.4,Math.min(4.4,tractor.position.x)),tractor.position.y+.72,0),logging*.76);
 // Leave room above the canopy while keeping the wet ground in view.
 const skyView=cloudCover(story)*(1-Math.max(detail,logging,rootsDetail));
 target.y+=.63*skyView;
 const groundRadius=orbitRadius*Math.cos(elevation);
 camera.position.set(target.x+groundRadius*Math.sin(azimuth),target.y+orbitRadius*Math.sin(elevation),target.z+groundRadius*Math.cos(azimuth));camera.lookAt(target);camera.updateMatrixWorld();
 const baseSpan=mix(mix(Math.max(12.4,16.15/aspect),Math.max(5.4,8.7/aspect),detail),Math.max(7.05,9.75/aspect),rootsDetail);
 const span=mix(baseSpan,Math.max(7.4,10.7/aspect),logging)+1.15*skyView;
 camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();
}
const stationGroup=new THREE.Group();
scene.add(stationGroup);stationGroup.visible=false;
for(const [letter,x,z] of [['A',1.35,-2.95],['B',-5.25,-2.95],['Q',5.55,-.62]]){
 const pin=new THREE.Group();pin.position.set(x,0,z);stationGroup.add(pin);
 const stem=mesh(cylinder(.035,.035,.72),basic(0xeff9df),pin);stem.position.y=.36;
 const icon=document.createElement('canvas');icon.width=icon.height=96;
 const ctx=icon.getContext('2d');ctx.beginPath();ctx.arc(48,48,42,0,2*Math.PI);
 ctx.fillStyle='#155451';ctx.fill();ctx.lineWidth=5;ctx.strokeStyle='#fffbed';ctx.stroke();
 ctx.fillStyle='white';ctx.font='bold 52px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter,48,50);
 const badge=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(icon),depthTest:false,depthWrite:false}));
 badge.renderOrder=24;badge.position.y=.84;badge.scale.set(.72,.72,.72);pin.add(badge);
}
refreshStations=()=>{stationGroup.visible=!sensorPanel.hidden;showView();};
function showView(story=sceneTime(t)){
 if(stationGroup.visible){for(const pin of stationGroup.children)pin.position.y=ground(pin.position.x,pin.position.z);}
 frameScene(story);renderer.render(scene,camera);callout(story);
}
function draw(){
 updateCaption();const time=landscapeTime(t),story=sceneTime(t),cut=smooth(ramp(time,9,12));
 if(cut!==roadCut){roadCut=cut;updateTop();edges.forEach(fn=>fn());}
 machine(story);updateTractor(t);vegetation(time);saturatedFaces.forEach(update=>update(time));
 weather(time,story);particles(story);
 pools.forEach((fn,i)=>{
  const lag=i%2?.9:.1,fill=smooth(ramp(story,57.5+lag,67+lag));
  fn(fill*(1-.80*smooth(ramp(story,69,78))),time);
 });
 showView(story);
}
function seek(value){t=Math.max(0,Math.min(end,value));prev=null;draw();if(t>=end||!running)setPlaying(false);}
function setPlaying(value){
 running=value;
 const label=value?'Pozastavit':t>=end?'Přehrát od začátku':'Přehrát';
 play.dataset.state=value?'pause':t>=end?'replay':'play';
 play.setAttribute('aria-label',label);play.title=label+' (mezerník)';prev=null;
 if(frame)cancelAnimationFrame(frame);frame=0;if(value&&!document.hidden)frame=requestAnimationFrame(tick);
}
function tick(now){
 frame=0;if(!running||document.hidden)return;
 if(prev!==null)t=Math.min(end,t+(now-prev)/1000);prev=now;
 draw();if(t>=end)setPlaying(false);else frame=requestAnimationFrame(tick);
}
function togglePlayback(){if(t>=end)seek(0);setPlaying(!running);}
play.onclick=togglePlayback;
const labelsButton=$('toggleLabels');
labelsButton.onclick=()=>{
 labelsVisible=!labelsVisible;
 labelsButton.setAttribute('aria-pressed',String(labelsVisible));
 labelsButton.title=labelsVisible?'Skrýt popisky ve scéně':'Zobrazit popisky ve scéně';
 draw();
};
function rotate(horizontal,vertical){
 azimuth+=horizontal;elevation=Math.max(.10,Math.min(1.32,elevation+vertical));showView();
}
$('resetView').onclick=()=>{azimuth=defaultAzimuth;elevation=defaultElevation;showView();};
let drag=null;
canvas.addEventListener('pointerdown',e=>{
 if(drag||e.button!==0||!e.isPrimary)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
 canvas.classList.add('dragging');canvas.focus({preventScroll:true});
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const speed=Math.PI/Math.max(220,Math.min(canvas.clientWidth,canvas.clientHeight));
 rotate((drag.x-e.clientX)*speed,(e.clientY-drag.y)*speed);
 drag.x=e.clientX;drag.y=e.clientY;
});
function endDrag(e){
 if(drag&&drag.id===e.pointerId){drag=null;canvas.classList.remove('dragging');}
}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(e.target.isContentEditable||e.target.closest?.('textarea,select,input:not([type="range"])'))return;
 if((e.code==='Space'||e.key===' ')&&e.target.closest?.('button,a,summary'))return;
 if(e.code==='Space'||e.key===' '){e.preventDefault();if(!e.repeat)togglePlayback();return;}
 const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))return;
 e.preventDefault();
 if(e.shiftKey){
  const turn=Math.PI/18;
  rotate(k==='ArrowLeft'?-turn:k==='ArrowRight'?turn:0,k==='ArrowUp'?turn:k==='ArrowDown'?-turn:0);return;
 }
 if(k==='ArrowLeft'||k==='ArrowRight'){seek(t+(k==='ArrowLeft'?-1:1));return;}
 const index=chapterAt(t)+(k==='ArrowDown'?1:-1);
 seek(chapters[Math.max(0,Math.min(chapters.length-1,index))][0]);
});
scrub.oninput=()=>seek(Number(scrub.value));
document.addEventListener('visibilitychange',()=>{if(running)setPlaying(true);});
motion.addEventListener('change',e=>{if(e.matches)setPlaying(false);});
if(upperAccess()&&location.hash==='#navrat')t=60;
if(location.hash==='#bagr')t=chapters.find(c=>c[1]==='Bagr')[0];
if(location.hash==='#mikroklima')t=chapters.find(c=>c[1]==='Druhý déšť')[0];
new ResizeObserver(resize).observe(stage);resize();setPlaying(!motion.matches);
})();