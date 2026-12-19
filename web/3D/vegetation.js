'use strict';
function createTownVegetation({camera,renderer,terrainHeight,schedule,fly,historical}){
  const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
  const link=(text,url)=>{const a=make('a',text);a.href=url;a.target='_blank';a.rel='noopener';return a;};
  const panel=make('details');panel.id='vegetationPanel';panel.append(make('summary','Zeleň a botanické podklady'));
  panel.append(make('p','3D vegetace je odhad z ortofota a výšky povrchu. Obecní pasport je samostatná evidence stromů, keřů a ploch zeleně.'));
  const sources=make('p');sources.append(link('Otevřít obecní mapu zeleně ↗','https://pozorice.gis4u.cz/mapa/mapa-zelene/'),make('br'),link('Podrobný pasport ↗','https://pozorice.gis4u.cz/mapa/pasport-zelene/'));panel.append(sources);
  const find=make('button','Najít ukázkový strom z pasportu');find.type='button';panel.append(find);
  const hint=make('p','Zobrazen je jediný ověřený ukázkový záznam, nikoli celý pasport. Evidence nemusí odpovídat dnešnímu stavu.');hint.className='hint';panel.append(hint);
  panel.append(make('h3','Květena širší krajiny'));
  panel.append(make('p','Kristina Brtníková zkoumala území mezi Pozořicemi, Viničnými Šumicemi a Vítovicemi. Diplomová práce (2019) shrnuje průzkum z let 2015–2019: celkem uvádí 809 taxonů, z toho 628 nalezených v terénu. Tato čísla se týkají celé zkoumané oblasti, ne počtu druhů stromů v obci.'));
  const studies=make('p');studies.append(link('Květena území východně od Brna · 2019 ↗','https://theses.cz/id/1gpncs/'),make('br'),link('Přírodní poměry a květena · 2016 ↗','https://is.muni.cz/th/g6wak/'));panel.append(studies);
  const foot=make('p','Studie slouží jako regionální botanický kontext; neurčují druhy jednotlivých 3D stromů. Podklady ověřeny 6. 11. 2026.');foot.className='hint';panel.append(foot);
  document.querySelector('.appearance').after(panel);
  // One factual public WFS record, pz-biob-ver.878. No bulk database or photos copied.
  const point={x:-583692.05+584642.312524671,z:-1160420.9314414328-(-1160535.47)};
  const marker=make('button','🌳 Slivoň myrobalán · pasport 878');marker.type='button';marker.className='service-marker';marker.dataset.state='unknown';marker.hidden=true;renderer.domElement.parentElement.append(marker);
  const dialog=make('dialog');dialog.className='service-dialog';dialog.setAttribute('aria-labelledby','vegetationTitle');
  const close=make('button','×');close.className='service-close';close.type='button';close.setAttribute('aria-label','Zavřít strom');
  const title=make('h2','Slivoň myrobalán');title.id='vegetationTitle';
  dialog.append(close,title,make('p','Prunus cerasifera · soliterní listnatý strom'),make('p','Záznam obecního pasportu č. 878. Poloha je převzata z veřejné evidence; značka nevyjadřuje velikost koruny.'),make('p','Výška a obvod kmene nejsou v tomto záznamu použitelné (zdroj uvádí 0). Datum terénního měření není doloženo. Současný stav stromu nebyl ověřen.'),link('Ověřit v obecním pasportu ↗','https://pozorice.gis4u.cz/mapa/mapa-zelene/'),make('p','Zdroj: Pozořice / GIS4U, veřejná vrstva Stromy, keře; záznam pz-biob-ver.878. Kontrola zdroje 6. 11. 2026.'));document.body.append(dialog);
  let enabled=false,returnFocus=null;
  close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>returnFocus?.focus());
  marker.onclick=()=>{returnFocus=document.activeElement;dialog.showModal();};
  find.onclick=()=>{enabled=!enabled;find.textContent=enabled?'Skrýt ukázkový strom':'Najít ukázkový strom z pasportu';find.setAttribute('aria-pressed',String(enabled));if(enabled)fly(new THREE.Vector3(point.x,terrainHeight(point.x,point.z)+3,point.z),new THREE.Vector3(65,110,140));schedule();};
  find.setAttribute('aria-pressed','false');
  function mark(viewport){marker.hidden=!enabled||historical();if(marker.hidden)return;const p=new THREE.Vector3(point.x,terrainHeight(point.x,point.z)+8,point.z).project(camera);marker.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;if(marker.hidden)return;const w=viewport.width,h=viewport.height,width=Math.min(220,w-16);marker.style.width=width+'px';marker.style.left=Math.max(8,Math.min(w-width-8,(p.x+1)*w/2-width/2))+'px';marker.style.top=Math.max(8,Math.min(h-48,(1-p.y)*h/2))+'px';}
  return {mark};
}
