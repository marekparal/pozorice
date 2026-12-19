(function(root){
  'use strict';
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const days=['Pondělí','Úterý','Středa','Čtvrtek','Pátek','Sobota','Neděle'];
  function local(date){const p=Object.fromEntries(fmt.formatToParts(date).map(p=>[p.type,p.value]));const day=Date.UTC(+p.year,+p.month-1,+p.day);return {key:p.year+'-'+p.month+'-'+p.day,day,weekday:(new Date(day).getUTCDay()+6)%7,minute:+p.hour*60+(+p.minute)};}
  function holiday(key){
    if(['01-01','05-01','05-08','07-05','07-06','09-28','10-28','11-17','12-24','12-25','12-26'].includes(key.slice(5)))return true;
    const y=+key.slice(0,4),a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),v=h+l-7*m+114;
    const easter=Date.UTC(y,Math.floor(v/31)-1,v%31+1),stamp=Date.parse(key+'T00:00:00Z');return stamp===easter-2*86400000||stamp===easter+86400000;
  }
  function minutes(s){if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)&&s!=='24:00')return NaN;return +s.slice(0,2)*60+(+s.slice(3));}
  function intervals(record,key,weekday){
    if(Object.hasOwn(record.exceptions||{},key))return record.exceptions[key];
    if(holiday(key))return null;
    return record.week?.[weekday]??null;
  }
  function valid(rows){return Array.isArray(rows)&&rows.every(r=>Array.isArray(r)&&Number.isFinite(minutes(r[0]))&&minutes(r[0])<1440&&Number.isFinite(minutes(r[1]))&&r[0]!==r[1]);}
  function status(record,date=new Date(),maxAgeDays=90){
    const t=local(date),checked=Date.parse(record.checked+'T00:00:00Z');
    const unknown=reason=>({state:'unknown',label:'Ověřit',detail:reason});
    if(!Number.isFinite(checked)||t.day<checked||t.day-checked>maxAgeDays*86400000)return unknown('Údaje potřebují novou kontrolu.');
    const rows=intervals(record,t.key,t.weekday);
    if(!valid(rows))return unknown(holiday(t.key)?'Svátek – mimořádná otevírací doba není ověřená.':'Pro tento den nemáme jednoznačný rozpis.');
    // A date-specific exception replaces the entire day, including overnight carryover.
    if(!Object.hasOwn(record.exceptions||{},t.key)){
      const prev=new Date(t.day-86400000).toISOString().slice(0,10),previous=intervals(record,prev,(t.weekday+6)%7);
      if(valid(previous))for(const r of previous)if(minutes(r[1])<minutes(r[0])&&t.minute<minutes(r[1]))return {state:'open',label:'Otevřeno',detail:'Do '+r[1]+(r[2]?' · '+r[2]:''),period:r[2]||''};
    }
    for(const r of rows){const a=minutes(r[0]),b=minutes(r[1]);if(t.minute>=a&&(b<a||t.minute<b))return {state:'open',label:'Otevřeno',detail:'Do '+r[1]+(r[2]?' · '+r[2]:''),period:r[2]||''};}
    const next=rows.filter(r=>minutes(r[0])>t.minute).sort((a,b)=>minutes(a[0])-minutes(b[0]))[0];
    return {state:'closed',label:'Zavřeno',detail:next?'Dnes od '+next[0]:'Dnes již podle rozpisu neotevře.'};
  }
  const api={days,local,holiday,status,valid};if(typeof module==='object')module.exports=api;else root.TownServiceHours=api;
})(typeof window==='object'?window:globalThis);
