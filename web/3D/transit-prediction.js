(function(root){
  'use strict';
  const C=typeof module==='object'?require('./live-core.js'):root.TownLiveCore;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function create(data,project){
    const paths=new Map(),trips=[];
    for(const [key,ll] of Object.entries(data.paths||{})){
      const points=ll.map(project),ds=[0];for(let i=1;i<points.length;i++)ds.push(ds[i-1]+distance(points[i-1],points[i]));
      if(points.length>=2&&ds.at(-1)>0)paths.set(key,{points,ds,length:ds.at(-1)});
    }
    for(const trip of data.trips||[]){let start=0,previous=null;const legs=[];
      for(const s of trip.segments){const p=paths.get(s[0]);if(!p)break;
        if(previous&&previous.split('~')[1]!==s[0].split('~')[0])break; // Never cross a missing route section.
        legs.push({s,path:p,start,end:start+p.length});start+=p.length;previous=s[0];
      }if(legs.length)trips.push({...trip,legs,length:start});
    }
    function sample(leg,meters){const p=leg.path;meters=clamp(meters-leg.start,0,p.length);let i=1;while(i<p.ds.length-1&&p.ds[i]<meters)i++;
      const a=p.points[i-1],b=p.points[i],f=(meters-p.ds[i-1])/Math.max(.001,p.ds[i]-p.ds[i-1]);return {point:[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],angle:Math.atan2(b[0]-a[0],b[1]-a[1])};}
    function scheduled(trip,t){
      for(const leg of trip.legs){if(t<leg.s[1])return {leg,meters:leg.start};if(t<=leg.s[3])return {leg,meters:leg.start+leg.path.length*clamp((t-leg.s[2])/Math.max(1,leg.s[3]-leg.s[2]),0,1)};}return null;
    }
    function nearest(leg,point){let best=null;const p=leg.path;
      for(let i=1;i<p.points.length;i++){const a=p.points[i-1],b=p.points[i],dx=b[0]-a[0],dz=b[1]-a[1],f=clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dz)/Math.max(.001,dx*dx+dz*dz),0,1),q=[a[0]+dx*f,a[1]+dz*f],d=distance(point,q);
        if(!best||d<best.distance)best={distance:d,meters:leg.start+p.ds[i-1]+f*(p.ds[i]-p.ds[i-1]),point:q,angle:Math.atan2(dx,dz)};
      }return best;
    }
    function match(v){
      if(!v||![v.lat,v.lon,v.updatedAt].every(Number.isFinite)||!Number.isFinite(v.delaySeconds)||v.delaySeconds< -600||v.delaySeconds>7200)return null;
      const gps=project([v.lon,v.lat]),candidates=[];
      const n=project([v.lon,v.lat+.001]),bearing=v.bearing*Math.PI/180,nx=n[0]-gps[0],nz=n[1]-gps[1];
      const heading=Math.atan2(nx*Math.cos(bearing)-nz*Math.sin(bearing),nz*Math.cos(bearing)+nx*Math.sin(bearing));
      for(const day of C.serviceDays(new Date((v.updatedAt-v.delaySeconds)*1000))){
        if(day.key<data.validFrom||day.key>data.validTo)continue;
        for(const trip of trips){
          if(String(trip.line)!==String(v.line)||!C.active(data,trip.service,day.key))continue;
          if(day.seconds<trip.legs[0].s[1]-60||day.seconds>trip.legs.at(-1).s[3])continue;
          for(const leg of trip.legs){
            if(day.seconds<leg.s[1]-60||day.seconds>=leg.s[3])continue;
            const near=nearest(leg,gps);if(near.distance>60)continue;
            const expected=leg.start+leg.path.length*clamp((day.seconds-leg.s[2])/Math.max(1,leg.s[3]-leg.s[2]),0,1);
            if(Math.abs(expected-near.meters)>Math.max(180,leg.path.length*.6))continue;
            if(Number.isFinite(v.bearing)&&Math.cos(near.angle-heading)<-.5&&near.meters-leg.start>20&&leg.end-near.meters>20)continue;
            const stop=Number(/^U(\d+)/.exec(leg.s[0])?.[1]);
            if(Number.isInteger(v.lastStopId)&&v.lastStopId!==stop&&distance(gps,leg.path.points[0])>35)continue;
            const exact=trip.apiTrip&&Number(trip.apiTrip)===v.routeId;
            candidates.push({trip,leg,near,gps,time:day.seconds,delay:v.delaySeconds,updatedAt:v.updatedAt,score:near.distance+Math.abs(expected-near.meters)*.1-(exact?60:0)-(v.lastStopId===stop?15:0)});
          }
        }
      }
      candidates.sort((a,b)=>a.score-b.score);const best=candidates[0];
      if(!best||candidates[1]&&candidates[1].score-best.score<20)return null;return best;
    }
    function position(anchor,now){
      if(!anchor)return null;const elapsed=now-anchor.updatedAt;if(elapsed<0||elapsed>=900)return null;
      if(elapsed<=5)return {point:anchor.gps.slice(),angle:anchor.near.angle,mode:'gps',trip:anchor.trip.id,delaySeconds:anchor.delay};
      const t=anchor.time+elapsed,leg=anchor.leg;
      let state;
      if(t<=leg.s[3]){
        const departure=anchor.near.meters-leg.start<20?Math.max(anchor.time,leg.s[2]):anchor.time;
        const f=clamp((t-departure)/Math.max(1,leg.s[3]-departure),0,1);
        state={leg,meters:anchor.near.meters+(leg.end-anchor.near.meters)*f};
      }else state=scheduled(anchor.trip,t);
      if(!state)return {ended:true};
      const result=sample(state.leg,state.meters),fade=clamp(elapsed/10,0,1);
      result.point[0]+=(anchor.gps[0]-anchor.near.point[0])*(1-fade);result.point[1]+=(anchor.gps[1]-anchor.near.point[1])*(1-fade);
      return {...result,mode:'predicted',trip:anchor.trip.id,delaySeconds:anchor.delay};
    }
    return {match,position};
  }
  const api={create};if(typeof module==='object')module.exports=api;else root.TownTransitPrediction=api;
})(typeof window==='object'?window:globalThis);
