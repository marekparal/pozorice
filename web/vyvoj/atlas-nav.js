(() => {
  'use strict';
  const path=location.pathname.toLowerCase(),query=new URLSearchParams(location.search);
  const kind=path.includes('/3d/')?'3d':path.includes('/vildenberk/')?'vildenberk':path.includes('/poustka/')?'poustka':path.endsWith('/les.html')?'les':'2d';
  const current=kind==='3d'&&(query.has('flow')||query.get('panel')==='spotreba')?'spotreba':kind;
  document.body.classList.add('has-atlas-nav','atlas-nav-'+kind);
  const nav=document.createElement('nav');nav.id='atlasNavigation';nav.setAttribute('aria-label','Atlas Pozořic');
  const primary=document.createElement('div');primary.className='atlas-nav-primary';
  const topics=document.createElement('div');topics.id='atlasNavTopics';
  const entries=[['2d','Mapa v čase','../vyvoj/'],['3d','Pozořice 3D','../3D/'],['spotreba','Spotřeba a odpady','../3D/?panel=spotreba'],['vildenberk','Vildenberk','../vildenberk/'],['poustka','Poustka','../poustka/'],['les','Les','../vyvoj/les.html']];
  for(const [id,title,href] of entries){const a=document.createElement('a');a.href=href;a.textContent=title;if(id===current)a.setAttribute('aria-current','page');(id==='2d'||id==='3d'?primary:topics).append(a);}
  const toggle=document.createElement('button');toggle.type='button';toggle.id='atlasNavToggle';toggle.textContent='Témata ▾';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',topics.id);
  if(!['2d','3d'].includes(current))toggle.classList.add('has-current');
  function close(){nav.classList.remove('is-open');toggle.setAttribute('aria-expanded','false');}
  toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';nav.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));};
  nav.addEventListener('keydown',e=>{if(e.key==='Escape'){close();toggle.focus();}});
  document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target))close();});
  if(kind==='2d'){
    // Move the actual controls, preserving their dialog handlers and IDs.
    const header=document.querySelector('body > header');
    topics.prepend(...primary.children);
    const brand=header.querySelector('.brand');if(brand)primary.append(brand);
    const subtitle=header.querySelector('.eyebrow');if(subtitle)primary.append(subtitle);
    const actions=document.createElement('div');actions.className='atlas-nav-actions';
    for(const button of header.querySelectorAll('button')){actions.append(button);button.addEventListener('click',close);}
    topics.append(actions);header.hidden=true;
    toggle.textContent='☰ Menu';toggle.setAttribute('aria-label','Menu atlasu');
    for(const dialog of document.querySelectorAll('#sources,#atlasMore'))dialog.addEventListener('close',()=>toggle.focus());
  }
  nav.append(primary,toggle,topics);document.body.prepend(nav);
  if(kind==='3d'&&(query.get('panel')==='spotreba'||query.has('flow'))){
    document.querySelector('#toolsDisclosure').open=true;document.querySelector('#balanceSection').open=true;
    const balance=document.querySelector('#balanceSection');
    document.querySelector('#toolsContent').prepend(balance);
    document.querySelector('#timelinePanel').open=false;
    document.querySelector('#sceneTools').scrollTop=0;
  }
  dispatchEvent(new Event('resize'));
})();
