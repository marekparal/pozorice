/* Positions and heights: public municipal GIS4U lighting inventory. Light appearance is illustrative. */
function createTownNight({scene,schedule,terrainHeight,compact}){
  const T=THREE,group=new T.Group();scene.add(group);group.visible=false;
  const panel=document.createElement('details');panel.innerHTML=`<summary>Noční osvětlení</summary><label><input id="nightStreets" type="checkbox" checked> Veřejné osvětlení · pasport</label><label><input id="nightWindows" type="checkbox" checked> Svítící okna · ilustrace</label><p class="hint">Polohy a výšky stožárů jsou z obecního pasportu GIS4U. Tvar lamp, barva, dosah světla a spínání jsou ilustrační; neukazujeme živý stav ani poruchy. Okna domů jsou stylizovaná, bez údajů o přítomnosti lidí či spotřebě. Náhled: Živé Pozořice → Světlo. V historii je vrstva vypnutá.</p><p id="nightStatus" role="status">Načítám podklady…</p><details><summary>Podklady a přesnější data</summary><p><a href="https://pozorice.gis4u.cz/mapa/pasport-osvetleni/" target="_blank" rel="noopener">Veřejný pasport osvětlení Pozořic · GIS4U</a>: 304 stožárů a 305 svítidel, včetně poloh a výšek. Podklad načten 6. 11. 2026; datum poslední terénní aktualizace není doloženo.</p><p>Pro přesnější podobu a provoz chybí typy svítidel, jejich natočení, fotometrie, aktuální spínání a poruchy od správce osvětlení. <a href="night-data.json">Použitá data</a>.</p></details></details>`;
  document.getElementById('toolsContent').append(panel);
  for(const label of panel.querySelectorAll('label'))label.style.display='block';
  for(const input of panel.querySelectorAll('input')){
    try{input.checked=localStorage.getItem('pozorice-'+input.id)!=='off';}catch{}
    input.addEventListener('change',()=>{try{localStorage.setItem('pozorice-'+input.id,input.checked?'on':'off');}catch{}schedule();});
  }
  let windows,pools,poles,bulbs,lamps=[],records=[],spots=[],last='',dead=false;
  const dummy=new T.Object3D();
  async function load(){
    try{
      const r=await fetch('night-data.json?v=2-gis');if(!r.ok)throw Error(r.status);const data=await r.json();if(dead)return;
      records=data.windows.filter((_,i)=>!compact||i%2===0);
      windows=new T.InstancedMesh(new T.PlaneGeometry(.9,1.15),new T.MeshBasicMaterial({color:0xffd595,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),records.length);
      windows.frustumCulled=false;group.add(windows);
      lamps=data.lamps;
      spots=lamps.map(p=>[p.x,p.z,Math.max(4,p.height*.95)]);
      poles=new T.InstancedMesh(new T.CylinderGeometry(.1,.16,1,compact?4:6),new T.MeshLambertMaterial({color:0x8e9399}),lamps.length);
      bulbs=new T.InstancedMesh(new T.SphereGeometry(.5,compact?6:8,4),new T.MeshBasicMaterial({color:0xffe1a0,transparent:true}),lamps.length);
      poles.frustumCulled=bulbs.frustumCulled=false;group.add(poles,bulbs);
      const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,211,132,.65)');g.addColorStop(.45,'rgba(255,211,132,.3)');g.addColorStop(1,'rgba(255,211,132,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
      const vertices=[],uv=[],indices=[];
      for(const [x,z,width] of spots){const start=vertices.length/3,x0=Math.floor((x-width+2199)/2)*2-2199,z0=Math.floor((z-width+1699)/2)*2-1699,div=Math.ceil(width+1);for(let a=0;a<=div;a++)for(let b=0;b<=div;b++){const px=x0+a*2,pz=z0+b*2;vertices.push(px,0,pz);uv.push((px-x)/(width*2)+.5,(pz-z)/(width*2)+.5);}for(let a=0;a<div;a++)for(let b=0;b<div;b++){const p=start+a*(div+1)+b;indices.push(p,p+1,p+div+1,p+1,p+div+2,p+div+1);}}
      const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
      pools=new T.Mesh(geom,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));pools.frustumCulled=false;group.add(pools);
      panel.querySelector('#nightStatus').textContent=`Pasport: ${lamps.length} stožárů · ${lamps.reduce((n,p)=>n+p.lights,0)} svítidel. Světelný účinek je ilustrační.`;schedule();
    }catch{if(!dead){panel.querySelector('#nightStatus').textContent='Podklady osvětlení se nepodařilo načíst. ';const retry=document.createElement('button');retry.textContent='Zkusit znovu';retry.onclick=()=>{retry.remove();load();};panel.querySelector('#nightStatus').append(retry);}}
  }
  load();
  addEventListener('pagehide',e=>{if(e.persisted)return;dead=true;group.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});scene.remove(group);},{once:true});
  return {frame(darkness,exaggeration,hidden,step,revision=0){
    group.visible=!hidden&&darkness>.02;if(!windows||!pools||!group.visible)return;
    windows.visible=panel.querySelector('#nightWindows').checked;pools.visible=panel.querySelector('#nightStreets').checked;poles.visible=bulbs.visible=pools.visible;
    bulbs.material.opacity=darkness;windows.material.opacity=darkness*.9;pools.material.opacity=darkness*.7;
    const key=exaggeration+':'+step+':'+revision;if(key===last)return;last=key;
    records.forEach(([x,z,base,h,angle],i)=>{dummy.position.set(x,120+(base-120)*exaggeration+h,z);dummy.rotation.set(0,angle,0);dummy.scale.set(1,1,1);dummy.updateMatrix();windows.setMatrixAt(i,dummy.matrix);});windows.instanceMatrix.needsUpdate=true;
    lamps.forEach((p,i)=>{const ground=terrainHeight(p.x,p.z,step);dummy.position.set(p.x,ground+p.height/2,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,p.height,1);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);dummy.position.y=ground+p.height;dummy.scale.set(1,1,1);dummy.updateMatrix();bulbs.setMatrixAt(i,dummy.matrix);});poles.instanceMatrix.needsUpdate=bulbs.instanceMatrix.needsUpdate=true;
    const p=pools.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(p.getX(i),p.getZ(i),step)+1.5);p.needsUpdate=true;
  }};
}
