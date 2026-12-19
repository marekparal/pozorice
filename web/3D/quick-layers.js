'use strict';
// Mirror existing controls so each layer keeps one authoritative state/handler.
function createQuickLayers({forest=false}){
  const panel=document.createElement('details');panel.id='quickLayers';panel.setAttribute('aria-label','Vrstvy mapy');
  const title=document.createElement('summary');title.textContent='Vrstvy';panel.append(title);
  const list=document.createElement('div');panel.append(list);document.body.append(panel);
  if(!forest){
    const stack=document.createElement('div');stack.id='mapInfoStack';document.body.append(stack);stack.append(panel,document.getElementById('houseCard'));
    const content=document.getElementById('toolsContent');
    function section(id,title,nodes){const d=document.createElement('details');d.id=id;const s=document.createElement('summary');s.textContent=title;d.append(s);nodes[0].before(d);for(const node of nodes)d.append(node);return d;}
    section('terrainPanel','Terén a výška',[document.getElementById('mode').closest('.row'),document.getElementById('terrainScale')]);
    section('networkPanel','Elektrická síť',[document.getElementById('energy').closest('.row'),...['energy-note','energy-fade-row','energy-find','energy-info'].map(id=>document.getElementById(id))]);
    const views=content.querySelector('.views'),help=views.nextElementSibling;
    help.insertBefore(views,help.querySelector('summary').nextSibling);
    for(const d of content.children){if(d.tagName!=='DETAILS')continue;d.classList.add('tool-section');d.open=d.id==='balanceSection'&&new URLSearchParams(location.search).get('panel')==='spotreba';}
  }
  const definitions=forest?[
    ['forestLabels','Popisky míst'],['forestBoundary','Rámeček změny'],['forestPaths','Lesní cesty'],['forestRoutes','Turistické trasy']
  ]:[
    ['placesVisible','Názvy míst'],['geocachingVisible','Geocaching'],['servicesVisible','Popisky služeb'],['civicVisible','Zprávy u budov'],['roadsVisible','Silnice a cesty'],['trees','Stromy'],['liveBus','Autobusy'],['nightStreets','Veřejné osvětlení'],['nightWindows','Svítící okna'],['softShadows','Stíny'],['miniature','Miniatura']
  ];
  const bound=new Map();
  function discover(){
    for(const [id,text] of definitions){
      if(bound.has(id))continue;const source=document.getElementById(id);if(!source)continue;
      const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.id='quick-'+id;label.append(input,document.createTextNode(text));list.append(label);
      const sync=()=>{input.checked=source.checked;input.disabled=source.disabled;};sync();
      input.addEventListener('change',()=>{if(source.checked!==input.checked)source.click();sync();});source.addEventListener('change',sync);
      bound.set(id,{source,sync});
    }
  }
  discover();const observer=new MutationObserver(discover);observer.observe(document.getElementById('toolsContent'),{childList:true,subtree:true});
  if(forest){const ui=document.querySelector('.forest-controls');if(ui)observer.observe(ui,{childList:true,subtree:true});panel.classList.add('forest-layers');}
  addEventListener('pagehide',e=>{if(e.persisted)return;observer.disconnect();for(const {source,sync} of bound.values())source.removeEventListener('change',sync);},{once:true});
}
