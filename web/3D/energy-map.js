'use strict';
const statusBox = document.querySelector('#status');
const mode = document.querySelector('#mode');
async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
// Stylised front elevation drawn from the parish photographs. Roof and tower
// dimensions use DMP heights; these details are illustrative.
function addFront(mesh,m){
  const point=(u,v,h)=>[-237.687475329-11.5+.817*u+.577*v-m.x,h-200-m.base,254.068558567-8.5-.577*u+.817*v-m.z];
  function panel(left,right,depth,bottom,top,tower){
    const sheet=document.createElement('canvas');sheet.width=256;sheet.height=768;
    const c=sheet.getContext('2d'),w=256,h=768;
    c.fillStyle='#c58e78';c.fillRect(0,0,w,h);
    c.fillStyle='#eee0ca';c.fillRect(0,0,19,h);c.fillRect(w-19,0,19,h);
    for(const y of (tower?[0,218,313,329]:[0,45]))c.fillRect(0,y,w,10);
    function arch(x,y,ww,hh){
      c.beginPath();c.moveTo(x-ww/2,y+hh);c.lineTo(x-ww/2,y+ww/2);c.arc(x,y+ww/2,ww/2,Math.PI,0);c.lineTo(x+ww/2,y+hh);c.closePath();
      c.fillStyle='#353331';c.fill();c.strokeStyle='#f3e6d3';c.lineWidth=7;c.stroke();
    }
    if(tower){
      arch(128,56,65,130);arch(128,399,56,90);
      c.fillStyle='#f3e6d3';c.beginPath();c.arc(128,267,32,0,Math.PI*2);c.fill();
      c.strokeStyle='#353331';c.lineWidth=4;c.beginPath();c.moveTo(117,256);c.lineTo(128,267);c.lineTo(130,246);c.stroke();
      c.beginPath();c.arc(128,563,24,0,Math.PI*2);c.fillStyle='#393636';c.fill();c.strokeStyle='#f3e6d3';c.stroke();
    }else{arch(128,136,91,106);arch(128,523,84,243);}
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([point(left,depth,bottom),point(right,depth,bottom),point(right,depth,top),point(left,depth,top)].flat(),3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();
    mesh.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(sheet),side:THREE.DoubleSide})));
  }
  for(const u of [-10,10])panel(u-3.95,u+3.95,-4.03,321,352,true);
  panel(-6,6,-4.01,321,341,false);
}
async function start() {
  if(new URLSearchParams(location.search).get('region')==='1'){await createRegionMap();return;}
  const historical=FlowAtlas.readState();
  const forestMode=new URLSearchParams(location.search).get("forest")==="1";let forest;
  let housing;
  let locationLayer,experience,timeline,live,services,geocaching,vegetation,waste,landmarks,civic,roads,night;
  if(historical){document.querySelector(".appearance").hidden=true;document.querySelector("#timelinePanel").hidden=true;}
  if(matchMedia("(max-width:660px)").matches)document.querySelector("#toolsDisclosure").open=false;
  const compact=matchMedia('(max-width:760px), (pointer:coarse)').matches;
  const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  document.querySelector('#map').append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.25:1.6));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9e3df);
  const camera = new THREE.PerspectiveCamera(48,1,1,14000);
  const controls = new THREE.OrbitControls(camera,renderer.domElement);
  controls.maxPolarAngle=Math.PI*.475;
  controls.minDistance=35;
  controls.maxDistance=5700;
  controls.screenSpacePanning=false;
  function home(){
    controls.target.set(-75,115,100);
    camera.position.set(120,890,1170);
    controls.update();
  }
  home();
  const [grid,photo,detail,roofImage,models]=await Promise.all([loadImage('grid-town.png?v=20261106'),loadImage(historical?FlowAtlas.photoURL(historical.map):'ortofoto-town.webp?v=20261106'),null,null,forestMode?[]:fetch('town.json?v=20261106').then(r=>{if(!r.ok)throw Error(r.status);return r.json();})]);
  const canvas=document.createElement('canvas');
  canvas.width=grid.width; canvas.height=grid.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(grid,0,0);
  const data=ctx.getImageData(0,0,grid.width,grid.height).data;
  const texture=new THREE.Texture(photo);
  texture.needsUpdate=true;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const material=new THREE.MeshLambertMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide});
  const detailMap=new THREE.Texture(detail||photo);
  detailMap.needsUpdate=true;detailMap.anisotropy=texture.anisotropy;
  const detailMaterial=material.clone();detailMaterial.map=detailMap;
  const objects=[],groups=new Map();
  const walls=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,side:THREE.DoubleSide});
  const roofMap=new THREE.Texture(roofImage||photo);
  roofMap.needsUpdate=true;
  roofMap.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const photoRoof=new THREE.MeshStandardMaterial({map:roofMap,roughness:.86,metalness:0,side:THREE.DoubleSide});
  let photoJob;
  function ensurePhotos(){return photoJob||(photoJob=Promise.all([loadImage('centrum.webp?v=20261106'),loadImage('strechy.webp?v=20261106')]).then(([detail,roof])=>{detailMap.image=detail;detailMap.needsUpdate=true;roofMap.image=roof;roofMap.needsUpdate=true;schedule();}).catch(e=>{photoJob=null;throw e;}));}
  const viewport={width:1,height:1,left:0,top:0};
  // S-JTSK crop is 320 m square, centred at (-584880,-1160675).
  const cropX=-397.687475329,cropZ=94.068558567;
  for(const m of models){
    const church=m.id===47751401;
    if(historical&&m.x>2199)continue;
    const pilot=!historical && Math.hypot(m.x-(cropX+160),m.z-(cropZ+160))<=130;
    const key=church?'church':[Math.floor(m.x/160),Math.floor(m.z/160)].join(',');
    if(!groups.has(key))groups.set(key,{points:[],colors:[],uvs:[],runs:[],parts:[],church});
    const group=groups.get(key),{points,colors}=group, start=points.length/3;
    const palette=[[215,205,185],[202,192,172],[221,211,193],[203,198,183],[214,200,180]];
    const swatches=[m.id===47751401?[202,151,125]:palette[Math.abs(Number(m.id))%palette.length],m.color,[73,74,72]];
    m.faces.forEach((faces,j)=>{
      if(!faces.length)return;
      const roof=pilot&&j>0;
      const materialIndex=roof?1:0;
      const last=group.runs[group.runs.length-1];
      if(last&&last.materialIndex===materialIndex)last.count+=faces.length;
      else group.runs.push({start:points.length/3,count:faces.length,materialIndex});
      const color=swatches[j].map(c=>c/255);
      for(const id of faces){
        const [x,y,z]=m.vertices[id];
        points.push(x+(church?0:m.x),y+(church?0:m.base),z+(church?0:m.z));colors.push(...color);
        // The local ortho has residual relief displacement. Keep this lookup
        // tied to physical building height at every terrain exaggeration.
        if(roof)group.uvs.push((m.x+x+.06*y-cropX)/320,1-(m.z+z-.07*y-cropZ)/320);
        else group.uvs.push(0,0);
      }
    });
    group.parts.push({start,end:points.length/3,model:m});
    m.bounds={minX:m.x+Math.min(...m.vertices.map(v=>v[0]))-4,maxX:m.x+Math.max(...m.vertices.map(v=>v[0]))+4,minZ:m.z+Math.min(...m.vertices.map(v=>v[2]))-4,maxZ:m.z+Math.max(...m.vertices.map(v=>v[2]))+4};
    delete m.vertices;delete m.faces;
  }
  for(const {points,colors,uvs,runs,parts,church} of groups.values()){
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geom.computeVertexNormals();
    const textured=runs.some(r=>r.materialIndex===1);
    if(textured){
      geom.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      for(const run of runs)geom.addGroup(run.start,run.count,run.materialIndex);
    }
    const mesh=new THREE.Mesh(geom,textured?[walls,photoRoof]:walls);
    mesh.userData={parts,church,heights:church?null:Float32Array.from({length:points.length/3},(_,i)=>points[3*i+1])};
    if(church){const m=parts[0].model;mesh.position.set(m.x,m.base,m.z);addFront(mesh,m);}
    mesh.castShadow=true;mesh.receiveShadow=true;
    scene.add(mesh);objects.push(mesh);
  }
  groups.clear();
  const ambient=new THREE.AmbientLight(0xffffff,.73);scene.add(ambient);
  const sun=new THREE.DirectionalLight(0xfff5e4,.52);sun.position.set(-2,4,-3);scene.add(sun);
  let exaggeration=1;
  const raised=h=>120+(h-120)*exaggeration;
  const church=models.find(m=>m.id===47751401);
  function focusChurch(){
    if(experience){experience.fly(new THREE.Vector3(church.x,raised(church.base)+12,church.z),new THREE.Vector3(-139,77,-65));return;}
    controls.target.set(church.x,raised(church.base)+12,church.z);
    camera.position.copy(controls.target).add(new THREE.Vector3(-139,77,-65));controls.update();
  }
  function offset(x,z){
    return 4*(Math.min(1699,Math.max(0,z))*grid.width+Math.min(grid.width-1,Math.max(0,x)));
  }
  function ground(i){return ((data[i]&127)*256+data[i+1])/10;}
  function height(x,z){
    const i=offset(x,z);
    const above=mode.value==='all'&&!timeline?.active();
    return raised(ground(i))+(above?data[i+2]/4:0);
  }
  // Vertex locations coincide with raster cell centres; z increases southward.
  function buildTile(x,z,step){
    const surface=mode.value==='all'&&!timeline?.active(),active=!!timeline?.active(),model=!!experience?.isModel();
    const tileHeight=(x,z)=>{const i=offset(x,z);return raised(ground(i))+(surface?data[i+2]/4:0);};
    const nx=Math.min(100,(historical?2200:grid.width)-1-x),nz=Math.min(100,1699-z);
    const cols=Math.ceil(nx/step)+1,rows=Math.ceil(nz/step)+1;
    const g=new THREE.PlaneGeometry(1,1,cols-1,rows-1);
    const pos=g.attributes.position, uv=g.attributes.uv;
    const colors=new Float32Array(pos.count*3);
    const detailed=!historical && !active && !model && x>=800&&x<1200&&z>=800&&z<1200;
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const a=x+Math.min(nx,c*step),b=z+Math.min(nz,r*step),i=r*cols+c;
      pos.setXYZ(i,2*a-2199,tileHeight(a,b),2*b-1699);
      if(detailed)uv.setXY(i,(a-800)/400,1-(b-800)/400);
      else uv.setXY(i,(a+.5)/(historical?2200:grid.width),1-(b+.5)/1700);
      const shade=Math.max(.62,Math.min(1.12,.98+.052*(tileHeight(a+1,b+1)-tileHeight(a-1,b-1))));
      colors.fill(shade,i*3,i*3+3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    TownTerrainPolicy.skirt(THREE,g,cols,rows);
    g.computeBoundingSphere();
    return new THREE.Mesh(g,timeline?.active()?timeline.archiveGround:experience?.isModel()?experience.terrainMaterial:detailed?detailMaterial:material);
  }
  const tiles=new Map(),frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),box=new THREE.Box3();
  let last='',pending=false,frameNumber=0,lodRevision=0,stableRevision=0;
  function tileStep(x,z){return TownTerrainPolicy.step(Math.hypot(camera.position.x-(x*2-2099),camera.position.z-(z*2-1599),camera.position.y-raised(ground(offset(x+50,z+50)))),compact);}
  // Marker anchors are EPSG:5514 coordinates, in the same frame as the flow atlas.
  const places=[
    {id:'vildenberk',name:'Hrad Vildenberk',east:-582956.80,north:-1159089.50},
    {id:'poustka',name:'Poustka',east:-584027.00,north:-1161110.99}
  ];
  const mapElement=renderer.domElement.parentElement,placePoint=new THREE.Vector3();
  function placePosition(place) {
    const x=place.east+584642.312524671,z=-1160420.9314414328-place.north;
    return placePoint.set(x,height(Math.round((x+2199)/2),Math.round((z+1699)/2))+2,z);
  }
  for(const place of places){
    const link=document.createElement('a');
    link.className='map-place';link.hidden=true;link.href='../'+place.id+'/';
    link.textContent=place.name+' ↗';link.setAttribute('aria-label','Otevřít '+place.name);
    mapElement.append(link);place.link=link;
    document.querySelector('[data-locate="'+place.id+'"]').onclick=()=>{
      if(experience){experience.fly(placePosition(place).clone(),new THREE.Vector3(80,280,330));return;}
      controls.target.copy(placePosition(place));
      camera.position.copy(controls.target).add(new THREE.Vector3(80,280,330));
      controls.update();schedule();
    };
  }
  document.querySelector('#placesVisible').addEventListener('change',schedule);
  function markPlaces(){
    const width=viewport.width,heightPx=viewport.height;
    for(const place of places){
      const p=placePosition(place).project(camera),link=place.link;
      link.hidden=!document.querySelector('#placesVisible').checked||Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;
      if(link.hidden)continue;
      link.style.left=(p.x+1)*width/2+'px';link.style.top=(1-p.y)*heightPx/2+'px';
    }
  }

  function draw(){
    pending=false;frameNumber++;let budget=compact?4:8,needsRefine=false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const d=camera.position.distanceTo(controls.target),step=d>1750?4:d>740?2:1;
    const key=mode.value+exaggeration+(experience?.isModel()?"model":"photo")+(timeline?.active()?"timeline":"");
    for(const mesh of objects){mesh.visible=!forestMode&&mode.value==='houses';}
    if(key!==last){for(const mesh of tiles.values()){scene.remove(mesh);mesh.geometry.dispose();} tiles.clear();last=key;}
    if(!forestMode)for(let z=0;z<1699;z+=100)for(let x=0;x<(historical?2200:grid.width)-1;x+=100){
      const id=z*grid.width+x;
      box.min.set(x*2-2199,raised(45),z*2-1699);
      box.max.set(x*2-1999,raised(275)+65,z*2-1499);
      const visible=frustum.intersectsBox(box);
      let mesh=tiles.get(id);
      if(visible){const desired=tileStep(x,z);if(!mesh||mesh.userData.step!==desired){if(budget>0||!mesh){const next=budget>0?desired:8;if(mesh){scene.remove(mesh);mesh.geometry.dispose();}mesh=buildTile(x,z,next);mesh.userData.step=next;mesh.receiveShadow=true;tiles.set(id,mesh);scene.add(mesh);budget--;lodRevision++;if(next!==desired)needsRefine=true;}else needsRefine=true;}mesh.userData.seen=frameNumber;}
      if(mesh)mesh.visible=visible;
    }
    const inactive=[...tiles.entries()].filter(([,m])=>!m.visible).sort((a,b)=>a[1].userData.seen-b[1].userData.seen);for(const [id,m] of inactive.slice(0,Math.max(0,inactive.length-(compact?12:24)))){scene.remove(m);m.geometry.dispose();tiles.delete(id);}
    if(needsRefine)schedule();else stableRevision=lodRevision;
    housing?.mark();
    roads?.mark(step,exaggeration,mode.value,stableRevision);flowScene?.mark(viewport);experience?.mark(forestMode||timeline?.active());forest?.mark();timeline?.mark();markPlaces();locationLayer?.mark(viewport);services?.mark(viewport);geocaching?.mark(viewport);vegetation?.mark(viewport);waste?.mark(viewport);civic?.mark(viewport);const darkness=live?.frame()||0;night?.frame(darkness,exaggeration,!!timeline?.active()||mode.value!=='houses',step,stableRevision);miniature.render(key+stableRevision+document.querySelector("#trees").checked+document.querySelector("#timelineYear").value+tiles.size);
  }
  const miniature=createTownMiniature({renderer,scene,camera,controls,sun,schedule,compact});
  function schedule(){if(!pending){pending=true;requestAnimationFrame(draw);}}
  function resize(){const bounds=document.querySelector('#map').getBoundingClientRect();Object.assign(viewport,{width:bounds.width,height:bounds.height,left:bounds.left,top:bounds.top});renderer.setSize(bounds.width,bounds.height);camera.aspect=bounds.width/bounds.height;camera.updateProjectionMatrix();schedule();}
  controls.addEventListener('change',schedule);
  addEventListener('resize',resize);
  mode.onchange=schedule;
  // Match the active terrain tile triangles, including coarser zoom levels.
  function roadHeight(x,z,step){
    const u=(x+2199)/2,v=(z+1699)/2,tx=Math.floor(u/100)*100,tz=Math.floor(v/100)*100;
    step=tiles.get(tz*grid.width+tx)?.userData.step||tileStep(tx,tz);
    const a=tx+Math.floor((u-tx)/step)*step,b=tz+Math.floor((v-tz)/step)*step;
    const nextX=Math.min(a+step,grid.width-1),nextZ=Math.min(b+step,1699),fx=(u-a)/(nextX-a),fy=(v-b)/(nextZ-b);
    const h00=raised(ground(offset(a,b))),h10=raised(ground(offset(nextX,b))),h01=raised(ground(offset(a,nextZ))),h11=raised(ground(offset(nextX,nextZ)));
    return fx+fy<=1?h00+(h10-h00)*fx+(h01-h00)*fy:h11+(h01-h11)*(1-fx)+(h10-h11)*(1-fy);
  }
  if(!historical&&!forestMode)roads=createTownRoads({scene,schedule,height:roadHeight,hidden:()=>!!timeline?.active(),compact});
  const terrainHeight=(x,z)=>raised(ground(offset(Math.round((x+2199)/2),Math.round((z+1699)/2))));
  if(forestMode)document.querySelector('#appearance').value='photo';
  if(!historical)experience=createTownExperience({scene,camera,controls,renderer,schedule,texture,material,detailMaterial,photoRoof,walls,objects,models,data,grid,terrainHeight,sun,compact,ensurePhotos});
  const flowState=historical||initialConsumption;
  const flowScene=flowState?mountFlowScene({scene,material,terrainHeight,controls,camera,schedule,renderer,historical:flowState}):null;
  const electricity=createElectricity(scene,terrainHeight,[material,detailMaterial,...(experience?[experience.terrainMaterial]:[])],schedule,(x,z)=>{
    if(experience){experience.fly(new THREE.Vector3(x,terrainHeight(x,z)+3,z),new THREE.Vector3(55,130,145));return;}
    controls.target.set(x,terrainHeight(x,z)+3,z);
    camera.position.copy(controls.target).add(new THREE.Vector3(55,130,145));controls.update();schedule();
  });
  document.querySelector('#home').onclick=()=>{if(experience){experience.fly(new THREE.Vector3(-75,raised(115),100),new THREE.Vector3(195,775,1070));return;}home();camera.position.y+=raised(115)-115;controls.target.y=raised(115);controls.update();schedule();};
  document.querySelector('#church').onclick=()=>{mode.value='houses';focusChurch();schedule();};
  document.querySelector('#scale').onchange=e=>{
    experience?.stop();
    const i=offset(Math.round((controls.target.x+2199)/2),Math.round((controls.target.z+1699)/2));
    const before=raised(ground(i));
    exaggeration=Number(e.target.value);
    for(const mesh of objects){
      const {parts,church,heights}=mesh.userData;
      if(church){mesh.position.y=raised(parts[0].model.base);continue;}
      const pos=mesh.geometry.attributes.position;
      for(const {start,end,model} of parts){
        const shift=raised(model.base)-model.base;
        for(let j=start;j<end;j++)pos.setY(j,heights[j]+shift);
      }
      pos.needsUpdate=true;mesh.geometry.computeBoundingSphere();
      mesh.geometry.computeBoundingBox();
    }
    housing?.reposition();
    electricity.reposition();flowScene?.place();experience?.reposition();timeline?.reposition();
    const delta=raised(ground(i))-before;
    controls.target.y+=delta;camera.position.y+=delta;controls.update();schedule();
  };
  if(!historical&&!forestMode)createTownTimeline({scene,objects,terrainHeight,schedule,onChange:()=>{experience?.refresh();}}).then(value=>{timeline=value;schedule();});
  if(!historical&&!forestMode)locationLayer=createTownLocation({camera,renderer,terrainHeight,schedule,fly:experience.fly,bounds:{minX:-2199,maxX:2*(grid.width-1)-2199,minZ:-1699,maxZ:1699}});
  if(!historical&&!forestMode)night=createTownNight({scene,schedule,terrainHeight:roadHeight,compact});
  if(!historical&&!forestMode)live=createTownLive({scene,camera,controls,sun,ambient,terrainHeight,schedule,materials:[material,detailMaterial,photoRoof]});
  if(!historical&&!forestMode)services=createTownServices({camera,renderer,models,terrainHeight,schedule,fly:experience.fly,historical:()=>!!timeline?.active()});
  if(!historical&&!forestMode)geocaching=createTownGeocaching({camera,renderer,models,terrainHeight,schedule,fly:experience.fly,historical:()=>!!timeline?.active()});
  if(!historical&&!forestMode)vegetation=createTownVegetation({camera,renderer,terrainHeight,schedule,fly:experience.fly,historical:()=>!!timeline?.active()});
  if(!historical&&!forestMode)waste=createTownWaste({scene,camera,renderer,terrainHeight,schedule,fly:experience.fly,historical:()=>!!timeline?.active()});
  const ray=new THREE.Raycaster();
  let houseCatalog,archives;
  async function json(url){const r=await fetch(url);if(!r.ok)throw Error(r.status);return r.json();}
  function showHistory(m){
    const probe=experience?experience.showHouse(m):document.querySelector('#probe'),box=document.createElement('div');
    civic?.append(m,probe);
    const known=landmarks?.append(m,probe);
    box.className='house-history';box.textContent='Načítám časovou osu…';
    if(known){const history=document.createElement('details'),label=document.createElement('summary');label.textContent='Údaje registru a časová osa';history.append(label,box);probe.append(history);}else probe.append(box);
    houseCatalog??=json('../vyvoj/buildings.json?v=20261101-1').then(d=>({
      records:new Map(d.buildings.map(b=>[b.id,b])),
      firstYear:Math.min(...d.buildings.filter(b=>b.year>=1900&&!b.suspicious).map(b=>b.year))
    })).catch(e=>{houseCatalog=null;throw e;});
    archives??=json('../vyvoj/footprints-1826.json?v=1').then(d=>d.modern).catch(()=>{archives=null;return {};});
    Promise.all([houseCatalog,archives]).then(([catalog,old])=>{
      const b=catalog.records.get(m.id);
      if(!b){box.textContent='Tento objekt je mimo výřez časového atlasu.';return;}
      const dated=b.year&&!b.suspicious;
      const text=dated?'Evidované dokončení '+b.year+(b.uncertain?' · den a měsíc neověřeny (1. 1. nebo 31. 12.); samo o sobě to nezpochybňuje evidovaný rok.':'. Datum registru není nezávisle ověřeno stavebním spisem.'):'První rok na časové ose nelze určit. Atlas ukazuje dnešní obrys bez časového zařazení.';
      box.textContent=(b.number?'':'Bez evidovaného čísla. ')+text+(old[m.id]==='overlap'?' Už v roce 1826 je na stejném místě zakreslena stavba; nejde o důkaz stáří dnešního domu.':'');
      const link=document.createElement('a');link.href='../vyvoj/#dum-'+b.id;link.textContent='Otevřít tento dům v časovém atlasu →';
      box.append(document.createElement('br'),link);
    }).catch(()=>{box.textContent='Časový atlas se nepodařilo načíst. Kliknutím na dům lze dotaz zopakovat.';});
  }
  if(!historical&&!forestMode)landmarks=createTownLandmarks({models,show:showHistory,fly:experience.fly,terrainHeight,reveal:id=>timeline?.reveal(id)});
  if(!historical&&!forestMode)civic=TownCivic.create({models,renderer,camera,terrainHeight,schedule,focus:id=>landmarks.focus(id),historical:()=>!!timeline?.isArchive()});
  let down;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(forestMode)return;
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    const rect=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);

    const hit=ray.intersectObjects([...tiles.values(),...objects].filter(t=>t.visible),false)[0];
    if(timeline?.pick(ray,hit?.distance))return;
    if(flowScene?.pick(ray,hit?.distance)||electricity.pick(ray,hit)||!hit)return;
    const i=offset(Math.round((hit.point.x+2199)/2),Math.round((hit.point.z+1699)/2));
    const m=hit.object.userData.parts?.find(p=>p.end>(hit.object.geometry.index?hit.object.geometry.index.getX(hit.faceIndex*3):hit.faceIndex*3))?.model||{};
    const rise=m.name?Math.max(0,hit.point.y-raised(m.base)+m.base-ground(i)):data[i+2]/4;
    document.querySelector('#probe').textContent=(m.name?m.name+' · ':'')+'Zem '+Math.round(200+ground(i))+' m n. m. · '+(m.estimated?'odhad výšky · ':'')+(m.name?'bod na modelu ':'povrch ')+Math.round(rise)+' m nad zemí';
    if(m.name)showHistory(m);
  });
  function focusLinkedHouse(){
    const hash=/^#dum-(\d+)$/.exec(location.hash);
    const m=hash&&models.find(m=>m.id===Number(hash[1]));
    if(!m)return;
    timeline?.reveal(m.id);
    if(experience){experience.fly(new THREE.Vector3(m.x,terrainHeight(m.x,m.z)+4,m.z),new THREE.Vector3(-47,60,-58));document.querySelector('#probe').textContent=m.name;showHistory(m);return;}
    controls.target.set(m.x,terrainHeight(m.x,m.z)+4,m.z);
    camera.position.copy(controls.target).add(new THREE.Vector3(-47,60,-58));
    controls.update();schedule();
    document.querySelector('#probe').textContent=m.name;showHistory(m);
  }
  window.addEventListener('hashchange',focusLinkedHouse);
  if(flowScene)flowScene.focus();else if(location.hash==='#kostel')focusChurch();else focusLinkedHouse();
  if(forestMode)forest=await createForestView({scene,camera,controls,renderer,schedule,compact,groundMaterials:[material,detailMaterial,experience.terrainMaterial]});
  if(!historical)createQuickLayers({forest:forestMode});
  resize();draw();statusBox.textContent='';
  if(!historical && !forestMode && ['plan','built'].includes(new URLSearchParams(location.search).get('vystavba'))) {
    try {
      const {mountHousing}=await import('../vyvoj/simulace-bydleni-3d.js?v=1');
      housing=await mountHousing({scene,terrainHeight,fly:experience.fly,schedule,hidden:()=>!!timeline?.active()||mode.value!=='houses'});
      schedule();
    } catch (error) {
      document.getElementById('probe').textContent='Vrstvu územního plánu se nepodařilo načíst. Obnovte stránku a zkuste to znovu.';
    }
  }
}
start().catch(e=>{console.error(e);statusBox.textContent='Model se nepodařilo načíst. Obnov stránku a ověř podporu WebGL v prohlížeči.';});
