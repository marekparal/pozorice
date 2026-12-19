'use strict';

// The forest detail and the surrounding DMR use the same metric S-JTSK frame.
function createForestSurround({data,detail,scene,surface,origin,detailHeight,renderer,schedule,ui,fit,compact}) {
  const T=THREE, [w,s,e,n]=data.bounds, [dw,ds,de,dn]=detail;
  const step=(e-w)/(data.width-1);
  function vertex(x,y) {
    if(x>=dw && x<=de && y>=ds && y<=dn) return detailHeight(x,y);
    const col=Math.round((x-w)/step),row=Math.round((n-y)/step);
    return data.elevation[row*data.width+col]/10;
  }
  function height(x,y) {
    const u=Math.max(0,Math.min(data.width-1,(x-w)/step));
    const v=Math.max(0,Math.min(data.height-1,(n-y)/step));
    const col=Math.min(data.width-2,Math.floor(u)),row=Math.min(data.height-2,Math.floor(v));
    const a=w+col*step,b=n-row*step,fx=u-col,fy=v-row;
    return fx+fy<=1 ? vertex(a,b)*(1-fx-fy)+vertex(a+step,b)*fx+vertex(a,b-step)*fy :
      vertex(a+step,b)*(1-fy)+vertex(a,b-step)*(1-fx)+vertex(a+step,b-step)*(fx+fy-1);
  }
  const ground=new T.MeshLambertMaterial({color:0xb9c7ad,side:T.DoubleSide});
  const textures=new Map();
  function loadBackground(year) {
    const small=compact || renderer.capabilities.maxTextureSize<4000;
    const file=year==='relief' ? (small?'forest-surround-relief-mobile.webp':'forest-surround-relief.webp') : 'forest-surround.webp';
    if(!textures.has(file)){
      const pending=new T.TextureLoader().loadAsync(file).then(texture=>{
        texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
        return texture;
      }).catch(error=>{textures.delete(file);throw error;});
      textures.set(file,pending);
    }
    return textures.get(file);
  }
  function applyBackground(texture){
    ground.color.setHex(0xffffff);ground.map=texture;ground.needsUpdate=true;
  }
  const outer=[];
  // Four non-overlapping pieces leave an actual hole for the higher resolution model.
  for(const [left,bottom,right,top] of [[w,dn,e,n],[w,s,e,ds],[w,ds,dw,dn],[de,ds,e,dn]]) {
    const cols=Math.round((right-left)/step),rows=Math.round((top-bottom)/step);
    const g=new T.PlaneGeometry(1,1,cols,rows);
    for(let r=0;r<=rows;r++) for(let c=0;c<=cols;c++) {
      const x=left+c*step,y=top-r*step,i=r*(cols+1)+c;
      g.attributes.position.setXYZ(i,x+origin[0],vertex(x,y)-200,origin[1]-y);
      g.attributes.uv.setXY(i,(x-w)/(e-w),(y-s)/(n-s));
    }
    g.computeVertexNormals();g.computeBoundingSphere();
    const piece=new T.Mesh(g,ground);scene.add(piece);outer.push(piece);
  }
  const section=document.createElement('div');section.className='forest-territory';
  section.innerHTML=`<div><label><input id="forestKU" type="checkbox" checked> Hranice k. ú. Pozořice</label>
    <button type="button" id="forestFitKU">Celý katastr</button></div>
    <div><label><input id="forestBlue" type="checkbox" checked> Vildenberk → Pozořice</label>
    <button type="button" id="forestFitRoute">Celá cesta</button></div>
    <p class="forest-note">Fialová hranice vymezuje 15,49 km². Detailní lesní mapy pokrývají 5,40 km² katastru (35 %). Stínovaný reliéf DMR 5G pokrývá celý model. Při prohlížení historických snímků je v okolí současné ortofoto.</p>
    <p class="forest-note">Modrá turistická trasa vede od zříceniny přes Jezera na náměstí (7,15 km). V lesním detailu leží 4,06 km.</p>
    <small><a href="https://vdp.cuzk.gov.cz/vdp/ruian/katastralniuzemi/726907" target="_blank" rel="noopener">RÚIAN · ČÚZK</a> · <a href="https://www.openstreetmap.org/relation/1378340" target="_blank" rel="noopener">Trasa OSM</a> · <a href="https://www.openstreetmap.org/relation/1378344" target="_blank" rel="noopener">Odbočka k hradu</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OSM, ODbL</a></small>`;
  ui.querySelector('#forestState').before(section);
  const ku=section.querySelector('#forestKU'),blue=section.querySelector('#forestBlue');
  function layer(meshes,bounds,width,height) {
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8});
    for(const parent of meshes){const overlay=new T.Mesh(parent.geometry,mat);overlay.renderOrder=12;parent.add(overlay);}
    const [left,bottom,right,top]=bounds;
    const point=([x,y])=>[(x-left)*width/(right-left),(top-y)*height/(top-bottom)];
    function line(points,color,dashed) {
      ctx.beginPath();points.forEach((p,i)=>{const [x,y]=point(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
      const scale=(width/(right-left))/.256;
      ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(dashed?[10*scale,5*scale]:[]);
      ctx.strokeStyle='#fff';ctx.lineWidth=7*scale;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=4.3*scale;ctx.stroke();ctx.setLineDash([]);
    }
    return ()=>{
      ctx.clearRect(0,0,width,height);
      if(ku.checked)line(data.boundary,'#a71c99',true);
      if(blue.checked){
        line(data.route,'#005bce',false);
        for(const p of [data.route[0],data.route[data.route.length-1]]){
          const [x,y]=point(p);ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);
          ctx.fillStyle='#005bce';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
        }
      }
      texture.needsUpdate=true;
    };
  }
  const redraw=[layer(outer,data.bounds,1408,2048),layer([surface],detail,1500,1000)];
  function update(){redraw.forEach(draw=>draw());schedule();}
  ku.onchange=blue.onchange=update;update();
  for(const [id,input,points] of [['forestFitKU',ku,data.boundary],['forestFitRoute',blue,data.route]]){
    section.querySelector('#'+id).onclick=()=>{input.checked=true;update();fit(points);};
  }
  return {height,loadBackground,applyBackground};
}
