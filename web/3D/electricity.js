'use strict';
function createElectricity(scene,groundAt,materials,schedule,focus){
  const select=document.querySelector('#energy'),hint=document.querySelector('#energy-note'),probe=document.querySelector('#probe');
  const raster={value:null},kind={value:0};
  const fade=document.querySelector('#energy-fade'),muting={value:0};
  function updateFade(){
    if(!fade)return;
    const active=select.value!=='off';
    document.querySelector('#energy-fade-row').hidden=!active;
    document.querySelector('#energy-fade-value').value=fade.value+' %';
    fade.setAttribute('aria-valuetext',fade.value+' procent');
    muting.value=active?fade.valueAsNumber/100:0;
    schedule();
  }
  if(fade)fade.oninput=updateFade;
  const muteShader=`
    float gray = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055 + 0.34 * gray), powerMute);
  `;
  const mapMaterials=new Set();
  for(const mesh of scene.children.filter(obj=>obj.userData.parts)){
    mesh.traverse(node=>{if(node.isMesh)for(const m of [].concat(node.material))mapMaterials.add(m);});
  }
  for(const m of mapMaterials)m.onBeforeCompile=shader=>{
    shader.uniforms.powerMute=muting;
    shader.fragmentShader='uniform float powerMute;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+muteShader);
  };
  for(const material of materials)material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{powerRaster:raster,powerKind:kind,powerMute:muting});
    shader.vertexShader='varying vec2 powerUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npowerUV=vec2((position.x+2200.)/4800.,1.-(position.z+1700.)/3400.);');
    shader.fragmentShader='uniform sampler2D powerRaster; uniform float powerKind; uniform float powerMute; varying vec2 powerUV;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+muteShader+'\nif(powerKind>.5){vec4 power=texture2D(powerRaster,powerUV); if(powerKind>1.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94),.78); diffuseColor.rgb=mix(diffuseColor.rgb,power.rgb,power.a);}');
  };
  const cache=new Map();
  const instructions={
    off:'',osm:'Tyrkysově nadzemní vedení a podpěry, růžově kabel na povrchu pro čitelnost, žlutě stanice. Výška vedení a sloupů je schematická. Zdroj © OpenStreetMap.',
    dtm:'Světlé trasy a symboly z veřejné DTM. Klikni na trasu pro údaj o umístění a napěťové hladině.',
    plan:'Výkres 1be, říjen 2022. Žluté značky TS označují tehdejší stav, růžové návrh. Podzemní VN 22 kV je ve výkresu návrhové. Klikni na značku TS.'
  };
  let current='off',instances=null,items=[],revision=0,request=0;
  function clear(){
    if(instances){scene.remove(instances);instances.geometry.dispose();instances.material.dispose();instances.dispose?.();instances=null;}
    items=[];kind.value=0;
  }
  function item(a,b,r,color,label){items.push({a,b,r,color,label});}
  function pole(x,z,h,r,c,label){item([x,z,0],[x,z,h],r,c,label);}
  function populateOSM(data){
    for(const p of data.points){
      const tower=p.power==='tower',support=tower||p.power==='pole';
      pole(p.x,p.z,support?(tower?22:10):5,support?(tower?1.1:.6):3,support?0x7effe3:0xffc855,support?(tower?'Stožár':'Sloup'):(p.name||'Elektrická stanice'));
    }
    for(const l of data.lines){
      const cable=l.power==='cable',h=cable?1.1:l.voltage==='110000'?22:10;
      const label=(cable?(l.location==='underground'?'Podzemní kabel':'Kabel'):'Nadzemní vedení')+(l.voltage?' · '+Number(l.voltage)/1000+' kV':'');
      for(let i=1;i<l.coords.length;i++){
        const a=l.coords[i-1],b=l.coords[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12));
        const pt=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,h];
        for(let j=0;j<n;j++)item(pt(j/n),pt((j+(cable?.78:1))/n),cable?1.4:.85,cable?0xff65bb:0x38f7db,label);
      }
    }
  }
  function reposition(){
    if(!instances)return;
    const up=new THREE.Vector3(0,1,0),obj=new THREE.Object3D();
    const vec=([x,z,h])=>new THREE.Vector3(x,groundAt(x,z)+h,z);
    items.forEach(({a,b,r},i)=>{
      const v=vec(a),w=vec(b),dir=w.clone().sub(v);
      obj.position.copy(v).lerp(w,.5);obj.scale.set(r,dir.length(),r);obj.quaternion.setFromUnitVectors(up,dir.normalize());obj.updateMatrix();instances.setMatrixAt(i,obj.matrix);
    });
    instances.instanceMatrix.needsUpdate=true;instances.computeBoundingSphere?.();
  }
  async function asset(file){
    if(!cache.has(file)){
      const job=file.endsWith('json')?fetch(file).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}):new THREE.TextureLoader().loadAsync(file);
      cache.set(file,job.catch(e=>{cache.delete(file);throw e;}));
    }
    return cache.get(file);
  }
  async function change(){
    const token=++revision;request++;clear();current=select.value;hint.textContent=instructions[current];document.querySelector('#energy-find').hidden=true;schedule();
    updateFade();
    if(current==='off')return;
    try{
      const [rows,tex]=await Promise.all([current==='osm'?asset('power-osm.json'):current==='plan'?asset('power-plan.json'):null,current==='dtm'?asset('power-dtm-mobile.png?v=1'):current==='plan'?asset('power-plan-mobile.webp?v=1'):null]);
      if(token!==revision)return;
      if(tex){raster.value=tex;kind.value=current==='dtm'?1:2;}
      if(current==='osm')populateOSM(rows);
      if(current==='plan')for(const m of rows)pole(m.x,m.z,10,4,m.proposal?0xff5caa:0xffbe36,m.name+' · '+(m.proposal?'návrh':'stav podle výkresu')+' 2022');
      if(items.length){
        instances=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6),new THREE.MeshBasicMaterial({depthTest:current!=='plan'}),items.length);
        instances.frustumCulled=false;instances.renderOrder=3;
        items.forEach((it,i)=>instances.setColorAt(i,new THREE.Color(it.color)));reposition();scene.add(instances);
      }
      const find=document.querySelector('#energy-find');
      if(current==='osm'){
        const cable=rows.lines.find(l=>l.location==='underground');
        if(cable){const [a,b]=cable.coords;find.textContent='Najít podzemní kabel';find.hidden=false;find.onclick=()=>focus((a[0]+b[0])/2,(a[1]+b[1])/2);}
      }else if(current==='plan'){
        const ts=rows.find(m=>m.name==='TS 6'&&!m.proposal);
        if(ts){find.textContent='Najít TS 6 ve výkresu';find.hidden=false;find.onclick=()=>focus(ts.x,ts.z);}
      }
      schedule();
    }catch(e){if(token===revision)hint.textContent='Vrstva se nenačetla. Vyber ji znovu.';}
  }
  async function queryDTM(x,z){
    const serial=++request;
    const X=x-584642.312524671,Y=-1160420.9314414328-z;
    const q=new URLSearchParams({SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',LAYERS:'el_ved',QUERY_LAYERS:'el_ved',STYLES:'',CRS:'EPSG:5514',BBOX:[X-32.5,Y-32.5,X+32.5,Y+32.5].join(','),WIDTH:65,HEIGHT:65,I:32,J:32,FORMAT:'image/png',INFO_FORMAT:'application/json',FEATURE_COUNT:8});
    probe.textContent='Dotazuji veřejnou DTM…';
    try{
      const r=await fetch('https://dmvs.cuzk.gov.cz/api/wms/dtm_ti_ver?'+q,{signal:AbortSignal.timeout(14000)});if(!r.ok)throw Error(r.status);
      const d=await r.json();if(serial!==request)return;
      const desc=(d.features||[]).map(f=>{
        const p=f.properties||{},level={'1':'nad povrchem','-1':'pod povrchem','0':'v úrovni povrchu'}[p.urovenumisteniobjektuti];
        return [p.objektovytypnazev,level||'umístění neurčeno',({1:'NN',2:'VN',3:'VVN',4:'ZVN'})[p.maximalninapetovahladina],p.nazevvlastnika].filter(Boolean).join(' · ');
      });
      probe.textContent=desc.length?[...new Set(desc)].join(' / '):'DTM na tomto místě nevrátila elektrický objekt.';
    }catch(e){if(serial===request)probe.textContent='Živý dotaz DTM se nezdařil.';}
  }
  select.onchange=change;
  if(location.hash==='#elektrina'){select.value='osm';change();}
  return {reposition,pick(ray,hit){
    if(current==='dtm'&&hit){queryDTM(hit.point.x,hit.point.z);return true;}
    if(!instances)return false;
    const m=ray.intersectObject(instances,false)[0];
    if(!m||(current!=='plan'&&hit&&m.distance>hit.distance+1))return false;
    probe.textContent=items[m.instanceId].label+(current==='osm'?' · OpenStreetMap':' · územní plán');return true;
  }};
}
