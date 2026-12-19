(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const viewer = document.querySelector('.viewer'), nav = byId('atlasNavigation');
  const aside = document.querySelector('aside'), modes = document.querySelector('.view-switch');
  const houseTime = document.querySelector('.building-timeline'), photoTime = viewer?.querySelector('.timeline');
  if (!viewer || !nav || !aside || !modes || !houseTime || !photoTime || !byId('atlasMore')) return;

  const icons = {
    maps:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
    layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    time:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    left:'<path d="m14 6-6 6 6 6"/>',right:'<path d="m10 6 6 6-6 6"/>',
    play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>'
  };
  function icon(key) {
    return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  }
  function button(text, key, compact=false) {
    const b=document.createElement('button');b.type='button';b.className='ml-button';
    b.innerHTML=icon(key);b.title=text;b.setAttribute('aria-label',text);
    if(!compact){const label=document.createElement('span');label.textContent=text;b.append(label);}
    return b;
  }
  let opened=null;
  const panels = new Map();
  function hide(restore=false, closeComments=true) {
    if(!opened)return;
    const item=opened;opened=null;item.panel.hidden=true;item.trigger.setAttribute('aria-expanded','false');
    if(closeComments && item.key==='layers' && document.body.classList.contains('comments-mode'))window.atlasComments?.close();
    if(restore)item.trigger.focus();
  }
  function show(key, focus=true) {
    const item=panels.get(key);
    if(opened===item)return;
    hide(false,key!=='layers');
    nav.classList.remove('is-open');byId('atlasNavToggle')?.setAttribute('aria-expanded','false');
    opened=item;item.panel.hidden=false;item.trigger.setAttribute('aria-expanded','true');
    if(focus)item.close.focus({preventScroll:true});
    if(key==='time')requestAnimationFrame(()=>houseTime.querySelector('[aria-current="step"]')?.scrollIntoView({block:'nearest',inline:'center'}));
  }
  function panel(key,title,trigger) {
    const wrap=document.createElement('section');wrap.className='ml-panel ml-'+key;wrap.id='ml-'+key;
    wrap.setAttribute('aria-label',title);wrap.hidden=true;
    const head=document.createElement('div');head.className='ml-panel-heading';
    const name=document.createElement('strong');name.textContent=title;
    const close=button('Zavřít panel','close',true);close.onclick=()=>hide(true);
    head.append(name,close);wrap.append(head);document.body.append(wrap);
    trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',wrap.id);
    panels.set(key,{key,panel:wrap,trigger,close});
    trigger.onclick=()=>opened?.key===key?hide(true):show(key);
    return wrap;
  }
  const actions=document.createElement('div');actions.className='ml-actions';
  const layerButton=button('Vrstvy a podklady','layers');
  actions.append(layerButton);nav.insertBefore(actions,byId('atlasNavToggle'));
  const brand=nav.querySelector('.brand');if(brand)brand.textContent='Pozořice v čase';
  const layerSheet=panel('layers','Vrstvy a podklady',layerButton);
  const baseLabel=document.createElement('label');
  const baseField=document.createElement('div');baseField.className='ml-base';
  baseLabel.htmlFor='ml-basemap';baseLabel.textContent='Podkladová mapa';
  const base=document.createElement('select');base.id='ml-basemap';
  const [houseMode,photoMode,archiveMode]=modes.querySelectorAll('button');
  base.add(new Option('Domy v čase · obrysy','houses'));
  const newest=periods.length-1;
  base.add(new Option('Současné ortofoto · '+periods[newest].label,newest));
  const historical=document.createElement('optgroup');historical.label='Historické mapy a snímky';
  for(let i=0;i<newest;i++){
    const p=periods[i];
    const title=p.id==='1826'?'Stabilní katastr · 1826':p.id.startsWith('survey')?
      p.label.replace('mapování','vojenské mapování'):'Letecký snímek · '+p.label;
    historical.append(new Option(title,i));
  }
  base.append(historical);baseField.append(baseLabel,base);layerSheet.append(baseField);
  base.onchange=()=>{
    if(base.value==='houses')houseMode.click();
    else {index=Number(base.value);photoMode.click();}
    hide(true,false);
  };
  houseMode.remove();photoMode.remove();archiveMode.remove();
  const planJump=document.createElement('button');planJump.type='button';planJump.textContent='Územní plán a simulace';
  planJump.className='ml-plan-link';
  planJump.onclick=()=>{if(location.hash==='#plan')dispatchEvent(new HashChangeEvent('hashchange'));else location.hash='plan';hide(true);};
  layerSheet.append(modes,planJump);

  document.dispatchEvent(new Event('atlas-map-layout'));
  layerSheet.append(aside);
  const field=byId('sketch-layer')?.closest('fieldset');
  if(field){
    const details=document.createElement('details');details.className='ml-sketch';
    const summary=document.createElement('summary');summary.textContent='Archivní skica';
    details.append(summary,field);aside.prepend(details);
  }
  const more=byId('atlasMore');more.append(byId('atlasDetails'),viewer.querySelector('footer'));

  more.addEventListener('click',e=>{
    if(more.open && e.target.closest('#atlasDiscuss,#creditsOpen'))more.close();
  },true);

  const dock=document.createElement('div');dock.className='ml-dock';viewer.append(dock);
  const when=button('Časová osa','time');
  const period=document.createElement('span');period.className='ml-year';
  when.append(period);dock.append(when);
  const timeSheet=panel('time','Časová osa',when);
  timeSheet.append(houseTime,photoTime);
  const prev=button('Předchozí období','left',true), next=button('Další období','right',true);
  const photoSlider=byId('time');
  function stepPhoto(delta){
    photoSlider.value=Number(photoSlider.value)+delta;
    photoSlider.dispatchEvent(new Event('input',{bubbles:true}));
  }
  prev.onclick=()=>stepPhoto(-1);next.onclick=()=>stepPhoto(1);
  byId('play').before(prev);byId('play').after(next);
  const building=()=>document.body.classList.contains('building-mode');
  const scenario=houseTime.querySelector('.housing-scenario');
  if(scenario){
    const extra=document.createElement('details');extra.className='ml-sites';
    const label=document.createElement('summary');label.textContent='Lokality';
    const content=document.createElement('div');content.className='ml-site-content';
    content.append(scenario.querySelector('select'),scenario.querySelector('a'),scenario.querySelector('p'));extra.append(label,content);
    scenario.append(extra);viewer.append(scenario);
    extra.querySelector('select').addEventListener('change',e=>{label.textContent='Lokality';extra.open=false;label.focus();});
    document.addEventListener('pointerdown',e=>{if(extra.open&&!extra.contains(e.target))extra.open=false;});
  }
  function sync(){
    const isHouse=building();
    base.value=isHouse?'houses':String(index);
    const val=isHouse?(document.body.classList.contains('site-comparison')?'1826 × dnes':byId('buildingYearLabel').textContent):byId('period').textContent;
    period.textContent=val;
    when.setAttribute('aria-label','Časová osa · '+val);
    prev.disabled=+photoSlider.value<=+photoSlider.min;
    next.disabled=+photoSlider.value>=+photoSlider.max;
    if(document.body.classList.contains('comments-mode'))show('layers',false);
    if(scenario && !(isHouse&&document.body.classList.contains('plan-mode')))scenario.querySelector('details').open=false;
  }
  let task=0;
  function queue(){if(!task)task=requestAnimationFrame(()=>{task=0;sync();});}
  const monitor=new MutationObserver(queue);
  for(const id of ['buildingYear','buildingYearLabel','housePrev','houseNext','buildingPlay','play','period','position','time']){
    const el=byId(id);if(el)monitor.observe(el,{attributes:true,childList:true,characterData:true,subtree:true});
  }
  monitor.observe(document.body,{attributes:true,attributeFilter:['class']});
  const discussion=byId('atlasComments');
  if(discussion)new MutationObserver(()=>{if(!discussion.hidden){show('layers',false);byId('discussionSearch')?.focus({preventScroll:true});}else if(opened?.key==='layers'){hide(false,false);layerButton.focus();}}).observe(discussion,{attributes:true,attributeFilter:['hidden']});
  const card=byId('houseCard');
  if(card)new MutationObserver(()=>{if(!card.hidden)hide();}).observe(card,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
    if(opened)hide(true);else if(scenario?.querySelector('details')?.open){scenario.querySelector('details').open=false;scenario.querySelector('summary').focus();}
  });
  document.addEventListener('pointerdown',e=>{
    if(opened&&!opened.panel.contains(e.target)&&!opened.trigger.contains(e.target)&&!e.target.closest('dialog'))hide();
  });
  document.body.classList.add('map-led');sync();dispatchEvent(new Event('resize'));
})();
