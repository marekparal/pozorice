'use strict';
// Presentation layer; measured elevations and the historical atlas remain authoritative.
function createTownExperience({scene,camera,controls,renderer,schedule,texture,material,detailMaterial,photoRoof,walls,objects,models,data,grid,terrainHeight,sun,compact,ensurePhotos}) {
  const style=document.querySelector('#appearance'),treeToggle=document.querySelector('#trees');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let flight=0,selected=null,seasonal=null;
  const selection=TownSelection.create(THREE,objects);
  function stop(){cancelAnimationFrame(flight);flight=0;}
  controls.addEventListener('start',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  function fly(target,offset){
    stop();
    const from=camera.position.clone(),look=controls.target.clone(),to=target.clone().add(offset),start=performance.now();
    function frame(now){
      const t=reduced.matches?1:Math.min(1,(now-start)/1000),ease=t*t*(3-2*t);
      camera.position.lerpVectors(from,to,ease);controls.target.lerpVectors(look,target,ease);controls.update();schedule();
      if(t<1)flight=requestAnimationFrame(frame);else flight=0;
    }
    flight=requestAnimationFrame(frame);
  }
  const sample=document.createElement('canvas');sample.width=grid.width;sample.height=grid.height;
  const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(texture.image,0,0,sample.width,sample.height);
  const pixels=ctx.getImageData(0,0,sample.width,sample.height),rgb=pixels.data;
  const seeds=[];
  // Sparse, deterministic sampling. Reject buildings using their actual extents.
  const bins=new Map();
  for(const m of models){
    const b=m.bounds;
    for(let z=Math.floor(b.minZ/50);z<=Math.floor(b.maxZ/50);z++)for(let x=Math.floor(b.minX/50);x<=Math.floor(b.maxX/50);x++){
      const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(b);
    }
  }
  for(let z=8;z<grid.height-8;z+=12)for(let x=8;x<grid.width-8;x+=12){
    const jitter=(x*31+z*17)%9-4,a=x+jitter,b=z-jitter,i=4*(b*grid.width+a),r=rgb[i],g=rgb[i+1],blue=rgb[i+2];
    const h=data[i+2]/4,px=2*a-2199,pz=2*b-1699;
    if(g>r*1.09&&g>blue*1.04&&g>38&&h>3&&h<32&&!(bins.get(Math.floor(px/50)+','+Math.floor(pz/50))||[]).some(v=>px>=v.minX&&px<=v.maxX&&pz>=v.minZ&&pz<=v.maxZ))seeds.push({x:px,z:pz,h:Math.min(19,h)});
  }
  for(let i=0;i<rgb.length;i+=4){
    const r=rgb[i],g=rgb[i+1],b=rgb[i+2],green=g>r*1.05&&g>b*1.04;
    const c=green?(g<85?[151,174,124]:[176,193,144]):(r>g*1.14?[205,190,155]:[218,215,191]);
    rgb[i]=c[0];rgb[i+1]=c[1];rgb[i+2]=c[2];
  }
  ctx.putImageData(pixels,0,0);
  const modelMap=new THREE.CanvasTexture(sample);modelMap.anisotropy=texture.anisotropy;
  const terrainMaterial=new THREE.MeshLambertMaterial({map:modelMap,color:0xf4f0e5,vertexColors:true,side:THREE.DoubleSide});
  const trees=new THREE.Group();scene.add(trees);
  // Keep a predictable draw cost on phones; no individual Mesh per tree.
  const stride=Math.max(1,Math.ceil(seeds.length/(compact?1800:4500))),points=seeds.filter((_,i)=>i%stride===0);
  const crowns=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:0x78915c,flatShading:true}),points.length);
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.35,.55,1,5),new THREE.MeshLambertMaterial({color:0x83745c}),points.length);
  crowns.castShadow=!compact;crowns.receiveShadow=true;trunks.receiveShadow=true;
  trees.add(crowns,trunks);const dummy=new THREE.Object3D();
  points.forEach((p,i)=>crowns.setColorAt(i,new THREE.Color().setHSL(.22+(i%7)*.008,.23,.32+(i%5)*.025)));
  function reposition(){
    points.forEach((p,i)=>{
      const y=terrainHeight(p.x,p.z);
      dummy.position.set(p.x,y+p.h*.66,p.z);dummy.scale.set(p.h*.32,p.h*.4,p.h*.3);dummy.rotation.y=i*2.4;dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
      dummy.position.y=y+p.h*.25;dummy.scale.set(1,p.h*.5,1);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    });
    crowns.instanceMatrix.needsUpdate=true;trunks.instanceMatrix.needsUpdate=true;
    // r149 InstancedMesh uses the base geometry bound; avoid incorrect culling.
    crowns.frustumCulled=false;trunks.frustumCulled=false;
  }
  reposition();
  const originalDetail=detailMaterial.map;
  function apply(){
    stop();const model=style.value==='model';
    material.map=model?(seasonal?.model||modelMap):(seasonal?.photo||texture);detailMaterial.map=model?(seasonal?.model||modelMap):(seasonal?.detail||originalDetail);
    terrainMaterial.map=seasonal?.model||modelMap;terrainMaterial.needsUpdate=true;
    // The detailed texture has its own UV crop: handled by buildTile in model mode.
    material.needsUpdate=true;detailMaterial.needsUpdate=true;
    for(const mesh of objects)if(Array.isArray(mesh.material))mesh.material=[walls,model||document.querySelector('#timelineMode').value!=='current'?walls:photoRoof];
    scene.background.set(model?0xe8eddf:0xd9e3df);sun.intensity=model?.4:.52;
    document.querySelector('#treeRow').hidden=!model;
    schedule();
  }
  style.onchange=async()=>{if(style.value==='photo'){try{await ensurePhotos();}catch{document.querySelector('#probe').textContent='Detailní ortofoto se nepodařilo načíst. Zkus přepnout vzhled znovu.';}}apply();};treeToggle.onchange=schedule;
  function mark(hideTrees=false){trees.visible=!hideTrees&&style.value==='model'&&treeToggle.checked&&document.querySelector('#mode').value==='houses';selection.update(!card.hidden);}
  const card=document.querySelector('#houseCard');
  document.querySelector('#closeHouse').onclick=()=>{card.hidden=true;selected=null;selection.clear();schedule();};
  document.querySelector('#shareHouse').onclick=async()=>{
    if(!selected)return;
    const url=new URL(location.href);url.hash='dum-'+selected.id;
    const out=document.querySelector('#shareResult');
    try{await navigator.clipboard.writeText(url.href);out.textContent='Odkaz na dům zkopírován.';}
    catch{out.replaceChildren();const field=document.createElement('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Odkaz na dům');out.append(field);field.select();}
  };
  function showHouse(m){
    selected=m;selection.select(m.id);card.hidden=false;schedule();document.querySelector('#houseName').textContent=m.name;
    document.querySelector('#houseElevation').textContent='Terén u domu '+Math.round(m.base+200)+' m n. m.'+(m.estimated?' · výška modelu je odhad':'');
    const ruian=document.querySelector('#houseRuian');ruian.href='https://vdp.cuzk.gov.cz/vdp/ruian/stavebniobjekty/'+m.id;
    document.querySelector('#shareResult').textContent='';
    const body=document.querySelector('#houseStory');body.replaceChildren();return body;
  }
  createTownSeasons({texture,modelMap,detailMap:originalDetail,models,onChange(value){
    seasonal=value;crowns.material.color.set(value?0xffffff:0x78915c);
    points.forEach((p,i)=>{
      const color=new THREE.Color().setHSL(.22+(i%7)*.008,.23,.32+(i%5)*.025);
      if(value){const x=Math.max(0,Math.min(479,Math.floor((p.x+2200)/10))),z=Math.max(0,Math.min(339,Math.floor((p.z+1700)/10))),k=4*(z*480+x);if(value.pixels[k+3])color.setRGB(value.pixels[k]/255,value.pixels[k+1]/255,value.pixels[k+2]/255);}
      crowns.setColorAt(i,color);
    });if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;apply();
  }});
  apply();return {fly,stop,reposition,mark,showHouse,refresh:apply,terrainMaterial,isModel:()=>style.value==='model'};
}
