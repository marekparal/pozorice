(() => {
  const records=Object.values(window.PozoricePhotoReview),meta=window.PozoricePhotoReviewMeta;
  const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
  const filter=document.getElementById('filter'),list=document.getElementById('records');
  document.getElementById('summary').textContent='Zkontrolováno '+meta.candidateCount+' kandidátů. U '+meta.olderStructureCount+' je na snímku patrná zástavba před evidovaným datem: '+meta.earliest1953+' již v roce 1953 a '+meta.earliest2000+' nejpozději v roce 2000. Nejde o potvrzené chyby registru.';
  document.getElementById('scope').textContent=meta.scope;
  function render(){list.replaceChildren();for(const r of records.filter(r=>filter.value==='all'||r.status===filter.value).sort((a,b)=>b.year-a.year||a.id-b.id)){
    const label=r.number?'Dům č. '+r.number:'Objekt bez čísla · '+r.id;
    const article=node('article');article.id='dum-'+r.id;
    article.append(node('h2',label),node('p','Evidované dokončení RÚIAN: '+r.date+' · kód '+r.id));
    const status=node('p',r.evidenceYear?'Zástavba místa doložena nejpozději v roce '+r.evidenceYear:'Závěr zatím neuzavřen');status.className='status';article.append(status,node('p',r.note));
    const gallery=node('div');gallery.className='gallery';const labels=node('div');labels.className='labels';for(const y of ['1826','1953','2000','Současný podklad'])labels.append(node('span',y));const img=node('img');img.src=r.image;img.alt='Stejná poloha: '+label+' v letech 1826, 1953, 2000 a na současném podkladu; červeně dnešní obrys';img.loading='lazy';img.width=880;img.height=220;gallery.append(labels,img);article.append(gallery);
    const actions=node('p');actions.className='actions';for(const [text,url] of [['Detail v atlasu','./#dum-'+r.id],['Záznam RÚIAN','https://vdp.cuzk.gov.cz/vdp/ruian/stavebniobjekty/'+r.id],['Otevřít výřez',r.image]]){const a=node('a',text);a.href=url;actions.append(a)}article.append(actions);list.append(article);
  }}
  function linked(){const id=Number(location.hash.replace('#dum-',''));const r=records.find(r=>r.id===id);if(r)filter.value=r.status;render();if(r)document.getElementById('dum-'+id)?.scrollIntoView()}
  filter.onchange=render;window.addEventListener('hashchange',linked);linked();
})();