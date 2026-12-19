(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const whole = document.body.dataset.extent === 'obec';
  const assets = whole ? 'maketa-obec/' : 'maketa/';
  const extent = whole ? 'Pozořice a Jezera · 3,1 × 3,2 km' : 'Výřez 376 × 336 m';
  const years = {
    1826: ['Půdorysy stabilního katastru', 'Mapa dokládá obrys staveb. Jejich objemy mají jednotnou schematickou výšku 6 m. Zahrady a pole jsou zakreslené přímo na dobové mapě.'],
    1953: ['Obec na leteckém snímku', 'Dobové zahrady, stromy i zaniklé domy jsou vidět na snímku. Ve 3D vystupují dochované stavby evidované do roku 1953 v podobě ze současného modelu.'],
    2024: [whole ? 'Domy, sady a zahrady' : 'Zahrady kolem kostela', 'Současné tvary domů na podkladu z roku 2024. Poloha a velikost korun jsou odvozené z ortofota a výšky povrchu.']
  };
  const queryYear = new URLSearchParams(location.search).get('rok');
  let year = Object.hasOwn(years, queryYear) ? Number(queryYear) : 2024;
  const options = {1826: true, 2024: true};
  let model = null, failed = false, started = false;
  let mode = new URLSearchParams(location.search).get('pohled') === 'schema' ? 'plan' : 'model';
  const planNotes = {
    1826: 'Půdorysy obkreslené z katastrální mapy roku 1826.',
    1953: 'Půdorysy dochovaných domů s evidovaným dokončením do roku 1953. Zaniklé stavby můžete hledat na leteckém snímku v maketě.',
    2024: 'Půdorysy domů a ulice. Součástí schématu jsou i stavby bez ověřeného roku dokončení.'
  };
  function showMode() {
    const plan = mode === 'plan';
    byId('view').classList.toggle('show-plan',plan);
    byId('plan').hidden = !plan;
    if (plan) {
      byId('plan').src = assets+'schema-'+year+'.svg';
      byId('plan').alt = (whole ? 'Půdorysy Pozořic a Jezer, rok ' : 'Schéma půdorysů kolem kostela, rok ')+year;
    }
    byId('home').hidden = whole ? !plan && !model : plan || !model;
    if (whole) {
      byId('places').hidden = !plan && !model;
      byId('zoom-tools').hidden = !plan && !model;
      if (plan) framePlan();
    }
    byId('option').hidden = plan || !model || year === 1953;
    byId('status').hidden = plan ? !failed : !!model;
    byId('allPlans').hidden = !plan;
    byId('title').textContent = plan ? 'Zástavba v roce '+year : years[year][0];
    byId('note').textContent = plan ? planNotes[year] : years[year][1];
    byId('gesture').textContent = plan ? extent : whole ? 'Tažením otočíte · dvojklik přiblíží místo' : model ? 'Tažením otočíte · přiblížení kolečkem nebo dvěma prsty' : extent;
    document.querySelectorAll('[data-mode]').forEach(b => {
      b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      b.disabled = failed && b.dataset.mode==='model';
    });
  }
  // Coordinates are metres from the north-west corner of the village model.
  const locations = {all:[1552,1592,1], church:[299,1756,8], jezera:[1049,829,8]};
  let planPose = locations.all.slice(), drag = null;
  function framePlan() {
    const img = byId('plan'), view = byId('view');
    const scale = Math.min(view.clientWidth/3122,view.clientHeight/3334)*planPose[2];
    Object.assign(img.style,{width:3122*scale+'px',height:3334*scale+'px',
      left:(view.clientWidth/2-(planPose[0]+9)*scale)+'px',
      top:(view.clientHeight/2-(planPose[1]+9)*scale)+'px'});
    return scale;
  }
  function locate(key) {
    const [x,z,zoom] = locations[key];
    planPose = [x,z,zoom]; framePlan(); model?.focus?.(x,z,zoom);
  }
  if (whole) {
    byId('places').onchange = e => locate(e.target.value);
    byId('home').onclick = () => { byId('places').value='all'; locate('all'); };
    for (const button of byId('zoom-tools').querySelectorAll('button')) button.onclick = () => {
      const factor=Number(button.dataset.zoom);
      if(mode==='plan') { planPose[2]=Math.min(64,Math.max(.7,planPose[2]*factor));framePlan(); }
      else model?.zoom(factor);
    };
    const plan=byId('plan');
    plan.onpointerdown = e => { if(e.button!==0)return; drag=[e.clientX,e.clientY];plan.setPointerCapture(e.pointerId); };
    plan.onpointermove = e => {
      if(!drag)return;
      const scale=framePlan();
      planPose[0]=Math.min(3104,Math.max(0,planPose[0]-(e.clientX-drag[0])/scale));
      planPose[1]=Math.min(3184,Math.max(0,planPose[1]-(e.clientY-drag[1])/scale));
      drag=[e.clientX,e.clientY];framePlan();
    };
    plan.onlostpointercapture=()=>{drag=null;};
    new ResizeObserver(()=>{if(mode==='plan')framePlan();}).observe(byId('view'));
  }
  function saveView() {
    const url = new URL(location.href);
    if(mode==='plan') url.searchParams.set('pohled','schema'); else url.searchParams.delete('pohled');
    if(year!==2024) url.searchParams.set('rok',year); else url.searchParams.delete('rok');
    history.replaceState(null,'',url);
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    if (whole && model && mode!==b.dataset.mode) {
      if (mode==='model') planPose=model.pose();
      else model.focus(...planPose);
    }
    mode=b.dataset.mode; showMode(); saveView();
    if(mode==='model') startOnce();
  });
  function select(value) {
    year = value;
    document.querySelectorAll('[data-year]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.year) === year)));
    showMode();
    byId('underlay').src = assets + year + '.webp';
    byId('town').href = '../3D/' + (year === 2024 ? '' : '?era=' + year);
    byId('optionText').textContent = year === 1826 ? 'Schematická výška 6 m' : 'Koruny stromů';
    byId('detail').checked = !!options[year];
    if (model) model.update();
  }
  document.querySelectorAll('[data-year]').forEach(b => b.onclick = () => { select(Number(b.dataset.year)); saveView(); });
  byId('detail').onchange = event => { options[year] = event.target.checked; model?.update(); };
  select(year);

  async function start() {
    const view = byId('view');
    const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-250,250,200,-200,1,whole ? 18000 : 2000);
    const [d,...maps] = await Promise.all([
      fetch(assets+'obec.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }),
      ...[1826,1953,2024].map(y => new THREE.TextureLoader().loadAsync(assets+y+'.webp'))
    ]);
    if(typeof createDioramaGeometry==='undefined')await new Promise((resolve,reject)=>{
      const library=document.createElement('script');library.src='maketa/geometrie.js?v=1';
      library.onload=resolve;library.onerror=reject;document.head.append(library);
    });
    const {land,modernBuildings,archivedBuildings,vegetation}=createDioramaGeometry(whole);
    const ground = land(d,scene);
    const houses = modernBuildings(d,scene), old = archivedBuildings(d,ground.ground), green = vegetation(d,ground.ground);
    scene.add(old,green);
    const target = new THREE.Vector3(d.width/2,ground.ground(d.width/2,d.depth/2),d.depth/2);
    const light = new THREE.DirectionalLight(0xfff7ea,.50);
    light.target.position.copy(target); light.position.copy(target).add(new THREE.Vector3(-220,430,-130).multiplyScalar(whole ? 10 : 1));
    light.castShadow=true;
    const shadow = light.shadow;
    Object.assign(shadow.camera,{left:-280,right:280,top:275,bottom:-275,near:100,far:900});
    if (whole) Object.assign(shadow.camera,{left:-2380,right:2380,top:2380,bottom:-2380,near:100,far:9000});
    shadow.camera.updateProjectionMatrix();
    const resolution = matchMedia('(max-width:600px)').matches ? 1024 : 2048;
    shadow.mapSize.set(resolution,resolution); shadow.normalBias=.18; shadow.bias=-.00035;
    scene.add(light,light.target,new THREE.HemisphereLight(0xf2f5f0,0xc4b69d,.64));
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(whole?12000:2400,whole?12000:2400),new THREE.ShadowMaterial({opacity:.15}));
    plane.rotation.x=-Math.PI/2; plane.position.set(target.x,ground.floor-.2,target.z); plane.receiveShadow=true; scene.add(plane);
    const canvas = renderer.domElement;
    canvas.tabIndex=0; canvas.setAttribute('aria-label',(whole ? 'Model Pozořic a Jezer. ' : 'Model okolí kostela. ')+'Šipkami otáčíte pohled, klávesami plus a minus měníte přiblížení.');
    view.append(canvas);
    const orbit = new THREE.OrbitControls(camera,canvas);
    orbit.enablePan=whole; orbit.minZoom=.7; orbit.maxZoom=whole ? 64 : 4; orbit.minPolarAngle=.08; orbit.maxPolarAngle=Math.PI*.46;
    const frustum=new THREE.Frustum(), viewProjection=new THREE.Matrix4();
    let pending=false;
    function draw() {
      if (pending) return;
      pending=true; requestAnimationFrame(() => {
        pending=false;
        if(whole && green.visible) {
          camera.updateMatrixWorld();
          frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
          for(const patch of green.children) {
            patch.visible=frustum.intersectsBox(patch.userData.bounds);
            const [crowns,trunks]=patch.children;
            crowns.count=trunks.count*(camera.zoom<2.5 ? 1 : 3);
          }
        }
        renderer.render(scene,camera);
      });
    }
    function frameShadow() {
      if (!whole) return;
      const radius=2600/Math.max(1,camera.zoom);
      Object.assign(shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
      shadow.camera.updateProjectionMatrix();
      light.target.position.copy(orbit.target);
      light.position.copy(orbit.target).add(new THREE.Vector3(-2200,4300,-1300));
    }
    orbit.addEventListener('change',()=>{frameShadow();draw();});
    function home() {
      orbit.target.copy(target); orbit.target.y-=14;
      camera.position.copy(orbit.target).add((whole ? new THREE.Vector3(780,3480,4050) : new THREE.Vector3(-350,355,-440)));
      camera.zoom=1; camera.updateProjectionMatrix(); orbit.update(); draw();
    }
    function resize() {
      const {width,height} = view.getBoundingClientRect(), ratio=width/Math.max(1,height);
      const span=whole ? Math.max(2700,3770/ratio) : Math.max(331, 525/ratio);
      Object.assign(camera,{left:-span*ratio/2,right:span*ratio/2,top:span/2,bottom:-span/2});
      camera.updateProjectionMatrix(); renderer.setSize(width,height,false); draw();
    }
    canvas.onkeydown = event => {
      const direction = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].indexOf(event.key);
      if (direction < 0) return;
      event.preventDefault();
      const polar = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      if (direction<2) polar.theta += direction ? .13 : -.13;
      else if (direction<4) polar.phi = THREE.MathUtils.clamp(polar.phi+(direction===2 ? -.10 : .10),orbit.minPolarAngle,orbit.maxPolarAngle);
      else camera.zoom = THREE.MathUtils.clamp(camera.zoom*(direction===6 ? 1/1.15 : 1.15),orbit.minZoom,orbit.maxZoom);
      camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(polar));
      camera.updateProjectionMatrix(); orbit.update(); draw();
    };
    const textures = {1826:maps[0],1953:maps[1],2024:maps[2]};
    function zoom(factor) {
      camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,orbit.minZoom,orbit.maxZoom);
      camera.updateProjectionMatrix(); orbit.update();draw();
    }
    function focus(x,z,level) {
      if(level===1 && x===locations.all[0] && z===locations.all[1]){home();return;}
      const offset = x===locations.church[0] && z===locations.church[1]
        ? new THREE.Vector3(-2800,2840,-3520) : camera.position.clone().sub(orbit.target);
      orbit.target.set(x,ground.ground(x,z),z);
      camera.position.copy(orbit.target).add(offset);
      zoom(level/camera.zoom);
    }
    if(whole) canvas.ondblclick=e=>{
      const rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
      const hit=ray.intersectObject(ground.terrain)[0];
      if(hit) focus(hit.point.x,hit.point.z,Math.min(orbit.maxZoom,camera.zoom*2.5));
    };
    model = {zoom,focus,pose:()=>[orbit.target.x,orbit.target.z,camera.zoom],update() {
      ground.material.map = textures[year]; ground.material.needsUpdate=true;
      old.visible = year===1826 && options[1826]; green.visible = year===2024 && options[2024];
      for (const house of houses) house.mesh.visible = year!==1826 && (house.year ? house.year<=year : year===2024);
      draw();
    }};
    if (!whole) byId('home').onclick=home; byId('home').hidden=false;
    byId('underlay').hidden=true; byId('status').hidden=true;
    byId('gesture').textContent='Tažením otočíte · přiblížení kolečkem nebo dvěma prsty';
    new ResizeObserver(resize).observe(view); resize(); home(); if(whole)focus(...planPose); select(year);
    canvas.addEventListener('webglcontextlost',event => { event.preventDefault(); fallback(); });
    canvas.addEventListener('webglcontextrestored',() => location.reload());
  }
  function fallback() {
    model=null; failed=true; mode='plan';
    const canvas=byId('view').querySelector('canvas'); if (canvas) canvas.hidden=true;
    byId('underlay').hidden=false; byId('home').hidden=true; byId('option').hidden=true;
    byId('gesture').textContent='Výřez 376 × 336 m';
    byId('status').textContent='3D zobrazení není dostupné. Období můžete porovnat ve schématu shora.';
    showMode();
  }
  function startOnce() {
    if(started)return;
    started=true; start().catch(fallback);
  }
  if(!whole || mode==='model')startOnce();
})();
