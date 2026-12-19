'use strict';
window.createHousingScenario = function({timeline, draw, focus, halt}) {
  const bar = document.createElement('section');
  bar.className = 'housing-scenario';
  bar.setAttribute('aria-label','Územní plán a možné zastavění');
  bar.innerHTML = '<div class="housing-choices" role="group" aria-label="Zobrazení rozvojových ploch"><button type="button" data-layout="plan" aria-pressed="true">Jen územní plán</button><button type="button" data-layout="built" aria-pressed="false">Simulace zastavění</button></div><select aria-label="Přiblížit rozvojovou plochu"><option value="">Všechny lokality</option></select><a href="../3D/?vystavba=plan">Otevřít ve 3D ↗</a><p role="status"></p>';
  timeline.prepend(bar);
  const list=bar.querySelector('select'), note=bar.querySelector('p'), link=bar.querySelector('a');
  let sites=[], layout='plan', rows=null, pending=null, error=false;

  function markMap() {
    const body=document.body.classList;
    if(body.contains('building-mode') && body.contains('plan-mode')) {
      document.getElementById('leftTag').textContent=layout==='built'?'Simulace zastavění · modelové domy':'Územní plán · rozvoj bydlení';
    }
  }
  function refresh() {
    markMap();
    const simulated=layout==='built', code=list.value;
    for(const btn of bar.querySelectorAll('button')) btn.setAttribute('aria-pressed',String(btn.dataset.layout===layout));
    link.href='?pohled=maketa&rok=2026'+(code?'&lokalita='+encodeURIComponent(code):'')+(simulated?'#simulace':'#plan');
    if(!simulated) note.textContent=document.getElementById('housingZones').checked?'Zelené obrysy vymezují rozvojové plochy podle územního plánu.':'Vrstva rozvojových ploch je vypnutá.';
    else if(error) note.textContent='Modelové domy se nepodařilo načíst. Zkuste simulaci znovu.';
    else if(!rows) note.textContent='Načítám modelové půdorysy…';
    else {
      const count=rows.filter(s=>!code||s.code===code).reduce((n,s)=>n+s.houses.length,0);
      if(code==='F') note.textContent='Cihelna zůstává jen v obrysu. Hranice severní části s vyloučením rodinných domů není v této vrstvě rozlišená.';
      else note.textContent='Fialově: modelové domy '+(code?'v lokalitě '+code:'ve všech lokalitách')+' ('+count+'). Poloha i počet jsou ilustrativní.';
    }
    note.classList.toggle('with-houses',simulated && !!rows);
  }
  function choose(value) {
    layout=value; halt();
    const zones=document.getElementById('housingZones');
    if(!zones.checked) zones.checked=true;
    if(value==='built' && !rows && !pending) {
      error=false;
      pending=fetch('simulace-bydleni.json?v=1').then(r=>{if(!r.ok) throw Error(r.status);return r.json();})
        .then(data=>{rows=data;}).catch(()=>{error=true;}).finally(()=>{pending=null;refresh();draw();});
    }
    refresh(); draw();
  }
  function sharePlan(){
    const url=new URL(location.href);
    url.hash=layout==='built'?'simulace':'plan';
    if(list.value)url.searchParams.set('lokalita',list.value);else url.searchParams.delete('lokalita');
    history.replaceState(null,'',url);
  }
  function focusSites(){focus(sites.filter(s=>!list.value||s.code===list.value));}
  function linkedSite(){
    const code=new URLSearchParams(location.search).get('lokalita');
    list.value=sites.some(s=>s.code===code)?code:'';focusSites();
  }
  bar.querySelectorAll('button').forEach(b=>b.onclick=()=>{choose(b.dataset.layout);sharePlan();});
  document.getElementById('housingZones').addEventListener('change',refresh);
  list.onchange=()=>{halt();focusSites();refresh();sharePlan();draw();};
  refresh();
  return {
    markMap,
    get models(){return layout==='built' ? rows : null;},
    open(value) {linkedSite();choose(value);},
    setSites(values) {
      sites=values;
      for(const s of sites) list.add(new Option(s.name+' · '+s.code,s.code));
      if(['#plan','#simulace'].includes(location.hash)) linkedSite();
    },
    draw(ctx,path) {
      if(layout!=='built'||!rows) return;
      ctx.save();ctx.fillStyle='#9857a3';ctx.strokeStyle='#522760';ctx.lineWidth=.85;
      for(const row of rows) for(const ring of row.houses) {
        path([ring]);ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
  };
};
