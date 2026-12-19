// Optional layer for links from the housing plan. Coordinates are metres in S-JTSK.
const local=([e,n])=>[e+584642.312524671,-1160420.9314414328-n];
async function json(name) {
  const response=await fetch('../vyvoj/'+name);
  if(!response.ok) throw Error(response.status);
  return response.json();
}
export async function mountHousing({scene,terrainHeight,fly,schedule,hidden}) {
  const query=new URLSearchParams(location.search);
  const [sites,scenario]=await Promise.all([json('bydleni-plan.json'),json('simulace-bydleni.json?v=1')]);
  const houses=new Map(scenario.map(s=>[s.code,s.houses]));
  const group=new THREE.Group(), boundaries=new THREE.LineSegments(), models=new THREE.Mesh();
  boundaries.material=new THREE.LineBasicMaterial({color:0x36824b});
  models.material=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x210e24,side:THREE.DoubleSide});
  models.castShadow=models.receiveShadow=true;
  group.add(boundaries,models);scene.add(group);

  function reposition() {
    const lines=[],p=[],c=[];
    function triangle(a,b,d,color) {
      p.push(...a,...b,...d);
      for(let k=0;k<3;k++) c.push(color.r,color.g,color.b);
    }
    function quad(a,b,d,e,color) {triangle(a,b,d,color);triangle(a,d,e,color);}
    const wall=new THREE.Color(0xd9b9d6),roof=new THREE.Color(0x854391);
    for(const site of sites) {
      for(const ring of site.rings) {
        const coords=ring.map(local);
        for(let i=0;i<coords.length;i++){
          const [x,z]=coords[i],[xx,zz]=coords[(i+1)%coords.length];
          const steps=Math.max(1,Math.ceil(Math.hypot(xx-x,zz-z)/6));
          let prev=[x,terrainHeight(x,z)+1.2,z];
          for(let j=1;j<=steps;j++){
            const px=x+(xx-x)*j/steps,pz=z+(zz-z)*j/steps,cur=[px,terrainHeight(px,pz)+1.2,pz];
            lines.push(...prev,...cur);prev=cur;
          }
        }
      }
      for(const ring of houses.get(site.code)||[]) {
        const ground=ring.map(local).map(([x,z])=>[x,terrainHeight(x,z)-.8,z]);
        const eave=Math.max(...ground.map(v=>v[1]))+5;
        const top=ground.map(([x,y,z])=>[x,eave,z]);
        for(let i=0;i<4;i++) quad(ground[i],ground[(i+1)%4],top[(i+1)%4],top[i],wall);
        const length=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
        if(length(top[0],top[1])>length(top[1],top[2])) top.push(top.shift());
        const [a,b,d,e]=top;
        const ridge=(u,v)=>[(u[0]+v[0])/2,eave+2.8,(u[2]+v[2])/2];
        const r=ridge(a,b),s=ridge(d,e);
        triangle(a,b,r,wall);triangle(d,e,s,wall);quad(b,d,s,r,roof);quad(e,a,r,s,roof);
      }
    }
    for(const [mesh,positions] of [[boundaries,lines],[models,p]]) {
      mesh.geometry.dispose();
      mesh.geometry=new THREE.BufferGeometry();
      mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    }
    models.geometry.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    models.geometry.computeVertexNormals();
    schedule();
  }

  const css=document.createElement('link');css.rel='stylesheet';css.href='../vyvoj/simulace-bydleni.css?v=1';document.head.append(css);
  const panel=document.createElement('section');panel.id='housing3D';
  panel.setAttribute('aria-label','Územní plán bydlení');
  panel.innerHTML='<b>Bydlení podle územního plánu</b><div><select aria-label="Varianta zástavby"><option value="plan">Jen územní plán</option><option value="built">Simulace zastavění</option></select> <select aria-label="Přiblížit lokalitu"><option value="">Všechny lokality</option></select></div><small role="status"></small> <a href="../vyvoj/#plan">Zpět na schéma</a>';
  const tools=document.getElementById('toolsDisclosure');
  tools.before(panel);tools.open=false;
  const [layout,place]=panel.querySelectorAll('select'),notice=panel.querySelector('small');
  for(const s of sites) place.add(new Option(s.name+' · '+s.code,s.code));
  layout.value=query.get('vystavba')==='built'?'built':'plan';
  place.value=sites.some(s=>s.code===query.get('lokalita'))?query.get('lokalita'):'';
  let lastKey='';
  function mark() {
    const off=hidden(), key=[off,layout.value,place.value].join('/');
    if(key===lastKey) return;
    lastKey=key; group.visible=!off; models.visible=layout.value==='built';
    const count=place.value?houses.get(place.value).length:scenario.reduce((n,s)=>n+s.houses.length,0);
    notice.textContent=off?'Vrstva je dostupná v současném pohledu s domy.':place.value==='F'?'Cihelna je vyznačena pouze hranicí.':models.visible?'Fialové střechy označují modelové domy ('+count+').':'Zelené hranice vyznačují rozvojové plochy.';
    panel.querySelector('a').hash=layout.value==='built'?'simulace':'plan';
  }
  function locate() {
    const points=sites.filter(s=>!place.value||s.code===place.value).flatMap(s=>s.rings.flat().map(local));
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
    const span=Math.max(150,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));
    fly(new THREE.Vector3(x,terrainHeight(x,z),z),new THREE.Vector3(-.44*span,.86*span,.95*span));
  }
  layout.onchange=()=>{mark();schedule();};
  place.onchange=()=>{mark();if(!hidden())locate();schedule();};
  reposition();mark();if(!hidden())locate();
  return {mark,reposition};
}
