/* Voda v krajině Pozořic · rozrušení svážnice */
(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('scene'),view=$('view');
const phases=[
 [0,'Stará svážnice','Dvě linky, jedna cesta vody','Hlavní svážnice vede po spádnici. V polovině svahu do ní zleva ústí boční větev. V obou zůstaly zahloubené koleje.'],
 [5,'První déšť','Oba proudy se spojí','Voda z hlavní linky i z boční větve stéká do soutoku. Odtud pokračuje společným korytem až pod svah.'],
 [16,'Hlavní linka','Dvě přerušení nad soutokem','Bagr rozrušuje zhutněné dno napříč hlavní linkou. Zeminu z každé jámy ukládá po svahu níž. Hrázka přetíná obě koleje.'],
 [28,'Boční větev','Přerušení bočního přítoku','Bagr hloubí další dvě jámy na boční větvi. Každá má vlastní příčnou hrázku ještě před napojením na hlavní linku.'],
 [40,'Pod soutokem','Poslední dvě jámy v hlavní lince','Pod soutokem bagr přeruší i společné koryto. Na místě souvislé odtokové dráhy zůstává šest oddělených prohlubní.'],
 [52,'Druhý déšť','Voda se zdrží v jámách','Při stejném modelovém dešti se voda sbírá po kratších úsecích. Nad každou hrázkou stoupá hladina. Při větším přítoku mohou jámy přetéct.'],
 [65,'Vsak','Po dešti hladiny klesají','Voda v prohlubních má čas vsakovat dnem i boky. Rychlost poklesu závisí na půdě a jejím předchozím nasycení.']
];
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
const clamp=v=>Math.min(1,Math.max(0,v)),mix=(a,b,t)=>a+(b-a)*t,unit=(t,a,b)=>clamp((t-a)/(b-a)),smooth=v=>v*v*(3-2*v),ease=(t,a,b)=>smooth(unit(t,a,b));
let t=0,playing=false,last=null,current=-1,labels=false,frameId=0;
const buttons=phases.map(([start,label])=>{const tick=document.createElement('i'),b=document.createElement('button');tick.className='tick';b.textContent=label;b.title=fmt(start)+' · '+label;b.onclick=()=>seek(start);$('steps').append(tick,b);return {b,tick,start};});
function layout(){const w=$('steps').clientWidth,rows=[];for(const {b,tick,start} of buttons){const x=w*start/75,left=Math.max(0,Math.min(w-b.offsetWidth,x-b.offsetWidth/2));let row=0;while(rows[row]!==undefined&&rows[row]+4>left)row++;rows[row]=left+b.offsetWidth;b.style.left=left+'px';b.style.top=(5+row*28)+'px';tick.style.left=x+'px';tick.style.height=(5+row*28)+'px';}$('steps').style.height=(rows.length*28+6)+'px';}
function caption(){let i=0;while(i+1<phases.length&&t>=phases[i+1][0])i++;if(current!==i){current=i;$('title').textContent=phases[i][2];$('caption').textContent=phases[i][3];buttons.forEach(({b},j)=>b.setAttribute('aria-current',String(j===i)));}$('time').value=t;$('clock').textContent=fmt(t)+' / 1:15';$('time').setAttribute('aria-valuetext',fmt(t)+' · '+phases[i][1]);}
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});}catch(e){$('caption').textContent='3D model vyžaduje podporu WebGL.';for(const c of document.querySelectorAll('button,input,select'))c.disabled=true;layout();return;}
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-10,10,8,-8,.1,100);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));scene.add(new THREE.HemisphereLight(0xeaf4ff,0xc3ab92,.51));const sun=new THREE.DirectionalLight(0xffedd0,.72);sun.position.set(-6,13,7);scene.add(sun);
const vec=(x,y,z)=>new THREE.Vector3(x,y,z),mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true});
const cube=new THREE.BoxGeometry(1,1,1),sphere=new THREE.IcosahedronGeometry(1,0);
function mesh(g,m,parent=scene){const o=new THREE.Mesh(g,m);parent.add(o);return o;}
function cylinder(a,b,h,n=8){return new THREE.CylinderGeometry(a,b,h,n);}
function box(parent,p,d,m){const o=mesh(cube,m,parent);o.position.set(...p);o.scale.set(...d);return o;}
function rod(parent,from,to,r,m){const a=vec(...from),b=vec(...to),o=mesh(cylinder(r,r,1,7),m,parent);o.scale.y=a.distanceTo(b);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(vec(0,1,0),b.sub(a).normalize());return o;}
const X=7.5,Z=6.2,join=.45, mainX=z=>.72+.13*z+.36*Math.sin(z*.65), junction=mainX(join);
const main=z=>({x:mainX(z),z}), side=u=>({x:mix(-X,junction,u),z:mix(-3.15,join,u)-.5*Math.sin(Math.PI*u)});
const vec2=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);return {x:dx/l,z:dz/l};};
function makePit(pos,tangent,start){return {...pos,d:tangent,n:{x:tangent.z,z:-tangent.x},start,cut:0,bank:0};}
const pitMain=(z,t)=>makePit(main(z),vec2(main(z-.01),main(z+.01)),t);
const pitSide=(u,t)=>makePit(side(u),vec2(side(u-.001),side(u+.001)),t);
const pits=[pitMain(-4.7,16),pitMain(-2.05,22),pitSide(.21,28),pitSide(.64,34),pitMain(2.05,40),pitMain(4.70,46)];
function track(x,z){
 const mainDist=Math.abs(x-mainX(z))/Math.hypot(1,.13+.234*Math.cos(z*.65));
 const u=clamp((x+X)/(junction+X)),p=side(u);
 const sideDist=x<=junction?Math.abs(z-p.z)/Math.hypot(1,(join+3.15-.5*Math.PI*Math.cos(Math.PI*u))/(junction+X)):Math.hypot(x-p.x,z-p.z);
 return Math.min(mainDist,sideDist);
}
function base(x,z,d=track(x,z)){return 1.42-.245*z-.042*x+.06*Math.sin(.7*x+.25*z)-.28*(1-ease(d,.46,1.13))-.12*Math.exp(-Math.pow((d-.39)/.14,2));}
function delta(x,z,p){const dx=x-p.x,dz=z-p.z;const cross=dx*p.n.x+dz*p.n.z,along=dx*p.d.x+dz*p.d.z;
 const hollow=Math.max(0,1-(cross/1.04)**2-(along/.91)**2);
 const bank=Math.max(0,1-((along-.85)/.43)**2)*(1-ease(Math.abs(cross),.73,1.08));
 return -.70*p.cut*hollow*hollow+.47*p.bank*bank;}
