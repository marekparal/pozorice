(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const play = byId('prehrat');
  const timeline = byId('cas');
  const reset = byId('pohled');
  const clock = byId('hodiny');
  const status = byId('stav');
  const phaseButtons = [...document.querySelectorAll('.faze button')];
  const format = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
  const volume = number => `${format.format(number)} m³`;
  const clamp = (value, min, max) => Math.min(max, Math.max(value, min));
  const lerp = (a, b, weight) => a + (b - a) * weight;

  function createTerrain(data) {
    const T = window.THREE;
    if (!T) throw new Error('Three.js se nenačetlo.');
    const holder = byId('teren');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    else renderer.outputEncoding = T.sRGBEncoding;
    renderer.setScissorTest(true);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const { width, height, elevation, basin, outlet } = data;
    const ground = Math.min(...elevation) / 10;
    const unit = .008;
    const grid = data.step * unit;
    const wx = grid * (width - 1);
    const wz = grid * (height - 1);
    const mask = new Uint8Array(width * height);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100);
    const colors = {
      ground: new T.Color('#779151'), edge: new T.Color('#8a9e77'),
      high: new T.Color('#657a4e'), bank: new T.Color('#80684a')
    };
    basin.forEach(i => { mask[i] = 1; });
    const yAt = i => (elevation[i] / 10 - ground) * unit * 1.6;
    const coords = i => [i % width, Math.floor(i / width)];

    function interpolateY(x, z) {
      x = clamp(x, 0, width - 1);
      z = clamp(z, 0, height - 1);
      const cx = Math.floor(x), cz = Math.floor(z);
      const nextX = Math.min(cx + 1, width - 1), nextZ = Math.min(cz + 1, height - 1);
      const dx = x - cx, dz = z - cz;
      return lerp(lerp(yAt(cz * width + cx), yAt(cz * width + nextX), dx),
        lerp(yAt(nextZ * width + cx), yAt(nextZ * width + nextX), dx), dz);
    }

    const point = (x, z, raise = 0) => [(x - (width - 1) / 2) * grid,
      interpolateY(x, z) + raise, (z - (height - 1) / 2) * grid];
    const pointAt = (i, raise = 0) => {
      const [x, z] = coords(i);
      return point(x, z, raise);
    };
    function geometry(positions, rgb, indices) {
      const mesh = new T.BufferGeometry();
      mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      if (rgb) mesh.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      if (indices) mesh.setIndex(indices);
      return mesh;
    }

    const positions = [], colorData = [], indices = [];
    for (let i = 0; i < width * height; i++) {
      positions.push(...pointAt(i));
      const [x, z] = coords(i);
      const shade = .97 + .08 * Math.sin(x * .17 + z * .09) * Math.sin(z * .09 - x * .05);
      const color = colors.edge.clone().lerp(mask[i] ? colors.ground : colors.high, mask[i] ? .88 : .24);
      color.multiplyScalar(shade);
      colorData.push(color.r, color.g, color.b);
      if (i % width < width - 1 && i + width < width * height) {
        indices.push(i, i + width, i + 1, i + 1, i + width, i + width + 1);
      }
    }
    const body = geometry(positions, colorData, indices);
    body.computeVertexNormals();
    const soil = new T.MeshLambertMaterial({ vertexColors: true });
    const side = [];
    const wall = (a, b) => {
      const aa = [a[0], -.45, a[2]], bb = [b[0], -.45, b[2]];
      side.push(...a, ...aa, ...b, ...aa, ...bb, ...b);
    };
    for (let x = 0; x < width - 1; x++) {
      wall(point(x, 0), point(x + 1, 0));
      wall(point(x + 1, height - 1), point(x, height - 1));
    }
    for (let z = 0; z < height - 1; z++) {
      wall(point(width - 1, z), point(width - 1, z + 1));
      wall(point(0, z + 1), point(0, z));
    }
    const walls = geometry(side);
    walls.computeVertexNormals();
    const sideMat = new T.MeshLambertMaterial({ color: colors.bank, side: T.DoubleSide });

    const borderPoints = [];
    for (const i of basin) {
      const [x, z] = coords(i);
      if (!mask[i - 1]) borderPoints.push(...point(x - .5, z - .5, .038), ...point(x - .5, z + .5, .038));
      if (!mask[i + 1]) borderPoints.push(...point(x + .5, z - .5, .038), ...point(x + .5, z + .5, .038));
      if (!mask[i - width]) borderPoints.push(...point(x - .5, z - .5, .038), ...point(x + .5, z - .5, .038));
      if (!mask[i + width]) borderPoints.push(...point(x - .5, z + .5, .038), ...point(x + .5, z + .5, .038));
    }
    const border = geometry(borderPoints);
    const borderMat = new T.LineBasicMaterial({ color: '#365e3c', transparent: true, opacity: .7 });

    function strips(lines, halfFor, colorFor, rise) {
      const vertices = [], rgb = [], ends = [];
      lines.forEach(line => {
        const color = new T.Color(colorFor(line));
        const half = halfFor(line);
        let previous;
        line.points.forEach(([x, z], i) => {
          const before = line.points[Math.max(i - 1, 0)];
          const after = line.points[Math.min(i + 1, line.points.length - 1)];
          const dx = after[0] - before[0], dz = after[1] - before[1], length = Math.hypot(dx, dz) || 1;
          const a = point(x + half * dz / length, z - half * dx / length, rise);
          const b = point(x - half * dz / length, z + half * dx / length, rise);
          if (previous) {
            vertices.push(...previous[0], ...a, ...previous[1], ...a, ...b, ...previous[1]);
            for (let j = 0; j < 6; j++) rgb.push(color.r, color.g, color.b);
          }
          previous = [a, b];
        });
        ends.push(vertices.length / 3);
      });
      return { geometry: geometry(vertices, rgb), ends };
    }

    const initialRoads = data.roads.filter(road => road.initial);
    const additionalRoads = data.roads.filter(road => !road.initial)
      .sort((a, b) => a.points[0][1] - b.points[0][1]);
    const roadColor = road => road.path ? '#937651' : '#855c39';
    const roadHalf = road => road.path ? .31 : .51;
    const oldNetwork = strips(initialRoads, roadHalf, roadColor, .035);
    const newNetwork = strips(additionalRoads, roadHalf, roadColor, .036);
    newNetwork.geometry.setDrawRange(0, 0);
    const roadsMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const channels = [...data.streams, { points: data.spillway }];
    const rivers = strips(channels, () => .46, () => '#228b9b', .058);
    const channelMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const mainStream = strips([{ points: data.spillway }], () => 1.75, () => '#36c6dc', .079);
    const currentMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true,
      opacity: 0, depthWrite: false });
    const roadMask = new Uint8Array(width * height);
    for (const road of data.roads) {
      for (const [x, z] of road.points) roadMask[Math.round(z) * width + Math.round(x)] = 1;
    }

    let seed = 39613;
    const random = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const treePlaces = [];
    for (let i = 0; i < 375; i++) {
      const cell = basin[Math.floor(random() * basin.length)];
      if (roadMask[cell]) continue;
      const [x, z] = coords(cell);
      const p = point(x + random() * .75 - .35, z + random() * .75 - .35);
      treePlaces.push({ cell, p, size: .62 + random() * .8, color: random(), rotation: random() * 6.28 });
    }
    const trunkShape = new T.CylinderGeometry(.017, .024, .17, 5);
    const crownShape = new T.ConeGeometry(.086, .24, 6);
    const trunkMat = new T.MeshLambertMaterial({ color: '#6f5438' });
    const crownMat = new T.MeshLambertMaterial();
    const dark = new T.Color('#355640'), light = new T.Color('#69904c');
    const dummy = new T.Object3D();
    function treesFor(scene) {
      const treeData = treePlaces;
      const trunks = new T.InstancedMesh(trunkShape, trunkMat, treeData.length);
      const crowns = new T.InstancedMesh(crownShape, crownMat, treeData.length);
      treeData.forEach(({p, size, color, rotation}, i) => {
        dummy.scale.setScalar(size);
        dummy.rotation.set(0, rotation, 0);
        dummy.position.set(p[0], p[1] + .076 * size, p[2]);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        dummy.position.y = p[1] + .23 * size;
        dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix);
        crowns.setColorAt(i, dark.clone().lerp(light, color));
      });
      scene.add(trunks, crowns);
    }

    const cloudPieces = new T.IcosahedronGeometry(1, 1);
    const cloudMat = new T.MeshLambertMaterial({ color: '#f3f5ec', transparent: true, opacity: .94 });
    const drops = Array.from({ length: 270 }, () => {
      const p = pointAt(basin[Math.floor(random() * basin.length)]);
      return { p, phase: random() * 3, speed: .85 + random() * .48 };
    });
    function cloudsFor(scene) {
      const group = new T.Group();
      for (const [x, y, z] of [[-.35, 3.2, -.32], [.24, 3, -.24], [.08, 3.4, .11]]) {
        for (const [dx, dy, size] of [[0, 0, .35], [-.3, -.05, .24], [.34, -.08, .27], [.02, .12, .29]]) {
          const puff = new T.Mesh(cloudPieces, cloudMat);
          puff.position.set(wx * x + dx, y + dy, wz * z);
          puff.scale.set(size * 1.45, size * .72, size);
          group.add(puff);
        }
      }
      scene.add(group);
      return group;
    }

    const scene = new T.Scene();
    scene.background = new T.Color('#e3eddf');
    const sun = new T.DirectionalLight('#fff0d4', .87);
    sun.position.set(-5, 9, 3);
    scene.add(new T.HemisphereLight('#fffdf0', '#5a6950', .75), sun);
    scene.add(new T.Mesh(body, soil), new T.Mesh(walls, sideMat), new T.LineSegments(border, borderMat));
    scene.add(new T.Mesh(oldNetwork.geometry, roadsMat), new T.Mesh(newNetwork.geometry, roadsMat));
    scene.add(new T.Mesh(rivers.geometry, channelMat), new T.Mesh(mainStream.geometry, currentMat));
    treesFor(scene);
    const clouds = cloudsFor(scene);
    const rainGeo = geometry(new Float32Array(drops.length * 6));
    const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: '#298fa9', transparent: true, opacity: .73 }));
    rain.frustumCulled = false;
    scene.add(rain);

    const maxEdges = Math.max(...data.scenarios.map(s => s.edges.length));
    const flowGeo = geometry(new Float32Array(maxEdges * 18), new Float32Array(maxEdges * 18));
    const flow = new T.Mesh(flowGeo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true,
      opacity: .83, side: T.DoubleSide, depthWrite: false, depthTest: false }));
    flow.renderOrder = 2;
    flow.frustumCulled = false;
    scene.add(flow);
    const paths = data.scenarios.map(s => ({ ...s, coords: s.edges.map(([a, b]) => [pointAt(a, .105),
      b < 0 ? pointAt(a, .24) : pointAt(b, .105)]) }));
    const naturalFlow = new T.Color('#3bd1de'), roadFlow = new T.Color('#06a5e0');

    const [exitX, exitZ] = data.spillway.at(-1);
    const lip = point(exitX, exitZ, .1);
    const direction = exitZ === height - 1 ? [0, 1] : exitZ === 0 ? [0, -1] : exitX === 0 ? [-1, 0] : [1, 0];
    const sideways = [direction[1], -direction[0]];
    const cubeSize = 1.68;
    const cubeTop = Math.min(-.46, lip[1] - .65);
    const cubeBottom = cubeTop - cubeSize;
    const center = [lip[0] + direction[0] * 1.04, lip[2] + direction[1] * 1.04];
    const glass = new T.BoxGeometry(cubeSize, cubeSize, cubeSize);
    const tank = new T.Mesh(glass, new T.MeshBasicMaterial({ color: '#a5dce2', transparent: true,
      opacity: .13, side: T.DoubleSide, depthWrite: false }));
    const frame = new T.LineSegments(new T.EdgesGeometry(glass), new T.LineBasicMaterial({ color: '#317d89',
      transparent: true, opacity: .87, depthWrite: false }));
    for (const item of [tank, frame]) {
      item.position.set(center[0], cubeTop - cubeSize / 2, center[1]);
      scene.add(item);
    }
    frame.renderOrder = 5;
    const waterColors = ['#27a9c5', '#208ba7', '#5bd0e1', '#2099b0', '#34aec7', '#269cb5'];
    const waterBox = new T.Mesh(new T.BoxGeometry(cubeSize - .06, 1, cubeSize - .06), waterColors.map(color =>
      new T.MeshBasicMaterial({ color, transparent: true, opacity: .71, depthWrite: false })));
    waterBox.renderOrder = 2;
    scene.add(waterBox);
    const rim = cubeSize / 2 + .01;
    const referenceGeo = geometry([-rim,0,-rim, rim,0,-rim, rim,0,rim, -rim,0,rim]);
    const reference = new T.LineLoop(referenceGeo, new T.LineDashedMaterial({ color: '#143e45', dashSize: .09,
      gapSize: .055, depthTest: false }));
    reference.computeLineDistances();
    reference.renderOrder = 7;
    scene.add(reference);

    const steps = 30;
    const waterfallGeo = geometry(new Float32Array(steps * 18));
    const waterfall = new T.Mesh(waterfallGeo, new T.MeshBasicMaterial({ color: '#37bfd9', transparent: true,
      opacity: .8, side: T.DoubleSide, depthWrite: false }));
    waterfall.renderOrder = 4;
    waterfall.frustumCulled = false;
    scene.add(waterfall);
    const foamGeo = geometry(new Float32Array(78 * 3));
    const foam = new T.Points(foamGeo, new T.PointsMaterial({ color: '#defdff', transparent: true,
      opacity: .93, size: .062, depthWrite: false }));
    foam.renderOrder = 6;
    foam.frustumCulled = false;
    scene.add(foam);

    const orientation = byId('popisky');
    const labels = [['stit-s3', point(...data.s3, .50), 'site'],
      ['stit-potok', point(...data.spillway[Math.max(0, data.spillway.length - 8)], .30), 'stream'],
      ['stit-krychle', [center[0], cubeTop - cubeSize, center[1]], 'tank']];
    const labelVector = new T.Vector3();
    const defaultAngle = .37;
    let angle = defaultAngle, dragging, current = animationState(0, data);
    const finalOutflow = data.scenarios.map(s => s.totals.at(-1)[2]);

    function updateWater(state) {
      const scenario = paths[state.run];
      const { time, minute } = state;
      clouds.visible = minute > .01 && minute < data.rainMinutes + 9 && state.phase !== 2;
      clouds.position.x = lerp(-1.6, 1.1, Math.min(1, minute / (data.rainMinutes + 9)));
      rain.visible = minute > .12 && minute < data.rainMinutes && state.phase !== 2;
      if (rain.visible) {
        const p = rainGeo.attributes.position;
        drops.forEach(({ p: [x, y, z], phase, speed }, i) => {
          const h = y + 3 - (minute * speed + phase) % 3;
          p.setXYZ(i * 2, x, h, z);
          p.setXYZ(i * 2 + 1, x + .036, h + .19, z);
        });
        p.needsUpdate = true;
      }
      const slot = minute / data.sampleMinutes;
      const actual = Math.floor(slot), next = Math.min(actual + 1, scenario.flow.length - 1);
      const ribbon = flowGeo.attributes.position, rgb = flowGeo.attributes.color;
      scenario.coords.forEach(([a, b], i) => {
        const intensity = lerp(scenario.flow[actual][i], scenario.flow[next][i], slot - actual) / 255;
        const onRoad = scenario.roadEdges[i] && state.run === 1;
        const f = (time * (.7 + (i % 7) * .074) + i * .618) % 1;
        const tail = Math.min(1, f + Math.min(.95, intensity * (onRoad ? 3.8 : 2.2)));
        const active = intensity >= .065;
        const start = active ? a.map((value, k) => lerp(value, b[k], f)) : a;
        const finish = active ? a.map((value, k) => lerp(value, b[k], tail)) : a;
        const dx = b[0] - a[0], dz = b[2] - a[2];
        const wide = active ? Math.min(onRoad ? .10 : .047, intensity * (onRoad ? .19 : .072)) / (Math.hypot(dx, dz) || 1) : 0;
        const color = onRoad ? roadFlow : naturalFlow;
        const corners = [[start, 1], [start, -1], [finish, -1], [start, 1], [finish, -1], [finish, 1]];
        corners.forEach(([xyz, side], j) => {
          ribbon.setXYZ(i * 6 + j, xyz[0] + dz * wide * side, xyz[1], xyz[2] - dx * wide * side);
          rgb.setXYZ(i * 6 + j, color.r, color.g, color.b);
        });
      });
      flowGeo.setDrawRange(0, scenario.coords.length * 6);
      ribbon.needsUpdate = true;
      rgb.needsUpdate = true;
      const visibleRoads = Math.min(newNetwork.ends.length, Math.ceil(state.roads * newNetwork.ends.length));
      newNetwork.geometry.setDrawRange(0, newNetwork.ends[visibleRoads - 1] || 0);
      flow.visible = state.phase === 1 || state.phase === 3;

      const base = scenario.totals[actual], end = scenario.totals[next];
      const previous = scenario.totals[Math.max(0, actual - 1)][2];
      const flowRate = (end[2] - previous) / (next === actual ? 1 : 2);
      const isRaining = state.phase === 1 || state.phase === 3;
      const strength = isRaining && minute > .35 ? clamp(Math.sqrt(flowRate / 68), 0, 1) : 0;
      const outflow = lerp(base[2], end[2], slot - actual);
      const baseFill = .47;
      const full = state.run === 0 ? baseFill : .89;
      const level = Math.min(.94, full * outflow / Math.max(1, finalOutflow[state.run]));
      const fill = cubeSize * level;
      const surface = cubeBottom + fill + .012;
      waterBox.visible = fill > .007;
      waterBox.scale.y = Math.max(.001, fill);
      waterBox.position.set(center[0], cubeBottom + fill / 2, center[1]);
      reference.visible = state.run === 1;
      reference.position.set(center[0], cubeBottom + cubeSize * baseFill, center[1]);
      currentMat.opacity = strength * (state.run === 0 ? .45 : .94);
      waterfall.visible = strength > .025;
      foam.visible = waterfall.visible;
      if (!waterfall.visible) return;
      const half = (.055 + (state.run === 0 ? .145 : .36) * strength) * (state.run === 0 ? .68 : 1.15);
      const vertices = waterfallGeo.attributes.position;
      const dropsPos = foamGeo.attributes.position;
      function jet(t, across) {
        const wave = .06 * Math.sin(time * 13 + t * 9);
        const spread = half * (1 - .30 * t + wave);
        const run = t * 1.04;
        const y = lerp(lip[1], surface, Math.pow(t, 1.65));
        return [lip[0] + direction[0] * run + sideways[0] * spread * across, y,
          lip[2] + direction[1] * run + sideways[1] * spread * across];
      }
      for (let i = 0; i < steps; i++) {
        const a = i / steps, b = (i + 1) / steps;
        [jet(a, -1), jet(a, 1), jet(b, -1), jet(a, 1), jet(b, 1), jet(b, -1)]
          .forEach((xyz, j) => vertices.setXYZ(i * 6 + j, ...xyz));
      }
      vertices.needsUpdate = true;
      const count = state.run === 1 ? 78 : 32;
      for (let i = 0; i < count; i++) {
        const t = (time * (1.2 + i % 4 * .22) + i * .618) % 1;
        const across = Math.sin(i * 2.4) * .94;
        const p = jet(t, across);
        dropsPos.setXYZ(i, p[0], p[1] + .025, p[2]);
      }
      foamGeo.setDrawRange(0, count);
      dropsPos.needsUpdate = true;
    }

    function positionLabels(w, h) {
      labels.forEach(([id, xyz, type]) => {
        const label = byId(id);
        label.hidden = !orientation.checked;
        if (label.hidden) return;
        labelVector.set(...xyz).project(camera);
        const halfWidth = label.offsetWidth * .5 + 6;
        const shift = type === 'tank' ? clamp(w * .116, 44, 86) : 0;
        const x = clamp((labelVector.x / 2 + .5) * w + shift, halfWidth, w - halfWidth);
        const y = clamp((.5 - labelVector.y / 2) * h, 23, h - 10);
        label.style.transform = `translate(${x}px,${y}px) translate(-50%,${type === 'tank' ? '-80%' : '-135%'})`;
      });
    }

    let labelLayout;
    function draw(state = current) {
      current = state;
      const w = holder.clientWidth, h = holder.clientHeight;
      if (!w || !h) return;
      const aspect = w / h;
      const horizontal = Math.abs(Math.cos(angle)) * wx + Math.abs(Math.sin(angle)) * (wz + 2.2);
      const vertical = .54 * (Math.abs(Math.sin(angle)) * wx + Math.abs(Math.cos(angle)) * (wz + 1.9)) + 4.5;
      const span = Math.max(vertical * 1.02, horizontal * 1.08 / aspect) / 2;
      camera.left = -span * aspect;
      camera.right = span * aspect;
      camera.top = span;
      camera.bottom = -span;
      camera.position.set(Math.sin(angle) * 19, 13, Math.cos(angle) * 19);
      camera.lookAt(.2, .40, .9);
      camera.updateProjectionMatrix();
      updateWater(state);
      renderer.setViewport(0, 0, w, h);
      renderer.setScissor(0, 0, w, h);
      renderer.render(scene, camera);
      const layout = `${w}/${h}/${angle}/${orientation.checked}`;
      if (layout !== labelLayout) {
        positionLabels(w, h);
        labelLayout = layout;
      }
    }
    const resize = () => {
      renderer.setSize(holder.clientWidth, holder.clientHeight, false);
      draw();
    };
    holder.appendChild(renderer.domElement);
    new ResizeObserver(resize).observe(holder);
    orientation.disabled = false;
    orientation.addEventListener('change', () => draw());
    renderer.domElement.addEventListener('pointerdown', event => {
      dragging = { x: event.clientX, angle };
      renderer.domElement.setPointerCapture(event.pointerId);
    });
    renderer.domElement.addEventListener('pointermove', event => {
      if (!dragging) return;
      angle = clamp(dragging.angle + (event.clientX - dragging.x) * .008, -.65, 1.04);
      draw();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      renderer.domElement.addEventListener(type, () => { dragging = undefined; });
    }
    resize();
    return { draw, reset: () => { angle = defaultAngle; draw(); } };
  }

  function animationState(seconds, data) {
    const time = clamp(seconds, 0, 69);
    if (time < 5) return { phase: 0, run: 0, minute: 0, roads: 0, time };
    if (time < 29) return { phase: 1, run: 0, minute: (time - 5) / 24 * data.minutes, roads: 0, time };
    if (time < 41) return { phase: 2, run: 0, minute: data.minutes, roads: (time - 29) / 12, time };
    if (time < 65) return { phase: 3, run: 1, minute: (time - 41) / 24 * data.minutes, roads: 1, time };
    return { phase: 4, run: 1, minute: data.minutes, roads: 1, time };
  }

  function runoff(data, run, minute) {
    const samples = data.scenarios[run].totals;
    const slot = minute / data.sampleMinutes;
    const i = Math.floor(slot);
    return lerp(samples[i][2], samples[Math.min(i + 1, samples.length - 1)][2], slot - i);
  }

  function player(data, terrain) {
    const headings = ['Potoky a dvě cesty', 'První déšť', 'Přibývají skutečné cesty', 'Druhý déšť', 'Po dvou hodinách'];
    const messages = [
      'Les v Pozořicích severně od Jezer. Popiska S3 ukazuje západní úvozy, které jsou na mapě lesních tras.',
      'Přirozené potoky sbírají vodu ze svahu. Odtékající voda přepadá ze 3D výřezu do krychle.',
      'Do stejného svahu po úsecích přibývají cesty podle dnešní mapy. Při dalším dešti začne krychle znovu prázdná.',
      'Prší stejně silně a stejně dlouho. Modré proudy sledují také klesající lesní cesty. Na krychli je čárkovaná hladina z prvního deště.',
      'Po dvou modelových hodinách jsou v krychli vidět obě hladiny. Objemový rozdíl ukazuje tabulka pod mapou.'
    ];
    const limit = 69;
    const extra = data.roads.filter(road => !road.initial).length;
    const finalFirst = runoff(data, 0, data.minutes);
    const finalSecond = runoff(data, 1, data.minutes);
    let position = 0, request = null, last = null, seenPhase;
    function paint(seconds) {
      const state = animationState(seconds, data);
      position = state.time;
      timeline.value = position;
      const second = Math.floor(position);
      const label = `${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')}`;
      clock.textContent = label;
      timeline.setAttribute('aria-valuetext', `${headings[state.phase]}, ${second} sekund`);
      if (state.phase !== seenPhase) {
        phaseButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === state.phase)));
        byId('scena-nadpis').textContent = headings[state.phase];
        byId('faze-popis').textContent = messages[state.phase];
        seenPhase = state.phase;
      }
      let detail = `Modelový čas ${Math.floor(state.minute)} min`;
      if (state.phase === 0) detail = 'Před deštěm';
      if (state.phase === 2) detail = `Přidáno ${Math.ceil(state.roads * extra)} z ${extra} úseků`;
      if (state.phase === 4) detail = 'Stejných 30 mm v obou scénářích';
      byId('scena-cas').textContent = detail;
      byId('objem-bez').textContent = volume(state.run === 0 ? runoff(data, 0, state.minute) : finalFirst);
      byId('objem-cesty').textContent = state.run === 0 ? '—' : volume(runoff(data, 1, state.minute));
      const delta = Math.round(finalSecond - finalFirst);
      byId('rozdil').textContent = state.phase === 4 ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${volume(Math.abs(delta))}` : '—';
      terrain?.draw(state);
    }
    function stop() {
      if (request !== null) cancelAnimationFrame(request);
      request = null;
      last = null;
      play.textContent = position >= limit ? '↺ Znovu' : '▶ Přehrát';
    }
    function tick(now) {
      if (last !== null && now - last < 31) {
        request = requestAnimationFrame(tick);
        return;
      }
      if (last !== null) paint(position + Math.min(now - last, 120) / 1000);
      last = now;
      if (position >= limit) stop();
      else request = requestAnimationFrame(tick);
    }
    play.addEventListener('click', () => {
      if (request !== null) return stop();
      if (position >= limit) paint(0);
      play.textContent = 'Ⅱ Pozastavit';
      request = requestAnimationFrame(tick);
    });
    timeline.addEventListener('input', () => { paint(Number(timeline.value)); stop(); });
    phaseButtons.forEach(button => button.addEventListener('click', () => { paint(Number(button.dataset.time)); stop(); }));
    if (terrain) reset.addEventListener('click', terrain.reset);
    [play, timeline, ...phaseButtons].forEach(button => { button.disabled = false; });
    reset.disabled = !terrain;
    paint(0);
  }

  fetch('data/odvodneni-jezera.json?v=c025310ba').then(response => {
    if (!response.ok) throw new Error(`Data se nepodařilo načíst (${response.status}).`);
    return response.json();
  }).then(data => {
    let terrain;
    try {
      terrain = createTerrain(data);
      status.hidden = true;
    } catch (error) {
      status.textContent = 'Prohlížeč nezobrazil 3D terén. Čas a vypočtený odtok zůstávají ovladatelné.';
      console.warn(error);
    }
    player(data, terrain);
  }).catch(error => {
    status.textContent = 'Model se nepodařilo načíst. Zkuste obnovit stránku.';
    console.error(error);
  });
})();
