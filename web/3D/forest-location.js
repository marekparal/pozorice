'use strict';
function createForestLocation({ui,camera,renderer,schedule,navigation,height,bounds}){
 const projection='+proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813975277778 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=589,76,480,0,0,0,0 +units=m +no_defs';
 const project=(lon,lat)=>{const [x,y]=proj4('EPSG:4326',projection,[lon,lat]);return {x:x+584642.312524671,z:-1160420.9314414328-y};};
 const panel=document.createElement('div');panel.innerHTML='<button type="button" id="forestGPS" aria-pressed="false">◎ Zapnout GPS</button><button type="button" id="forestLocate" disabled>Najít mě</button><label><input type="checkbox" id="forestFollow"> Sledovat polohu</label><button type="button" id="forestCompass" aria-pressed="false">🧭 Zapnout kompas</button><p id="forestGPSStatus" class="forest-note" role="status">GPS se zapne až na váš pokyn; poloha se nikam neodesílá.</p><p id="forestCompassStatus" class="forest-note" role="status">Kompas natáčí pohled ve směru horní hrany displeje. Telefon držte přibližně vodorovně.</p>';
 ui.querySelector('.forest-options').before(panel);
 const gps=panel.querySelector('#forestGPS'),locate=panel.querySelector('#forestLocate'),follow=panel.querySelector('#forestFollow'),compass=panel.querySelector('#forestCompass'),status=panel.querySelector('#forestGPSStatus'),compassStatus=panel.querySelector('#forestCompassStatus');
 const dot=document.createElement('div');dot.hidden=true;dot.style.cssText='position:absolute;z-index:4;pointer-events:none;width:18px;height:18px;border:3px solid white;border-radius:50%;background:#0785ff;box-shadow:0 0 0 5px #0785ff50;transform:translate(-50%,-50%)';dot.setAttribute('role','img');renderer.domElement.parentElement.append(dot);
 let enabled=false,watch=null,generation=0,fix=null,expiry=null,first=true,compassEnabled=false,compassGeneration=0,sensorTimeout=null,lastHeading=null;
 const inside=p=>p.x>=bounds.minX&&p.x<=bounds.maxX&&p.z>=bounds.minZ&&p.z<=bounds.maxZ;
 function clearFix(){fix=null;dot.hidden=true;locate.disabled=true;clearTimeout(expiry);schedule();}
 function stopWatch(){generation++;if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;clearFix();}
 function center(){if(fix&&inside(fix))navigation.locate(fix.x,fix.z);}
 function startWatch(){if(!enabled||document.hidden||watch!==null)return;const token=++generation;status.textContent='Zaměřuji přesnou polohu…';
  watch=navigator.geolocation.watchPosition(position=>{
   if(token!==generation||!enabled)return;const c=position.coords,age=Date.now()-position.timestamp;
   if(![c.latitude,c.longitude,c.accuracy,position.timestamp].every(Number.isFinite)||c.accuracy<0||Math.abs(c.latitude)>90||Math.abs(c.longitude)>180||age>30000||age< -5000){clearFix();status.textContent='Čekám na čerstvé zaměření GPS…';return;}
   const p=project(c.longitude,c.latitude);if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
   fix={...p,latitude:c.latitude,longitude:c.longitude};locate.disabled=!inside(fix);
   const accuracy='Přesnost přibližně ±'+Math.round(c.accuracy)+' m';status.textContent=accuracy+(inside(fix)?(c.accuracy>30?' · slabší zaměření, vyčkejte na otevřenějším místě.':'.')+' Poloha se průběžně aktualizuje.':' · jste mimo zobrazené území lesa.');dot.title=accuracy;dot.setAttribute('aria-label','Aktuální GPS poloha, '+accuracy);
   clearTimeout(expiry);expiry=setTimeout(()=>{clearFix();status.textContent='Poloha je starší než 30 sekund. Čekám na nové zaměření…';},Math.max(1,30000-age));
   if(inside(fix)&&(first||follow.checked)){center();first=false;}schedule();
  },error=>{if(token!==generation)return;clearFix();if(error.code===1){enabled=false;stopWatch();syncGPS();status.textContent='GPS je zamítnutá. Povolte polohu v nastavení tohoto webu.';}else status.textContent=error.code===3?'GPS zatím nemá zaměření. Čekám dál…':'GPS není dostupná. Čekám na nové zaměření…';},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 }
 function syncGPS(){gps.textContent=enabled?'◎ Vypnout GPS':'◎ Zapnout GPS';gps.setAttribute('aria-pressed',String(enabled));}
 gps.onclick=()=>{enabled=!enabled;syncGPS();if(enabled){first=true;startWatch();}else{stopWatch();status.textContent='GPS je vypnutá.';}};locate.onclick=center;follow.onchange=()=>{if(follow.checked)center();};
 if(!window.isSecureContext||!navigator.geolocation){gps.disabled=true;status.textContent='GPS vyžaduje HTTPS a podporu polohy v prohlížeči.';}
 function stopCompass(message){compassGeneration++;compassEnabled=false;lastHeading=null;clearTimeout(sensorTimeout);window.removeEventListener('deviceorientation',orientation);window.removeEventListener('deviceorientationabsolute',orientation);compass.textContent='🧭 Zapnout kompas';compass.setAttribute('aria-pressed','false');if(message)compassStatus.textContent=message;}
 function orientation(event){
  if(!compassEnabled)return;let degrees;
  if(Number.isFinite(event.webkitCompassHeading)){
   if(Number.isFinite(event.webkitCompassAccuracy)&&(event.webkitCompassAccuracy<0||event.webkitCompassAccuracy>45)){compassStatus.textContent='Kompas je nepřesný. Zkuste telefonem opsat osmičku mimo kovové předměty.';return;}
   degrees=event.webkitCompassHeading;
  }else if((event.absolute===true||event.type==='deviceorientationabsolute')&&Number.isFinite(event.alpha))degrees=360-event.alpha;
  else return; // Relative orientation is not a compass bearing.
  degrees=(degrees+(screen.orientation?.angle??window.orientation??0)+360)%360;
  const lon=fix?.longitude??16.808,lat=fix?.latitude??49.23,bearing=degrees*Math.PI/180,a=project(lon,lat),b=project(lon+Math.sin(bearing)*.0001/Math.cos(lat*Math.PI/180),lat+Math.cos(bearing)*.0001);
  const yaw=Math.atan2(-(b.x-a.x),-(b.z-a.z));lastHeading=lastHeading===null?yaw:lastHeading+Math.atan2(Math.sin(yaw-lastHeading),Math.cos(yaw-lastHeading))*.2;
  navigation.heading(lastHeading);compassStatus.textContent='Kompas zapnutý · '+Math.round(degrees)+'° · směr je orientační.';
  clearTimeout(sensorTimeout);sensorTimeout=setTimeout(()=>stopCompass('Kompas přestal posílat směr. Zkuste jej znovu zapnout.'),8000);
 }
 compass.onclick=async()=>{
  if(compassEnabled){stopCompass('Kompas je vypnutý.');return;}const token=++compassGeneration;compassEnabled=true;compass.setAttribute('aria-pressed','true');compass.textContent='🧭 Vypnout kompas';compassStatus.textContent='Čekám na kompas…';
  try{if(typeof DeviceOrientationEvent.requestPermission==='function'){const permission=await DeviceOrientationEvent.requestPermission(true);if(token!==compassGeneration)return;if(permission!=='granted'){stopCompass('Přístup ke kompasu je zamítnutý. Povolte pohyb a orientaci v nastavení webu.');return;}}
   if(token!==compassGeneration)return;window.addEventListener('deviceorientationabsolute',orientation);window.addEventListener('deviceorientation',orientation);sensorTimeout=setTimeout(()=>stopCompass('Zařízení neposkytuje absolutní směr kompasu. Mapu lze otáčet ručně.'),8000);
  }catch{if(token===compassGeneration)stopCompass('Kompas není dostupný nebo nemá povolení.');}
 };
 if(!window.isSecureContext||typeof DeviceOrientationEvent==='undefined'){compass.disabled=true;compassStatus.textContent='Tento prohlížeč neposkytuje kompas. Mapu lze otáčet ručně.';}
 renderer.domElement.addEventListener('pointerdown',()=>{follow.checked=false;if(compassEnabled)stopCompass('Ruční otáčení · kompas je vypnutý.');});
 function suspend(){stopWatch();stopCompass('Kompas je vypnutý.');}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else startWatch();});window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',startWatch);
 function mark(){dot.hidden=!fix||!enabled||!inside(fix);if(dot.hidden)return;const p=new THREE.Vector3(fix.x,height(fix.x,fix.z)+3,fix.z).project(camera);dot.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(dot.hidden)return;const rect=renderer.domElement.getBoundingClientRect();dot.style.left=(p.x+1)*rect.width/2+'px';dot.style.top=(1-p.y)*rect.height/2+'px';}
 return {mark};
}
