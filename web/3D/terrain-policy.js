(function(root){
 'use strict';
 function step(distance,compact){return distance>3000?8:distance>1600?4:distance>700?2:compact?2:1;}
 function skirt(T,g,cols,rows,depth=18){
  const border=[];for(let x=0;x<cols;x++)border.push(x);for(let y=1;y<rows;y++)border.push(y*cols+cols-1);for(let x=cols-2;x>=0;x--)border.push((rows-1)*cols+x);for(let y=rows-2;y>0;y--)border.push(y*cols);
  const count=g.attributes.position.count,indices=Array.from(g.index.array);
  for(const name of ['position','uv','color']){const a=g.attributes[name];if(!a)continue;const out=new Float32Array((count+2*border.length)*a.itemSize);out.set(a.array);border.forEach((id,i)=>{for(let k=0;k<a.itemSize;k++){out[(count+i)*a.itemSize+k]=a.array[id*a.itemSize+k];out[(count+border.length+i)*a.itemSize+k]=a.array[id*a.itemSize+k]-(name==='position'&&k===1?depth:0);}});g.setAttribute(name,new T.BufferAttribute(out,a.itemSize));}
  border.forEach((id,i)=>{const j=(i+1)%border.length;const a=count+i,b=count+j,c=count+border.length+i,d=count+border.length+j;indices.push(a,b,c,b,d,c);});g.setIndex(indices);g.deleteAttribute('normal');g.computeVertexNormals();
 }
 const api={step,skirt};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TownTerrainPolicy=api;
})(typeof window==='undefined'?globalThis:window);
