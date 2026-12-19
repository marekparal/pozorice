'use strict';
// Same S-JTSK scene origin and vertical offset as the town model.
async function createForestView({scene:world,camera,controls,renderer,schedule,compact,groundMaterials}){
 const T=THREE,origin=[584642.312524671,-1160420.9314414328];
 const scene=new T.Group();world.add(scene);
 let exaggeration=1,navigation,location;
 const response=await fetch('forest-terrain.json');if(!response.ok)throw Error('Forest terrain '+response.status);
 const dem=await response.json(),[west,south,east,north]=dem.bounds;
 document.querySelector('#miniature').checked=false;
 const sample=(x,y)=>{
  const u=Math.max(0,Math.min(dem.width-1,(x-west)/(east-west)*(dem.width-1))),v=Math.max(0,Math.min(dem.height-1,(north-y)/(north-south)*(dem.height-1)));
  const a=Math.min(dem.width-2,Math.floor(u)),b=Math.min(dem.height-2,Math.floor(v)),fx=u-a,fy=v-b,i=b*dem.width+a,e=dem.elevation;
  return (e[i]*(1-fx)+e[i+1]*fx)*(1-fy)+(e[i+dem.width]*(1-fx)+e[i+dem.width+1]*fx)*fy;
 };
 const position=(x,y,lift=0)=>new T.Vector3(x+origin[0],sample(x,y)-200+lift,origin[1]-y);
 const displayed=(x,y,lift=0)=>{const p=position(x,y,lift);p.y*=exaggeration;return p;};
 const stride=compact?2:1,nx=(dem.width-1)/stride,ny=(dem.height-1)/stride;
 const geometry=new T.PlaneGeometry(1,1,nx,ny),p=geometry.attributes.position;
 for(let row=0;row<=ny;row++)for(let col=0;col<=nx;col++){
  const pt=position(west+(east-west)*col/nx,north-(north-south)*row/ny,.15);p.setXYZ(row*(nx+1)+col,pt.x,pt.y,pt.z);
 }
 geometry.computeVertexNormals();
 function walkingHeight(x,z){
  const xMap=x-origin[0],yMap=origin[1]-z;
  if(surround&&!inDetail(xMap,yMap))return (surround.height(xMap,yMap)-200)*exaggeration;
  const u=Math.max(0,Math.min(nx,(x-origin[0]-west)/(east-west)*nx)),v=Math.max(0,Math.min(ny,(north-origin[1]+z)/(north-south)*ny));
  const col=Math.min(nx-1,Math.floor(u)),row=Math.min(ny-1,Math.floor(v)),fx=u-col,fy=v-row,i=row*(nx+1)+col;
  return (fx+fy<=1?p.getY(i)*(1-fx-fy)+p.getY(i+1)*fx+p.getY(i+nx+1)*fy:p.getY(i+1)*(1-fy)+p.getY(i+nx+1)*(1-fx)+p.getY(i+nx+2)*(fx+fy-1))*exaggeration;
 }
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const surface=new T.Mesh(geometry,material);surface.receiveShadow=true;scene.add(surface);
 const style=document.createElement('style');style.textContent=`
 body.forest-view{padding:0}body.forest-view #map{top:0}body.forest-view #atlasNavigation,body.forest-view>header,body.forest-view #sceneTools,body.forest-view #probe,body.forest-view .map-place,body.forest-view #houseCard{display:none!important}
 .forest-controls{position:absolute;z-index:10;top:10px;left:10px;right:10px;max-width:590px;max-height:60%;overflow:auto;background:#faf9f3f2;padding:10px 12px;border-radius:10px;color:#213e32;box-shadow:0 2px 16px #132b2626;font:13px/1.4 system-ui}
 .forest-road-comparison label:has(:is(#forestPaths,#forestRoutes,#forestContours,#quick-forestPaths,#quick-forestRoutes)),.forest-road-comparison .forest-options + .forest-note{display:none}
 .forest-controls h2{font:600 21px Georgia;margin:0 0 6px}.forest-controls select,.forest-controls button{font:inherit;padding:6px;margin:2px;min-height:34px}.forest-controls p{margin:5px 0}.forest-controls a{color:#285542}.forest-note{font-size:12px}.forest-pin{position:absolute;transform:translate(-50%,-100%);background:#f9f5e9;color:#264c3b;border:1px solid #315b45;border-radius:5px;padding:4px 7px;font:600 12px system-ui;white-space:nowrap}.forest-pin[data-site=change]{background:#ffe4b6;border-color:#a26021}.forest-controls summary{cursor:pointer;font-weight:650}
 .forest-pin{max-width:180px;overflow:hidden;text-overflow:ellipsis}.forest-options{display:flex;gap:16px;flex-wrap:wrap;margin:6px 0}.forest-options input{vertical-align:middle}.forest-place-row{display:flex;align-items:center;gap:8px}.forest-place-row button{flex:1;text-align:left}.forest-place-row a{font-size:12px}.forest-pin[data-site=direction]{background:#e6eee2}
 @media(max-width:600px){.forest-controls{font-size:12px}.forest-controls h2{font-size:18px}.forest-pin{font-size:11px;max-width:145px}.forest-controls .forest-note{font-size:11px}}

 .forest-controls{position:fixed;inset:0 0 0 auto;width:clamp(300px,29vw,385px);max-width:100vw;max-height:100dvh;border-radius:0;background:#faf9f4;padding:0 14px 16px;box-sizing:border-box;overscroll-behavior:contain}
 .forest-panel-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;background:#faf9f4;padding:9px 0;border-bottom:1px solid #bac9bc;margin-bottom:8px}
 .forest-panel-head h2{margin:0}.forest-controls select{max-width:100%}.forest-controls label{display:inline-block;max-width:100%}
 .forest-territory{margin:9px 0;padding:8px 0;border-block:1px solid #cdd7ce}.forest-territory>div{display:flex;align-items:center;justify-content:space-between;gap:4px}
 .forest-territory small{font:11px/1.3 system-ui;letter-spacing:0}
 .forest-controls.forest-collapsed{inset:8px 8px auto auto;width:auto;padding:0 4px;border-radius:8px;overflow:visible}
 .forest-controls.forest-collapsed>:not(.forest-panel-head),.forest-collapsed .forest-panel-head h2{display:none!important}
 .forest-collapsed .forest-panel-head{margin:0;padding:0;border:0;border-radius:8px}
 body.forest-view #quickLayers{display:none}
 @media(min-width:761px){body.forest-view:has(.forest-controls:not(.forest-collapsed)) #map{right:clamp(300px,29vw,385px)}}
 @media(max-width:760px){.forest-controls{width:min(315px,89vw);bottom:auto;max-height:68dvh;border-radius:0 0 0 10px;padding-bottom:8px}}
 `;document.head.append(style);document.body.classList.add('forest-view');
 const ui=document.createElement('section');ui.className='forest-controls';ui.setAttribute('aria-label','Les ve 3D');
 ui.innerHTML='<h2>Les v terénu</h2><div><label>Snímek <select id="forestYear"><option value="2016">2016</option><option value="2018" selected>2018</option><option value="2020">2020</option><option value="2022">2022</option><option value="kurovec">Kůrovec · 9/2021</option><option value="katastr">Stabilní katastr · císařský otisk</option><option value="1953">1953 · historické ortofoto</option><option value="relief">Stínovaný reliéf · DMR 5G</option><option value="current">Aktuální · staženo 1. 11. 2026</option></select></label><button id="forestCompare" type="button">Přepnout na 2020</button></div><p id="forestState" role="status"></p><details><summary>Místa a podklady</summary><div id="forestPlaces"></div><p class="forest-note">Přepíná se letecký snímek na stejném reliéfu. Žlutý rámeček vymezuje sledovaný výřez, nikoli přesnou hranici těžby. Budovy mimo les jsou dnešní; výška tehdejších stromů není modelována.</p><p class="forest-note"><a href="https://nli.gov.cz/aktualizace-kurovcove-mapy-zari-2021/" target="_blank" rel="noopener">Kůrovcová mapa · ÚHÚL (dnes NLI), metodika 9/2021</a> · DMR 5G a ortofoto © <a href="https://ags.cuzk.gov.cz/opendata/" target="_blank" rel="noopener">ČÚZK</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Terén 10 m, na mobilu 20 m. Tažením otáčejte, dvěma prsty posouvejte a přibližujte.</p></details>';
 document.body.append(ui);
 const collapseButton=document.createElement('button');
 collapseButton.type='button';collapseButton.className='forest-collapse';
 ui.append(collapseButton);
 function collapse(value){
  ui.classList.toggle('forest-collapsed',value);
  collapseButton.textContent=value?'Ovládání lesa ▸':'Sbalit ▸';
  collapseButton.setAttribute('aria-expanded',String(!value));
  window.dispatchEvent(new Event('resize'));schedule();
 }
 collapseButton.onclick=()=>collapse(!ui.classList.contains('forest-collapsed'));
 collapse(false);
 ui.querySelector('.forest-note').textContent='Přepíná se letecký snímek na stejném reliéfu lesa. Žlutý rámeček vymezuje sledovaný výřez, nikoli přesnou hranici těžby. Výška tehdejších stromů není modelována.';
 const options=document.createElement('div');options.className='forest-options';options.innerHTML='<label><input id="forestLabels" type="checkbox"> Popisky míst</label><label><input id="forestBoundary" type="checkbox" checked> Rámeček změny</label>';ui.querySelector('details').before(options);
 const labels=options.querySelector('#forestLabels'),area=options.querySelector('#forestBoundary');
 try{labels.checked=false;}catch(_){}
 labels.onchange=()=>{try{localStorage.setItem('pozorice-forest-labels',labels.checked?'on':'off');}catch(_){}schedule();};area.onchange=schedule;
 const select=ui.querySelector('select'),state=ui.querySelector('#forestState'),compare=ui.querySelector('#forestCompare');let serial=0,currentTexture=null;
 const requestedRoadMode = new URLSearchParams(window.location.search).get('cesty') === 'obe' ? 'both' : 'legacy';
 if(requestedRoadMode === 'both') select.value='relief';
 const notes={katastr:'Císařský otisk stabilního katastru · ČÚZK / Jihomoravský kraj. Historické cesty jsou zakresleny podle dobového podkladu.', '1953':'Historická ortofotomapa © CENIA a GEODIS Brno. Letecké snímky VGHMÚř Dobruška, © MO ČR.',relief:'Stínovaný reliéf DMR 5G · celý výřez 5,5 × 8 km včetně katastru a náměstí v Pozořicích.',kurovec:"Modrá značí těžbu v převážně jehličnatých porostech od září 2020 do září 2021, oranžová nově zjištěné souše k září 2021. Podklad: ortofoto 2020. Příčinu poškození jednotlivých stromů družicová mapa neurčuje.",'2016':'2016 · archivní letecký snímek.','2018':'2018 · ve sledovaném výřezu ještě souvislejší koruny.','2020':'2020 · ve stejném výřezu je patrná otevřená plocha.','2022':'2022 · otevřená plocha je zelenější; barva sama nedokládá obnovu stromů.',current:'Aktuální služba při stažení 1. 11. 2026; nejde o datum pořízení snímku.'};
 async function change(){const token=++serial,key=select.value;state.textContent='Načítám snímek…';compare.disabled=true;
  try{
   const [detail,background]=await Promise.allSettled([
    new T.TextureLoader().loadAsync('../vyvoj/maps/les-'+key+'.webp'),
    surround.loadBackground(key)
   ]);
   if(token!==serial || detail.status==='rejected' || background.status==='rejected'){
    if(detail.status==='fulfilled')detail.value.dispose();
    if(token!==serial)return;
    throw Error('Mapová vrstva se nenačetla');
   }
   const tex=detail.value;
   surround.applyBackground(background.value);
   tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());material.map=tex;material.needsUpdate=true;currentTexture?.dispose();currentTexture=tex;
   state.textContent=notes[key];compare.textContent=key==='2020'?'Přepnout na 2018':'Přepnout na 2020';compare.disabled=false;schedule();
  }catch(e){if(token===serial){state.textContent='Snímek se nepodařilo načíst. Vyberte rok znovu.';compare.disabled=false;}}
 }
 select.addEventListener('change',change);compare.onclick=()=>{select.value=select.value==='2020'?'2018':'2020';change();};
 const placeResponse=await fetch('forest-places.json');if(!placeResponse.ok)throw Error('Forest places '+placeResponse.status);const places=await placeResponse.json();
 const sites=[{id:'change',name:'Sledovaný svah · 2018–2020',x:west+2550,y:north-300,d:1000},...places.points,{id:'direction',name:'Směr Pozořice',x:west+1500,y:south+160,d:1900}];
 let selected=null;
 function focus(site){navigation?.stop();selected=site.id;ui.querySelector('details').open=false;if(compact&&site.id)collapse(true);const target=displayed(site.x,site.y,5);controls.target.copy(target);camera.position.copy(target).add(new T.Vector3(0,site.d*.75,site.d));controls.update();schedule();}
 const overview=document.createElement('button');overview.type='button';overview.textContent='Celý les';overview.onclick=()=>focus({x:west+1500,y:north-1050,d:compact?4400:1900});ui.querySelector('#forestPlaces').append(overview);
 const attribution=document.createElement('p');attribution.className='forest-note';attribution.innerHTML='Orientační body © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap, ODbL</a> · stav dat 6. 11. 2026. Při překryvu se některé popisky skryjí; všechna místa jsou dostupná v tomto seznamu.';ui.querySelector('details').append(attribution);
 for(const site of sites){const button=document.createElement('button');button.type='button';button.textContent=site.name;button.onclick=()=>focus(site);const row=document.createElement('div');row.className='forest-place-row';row.append(button);ui.querySelector('#forestPlaces').append(row);
  if(site.source){const link=document.createElement('a');link.href=site.source;link.target='_blank';link.rel='noopener';link.textContent='Mapa ↗';link.setAttribute('aria-label',site.name+' · zdroj v OSM');row.append(link);}
  const pin=button.cloneNode(true);pin.className='forest-pin';pin.dataset.site=site.id;pin.title=site.name+(site.kind?' · '+site.kind:'');pin.onclick=()=>focus(site);renderer.domElement.parentElement.append(pin);site.pin=pin;
 }
 const arrowOrigin=position(west+1500,south+160,20),toward=new T.Vector3(-75,arrowOrigin.y,100).sub(arrowOrigin).normalize();
 const direction=new T.ArrowHelper(toward,arrowOrigin,140,0xf4ecd3,35,22);scene.add(direction);
 const vertices=[];const corners=[[west+2100,north],[east,north],[east,north-600],[west+2100,north-600]];
 for(let side=0;side<4;side++){const a=corners[side],b=corners[(side+1)%4];for(let i=0;i<45;i++)vertices.push(position(a[0]+(b[0]-a[0])*i/45,a[1]+(b[1]-a[1])*i/45,2));}
 const boundary=new T.LineLoop(new T.BufferGeometry().setFromPoints(vertices),new T.LineBasicMaterial({color:0xffc359,depthTest:false}));boundary.renderOrder=5;scene.add(boundary);
 function mark(){
  location?.mark();
  boundary.visible=area.checked;direction.visible=labels.checked;
  const viewport=renderer.domElement.getBoundingClientRect(),panel=ui.getBoundingClientRect(),occupied=[{left:panel.left-viewport.left-4,right:panel.right-viewport.left+4,top:panel.top-viewport.top-4,bottom:panel.bottom-viewport.top+4}];
  const order=selected?[...sites.filter(s=>s.id===selected),...sites.filter(s=>s.id!==selected)]:sites;
  for(const site of order){const point=displayed(site.x,site.y,site.id==='direction'?40:10).project(camera),pin=site.pin;pin.hidden=!labels.checked||Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;if(pin.hidden)continue;
   const width=pin.offsetWidth,height=pin.offsetHeight,x=Math.max(width/2+6,Math.min(viewport.width-width/2-6,(point.x+1)*viewport.width/2)),y=(1-point.y)*viewport.height/2;
   const rect={left:x-width/2-3,right:x+width/2+3,top:y-height-3,bottom:y+3};
   pin.hidden=occupied.some(r=>rect.left<r.right&&rect.right>r.left&&rect.top<r.bottom&&rect.bottom>r.top);
   if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px';occupied.push(rect);}
  }
 }
 ui.querySelector('details').addEventListener('toggle',schedule);
 const contextResponse=await fetch('forest-surround.json');
 if(!contextResponse.ok)throw Error('Okolní terén '+contextResponse.status);
 const contextData=await contextResponse.json();
 const [cw,cs,ce,cn]=contextData.bounds;
 const contextBounds={minX:cw+origin[0],maxX:ce+origin[0],minZ:origin[1]-cn,maxZ:origin[1]-cs};
 const inDetail=(x,y)=>x>=west&&x<=east&&y>=south&&y<=north;
 let surround;
 controls.maxDistance=Math.max(controls.maxDistance,32000);
 camera.far=Math.max(camera.far,50000);camera.updateProjectionMatrix();
 function fitContext(points){
  navigation?.stop();
  if(window.innerWidth<=760)collapse(true);
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const x=(xmin+xmax)/2,y=(ymin+ymax)/2;
  const ground=inDetail(x,y)?sample(x,y):surround.height(x,y);
  const target=new T.Vector3(x+origin[0],(ground-200)*exaggeration,origin[1]-y);
  const tangent=Math.tan(camera.fov*Math.PI/360);
  const distance=1.20*Math.max((xmax-xmin)/camera.aspect,ymax-ymin)/(2*tangent)+350*exaggeration;
  controls.target.copy(target);
  camera.position.copy(target).add(new T.Vector3(0,.985,.173).multiplyScalar(distance));
  controls.update();schedule();
 }
 surround=createForestSurround({data:contextData,detail:dem.bounds,scene,surface,origin,detailHeight:sample,renderer,schedule,ui,fit:fitContext,compact});
 focus({x:west+1500,y:north-1050,d:compact?4400:1900});await change();
 navigation=createForestNavigation({ui,camera,controls,renderer,schedule,
  bounds:contextBounds,
  height:walkingHeight,
  exaggerate:value=>{const ratio=value/exaggeration;camera.position.y*=ratio;controls.target.y*=ratio;exaggeration=value;scene.scale.y=value;scene.updateMatrixWorld(true);schedule();}});
 const legacyTrails = new T.Group();
 scene.add(legacyTrails);
 createForestTrails({scene:legacyTrails,ui,position,schedule,sample,bounds:dem.bounds});
 createForestComparison({ui,surface,legacy:legacyTrails,renderer,schedule,initialMode:requestedRoadMode,
  focusSlope:side=>{
   const [x,y]={west:[870,1080],east:[2730,960],nw:[650,200],se:[2880,1820]}[side];
   focus({id:'road-slope',x:west+x,y:north-y,d:compact?690:520});
  }
 });
 location=createForestLocation({ui,camera,renderer,schedule,navigation,height:walkingHeight,
  bounds:contextBounds});
 const head=document.createElement('div');head.className='forest-panel-head';
 const heading=ui.querySelector('h2');ui.prepend(head);head.append(heading,collapseButton);head.after(ui.querySelector('.forest-territory'));
 return {mark,surface};
}
