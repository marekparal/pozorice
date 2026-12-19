'use strict';
const byId = id => document.getElementById(id);
const casePanel = byId('case');
const labels = {R:'Zřetelná střecha', P:'Střecha zasahuje do části zákresu',
  O:'Čitelná otevřená plocha', U:'Z obrazu neurčitelné'};
const tests = {
  medianOverlap:'Po zkusmém místním posunu vzniká významný překryv. Poloha mapy může původní nejasnost vysvětlit.',
  possibleOverlap:'Některý z kontrolních posunů vytvoří významný překryv, medián jej však nevytvoří. Shoda je citlivá na místní polohu.',
  threshold:'Testované posuny mění zařazení u hranice 12 m. Přesnou vazbu na dnešní objekt nelze z tohoto měření určit.',
  stable:'Původní prostorová kategorie zůstala stejná při mediánu i při všech zde testovaných posunech.'
};
let dataset, subset = [], activeId;
function node(tag,text,attrs={}) {
  const result=document.createElement(tag);
  if(text) result.textContent=text;
  for(const [key,value] of Object.entries(attrs))result.setAttribute(key,value);
  return result;
}
function evidence(record) {
  const gallery=node('div',null,{class:'images'});
  const captions=['Historická kresba',...record.photos.map(code=>labels[code]),'1826 a současné obrysy RÚIAN'];
  dataset.years.forEach((label,col)=>{
    const figure=node('figure'), caption=node('figcaption'), ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'), image=document.createElementNS(ns,'image');
    svg.setAttribute('viewBox',[col*150,record.row*166,150,150].join(' '));
    svg.setAttribute('role','img');svg.setAttribute('aria-label',label+' · '+captions[col]);
    image.setAttribute('width','750');image.setAttribute('height','1328');
    image.setAttribute('href','maps/review-'+String(record.page).padStart(2,'0')+'.webp');
    svg.append(image);caption.append(node('b',label),document.createTextNode(captions[col]));
    figure.append(svg,caption);gallery.append(figure);
  });
  return gallery;
}
function openRecord(id,writeHash=true) {
  const r=dataset.records.find(b=>b.id===id);
  if(!r)return;
  activeId=id;byId('group').value=r.group;
  subset=dataset.records.filter(b=>b.group===r.group);
  const count=code=>subset.filter(b=>b.photos[2]===code).length;
  byId('groupSummary').textContent='Aktuální ortofoto v této skupině: otevřená plocha '+count('O')+
    '×, zřetelná střecha '+count('R')+'×, částečný zásah střechy '+count('P')+'× a neurčitelný obraz '+count('U')+'×.';
  byId('site').replaceChildren(...subset.map(b=>new Option(b.settlement+' · '+b.id,String(b.id))));
  byId('site').value=String(id);
  if(writeHash) history.replaceState(null,'','#'+id);
  casePanel.replaceChildren(node('h2',r.settlement+' · půdorys '+id));
  casePanel.append(evidence(r));
  if(r.note)casePanel.append(node('p',r.note));
  if(id===64){
    casePanel.append(node('p','V ročníku 2009 ještě stojí u zákresu pravoúhlá stavba. V roce 2012 zde již zasahuje zakřivená stavba. Změnu této části areálu lze omezit na interval 2009–2012.'),
      node('img',null,{class:'detail-image',src:'maps/review-64-detail.webp',alt:'Stejné místo v roce 2009 a v roce 2012 s vyznačeným historickým obrysem'}));
  }
  if(r.group==='unmatched' && r.photos[0]==='O' && r.photos[2]==='O')
    casePanel.append(node('p','Otevřené místo je čitelné již v roce 1953. Pokud obrys polohově odpovídá, změna zachycené zástavby spadá mezi roky 1826 a 1953.'));
  else if(r.group==='unmatched' && r.photos[1]==='O' && r.photos[2]==='O')
    casePanel.append(node('p','Nejstarším zde jednoznačně otevřeným výřezem je rok 2000. Pokud poloha odpovídá, změna nastala mezi roky 1826 a 2000. Snímek z roku 1953 tento interval bezpečně nezúží.'));
  casePanel.append(node('p',tests[r.sensitivity]));
  const m = v=>Number(v).toLocaleString('cs-CZ',{maximumFractionDigits:1});
  casePanel.append(node('p','Odstup od nejbližšího dnešního obrysu přibližně '+m(r.distance)+' m, po zkusmém posunu '+m(r.shiftedDistance)+' m.',{class:'metric'}));
  const more=node('details');more.append(node('summary','Podrobnosti místního měření'),
    node('p','Posun v S-JTSK: Δx '+m(r.dx)+' m, Δy '+m(r.dy)+' m. Použité páry '+(r.regional?'z celého katastru':'do 350 m')+' mají v atlasu čísla '+r.controls.join(', ')+'. Významný překryv nastal při '+r.overlapTrials+' z '+r.controls.length+' jednotlivých kontrolních posunů.'),
    node('a','Nejbližší objekt v RÚIAN ↗',{href:'https://vdp.cuzk.gov.cz/vdp/ruian/stavebniobjekty/'+r.nearestId,target:'_blank',rel:'noopener'}));
  casePanel.append(more,node('a','Ukázat toto místo v atlasu →',{href:'./#revize-'+id}));
}
function step(delta) {
  if(!subset.length)return;
  const index=subset.findIndex(b=>b.id===activeId);
  openRecord(subset[(index+delta+subset.length)%subset.length].id);
}
byId('next').onclick=()=>step(1);byId('previous').onclick=()=>step(-1);
byId('site').onchange=e=>openRecord(Number(e.target.value));
byId('group').onchange=e=>{if(dataset)openRecord(dataset.records.find(b=>b.group===e.target.value).id)};
function initial(){
  const candidate=Number(location.hash.slice(1));
  openRecord(dataset.records.some(b=>b.id===candidate)?candidate:268,false);
}
byId('vysledky').addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(!link || !dataset || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  const id=Number(link.hash.slice(1));
  if(!dataset.records.some(record=>record.id===id))return;
  event.preventDefault();
  openRecord(id);
  casePanel.scrollIntoView({block:'start'});
});
fetch('review-113.json?v=1').then(r=>{if(!r.ok)throw Error();return r.json()})
  .then(d=>{dataset=d;initial();window.addEventListener('hashchange',initial)})
  .catch(()=>{casePanel.textContent='Podklady se nepodařilo načíst. Zkuste stránku obnovit.'});
