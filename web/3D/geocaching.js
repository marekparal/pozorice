'use strict';
function createTownGeocaching({camera,renderer,models,terrainHeight,schedule,fly,historical}){
 const S=TownGeocachingStats,date=s=>s?s.split('-').reverse().join('. '):'Nezjištěno';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const panel=el('details',undefined,'services-panel');panel.id='geocachingPanel';panel.append(el('summary','Geocaching'));
 function checkbox(id,text,checked){const label=el('label'),input=el('input');input.type='checkbox';input.id=id;input.checked=checked;label.append(input,document.createTextNode(text));panel.append(label);return input;}
 const toggle=checkbox('geocachingVisible','Lokace geocachingu v mapě',true),archive=checkbox('geocachingArchived','Včetně archivovaných keší',false);
 panel.append(el('p','Výběr míst v okolí. Přerušovaný okraj značí orientační lokalitu, ne úkryt. Přesné souřadnice a aktuální dostupnost ověřte v listingu.','hint'));
 const modeLabel=el('label','Porovnat a seřadit podle'),mode=el('select');mode.id='geocachingMetric';modeLabel.htmlFor=mode.id;for(const [value,text] of [['found','Nálezové zápisy celkem'],['age','Stáří od založení']]){const option=el('option',text);option.value=value;mode.append(option);}panel.append(modeLabel,mode);
 const summary=el('p',undefined,'hint');summary.id='geocachingSummary';summary.setAttribute('aria-live','polite');panel.append(summary);
 panel.append(el('p','Počet zápisů není počet návštěvníků. Prověřeny i další veřejné zdroje: poslední nález a roční frekvence nejsou potvrzené. Jednotlivé historické doklady najdete v detailu.','hint'));
 const research=TownGeocachingData.logResearch,related=el('details');related.append(el('summary','Další místní GPS hra'));const relatedLink=el('a',research.related.name+' ↗');relatedLink.href=research.related.url;relatedLink.target='_blank';relatedLink.rel='noopener';related.append(relatedLink,el('p',research.related.description,'hint'));panel.append(related);
 const help=el('details'),helpTitle=el('summary','Jak se tady hraje');help.append(helpTitle,el('p','Tradiční keš: najdete schránku a podepíšete logbook. Multikeš: na zastaveních získáte údaje k výpočtu finálního úkrytu. Mystery: nejprve vyřešíte zadání. EarthCache: poznáváte místo a autorovi posíláte odpovědi; schránka není. Nález či splnění pak zaznamenáte na Geocaching.com.','hint'));panel.append(help);
 const list=el('div',undefined,'services-list');panel.append(list);document.getElementById('toolsContent').prepend(panel);
 const dialog=el('dialog',undefined,'service-dialog');dialog.id='geocachingDialog';dialog.setAttribute('aria-labelledby','geocachingTitle');
 const close=el('button','×','service-close');close.type='button';close.setAttribute('aria-label','Zavřít detail keše');
 const title=el('h2');title.id='geocachingTitle';const detail=el('div');dialog.append(close,title,detail);document.body.append(dialog);let returnFocus;
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>returnFocus?.focus());
 const projection='+proj=krovak +lat_0=49.5 +lon_0=24.83333333333333 +alpha=30.28813975277778 +k=0.9999 +x_0=0 +y_0=0 +ellps=bessel +towgs84=589,76,480,0,0,0,0 +units=m +no_defs';
 const entries=TownGeocachingData.items.map(item=>{
  let x,z;if(item.building){const m=models.find(m=>m.id===item.building);if(m){x=m.x;z=m.z;}}
  else{const [e,n]=item.kind==='start'?proj4('EPSG:4326',projection,[item.lon,item.lat]):[item.east,item.north];x=e+584642.312524671;z=-1160420.9314414328-n;}
  const marker=el('button',undefined,'geocaching-marker');marker.type='button';marker.hidden=true;marker.dataset.kind=item.kind;marker.dataset.cache=item.id;marker.textContent='◇ '+item.name+(item.kind==='area'?' · okolí':' · start');marker.onclick=()=>open(item);renderer.domElement.parentElement.append(marker);
  return {...item,x,z,marker};
 });
 function open(item){returnFocus=document.activeElement;title.textContent=item.name;detail.replaceChildren(el('p',item.id+' · '+item.type+' · '+(item.archived?'Archivovaná':'Dostupnost ověřte v listingu')),el('p',item.note));
  detail.append(el('h3','Jak se hraje'),el('p',item.play));
  const metrics=el('dl',undefined,'geocaching-stats');
  for(const [label,value] of [['Založena (datum v listingu)',date(item.hidden)],['Stáří k datu kontroly',S.age(item)],['Obtížnost / terén',item.difficulty+' / 5 · '+item.terrain+' / 5'],['Nálezové zápisy (Found it)',S.found(item)],['Zápisy Nenalezeno (DNF)',S.number(item.stats.dnf)],['Všechny zápisy včetně poznámek a údržby',S.number(item.stats.allLogs)],['Poslední nález',date(item.stats.lastFound)],['Nálezy za posledních 12 měsíců',S.number(item.stats.foundLastYear)]])metrics.append(el('dt',label),el('dd',value));
  detail.append(el('h3','Stáří a zaznamenaná aktivita'),metrics,el('p','Souhrnné počty za celou historii keše, nikoli unikátní hráči ani měřené návštěvy. Nula DNF znamená žádný evidovaný zápis o nenalezení, nikoli důkaz, že nikdo neodešel bez nálezu. Nezjištěno neznamená nula.','hint'));
  if(item.archived)detail.append(el('p','Historické nálezy archivované keše nejsou známkou současné dostupnosti. Datum archivace a délka aktivního provozu nejsou ověřeny.','service-note'));
  const evidence=el('section');evidence.id='geocachingEvidence';evidence.append(el('h3','Co se podařilo dohledat'),el('p','Sledovaný rok: '+date(research.periodStart)+'–'+date(research.periodEnd)+'. Pokrytí historie je neúplné.','hint'));
  for(const record of item.stats.evidence||[]){const p=el('p');p.append(el('strong',date(record.date)+' · '+record.label),el('br'),document.createTextNode(record.note));const link=el('a','Zdroj dokladu ↗');link.href=record.url;link.target='_blank';link.rel='noopener';p.append(el('br'),link);evidence.append(p);}
  if(!item.stats.evidence?.length)evidence.append(el('p','V prověřených veřejných zdrojích nebyl nalezen ověřitelný datovaný doklad pro tuto keš. Neznamená to, že keš nebyla navštívena.'));
  evidence.append(el('p',research.note,'hint'));detail.append(evidence);
  if(item.kind==='start')detail.append(el('p','Výchozí bod: '+item.lat.toFixed(6)+', '+item.lon.toFixed(6)));
  const a=el('a','Otevřít listing a aktuální logy na Geocaching.com ↗');a.href=item.stats.source;a.target='_blank';a.rel='noopener';detail.append(a,el('p','Zdroj: veřejný listing a souhrny typů logů · kontrola '+date(item.stats.checked)+'. Historie logů může vyžadovat přihlášení. Nejde o živý přehled.','hint'));dialog.showModal();
 }
 function refresh(){list.replaceChildren();const visible=entries.filter(item=>!item.archived||archive.checked).sort((a,b)=>S.compare(a,b,mode.value));
  const known=visible.filter(i=>Number.isFinite(i.stats.found)),zero=known.filter(i=>i.stats.found===0).length;
  summary.textContent='Kontrola '+date(TownGeocachingData.checked)+' · '+visible.length+' zobrazených keší. '+(known.length===visible.length?(zero?'Bez evidovaného nálezu: '+zero+'.':'Každá zobrazená keš má evidovaný nález.'):'U některých počet nálezů neznáme.');
  for(const item of entries){const value=mode.value==='age'?S.age(item):S.found(item)+' nálezových zápisů';item.marker.textContent='◇ '+item.name+(item.kind==='area'?' · okolí':' · start')+' · '+value+(item.archived?' · archiv':'');}
  for(const item of visible){const b=el('button',undefined,'service-list-item geocaching-list-item');b.type='button';b.dataset.cache=item.id;const text=el('span');text.append(el('strong',item.name),el('small',item.type+(item.archived?' · archivovaná':'')+' · od '+date(item.hidden)));b.append(text,el('span',mode.value==='age'?S.age(item):S.found(item)+' nálezů','service-state'));b.onclick=()=>{open(item);if(Number.isFinite(item.x)&&Number.isFinite(item.z))fly(new THREE.Vector3(item.x,terrainHeight(item.x,item.z)+4,item.z),new THREE.Vector3(100,180,220));};list.append(b);}schedule();}
 function mark(viewport){const used=[];for(const item of entries){const b=item.marker;b.hidden=!toggle.checked||historical()||(item.archived&&!archive.checked)||!Number.isFinite(item.x)||!Number.isFinite(item.z);if(b.hidden)continue;
  const p=new THREE.Vector3(item.x,terrainHeight(item.x,item.z)+18,item.z).project(camera);b.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(b.hidden)continue;
  const width=Math.min(220,viewport.width-16),x=Math.max(8,Math.min(viewport.width-width-8,(p.x+1)*viewport.width/2-width/2));let y=(1-p.y)*viewport.height/2;
  const height=b.offsetHeight||60;for(let i=0;i<entries.length&&used.some(r=>y<r.y+r.h+4&&y+height+4>r.y&&Math.abs(x-r.x)<width);i++)y+=height+4;
  if(y>viewport.height-height-8){b.hidden=true;continue;}used.push({x,y,h:height});b.style.left=x+'px';b.style.top=y+'px';b.style.width=width+'px';
 }}
 toggle.onchange=schedule;archive.onchange=refresh;mode.onchange=refresh;refresh();return {mark};
}
