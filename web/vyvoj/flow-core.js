window.FlowAtlas=(()=>{
  'use strict';
  const series = window.flowSeries;
  const records = window.flowLocal;
  const visoh=records.sources.visoh;
  for(const [field,label,unit,period] of [['tonnes','Komunální odpad obce celkem','t','year'],['sortingPercent','Oficiální míra třídění MŽP','%','state']]){
    series.push({id:'visoh_'+field,group:'Odpady',label,unit,period,source:visoh.url,sourceLabel:visoh.title,
      municipalityCode:'583677',evidence:'reported',publicationDate:visoh.exportDate,note:visoh[field]+'. '+visoh.locator,
      values:Object.fromEntries(records.waste.map(r=>[r.year,r[field]]))});
  }
  const fmt = (n, digits=2) => n.toLocaleString('cs-CZ',{maximumFractionDigits:digits});
  const yearsOf = s => Object.keys(s.values).map(Number).sort((a,b)=>a-b);
  const nearest = (list,y) => list.reduce((a,b)=>Math.abs(b-y)<Math.abs(a-y)?b:a);
  const days = y => new Date(Date.UTC(y,1,29)).getUTCDate()===29 ? 366 : 365;
  const valid = (s,n) => Number.isFinite(n) && n>=0 && !!s.source && !!s.unit && (s.unit!=='%' || n<=100);
  const comparable = s => ['m³','t','MWh','kg'].includes(s.unit) && s.period!=='state';
  function measure(s,y,period) {
    const raw=s.values[y];
    if (!valid(s,raw)) return null;
    let value=raw;
    if(s.period==='year' && period==='day') value/=days(y);
    if(s.period==='day' && period==='year') value*=days(y);
    return {value,edge:comparable(s)?Math.cbrt(s.unit==='kg'?value/1000:value):null};
  }
  const mapYears=[2000,2003,2006,2009,2012,2014,2016,2018,2020,2022,2024];
  function stateURL(path,s,year,period,map){
    return path+'?'+new URLSearchParams({flow:s.id,year,period,map});
  }
  function readState(){
    const q=new URLSearchParams(location.search);
    const s=series.find(item=>item.id===q.get('flow')),year=Number(q.get('year')),map=Number(q.get('map')),period=q.get('period');
    if(!s||!valid(s,s.values[year])||!['year','day'].includes(period)||nearest(mapYears,year)!==map)return null;
    return {s,year,map,period};
  }
  function photoURL(y){return '../vyvoj/maps/'+y+'.webp'}
  async function chooseMap(y){
    if(mapYears.includes(y))return y;
    const map=nearest(mapYears,y),dialog=document.createElement('dialog');
    dialog.className='photoChoice';dialog.setAttribute('aria-label','Volba leteckého snímku');
    dialog.innerHTML='<h2>Letecký snímek pro '+y+'</h2><p>V atlasu chybí snímek z roku '+y+'. Nejbližší dostupný snímek je z roku '+map+'. Údaj o spotřebě zůstane z roku '+y+'.</p><form method="dialog"><button value="map">Použít snímek '+map+'</button> <button value="cancel">Zrušit</button></form>';
    document.body.append(dialog);
    return new Promise(resolve=>{dialog.onclose=()=>{const chosen=dialog.returnValue==='map'?map:null;dialog.remove();resolve(chosen)};dialog.showModal()});
  }
  return {series,records,fmt,yearsOf,nearest,days,measure,mapYears,stateURL,readState,photoURL,chooseMap};
})();
