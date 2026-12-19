(function(root){
  'use strict';
  const labels={schvaleno:'Schváleno',program:'Zařazeno na program',priprava:'Příprava',nahrazeno:'Nahrazené usnesení'};
  const date=s=>s.split('-').reverse().map(Number).join('. ')+'.';
  function filterEvents(events,{body='',days=0,now=Date.now()}={}){
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
    const cutoff=days?new Date(Date.parse(today+'T12:00:00Z')-days*86400000).toISOString().slice(0,10):'';
    return events.filter(e=>(!body||e.body===body)&&(!cutoff||e.date>=cutoff)&&e.date<=today).slice().sort((a,b)=>b.date.localeCompare(a.date));
  }
  function byBuilding(events,id){return events.filter(e=>e.buildings.includes(id));}
  function create({models,renderer,camera,terrainHeight,schedule,focus,historical}){
    const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
    const panel=make('details');panel.id='civicPanel';panel.append(make('summary','Co se v obci řeší'));
    const label=make('label'),toggle=make('input');toggle.type='checkbox';toggle.checked=false;toggle.id='civicVisible';label.append(toggle,document.createTextNode(' Zprávy u budov'));panel.append(label);
    const status=make('p','Načítám zprávy…','hint');status.setAttribute('role','status');panel.append(status);
    const controls=make('div',null,'civic-filters');
    function select(title,values){const label=make('label',title),el=make('select');for(const [value,text] of values){const o=make('option',text);o.value=value;el.append(o);}label.append(el);controls.append(label);return el;}
    const body=select('Jednání',[['','Rada i zastupitelstvo'],['rada','Rada'],['zastupitelstvo','Zastupitelstvo']]);
    const period=select('Období',[['0','Všechna zpracovaná jednání'],['90','Posledních 90 dní'],['30','Posledních 30 dní']]);panel.append(controls);
    const list=make('div',null,'civic-list');panel.append(list);
    const note=make('p','Výběr ze zveřejněných výpisů, ne úplný přehled dění. Datum u zprávy je datum jednání. Schválení neznamená dokončení prací.','hint');panel.append(note);
    const coverage=make('details'),coverageTitle=make('summary','Zpracované podklady');coverage.append(coverageTitle);panel.append(coverage);
    document.querySelector('#toolsContent').prepend(panel);
    let data=null,visible=[],markers=[],cardSection=null,cardId=null;
    const modelById=new Map(models.map(m=>[m.id,m]));
    function sourceLink(s){const a=make('a',s.label+' ↗');a.href=s.url;a.target='_blank';a.rel='noopener';return a;}
    function renderEvent(e,locate){
      const article=make('article',null,'civic-event');article.id=(locate?'civic-list-':'civic-card-')+e.id;
      const when=make('p',date(e.date)+' · '+(e.body==='rada'?'Rada':'Zastupitelstvo')+' · '+labels[e.status],'civic-meta');
      const title=make('h4',e.title),summary=make('p',e.summary);article.append(when,title,summary);
      if(e.resolution)article.append(make('p',e.resolution,'hint'));
      for(const s of e.sources){const row=make('p',null,'civic-source');row.append(sourceLink(s));article.append(row);}
      if(locate)for(const id of e.buildings){const place=data.buildings.find(b=>b.id===id);if(!modelById.has(id))continue;const b=make('button','Ukázat: '+place.name);b.type='button';b.onclick=()=>{focus(id);const section=document.querySelector('#civic-card-'+e.id);section?.scrollIntoView({block:'nearest'});};article.append(b);}
      return article;
    }
    function fillCard(){
      if(!cardSection?.isConnected)return;cardSection.replaceChildren();
      if(!data){cardSection.append(make('p','Načítám zprávy k budově…'));return;}
      const events=byBuilding(data.events,cardId);cardSection.hidden=!events.length;if(!events.length)return;
      cardSection.append(make('h3','Co se v obci řeší'));
      const place=data.buildings.find(b=>b.id===cardId);if(place?.note)cardSection.append(make('p',place.note,'hint'));
      for(const e of events)cardSection.append(renderEvent(e,false));
    }
    function refresh(){
      if(!data)return;visible=filterEvents(data.events,{body:body.value,days:Number(period.value)});list.replaceChildren();
      const count=new Set(visible.flatMap(e=>e.buildings).filter(id=>modelById.has(id))).size;
      status.textContent=visible.length+' zpráv · '+count+' budovy · ověřeno '+date(data.checkedAt);
      if(!visible.length)list.append(make('p','Pro zvolené období a orgán není ve zpracovaných výpisech zpráva. Zkuste všechna zpracovaná jednání.'));
      for(const e of visible)list.append(renderEvent(e,true));
      for(const m of markers){const events=byBuilding(visible,m.id);m.count=events.length;m.button.textContent='Dění · '+m.name+' ('+m.count+')';}
      schedule();
    }
    function append(model,parent){cardId=model.id;cardSection=make('section',null,'civic-building-news');parent.append(cardSection);fillCard();}
    function mark(viewport){
      const used=[],w=viewport.width,h=viewport.height;
      for(const m of markers){const b=m.button;b.hidden=!toggle.checked||!m.count||historical();if(b.hidden)continue;
        const p=new THREE.Vector3(m.model.x,terrainHeight(m.model.x,m.model.z)+18,m.model.z).project(camera);
        if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1){b.hidden=true;continue;}
        const width=Math.min(220,w-16),x=Math.max(8,Math.min(w-width-8,(p.x+1)*w/2-width/2));let y=(1-p.y)*h/2-60;
        for(const q of used)if(Math.abs(q.x-x)<width&&Math.abs(q.y-y)<40)y=q.y-44;
        if(y<55||y>h-48){b.hidden=true;continue;}used.push({x,y});b.style.left=x+'px';b.style.top=y+'px';b.style.width=width+'px';
      }
    }
    body.onchange=period.onchange=refresh;toggle.onchange=schedule;
    const retry=make('button','Zkusit načíst znovu');retry.type='button';retry.hidden=true;panel.append(retry);
    async function load(){retry.hidden=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
      try{const r=await fetch('../data/civic.json',{cache:'no-cache',signal:controller.signal});if(!r.ok)throw Error('feed');const value=await r.json();if(value.schemaVersion!==1||!Array.isArray(value.events)||!Array.isArray(value.buildings))throw Error('schema');data=value;
        for(const place of data.buildings){const model=modelById.get(place.id);if(!model)continue;const button=make('button',null,'civic-marker');button.type='button';button.hidden=true;button.onclick=()=>focus(place.id);renderer.domElement.parentElement.append(button);markers.push({...place,model,button,count:0});}
        coverage.append(make('p','Zpracovány tři nejnovější zveřejněné výpisy každého orgánu: '+date(data.coverage.from)+' – '+date(data.coverage.to)+'. Parcely a nejednoznačně určená místa nejsou v této vrstvě.','hint'));
        for(const d of data.coverage.documents){const row=make('p');row.append(sourceLink({label:date(d.date)+' · '+d.label,url:d.url}));coverage.append(row);}
        refresh();fillCard();
      }catch(e){status.textContent='Zprávy se nepodařilo načíst. Mapa funguje dál.';retry.hidden=false;if(cardSection?.isConnected)cardSection.replaceChildren(make('p','Zprávy nyní nejsou dostupné.'));}
      finally{clearTimeout(timer);}
    }
    retry.onclick=load;load();
    if(new URLSearchParams(location.search).get('panel')==='deni'){document.querySelector('#toolsDisclosure').open=true;panel.open=true;}
    return {mark,append};
  }
  const api={filterEvents,byBuilding,create};if(typeof module==='object')module.exports=api;else root.TownCivic=api;
})(typeof window==='object'?window:globalThis);
