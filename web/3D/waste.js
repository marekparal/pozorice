'use strict';
function wastePlan(events, now=new Date()){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const tomorrow=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  const upcoming=events.filter(e=>e.date>=today).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const current=upcoming.filter(e=>e.date===today),next=upcoming.filter(e=>e.date===upcoming[0]?.date);
  return {today,tomorrow,upcoming,current,next};
}
if(typeof module==='object'&&module.exports)module.exports={wastePlan};
function createTownWaste({scene,camera,renderer,terrainHeight,schedule,fly,historical}){
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  const kinds={bio:['Bioodpad','#86603f'],paper:['Papír','#2465a9'],plastic:['Plast','#d2a81e'],mixed:['Směsný odpad','#525b61'],other:['Další svoz','#655685']};
  const dateKey=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  const display=d=>new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',day:'numeric',month:'long',year:'numeric'}).format(new Date(d+'T12:00:00Z'));
  const link=(text,url)=>{const a=make('a',text);a.href=url;a.target='_blank';a.rel='noopener';return a;};
  const panel=make('details');panel.id='wastePanel';panel.open=true;panel.append(make('summary','Svoz odpadu'));
  const status=make('p','Načítám kalendář…');status.setAttribute('role','status');
  const info=make('button','Termíny a pokyny'),preview=make('button','Ukázat symbol nejbližšího svozu');info.type=preview.type='button';preview.hidden=true;
  const note=make('p','Komunitní kalendář · termíny bez hodiny příjezdu. Vůz je pouze symbol svozu.','hint');panel.append(status,info,preview,note);document.querySelector('#toolsContent').prepend(panel);
  const dialog=make('dialog',undefined,'service-dialog');dialog.setAttribute('aria-labelledby','wasteTitle');const title=make('h2','Kalendář svozu odpadu');title.id='wasteTitle';const close=make('button','×','service-close');close.type='button';close.setAttribute('aria-label','Zavřít svozy');const content=make('div');dialog.append(close,title,content);document.body.append(dialog);
  let state=null,shown=[],demo=false,lastFetch=0,pending=false,focus=null;
  close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>focus?.focus());
  function fill(){content.replaceChildren();content.append(make('p','Termíny z veřejného komunitního kalendáře „Pozořice – svoz odpadů“. Jde o neoficiální přepis rozpisu městyse; změny a další roky doplňuje správce ručně.'));
    content.append(make('p','Nádobu připravte podle pokynů obce. Kalendář neuvádí hodinu příjezdu, trasu vozu ani potvrzení, že byl odpad odvezen.'));
    if(state?.status==='stale')content.append(make('p','Aktualizace selhala; následují poslední uložené termíny. Ověřte je ve zdroji.'));
    const upcoming=(state?.events||[]).filter(e=>e.date>=dateKey(new Date()));
    if(!upcoming.length)content.append(make('p',state?.status==='unavailable'?'Kalendář se nepodařilo načíst. Použijte odkaz na zdroj.':'Žádné další termíny nejsou v kalendáři uvedeny. Neznamená to, že svoz neprobíhá.'));
    const list=make('ul');for(const e of upcoming.slice(0,16)){const li=make('li',display(e.date)+' · '+e.title);li.style.borderLeft='4px solid '+kinds[e.kind||'other'][1];li.style.padding='6px 10px';list.append(li);}content.append(list);
    const all=state?.events||[];if(all.length)content.append(make('p','Poslední uvedený termín: '+display(all[all.length-1].date)+'. Další termíny se neodhadují.','hint'));
    if(state?.updatedAt)content.append(make('p','Kalendář stažen '+new Intl.DateTimeFormat('cs-CZ',{timeZone:'Europe/Prague',dateStyle:'short',timeStyle:'short'}).format(new Date(state.updatedAt*1000))+'.','hint'));
    content.append(link('Otevřít Google kalendář ↗','https://calendar.google.com/calendar/embed?src=d03d6b9156098999557aa133ca0a392c0d04aeaa2ff08257c3525ddc2b4499e4%40group.calendar.google.com&ctz=Europe%2FPrague'),make('br'),link('Rozpis a pokyny městyse Pozořice ↗','https://pozorice.cz/default/default/9268_kalendar-svozu-odpadu-v-mestysi'));
  }
  function open(){focus=document.activeElement;fill();dialog.showModal();}info.onclick=open;
  // Parked symbol at the centre, never a claim of a real route or vehicle location.
  const truck=new THREE.Group(),paint=new THREE.MeshLambertMaterial({color:0x86603f});
  const body=new THREE.Mesh(new THREE.BoxGeometry(3,3,6),paint);body.position.set(0,2.3,1);truck.add(body);
  const cab=new THREE.Mesh(new THREE.BoxGeometry(3,2.7,2.6),new THREE.MeshLambertMaterial({color:0xf1f0df}));cab.position.set(0,2.1,-3.2);truck.add(cab);
  const glass=new THREE.Mesh(new THREE.BoxGeometry(2.5,1,2.65),new THREE.MeshLambertMaterial({color:0x395361}));glass.position.set(0,2.7,-3.2);truck.add(glass);
  for(const x of [-1.5,1.5])for(const z of [-3,2.5]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,.4,8),new THREE.MeshLambertMaterial({color:0x242729}));m.rotation.z=Math.PI/2;m.position.set(x,.65,z);truck.add(m);}truck.visible=false;scene.add(truck);
  const marker=make('button',undefined,'service-marker');marker.type='button';marker.hidden=true;marker.onclick=open;renderer.domElement.parentElement.append(marker);
  const point={x:-240,z:215};
  function refresh(){if(document.hidden)return;if(state?.updatedAt&&Date.now()/1000-state.updatedAt>3024000)state={...state,status:'unavailable',events:[]};const {today,tomorrow,upcoming,current}=wastePlan(state?.events||[]);shown=current.length?current:(demo&&upcoming.length?upcoming.filter(e=>e.date===upcoming[0].date):[]);
    const next=current.length?current:upcoming.filter(e=>e.date===upcoming[0]?.date);
    status.textContent=!state?'Načítám kalendář…':state.status==='unavailable'?'Kalendář nyní není dostupný.':!next.length?'Další svoz zatím není v kalendáři.':(next[0].date===today?'Dnes':next[0].date===tomorrow?'Zítra':display(next[0].date))+' · '+next.map(e=>kinds[e.kind||'other'][0]).join(' + ')+(state.status==='stale'?' · starší data, ověřit':'');
    preview.hidden=!upcoming.length||!!current.length;preview.textContent=demo?'Skrýt ukázku vozu':'Ukázat symbol nejbližšího svozu';preview.setAttribute('aria-pressed',String(demo));
    if(shown.length){const color=kinds[shown[0].kind||'other'][1];paint.color.set(color);marker.style.borderColor=color;marker.textContent=(current.length?'Dnešní svoz · ':'Ukázka · ')+shown.map(e=>kinds[e.kind||'other'][0]).join(' + ');marker.title='Symbol svozu, nikoli skutečná poloha vozu';}schedule();
  }
  preview.onclick=()=>{demo=!demo;refresh();if(demo)fly(new THREE.Vector3(point.x,terrainHeight(point.x,point.z)+3,point.z),new THREE.Vector3(45,75,95));};
  async function load(){if(document.hidden||pending||Date.now()-lastFetch<21600000)return;pending=true;lastFetch=Date.now();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const r=await fetch('../data/waste.json',{signal:controller.signal});if(!r.ok)throw Error('calendar');const s=await r.json();if(!Array.isArray(s.events))throw Error('events');state=s;}catch{state=state?{...state,status:'stale'}:{status:'unavailable',events:[]};lastFetch=Date.now()-21600000+900000;}finally{clearTimeout(timer);pending=false;refresh();}}
  function mark(viewport){truck.visible=!!shown.length&&!historical();marker.hidden=!truck.visible;if(!truck.visible)return;truck.position.set(point.x,terrainHeight(point.x,point.z),point.z);const p=new THREE.Vector3(point.x,truck.position.y+8,point.z).project(camera);marker.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(marker.hidden)return;const w=viewport.width,h=viewport.height,width=Math.min(220,w-16);marker.style.width=width+'px';marker.style.left=Math.max(8,Math.min(w-width-8,(p.x+1)*w/2-width/2))+'px';marker.style.top=Math.max(8,Math.min(h-48,(1-p.y)*h/2))+'px';}
  load().then(()=>{if(new URLSearchParams(location.search).get('panel')==='svoz'){document.querySelector('#toolsDisclosure').open=true;open();}});setInterval(()=>{if(!document.hidden){refresh();load();}},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();load();}});return {mark};
}
