'use strict';
const TownGeocachingStats={
 number(value){return Number.isFinite(value)?value.toLocaleString('cs-CZ'):'Nezjištěno';},
 ageMonths(hidden,checked){const a=new Date(hidden+'T00:00:00Z'),b=new Date(checked+'T00:00:00Z');if(!Number.isFinite(+a)||!Number.isFinite(+b)||b<a)return null;return (b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth()-(b.getUTCDate()<a.getUTCDate()?1:0);},
 age(item){const m=this.ageMonths(item.hidden,item.stats.checked);return m===null?'Nezjištěno':Math.floor(m/12)+' r. '+m%12+' měs.';},
 found(item){return this.number(item.stats?.found);},
 compare(a,b,mode){const av=mode==='age'?this.ageMonths(a.hidden,a.stats.checked):a.stats?.found,bv=mode==='age'?this.ageMonths(b.hidden,b.stats.checked):b.stats?.found;return (bv??-1)-(av??-1)||a.name.localeCompare(b.name,'cs');}
};
if(typeof module==='object'&&module.exports)module.exports=TownGeocachingStats;
