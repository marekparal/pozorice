'use strict';
// Classification always uses unexaggerated elevations, with a 20 m baseline.
function forestContourSegments(line,sample,bounds){
 const [west,south,east,north]=bounds,result=[];
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);if(length<1)continue;
  const steps=Math.ceil(length/10),ux=dx/length,uy=dy/length;
  for(let j=0;j<steps;j++){
   const x=a[0]+dx*(j+.5)/steps,y=a[1]+dy*(j+.5)/steps;
   if(x<west+10||x>east-10||y<south+10||y>north-10)continue;
   const gx=(sample(x+10,y)-sample(x-10,y))/20,gy=(sample(x,y+10)-sample(x,y-10))/20;
   const slope=Math.hypot(gx,gy),along=Math.abs(sample(x+ux*10,y+uy*10)-sample(x-ux*10,y-uy*10))/20;
   if(slope>=Math.tan(15*Math.PI/180)&&along<=.08&&along/slope<=.25)result.push([[a[0]+dx*j/steps,a[1]+dy*j/steps],[a[0]+dx*(j+1)/steps,a[1]+dy*(j+1)/steps]]);
  }
 }
 return result;
}
async function createForestTrails({scene,ui,position,schedule,sample,bounds}){
 const T=THREE,paths=new T.Group(),routes=new T.Group();scene.add(paths,routes);
 const contours=new T.Group();scene.add(contours);
 const options=ui.querySelector('.forest-options');
 function toggle(id,text,group){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.id=id;input.checked=true;
  try{input.checked=localStorage.getItem('pozorice-'+id)!=='off';}catch(_){}
  input.onchange=()=>{group.visible=input.checked;try{localStorage.setItem('pozorice-'+id,input.checked?'on':'off');}catch(_){}schedule();};group.visible=input.checked;label.append(input,document.createTextNode(' '+text));options.append(label);return input;
 }
 const pathToggle=toggle('forestPaths','Lesní cesty',paths),routeToggle=toggle('forestRoutes','Turistické trasy',routes);
 toggle('forestContours','Vrstevnicové úseky prudkých svahů · azurová',contours);
 const status=document.createElement('p');status.className='forest-note';status.setAttribute('role','status');status.textContent='Načítám cesty a trasy…';options.after(status);
 const detail=document.createElement('details');detail.innerHTML='<summary>Cesty · legenda a zdroje</summary><p class="forest-note">Světlé pásy: cesty v OSM. Modrá, zelená a žlutá: barvy značených tras. Fialová: naučné stezky (barva pouze pro tuto mapu). Šířky zvýraznění jsou schematické. Zobrazení není výpočet trasy ani potvrzení aktuální průchodnosti.</p><p class="forest-note">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap, ODbL</a> · data 6. 11. 2026 · <a href="forest-paths.json" download>Zdrojová data</a></p>';
 ui.append(detail);detail.addEventListener('toggle',schedule);
 const explanation=document.createElement('p');explanation.className='forest-note';explanation.textContent='Azurová: odhad úseků cest OSM po vrstevnici — sklon okolního svahu nejméně 15°, podélný sklon nejvýše 8 % a nejvýše čtvrtina sklonu svahu. Výpočet z původního terénu 10 m, bez simulovaného převýšení; nejde o přesné zaměření cesty. OSM není oficiální lesnická evidence. Těžební koleje, opuštěné svážnice ani jejich původ z těchto dat spolehlivě neurčíme. K ověření slouží evidence vlastníka/správce lesa, podrobnější stínovaný DMR a terénní průzkum. Neoznačený úsek neznamená, že cesta neexistuje.';detail.append(explanation);
 const retry=document.createElement('button');retry.textContent='Zkusit načíst cesty znovu';retry.hidden=true;status.after(retry);
 const palette={blue:0x267de0,green:0x299747,yellow:0xffd13c,red:0xd8373b,educational:0xa268c2,other:0x808c97};
 function collection(){return {points:[],colors:[]};}
 function ribbon(target,line,width,color,offset,lift){
  const c=new T.Color(color),r=width/2;
  function triangle(a,b,d){for(const p of [a,b,d]){target.points.push(p.x,p.y,p.z);target.colors.push(c.r,c.g,c.b);}}
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.01)continue;
   const nx=-dy/len,ny=dx/len,n=Math.ceil(len/4);
   for(let j=0;j<n;j++){
    const x=a[0]+dx*j/n,y=a[1]+dy*j/n,x2=a[0]+dx*(j+1)/n,y2=a[1]+dy*(j+1)/n;
    const p=position(x+nx*(offset-r),y+ny*(offset-r),lift),q=position(x+nx*(offset+r),y+ny*(offset+r),lift),s=position(x2+nx*(offset-r),y2+ny*(offset-r),lift),t=position(x2+nx*(offset+r),y2+ny*(offset+r),lift);
    triangle(p,q,s);triangle(q,t,s);
   }
  }
  // Rounded joins, also closing the junctions between OSM ways.
  for(const p of line){const center=position(p[0],p[1],lift);if(offset)continue;for(let k=0;k<8;k++)triangle(center,position(p[0]+r*Math.cos(k*Math.PI/4),p[1]+r*Math.sin(k*Math.PI/4),lift),position(p[0]+r*Math.cos((k+1)*Math.PI/4),p[1]+r*Math.sin((k+1)*Math.PI/4),lift));}
 }
 function mesh(group,data,order){if(!data.points.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.points,3));g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-order,polygonOffsetUnits:-order}));m.renderOrder=order;group.add(m);
 }
 let busy=false;
 async function load(){if(busy)return;busy=true;retry.hidden=true;
  try{const response=await fetch('forest-paths.json');if(!response.ok)throw Error(response.status);const data=await response.json();
   const border=collection(),fill=collection(),halo=collection(),ink=collection(),contour=collection(),members=new Map();let contourLength=0;
   for(const route of data.routes)for(const id of route.ways){if(!members.has(id))members.set(id,new Set());members.get(id).add(route.color);}
   for(const way of data.ways)for(const line of way.parts){ribbon(border,line,10,0x594e3c,0,.8);ribbon(fill,line,7,0xe1cda2,0,1.1);
    if(['track','path','footway','bridleway'].includes(way.kind))for(const segment of forestContourSegments(line,sample,bounds)){ribbon(contour,segment,4,0x00e5ec,9,2.2);contourLength+=Math.hypot(segment[1][0]-segment[0][0],segment[1][1]-segment[0][1]);}
    const colors=[...(members.get(way.id)||[])].sort();colors.forEach((color,i)=>{const offset=(i-(colors.length-1)/2)*5;ribbon(halo,line,7,0xfffbed,offset,1.5);ribbon(ink,line,4,palette[color]||palette.other,offset,1.8);});
   }
   mesh(paths,border,2);mesh(paths,fill,3);mesh(routes,halo,4);mesh(routes,ink,5);
   mesh(contours,contour,6);explanation.textContent+=' Zvýrazněno přibližně '+(contourLength/1000).toFixed(1).replace('.',',')+' km; azurový pás je pro čitelnost posunut 9 m vedle osy cesty.';
   const list=document.createElement('ul');list.style.fontSize='12px';
   for(const route of data.routes){const item=document.createElement('li'),link=document.createElement('a');link.href=route.source;link.target='_blank';link.rel='noopener';link.textContent=route.name+' ↗';item.append(link);list.append(item);}detail.append(list);
   status.textContent=`Dnešní síť: ${data.ways.length} úseků cest · ${data.routes.length} turistických tras / odboček. Platí i nad historickým snímkem.`;schedule();
  }catch(error){status.textContent='Cesty se nepodařilo načíst. Lesní model zůstává dostupný.';retry.hidden=false;}
  finally{busy=false;}
 }
 retry.onclick=load;await load();
 return {paths,routes,pathToggle,routeToggle};
}
