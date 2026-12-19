'use strict';
window.createAtlasScene = async function(host, onCamera, onPick, onLoss) {
  const dataRequest=fetch('maketa-obec/obec.json?v=id1').then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
  function loadPhoto(year) {
    const img=new Image();img.src='maketa-obec/'+year+'.webp';return img.decode().then(()=>img);
  }
  const [data,summer,aerial]=await Promise.all([dataRequest,loadPhoto(2024),loadPhoto(1953)]);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,1,18000);
  const {land,modernBuildings,archivedBuildings,vegetation}=createDioramaGeometry(true);
  const ground=land(data,scene), forest=vegetation(data,ground.ground);
  const current=modernBuildings(data,scene,true);
  const records=new Map(houses.catalog.map(b=>[b.id,b]));
  // One indexed draw for the currently visible buildings; pick indices still identify each house.
  const positions=[],normals=[],colors=[],parts=[];
  let front=null,churchId=null;
  for(const {mesh,id} of current) {
    scene.remove(mesh);
    if(!records.has(id)){mesh.geometry.dispose();continue;}
    const start=positions.length/3, attrs=mesh.geometry.attributes;
    for(const v of attrs.position.array)positions.push(v);
    for(const v of attrs.normal.array)normals.push(v);
    for(const v of attrs.color.array)colors.push(v);
    parts.push({record:records.get(id),start,end:positions.length/3});
    if(mesh.children.length){front=mesh.children[0];churchId=id;scene.add(front);}
    mesh.geometry.dispose();
  }
  const g=new THREE.BufferGeometry(), baseColors=new Float32Array(colors);
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(baseColors,3));
  const indices=new Uint32Array(positions.length/3),pickIds=new Uint32Array(indices.length/3);
  g.setIndex(new THREE.BufferAttribute(indices,1));g.setDrawRange(0,0);g.computeBoundingSphere();
  const modern=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  modern.castShadow=modern.receiveShadow=true;scene.add(modern,forest);
  const compareColors={unmatched:new THREE.Color(0x168483),near:new THREE.Color(0xc3a071),overlap:new THREE.Color(0x93a398)};
  const uncertainColor=new THREE.Color(0xb3b5aa),highlight=new THREE.Color(0xdc8146),selectedColor=new THREE.Color(0xffbb47);
  let historic=null,lastArchive=null,lastRows=null,models=null,lastFilter='';
  const local=([e,n])=>[e+585181.312524671,-1158921.9314414328-n];
  function updateHouses(s) {
    const key=[s.year,s.startYear,s.showUncertain,s.showUnknown,s.isolatePeriod,s.compareSites,s.onlyDiff,s.selected,!!s.archive].join('/');
    if(key===lastFilter)return;
    lastFilter=key;
    let count=0;const ids=new Set();
    if(front)front.visible=false;
    for(const {record:b,start,end} of parts) {
      const rel=s.archive?.modern[b.id];
      const visible=s.compareSites ? rel && (!s.onlyDiff || rel==='unmatched')
        : s.year!==1826 && BuildingsCore.visible(b,s.year,s.showUncertain,s.showUnknown,s.isolatePeriod);
      if(!visible)continue;
      if(front && b.id===churchId)front.visible=true;
      ids.add(b.id);
      const tint=b.id===s.selected ? selectedColor : s.compareSites ? compareColors[rel] :
        b.suspicious || b.year===null ? uncertainColor : b.year>=s.startYear ? highlight : null;
      const amount=b.id===s.selected || s.compareSites || b.suspicious || b.year===null ? .84 : .26;
      const array=g.attributes.color.array;
      for(let i=start;i<end;i++) {
        indices[count]=i;pickIds[Math.floor(count/3)]=b.id;count++;
        for(let c=0;c<3;c++) {
          const raw=baseColors[i*3+c];
          array[i*3+c]=tint ? raw*(1-amount)+(c===0?tint.r:c===1?tint.g:tint.b)*amount : raw;
        }
      }
    }
    g.setDrawRange(0,count);g.index.needsUpdate=true;g.attributes.color.needsUpdate=true;
    host.dataset.houses=ids.size;
  }
  function updateArchive(s,raised) {
    if(s.archive && lastArchive!==s.archive){
      lastArchive=s.archive;
      historic=archivedBuildings({archive:s.archive.historical.map(b=>b.rings.map(r=>r.map(local)))},ground.ground);
      historic.children.forEach((mesh,i)=>{mesh.userData.historical=s.archive.historical[i];});
      scene.add(historic);
    }
    if(!historic)return;
    historic.visible=raised&&(s.year===1826||s.compareSites);
    for(const mesh of historic.children)mesh.visible=!s.compareSites || mesh.userData.historical.relation==='unmatched';
    host.dataset.historic=historic.visible?historic.children.filter(m=>m.visible).length:0;
  }
  function updateScenario(rows) {
    if(rows===lastRows)return;
    if(models){scene.remove(models);models.geometry.dispose();models.material.dispose();models=null;}
    lastRows=rows;host.dataset.simulated=0;
    if(!rows)return;
    const p=[],c=[],roof=new THREE.Color(0x9458a1),walls=new THREE.Color(0xdabbd9);
    function face(a,b,d,color){for(const v of [a,b,d]){p.push(...v);c.push(color.r,color.g,color.b);}}
    let count=0;
    for(const row of rows)for(const ring of row.houses) {
      const bottom=ring.slice(0,4).map(local).map(([x,z])=>[x,ground.ground(x,z)-.4,z]);
      const h=Math.max(...bottom.map(v=>v[1]))+5,top=bottom.map(([x,y,z])=>[x,h,z]);
      for(let i=0;i<4;i++){const j=(i+1)%4;face(bottom[i],bottom[j],top[j],walls);face(bottom[i],top[j],top[i],walls);}
      const length=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
      if(length(top[0],top[1])>length(top[1],top[2]))top.push(top.shift());
      const [a,b,d,e]=top, ridge=(u,v)=>[(u[0]+v[0])/2,h+2.8,(u[2]+v[2])/2],r=ridge(a,b),t=ridge(d,e);
      face(a,b,r,walls);face(d,e,t,walls);face(b,d,t,roof);face(b,t,r,roof);face(e,a,r,roof);face(e,r,t,roof);count++;
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.computeVertexNormals();
    models=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    models.castShadow=models.receiveShadow=true;scene.add(models);host.dataset.simulated=count;
  }
  const surface=document.createElement('canvas'),density=.65;
  surface.width=Math.round(data.width*density);surface.height=Math.round(data.depth*density);
  const pen=surface.getContext('2d'),texture=new THREE.CanvasTexture(surface);
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());ground.material.map=texture;
  function paint(s) {
    pen.fillStyle='#e4e6d4';pen.fillRect(0,0,surface.width,surface.height);
    if(!s.compareSites && (s.year===1953 || s.year>=2024))pen.drawImage(s.year===1953?aerial:summer,0,0,surface.width,surface.height);
    pen.save();
    houses.paintSurface(pen,{w:surface.width,h:surface.height,x:-1661*density,y:-201*density,iw:4400*density,ih:3400*density});
    pen.restore();texture.needsUpdate=true;
  }
  const light=new THREE.DirectionalLight(0xfff6e5,.56);light.castShadow=true;
  light.shadow.mapSize.setScalar(matchMedia('(max-width:650px)').matches?1024:2048);
  Object.assign(light.shadow.camera,{near:20,far:10000});light.shadow.bias=-.0003;
  scene.add(light,light.target,new THREE.HemisphereLight(0xf3f6ef,0xc4b79f,.68));
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Maketa obce. Táhnutím otočte, dvěma prsty posuňte nebo přibližte. Klepnutím na dům otevřete detail.');
  host.append(canvas);
  const orbit=new THREE.OrbitControls(camera,canvas);
  orbit.minZoom=1;orbit.maxZoom=48;orbit.minPolarAngle=.08;orbit.maxPolarAngle=Math.PI*.45;
  camera.position.set(900,3100,3900);orbit.update();
  let muted=false,pending=false;
  const frustum=new THREE.Frustum(),vp=new THREE.Matrix4();
  function frame(){
    if(pending || host.hidden)return;
    pending=true;requestAnimationFrame(()=>{
      pending=false;if(host.hidden)return;
      const r=Math.max(camera.right,camera.top)*1.5/camera.zoom;
      light.target.position.copy(orbit.target);light.position.copy(orbit.target).add(new THREE.Vector3(-2200,4300,-1300));
      Object.assign(light.shadow.camera,{left:-r,right:r,top:r,bottom:-r});light.shadow.camera.updateProjectionMatrix();
      camera.updateMatrixWorld();frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(forest.visible)for(const tile of forest.children){
        tile.visible=frustum.intersectsBox(tile.userData.bounds);
        const [crowns,trunks]=tile.children;crowns.count=trunks.count*(camera.zoom<3?1:3);
      }
      renderer.render(scene,camera);
    });
  }
  orbit.addEventListener('change',()=>{if(!muted && !host.hidden)onCamera(orbit.target.x,orbit.target.z,camera.zoom);frame();});
  function pose(d) {
    const scale=d.iw/4400,base=Math.min(d.w/4400,d.h/3400);
    if(!base)return;
    muted=true;
    const x=(d.w/2-d.x)/scale-1661,z=(d.h/2-d.y)/scale-201;
    const offset=camera.position.clone().sub(orbit.target);
    orbit.target.set(x,ground.ground(x,z),z);camera.position.copy(orbit.target).add(offset);
    Object.assign(camera,{left:-d.w/(2*base),right:d.w/(2*base),top:d.h/(2*base),bottom:-d.h/(2*base),zoom:scale/base});
    camera.updateProjectionMatrix();
    if(canvas.width!==Math.floor(d.w*renderer.getPixelRatio()) || canvas.height!==Math.floor(d.h*renderer.getPixelRatio()))renderer.setSize(d.w,d.h,false);
    orbit.update();muted=false;
  }
  let down=null;const ray=new THREE.Raycaster();
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  canvas.addEventListener('pointerup',e=>{
    if(!down || Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;down=null;
    const b=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
    const targets=historic?.visible?historic.children.filter(m=>m.visible):[];
    const hit=ray.intersectObjects([modern,...targets],false)[0];
    if(hit)onPick(hit.object===modern?pickIds[hit.faceIndex]:hit.object.userData.historical.id,hit.object!==modern);
    else if(houses.state.year===1826 || houses.state.compareSites){
      const surfaceHit=ray.intersectObject(ground.terrain)[0];
      if(surfaceHit)houses.pickSurface(surfaceHit.point.x,surfaceHit.point.z);
    }
  });
  canvas.ondblclick=e=>{
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
    const hit=ray.intersectObject(ground.terrain)[0];
    if(!hit)return;
    const offset=camera.position.clone().sub(orbit.target);
    orbit.target.copy(hit.point);camera.position.copy(orbit.target).add(offset);
    camera.zoom=Math.min(orbit.maxZoom,camera.zoom*2.5);
    camera.updateProjectionMatrix();orbit.update();onCamera(orbit.target.x,orbit.target.z,camera.zoom);
    document.getElementById('houseCard').hidden=true;frame();
  };
  canvas.onkeydown=e=>{
    if(!['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const s=new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')s.theta+=e.key==='ArrowLeft'?-.13:.13;
    else if(e.key.startsWith('Arrow'))s.phi=THREE.MathUtils.clamp(s.phi+(e.key==='ArrowUp'?-.12:.12),orbit.minPolarAngle,orbit.maxPolarAngle);
    else camera.zoom=THREE.MathUtils.clamp(camera.zoom*(e.key==='-'?1/1.3:1.3),1,48);
    camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(s));camera.updateProjectionMatrix();
    orbit.update();onCamera(orbit.target.x,orbit.target.z,camera.zoom);frame();
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLoss();});
  return {update(d,s,trees,raised){
    pose(d);updateHouses(s);updateArchive(s,raised);updateScenario(s.models);
    forest.visible=trees&&!s.compareSites&&s.year>=2024;paint(s);host.dataset.year=s.year;frame();
  }};
};