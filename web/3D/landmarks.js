'use strict';
function createTownLandmarks({models,show,fly,terrainHeight,reveal}){
  const data=TownLandmarkData,byId=new Map(data.items.map(x=>[x.building,x])),modelById=new Map(models.map(m=>[m.id,m]));
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  function focus(id){const m=modelById.get(id);if(!m)return;reveal(m.id);show(m);fly(new THREE.Vector3(m.x,terrainHeight(m.x,m.z)+5,m.z),new THREE.Vector3(-65,100,120));document.querySelector('#houseCard').scrollTop=0;}
  const panel=make('details');panel.id='landmarksPanel';panel.append(make('summary','Památky a veřejné budovy'));
  const note=make('p','Vyberte místo v seznamu nebo klikněte na jeho budovu v modelu.','hint');panel.append(note);
  for(const category of ['Památka','Zámecký areál','Veřejná budova']){
    panel.append(make('h3',category==='Památka'?'Památky':category==='Veřejná budova'?'Veřejné budovy':category));
    for(const item of data.items.filter(x=>x.category===category&&modelById.has(x.building))){const b=make('button',item.name,'landmark-item');b.type='button';b.onclick=()=>focus(item.building);panel.append(b);}
  }
  document.querySelector('#placeLocations').before(panel);
  function append(model,parent){const item=byId.get(model.id);if(!item)return false;
    document.querySelector('#houseName').textContent=item.name;
    const section=make('section',undefined,'landmark-story');section.append(make('p',item.category+' · '+item.address,'landmark-address'));
    for(const text of item.facts)section.append(make('p',text));
    if(item.phone||item.email){const contact=make('p');for(const [text,url] of [[item.phone,item.phone?'tel:'+item.phone:null],[item.email,item.email?'mailto:'+item.email:null]])if(url){const a=make('a',text);a.href=url;contact.append(a,make('br'));}section.append(contact);}
    const links=make('ul');for(const [label,url] of item.links){const li=make('li'),a=make('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener';li.append(a);links.append(li);}section.append(links);
    if(item.related?.length){const related=make('div',undefined,'landmark-related');related.append(make('p','Související místa'));for(const id of item.related){const other=byId.get(id);if(!other)continue;const b=make('button',other.name);b.type='button';b.onclick=()=>focus(id);related.append(b);}section.append(related);}
    section.append(make('p','Zdroje zkontrolovány '+data.checked.split('-').reverse().join('.')+'. Popis místa nezaručuje přístupnost interiéru.','hint'));parent.append(section);return true;
  }
  return {append,focus};
}
