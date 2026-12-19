(() => {
  'use strict';
  const incoming=FlowAtlas.readState();
  if(incoming){
    location.replace(FlowAtlas.stateURL('../3D/',incoming.s,incoming.year,incoming.period,incoming.map));
    return;
  }
  const viewer=document.querySelector('.viewer'),aside=document.querySelector('aside'),main=document.querySelector('main');
  const more=document.createElement('dialog');more.id='atlasMore'; more.setAttribute('aria-label','Další možnosti atlasu');more.innerHTML='<form method="dialog"><button class="close" aria-label="Zavřít">×</button></form><h2>Možnosti atlasu</h2>';document.body.append(more);
  viewer.querySelectorAll(':scope > p').forEach(p=>more.append(p));
  const mobile=matchMedia('(max-width: 740px)');
  const moreButton=document.createElement('button');moreButton.type='button';moreButton.textContent='Možnosti';document.querySelector('header').append(moreButton);moreButton.onclick=()=>{stop();window.houses?.halt();more.showModal()};
  moreButton.setAttribute('aria-haspopup','dialog');
  function arrange(){if(mobile.matches)more.append(aside);else main.prepend(aside)}
  mobile.addEventListener('change',arrange);arrange();
  document.addEventListener('atlas-map-layout',()=>mobile.removeEventListener('change',arrange),{once:true});
})();
