(function(root){
 'use strict';
 const colors={asphalt:[.43,.47,.48],paving:[.61,.60,.55],gravel:[.66,.60,.48],unpaved:[.59,.49,.35]};
 function geometry(roads,edge,compact=false){
  const points=[],rgb=[],indices=[],border=[.72,.69,.60];
  function vertex(x,z,color){const id=points.length/3;points.push(x,0,z);rgb.push(...color);return id;}
  for(const road of roads){
   const color=edge?border:colors[road.surface],radius=road.width/2+(edge?.35:0),across=compact?1:Math.max(1,Math.ceil(radius*2/4));
   const path=road.points;if(!color||path.length<2)continue;
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.01)continue;
    const nx=-dz/length,nz=dx/length,steps=Math.max(1,Math.ceil(length/(compact?4:3))),base=points.length/3;
    for(let j=0;j<=steps;j++)for(let k=0;k<=across;k++){
     const offset=radius*(2*k/across-1);vertex(a[0]+dx*j/steps+nx*offset,a[1]+dz*j/steps+nz*offset,color);
    }
    for(let j=0;j<steps;j++)for(let k=0;k<across;k++){const a=base+j*(across+1)+k,b=a+across+1;indices.push(a,a+1,b,a+1,b+1,b);}
   }
   // Rounded ends/joins also close shared OSM junction nodes. Borders sit below
   // every road surface, so they cannot cut a dark line across an intersection.
   for(let j=0;j<path.length;j++){const p=path[j];
    if(j>0&&j<path.length-1){const a=path[j-1],b=path[j+1],dot=((p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1]))/(Math.hypot(p[0]-a[0],p[1]-a[1])*Math.hypot(b[0]-p[0],b[1]-p[1]));if(dot>.995)continue;}
    const center=vertex(p[0],p[1],color),sides=compact?6:8;
    for(let i=0;i<=sides;i++){const angle=i/sides*Math.PI*2;vertex(p[0]+Math.cos(angle)*radius,p[1]+Math.sin(angle)*radius,color);if(i)indices.push(center,center+i+1,center+i);}
   }
  }
  return {points,rgb,indices};
 }
 function visible({checked,historical,layer}){return checked&&!historical&&layer!=='all';}
 if(typeof module!=='undefined'&&module.exports){module.exports={geometry,visible};return;}
 root.createTownRoads=function({scene,schedule,height,hidden,compact}){
  const T=THREE,group=new T.Group();group.name='Silnice a cesty · OSM';scene.add(group);
  const panel=document.createElement('details');panel.id='roadsPanel';
  panel.innerHTML='<summary>Silnice a cesty</summary><label><input type="checkbox" id="roadsVisible" checked> Zvýraznit vozovky a cesty</label><p id="roadsState" role="status">Načítám komunikace…</p><p class="hint">Šedá: vozovky · světle šedá: dlažba / pěší cesty · béžová: štěrk · hnědá: nezpevněné cesty. Povrch chybějící v datech je odhadnutý podle kategorie. Chodníky ani čáry na vozovce nedoplňujeme.</p><details><summary>Podklady a přesnost</summary><p class="hint" id="roadsSource"></p><p class="hint">Šířky bez údaje v OSM jsou odhady podle kategorie nebo počtu pruhů. Jde o orientační model, ne pasport komunikací. Mostní úseky a tunely jsou vynechané. Dnešní síť se v historických pohledech a ve vrstvě Celý povrch nezobrazuje.</p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap, ODbL ↗</a> · <a href="roads-data.json" download>Zdrojová data</a></details><button type="button" id="roadsRetry" hidden>Zkusit znovu</button>';
  document.querySelector('.appearance').append(panel);
  const toggle=panel.querySelector('#roadsVisible'),status=panel.querySelector('#roadsState'),retry=panel.querySelector('#roadsRetry');
  toggle.onchange=schedule;let meshes=[],previous='',loading=false,count=0;
  function update(step,scale,revision=0){const key=step+':'+scale+':'+revision;if(previous===key)return;previous=key;
   for(const mesh of meshes){const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,height(a.getX(i),a.getZ(i),step)+(mesh.userData.edge?.1:.22));a.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();}
  }
  async function load(){if(loading)return;loading=true;retry.hidden=true;
   try{const response=await fetch('roads-data.json');if(!response.ok)throw Error(response.status);const data=await response.json();if(data.schemaVersion!==1||!Array.isArray(data.roads))throw Error('Road schema');count=data.roads.length;
    for(const edge of [true,false]){const result=geometry(data.roads,edge,compact),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(result.points,3));g.setAttribute('color',new T.Float32BufferAttribute(result.rgb,3));g.setIndex(result.indices);
     const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:edge?-3:-5,polygonOffsetUnits:edge?-3:-5});const mesh=new T.Mesh(g,material);mesh.userData.edge=edge;mesh.receiveShadow=true;mesh.renderOrder=edge?1:2;group.add(mesh);meshes.push(mesh);
    }
    const exact=data.roads.filter(r=>r.widthSource==='width').length;
    panel.querySelector('#roadsSource').textContent=`Staženo 6. 11. 2026 · ${count} úseků. Výslovně uvedená šířka: ${exact} úseků; ostatní odhad. Výšky kopírují DMR 5G.`;
    previous='';update(1,1);schedule();
   }catch(error){status.textContent='Komunikace se nepodařilo načíst; mapa zůstává dostupná.';retry.hidden=false;}
   finally{loading=false;}
  }
  retry.onclick=load;load();
  return {mark(step,scale,layer,revision){const isHidden=hidden();group.visible=visible({checked:toggle.checked,historical:isHidden,layer});if(count){status.textContent=isHidden?'Dnešní silnice jsou v historickém pohledu skryté.':layer==='all'?'Ve vrstvě Celý povrch jsou komunikace skryté.':toggle.checked?`${count} úseků · šířky podle dat a odhadů`:'Zvýraznění komunikací je vypnuté.';if(group.visible)update(step,scale,revision);}}};
 };
})(typeof window==='undefined'?globalThis:window);