function ground(x,z){let y=base(x,z);for(const p of pits)y+=delta(x,z,p);return y;}
const nx=111,nz=99,coords=[],rgb=[],indices=[],vertices=[],soil=new THREE.Color('#a9865d'),leaf=new THREE.Color('#809468'),rut=new THREE.Color('#816447'),fresh=new THREE.Color('#b18757'),color=new THREE.Color();
for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=mix(-X,X,i/nx),z=mix(-Z,Z,j/nz),d=track(x,z),y=base(x,z,d),grain=.96+.045*Math.sin(x*14.3+z*31)*Math.cos(z*12.5);
 color.copy(soil).lerp(leaf,ease(d,.76,1.12)).lerp(rut,(1-ease(Math.abs(d-.39),.045,.18))*.67).multiplyScalar(grain);
 coords.push(x,y,z);rgb.push(color.r,color.g,color.b);vertices.push({x,z,y,near:pits.filter(p=>Math.abs(p.x-x)<1.8&&Math.abs(p.z-z)<1.8)});
 if(i<nx&&j<nz){const a=j*(nx+1)+i,b=a+nx+1;indices.push(a,b,a+1,a+1,b,b+1);}}
const terrain=new THREE.BufferGeometry(),pos=new THREE.Float32BufferAttribute(coords,3),colors=new THREE.Float32BufferAttribute(rgb,3);
terrain.setAttribute('position',pos);terrain.setAttribute('color',colors);terrain.setIndex(indices);terrain.computeVertexNormals();mesh(terrain,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));const moving=vertices.map((v,i)=>v.near.length?i:-1).filter(i=>i>=0);
function updateLand(){for(const i of moving){const v=vertices[i];let dy=0;for(const p of v.near)dy+=delta(v.x,v.z,p);pos.setY(i,v.y+dy);color.fromArray(rgb,i*3).lerp(fresh,Math.min(1,Math.abs(dy)*3));colors.setXYZ(i,color.r,color.g,color.b);}pos.needsUpdate=colors.needsUpdate=true;terrain.computeVertexNormals();}
for(const [a,b] of [[[-X,-Z],[X,-Z]],[[X,-Z],[X,Z]],[[X,Z],[-X,Z]],[[-X,Z],[-X,-Z]]]){
 const pts=[],cols=[];for(let i=0;i<100;i++){const x=mix(a[0],b[0],i/100),z=mix(a[1],b[1],i/100),x2=mix(a[0],b[0],(i+1)/100),z2=mix(a[1],b[1],(i+1)/100);
 const y=base(x,z),y2=base(x2,z2);for(const [top,bot,c] of [[y,y-.11,0x5d4832],[y-.11,mix(y,-.94,.53),0x98724f],[mix(y,-.94,.53),-.95,0x755b43]]){
 const t2=top===y?y2:top===y-.11?y2-.11:mix(y2,-.94,.53),b2=bot===y-.11?y2-.11:bot===-.95?-.95:mix(y2,-.94,.53);
 pts.push(x,top,z,x,bot,z,x2,t2,z2,x2,t2,z2,x,bot,z,x2,b2,z2);color.setHex(c);for(let k=0;k<6;k++)cols.push(color.r,color.g,color.b);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.computeVertexNormals();mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}));}
