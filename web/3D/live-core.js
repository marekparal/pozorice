(function(root){
  'use strict';
  const zone='Europe/Prague';
  function clock(date){
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));
    return {key:p.year+p.month+p.day,seconds:+p.hour*3600+ +p.minute*60+ +p.second,utc:Date.UTC(+p.year,+p.month-1,+p.day)};
  }
  function active(data,service,key){
    const exception=data.exceptions.find(e=>e.service_id===service&&e.date===key);
    if(exception)return exception.exception_type==='1';
    const c=data.calendar.find(c=>c.service_id===service);
    const weekday=new Date(Date.UTC(+key.slice(0,4),+key.slice(4,6)-1,+key.slice(6,8))).getUTCDay();
    return !!c&&key>=c.start_date&&key<=c.end_date&&c[['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][weekday]]==='1';
  }
  function serviceDays(date){
    const today=clock(date),days=[];
    for(const shift of [0,-1]){
      const noon=new Date(today.utc+shift*86400000+12*3600000),p=clock(noon);
      // GTFS service time starts twelve hours before local noon, also on DST days.
      const localNoon=noon.getTime()-(p.seconds-43200)*1000;
      days.push({key:p.key,seconds:(date.getTime()-(localNoon-43200000))/1000});
    }
    return days;
  }
  function journeys(data,date){
    const result=[];
    for(const day of serviceDays(date))for(const trip of data.trips){
      if(!active(data,trip.service,day.key))continue;
      const segment=trip.segments.find(s=>day.seconds>=s[1]&&day.seconds<s[3]);
      if(segment)result.push({trip,segment,progress:Math.max(0,Math.min(1,(day.seconds-segment[2])/Math.max(1,segment[3]-segment[2])))});
    }
    return result;
  }
  function weather(code){
    if(code===0)return 'Jasno';if(code<=3)return ['','Převážně jasno','Polojasno','Zataženo'][code];
    if(code<=48)return 'Mlha';if(code<=57)return 'Mrholení';if(code<=67)return 'Déšť';if(code<=77)return 'Sněžení';if(code<=82)return 'Dešťové přeháňky';if(code<=86)return 'Sněhové přeháňky';return 'Bouřka';
  }
  const api={clock,active,serviceDays,journeys,weather};
  if(typeof module==='object')module.exports=api;else root.TownLiveCore=api;
})(typeof window==='object'?window:globalThis);
