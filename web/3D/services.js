'use strict';
function createTownServices({camera,renderer,models,terrainHeight,schedule,fly,historical}){
  const H=TownServiceHours,el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const panel=el('details',undefined,'services-panel');panel.open=true;panel.id='servicesPanel';panel.append(el('summary','Služby v obci'));
  const toggle=el('input');toggle.type='checkbox';toggle.checked=false;toggle.id='servicesVisible';const label=el('label',' Značky služeb v mapě');label.prepend(toggle);panel.append(label);
  const note=el('p','Stav podle zveřejněného rozpisu a dnešního času v Pozořicích. Mimořádné změny nemusí být zachyceny.','hint');panel.append(note);
  const filter=el('select');filter.setAttribute('aria-label','Kategorie služeb');for(const c of ['Vše','Lékaři','Obchody','Lékárna','Pošta','Knihovna','Restaurace']){const o=el('option',c);o.value=c;filter.append(o);}panel.append(filter);
  const list=el('div',undefined,'services-list');list.textContent='Načítám kontakty…';panel.append(list);document.querySelector('#toolsContent').prepend(panel);
  const dialog=el('dialog',undefined,'service-dialog');dialog.id='serviceDialog';dialog.setAttribute('aria-labelledby','serviceTitle');
  const close=el('button','×','service-close');close.type='button';close.setAttribute('aria-label','Zavřít kontakty');
  const title=el('h2');title.id='serviceTitle';const address=el('p'),content=el('div');dialog.append(close,title,address,content);document.body.append(dialog);
  let data=null,groups=[],selected=null,returnFocus=null,lastMinute='';const states=new Map();
  close.onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{selected=null;returnFocus?.focus();});
  function link(text,url){const a=el('a',text);a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener';}return a;}
  function badge(s){const b=el('span',s.label,'service-state');b.dataset.state=s.state;return b;}
  function card(item){
    const section=el('section',undefined,'service-info'),s=states.get(item.id);section.id='service-'+item.id;
    section.append(el('h3',item.name),badge(s),el('p',s.detail,'service-detail'));
    if(item.category==='Lékaři')section.append(el('p','Ordinační doba podle rozpisu; přijetí a termín potvrzuje ordinace.','hint'));
    const contacts=el('div',undefined,'service-contacts');for(const phone of item.phones||[])contacts.append(link('☎ '+phone.replace(/^(\+420)(\d{3})(\d{3})(\d{3})$/,'$1 $2 $3 $4'),'tel:'+phone));if(item.email)contacts.append(link(item.email,'mailto:'+item.email));section.append(contacts);
    const table=el('table');table.append(el('caption','Pravidelná otevírací / ordinační doba'));
    item.week.forEach((rows,i)=>{const tr=el('tr'),th=el('th',H.days[i]);th.scope='row';const td=el('td',rows===null?'Ověřit':rows.length?rows.map(r=>r[0]+'–'+r[1]+(r[2]?' · '+r[2]:'')).join('\n'):'Zavřeno');tr.append(th,td);if(i===H.local(new Date()).weekday)tr.className='service-today';table.append(tr);});section.append(table);
    if(item.note)section.append(el('p',item.note,'service-note'));
    const checked=el('p','Zdroje zkontrolovány '+item.checked.split('-').reverse().join('.')+' · výjimky ověřte u provozovatele.','hint');section.append(checked);
    const sources=el('div',undefined,'service-sources');for(const src of item.sources)sources.append(link(src.label+' ↗',src.url));section.append(sources);return section;
  }
  function fillDialog(){if(!selected)return;title.textContent=selected.group.name;address.textContent=selected.group.address;content.replaceChildren(...selected.items.map(card));}
  function open(group,itemId){returnFocus=document.activeElement;selected={group,items:itemId?group.items.filter(i=>i.id===itemId):group.items};fillDialog();if(!dialog.open)dialog.showModal();}
  function refresh(rebuild=false){if(!data||document.hidden)return;for(const item of data.items)states.set(item.id,H.status(item,new Date(),data.maxAgeDays));
    if(!list.querySelector('.service-list-item'))rebuild=true;
    if(rebuild)list.replaceChildren();for(const group of groups){const items=group.items.filter(i=>filter.value==='Vše'||i.category===filter.value);group.filtered=items;
      if(rebuild)for(const item of items){const b=el('button',undefined,'service-list-item');b.type='button';b.dataset.service=item.id;b.append(el('span',item.name),badge(states.get(item.id)));b.onclick=()=>{open(group,item.id);if(group.model)fly(new THREE.Vector3(group.model.x,terrainHeight(group.model.x,group.model.z)+4,group.model.z),new THREE.Vector3(65,140,160));};list.append(b);}
      const count=items.filter(i=>states.get(i.id).state==='open').length,unknown=items.some(i=>states.get(i.id).state==='unknown');const state=count?'open':unknown?'unknown':'closed';group.marker.dataset.state=state;group.marker.textContent=group.name+' · '+(count?(items.length===1?'otevřeno':count+'/'+items.length+' otevřeno'):unknown?'ověřit':'zavřeno');
    }
    for(const b of list.querySelectorAll('[data-service]')){const s=states.get(b.dataset.service),badge=b.querySelector('.service-state');badge.textContent=s.label;badge.dataset.state=s.state;}
    if(selected)for(const item of selected.items){const section=document.getElementById('service-'+item.id),s=states.get(item.id),badge=section.querySelector('.service-state');badge.textContent=s.label;badge.dataset.state=s.state;section.querySelector('.service-detail').textContent=s.detail;section.querySelectorAll('tr').forEach((tr,i)=>tr.classList.toggle('service-today',i===H.local(new Date()).weekday));}
    schedule();
  }
  function mark(viewport){const used=[],w=viewport.width,h=viewport.height;
    for(const g of groups){const m=g.model,b=g.marker;b.hidden=!toggle.checked||historical()||!g.filtered.length||!m;if(b.hidden)continue;
      const p=new THREE.Vector3(m.x,terrainHeight(m.x,m.z)+16,m.z).project(camera);b.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(b.hidden)continue;
      const width=Math.min(220,w-16),x=Math.max(8,Math.min(w-width-8,(p.x+1)*w/2-width/2));let y=(1-p.y)*h/2;
      for(let attempt=0;attempt<groups.length&&used.some(r=>Math.abs(y-r.y)<36&&x<r.x+width&&x+width>r.x);attempt++)y+=37;
      if(y>h-48){b.hidden=true;continue;}used.push({x,y});b.style.left=x+'px';b.style.top=y+'px';b.style.width=width+'px';
    }
  }
  toggle.onchange=schedule;filter.onchange=()=>refresh(true);
  fetch('services.json?v=1').then(r=>{if(!r.ok)throw Error('services');return r.json();}).then(value=>{data=value;
    groups=data.groups.map(g=>{const marker=el('button',undefined,'service-marker');marker.type='button';marker.hidden=true;renderer.domElement.parentElement.append(marker);const group={...g,marker,model:models.find(m=>m.id===g.building),items:data.items.filter(i=>i.group===g.id),filtered:[]};marker.onclick=()=>open(group);return group;});refresh(true);
  }).catch(()=>{list.textContent='Kontakty se nepodařilo načíst. Obnovte stránku.';});
  // Local status calculation only. No polling of providers or extra requests per visitor.
  const timer=setInterval(()=>{const now=Math.floor(Date.now()/30000);if(!document.hidden&&now!==lastMinute){lastMinute=now;refresh();}},30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  return {mark};
}
