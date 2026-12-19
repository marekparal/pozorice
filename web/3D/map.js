'use strict';
const statusBox = document.querySelector('#status');
const mode = document.querySelector('#mode');
async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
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
  const [grid,photo]=await Promise.all([loadImage('grid.png'),loadImage('ortofoto.webp')]);
  const canvas=document.createElement('canvas');
  canvas.width=grid.width; canvas.height=grid.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(grid,0,0);
  const data=ctx.getImageData(0,0,grid.width,grid.height).data;
  const texture=new THREE.Texture(photo);
  texture.needsUpdate=true;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const material=new THREE.MeshBasicMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide});
  function offset(x,z){
    return 4*(Math.min(1699,Math.max(0,z))*2200+Math.min(2199,Math.max(0,x)));
  }
  function ground(i){return ((data[i]&127)*256+data[i+1])/10;}
  function height(x,z){
    const i=offset(x,z);
    const above=mode.value==='all'||(mode.value==='houses'&&data[i]>=128);
    return ground(i)+(above?data[i+2]/4:0);
  }
  // Vertex locations coincide with raster cell centres; z increases southward.
  function buildTile(x,z,step){
    const nx=Math.min(100,2199-x),nz=Math.min(100,1699-z);
    const cols=Math.ceil(nx/step)+1,rows=Math.ceil(nz/step)+1;
    const g=new THREE.PlaneGeometry(1,1,cols-1,rows-1);
    const pos=g.attributes.position, uv=g.attributes.uv;
    const colors=new Float32Array(pos.count*3);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const a=x+Math.min(nx,c*step),b=z+Math.min(nz,r*step),i=r*cols+c;
      pos.setXYZ(i,2*a-2199,height(a,b),2*b-1699);
      uv.setXY(i,(a+.5)/2200,1-(b+.5)/1700);
      const shade=Math.max(.62,Math.min(1.12,.98+.052*(height(a+1,b+1)-height(a-1,b-1))));
      colors.fill(shade,i*3,i*3+3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g,material);
  }
  const tiles=new Map(),frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),box=new THREE.Box3();
  let last='',pending=false;
  function draw(){
    pending=false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const d=camera.position.distanceTo(controls.target),step=d>1750?4:d>740?2:1;
    const key=step+mode.value;
    if(key!==last){for(const mesh of tiles.values()){scene.remove(mesh);mesh.geometry.dispose();} tiles.clear();last=key;}
    for(let z=0;z<1699;z+=100)for(let x=0;x<2199;x+=100){
      const id=z*2200+x;
      box.min.set(x*2-2199,45,z*2-1699);
      box.max.set(x*2-1999,275,z*2-1499);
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
  document.querySelector('#home').onclick=()=>{home();schedule();};
  const ray=new THREE.Raycaster();
  let down;
  renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
    const hit=ray.intersectObjects([...tiles.values()].filter(t=>t.visible),false)[0];
    if(!hit)return;
    const i=offset(Math.round((hit.point.x+2199)/2),Math.round((hit.point.z+1699)/2));
    document.querySelector('#probe').textContent='Zem '+Math.round(200+ground(i))+' m n. m. · povrch '+Math.round(data[i+2]/4)+' m nad zemí';
  });
  resize();draw();statusBox.textContent='';
}
start().catch(e=>{console.error(e);statusBox.textContent='Model se nepodařilo načíst. Obnov stránku a ověř podporu WebGL v prohlížeči.';});
