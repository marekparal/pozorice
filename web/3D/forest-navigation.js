'use strict';
function createForestNavigation({ui,camera,controls,renderer,schedule,bounds,height,exaggerate}){
 const panel=document.createElement('div');panel.innerHTML='<button type="button" id="forestFull">⛶ Celá obrazovka</button><button type="button" id="forestWalk" aria-pressed="false">Chůze</button><label> Rychlost <select id="forestSpeed"><option value="3">3 m/s</option><option value="12" selected>12 m/s</option><option value="40">40 m/s</option></select></label><label> Převýšení <select id="forestHeight"><option value="1">1× skutečné</option><option value="2">2×</option><option value="3">3×</option><option value="5">5×</option></select></label><p class="forest-note">Chůze: W/S vpřed a vzad, A/D stranou, Shift 3× rychleji. Tažením myši nebo prstu se rozhlížejte, šipkami otáčejte. Esc ukončí chůzi. Převýšení je pouze vizuální simulace.</p>';
 ui.querySelector('h2').after(panel);
 const full=panel.querySelector('#forestFull'),walk=panel.querySelector('#forestWalk'),speed=panel.querySelector('#forestSpeed'),canvas=renderer.domElement;
 let active=false,yaw=0,pitch=0,raf=0,last=0,drag=null,saved;const keys=new Set(),oldNear=camera.near;
 canvas.tabIndex=0;
 function syncFull(){full.textContent=document.fullscreenElement?'⛶ Ukončit fullscreen':'⛶ Celá obrazovka';}
 full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{full.textContent='Fullscreen není dostupný';}};
 document.addEventListener('fullscreenchange',()=>{syncFull();window.dispatchEvent(new Event('resize'));});
 function look(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);schedule();}
 function clampPosition(){camera.position.x=Math.max(bounds.minX,Math.min(bounds.maxX,camera.position.x));camera.position.z=Math.max(bounds.minZ,Math.min(bounds.maxZ,camera.position.z));camera.position.y=height(camera.position.x,camera.position.z)+1.8;}
 function frame(time){if(!active)return;const dt=Math.min((time-last)/1000,.05);last=time;
  if(keys.has('ArrowLeft'))yaw+=dt;if(keys.has('ArrowRight'))yaw-=dt;
  pitch=Math.max(-1.35,Math.min(1.35,pitch+((keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0))*dt));
  let forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
  const length=Math.hypot(forward,side)||1,d=Number(speed.value)*(keys.has('ShiftLeft')||keys.has('ShiftRight')?3:1)*dt/length;
  camera.position.x+=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*d;camera.position.z+=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*d;
  clampPosition();look();raf=requestAnimationFrame(frame);
 }
 function stop(){if(!active)return;active=false;keys.clear();drag=null;cancelAnimationFrame(raf);walk.textContent='Chůze';walk.setAttribute('aria-pressed','false');camera.near=oldNear;camera.updateProjectionMatrix();
  camera.position.copy(saved.position);controls.target.copy(saved.target);controls.enabled=true;controls.update();schedule();}
 walk.onclick=()=>{if(active){stop();return;}const direction=camera.getWorldDirection(new THREE.Vector3());yaw=Math.atan2(-direction.x,-direction.z);pitch=0;
  saved={position:camera.position.clone(),target:controls.target.clone()};camera.position.x=controls.target.x;camera.position.z=controls.target.z;controls.enabled=false;camera.near=.2;camera.updateProjectionMatrix();active=true;clampPosition();look();walk.textContent='Ukončit chůzi';walk.setAttribute('aria-pressed','true');canvas.focus();last=performance.now();raf=requestAnimationFrame(frame);};
 window.addEventListener('keydown',e=>{if(!active)return;if(e.code==='Escape'){stop();return;}if(e.target.closest('input,select,button,textarea'))return;if(/^(Key[WASD]|Arrow(Left|Right|Up|Down)|Shift(Left|Right))$/.test(e.code)){e.preventDefault();keys.add(e.code);}});
 window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 canvas.addEventListener('pointerdown',e=>{if(!active)return;canvas.focus();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!active||drag?.id!==e.pointerId)return;yaw-=(e.clientX-drag.x)*.004;pitch=Math.max(-1.35,Math.min(1.35,pitch-(e.clientY-drag.y)*.004));drag.x=e.clientX;drag.y=e.clientY;look();});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>drag=null);
 panel.querySelector('#forestHeight').onchange=e=>{stop();exaggerate(Number(e.target.value));};
 function locate(x,z){
  if(active){camera.position.x=x;camera.position.z=z;clampPosition();look();return;}
  const target=new THREE.Vector3(x,height(x,z)+3,z),offset=camera.position.clone().sub(controls.target);
  offset.setLength(Math.min(350,Math.max(100,offset.length())));controls.target.copy(target);camera.position.copy(target).add(offset);controls.update();schedule();
 }
 function heading(value){
  yaw=value;
  if(active){look();return;}
  const offset=camera.position.clone().sub(controls.target),distance=Math.max(30,Math.hypot(offset.x,offset.z));
  camera.position.set(controls.target.x+Math.sin(yaw)*distance,camera.position.y,controls.target.z+Math.cos(yaw)*distance);controls.update();schedule();
 }
 return {stop,locate,heading};
}
