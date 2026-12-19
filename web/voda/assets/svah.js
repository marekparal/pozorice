/* Spatial teaching model. Distances and flow speeds are illustrative. */
(function () {
'use strict';
const box=document.querySelector('[data-svah]');
if(!box)return;
const host=document.createElement('div');host.className='svah-view';box.prepend(host);
const phaseTitle=document.createElement('strong');
Object.assign(phaseTitle.style,{position:'absolute',top:'.8rem',left:'.8rem',right:'.8rem',fontSize:'.85rem',color:'#244654',pointerEvents:'none'});
host.style.position='relative';host.append(phaseTitle);
const play=box.querySelector('[data-auto]');
const buttons=box.querySelectorAll('[data-faze]');
function captions(phase){
 box.dataset.fazeAktivni=phase; phaseTitle.textContent=['','1 · Zdravý svah','2 · Cesta odvádí vodu','3 · Dvě řady jam — nad a pod cestou'][phase];
 buttons.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.faze===phase));
 box.querySelectorAll('[data-text]').forEach(p=>p.hidden=+p.dataset.text!==phase);
}
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}
catch(error){
 host.textContent='3D model potřebuje WebGL. Princip opatření najdete pod tlačítky.';
 play.hidden=true;box.querySelector('[data-reset]').hidden=true;
 buttons.forEach(b=>b.onclick=()=>captions(+b.dataset.faze));return;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));host.append(renderer.domElement);
