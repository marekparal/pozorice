'use strict';
// Two small blur targets; DOM labels never enter the postprocessing pipeline.
function createTownMiniature({renderer,scene,camera,controls,sun,schedule,compact}) {
  const toggle=document.querySelector('#miniature'),shadows=document.querySelector('#softShadows');
  const T=THREE,dir=new T.Vector3(),size=new T.Vector2();
  let targets=null,signature='',quality=compact?.5:.7;
  const initialDirection=sun.position.clone().normalize();
  try { toggle.checked=localStorage.getItem('pozorice-miniature')==='1'; } catch (_) {}
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  sun.castShadow=true;sun.shadow.mapSize.set(compact?1024:2048,compact?1024:2048);
  sun.shadow.bias=-.00015;sun.shadow.normalBias=.65;
  sun.shadow.camera.near=1;sun.shadow.camera.far=6500;
  scene.add(sun.target);
  const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const vertex='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{image:{value:null},axis:{value:new T.Vector2()}},vertexShader:vertex,fragmentShader:`
    uniform sampler2D image; uniform vec2 axis; varying vec2 vUv;
    void main(){vec4 c=texture2D(image,vUv)*.227027;
      c+=(texture2D(image,vUv+axis*1.384615)+texture2D(image,vUv-axis*1.384615))*.316216;
      c+=(texture2D(image,vUv+axis*3.230769)+texture2D(image,vUv-axis*3.230769))*.070270;
      gl_FragColor=c;}`});
  const compose=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{sharp:{value:null},soft:{value:null}},vertexShader:vertex,fragmentShader:`
    uniform sampler2D sharp; uniform sampler2D soft; varying vec2 vUv;
    void main(){float amount=smoothstep(.12,.46,abs(vUv.y-.5));
      gl_FragColor=mix(texture2D(sharp,vUv),texture2D(soft,vUv),amount);}`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),blur);postScene.add(quad);
  function release(){if(targets){targets.forEach(t=>t.dispose());targets=null;}}
  function allocate(){
    renderer.getDrawingBufferSize(size);
    const w=Math.max(1,Math.round(size.x)),h=Math.max(1,Math.round(size.y));
    if(targets&&targets[0].width===w&&targets[0].height===h)return;
    release();
    const options={minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false};
    targets=[new T.WebGLRenderTarget(w,h,options),...Array.from({length:2},()=>new T.WebGLRenderTarget(Math.max(1,Math.round(w*quality)),Math.max(1,Math.round(h*quality)),{...options,depthBuffer:false}))];
  }
  toggle.addEventListener('change',()=>{
    try {localStorage.setItem('pozorice-miniature',toggle.checked?'1':'0');} catch (_) {}
    if(!toggle.checked)release();schedule();
  });
  shadows.addEventListener('change',()=>{signature='';schedule();});
  renderer.domElement.addEventListener('webglcontextrestored',()=>{signature='';release();schedule();});
  function render(state){
    // Live sky supplies a direction each frame; translate it around the viewed area.
    dir.copy(document.querySelector('#liveLight')?sun.position:initialDirection).normalize();
    const radius=Math.max(180,Math.min(1900,camera.position.distanceTo(controls.target)*.8));
    sun.target.position.copy(controls.target);
    sun.position.copy(controls.target).addScaledVector(dir,3000);
    const sc=sun.shadow.camera;
    sc.left=sc.bottom=-radius;sc.right=sc.top=radius;sc.updateProjectionMatrix();
    const enabled=shadows.checked&&dir.y>.035&&sun.intensity>.025;
    // Avoid shader recompilation when toggling: disabling light shadow casting is cheap.
    sun.castShadow=enabled;
    const key=[state,enabled,controls.target.x.toFixed(1),controls.target.y.toFixed(1),controls.target.z.toFixed(1),radius.toFixed(1),dir.x.toFixed(4),dir.y.toFixed(4),dir.z.toFixed(4)].join('|');
    renderer.shadowMap.needsUpdate=enabled&&key!==signature;signature=key;
    if(!toggle.checked){renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
    allocate();
    renderer.setRenderTarget(targets[0]);renderer.render(scene,camera);
    quad.material=blur;blur.uniforms.image.value=targets[0].texture;
    blur.uniforms.axis.value.set((compact?2:2.5)/targets[1].width,0);
    renderer.setRenderTarget(targets[1]);renderer.render(postScene,postCamera);
    blur.uniforms.image.value=targets[1].texture;blur.uniforms.axis.value.set(0,(compact?2:2.5)/targets[2].height);
    renderer.setRenderTarget(targets[2]);renderer.render(postScene,postCamera);
    quad.material=compose;compose.uniforms.sharp.value=targets[0].texture;compose.uniforms.soft.value=targets[2].texture;
    renderer.setRenderTarget(null);renderer.render(postScene,postCamera);
  }
  return {render};
}
