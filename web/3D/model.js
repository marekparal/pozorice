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
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geometry.setIndex([0,1,2,0,2,3]);
    mesh.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sheet),side:THREE.DoubleSide})));
  }
  for(const u of [-10,10])panel(u-3.95,u+3.95,-4.03,321,352,true);
  panel(-6,6,-4.01,321,341,false);
}
async function start() {
  const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  document.querySelector('#map').append(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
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
  const [grid,photo,detail,models]=await Promise.all([loadImage('grid.png'),loadImage('ortofoto.webp'),loadImage('centrum.webp'),fetch('objects.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();})]);
  const canvas=document.createElement('canvas');
  canvas.width=grid.width; canvas.height=grid.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(grid,0,0);
  const data=ctx.getImageData(0,0,grid.width,grid.height).data;
  const texture=new THREE.Texture(photo);
  texture.needsUpdate=true;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const material=new THREE.MeshBasicMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide});
  const detailMap=new THREE.Texture(detail);
  detailMap.needsUpdate=true;detailMap.anisotropy=texture.anisotropy;
  const detailMaterial=material.clone();detailMaterial.map=detailMap;
  const objects=[],maskCanvas=document.createElement('canvas');
  maskCanvas.width=2200;maskCanvas.height=1700;
  const maskCtx=maskCanvas.getContext('2d');
  for(const m of models){
    maskCtx.beginPath();
    for(const ring of m.rings){
      ring.forEach(([x,z],j)=>maskCtx[j?'lineTo':'moveTo']((x+2200)/2,(z+1700)/2));
      maskCtx.closePath();
    }
    maskCtx.fill('evenodd');maskCtx.lineWidth=1;maskCtx.stroke();
    const geom=new THREE.BufferGeometry();
    // Independent triangle normals keep eaves, ridges and facade corners sharp.
    const points=[],colors=[];
    const swatches=[m.id===47751401?[202,151,125]:[204,194,174],m.color,[73,74,72]];
    m.faces.forEach((faces,j)=>{
      for(const id of faces){points.push(...m.vertices[id]);colors.push(...swatches[j].map(c=>c/255));}
    });
    geom.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geom.computeVertexNormals();
    const mesh=new THREE.Mesh(geom,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.position.set(m.x,m.base,m.z);mesh.userData=m;scene.add(mesh);objects.push(mesh);
    if(m.id===47751401)addFront(mesh,m);
  }
  const mask=maskCtx.getImageData(0,0,2200,1700).data;
  scene.add(new THREE.AmbientLight(0xffffff,.73));
  const sun=new THREE.DirectionalLight(0xfff5e4,.52);sun.position.set(-2,4,-3);scene.add(sun);
  let exaggeration=1;
  const raised=h=>120+(h-120)*exaggeration;
  const church=models.find(m=>m.id===47751401);
  function focusChurch(){
    controls.target.set(church.x,raised(church.base)+12,church.z);
    camera.position.copy(controls.target).add(new THREE.Vector3(-139,77,-65));controls.update();
  }
  focusChurch();
  function offset(x,z){
    return 4*(Math.min(1699,Math.max(0,z))*2200+Math.min(2199,Math.max(0,x)));
  }
  function ground(i){return ((data[i]&127)*256+data[i+1])/10;}
  function height(x,z){
    const i=offset(x,z);
    const above=mode.value==='all'||(mode.value==='houses'&&data[i]>=128&&!mask[i+3]);
    return raised(ground(i))+(above?data[i+2]/4:0);
  }
  // Vertex locations coincide with raster cell centres; z increases southward.
  function buildTile(x,z,step){
    const nx=Math.min(100,2199-x),nz=Math.min(100,1699-z);
    const cols=Math.ceil(nx/step)+1,rows=Math.ceil(nz/step)+1;
    const g=new THREE.PlaneGeometry(1,1,cols-1,rows-1);
    const pos=g.attributes.position, uv=g.attributes.uv;
    const colors=new Float32Array(pos.count*3);
    const detailed=x>=800&&x<1200&&z>=800&&z<1200;
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const a=x+Math.min(nx,c*step),b=z+Math.min(nz,r*step),i=r*cols+c;
      pos.setXYZ(i,2*a-2199,height(a,b),2*b-1699);
      if(detailed)uv.setXY(i,(a-800)/400,1-(b-800)/400);
      else uv.setXY(i,(a+.5)/2200,1-(b+.5)/1700);
      const shade=Math.max(.62,Math.min(1.12,.98+.052*(height(a+1,b+1)-height(a-1,b-1))));
      colors.fill(shade,i*3,i*3+3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g,detailed?detailMaterial:material);
  }
  const tiles=new Map(),frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),box=new THREE.Box3();
  let last='',pending=false;
  function draw(){
    pending=false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const d=camera.position.distanceTo(controls.target),step=d>1750?4:d>740?2:1;
    const key=step+mode.value+exaggeration;
    for(const mesh of objects){mesh.visible=mode.value==='houses';mesh.position.y=raised(mesh.userData.base);}
    if(key!==last){for(const mesh of tiles.values()){scene.remove(mesh);mesh.geometry.dispose();} tiles.clear();last=key;}
    for(let z=0;z<1699;z+=100)for(let x=0;x<2199;x+=100){
      const id=z*2200+x;
      box.min.set(x*2-2199,raised(45),z*2-1699);
      box.max.set(x*2-1999,raised(275)+65,z*2-1499);
      const visible=frustum.intersectsBox(box);
      let mesh=tiles.get(id);
      if(visible&&!mesh){mesh=buildTile(x,z,step);tiles.set(id,mesh);scene.add(mesh);}
      if(mesh)mesh.visible=visible;
    }
    renderer.render(scene,camera);
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(draw);}}
  function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();schedule();}
  controls.addEventListener('change',schedule);
  addEventListener('resize',resize);
  mode.onchange=schedule;
  document.querySelector('#home').onclick=()=>{home();camera.position.y+=raised(115)-115;controls.target.y=raised(115);controls.update();schedule();};
  document.querySelector('#church').onclick=()=>{mode.value='houses';focusChurch();schedule();};
  document.querySelector('#scale').onchange=e=>{
    const i=offset(Math.round((controls.target.x+2199)/2),Math.round((controls.target.z+1699)/2));
    const before=raised(ground(i));
    exaggeration=Number(e.target.value);
    const delta=raised(ground(i))-before;
    controls.target.y+=delta;camera.position.y+=delta;controls.update();schedule();
  };
  const ray=new THREE.Raycaster();
  let down;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
    const hit=ray.intersectObjects([...tiles.values(),...objects].filter(t=>t.visible),false)[0];
    if(!hit)return;
    const i=offset(Math.round((hit.point.x+2199)/2),Math.round((hit.point.z+1699)/2));
    const m=hit.object.userData;
    const rise=m.name?Math.max(0,hit.point.y-raised(m.base)+m.base-ground(i)):data[i+2]/4;
    document.querySelector('#probe').textContent=(m.name?m.name+' · ':'')+'Zem '+Math.round(200+ground(i))+' m n. m. · '+(m.name?'bod na modelu ':'povrch ')+Math.round(rise)+' m nad zemí';
  });
  resize();draw();statusBox.textContent='';
}
start().catch(e=>{console.error(e);statusBox.textContent='Model se nepodařilo načíst. Obnov stránku a ověř podporu WebGL v prohlížeči.';});
