(function(root){
  'use strict';
  const policy={
    category(b){return !b||b.suspicious||!Number.isFinite(b.year)?'unknown':b.uncertain?'uncertain':'dated';},
    visible(b,year,uncertain,unknown){const c=this.category(b);return c==='unknown'?unknown:b.year<=year&&(uncertain||c!=='uncertain');},
    local(e,n){return [e+584642.312524671,-1160420.9314414328-n];}
  };
  if(typeof module!=='undefined'&&module.exports){module.exports=policy;return;}
  root.TownTimelinePolicy=policy;
  root.createTownTimeline=async function({scene,objects,terrainHeight,schedule,onChange}){
    const el=id=>document.getElementById(id),panel=el('timelinePanel'),choice=el('timelineMode'),slider=el('timelineYear');
    const original=new Map(objects.map(mesh=>[mesh,{index:mesh.geometry.index?.clone()||null,groups:mesh.geometry.groups.map(g=>({...g})),colors:mesh.geometry.attributes.color.array.slice(),materials:Array.isArray(mesh.material)?mesh.material.slice():[mesh.material]}]));
    const archive=new THREE.Group();archive.name='Schematické objemy 1826';scene.add(archive);
    const archiveMaterial=new THREE.MeshLambertMaterial({color:0xb58c61,side:THREE.DoubleSide});
    const archiveGround=new THREE.MeshLambertMaterial({color:0xc6ccb6,vertexColors:true,side:THREE.DoubleSide});
    let records=new Map(),loaded=false,phase='current',year=2026,allowed=new Set(),request;
    let previousLayer,previousEnergy;
    function isArchive(){return phase==='archive';}
    function active(){return phase!=='current';}
    let saveTimer;
    function save(){clearTimeout(saveTimer);saveTimer=setTimeout(writeURL,300);}
    function writeURL(){
      const url=new URL(location.href);url.searchParams.delete('era');url.searchParams.delete('undated');url.searchParams.delete('approx');
      if(active())url.searchParams.set('era',isArchive()?'1826':String(year));
      if(phase==='evolution'&&el('timelineUnknown').checked)url.searchParams.set('undated','1');
      if(phase==='evolution'&&!el('timelineUncertain').checked)url.searchParams.set('approx','0');
      const linked=/^#dum-(\d+)$/.exec(url.hash);
      if(linked&&active()&&(isArchive()||!allowed.has(Number(linked[1]))))url.hash='';
      try{history.replaceState(null,'',url);}catch(_){}
    }
    let geometryKey='';
    function setState(){
      if(!loaded)return;
      const wasActive=active();phase=choice.value;year=Number(slider.value);
      if(active()&&!wasActive){previousLayer=el('mode').value;previousEnergy=el('energy').value;}
      if(active()){
        el('mode').value='houses';el('energy').value='off';el('energy').dispatchEvent(new Event('change'));
      }else if(wasActive){
        el('mode').value=previousLayer||'houses';el('energy').value=previousEnergy||'off';el('energy').dispatchEvent(new Event('change'));
      }
      el('mode').disabled=active();el('energy').disabled=active();
      el('timelineYears').hidden=phase!=='evolution';el('timelineFilters').hidden=phase!=='evolution';
      el('timelineYearLabel').textContent=year;slider.setAttribute('aria-valuetext',String(year));
      el('houseCard').hidden=true;el('probe').textContent='Klikni na objekt nebo terén.';
      const nextKey=phase+':'+objects.flatMap(mesh=>mesh.userData.parts.filter(p=>phase==='current'||policy.visible(records.get(p.model.id),year,el('timelineUncertain').checked,el('timelineUnknown').checked)).map(p=>p.model.id)).join(',');
      const geometryChanged=nextKey!==geometryKey;geometryKey=nextKey;
      if(geometryChanged)allowed.clear();let counts={dated:0,uncertain:0,unknown:0};
      for(const mesh of objects){
        if(!geometryChanged){for(const p of mesh.userData.parts)if(allowed.has(p.model.id))counts[policy.category(records.get(p.model.id))]++;continue;}
        const g=mesh.geometry,base=original.get(mesh),colors=g.attributes.color;
        colors.array.set(base.colors);g.clearGroups();
        if(phase==='current'){
          g.setIndex(base.index);base.groups.forEach(v=>g.addGroup(v.start,v.count,v.materialIndex));
          mesh.material=base.materials.length===1?base.materials[0]:base.materials.slice();
        }else if(phase==='evolution'){
          const indices=[],runs=base.groups.length?base.groups:[{start:0,count:g.attributes.position.count,materialIndex:0}];
          mesh.material=base.materials.map(()=>base.materials[0]);
          for(const part of mesh.userData.parts){
            const b=records.get(part.model.id),category=policy.category(b);
            if(!policy.visible(b,year,el('timelineUncertain').checked,el('timelineUnknown').checked))continue;
            allowed.add(part.model.id);counts[category]++;
            const tint=category==='unknown'?new THREE.Color(0x939aa6):category==='uncertain'?new THREE.Color(0xc78d40):null;
            if(tint)for(let i=part.start;i<part.end;i++)colors.setXYZ(i,tint.r,tint.g,tint.b);
            for(const run of runs){
              const start=Math.max(part.start,run.start),end=Math.min(part.end,run.start+run.count);
              if(end<=start)continue;
              g.addGroup(indices.length,end-start,run.materialIndex);
              for(let i=start;i<end;i++)indices.push(i);
            }
          }
          g.setIndex(indices);
        }
        colors.needsUpdate=true;
        // Ornament belongs to the same building, including when its date is unknown.
        for(const child of mesh.children)child.visible=phase==='current'||phase==='evolution'&&allowed.has(mesh.userData.parts[0].model.id);
      }
      el('timelineStats').textContent=isArchive()?archive.children.length+' historických půdorysů · jednotná výška 6 m':phase==='evolution'?`${counts.dated+counts.uncertain} datovaných domů · ${counts.uncertain} s neověřeným dnem/měsícem · ${counts.unknown} nezařazených`: 'Současné modely všech domů';
      el('timelineNote').textContent=isArchive()?'Obkreslené půdorysy mapy 1826 na dnešním terénu. Výška 6 m je pouze schéma, nikoli zjištěná výška. Ploché horní plochy nenaznačují skutečný tvar střech.':phase==='evolution'?'Dnešní terén a tvary domů podle evidovaného dokončení, nikoli úplná rekonstrukce minulosti. Zaniklé stavby a přestavby nejsou zachyceny. Šedé domy nemají časové zařazení a nedokládají přítomnost ve zvoleném roce.':'Časová osa využívá stejnou evidenci jako Pozořice v čase. Rok 1826 je samostatný historický snímek.';
      document.body.classList.toggle('timeline-active',active());
      document.body.classList.toggle('timeline-archive',isArchive());
      save();onChange();schedule();
    }
    function reposition(){for(const mesh of archive.children)mesh.position.y=terrainHeight(mesh.position.x,mesh.position.z);}
    function mark(){
      archive.visible=isArchive();
      if(isArchive())for(const mesh of objects)mesh.visible=false;
      if(phase==='evolution')for(const mesh of objects){mesh.visible=mesh.geometry.index.count>0;}
    }
    function pick(ray,limit=Infinity){
      if(!isArchive())return false;
      const hit=ray.intersectObjects(archive.children,false)[0];if(!hit||hit.distance>limit+.1)return false;
      const b=hit.object.userData.record;
      el('probe').textContent=`${b.settlement} · historický půdorys ${b.id} · mapa 1826. Výška 6 m je schematická; podoba stavby ani totožnost s dnešním domem nejsou doloženy.`;return true;
    }
    function reveal(id){if(isArchive()||phase==='evolution'&&!allowed.has(id)){choice.value='current';setState();}}
    async function load(){
      panel.setAttribute('aria-busy','true');el('timelineStats').textContent='Načítám časové podklady…';el('timelineRetry').hidden=true;
      try{
        const [catalog,old]=await Promise.all(['../vyvoj/buildings.json?v=20261101-1','../vyvoj/footprints-1826.json?v=1'].map(async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json();}));
        records=new Map(catalog.buildings.map(b=>[b.id,b]));
        for(const b of old.historical){
          // Archive data currently has a single closed ring per footprint.
          // ShapePath also preserves holes/disconnected contours if added later.
          const path=new THREE.ShapePath();const [cx,cz]=policy.local(...b.rings[0][0]);
          for(const ring of b.rings){ring.forEach(([e,n],i)=>{const [x,z]=policy.local(e,n);if(i===0)path.moveTo(x-cx,-(z-cz));else path.lineTo(x-cx,-(z-cz));});}
          const shapes=path.toShapes(true);
          const g=new THREE.ExtrudeGeometry(shapes,{depth:6,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);
          const mesh=new THREE.Mesh(g,archiveMaterial);mesh.position.set(cx,terrainHeight(cx,cz),cz);mesh.userData.record=b;archive.add(mesh);
        }
        const max=Math.max(2026,...catalog.buildings.map(b=>b.year||0));slider.max=max;
        const q=new URLSearchParams(location.search),era=q.get('era');
        choice.value=era==='1826'?'archive':/^\d{4}$/.test(era||'')&&+era>=1900&&+era<=max?'evolution':'current';
        slider.value=choice.value==='evolution'?era:String(max);
        el('timelineUnknown').checked=q.get('undated')==='1';el('timelineUncertain').checked=q.get('approx')!=='0';
        loaded=true;choice.disabled=false;setState();
      }catch(error){el('timelineStats').textContent='Časové podklady se nepodařilo načíst. Současný model zůstává dostupný.';el('timelineRetry').hidden=false;}
      finally{panel.removeAttribute('aria-busy');}
    }
    choice.onchange=setState;slider.oninput=setState;el('timelineUnknown').onchange=setState;el('timelineUncertain').onchange=setState;
    el('timelineRetry').onclick=()=>{request=load();};
    request=load();await request;
    return {active,isArchive,archiveGround,mark,pick,reposition,reveal,record:id=>records.get(id)};
  };
})(typeof window==='undefined'?globalThis:window);
