'use strict';
function createTownLive({scene,camera,controls,sun,ambient,terrainHeight,schedule,materials}){
  const T=THREE,C=TownLiveCore,$=id=>document.getElementById(id);
  const panel=document.createElement('details');panel.id='livePanel';panel.open=true;
  panel.innerHTML=`<summary>Živé Pozořice</summary><label><input id="liveLight" type="checkbox" checked> Denní a noční světlo</label><label for="lightPreview">Světlo</label><select id="lightPreview"><option value="auto">Podle aktuálního času</option><option value="night">Ukázka noci</option><option value="day">Ukázka dne</option></select><p class="hint">Ukázka mění jen světlo; hodiny a živá data zůstávají aktuální.</p><p id="liveClock"></p><p><canvas id="liveMoon" width="40" height="40" aria-label="Aktuální fáze Měsíce"></canvas><span id="liveSky"></span></p><label><input id="liveWeather" type="checkbox" checked> Počasí v krajině</label><p id="liveWeatherStatus" role="status">Načítám počasí…</p><label><input id="liveBus" type="checkbox" checked> Autobusy · živé polohy</label><p id="liveBusStatus" role="status">Připojuji živé polohy…</p><p class="busLegend"><span style="color:#a67c16">● GPS</span> · <span style="color:#176db2">● Odhad podle JŘ</span> · <span style="color:#626c7b">● Poslední poloha</span></p><p class="hint">Autobusy vycházejí z hlášených GPS poloh. Mezi GPS snímky se poloha odhaduje podle trasy a jízdního řádu posunutého o hlášené zpoždění. Modrá označuje odhad, žlutá čerstvou GPS a šedá poslední polohu bez spolehlivého odhadu. Odhad pokračuje mezi aktualizacemi GPS, dokud je autobus na dostupné trase a v plánku; po 15 minutách bez GPS vozidlo zmizí. První odběr dat spustí aplikace sama. Čas a počasí jsou dnešní i při prohlížení historické zástavby.</p><details><summary>Zdroje</summary><p><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · model počasí, nikoli místní měření; obnova po 15 minutách. <a href="https://gis.brno.cz/ags4/rest/services/Kordis_stream/StreamServer">Polohy IDS JMK / KORDIS · město Brno</a> · nové polohy přibližně po 5 minutách, kontrola cache po 30 sekundách. Odhad trasy: <a href="https://kordis-jmk.cz/gtfs/gtfs.zip">jízdní řády IDS JMK</a>, OpenStreetMap / OSRM; průběh silnice je orientační. Astronomie: SunCalc. Symboly oblohy a autobusy jsou pro čitelnost zvětšené.</p></details>`;
  $('toolsContent').prepend(panel);
  const projection='+proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813975277778 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=589,76,480,0,0,0,0 +units=m +no_defs';
  const project=ll=>{const [e,n]=proj4('EPSG:4326',projection,ll);return new T.Vector3(e+584642.312524671,0,-1160420.9314414328-n);};
  const lat=49.2095,lon=16.7906,origin=project([lon,lat]);
  const north=project([lon,lat+.001]).sub(origin).normalize(),east=new T.Vector3(-north.z,0,north.x);
  function direction(p){return north.clone().multiplyScalar(-Math.cos(p.azimuth)*Math.cos(p.altitude)).addScaledVector(east,-Math.sin(p.azimuth)*Math.cos(p.altitude)).add(new T.Vector3(0,Math.sin(p.altitude),0));}
  const solar=new T.Mesh(new T.SphereGeometry(44,16,10),new T.MeshBasicMaterial({color:0xffe6a1,depthWrite:false}));scene.add(solar);
  const moonMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{light:{value:new T.Vector3()}},vertexShader:'varying vec2 v; void main(){v=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 v; uniform vec3 light; void main(){float r=dot(v,v);if(r>1.0)discard;vec3 n=vec3(v,sqrt(1.0-r));float b=0.06+0.94*max(0.0,dot(n,light));gl_FragColor=vec4(vec3(0.90,0.92,1.0)*b,1.0);}'});
  const moon=new T.Mesh(new T.PlaneGeometry(100,100),moonMaterial);scene.add(moon);
  const rainPositions=new Float32Array(300*3);for(let i=0;i<rainPositions.length;i+=3){rainPositions[i]=(Math.random()-.5)*1500;rainPositions[i+1]=Math.random()*700;rainPositions[i+2]=(Math.random()-.5)*1500;}
  const rainGeometry=new T.BufferGeometry();rainGeometry.setAttribute('position',new T.BufferAttribute(rainPositions,3));
  const rain=new T.Points(rainGeometry,new T.PointsMaterial({color:0xc9e2ed,size:3,transparent:true,opacity:.6,depthWrite:false}));rain.visible=false;scene.add(rain);
  let weather=null,weatherError=false,transit=null,transitError=false,disposed=false,controller=null,weatherPending=false;
  const buses=new Map(),tracks=new Map(),baseColors=materials.map(m=>m.color.clone());
  const weatherTime=new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',hour:'2-digit',minute:'2-digit'}),skyColor=new T.Color(),nightSky=new T.Color(0x28364e),daySky=new T.Color(0xbad6e8),cloudSky=new T.Color(0x8b969f),defaultSky=new T.Color(0xd9e3df),white=new T.Color(0xffffff),defaultSun=new T.Vector3(-2,4,-3),skyFog=new T.Fog(0,2200,13000),headingScratch=new T.Vector3();
  let previousWeather='',weatherKey='',weatherLabel='';
  let astro=null,lastAstro=0,lastFrame=0,previousActive='',predictor=null;
  function refreshSky(now){
    if(now-lastAstro<10000&&astro)return;lastAstro=now;
    const date=new Date(now),sp=SunCalc.getPosition(date,lat,lon),mp=SunCalc.getMoonPosition(date,lat,lon),il=SunCalc.getMoonIllumination(date);
    astro={sp,mp,il,sd:direction(sp),md:direction(mp)};
    const ctx=$('liveMoon').getContext('2d'),img=ctx.createImageData(40,40),a=il.angle-mp.parallacticAngle,sz=2*il.fraction-1,side=Math.sqrt(Math.max(0,1-sz*sz));
    for(let y=0;y<40;y++)for(let x=0;x<40;x++){const nx=(x-19.5)/19,ny=(19.5-y)/19,r=nx*nx+ny*ny;if(r>1)continue;const b=.08+.92*Math.max(0,nx*Math.sin(a)*side+ny*Math.cos(a)*side+Math.sqrt(1-r)*sz),i=4*(y*40+x);img.data[i]=225*b;img.data[i+1]=232*b;img.data[i+2]=255*b;img.data[i+3]=255;}ctx.putImageData(img,0,0);

    $('liveClock').textContent=new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',dateStyle:'medium',timeStyle:'short'}).format(date)+' · Pozořice';
    $('liveSky').textContent=`Slunce ${sp.altitude>0?'nad':'pod'} obzorem · Měsíc ${Math.round(il.fraction*100)} % osvětlený, ${il.phase<.5?'dorůstá':'ubývá'}${mp.altitude<0?' · pod obzorem':''}`;
  }
  function busMesh(){
    const group=new T.Group();
    const body=new T.Mesh(new T.BoxGeometry(3,3,11),new T.MeshLambertMaterial({color:0xeab742}));body.position.y=2.2;group.add(body);
    const windows=new T.Mesh(new T.BoxGeometry(3.05,1.2,8.7),new T.MeshLambertMaterial({color:0x334c64}));windows.position.y=2.8;group.add(windows);
    for(const x of [-1.6,1.6])for(const z of [-3.5,3.5]){const wheel=new T.Mesh(new T.CylinderGeometry(.7,.7,.3,8),new T.MeshLambertMaterial({color:0x20252a}));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.7,z);group.add(wheel);}
    scene.add(group);return group;
  }
  fetch('transit.json?v=2').then(r=>{if(!r.ok)throw Error('timetable');return r.json();}).then(data=>{
    predictor=TownTransitPrediction.create(data,ll=>{const p=project(ll);return [p.x,p.z];});
    for(const track of tracks.values())track.prediction=predictor.match(track);schedule();
  }).catch(()=>{predictor=null;schedule();});
  const transitClient=TownTransitClient.create({enabled:()=>window.POZORICE_WEB?.php===true&&$('liveBus').checked,onError(){transitError=true;schedule();},onData(data){
    const now=Date.now(),ids=new Set();transit={...data,received:now};transitError=false;
    for(const v of data.vehicles){
      if(!v||typeof v.id!=='string'||![v.lat,v.lon,v.updatedAt,v.bearing].every(Number.isFinite))continue;
      const age=data.serverTime-v.updatedAt;if(age< -30||age>=900)continue;
      const to=project([v.lon,v.lat]); // An older GPS outside the plan may now extrapolate into view.
      ids.add(v.id);const old=tracks.get(v.id);
      if(old&&(v.updatedAt<old.updatedAt||v.updatedAt===old.updatedAt&&v.delaySeconds===old.delaySeconds&&v.routeId===old.routeId&&v.lastStopId===old.lastStopId&&v.lat===old.lat&&v.lon===old.lon))continue;
      tracks.set(v.id,{...v,to,ageAtReceipt:age,receipt:now,prediction:predictor?.match(v)||null});
    }
    for(const id of tracks.keys())if(!ids.has(id))tracks.delete(id);schedule();
  }});
  function frame(){
    const now=Date.now();refreshSky(now);
    const {sp,mp,il,sd,md}=astro,enabled=$('liveLight').checked;
    const fresh=weather&&now-weather.time*1000<90*60000&&now-weather.time*1000>=-15*60000;
    const w=$('liveWeather').checked&&fresh?weather:null,cloud=w?w.cloud_cover/100:0;
    const preview=$('lightPreview').value;const daylight=preview==='night'?0:preview==='day'?1:Math.max(0,Math.min(1,(sp.altitude+.12)/.4));
    // Readable miniature-style night: cool fill, independent of the actual Moon.
    ambient.intensity=enabled?.48+daylight*.25:.73;
    ambient.color.set(enabled?0xc7d7ef:0xffffff);if(enabled)ambient.color.lerp(white,daylight);
    sun.intensity=enabled?(preview==='night'?0:preview==='day'?.8:Math.max(0,Math.sin(sp.altitude)))*.75*(1-cloud*.8):.52;
    sun.position.copy(enabled&&preview==='auto'?sd:defaultSun);
    const sky=skyColor.copy(nightSky).lerp(daySky,daylight);sky.lerp(cloudSky,cloud*.65*daylight);
    scene.background.copy(enabled?sky:defaultSky);
    if(w){skyFog.color.copy(scene.background);skyFog.near=w.weather_code===45||w.weather_code===48?300:2200;skyFog.far=w.weather_code===45||w.weather_code===48?3800:13000;}scene.fog=w?skyFog:null;
    for(let i=0;i<materials.length;i++)materials[i].color.copy(baseColors[i]).multiplyScalar(enabled?.72+.28*daylight:1);
    solar.visible=enabled&&preview==='auto'&&sp.altitude>0&&cloud<.95;moon.visible=enabled&&preview==='auto'&&mp.altitude>0&&cloud<.95;
    solar.position.copy(camera.position).addScaledVector(sd,6500);moon.position.copy(camera.position).addScaledVector(md,6400);moon.quaternion.copy(camera.quaternion);
    const angle=il.angle-mp.parallacticAngle,side=Math.sqrt(Math.max(0,1-(2*il.fraction-1)**2));moonMaterial.uniforms.light.value.set(Math.sin(angle)*side,Math.cos(angle)*side,2*il.fraction-1);
    rain.visible=!!w&&w.precipitation>0;
    const dt=Math.min(.25,(now-lastFrame)/1000||0);lastFrame=now;
    if(rain.visible){rain.position.copy(controls.target);const snow=[71,73,75,77,85,86].includes(w.weather_code);rain.material.size=snow?5:2;for(let i=1;i<rainPositions.length;i+=3)rainPositions[i]=(rainPositions[i]-dt*(snow?12:100)+700)%700;rainGeometry.attributes.position.needsUpdate=true;}
    if(weather){const key=weather.time+':'+fresh+':'+weatherError;if(key!==weatherKey){weatherKey=key;weatherLabel=fresh?`${C.weather(weather.weather_code)} · ${weather.temperature_2m.toFixed(1)} °C · vítr ${weather.wind_speed_10m} km/h · ${weather.precipitation} mm · data ${weatherTime.format(new Date(weather.time*1000))}${weatherError?' · obnova selhala':''}`:'Počasí je zastaralé; vliv na krajinu vypnut.';}if(weatherLabel!==previousWeather){$('liveWeatherStatus').textContent=weatherLabel;previousWeather=weatherLabel;}}
    const ids=new Set(),lines=new Set();let staleCount=0,predictedCount=0,endedCount=0;
    if($('liveBus').checked)for(const [id,track] of tracks){
      const age=track.ageAtReceipt+(now-track.receipt)/1000;if(age>=900)continue;
      const estimate=predictor?.position(track.prediction,track.updatedAt+age);if(estimate?.ended){endedCount++;continue;}
      const point=estimate?new T.Vector3(estimate.point[0],0,estimate.point[1]):track.to,bearing=track.bearing*Math.PI/180;
      if(point.x< -2199||point.x>2600||Math.abs(point.z)>1699)continue;
      const heading=headingScratch.copy(north).multiplyScalar(Math.cos(bearing)).addScaledVector(east,Math.sin(bearing));
      ids.add(id);lines.add(track.line+(Number.isFinite(track.delaySeconds)?' ('+(track.delaySeconds>=0?'+':'')+(track.delaySeconds/60).toLocaleString('cs-CZ',{maximumFractionDigits:1})+' min)':''));let bus=buses.get(id);if(!bus){bus=busMesh();buses.set(id,bus);}
      bus.position.set(point.x,terrainHeight(point.x,point.z),point.z);bus.rotation.y=estimate?.angle??Math.atan2(heading.x,heading.z);bus.visible=true;
      const predicted=estimate?.mode==='predicted',stale=estimate?.mode==='stale'||!estimate&&age>5;if(stale)staleCount++;if(predicted)predictedCount++;bus.children[0].material.color.set(stale?0x939aa6:predicted?0x54a8ef:0xeab742);
      bus.scale.setScalar(Math.max(1,Math.min(3,camera.position.distanceTo(controls.target)/500)));
    }
    for(const [id,bus] of buses)if(!ids.has(id)){scene.remove(bus);bus.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});buses.delete(id);}
    const feedOld=!transit||transit.status!=='live'||(now-transit.received)/1000+transit.serverTime-transit.receivedAt>360;
    const label=!$('liveBus').checked?'Autobusy vypnuty.':ids.size?`${ids.size} autobus(y) · linky ${[...lines].join(', ')} · snímek ${weatherTime.format(new Date(transit.receivedAt*1000))}${predictedCount?' · odhad podle JŘ: '+predictedCount:''}${staleCount?' · starší polohy / bez odhadu: '+staleCount:''}${transitError||feedOld?' · obnovuji GPS':''}`:endedCount?'Spoje podle odhadu opustily dostupnou trasu. Obnovuji GPS.':transitError?'Spojení s polohami vypadlo. Další pokus proběhne automaticky.':!transit?.receivedAt?'Načítám první GPS polohy…':feedOld?'Obnovuji GPS; v plánku teď není dostupná poloha ani platný odhad.':'V okolí právě není hlášen žádný autobus.';
    if(label!==previousActive){$('liveBusStatus').textContent=label;previousActive=label;}
    return enabled?1-daylight:0;
  }

  async function fetchWeather(){
    if(document.hidden||disposed||weatherPending)return;weatherPending=true;controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
    try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=49.2095&longitude=16.7906&current=temperature_2m,precipitation,weather_code,cloud_cover,wind_speed_10m&timeformat=unixtime',{signal:controller.signal});if(!r.ok)throw Error(r.status);const d=(await r.json()).current;if(!d||!['time','temperature_2m','precipitation','weather_code','cloud_cover','wind_speed_10m'].every(k=>Number.isFinite(d[k])))throw Error('data');weather=d;weatherError=false;}
    catch(e){weatherError=true;if(!weather)$('liveWeatherStatus').textContent='Počasí není dostupné. Další pokus za 15 minut.';}
    finally{clearTimeout(timer);weatherPending=false;if(!disposed)schedule();}
  }
  panel.addEventListener('change',()=>{lastAstro=0;transitClient.refresh();schedule();});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let lastTick=0;
  const tick=setInterval(()=>{if(!document.hidden&&(buses.size||rain.visible||Date.now()-lastTick>=10000)){lastTick=Date.now();schedule();}},reduced.matches?1000:200);
  const weatherTick=setInterval(fetchWeather,15*60000);
  const visibility=()=>{if(!document.hidden){lastAstro=0;fetchWeather();schedule();}};document.addEventListener('visibilitychange',visibility);
  addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;transitClient.stop();clearInterval(tick);clearInterval(weatherTick);controller?.abort();document.removeEventListener('visibilitychange',visibility);},{once:true});
  fetchWeather();return {frame};
}
