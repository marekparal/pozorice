'use strict';
function createTownSeasons({texture,modelMap,detailMap,models,onChange}){
  const box=document.createElement('div');box.id='seasonPanel';
  box.innerHTML='<label for="seasonChoice">Sezónní barvy krajiny</label><select id="seasonChoice" disabled><option value="off">Původní podklad</option><option value="latest">Nejnovější nalezený bezoblačný</option><option value="spring">Jaro</option><option value="summer">Léto</option><option value="autumn">Podzim</option><option value="winter">Zima</option></select><p id="seasonStatus" role="status">Načítám dostupné snímky…</p><p class="hint">Kombinovaná vizualizace: sezónní barvy polí a vegetace nad detailním podkladem. Snímek není živý; geometrie domů se nemění. Sezóny se zobrazují v dnešní obci.</p><details><summary>Družicové podklady</summary><p>Obsahuje upravená data <a href="https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2" target="_blank" rel="noopener">Copernicus Sentinel‑2</a> · 10 m/pixel. Přístup přes <a href="https://planetarycomputer.microsoft.com/" target="_blank" rel="noopener">Microsoft Planetary Computer</a>. Maska krajiny © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Bezoblačnost se posuzuje podle klasifikační masky nad výřezem Pozořic; nejde o záruku absence oparu. Kontrola nových podkladů nejvýše jednou denně.</p></details>';
  document.querySelector('.appearance').append(box);
  const select=box.querySelector('select'),status=box.querySelector('#seasonStatus'),labels=Object.fromEntries([...select.options].map(o=>[o.value,o.textContent]));
  let manifest=null,generation=0,current=null;
  const exclusion=document.createElement('canvas');exclusion.width=480;exclusion.height=340;const ec=exclusion.getContext('2d');ec.fillStyle='#fff';
  for(const m of models){const b=m.bounds;ec.fillRect((b.minX+2200-5)/10,(b.minZ+1700-5)/10,(b.maxX-b.minX+10)/10,(b.maxZ-b.minZ+10)/10);}
  const excluded=ec.getImageData(0,0,480,340).data;
  function dispose(v){if(v)for(const k of ['photo','model','detail'])v._maps?.[k]?.dispose();}
  function blend(base,satellite,extent=[0,0,1,1],modelStyle=false){
    const canvas=document.createElement('canvas'),scale=Math.min(1,1920/base.width);canvas.width=Math.round(base.width*scale);canvas.height=Math.round(base.height*scale);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(base,0,0,canvas.width,canvas.height);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),p=pixels.data;
    const source=document.createElement('canvas');source.width=480;source.height=340;const sourceCtx=source.getContext('2d');sourceCtx.putImageData(new ImageData(satellite,480,340),0,0);
    const layer=document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;const layerCtx=layer.getContext('2d');layerCtx.drawImage(source,extent[0]*480,extent[1]*340,extent[2]*480,extent[3]*340,0,0,canvas.width,canvas.height);const smooth=layerCtx.getImageData(0,0,canvas.width,canvas.height).data;
    const low=document.createElement('canvas');low.width=Math.max(1,Math.round(480*extent[2]));low.height=Math.max(1,Math.round(340*extent[3]));const lc=low.getContext('2d');lc.drawImage(base,0,0,low.width,low.height);const small=lc.getImageData(0,0,low.width,low.height).data;
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
      const u=(x+.5)/canvas.width,v=(y+.5)/canvas.height,sx=Math.min(479,Math.floor((extent[0]+u*extent[2])*480)),sy=Math.min(339,Math.floor((extent[1]+v*extent[3])*340)),j=4*(sy*480+sx),i=4*(y*canvas.width+x);
      if(!smooth[i+3]||excluded[j+3])continue;
      const max=Math.max(p[i],p[i+1],p[i+2]),min=Math.min(p[i],p[i+1],p[i+2]);if(max>50&&(max-min)/max<.08)continue; // Retain neutral fine features, e.g. roads.
      const k=4*(Math.min(low.height-1,Math.floor(v*low.height))*low.width+Math.min(low.width-1,Math.floor(u*low.width)));
      const lum=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2],mean=.2126*small[k]+.7152*small[k+1]+.0722*small[k+2];
      const detail=Math.max(.55,Math.min(1.45,lum/Math.max(15,mean))),alpha=(modelStyle?.65:.8)*smooth[i+3]/255;
      const satelliteLum=.2126*smooth[i]+.7152*smooth[i+1]+.0722*smooth[i+2],tone=modelStyle?mean/Math.max(15,satelliteLum):1;
      for(let c=0;c<3;c++)p[i+c]=p[i+c]*(1-alpha)+Math.min(255,smooth[i+c]*detail*tone)*alpha;
    }
    ctx.putImageData(pixels,0,0);const map=new THREE.CanvasTexture(canvas);map.anisotropy=texture.anisotropy;return map;
  }
  async function apply(){
    const version=++generation,key=select.value;
    if(key==='off'){onChange(null);dispose(current);current=null;status.textContent='Původní detailní podklad bez sezónního přebarvení.';return;}
    const entry=manifest?.slots?.[key];if(!entry)return;
    status.textContent='Načítám sezónní výřez…';
    try{
      if(!/^[a-f0-9]{32}\.png$/.test(entry.file))throw Error('image');
      const img=new Image();img.src='../data/seasons/'+encodeURIComponent(entry.file);await img.decode();if(version!==generation)return;
      if(img.width!==480||img.height!==340)throw Error('dimensions');
      const sample=document.createElement('canvas');sample.width=480;sample.height=340;const sc=sample.getContext('2d');sc.drawImage(img,0,0);const pixels=sc.getImageData(0,0,480,340).data;
      const next={pixels,_maps:{model:blend(modelMap.image,pixels,[0,0,1,1],true)},_images:{}};Object.defineProperty(next,'model',{get:()=>next._maps.model});for(const key of ['photo','detail'])Object.defineProperty(next,key,{get(){const base=key==='photo'?texture.image:detailMap.image;if(next._images[key]!==base){next._maps[key]?.dispose();next._maps[key]=blend(base,pixels,key==='photo'?[0,0,1,1]:[800/2400,800/1700,400/2400,400/1700]);next._images[key]=base;}return next._maps[key];}});
      onChange(next);dispose(current);current=next;
      const date=new Date(entry.date).toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague'});
      status.textContent=`${labels[key]} · snímek ${date} · kombinovaná vizualizace${key==='latest'&&Date.now()-Date.parse(entry.date)>30*86400000?' · podklad starší než 30 dní':''}`;
    }catch(e){if(version!==generation)return;onChange(null);dispose(current);current=null;select.value='off';status.textContent='Sezónní snímek není dostupný. Zobrazuji původní podklad.';}
  }
  select.addEventListener('change',apply);
  function eligibility(){select.disabled=!manifest||document.querySelector('#timelineMode')?.value!=='current';}
  document.querySelector('#timelineMode')?.addEventListener('change',eligibility);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  fetch('../data/seasons/manifest.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('manifest');return r.json();}).then(data=>{
    if(!data.slots||typeof data.slots!=='object')throw Error('manifest');manifest=data;
    for(const option of select.options)if(option.value!=='off'){const entry=data.slots[option.value];option.disabled=!entry;option.textContent=labels[option.value]+(entry?' · '+new Date(entry.date).toLocaleDateString('cs-CZ',{timeZone:'Europe/Prague'}):' · zatím bez snímku');}
    eligibility();if(data.slots.latest){select.value='latest';return apply();}status.textContent='Zatím není uložený bezoblačný snímek. Zobrazuji původní podklad.';
  }).catch(()=>{status.textContent='Sezónní podklady nejsou dostupné. Zobrazuji původní podklad.';}).finally(()=>clearTimeout(timeout));
  return {eligibility};
}
