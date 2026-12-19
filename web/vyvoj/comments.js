// Komentáře k atlasu jen ke čtení. Zdrojem je soubor ../data/comments.json:
// { "comments": [ { "thread": "pozorice:ruian:<kód>", "author": "…", "date": "RRRR-MM-DD", "text": "…" } ] }
// Vlákna: "pozorice:atlas" (celý atlas), "pozorice:ruian:<kód>" (stavba), "pozorice:1826:<číslo>" (půdorys z roku 1826).
(() => {
  const general='pozorice:atlas';
  const dialog=document.createElement('section');
  dialog.id='atlasComments';dialog.hidden=true;dialog.setAttribute('aria-labelledby','discussionTitle');
  dialog.innerHTML=`<button type="button" id="discussionClose" class="close" aria-label="Zavřít komentáře">×</button>
    <small>MÍSTNÍ ATLAS · POZOŘICE</small><h2 id="discussionTitle">Komentáře</h2>
    <label for="discussionSearch">Najít dům podle čísla nebo kódu RÚIAN</label>
    <input type="search" id="discussionSearch" placeholder="Např. 125" autocomplete="off">
    <div id="discussionResults"></div><button type="button" id="discussionGeneral">Komentáře k celému atlasu</button>
    <section data-text-comments aria-label="Veřejné komentáře"></section>`;
  document.querySelector('aside').append(dialog);
  const tab=document.createElement('button');tab.type='button';tab.textContent='Komentáře';
  tab.setAttribute('aria-controls','atlasComments');tab.setAttribute('aria-pressed','false');
  document.querySelector('.view-switch').append(tab);
  const find=id=>document.getElementById(id),wall=dialog.querySelector('[data-text-comments]');
  const search=find('discussionSearch'),results=find('discussionResults');
  let currentKey, previousButtons=[], loading;
  const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
  function load(){
    return loading??=fetch('../data/comments.json').then(r=>{if(!r.ok)throw new Error('comments');return r.json()})
      .then(data=>Array.isArray(data.comments)?data.comments:[]);
  }
  function close(){
    if(dialog.hidden)return;
    dialog.hidden=true;document.body.classList.remove('comments-mode');tab.setAttribute('aria-pressed','false');
    previousButtons.forEach(([button,value])=>button.setAttribute('aria-pressed',value));
    const url=new URL(location.href);url.searchParams.delete('discussion');if(url.hash==='#comments')url.hash='';
    history.replaceState(history.state,'',url);
  }
  function title(key){
    if(key===general)return 'Komentáře k atlasu';
    const [,kind,id]=key.split(':');
    if(kind==='1826')return 'Půdorys '+id+' · katastr 1826';
    const b=window.houses.catalog.find(b=>String(b.id)===id);
    return (b?.number?'Dům č. '+b.number:'Stavební objekt')+' · RÚIAN '+id;
  }
  function render(key,comments){
    if(currentKey!==key)return;
    const own=comments.filter(c=>c&&c.thread===key).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    const list=make('div','static-comments');
    if(!own.length)list.append(make('p','static-comments__empty',key===general?'K atlasu zatím není žádný komentář.':'K této stavbě zatím není žádný komentář.'));
    for(const c of own){
      const item=make('article','static-comment');
      const date=/^\d{4}-\d{2}-\d{2}$/.test(c.date||'')?c.date.split('-').reverse().map(Number).join('. '):'';
      item.append(make('p','static-comment__meta',[c.author,date].filter(Boolean).join(' · ')),make('p','static-comment__text',String(c.text??'')));
      list.append(item);
    }
    list.append(make('p','static-comments__note','Komentáře jsou v této verzi atlasu jen ke čtení.'));
    wall.replaceChildren(list);
  }
  function open(key){
    stop();window.houses.halt();
    const url=new URL(location.href);
    if(dialog.hidden){
      previousButtons=[...document.querySelectorAll('.view-switch button[aria-pressed]')].filter(b=>b!==tab).map(b=>[b,b.getAttribute('aria-pressed')]);
      previousButtons.forEach(([b])=>b.setAttribute('aria-pressed','false'));
      dialog.hidden=false;document.body.classList.add('comments-mode');tab.setAttribute('aria-pressed','true');
    }
    url.searchParams.set('discussion',key);history.replaceState(history.state,'',url);
    search.value='';results.replaceChildren();find('discussionGeneral').hidden=key===general;
    find('discussionTitle').textContent=title(key);
    if(currentKey===key)return;currentKey=key;
    wall.replaceChildren(make('p','static-comments__empty','Načítám komentáře…'));
    load().then(comments=>render(key,comments),()=>{if(currentKey===key)wall.replaceChildren(make('p','static-comments__empty','Komentáře se nepodařilo načíst.'))});
  }
  search.oninput=()=>{
    results.replaceChildren();const q=search.value.trim();if(!q)return;
    const matches=window.houses.catalog.filter(b=>String(b.id)===q||String(b.number||'').split(/[,; ]+/).includes(q)).slice(0,12);
    if(!matches.length){results.textContent=window.houses.catalog.length?'Takové číslo se v atlasu nenašlo.':'Načítám seznam domů…';return}
    for(const b of matches){const key='pozorice:ruian:'+b.id,button=document.createElement('button');button.type='button';button.textContent=title(key);button.onclick=()=>open(key);results.append(button)}
  };
  tab.onclick=()=>open(currentKey||general);
  find('atlasDiscuss').removeAttribute('aria-haspopup');
  find('atlasDiscuss').onclick=()=>open(window.houses.discussion||general);
  find('discussionClose').onclick=()=>{close();tab.focus()};
  find('discussionGeneral').onclick=()=>open(general);
  window.atlasComments={open,close};
  const key=new URLSearchParams(location.search).get('discussion');
  if(key===general||/^pozorice:(?:1826|ruian):[1-9]\d{0,9}$/.test(key||''))open(key);
})();
