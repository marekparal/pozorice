'use strict';
function createTownLocation({camera,renderer,terrainHeight,schedule,fly,bounds}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
 const controls=el('section');controls.id='locationControls';controls.setAttribute('aria-label','Moje poloha');
 const toggle=el('button','◎ Moje poloha');toggle.type='button';toggle.id='locationToggle';toggle.setAttribute('aria-pressed','false');
 const center=el('button','Najít mě');center.type='button';center.id='locationCenter';center.hidden=true;
 const status=el('p');status.id='locationStatus';status.setAttribute('role','status');controls.append(toggle,center,status);renderer.domElement.parentElement.append(controls);
 const dot=el('div');dot.id='locationDot';dot.hidden=true;dot.setAttribute('role','img');dot.setAttribute('aria-label','Vaše aktuální poloha');renderer.domElement.parentElement.append(dot);
 const projection='+proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813975277778 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=589,76,480,0,0,0,0 +units=m +no_defs';
 let enabled=false,watch=null,point=null,expiry=null,generation=0,first=true,interacted=false;
 const supported=window.isSecureContext&&!!navigator.geolocation;
 if(!supported){toggle.disabled=true;status.textContent='Poloha vyžaduje HTTPS a podporu prohlížeče.';}
 function clearPoint(){point=null;dot.hidden=true;center.hidden=true;clearTimeout(expiry);schedule();}
 function stopWatch(){generation++;if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;}clearPoint();}
 function focus(){if(point?.inside)fly(new THREE.Vector3(point.x,terrainHeight(point.x,point.z)+3,point.z),new THREE.Vector3(80,150,170));}
 function startWatch(){if(!enabled||document.hidden||watch!==null)return;const current=++generation;
  status.textContent='Zjišťuji polohu…';
  watch=navigator.geolocation.watchPosition(position=>{
   if(current!==generation||!enabled)return;const c=position.coords;
   if(!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude)||!Number.isFinite(c.accuracy)||c.accuracy<0||!Number.isFinite(position.timestamp)||Date.now()-position.timestamp>60000){clearPoint();status.textContent='Čekám na aktuální polohu…';return;}
   const [east,north]=proj4('EPSG:4326',projection,[c.longitude,c.latitude]),x=east+584642.312524671,z=-1160420.9314414328-north;
   if(!Number.isFinite(x)||!Number.isFinite(z)){clearPoint();status.textContent='Polohu se nepodařilo převést do mapy.';return;}
   point={x,z,inside:x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ};
   center.hidden=!point.inside;status.textContent=point.inside?'Přesnost přibližně ±'+Math.round(c.accuracy)+' m.':'Jste mimo zobrazené území.';
   dot.title='Vaše poloha · přesnost ±'+Math.round(c.accuracy)+' m';dot.setAttribute('aria-label',dot.title);
   clearTimeout(expiry);expiry=setTimeout(()=>{clearPoint();if(enabled)status.textContent='Poloha je starší než minutu. Čekám na nové zaměření…';},Math.max(1,60000-(Date.now()-position.timestamp)));
   if(first&&point.inside){first=false;focus();}schedule();
  },error=>{if(current!==generation)return;clearPoint();
   if(error.code===1){enabled=false;stopWatch();toggle.setAttribute('aria-pressed','false');toggle.textContent='◎ Moje poloha';status.textContent='Přístup k poloze je zamítnutý. Povolte jej v nastavení webu.';}
   else status.textContent=error.code===3?'Zaměření trvá déle. Čekám na GPS…':'Poloha není dostupná. Čekám na nové zaměření…';
  },{enableHighAccuracy:true,maximumAge:10000,timeout:20000});
 }
 function setEnabled(value){enabled=value;toggle.setAttribute('aria-pressed',String(value));toggle.textContent=value?'◎ Vypnout polohu':'◎ Moje poloha';if(value){first=true;startWatch();}else{stopWatch();status.textContent='Zobrazení polohy je vypnuté.';}}
 toggle.onclick=()=>{interacted=true;setEnabled(!enabled);};center.onclick=focus;
 function mark(viewport){dot.hidden=!point?.inside||!enabled;if(dot.hidden)return;const p=new THREE.Vector3(point.x,terrainHeight(point.x,point.z)+5,point.z).project(camera);dot.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(dot.hidden)return;dot.style.left=(p.x+1)*viewport.width/2+'px';dot.style.top=(1-p.y)*viewport.height/2+'px';}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWatch();else startWatch();});
 addEventListener('pagehide',stopWatch);addEventListener('pageshow',()=>startWatch());
 // Querying an existing permission does not display a browser permission prompt.
 if(supported&&navigator.permissions?.query)navigator.permissions.query({name:'geolocation'}).then(permission=>{if(permission.state==='granted'&&!interacted)setEnabled(true);}).catch(()=>{});
 return {mark};
}