let seed=2781;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const bark=mat(0x6d5033),greens=[0x355b42,0x456a4c,0x526f47,0x668454].map(mat),forest=[];
for(let i=0;i<260&&forest.length<54;i++){const x=mix(-7.22,7.22,rand()),z=mix(-5.9,5.9,rand());if(track(x,z)<1.8||forest.some(p=>Math.hypot(x-p.x,z-p.z)<1.08))continue;
 const h=(1.1+rand()*1.45)*(z>2?.80:1),y=ground(x,z),m=greens[Math.floor(rand()*4)];forest.push({x,z});
 const trunk=mesh(cylinder(.043*h,.064*h,.70*h),bark);trunk.position.set(x,y+.35*h,z);
 if(rand()<.68){for(let j=0;j<2;j++){const o=mesh(new THREE.ConeGeometry(h*(.31-.085*j),h*.63,7),m);o.position.set(x,y+h*(.56+j*.27),z);}}
 else{const o=mesh(sphere,m);o.position.set(x,y+.77*h,z);o.scale.set(.34*h,.4*h,.32*h);}}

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
const shape=new THREE.Shape();shape.moveTo(-.32,.15);shape.lineTo(.10,.14);shape.lineTo(.35,-.15);shape.lineTo(.08,-.21);shape.quadraticCurveTo(-.30,-.25,-.32,.15);
const teethFrame=new THREE.Group();bucket.add(teethFrame);teethFrame.rotation.y=Math.PI;
const scoop=mesh(new THREE.ExtrudeGeometry(shape,{depth:.40,bevelEnabled:false}),steel,teethFrame);scoop.position.z=-.20;
for(const z of [-.15,0,.15])box(teethFrame,[.31,-.16,z],[.18,.06,.06],rubber);
const clod=mesh(sphere,soilLoad,teethFrame);clod.position.set(.03,.02,0);
const falling=mesh(sphere,soilLoad);const vScratch=vec(0,0,0);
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