renderer.domElement.tabIndex=0;
renderer.domElement.setAttribute('role','img');
renderer.domElement.setAttribute('aria-label','3D svah: tažením nebo šipkami otáčejte, klávesami plus a minus přibližujte.');
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(39,1,.1,90);
const controls=new THREE.OrbitControls(camera,renderer.domElement);
controls.enablePan=false;controls.minDistance=10;controls.maxDistance=28;
controls.minPolarAngle=.18;controls.maxPolarAngle=Math.PI*.48;
scene.add(new THREE.HemisphereLight(0xe8f5ff,0x766044,.85));
const sun=new THREE.DirectionalLight(0xfff2d4,.65);sun.position.set(-5,12,8);scene.add(sun);
const terrain=new THREE.Group(),arrows=new THREE.Group();scene.add(terrain,arrows);
const mat=color=>new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide});
const grass=mat(0x73945b),soil=mat(0xa88460),road=mat(0xc3a47b),bark=mat(0x795336),leaves=mat(0x315f49);
const water=new THREE.MeshBasicMaterial({color:0x159fdf,transparent:true,opacity:.8,side:THREE.DoubleSide});
const pits=[-3.8,-1.4,1,3.4];
let phase=3,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let elapsed=0,visible=true,frame=0,last=0;
const natural=(x,z)=>1.7-z*.34-x*.025;
const floor=x=>1.38-x*.025;
const pitAt=x=>pits.some(center=>Math.abs(x-center)<.8);
const pitRows=[-1.7,1.7];
function height(x,z){
 if(phase===3&&pitAt(x)){
  for(const row of pitRows){
   const distance=Math.abs(z-row);
   if(distance<.6){
    const blend=Math.min(1,(.6-distance)/.15);
    return THREE.MathUtils.lerp(natural(x,z),natural(x,row)-.55,blend);
   }
  }
 }
 if(phase===1||z < -1||z>1)return natural(x,z);
 if(z < -.6)return THREE.MathUtils.lerp(natural(x,-1),floor(x),(z+1)/.4);
 if(z>.65)return THREE.MathUtils.lerp(floor(x),natural(x,1),(z-.65)/.35);
 return floor(x);
}
function face(points,material){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
 g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
 terrain.add(new THREE.Mesh(g,material));
}
function rebuild(){
 while(terrain.children.length){const m=terrain.children[0];terrain.remove(m);m.geometry.dispose();}
 const xs=[-5,5];pits.forEach(x=>xs.push(x-.82,x-.79,x+.79,x+.82));xs.sort((a,b)=>a-b);
 const zs=[-4,-3,-2.3,-2.15,-1.25,-1.1,-1,-.6,.65,1,1.1,1.25,2.15,2.3,3,4];
 for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
  const a=xs[i-1],b=xs[i],c=zs[j-1],d=zs[j];
  face([[a,height(a,c),c],[b,height(b,c),c],[b,height(b,d),d],[a,height(a,d),d]],phase>1&&c>=-1&&d<=1?road:phase===3&&pitAt((a+b)/2)&&pitRows.some(row=>Math.abs((c+d)/2-row)<.6)?soil:grass);
 }
 for(const z of [-4,4])for(let i=1;i<xs.length;i++){
  const a=xs[i-1],b=xs[i];face([[a,height(a,z),z],[b,height(b,z),z],[b,-.7,z],[a,-.7,z]],soil);
 }
 for(const x of [-5,5])for(let j=1;j<zs.length;j++){
  const a=zs[j-1],b=zs[j];face([[x,height(x,a),a],[x,height(x,b),b],[x,-.7,b],[x,-.7,a]],soil);
 }
 if(phase===3)pitRows.forEach(row=>pits.forEach(x=>{
  const y=natural(x,row)-.37;
  face([[x-.78,y,row-.43],[x+.78,y,row-.43],[x+.78,y,row+.43],[x-.78,y,row+.43]],water);
 }));
 [[-4,-3],[-2,-2.6],[.3,-3.1],[2.4,-2.4],[4,-3.3],[-3,2.8],[1.8,3]].forEach(([x,z])=>{
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,.75,5),bark);
  trunk.position.set(x,height(x,z)+.37,z);terrain.add(trunk);
  const crown=new THREE.Mesh(new THREE.ConeGeometry(.46,1.35,7),leaves);
  crown.position.set(x,height(x,z)+1.25,z);terrain.add(crown);
 });
 // ArrowHelper shares geometry; dispose only the per-arrow materials.
 arrows.children.forEach(a=>{a.line.material.dispose();a.cone.material.dispose();});arrows.clear();
 const arrow=(direction,origin,length)=>arrows.add(new THREE.ArrowHelper(new THREE.Vector3(...direction).normalize(),new THREE.Vector3(...origin),length,0x0067a4,.24,.16));
 if(phase===2)[-3,-.5,2.5].forEach(x=>arrow([1,-.025,0],[x,floor(x)+.12,-.25],1.25));
 else if(phase===3)pitRows.forEach(row=>pits.forEach(x=>arrow([0,-1,0],[x,natural(x,row)+.15,row],.65)));
 else [-3,0,3].forEach(x=>arrow([0,-.34,1],[x,natural(x,-1.5)+.1,-1.5],1.4));
}
const count=100,positions=new Float32Array(count*3),geometry=new THREE.BufferGeometry();
geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
const drops=new THREE.Points(geometry,new THREE.PointsMaterial({color:0x007bc4,size:.13}));
drops.frustumCulled=false;scene.add(drops);
// Water approaches the cut down the slope (z), then follows the contour road (x).
function trace(i,time){
 const x=-4.65+((i*37)%97)/97*8.7,t=(time*.12+i/count)%1;
 if(phase===1){const z=-3.6+7*t;return [x,natural(x,z)+.055,z];}
 if(phase===3){
  const px=pits[i%pits.length],row=Math.floor(i/pits.length)%2===0?-1.7:1.7;
  // Upper row receives slope runoff; lower row receives water diverted off the road.
  const start=row<0?-3.7:-.25;
  const z=THREE.MathUtils.lerp(start,row,Math.min(1,t/.7));
  const y=t<.7?height(px,z)+.07:natural(px,row)-.48-(t-.7)*1.4;
  return [px,y,z];
 }
 if(t<.4){const z=-3.7+t/.4*3.45;return [x,height(x,z)+.07,z];}
 const progress=(t-.4)/.6;
 if(phase===2){const along=x+progress*(5.65-x);return [along,floor(along)+.075,-.25];}
 const target=pits.find(center=>center+.65>=x)??4.05;
 const along=THREE.MathUtils.lerp(x,Math.max(x,target),Math.min(1,progress*3));
 return [along,floor(along)+.07-Math.max(0,progress-.3)*1.1,-.25];
}
// Subsurface flow: dashed paths are a deliberate X-ray view through the soil.
// Their depth is schematic, not a measured water table.
const underground=new THREE.Group();scene.add(underground);
const subsurfaceCount=120,subsurfacePositions=new Float32Array(subsurfaceCount*3);
const subsurfaceGeometry=new THREE.BufferGeometry();
subsurfaceGeometry.setAttribute('position',new THREE.BufferAttribute(subsurfacePositions,3));
const subsurfaceDrops=new THREE.Points(subsurfaceGeometry,new THREE.PointsMaterial({
 color:0x00d9ed,size:.14,depthTest:false,depthWrite:false,transparent:true,opacity:.95
}));
subsurfaceDrops.frustumCulled=false;subsurfaceDrops.renderOrder=5;scene.add(subsurfaceDrops);
const lanes=[-3.8,-1.4,1,3.4];
function groundwaterPath(lane){
 const x=lanes[lane],depth=.28+lane*.055;
 if(phase===1)return [[x,natural(x,-3.8)-depth,-3.8],[x,natural(x,3.8)-depth,3.8]];
 // Solve the intersection of the buried flow with the actual cut-face plane.
 if(phase===3){
  // Find the first intersection with the uphill wall of the upper pit row.
  let lo=-2.3,hi=-2.15;
  for(let j=0;j<30;j++){
   const mid=(lo+hi)/2;
   if(height(x,mid)>natural(x,mid)-depth)lo=mid;else hi=mid;
  }
  const exitZ=(lo+hi)/2,exit=[x,natural(x,exitZ)-depth,exitZ];
  const bottom=natural(x,-1.7)-.55;
  return [[x,natural(x,-3.8)-depth,-3.8],exit,
   [x,bottom+.1,-2.15],[x,bottom+.1,-1.7],[x,bottom-.5,-1.7]];
 }
 const pitDepth=0;
 const exitZ=-1+depth/(1.31+pitDepth/.4);
 const exit=[x,natural(x,exitZ)-depth,exitZ];
 const end=phase===2?[5.65,floor(5.65)+.075,-.25]:[x,floor(x)-.85,-.25];
 return [[x,natural(x,-3.8)-depth,-3.8],exit,
  [x,floor(x)-pitDepth+.075,-.6],[x,floor(x)-pitDepth+.075,-.25],end];
}
function undergroundTrace(i,time){
 const lane=i%lanes.length,path=groundwaterPath(lane);
 const t=(time*.09+Math.floor(i/lanes.length)/(subsurfaceCount/lanes.length))%1;
 // Give the approach inside soil most of the travel time; then discharge and road flow.
 const breaks=phase===1?[0,1]:[0,.5,.62,.7,1];
 let segment=0;while(segment<breaks.length-2&&t>=breaks[segment+1])segment++;
 const f=(t-breaks[segment])/(breaks[segment+1]-breaks[segment]);
 return path[segment].map((v,k)=>THREE.MathUtils.lerp(v,path[segment+1][k],f));
}
function rebuildUnderground(){
 while(underground.children.length){
  const item=underground.children[0];underground.remove(item);item.geometry.dispose();item.material.dispose();
 }
 lanes.forEach((x,lane)=>{
  const path=groundwaterPath(lane);
  const buried=new THREE.BufferGeometry().setFromPoints(path.slice(0,2).map(p=>new THREE.Vector3(...p)));
  const line=new THREE.Line(buried,new THREE.LineDashedMaterial({
   color:0x007d94,dashSize:.17,gapSize:.11,depthTest:false,depthWrite:false,transparent:true,opacity:.8
  }));
  line.computeLineDistances();line.renderOrder=4;underground.add(line);
  if(phase>1){
   const channel=new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.slice(1).map(p=>new THREE.Vector3(...p))),
    new THREE.LineBasicMaterial({color:0x00a4c6,transparent:true,opacity:.8}));
   underground.add(channel);
   const seep=new THREE.Mesh(new THREE.SphereGeometry(.11,8,6),new THREE.MeshBasicMaterial({color:0x00d9ed}));
   seep.position.set(...path[1]);underground.add(seep);
  }
 });
 // Expose the same wet band on both outside cross-sections of the soil block.
 for(const x of [-5.012,5.012]){
  const zEnd=phase===1?3.8:-1+.38/1.31;
  const points=[new THREE.Vector3(x,natural(x,-3.8)-.32,-3.8),new THREE.Vector3(x,natural(x,zEnd)-.32,zEnd),
   new THREE.Vector3(x,natural(x,zEnd)-.46,zEnd),new THREE.Vector3(x,natural(x,-3.8)-.46,-3.8)];
  const g=new THREE.BufferGeometry().setFromPoints(points);g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
  underground.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x1aabc5,side:THREE.DoubleSide,transparent:true,opacity:.7})));
 }
}
function draw(){
 for(let i=0;i<count;i++)positions.set(trace(i,elapsed),i*3);
 geometry.attributes.position.needsUpdate=true;
 for(let i=0;i<subsurfaceCount;i++)subsurfacePositions.set(undergroundTrace(i,elapsed),i*3);
 subsurfaceGeometry.attributes.position.needsUpdate=true;renderer.render(scene,camera);
}
function setPhase(value){
 phase=value;elapsed=0;captions(phase);
 box.querySelector('.svah-pocty').textContent=['','Voda postupuje svahem a vsakuje do půdy.','Tyrkysově: voda v půdě → vývěr v zářezu → odtok po cestě.','Horní řada: zachycení vody ze svahu. Dolní řada: vsak vody svedené z cesty.'][phase];
 rebuild();rebuildUnderground();draw();
}
function schedule(){
 if(!frame&&playing&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}
}
function tick(now){
 frame=0;if(!visible||document.hidden||!playing)return;
 const dt=Math.min((now-last)/1000,.05);elapsed+=dt;
 draw();schedule();
}
function setPlaying(value){
 playing=value;play.setAttribute('aria-pressed',value);play.textContent=value?'⏸ Pozastavit vodu':'▶ Spustit proudění vody';schedule();
}
function reset(){camera.position.set(10,10,14);controls.target.set(0,1,0);controls.update();draw();}
controls.addEventListener('change',draw);
buttons.forEach(b=>b.addEventListener('click',()=>{setPlaying(false);setPhase(+b.dataset.faze);}));
play.addEventListener('click',()=>setPlaying(!playing));
box.querySelector('[data-reset]').addEventListener('click',reset);
renderer.domElement.addEventListener('keydown',event=>{
 const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
 if(event.key==='ArrowLeft')s.theta-=.12;
 else if(event.key==='ArrowRight')s.theta+=.12;
 else if(event.key==='ArrowUp')s.phi=Math.max(.18,s.phi-.1);
 else if(event.key==='ArrowDown')s.phi=Math.min(Math.PI*.48,s.phi+.1);
 else if(event.key==='+'||event.key==='=')s.radius=Math.max(10,s.radius*.9);
 else if(event.key==='-')s.radius=Math.min(28,s.radius*1.1);
 else return;
 event.preventDefault();camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));controls.update();
});
new ResizeObserver(()=>{
 const w=host.clientWidth,h=host.clientHeight;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
}).observe(host);
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();},{threshold:.05}).observe(host);
document.addEventListener('visibilitychange',schedule);
reset();setPhase(3);setPlaying(playing);
})();