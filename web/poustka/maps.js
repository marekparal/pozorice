'use strict';
const layers=[
  ['1826','1826','Císařský otisk stabilního katastru'],
  ['historical','1953','Historické ortofoto CENIA'],
  ['1985','1985','24. srpna · Landsat 5 · 30 m'],
  ['1995','1995','5. září · Landsat 5 · 30 m'],
  ...[2000,2012,2016,2018,2020,2022].map(year=>[String(year),String(year),'Archivní ortofoto ČÚZK']),
  ['2024','2024','17. června · ortofoto ČÚZK']
];
const byId=id=>document.getElementById(id);
const years=byId('years'),split=byId('divider'),stage=byId('comparison');
const sides=['left','right'];
const revisions={left:0,right:0},errors={left:'',right:''};
async function show(side){
  const idx=byId(side).selectedIndex,[key,year,description]=layers[idx];
  const revision=++revisions[side],file=key+'.webp';
  if(side==='right'){
    years.value=idx;years.setAttribute('aria-valuetext',year+' · '+description);
    byId('period').textContent=year;
  }
  try{
    const image=new Image();image.src=file;await image.decode();
    if(revisions[side]!==revision)return;
    byId(side+'Photo').src=file;byId(side+'Photo').alt=year+' · '+description;
    byId(side+'Tag').textContent=year;byId(side+'File').href=file;
    byId(side+'File').textContent=(side==='left'?'Vlevo':'Vpravo')+' · '+year+' · '+description;
    errors[side]='';
  }catch{
    if(revisions[side]!==revision)return;
    errors[side]='Snímek '+year+' se nepodařilo načíst.';
  }
  byId('compareStatus').textContent=Object.values(errors).filter(Boolean).join(' ');
}
for(const side of sides){
  const select=byId(side);
  layers.forEach(([key,year,description])=>select.add(new Option(year+' · '+description,key)));
  select.value=side==='left'?'historical':'2024';select.onchange=()=>show(side);show(side);
}
years.max=layers.length-1;years.value=layers.length-1;
years.oninput=()=>{byId('right').selectedIndex=Number(years.value);show('right')};
split.oninput=()=>{stage.style.setProperty('--split',split.value+'%');split.setAttribute('aria-valuetext',split.value+' % levého obrazu')};