const selector=$('machineSelect');
selector.value=new URLSearchParams(location.search).get('stroj')==='velky'?'heavy':'mini';
const machineScale=()=>selector.value==='mini'?.68:.88;
function rig(){const mini=selector.value==='mini';heavyTracks.visible=heavyDeck.visible=!mini;miniTracks.visible=miniDeck.visible=mini;turret.position.y=mini?.255:.34;upper.position.set(mini?.23:pivot[0],mini?.28:pivot[1],mini?-.13:pivot[2]);bucket.scale.setScalar(mini?.72:1);}
rig();
// Each chapter starts on its own stretch. Back down its centreline, facing the excavation.
function roadPose(i, travel){
 const branch=i===2||i===3, distance=selector.value==='mini'?1.26:1.42;
 const offset=branch?distance/(junction+X):distance;
 const marks=branch?[.21,.64]:[-4.7,-2.05,2.05,4.70];
 const j=branch?i-2:i<2?i:i-2;
 const end=marks[j]+offset, start=i%2?marks[j-1]+offset:end-offset*.48;
 const u=mix(start,end,travel),road=branch?side:main;
 return {point:road(u),forward:vec2(road(u+.001),road(u-.001))};
}
function excavation(){
 let dirty=false;
 const i=Math.min(5,Math.max(0,Math.floor((t-16)/6))),p=pits[i],part=unit(t,p.start,p.start+6),passes=selector.value==='mini'?3:2;
 const progress=unit(part,.25,.93)*passes,stroke=Math.min(passes-1,Math.floor(progress)),s=progress-stroke;
 for(let k=0;k<pits.length;k++){
  const cut=t<16?0:k<i?1:k>i?0:(stroke+ease(s,.14,.41))/passes;
  const bank=t<16?0:k<i?1:k>i?0:(stroke+ease(s,.66,.88))/passes;
  if(Math.abs(cut-pits[k].cut)+Math.abs(bank-pits[k].bank)>1e-6)dirty=true;
  pits[k].cut=cut;pits[k].bank=bank;
 }
 if(dirty)updateLand();
 chassis.visible=t>=16&&t<52;falling.visible=false;if(!chassis.visible)return;
 const travel=ease(part,0,.25), pose=roadPose(i,travel);
 const {x:bx,z:bz}=pose.point;
 const scale=machineScale();chassis.scale.setScalar(scale);chassis.position.set(bx,ground(bx,bz)-.025,bz);
 chassis.rotation.y=-Math.atan2(pose.forward.z,pose.forward.x);
 // Trace the bucket through the hollow, lift the load and tip it across the downhill lip.
 const stations=[[0,-.48,.38,-.55],[.14,-.39,.01,-.92],[.41,.05,-.09,.18],[.54,.16,.64,.34],[.66,.79,.63,.35],[.86,.85,.50,-1.04],[1,-.48,.38,-.55]];
 let k=1;while(k<stations.length-1&&s>stations[k][0])k++;
 const a=stations[k-1],b=stations[k],f=ease(s,a[0],b[0]),along=mix(a[1],b[1],f),height=mix(a[2],b[2],f);
 const tx=mix(bx+pose.forward.x*scale*1.6,p.x+along*p.d.x,travel);
 const tz=mix(bz+pose.forward.z*scale*1.6,p.z+along*p.d.z,travel);
 const ty=mix(chassis.position.y+scale,ground(tx,tz)+height,travel);
 const dx=tx-bx,dz=tz-bz,dist=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
 turret.rotation.y=yaw-chassis.rotation.y;
 const horizontal=Math.max(.16,dist/scale-upper.position.x-.18),vertical=(ty-chassis.position.y)/scale-turret.position.y-upper.position.y+.11;
 const elbow=-Math.acos(Math.min(1,Math.max(-1,(horizontal**2+vertical**2-A*A-B*B)/(2*A*B))));
 const shoulder=Math.atan2(vertical,horizontal)-Math.atan2(B*Math.sin(elbow),A+B*Math.cos(elbow));
 upper.rotation.z=shoulder;stick.rotation.z=elbow;bucket.rotation.z=-mix(a[3],b[3],f)-shoulder-elbow;
 const working=part>.25&&part<.93,load=working?ease(s,.20,.43)*(1-ease(s,.68,.87)):0;
 clod.visible=load>.005;clod.scale.set(.30*load,.22*load,.25*load);
 falling.visible=working&&s>.69&&s<.87;if(falling.visible){teethFrame.localToWorld(vScratch.set(.22,-.15,0));const drop=unit(s,.69,.87);falling.position.copy(vScratch);falling.position.y=mix(vScratch.y,ground(tx,tz),drop*drop);falling.scale.setScalar(.16*scale*(1-.5*drop));}
}
const pondMaterial=(level)=>new THREE.ShaderMaterial({uniforms:{level:{value:level}},vertexShader:`attribute float bed; varying float floorY; uniform float level; void main(){floorY=bed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,level,position.z,1.0);}`,fragmentShader:`varying float floorY;uniform float level; void main(){float depth=level-floorY;if(depth<.008)discard;gl_FragColor=vec4(mix(vec3(.38,.79,.77),vec3(.13,.54,.57),smoothstep(.02,.31,depth)),.89);}`,transparent:true,side:THREE.DoubleSide});
const ponds=pits.map(p=>{
 const pts=[],bed=[],idx=[],N=30;for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const u=mix(-1.13,1.13,i/N),v=mix(-1.07,.95,j/N),x=p.x+u*p.n.x+v*p.d.x,z=p.z+u*p.n.z+v*p.d.z;
  pts.push(x,base(x,z),z);bed.push(base(x,z)+delta(x,z,{...p,cut:1,bank:1}));
  if(i<N&&j<N){const a=j*(N+1)+i,b=a+N+1;idx.push(a,b,a+1,a+1,b,b+1);}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('bed',new THREE.Float32BufferAttribute(bed,1));geo.setIndex(idx);
 const o=mesh(geo,pondMaterial(0));o.frustumCulled=false;return o;
});
const laneMain=(a,b)=>u=>main(mix(a,b,u)),laneSide=(a,b)=>u=>side(mix(a,b,u));
const viaJunction=(a)=>u=>u<.63?side(mix(a,1,u/.63)):main(mix(join,2.05,(u-.63)/.37));
const before=[laneMain(-Z,join),laneSide(0,1),laneMain(join,Z)];
const after=[laneMain(-Z,-4.7),laneMain(-3.40,-2.05),laneSide(0,.21),laneSide(.36,.64),viaJunction(.80),laneMain(-.76,2.05),laneMain(3.35,4.70)];
// Each reach follows a rut. A ribbon shows continuity and light beads show travel direction.
const waterInk=new THREE.MeshBasicMaterial({color:0x349baf,transparent:true,opacity:.68,side:THREE.DoubleSide,depthWrite:false});
const droplet=new THREE.MeshBasicMaterial({color:0x94f1ef});
function reach(path,width,count,offset){
 const N=66,pts=[],idx=[],samples=[];let total=0;
 for(let i=0;i<=N;i++){
  const u=i/N,p=path(u),d=vec2(path(Math.max(0,u-.002)),path(Math.min(1,u+.002)));
  const cross=typeof offset==='function'?offset(u):offset;
  const x=p.x+d.z*cross,z=p.z-d.x*cross;
  if(i)total+=Math.hypot(x-samples[i-1].x,z-samples[i-1].z);samples.push({x,z,dist:total});
  for(const h of [-width,width]){const xx=x+d.z*h,zz=z-d.x*h;pts.push(xx,0,zz);}
  if(i<N){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
 }
 const g=new THREE.BufferGeometry(),attr=new THREE.Float32BufferAttribute(pts,3);g.setAttribute('position',attr);g.setIndex(idx);
 const ribbon=mesh(g,waterInk);ribbon.frustumCulled=false;
 const dots=Array.from({length:count},()=>{const o=mesh(sphere,droplet);o.scale.set(.052,.04,.065);return o;});
 let wasVisible=false;
 return (visible,time)=>{
  ribbon.visible=visible;for(const o of dots)o.visible=visible;
  if(visible&&!wasVisible){for(let j=0;j<attr.count;j++)attr.setY(j,ground(attr.getX(j),attr.getZ(j))+.028);attr.needsUpdate=true;}wasVisible=visible;if(!visible)return;
  dots.forEach((o,j)=>{const at=(time*1.80+(j+.31)*total/count)%total;let k=1;while(k<N&&samples[k].dist<at)k++;const a=samples[k-1],b=samples[k],v=(at-a.dist)/(b.dist-a.dist||1),x=mix(a.x,b.x,v),z=mix(a.z,b.z,v);o.position.set(x,ground(x,z)+.064,z);});
 };
}
const early=before.map((p,i)=>reach(p,i===2?.095:.066,16,u=>i===2?.34*ease(u,0,.14):(i===0?.34:-.34)*(1-ease(u,.86,1)))),late=after.map((p,i)=>reach(p,.055,6,i===2||i===3||i===4?-.34:.34));
const rainGeom=new THREE.BufferGeometry(),rainData=new THREE.Float32BufferAttribute(new Float32Array(230*6),3);rainGeom.setAttribute('position',rainData);
const rain=new THREE.LineSegments(rainGeom,new THREE.LineBasicMaterial({color:0x538da2,transparent:true,opacity:.42}));rain.frustumCulled=false;scene.add(rain);
const drops=Array.from({length:230},()=>({x:mix(-X,X,rand()),z:mix(-Z,Z,rand()),seed:rand(),speed:1.1+rand()*.35}));
function hydrology(){
 const first=unit(t,5,6)*(1-unit(t,13.7,15.5)),second=unit(t,52,53)*(1-unit(t,62,64));const intensity=Math.max(first,second);
 rain.visible=intensity>0;if(rain.visible){rainGeom.setDrawRange(0,2*Math.floor(drops.length*intensity));drops.forEach(({x,z,seed,speed},i)=>{const y=base(x,z)+((1-((t*speed+seed)%1))*2.8);rainData.setXYZ(2*i,x,y,z);rainData.setXYZ(2*i+1,x+.025,y+.22,z);});rainData.needsUpdate=true;}
 early.forEach(fn=>fn(t>=5.7&&t<15.7,t));late.forEach(fn=>fn(t>=52.7&&t<64.8,t));
 ponds.forEach((o,i)=>{const p=pits[i],amount=ease(t,52.6+i*.14,61.5+i*.18)*(1-.89*ease(t,65,75));o.visible=amount>.006;o.material.uniforms.level.value=base(p.x,p.z)-.695+.59*amount;});
}
const homeAz=.35,homeEl=.76;let az=homeAz,el=homeEl;
function orbit(){const w=view.clientWidth,h=view.clientHeight,aspect=w/Math.max(h,1),focus=ease(t,16,18)*(1-ease(t,50,52)),target=vec(0,1.72,0);
 if(focus>0){const p=pits[Math.min(5,Math.max(0,Math.floor((t-16)/6)))],part=unit(t,p.start,p.start+1.5);target.lerp(vec(mix(chassis.position.x,p.x,.52*part),chassis.position.y+.26,mix(chassis.position.z,p.z,.52*part)),focus*.94);}
 const size=mix(Math.max(17.15,19.9/aspect),Math.max(7.25,9.45/aspect),focus);camera.left=-size*aspect/2;camera.right=-camera.left;camera.top=size/2;camera.bottom=-size/2;camera.updateProjectionMatrix();
 camera.position.set(target.x+Math.sin(az)*Math.cos(el)*24,target.y+Math.sin(el)*24,target.z+Math.cos(az)*Math.cos(el)*24);camera.lookAt(target);camera.updateMatrixWorld();}
const tag=$('tag');
function draw(){caption();excavation();hydrology();orbit();renderer.render(scene,camera);
 tag.hidden=!labels;if(labels){const work=current>=2&&current<=4,p=work?pits[Math.min(5,Math.floor((t-16)/6))]:current>=5?pits[4]:main(join);
 const v=vec(p.x,ground(p.x,p.z)+.52,p.z).project(camera);tag.textContent=work?'Jáma a příčná hrázka':current>=5?'Voda nad hrázkou':'Soutok obou linek';
 tag.style.left=Math.min(view.clientWidth-63,Math.max(63,(v.x+1)*view.clientWidth/2))+'px';tag.style.top=Math.min(view.clientHeight-9,Math.max(34,(1-v.y)*view.clientHeight/2))+'px';}}
function setPlay(value){playing=value;last=null;cancelAnimationFrame(frameId);const label=value?'Pozastavit':t>=75?'Přehrát od začátku':'Přehrát';$('play').title=label;$('play').setAttribute('aria-label',label);$('play').innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+(value?'<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>':'<path d="M6 3v18l15-9z"/>')+'</svg>';if(playing)frameId=requestAnimationFrame(tick);}
function tick(now){if(last!==null)t=Math.min(75,t+(now-last)/1000);last=now;draw();if(t>=75)setPlay(false);else frameId=requestAnimationFrame(tick);}
function seek(v){t=Math.min(75,Math.max(0,v));last=null;draw();if(t===75)setPlay(false);}
function play(){if(t>=75)seek(0);setPlay(!playing);}
$('play').onclick=play;$('time').oninput=e=>seek(+e.target.value);selector.onchange=()=>{rig();draw();};$('reset').onclick=()=>{az=homeAz;el=homeEl;draw();};
$('labels').onclick=e=>{labels=!labels;e.currentTarget.setAttribute('aria-pressed',String(labels));draw();};
function full(value){$('player').classList.toggle('full',value);$('full').setAttribute('aria-pressed',String(value));$('full').textContent=value?'Zavřít celou stránku':'Celá stránka';}
$('full').onclick=()=>full(!$('player').classList.contains('full'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){full(false);return;}if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('select'))return;
 if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();if(!e.repeat)play();}
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft'||e.key==='ArrowRight')seek(t+(e.key==='ArrowLeft'?-1:1));else seek(phases[Math.min(phases.length-1,Math.max(0,current+(e.key==='ArrowUp'?-1:1)))][0]);}});
let drag=null;canvas.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});};
canvas.onpointermove=e=>{if(!drag)return;az+=(drag[0]-e.clientX)*.008;el=Math.max(.18,Math.min(1.48,el+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY];draw();};canvas.onlostpointercapture=()=>drag=null;
function resize(){renderer.setSize(view.clientWidth,view.clientHeight,false);layout();draw();}
new ResizeObserver(resize).observe(view);new ResizeObserver(layout).observe($('steps').parentNode);resize();setPlay(!matchMedia('(prefers-reduced-motion: reduce)').matches);
})();