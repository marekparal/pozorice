'use strict';
function createDioramaGeometry(whole) {
  function geometry(vertices, indices) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  function land(d, scene) {
    const cols = d.width / d.step + 1, rows = d.depth / d.step + 1;
    const points = [], uv = [], triangles = [], sides = [], sideIndices = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        points.push(col * d.step, d.heights[i] / 10, row * d.step);
        uv.push(col / (cols - 1), 1 - row / (rows - 1));
        if (row && col) triangles.push(i-cols-1, i-1, i-cols, i-cols, i-1, i);
      }
    }
    const g = geometry(points, triangles);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const material = new THREE.MeshLambertMaterial();
    const terrain = new THREE.Mesh(g, material);
    terrain.receiveShadow = true;
    terrain.castShadow = whole;
    scene.add(terrain);
    const floor = d.heights.reduce((a,b)=>Math.min(a,b),Infinity) / 10 - 5;
    function edge(a, b) {
      const v = sides.length / 3;
      for (const i of [a,b]) sides.push(points[i*3], points[i*3+1]-.02, points[i*3+2], points[i*3], floor, points[i*3+2]);
      sideIndices.push(v,v+1,v+2,v+2,v+1,v+3);
    }
    for (let x = 1; x < cols; x++) {
      edge(x-1,x); edge((rows-1)*cols+x,(rows-1)*cols+x-1);
    }
    for (let z = 1; z < rows; z++) {
      edge(z*cols,(z-1)*cols); edge(z*cols-1,(z+1)*cols-1);
    }
    const side = new THREE.Mesh(geometry(sides,sideIndices),new THREE.MeshLambertMaterial({color:0xb8a488,side:THREE.DoubleSide}));
    scene.add(side);
    function ground(x,z) {
      const col = Math.max(0,Math.min(cols-1,x/d.step)), row = Math.max(0,Math.min(rows-1,z/d.step));
      const a = Math.floor(col), b = Math.floor(row);
      const sample = (dx,dz) => d.heights[Math.min(rows-1,b+dz)*cols+Math.min(cols-1,a+dx)]/10;
      const u = col-a, v = row-b;
      return (1-v)*((1-u)*sample(0,0)+u*sample(1,0))+v*((1-u)*sample(0,1)+u*sample(1,1));
    }
    return {material, ground, floor, terrain};
  }
  // Front elevation uses the same local axes and elevations as the full church model.
  function churchFront(building) {
    const panels = new THREE.Group();
    function facade(left,right,v,bottom,top,tower) {
      const sheet=document.createElement('canvas'); sheet.width=128; sheet.height=320;
      const pen=sheet.getContext('2d');
      pen.fillStyle='#c79986'; pen.fillRect(0,0,128,320);
      pen.fillStyle='#ebd8be'; pen.fillRect(0,0,10,320); pen.fillRect(118,0,10,320);
      for (const y of tower ? [0,86,130,137] : [0,23]) pen.fillRect(0,y,128,5);
      function windowArch(x,y,w,h) {
        pen.beginPath(); pen.moveTo(x-w/2,y+h); pen.arc(x,y+w/2,w/2,Math.PI,0);
        pen.lineTo(x+w/2,y+h); pen.closePath(); pen.fillStyle='#4f514a'; pen.fill();
        pen.strokeStyle='#f1e2cb'; pen.lineWidth=3; pen.stroke();
      }
      if(tower) {
        windowArch(64,22,30,52); windowArch(64,169,28,40);
        pen.beginPath(); pen.arc(64,109,14,0,2*Math.PI); pen.fillStyle='#eee3cc'; pen.fill();
        pen.strokeStyle='#625d51'; pen.lineWidth=2; pen.stroke();
      } else { windowArch(64,55,42,91); windowArch(64,223,44,97); }
      const point=(u,h)=>[-237.687475329-11.5+.817*u+.577*v+240.05,
        h-200-building.base,254.068558567-8.5-.577*u+.817*v-257.24];
      const g=geometry([point(left,bottom),point(right,bottom),point(right,top),point(left,top)].flat(),[0,1,2,0,2,3]);
      g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
      panels.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(sheet),side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));
    }
    for(const u of [-10,10]) facade(u-3.95,u+3.95,-4.04,321,352,true);
    facade(-6,6,-4.02,321,341,false);
    return panels;
  }
  function modernBuildings(d,scene,individual=false) {
    const walls = [0xf0d8ba,0xe8ddc6,0xe9cdb1,0xe2d6ba,0xe6d3bd];
    const batches = new Map();
    const objects = [];
    d.buildings.forEach((b,i) => {
      // Village geometry shares draw calls within each visibility period and district.
      const year = b.year && b.year<=1953 ? 1953 : b.year>2024 ? b.year : 2024;
      const key = [Math.floor(b.x/400),Math.floor(b.z/400),year].join('/');
      let batch = whole && !individual && batches.get(key);
      if (!batch) {
        batch = {p:[],c:[],year:whole ? year : b.year,origin:whole ? [0,0,0] : [b.x,b.base,b.z]};
        if (whole && !individual) batches.set(key,batch);
        batch.id=b.id;
        objects.push(batch);
      }
      const {p,c} = batch;
      const roof = new THREE.Color('rgb(' + b.color.join(',') + ')');
      roof.lerp(new THREE.Color(0xb66f52), .23);
      const colors = [new THREE.Color(b.church ? 0xe3b098 : walls[i%walls.length]), roof, new THREE.Color(0x59645d)];
      b.faces.forEach((faces,part) => {
        for (const index of faces) {
          const [x,y,z]=b.vertices[index];
          if(whole) p.push(x+b.x,y+b.base,z+b.z);
          else p.push(x,y,z);
          c.push(colors[part].r,colors[part].g,colors[part].b);
        }
      });
      if(b.church) batch.church=b;
    });
    return objects.map(({p,c,year,origin,church,id})=>{
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo,houseMaterial);
      mesh.position.set(...origin);
      mesh.castShadow = mesh.receiveShadow = true;
      if (church) {
        const front=churchFront(church);
        if (whole) front.position.set(church.x,church.base,church.z);
        mesh.add(front);
      }
      scene.add(mesh);
      return {mesh,year,id};
    });
  }
  const houseMaterial = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  function archivedBuildings(d,ground) {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({color:0xc78055,side:THREE.DoubleSide});
    for (const rings of d.archive) {
      const path = new THREE.ShapePath();
      let low = Infinity, high = -Infinity;
      for (const ring of rings) {
        ring.forEach(([x,z],i) => {
          if (i) path.lineTo(x,-z); else path.moveTo(x,-z);
          const y = ground(x,z); low = Math.min(low,y); high = Math.max(high,y);
        });
      }
      const g = new THREE.ExtrudeGeometry(path.toShapes(true),{depth:6+(high-low)/2+2,bevelEnabled:false});
      g.rotateX(-Math.PI/2);
      const mesh = new THREE.Mesh(g,mat);
      mesh.position.y = low-2;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
  function vegetation(d,ground) {
    if (!whole) return grove(d.trees,ground);
    const tiles=new Map(), forest=new THREE.Group();
    for(const tree of d.trees) {
      const key=Math.floor(tree[0]/320)+','+Math.floor(tree[1]/320);
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push(tree);
    }
    for(const trees of tiles.values()) {
      const patch=grove(trees,ground), bounds=new THREE.Box3();
      for(const [x,z,h,r] of trees) {
        const y=ground(x,z);
        bounds.expandByPoint(new THREE.Vector3(x-r,y,z-r));
        bounds.expandByPoint(new THREE.Vector3(x+r,y+h,z+r));
      }
      // Include the cast shadow of crowns just outside the screen.
      patch.userData.bounds=bounds.expandByScalar(40); forest.add(patch);
    }
    return forest;
  }
  function grove(trees,ground) {
    const group = new THREE.Group(), pose = new THREE.Object3D();
    const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,whole ? 0 : 1),
      new THREE.MeshLambertMaterial({flatShading:true}),trees.length*3);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.27,.5,1,5),
      new THREE.MeshLambertMaterial({color:0x826f50}),trees.length);
    const swatches = [0x77985d,0x65906d,0x93a65e,0x799954,0x5c825c,0x9baa6a,0x728f64];
    trees.forEach(([x,z,h,r],i) => {
      const y = ground(x,z), angle = x*.79+z*1.33;
      pose.position.set(x,y+h*.24,z); pose.scale.set(1,h*.48,1); pose.rotation.set(0,angle,0);
      pose.updateMatrix(); trunks.setMatrixAt(i,pose.matrix);
      const color = new THREE.Color(swatches[(x*7+z*3)%swatches.length]);
      for (let lobe=0;lobe<3;lobe++) {
        const a=angle+lobe*2.3, shift=lobe ? r*.36 : 0;
        const size=lobe ? .67 : .85;
        pose.position.set(x+Math.cos(a)*shift,y+h*(lobe ? .61 : .71),z+Math.sin(a)*shift);
        pose.scale.set(r*size,h*(lobe ? .23 : .29),r*size*.91);
        pose.rotation.set(.09*Math.sin(a),a,.1*Math.cos(a)); pose.updateMatrix();
        const index=lobe*trees.length+i;
        canopy.setMatrixAt(index,pose.matrix);
        canopy.setColorAt(index,color.clone().multiplyScalar(1-lobe*.045));
      }
    });
    canopy.frustumCulled = trunks.frustumCulled = false;
    canopy.castShadow = canopy.receiveShadow = trunks.castShadow = true;
    group.add(canopy,trunks);
    return group;
  }
  return {land,modernBuildings,archivedBuildings,vegetation};
}
