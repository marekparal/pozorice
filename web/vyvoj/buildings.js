(() => {
  'use strict';
  const C = window.BuildingsCore;
  let archiveData = null, archiveImage = null, compareSites = false, selectedOld = null;
  const baseline = 1826;
  let planImage = null, planSites = null, planError = '';
  let data = null, active = true, year = 2026, selected = null, timer = null, lastDraw = null;
  let startYear = 2017;
  let isolatePeriod = false;
  let showLabels = true;
  let showUncertain = true, showUnknown = false, showPhoto = false, photo = null, years = [], down = null;
  const uses = {1:'Průmyslový objekt',2:'Zemědělská usedlost',3:'Objekt k bydlení',4:'Objekt lesního hospodářství',5:'Objekt občanské vybavenosti',6:'Bytový dům',7:'Rodinný dům',8:'Stavba pro rodinnou rekreaci',9:'Stavba pro shromažďování osob',10:'Stavba pro obchod',11:'Ubytovací zařízení',12:'Výroba a skladování',13:'Zemědělská stavba',14:'Administrativa',15:'Občanské vybavení',16:'Technické vybavení',17:'Doprava',18:'Garáž',19:'Jiná stavba',20:'Víceúčelová stavba'};
  const el = (tag, text, attrs = {}) => {const n = document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
  const controls = el('div',null,{class:'view-switch','aria-label':'Způsob zobrazení'});
  const vectors = el('button','Domy v čase',{'aria-pressed':'true'}), photos = el('button','Staré mapy a snímky',{'aria-pressed':'false'});
  const archive = el('button', 'Mapa 1826');
  function openCadastre() {
    index = periods.findIndex(period => period.id === '1826');
    zoom = 1;
    panX = panY = 0;
    switchMode(false);
  }
  archive.onclick = openCadastre;
  controls.append(vectors,photos,archive);document.querySelector('.viewer').prepend(controls);
  const panel = el('div',null,{class:'buildings-panel'});
  panel.innerHTML='<div class="eyebrow">JEDNOTLIVÉ STAVEBNÍ OBJEKTY</div><h2>Obrysy domů</h2><p class="building-lead">Začněte u staveb zachycených v roce 1826. Další kroky používají evidované dokončení dnešních objektů.</p><div id="buildingStats" class="building-stats">Načítám objekty…</div><label for="houseSearch">Najít číslo domu nebo kód RÚIAN</label><input id="houseSearch" type="search" placeholder="Např. 125" autocomplete="off"><div id="houseResults" class="house-results"></div><label class="check"><input type="checkbox" id="mapLabels" checked> Čísla domů a názvy ulic</label><label class="check"><input type="checkbox" id="uncertainDates" checked> Včetně dat 1. 1. / 31. 12.</label><label class="check"><input type="checkbox" id="unknownDates"> Ukázat nezařazené objekty</label><label class="check"><input type="checkbox" id="buildingPhoto"> Dnešní ortofoto pod obrysy</label><div class="building-legend"><span><i class="swatch known"></i> Starší evidovaný rok</span><span><i class="swatch recent"></i> Přibylo ve zvoleném období</span><span><i class="swatch approximate"></i> Datum 1. 1. / 31. 12.</span><span><i class="swatch unknown"></i> Bez časového zařazení</span></div><p class="building-caution">Dnešní půdorysy nejsou historickými půdorysy. Zaniklé budovy zde chybějí. Animace řadí údaje registru; není úplnou rekonstrukcí minulosti.</p><div id="houseDetail" class="house-detail" aria-live="polite">Klepněte na obrys domu pro jeho číslo, datum a zdroj.</div>';
  document.querySelector('aside').insertBefore(panel,$('reset'));
  const houseCard=el('section',null,{id:'houseCard','aria-label':'Detail vybraného domu'});
  houseCard.hidden=true;
  const closeDetail=el('button','×',{type:'button',class:'house-dismiss','aria-label':'Zavřít detail domu'});
  closeDetail.onclick=()=>{houseCard.hidden=true};
  houseCard.append(closeDetail,$('houseDetail'));document.body.append(houseCard);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector('dialog[open]'))houseCard.hidden=true;
  });
  function showCard(){houseCard.hidden=false;houseCard.scrollTop=0}
  const timeline = el('div',null,{class:'building-timeline'});
  timeline.innerHTML='<div class="period-totals" aria-live="polite"><div>Celkem do konce období<strong id="periodTotal">…</strong></div><div>Přírůstek za období<strong id="periodGain">…</strong></div></div><div class="timelinehead"><div class="house-transport"><button id="housePrev" type="button" aria-label="Krok zpět" title="Krok zpět" disabled>◀</button><button class="play" id="buildingPlay" disabled>▶ Přehrát domy</button><button id="houseNext" type="button" aria-label="Krok vpřed" title="Krok vpřed" disabled>▶</button></div><label class="check"><input type="checkbox" id="isolatePeriod"> Izolovat období</label><label>Od roku <input type="number" id="periodStart" min="1900" max="2026" value="2017"></label><label for="buildingYear">do roku <output id="buildingYearLabel">2026</output></label><label>Tempo <select id="buildingSpeed"><option value="1000">1 s / krok</option><option value="2000">2 s / krok</option><option value="4000">4 s / krok</option></select></label></div><div class="house-axis-scroll"><div class="house-axis"><input id="buildingYear" type="range" min="0" max="1" value="0" step="any" aria-label="Rok zástavby" disabled><div class="house-ticks" aria-label="Kroky přehrávání"></div></div></div><p class="hint">Volba „Izolovat období“ ukáže jen přírůstky ve vybraném roce. Počítáme současné objekty s datem dokončení v RÚIAN podle zapnutých filtrů. Oranžově jsou přírůstky od prvního do posledního roku včetně. Při přehrávání se období posune od předchozího kroku. Souhrnná data se objeví společně; nevymýšlíme pořadí domů uvnitř stejného roku.</p>';
  $('viewport').after(timeline);
  const early = el('p', 'Před prvními daty dokončení v registru už obě sídla existovala. ');
  const earlyLink = el('button', 'Zobrazit zástavbu v roce 1826 →', {class:'textlink'});
  earlyLink.onclick = openCadastre;
  early.append(earlyLink);
  early.className = 'hint';
  const explanations=$('atlasDetails');
  explanations.append(timeline.querySelector('.hint'),early);
  const photoHint=document.querySelector('.timeline>.hint');
  if(photoHint)explanations.append(photoHint);
  early.firstChild.textContent = 'Rok 1826 je samostatný historický snímek. V mezilehlých krocích jsou jeho obrysy šedou referencí. Počítadlo pak sleduje datované objekty dnešního registru. ';
  const ruler=timeline.querySelector('.house-ticks');
  const axis=timeline.querySelector('.house-axis');
  const scroller=timeline.querySelector('.house-axis-scroll');
  const slider=$('buildingYear');
  let activeTick=null;
  function positionForYear(y){
    const i=years.findIndex(step=>step>=y);
    if(i<0)return Math.max(0,years.length-1);
    if(!i||years[i]===y)return i;
    return i-1+(y-years[i-1])/(years[i]-years[i-1]);
  }
  function updateAxis(reveal){
    if(!years.length)return;
    const pos=compareSites?years.length:positionForYear(year);
    slider.value=pos;
    slider.setAttribute('aria-valuetext',compareSites?'Porovnání roku 1826 a dneška':String(year));
    $('housePrev').disabled=!compareSites && year<=years[0];
    $('houseNext').disabled=compareSites||(!archiveData && year>=years.at(-1));
    const tick=Number.isInteger(pos)?ruler.children[pos]:null;
    if(activeTick!==tick){
      activeTick?.removeAttribute('aria-current');
      tick?.setAttribute('aria-current','step');activeTick=tick;
    }
    if(reveal && scroller.clientWidth){
      const x=8+(axis.clientWidth-16)*pos/Number(slider.max);
      if(x<scroller.scrollLeft+12||x>scroller.scrollLeft+scroller.clientWidth-12)
        scroller.scrollLeft=x-scroller.clientWidth/2;
    }
  }
  function goStep(i){
    if(i===years.length && archiveData){showComparison();return}
    const y=years[i];if(y===undefined)return;
    startYear=Math.max(1900,(years[i-1]??1899)+1);
    setYear(y);
  }
  function moveStep(direction){
    const i=compareSites?years.length-1:direction>0?Math.floor(positionForYear(year))+1:Math.ceil(positionForYear(year))-1;
    goStep(i);
  }
  function buildAxis(){
    const labels=years.map(String);if(archiveData)labels.push('1826 × dnes');
    const end=labels.length-1;
    ruler.replaceChildren();activeTick=null;slider.max=Math.max(1,end);slider.disabled=end<1;
    axis.style.minWidth=(Math.max(0,end)*21+20)+'px';
    labels.forEach((label,i)=>{
      const b=el('button',i===years.length?'Dnes':label,{type:'button',title:label,'aria-label':i===years.length?'Porovnat rok 1826 a dnešek':'Rok '+label});
      b.style.left=(100*i/Math.max(1,end))+'%';b.onclick=()=>{halt();goStep(i)};ruler.append(b);
    });
    updateAxis(true);
  }
  const planPanel = el('section',null,{class:'plan-panel'});
  planPanel.innerHTML = '<h2>Bydlení podle územního plánu</h2><label class="check"><input type="checkbox" id="housingZones" checked> Vyznačit rozvojové plochy pro bydlení</label><p class="plan-key"><i></i> Rozvoj bydlení. Přerušovaná hranice označuje Cihelnu, kde plán v severní části vylučuje rodinné domy.</p><details><summary>Vrstvy a podrobnosti plánu</summary><label class="check"><input type="checkbox" id="originalPlan"> Podložit mapu původním výkresem</label><p>Zelený obrys přibližuje hranice vybraných lokalit. Mimo ně mohou být další možnosti výstavby. Uvnitř mohou již stát domy nebo platit místní omezení. V severní části Cihelny (F) plán rodinné domy vylučuje.</p><p>Úplné znění po změně č. 2, účinné od 9. 11. 2022. Překreslení slouží k orientaci. <a href="https://www.slapanice.cz/progres/lib/files.php?id=14635" target="_blank" rel="noopener">Původní výkres ↗</a> · <a href="https://www.slapanice.cz/progres/lib/files.php?id=14630" target="_blank" rel="noopener">Podmínky pro jednotlivé lokality ↗</a></p></details>';
  planPanel.querySelector('details').append(el('p','Simulace doplňuje ilustrativní rodinné domy do vybraných rozvojových ploch. Rozestupy ponechávají místo zahradám a obsluze. Výpočet vynechává známé budovy včetně nedatovaných, cesty, vodní toky, les a místa s vyvýšeným povrchem. Neověřuje jednotlivé parcely, přípojky ani povolitelnost stavby. Modelové domy se do historických součtů nezapočítávají.'),el('a','Územní plán a studie lokalit ↗',{href:'https://www.slapanice.cz/platna-upd-pozorice/',target:'_blank',rel:'noopener'}));
  panel.before(planPanel);
  function focusPlan(sites) {
    if(!data||!sites?.length)return;
    const pts=sites.flatMap(site=>site.rings.flat());
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
    const w=canvas.clientWidth,h=canvas.clientHeight,base=Math.min(w/4400,h/3400);
    if(!base)return;
    zoom=Math.max(1,Math.min(8,w/(base*(right-left+90)),h/(base*(top-bottom+90))));
    const [west,south,east,north]=data.bbox;
    panX=(west+east-left-right)*base*zoom/2;
    panY=(bottom+top-south-north)*base*zoom/2;
  }
  const scenario=window.createHousingScenario?.({timeline,draw,focus:focusPlan,halt});
  $('housingZones').onchange=draw;
  $('originalPlan').onchange=async ()=>{
    planError='';
    if($('originalPlan').checked && !planImage){
      try{planImage=await load('uzemni-plan')}
      catch(error){planError=error.message;$('originalPlan').checked=false}
    }
    draw();
  };
  fetch('bydleni-plan.json').then(r=>{if(!r.ok)throw Error();return r.json()})
    .then(sites=>{planSites=sites;scenario?.setSites(sites);draw()})
    .catch(()=>{planError='Rozvojové plochy se nepodařilo načíst. Obnovte stránku.';draw()});
  const comparisonButton = el('button','Porovnat půdorysy 1826 × dnes',{type:'button',class:'outline'});
  const historicalTools = el('section',null,{class:'historical-tools'});
  historicalTools.innerHTML = '<p id="historicSummary"></p><label class="check"><input type="checkbox" id="archiveUnderlay" checked> Podložit mapou z roku 1826</label><label class="check" id="onlyDiffLabel" hidden><input type="checkbox" id="onlyDiff"> Jen místa bez protějšku</label><div id="changeLegend"></div>';
  historicalTools.prepend(comparisonButton);
  panel.prepend(historicalTools);
  $('archiveUnderlay').onchange = () => {
    if ($('archiveUnderlay').checked) {showPhoto=false;$('buildingPhoto').checked=false}
    draw();
  };
  $('onlyDiff').onchange = draw;
  comparisonButton.onclick = () => {
    halt();
    if (!archiveData) return;
    if (compareSites) setYear(baseline);
    else showComparison();
  };
  function showComparison() {
    setYear(2026);
    compareSites = true;
    updateAxis(true);
    sync();
    draw();
  }
  const openPlan=el('button','Územní plán a simulace →',{type:'button',class:'outline'});
  openPlan.onclick=()=>{halt();setYear(2026);scenario?.open('plan');draw();};
  function openPlanHash() {
    if (!data || !['#plan','#simulace'].includes(location.hash)) return;
    if(!active)switchMode(true);
    setYear(2026);
    scenario?.open(location.hash==='#simulace'?'built':'plan');
  }
  window.addEventListener('hashchange',openPlanHash);
  openPlan.className='housing-from-today';
  timeline.prepend(openPlan);
  const sheets = el('button', 'Otevřít původní mapové listy z roku 1826 ↗', {class:'outline'});
  sheets.onclick = () => {stop(); halt(); $('archiveSheets').showModal()};
  document.querySelector('aside').append(sheets);
  const notice = el('div','Načítám katastrální obrysy…',{id:'buildingNotice',role:'status'});$('viewport').append(notice);
  function halt(){clearTimeout(timer);timer=null;$('buildingPlay').textContent='▶ Přehrát domy';$('buildingPlay').setAttribute('aria-pressed','false')}
  function setYear(value){
    compareSites=false;
    selectedOld=null;
    selected=null;
    houseCard.hidden=true;
    $('houseDetail').textContent='Klepnutím na půdorys zobrazíte podrobnosti.';
    year=Number(value);
    startYear=Math.max(1900,Math.min(startYear,year));
    $('periodStart').max=Math.max(1900,year);
    $('periodStart').value=startYear;
    updateAxis(true);
    const label=String(year);
    $('buildingYear').setAttribute('aria-valuetext',label);
    $('buildingYearLabel').textContent=label;sync();draw()}
  function sync(){
    if(!active)return;
    $('leftTag').textContent='Údaj RÚIAN ≤ '+year;$('rightTag').hidden=true;
    if(!data)return;
    const archival = year === baseline && archiveData;
    document.body.classList.toggle('plan-mode',year===2026 && !compareSites);
    document.body.classList.toggle('historic-baseline',Boolean(archival));
    document.body.classList.toggle('site-comparison',compareSites);
    $('periodStart').disabled = Boolean(archival || compareSites || isolatePeriod);
    $('periodStart').parentElement.hidden = isolatePeriod;
    $('isolatePeriod').disabled = Boolean(archival || compareSites);
    $('unknownDates').disabled = isolatePeriod;
    if (isolatePeriod) $('leftTag').textContent='Přírůstky · '+year;
    scenario?.markMap();
    comparisonButton.disabled = !archiveData;
    comparisonButton.textContent = compareSites?'Zpět do roku 1826':'Porovnat půdorysy 1826 × dnes';
    $('onlyDiffLabel').hidden = !compareSites;
    panel.classList.toggle('endpoint-mode',Boolean(archival || compareSites));
    $('archiveUnderlay').parentElement.hidden = !(archival || compareSites);
    if (archiveData) {
      const counts = archiveData.counts;
      $('historicSummary').textContent = 'Rok 1826 · Pozořice '+counts['Pozořice']+' · Jezera '+counts.Jezera+'. Půdorysy v obkresleném výřezu podle hranic historických katastrů NPÚ.';
    }
    $('changeLegend').hidden = !compareSites;
    $('periodGain').previousSibling.textContent = compareSites?'Bez protějšku v roce 1826: ':archival?'Výchozí stav: ':'Přírůstek: ';
    $('periodTotal').previousSibling.textContent = compareSites?'Dnešní objekty: ':archival?'Rok 1826: ':isolatePeriod?'Ve vybraném roce: ':'Celkem do konce období: ';
    if (archival || compareSites) {
      $('leftTag').textContent = compareSites?'Změna místa · 1826 × dnes':'Obkreslené stavby · 1826';
      $('periodTotal').textContent = compareSites ? archiveData.modernCount : archiveData.historical.length;
      $('periodGain').textContent = compareSites ? archiveData.newCount : '—';
      $('periodGain').title = compareSites?'Bez zakreslené stavby v okruhu 12 m':'První doložený stav';
      $('buildingNotice').textContent = '';
      $('buildingStats').textContent = compareSites?'Barvy porovnávají obsazení místa ve dvou mapách. Datum zániku nebo novostavby vyžaduje další pramen.':'V počtu jsou i hospodářské a veřejné stavby. Klepnutím vyberete půdorys.';
      
      return;
    }
    const visible=data.buildings.filter(b=>C.visible(b,year,showUncertain,showUnknown,isolatePeriod));
    const dated = visible.filter(b => b.year !== null && !b.suspicious);
    const added = dated.filter(b => b.year >= (isolatePeriod ? year : startYear));
    $('periodTotal').textContent = dated.length;
    $('periodGain').textContent = '+' + added.length;
    $('periodGain').title = isolatePeriod ? String(year) : startYear + '–' + year;
    $('buildingStats').textContent=`${data.stats.total} objektů ve výřezu · ${data.stats.dated} s datem dokončení · ${data.stats.total-data.stats.dated} bez data`;
    $('buildingNotice').textContent=year===2026 && planError?planError:dated.length?'':`Pro rok ${isolatePeriod ? "" : "≤ "}${year} nejsou při tomto nastavení zařazené objekty. To neznamená, že zde tehdy nic nestálo.`;
    
  }
  function switchMode(value){window.atlasComments?.close();if(!value)houseCard.hidden=true;active=value;stop();halt();document.body.classList.toggle('building-mode',active);vectors.setAttribute('aria-pressed',active);photos.setAttribute('aria-pressed',!active);if(active)sync();else{select(index);updateReference()}draw()}
  vectors.onclick=()=>switchMode(true);photos.onclick=()=>switchMode(false);
  $('isolatePeriod').onchange=e=>{isolatePeriod=e.target.checked;selected=null;houseCard.hidden=true;sync();draw()};
  $('mapLabels').onchange = e => {showLabels = e.target.checked; draw()};
  $('periodStart').onchange = e => {
    halt();
    const value = e.target.valueAsNumber;
    if (Number.isFinite(value)) startYear = Math.max(1900, Math.min(year, Math.trunc(value)));
    e.target.value = startYear;
    sync();
    draw();
  };
  slider.oninput=()=>{
    halt();
    const pos=Number(slider.value),i=Math.floor(pos),a=years[i],b=years[i+1];
    if(pos>=years.length-.5 && archiveData){goStep(years.length);return}
    if(b===undefined || (a===baseline && pos-i<.5)){goStep(i);return}
    if(a===baseline){goStep(i+1);return}
    setYear(Math.round(a+(b-a)*(pos-i)));
  };
  slider.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
    if(!delta && !['Home','End'].includes(e.key))return;
    e.preventDefault();halt();
    if(delta){if(!(delta>0?$('houseNext'):$('housePrev')).disabled)moveStep(delta)}
    else goStep(e.key==='Home'?0:Number(slider.max));
  };
  $('housePrev').onclick=()=>{halt();moveStep(-1)};
  $('houseNext').onclick=()=>{halt();moveStep(1)};
  function next(){
    if(!$('houseNext').disabled){moveStep(1)}
    else {halt();setYear(2026);return}
    timer=setTimeout(next,Number($('buildingSpeed').value));
  }
  $('buildingPlay').onclick=()=>{if(timer){halt();return}if(!years.length)return;if(year>=years.at(-1))goStep(0);$('buildingPlay').textContent='Ⅱ Pozastavit';$('buildingPlay').setAttribute('aria-pressed','true');timer=setTimeout(next,Number($('buildingSpeed').value))};
  $('uncertainDates').onchange=e=>{showUncertain=e.target.checked;halt();refreshYears();sync();draw()};
  $('unknownDates').onchange=e=>{showUnknown=e.target.checked;sync();draw()};
  $('buildingPhoto').onchange=async e=>{showPhoto=e.target.checked;if(showPhoto)$('archiveUnderlay').checked=false;if(showPhoto&&!photo)try{photo=await load('current')}catch(error){showPhoto=false;e.target.checked=false;$('buildingNotice').textContent=error.message}draw()};
  function refreshYears(){years=[...new Set(data.buildings.filter(b=>b.year>=1900&&!b.suspicious&&(showUncertain||!b.uncertain)).map(b=>b.year))].sort((a,b)=>a-b);if(!years.includes(2026))years.push(2026);if(archiveData)years.unshift(baseline);buildAxis();$('buildingPlay').disabled=!years.length}
  async function loadHistoricalTraces() {
    try {
      const response = await fetch('footprints-1826.json?v=1');
      if (!response.ok) throw new Error('Obrysy roku 1826 se nepodařilo načíst.');
      archiveData = await response.json();
      const relations = Object.values(archiveData.modern);
      const old = archiveData.historical;
      archiveData.modernCount = relations.length;
      archiveData.newCount = relations.filter(v=>v==='unmatched').length;
      const missing = old.filter(b=>b.relation==='unmatched').length;
      const legend = $('changeLegend');
      const entries = [
        ['#006d74','Nově zastavěné místo · '+archiveData.newCount+' dnešních obrysů'],
        ['#ac2054','Bez dnešního obrysu v okolí · '+missing+' historických půdorysů'],
        ['#9b7339','Blízké obrysy · nejistá shoda'],
        ['#738579','Významný překryv zástavby']
      ];
      for (const [color,label] of entries) {
        const row=el('div',label), swatch=el('i',null,{class:'site-swatch'});
        swatch.style.backgroundColor=color;
        row.prepend(swatch);legend.append(row);
      }
      const absent = old.filter(b=>b.relation==='unmatched');
      let example = 0;
      const locate = el('button','Ukázat dřívější stavbu bez protějšku →',{class:'textlink',type:'button'});
      const focusReviewed = building => {
        const [x,y]=C.center(building), [west,south,east,north]=data.bbox;
        zoom=5;
        const scale=Math.min(canvas.clientWidth/4400,canvas.clientHeight/3400)*zoom;
        panX=((west+east)/2-x)*scale;
        panY=(y-(south+north)/2)*scale;
        historicalDetail(building);
      };
      locate.onclick = () => {
        const building = absent[example];
        example = (example+1) % absent.length;
        focusReviewed(building);
        locate.textContent='Další místo bez dnešního protějšku →';
      };
      if (absent.length) legend.append(locate);
      legend.append(el('p','Fotografická kontrola zachycuje i střechy, pro které RÚIAN v místě nemá odpovídající půdorys.'),
        el('a','Otevřít kontrolu všech 113 míst →',{href:'revize.html'}));
      refreshYears();
      const requestedYear=Number(new URLSearchParams(location.search).get('rok'));
      setYear(requestedYear===baseline || (Number.isInteger(requestedYear) && requestedYear>=1900 && requestedYear<=2026) ? requestedYear : baseline);
      if (location.hash === '#rozdily') showComparison();
      openPlanHash();
      const requested = /^#revize-(\d+)$/.exec(location.hash);
      const target = requested && old.find(b=>b.id===Number(requested[1]) && b.relation!=='overlap');
      if(target){showComparison();focusReviewed(target)}
      if (active && zoom===1 && panX===0 && panY===0) {
        const scale=Math.min(canvas.clientWidth/4400,canvas.clientHeight/3400);
        zoom=Math.min(5,Math.min(canvas.clientWidth/1600,canvas.clientHeight/1600)/scale);
        if (!Number.isFinite(zoom)) zoom=1;
        panX=-200*scale*zoom;panY=225*scale*zoom;
      }
      draw();
      archiveImage = await load('1826');
      draw();
    } catch(error) {
      $('historicSummary').textContent=error.message;
    }
  }
  const relationText = {
    overlap:'Na místě se půdorysy významně překrývají. Mohlo dojít k přestavbě či náhradě stavby.',
    near:'V okruhu 12 m je druhý půdorys. Polohová nepřesnost nebo změněný tvar neumožňují rozhodnout o shodě.',
    unmatched:'V porovnávané druhé vrstvě chybí protějšek do vzdálenosti 12 m.'
  };
  function historicalDetail(building) {
    selectedOld=building.id;selected=null;
    const area=$('houseDetail');
    area.replaceChildren(el('h3',building.settlement+' · půdorys '+building.id),
      el('p','Zachycen ve stabilním katastru roku 1826. Číslo slouží k identifikaci v atlasu.'),
      el('strong',building.relation==='unmatched'?'Místo bez dnešního protějšku':'Srovnání s dneškem'),
      el('p',relationText[building.relation]),
      el('a','Porovnat s původní kresbou ↗',{href:'#1826'}));
    appendDiscussion(area,'1826',building.id);
    showCard();
    area.querySelector('a').onclick=e=>{e.preventDefault();index=0;switchMode(false)};
    if (building.relation!=='overlap') area.append(el('p'),el('a','Fotografie 1953, 2000 a dnešek · výsledek kontroly →',
      {href:'revize.html#'+building.id}));
    draw();
  }
  function siteHit(x,y) {
    if (!archiveData || (year!==baseline && !compareSites)) return false;
    const differencesOnly = compareSites && $('onlyDiff').checked;
    const historic = archiveData.historical.find(b=>
      (!differencesOnly || b.relation==='unmatched') && C.contains(x,y,b.rings));
    if (historic) historicalDetail(historic);
    else if (compareSites) {
      const current=data.buildings.find(b=>archiveData.modern[b.id] &&
        (!differencesOnly || archiveData.modern[b.id]==='unmatched') && C.contains(x,y,b.rings));
      if (current) {
        selectedOld=null;detail(current);
        $('houseDetail').append(el('p',relationText[archiveData.modern[current.id]]));
      }
    }
    return true;
  }
  function paintHistorical(ctx,path) {
    if (!archiveData || (isolatePeriod && year!==baseline && !compareSites)) return false;
    const isBaseline = year===baseline;
    const differencesOnly = compareSites && $('onlyDiff').checked;
    if (compareSites) for (const b of data.buildings) {
      const relation=archiveData.modern[b.id];
      if (!relation || (differencesOnly && relation!=='unmatched')) continue;
      path(b.rings);
      ctx.fillStyle={unmatched:'#006d74',near:'#c3a071',overlap:'#93a398'}[relation];
      ctx.fill('evenodd');
      ctx.strokeStyle=b===selected?'#ffb01a':'#405952';ctx.lineWidth=b===selected?3:.65;ctx.stroke();
    }
    for (const b of archiveData.historical) {
      if (differencesOnly && b.relation!=='unmatched') continue;
      path(b.rings);
      if (isBaseline || (compareSites && b.relation==='unmatched')) {
        ctx.fillStyle=isBaseline?'#964552':'#ac2054';ctx.fill('evenodd');
      }
      ctx.strokeStyle=isBaseline?'#58232e':compareSites?
        ({unmatched:'#701131',near:'#956b35',overlap:'#53675c'}[b.relation]):'#a7a59b';
      ctx.lineWidth=isBaseline?1:compareSites?1.2:.8;
      if (b.id===selectedOld) {ctx.lineWidth=3;ctx.strokeStyle='#ffad17'}
      ctx.stroke();
    }
    return Boolean(isBaseline || compareSites);
  }
  function appendDiscussion(area,kind,id){const button=el('button','Komentáře ke stavbě',{type:'button',class:'house-comment','aria-controls':'atlasComments'});button.onclick=()=>window.atlasComments.open('pozorice:'+kind+':'+id);area.append(button)}
  function detail(b){selectedOld=null;selected=b;const area=$('houseDetail');area.replaceChildren();area.append(el('h3',b.number?'Dům č. '+b.number:'Objekt bez čísla'),el('p',uses[b.use]||'Stavební objekt'),el('p','Evidované dokončení · RÚIAN'),el('strong',C.dateLabel(b)),el('h4','Jistota údaje'),el('p',C.confidence(b)),el('h4','Doložené stáří'),el('p',C.historicalEvidence(archiveData?.modern[b.id])),el('p','Přesný rok vzniku dnešního domu není doložen samostatným pramenem.'),el('p','Obrys: '+(b.geometrySource===1?'digitální katastrální mapa':'účelová katastrální mapa')+' · aktuální geometrie'));
    const photo=window.PozoricePhotoReview?.[b.id];
    if(photo){area.append(el('h4','Kontrola historických snímků'),el('strong',photo.evidenceYear?'Zástavba místa nejpozději '+photo.evidenceYear:'Vizuální kontrola bez jistého závěru'),el('p',photo.note),el('p','Nejde o ověřený rok vzniku dnešního domu ani o potvrzenou chybu RÚIAN.'),el('a','Porovnat snímky a evidované datum →',{href:'datovani.html#dum-'+b.id}));}
    const rso=window.PozoriceRSO?.[b.id];
    area.append(el('h4','Období podle ČSÚ / RSO'));
    if(rso){
      area.append(el('strong',rso.period));
      if(rso.periods.length)area.append(el('p','Výstavba nebo rekonstrukce domu dle SLDB. Údaj nerozlišuje původní stavbu od pozdější rekonstrukce; nejde o přesné datum kolaudace.'));
      if(rso.differentPeriods)area.append(el('p','Vchody mají různá evidovaná období. Nejsou sloučena do jednoho roku výstavby.'));
      if(rso.entrances.length>1 || !rso.periods.length){
        const list=el('ul');for(const e of rso.entrances)list.append(el('li','Vchod '+e.entrance+': '+e.period));area.append(list);
      }
      area.append(el('p','Hromadný export ČSÚ · staženo 3. 11. 2026'),el('a','Zdroj: záznamy budovy v exportu RSO ↗',{href:rso.url,target:'_blank',rel:'noopener'}),el('p'),el('a','Číselník období ČSÚ ↗',{href:window.PozoriceRSOMeta.codebook,target:'_blank',rel:'noopener'}),el('p'));
    }else area.append(el('p','Objekt nebyl nalezen v exportu budov s číslem domovním pro Pozořice. Nejde o doklad stáří ani neexistence stavby.'));
    area.append(el('a','Otevřít záznam RÚIAN ↗',{href:'https://vdp.cuzk.gov.cz/vdp/ruian/stavebniobjekty/'+b.id,target:'_blank',rel:'noopener'}));area.append(el('p'),el('a','Podrobný 3D atlas ↗',{href:'../3D/#dum-'+b.id}));area.append(el('p'),el('a','Ověřit období výstavby v registru ČSÚ ↗',{href:'https://apl2.czso.cz/irso4/vyhlkod.jsp',target:'_blank',rel:'noopener'}),el('p','Máte kolaudační rozhodnutí, stavební spis nebo datovanou fotografii? Do komentáře uveďte rok a zdroj. Komentář se automaticky nestává ověřeným datem.'));const modelLink=el('a','Přiblížit dům v maketě',{href:'?pohled=maketa&rok='+year+'#dum-'+b.id});
    modelLink.onclick=e=>{if(!window.atlasMaketa||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;e.preventDefault();window.atlasMaketa.openHouse(b);};
    area.prepend(modelLink);appendDiscussion(area,'ruian',b.id);showCard();draw()}
  function focus(b){halt();if(isolatePeriod){if(b.year&&!b.suspicious)setYear(b.year);else{isolatePeriod=false;$('isolatePeriod').checked=false}}if(compareSites||year===baseline)setYear(b.year||2026);if(b.uncertain){showUncertain=true;$('uncertainDates').checked=true;refreshYears()}if(!b.year||b.suspicious){showUnknown=true;$('unknownDates').checked=true}else if(year<b.year)setYear(b.year);const [x,y]=C.center(b),[xmin,ymin,xmax,ymax]=data.bbox;zoom=5;const scale=Math.min(canvas.clientWidth/4400,canvas.clientHeight/3400)*zoom;panX=-((x-(xmin+xmax)/2)*scale);panY=(y-(ymin+ymax)/2)*scale;detail(b);sync();draw()}
  $('houseSearch').oninput=e=>{const q=e.target.value.trim().toLocaleLowerCase('cs');const results=$('houseResults');results.replaceChildren();if(!q||!data)return;const found=data.buildings.filter(b=>String(b.id)===q||(b.number||'').split(/[,; ]+/).includes(q));if(!found.length){results.textContent='Takové číslo ve výřezu není.';return}for(const b of found.slice(0,10)){const button=el('button',(b.number?'Číslo '+b.number:'Bez čísla')+' · '+(b.year||'bez data'),{type:'button'});button.onclick=()=>focus(b);results.append(button)}};
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
  canvas.addEventListener('pointerup',e=>{if(!active||!data||!lastDraw||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;const r=canvas.getBoundingClientRect(),d=lastDraw;const x=data.bbox[0]+(e.clientX-r.left-d.x)/d.iw*4400,y=data.bbox[3]-(e.clientY-r.top-d.y)/d.ih*3400;if(siteHit(x,y))return;const hit=data.buildings.find(b=>C.visible(b,year,showUncertain,showUnknown,isolatePeriod)&&C.contains(x,y,b.rings));if(hit)detail(hit)});
  function render(ctx,d,surface=false){
    if(!surface){lastDraw=d;window.atlasMaketa?.sync(d);ctx.fillStyle='#efeee4';ctx.fillRect(0,0,d.w,d.h);}
    if(!data)return;
    if((year===baseline||compareSites)&&archiveImage&&$('archiveUnderlay').checked){
      ctx.globalAlpha=.5;ctx.drawImage(archiveImage,d.x,d.y,d.iw,d.ih);ctx.globalAlpha=1;
    }else if(showPhoto&&photo){ctx.globalAlpha=.38;ctx.drawImage(photo,d.x,d.y,d.iw,d.ih);ctx.globalAlpha=1}
    const px=x=>d.x+(x-data.bbox[0])/4400*d.iw,py=y=>d.y+(data.bbox[3]-y)/3400*d.ih;
    const path=(rings,close=true)=>{ctx.beginPath();for(const ring of rings){ring.forEach(([x,y],i)=>i?ctx.lineTo(px(x),py(y)):ctx.moveTo(px(x),py(y)));if(close)ctx.closePath()}};
    const planning=year===2026 && !compareSites;
    if(planning && $('originalPlan').checked && planImage){
      ctx.globalAlpha=.72;ctx.drawImage(planImage,d.x,d.y,d.iw,d.ih);ctx.globalAlpha=1;
    }
    window.paintArchiveSketch?.(ctx,d);
    const zones=planning && $('housingZones').checked ? planSites : null;
    if(zones)for(const site of zones){
      path(site.rings);
      if(site.code==='F')ctx.setLineDash([5,3]);
      else {ctx.fillStyle='rgba(85,173,89,.23)';ctx.fill()}
      ctx.strokeStyle='#428250';ctx.lineWidth=1.4;ctx.stroke();ctx.setLineDash([]);
    }
    path(data.boundary);ctx.setLineDash([5,5]);ctx.lineWidth=1;ctx.strokeStyle='#a4b49c';ctx.stroke();ctx.setLineDash([]);
    for(const street of data.streets){path(street.paths,false);ctx.lineWidth=Math.max(1.5,Math.min(5,zoom));ctx.strokeStyle=showPhoto?'#ffffff99':'#d2d5c6';ctx.stroke()}
    const endpoint=paintHistorical(ctx,path);
    if(!endpoint) for(const b of data.buildings){if(!C.visible(b,year,showUncertain,showUnknown,isolatePeriod))continue;path(b.rings);const unknown=b.year===null||b.suspicious;
      if(!surface){ctx.fillStyle=unknown?'#a6aaa066':b.year>=startYear?'#e54e18':b.uncertain?'#b5a17a':'#365d50';ctx.fill('evenodd');ctx.strokeStyle=unknown?'#858b82':b.uncertain?'#786c51':'#254a3e';ctx.lineWidth=b===selected?2.5:.65;ctx.stroke();if(b===selected){ctx.strokeStyle='#f5a623';ctx.lineWidth=3;ctx.stroke()}}
      if(showLabels&&zoom>=4&&b.number){const [x,y]=C.center(b);ctx.font='10px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.strokeText(b.number,px(x),py(y)-3);ctx.fillStyle='#213a32';ctx.fillText(b.number,px(x),py(y)-3)}
    }
    if(planning)scenario?.draw(ctx,path);
    if(showLabels&&zoom>=2){ctx.font='11px sans-serif';ctx.textAlign='center';for(const street of data.streets){const pts=street.paths[0],p=pts[Math.floor(pts.length/2)];ctx.lineWidth=3;ctx.strokeStyle='#f3f1e9';ctx.strokeText(street.name,px(p[0]),py(p[1]));ctx.fillStyle='#687463';ctx.fillText(street.name,px(p[0]),py(p[1]))}}
    if(zones && showLabels && zoom>=2){
      ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;
      for(const site of zones){
        const [x,y]=C.center(site);
        const label=zoom>=4?site.name+' · '+site.code:site.code;
        ctx.strokeStyle='#faf9ef';ctx.strokeText(label,px(x),py(y));
        ctx.fillStyle='#25592e';ctx.fillText(label,px(x),py(y));
      }
    }
    if(surface)return;
    const metres=zoom>=3?100:500,length=metres/4400*d.iw;ctx.fillStyle='#203b36';ctx.fillRect(d.w-30-length,d.h-28,length,3);ctx.font='11px sans-serif';ctx.textAlign='right';ctx.fillText(metres+' m',d.w-30,d.h-36);
  }
  function openLinkedHouse(){
    const hash=/^#dum-(\d+)$/.exec(location.hash);
    const b=hash&&data?.buildings.find(b=>b.id===Number(hash[1]));
    if(!b)return;
    switchMode(true);
    if(b.uncertain&&!showUncertain){showUncertain=true;$('uncertainDates').checked=true;refreshYears()}
    const first=b.year&&!b.suspicious?years.find(y=>y!==baseline&&y>=b.year):null;
    const requested=Number(new URLSearchParams(location.search).get('rok'));
    setYear(requested>=1900&&requested<=2026?requested:first||2026);focus(b);
  }
  window.addEventListener('hashchange',openLinkedHouse);
  window.houses={
    get state(){return {year,startYear,showUncertain,showUnknown,isolatePeriod,compareSites,
      archive:archiveData,onlyDiff:$('onlyDiff').checked,selected:selected?.id,selectedOld,
      models:year===2026&&!compareSites ? scenario?.models : null};},
    paintSurface(ctx,d){render(ctx,d,true);},
    pickSurface(x,z){return siteHit(x-585181.312524671,-1158921.9314414328-z);},
    pickModel(id,historic){
      if(historic){const b=archiveData?.historical.find(item=>item.id===id);if(b)historicalDetail(b);}
      else {const b=data?.buildings.find(item=>item.id===id);if(b)detail(b);}
    },
    setMapPose(x,z,level){
      zoom=Math.max(1,Math.min(48,level));
      const scale=Math.min(canvas.clientWidth/4400,canvas.clientHeight/3400)*zoom;
      panX=(539-x)*scale;panY=(1499-z)*scale;
    },
    get active(){return active},get discussion(){return active && (selected?'pozorice:ruian:'+selected.id:selectedOld?'pozorice:1826:'+selectedOld:null)},get catalog(){return data?.buildings||[]},draw:render,sync,halt};
  document.body.classList.add('building-mode');
  if (location.hash === '#1826') openCadastre();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()});
  $('sources').addEventListener('close',halt);for(const id of ['sourcesOpen','historyOpen','creditsOpen'])$(id).addEventListener('click',halt);
  fetch('buildings.json?v=20261101-1').then(r=>{if(!r.ok)throw Error('Data budov nejsou dostupná.');return r.json()}).then(d=>{data=d;refreshYears();loadHistoricalTraces().then(openLinkedHouse);$('buildingNotice').textContent='';sync();draw();const s=d.stats;const note=el('section',null,{class:'building-method'});note.innerHTML='<h3>Domy v čase · co přesně animujeme</h3>';note.append(el('p',`Ve výřezu je ${s.total} stavebních objektů přiřazených k Pozořicím, včetně nečíslovaných objektů vybraných polohou v katastru. ${s.dated} má vyplněné datum dokončení; ${s.uncertain} dat připadá na 1. leden nebo 31. prosinec a je zde zvlášť označeno kvůli neověřené přesnosti dne a měsíce. Samotné datum na hranici roku neznamená, že je chybný i evidovaný rok. Jde o naši kontrolu, nikoli oficiální klasifikaci registru.`),el('p','Obrysy pocházejí z aktuální vrstvy StavebniObjekt RÚIAN, zdrojem geometrie je DKM nebo UKM uvedená v detailu. Časový filtr používá výhradně atribut dokonceni. Údaje platiod a datum aktualizace nejsou použity jako stáří stavby. U společných dat není doloženo pořadí výstavby jednotlivých domů. Chybějící data ani data označená jako nesprávná se nedoplňují odhadem.'),el('p','Shluky na konci let 1919, 1945, 1960, 1970, 1980, 1990 a 2000 mohou souviset se souhrnnými obdobími starších evidencí. Nepřevádíme je na vymyšlené jednotlivé roky. Ani konkrétní den v registru neznamená nezávisle ověřený počátek původní stavby. U některých objektů může datum souviset s rekolaudací.'),el('p','První krok vychází z ručně obkreslených barevných stavebních ploch císařských otisků. Zahrnuje sídelní jádra Pozořic a Jezer a zachycené přilehlé stavby. Zvlášť jsou počítány čitelně oddělené stavební plochy. V jedné usedlosti může být více půdorysů. Počty podle katastru vycházejí z průniku s hranicemi stabilního katastru evidovanými NPÚ. Porovnání používá dnešní RÚIAN v kontrolovaném výřezu. Překryv znamená společnou plochu alespoň 4 m² a 30 % menšího půdorysu. Při menším překryvu či odstupu do 12 m je shoda nejistá. Hranice 12 m je zvolená tolerance. Zánik nebo totožnost konkrétní budovy vyžaduje další prameny. Data RÚIAN stažena 1. 11. 2026; souřadnice S-JTSK / EPSG:5514.'),el('a','Zdroj obrysů a atributů ČÚZK ↗',{href:d.source,target:'_blank',rel:'noopener'}),el('p'),el('a','ČSÚ: metodika data dokončení a rekolaudace ↗',{href:'https://csu.gov.cz/rso/nejcastejsi-dotazy-k-metodice-zapisu-tea',target:'_blank',rel:'noopener'}));if(window.PozoriceRSOMeta){const m=window.PozoriceRSOMeta;note.append(el('h3','Doplnění z RSO'),el('p',`Hromadný export ČSÚ z 3. 11. 2026: ${m.matched} objektů atlasu propojeno podle kódu RÚIAN, ${m.withPeriod} s určeným obdobím výstavby nebo rekonstrukce. Vchody zůstávají rozlišené. Kódy Nedefinováno, Nezjištěno a prázdné údaje nepředstavují rok. Časová osa nadále používá evidované dokončení RÚIAN; interval RSO se nepřevádí na vymyšlený přesný rok.`))}$('sources').append(note)}).catch(e=>{$('buildingNotice').textContent=e.message+' Staré mapy a snímky jsou k dispozici v druhém režimu.';$('buildingStats').textContent='Načtení selhalo.'});
})();
