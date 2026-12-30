import * as THREE from 'three';
import { tween, easeOutCubic } from './tween.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, ...extra });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createWorld(scene, T, photos) {
  const interactives = [];
  const updaters = [];
  const group = new THREE.Group();
  scene.add(group);

  /* ================= LIGHTS ================= */
  scene.add(new THREE.HemisphereLight('#8a96ea', '#3a2244', 1.1));

  const moonLight = new THREE.DirectionalLight('#b8c4ff', 1.35);
  moonLight.position.set(-7, 15, 7);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(1024, 1024);
  const sc = moonLight.shadow.camera;
  sc.left = -9;
  sc.right = 9;
  sc.top = 9;
  sc.bottom = -9;
  sc.near = 1;
  sc.far = 40;
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.radius = 4;
  scene.add(moonLight);

  const tableLight = new THREE.PointLight('#ffb27a', 7, 11, 2);
  tableLight.position.set(0.2, 2.6, 0.9);
  scene.add(tableLight);

  const treeLight = new THREE.PointLight('#ff7ba6', 6, 9, 2);
  treeLight.position.set(-4.2, 3.1, -2.0);
  scene.add(treeLight);

  /* ================= HELPERS ================= */
  function quad(p0, p1, sag) {
    const a = V3(...p0);
    const b = V3(...p1);
    const m = a.clone().add(b).multiplyScalar(0.5);
    m.y -= sag * 2;
    return new THREE.QuadraticBezierCurve3(a, m, b);
  }

  const wireMat = new THREE.MeshBasicMaterial({ color: '#1b1424', fog: false });

  function wire(curve, r = 0.012) {
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r, 4, false), wireMat);
  }

  function addInteractive(root, opts) {
    const entry = { root, baseScale: root.scale.x, hoverScale: 1.06, hovering: false, ...opts };
    root.traverse((o) => {
      if (o.isMesh) o.userData.entry = entry;
    });
    interactives.push(entry);
    return entry;
  }

  /* ================= SKY ================= */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#04061a') },
      uMid: { value: new THREE.Color('#151340') },
      uHorizon: { value: new THREE.Color('#4b2456') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float h = vDir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.18, 0.75, h));
        col = mix(col * 0.5, col, smoothstep(-0.08, 0.03, h));
        col += (hash(gl_FragCoord.xy) - 0.5) * 0.012;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 20), skyMat);
  sky.renderOrder = -2;
  sky.frustumCulled = false;
  group.add(sky);

  // ---- stars ----
  const starCount = 1500;
  const sPos = new Float32Array(starCount * 3);
  const sCol = new Float32Array(starCount * 3);
  const sSize = new Float32Array(starCount);
  const sPhase = new Float32Array(starCount);
  const palette = ['#ffffff', '#ffe3ee', '#ffd0dd', '#cfd8ff', '#ffe9c9'].map((c) => new THREE.Color(c));
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * TAU;
    const y = rand(0.02, 1);
    const r = Math.sqrt(1 - y * y);
    sPos[i * 3] = Math.cos(theta) * r * 115;
    sPos[i * 3 + 1] = y * 115;
    sPos[i * 3 + 2] = Math.sin(theta) * r * 115;
    const c = palette[(Math.random() * palette.length) | 0];
    sCol[i * 3] = c.r;
    sCol[i * 3 + 1] = c.g;
    sCol[i * 3 + 2] = c.b;
    sSize[i] = Math.random() < 0.08 ? rand(3.2, 4.8) : rand(1.0, 2.5);
    sPhase[i] = Math.random();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime, uPx;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * (0.8 + aPhase * 1.6) + aPhase * 40.0);
        vTw = tw;
        vColor = aColor;
        gl_PointSize = aSize * uPx * (0.8 + 0.4 * tw);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vColor * (0.6 + 0.6 * vTw), a);
      }`,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -1;
  stars.frustumCulled = false;
  group.add(stars);
  updaters.push((dt, t) => {
    starMat.uniforms.uTime.value = t;
  });

  // ---- moon ----
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#fff3d6', fog: false })
  );
  moon.position.set(26, 34, -66);
  group.add(moon);
  const moonGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.glow,
      color: '#ffe9c4',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  );
  moonGlow.position.copy(moon.position);
  moonGlow.scale.setScalar(36);
  group.add(moonGlow);

  // ---- clouds ----
  const clouds = [];
  const cloudTones = ['#ff9cc4', '#d98cff', '#ff86b4', '#b58cff'];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T.cloud,
        color: cloudTones[i % cloudTones.length],
        transparent: true,
        opacity: rand(0.28, 0.48),
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    const p = V3(rand(-80, 80), rand(8, 26), rand(-92, -60));
    sp.position.copy(p);
    const w = rand(30, 52);
    sp.scale.set(w, w * rand(0.32, 0.45), 1);
    sp.userData.speed = rand(0.15, 0.45);
    group.add(sp);
    clouds.push(sp);
  }
  updaters.push((dt) => {
    for (const cl of clouds) {
      cl.position.x += cl.userData.speed * dt;
      if (cl.position.x > 88) cl.position.x = -88;
    }
  });

  // ---- heart + name in the sky ----
  const skyGroup = new THREE.Group();
  skyGroup.position.set(0, 14.0, -52);
  const heart = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.heart,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  );
  heart.scale.set(23, 23, 1);
  heart.position.y = 0.7;
  skyGroup.add(heart);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.skyName,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
  );
  nameSprite.scale.set(26, 9.2, 1);
  nameSprite.position.y = -9.6;
  skyGroup.add(nameSprite);
  group.add(skyGroup);
  updaters.push((dt, t) => {
    const s = 1 + Math.sin(t * 1.4) * 0.03;
    heart.scale.set(23 * s, 23 * s, 1);
    heart.material.opacity = 0.86 + Math.sin(t * 1.4) * 0.1;
  });
  const resizeSky = () => {
    const a = window.innerWidth / window.innerHeight;
    skyGroup.scale.setScalar(THREE.MathUtils.clamp(a / 0.95, 0.55, 1));
  };
  resizeSky();

  /* ================= GROUND ================= */
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(80, 64),
    std('#21462f', { roughness: 1, emissive: '#0a1a10', emissiveIntensity: 0.6 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // grass tufts
  {
    const count = 900;
    const geo = new THREE.ConeGeometry(0.08, 0.55, 4);
    const mat = std('#2a6a3e', { flatShading: true });
    const grass = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x, z;
      do {
        x = rand(-30, 30);
        z = rand(-26, 22);
      } while (Math.abs(x) < 3 && Math.abs(z) < 2.4);
      const sy = rand(0.6, 1.7);
      dummy.position.set(x, 0.275 * sy, z);
      dummy.rotation.set(rand(-0.12, 0.12), rand(0, TAU), rand(-0.12, 0.12));
      dummy.scale.set(rand(0.7, 1.5), sy, 1);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.setHSL(rand(0.3, 0.38), rand(0.35, 0.55), rand(0.2, 0.36));
      grass.setColorAt(i, col);
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    grass.receiveShadow = true;
    group.add(grass);
  }

  /* ================= TREES ================= */
  function pine(x, z, h, tone = ['#1d4a37', '#235840', '#2a6549']) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * (h / 6), 0.2 * (h / 6), h * 0.34, 6), std('#2a1c26'));
    trunk.position.y = h * 0.17;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const r = h * (0.3 - i * 0.055);
      const ch = h * 0.38;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 7, 1), std(tone[i], { flatShading: true }));
      cone.position.y = h * (0.36 + i * 0.2);
      cone.rotation.y = i * 0.5 + x;
      g.add(cone);
    }
    return g;
  }
  [[-11.5, -9, 7.5], [-8.2, -13.5, 9], [9.5, -11.5, 8.2], [13.8, -5, 6.5], [-14.5, -3, 8.5], [6, -17, 10], [-18, 3, 7], [16, 4.5, 7.5], [6.4, -14.5, 6.2], [-6.5, -18, 9.5]].forEach(([x, z, h]) =>
    group.add(pine(x, z, h))
  );

  // pink blossom trees (алслагдсан, гоёл чимэглэл)
  function blossom(x, z, h, tone) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, h * 0.6, 6), std('#3a2630'));
    trunk.position.y = h * 0.3;
    g.add(trunk);
    const blobs = [[0, h * 0.82, 0, h * 0.32], [-h * 0.24, h * 0.68, 0.1, h * 0.23], [h * 0.25, h * 0.7, -0.05, h * 0.24]];
    blobs.forEach(([bx, by, bz, br], i) => {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(br, 0),
        std(tone[i % tone.length], { flatShading: true, emissive: '#2a0c1c', emissiveIntensity: 0.8 })
      );
      m.position.set(bx, by, bz);
      m.rotation.set(rand(0, 3), rand(0, 3), 0);
      g.add(m);
    });
    return g;
  }
  group.add(blossom(8.6, -6.6, 5.2, ['#b0476f', '#94395e', '#c65a84']));
  group.add(blossom(-9.6, 0.2, 4.6, ['#a3416a', '#8a3559', '#bb5280']));

  /* ================= MEMORY TREE ================= */
  const treeMat = std('#553528', { flatShading: true });
  const tree = new THREE.Group();
  tree.position.set(-4.6, 0, -4.2);
  group.add(tree);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.66, 5.6, 8, 4), treeMat);
  trunk.position.y = 2.8;
  trunk.castShadow = true;
  tree.add(trunk);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 5), treeMat);
    root.position.set(Math.cos(a) * 0.6, 0.16, Math.sin(a) * 0.6);
    root.rotation.set(-Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85);
    tree.add(root);
  }

  function branch(a, b, r) {
    const d = b.clone().sub(a);
    const len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, len, 6), treeMat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
    m.castShadow = true;
    return m;
  }
  tree.add(branch(V3(0, 3.1, 0.15), V3(-1.8, 3.74, 1.28), 0.15));
  tree.add(branch(V3(0, 3.3, 0.15), V3(1.85, 3.86, 1.4), 0.15));

  const canopyTones = ['#d4608c', '#b94a7a', '#c95684', '#e283a4', '#e07a9e', '#a63f6f', '#9c3a68'];
  const canopyBlobs = [
    [0, 6.2, 0.1, 2.0],
    [-1.6, 5.6, 0.4, 1.45],
    [1.6, 5.7, 0.0, 1.5],
    [0.3, 7.5, 0.0, 1.35],
    [-0.6, 5.9, 1.1, 1.15],
    [0.9, 6.4, 1.1, 0.95],
    [-0.3, 6.9, -0.9, 1.3],
  ];
  canopyBlobs.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 0),
      std(canopyTones[i], { flatShading: true, emissive: '#2c0c1c', emissiveIntensity: 0.9 })
    );
    m.position.set(x, y, z);
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    if (i < 3) m.castShadow = true;
    tree.add(m);
  });

  /* ================= FAIRY LIGHTS ================= */
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff2d8', fog: false, toneMapped: false });
  const bulbColors = ['#ffe7b8', '#ffb3c8', '#fff1d6', '#ffc99a'].map((c) => new THREE.Color(c));

  function stringLights(p0, p1, sag, color, phase) {
    const curve = quad(p0, p1, sag);
    group.add(wire(curve, 0.012));
    const len = curve.getLength();
    const n = Math.max(4, Math.round(len / 0.36));
    const mesh = new THREE.InstancedMesh(bulbGeo, bulbMat, n);
    const gp = new Float32Array(n * 3);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt((i + 0.5) / n);
      dummy.position.set(p.x, p.y - 0.07, p.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, bulbColors[i % bulbColors.length]);
      gp[i * 3] = p.x;
      gp[i * 3 + 1] = p.y - 0.07;
      gp[i * 3 + 2] = p.z;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    const gm = new THREE.PointsMaterial({
      map: T.glow,
      color,
      size: 0.7,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
      toneMapped: false,
    });
    const glow = new THREE.Points(gg, gm);
    glow.frustumCulled = false;
    group.add(mesh, glow);
    updaters.push((dt, t) => {
      gm.opacity = 0.74 + 0.22 * Math.sin(t * 2.1 + phase);
    });
  }

  // модны мөчир ба шонгийн байрлал
  stringLights([-6.35, 3.84, -2.9], [4.18, 4.02, 1.2], 0.72, '#ffd59a', 0);
  stringLights([-2.8, 3.9, -2.82], [4.22, 3.98, 1.24], 0.85, '#ff9fc0', 2.1);
  stringLights([4.2, 3.96, 1.2], [7.4, 2.4, -0.8], 0.45, '#ffc2a0', 4.2);
  stringLights([-5.3, 3.4, -3.3], [-7.6, 2.35, -1.2], 0.35, '#ff9fc0', 1.3);

  // pole + stakes
  function post(x, z, h) {
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, h, 6), std('#241a26'));
    pm.position.set(x, h / 2, z);
    pm.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), std('#3a2a36'));
    cap.position.set(x, h + 0.04, z);
    group.add(pm, cap);
  }
  post(4.2, 1.2, 4.0);
  post(7.4, -0.8, 2.4);
  post(-7.6, -1.2, 2.35);

  /* ================= PICNIC TABLE ================= */
  const TOP = 1.0;
  const table = new THREE.Group();
  table.rotation.y = 0.1;
  group.add(table);

  const wood = std('#6f432c');
  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.5), wood);
  tabletop.position.y = 0.92;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  table.add(tabletop);

  const g = T.gingham;
  const clothSideZ = std('#ffffff', { map: g.sideZ, roughness: 0.95 });
  const clothSideX = std('#ffffff', { map: g.sideX, roughness: 0.95 });
  const clothTop = std('#ffffff', { map: g.top, roughness: 0.95 });
  const clothUnder = std('#c9a58f');
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(3.36, 0.42, 1.66),
    [clothSideX, clothSideX, clothTop, clothUnder, clothSideZ, clothSideZ]
  );
  cloth.position.y = TOP - 0.21;
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  table.add(cloth);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.1), std('#4c2e20'));
      leg.position.set(sx * 1.38, 0.46, sz * 0.58);
      leg.castShadow = true;
      table.add(leg);
    }
  }
  // benches
  for (const sz of [-1, 1]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.07, 0.38), std('#8a5a3a'));
    seat.position.set(0, 0.52, sz * 1.3);
    seat.castShadow = true;
    seat.receiveShadow = true;
    table.add(seat);
    for (const sx of [-1, 1]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.32), std('#4c2e20'));
      bl.position.set(sx * 1.2, 0.26, sz * 1.3);
      table.add(bl);
    }
  }

  /* ---------- gift box ---------- */
  const GIFT_PINK = '#e9567d';
  const GIFT_CREAM = '#ffecd2';
  const gift = new THREE.Group();
  gift.position.set(-0.92, TOP, 0.16);
  gift.rotation.y = -0.22;
  table.add(gift);

  const bodyMat = std(GIFT_PINK, { roughness: 0.55, emissive: '#3a0f1e', emissiveIntensity: 0.35 });
  const ribbonMat = std(GIFT_CREAM, { roughness: 0.5, emissive: '#3a2a1a', emissiveIntensity: 0.3 });
  const bowMat = std('#ffd9c4', { roughness: 0.4 });

  const gBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.54), bodyMat);
  gBody.position.y = 0.21;
  gBody.castShadow = true;
  gift.add(gBody);
  const rb1 = new THREE.Mesh(new THREE.BoxGeometry(0.556, 0.43, 0.1), ribbonMat);
  rb1.position.y = 0.21;
  gift.add(rb1);
  const rb2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.43, 0.556), ribbonMat);
  rb2.position.y = 0.21;
  gift.add(rb2);

  const lid = new THREE.Group();
  lid.position.set(0, 0.42, -0.3);
  gift.add(lid);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.6), bodyMat);
  lidMesh.position.set(0, 0.05, 0.3);
  lidMesh.castShadow = true;
  lid.add(lidMesh);
  const lr1 = new THREE.Mesh(new THREE.BoxGeometry(0.616, 0.106, 0.1), ribbonMat);
  lr1.position.set(0, 0.05, 0.3);
  lid.add(lr1);
  const lr2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.106, 0.616), ribbonMat);
  lr2.position.set(0, 0.05, 0.3);
  lid.add(lr2);
  for (const s of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.034, 8, 14), bowMat);
    bow.position.set(s * 0.085, 0.18, 0.3);
    bow.rotation.set(Math.PI / 2, 0, s * 0.6);
    lid.add(bow);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bowMat);
  knot.position.set(0, 0.15, 0.3);
  lid.add(knot);

  // letter inside
  const letter = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.52),
    std('#ffffff', { map: T.letter, roughness: 0.9, side: THREE.DoubleSide, emissive: '#5a4632', emissiveIntensity: 0.45 })
  );
  letter.position.set(0, 0.1, 0);
  letter.userData.noPick = true;
  gift.add(letter);

  const giftGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.glow,
      color: '#ffe2b0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  giftGlow.position.set(0, 0.62, 0);
  giftGlow.scale.setScalar(1.5);
  gift.add(giftGlow);

  let giftOpen = false;
  function openGift() {
    if (giftOpen) return false;
    giftOpen = true;
    tween({
      duration: 1.15,
      ease: easeOutCubic,
      onUpdate: (k) => {
        lid.rotation.x = -1.95 * k;
        lid.position.y = 0.42 + Math.sin(k * Math.PI) * 0.38 + k * 0.1;
        letter.position.y = 0.12 + k * 0.7;
        letter.rotation.x = -k * 0.32;
        giftGlow.material.opacity = Math.min(1, k * 1.5) * 0.85;
        giftGlow.scale.setScalar(1.2 + k * 0.9);
      },
    });
    return true;
  }
  addInteractive(gift, { kind: 'gift', hoverScale: 1.06 });

  /* ---------- cake ---------- */
  const cake = new THREE.Group();
  cake.position.set(0.1, TOP, 0.03);
  table.add(cake);

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.035, 24), std('#fff1dc', { roughness: 0.5 }));
  plate.position.y = 0.018;
  plate.receiveShadow = true;
  cake.add(plate);
  const sponge = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 24), std('#f0c4a8', { roughness: 0.8 }));
  sponge.position.y = 0.135;
  sponge.castShadow = true;
  cake.add(sponge);
  const frost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.285, 0.08, 24),
    std('#ff9dbb', { roughness: 0.45, emissive: '#40101f', emissiveIntensity: 0.4 })
  );
  frost.position.y = 0.27;
  frost.castShadow = true;
  cake.add(frost);
  const topCream = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 24), std('#fff1dc', { roughness: 0.5 }));
  topCream.position.y = 0.316;
  cake.add(topCream);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 6),
      std('#d62f52', { roughness: 0.35, emissive: '#4a0a18', emissiveIntensity: 0.5 })
    );
    cherry.position.set(Math.cos(a) * 0.235, 0.32, Math.sin(a) * 0.235);
    cake.add(cherry);
  }
  const flames = [];
  const candleColors = ['#ffd7e2', '#ff8fb0', '#ffd7e2'];
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * TAU;
    const cx = Math.cos(a) * 0.095;
    const cz = Math.sin(a) * 0.095;
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 0.2, 8),
      std(candleColors[i], { roughness: 0.5, emissive: '#301018', emissiveIntensity: 0.4 })
    );
    candle.position.set(cx, 0.42, cz);
    cake.add(candle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.09, 6),
      new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false, toneMapped: false })
    );
    flame.position.set(cx, 0.565, cz);
    cake.add(flame);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T.glow,
        color: '#ffb35a',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    glow.position.set(cx, 0.575, cz);
    glow.scale.setScalar(0.36);
    cake.add(glow);
    flames.push({ flame, glow, phase: rand(0, TAU) });
  }
  let cakeBlown = false;
  function blowCandles() {
    if (cakeBlown) return false;
    cakeBlown = true;
    // үлээх утаа: жижиг гэрэлт үүл
    const puffs = [];
    for (const f of flames) {
      const p = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: T.glow,
          color: '#d9d2ff',
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        })
      );
      p.position.copy(f.glow.position);
      p.scale.setScalar(0.22);
      cake.add(p);
      puffs.push({ p, x: f.glow.position.x, y: f.glow.position.y });
    }
    tween({
      duration: 1.3,
      ease: easeOutCubic,
      onUpdate: (k) => {
        for (const f of flames) {
          const s = Math.max(0.0001, 1 - k * 1.6);
          f.flame.scale.setScalar(s);
          f.glow.material.opacity = 0.9 * s;
        }
        for (const pf of puffs) {
          pf.p.position.set(pf.x + Math.sin(k * 5 + pf.y * 30) * 0.06, pf.y + k * 0.55, pf.p.position.z);
          pf.p.scale.setScalar(0.22 + k * 0.5);
          pf.p.material.opacity = 0.7 * (1 - k);
        }
      },
      onComplete: () => {
        for (const pf of puffs) cake.remove(pf.p);
      },
    });
    return true;
  }
  addInteractive(cake, { kind: 'cake', hoverScale: 1.05 });

  /* ---------- calendar ---------- */
  const cal = new THREE.Group();
  cal.position.set(0.98, TOP, 0.16);
  cal.rotation.set(-0.2, -0.32, 0);
  table.add(cal);
  const calBack = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.71, 0.025), std('#3a2433'));
  calBack.position.y = 0.355;
  calBack.castShadow = true;
  cal.add(calBack);
  const calPage = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.647),
    std('#ffffff', { map: T.calendar, roughness: 0.85, emissive: '#4a3a30', emissiveIntensity: 0.35 })
  );
  calPage.position.set(0, 0.355, 0.0145);
  cal.add(calPage);

  /* ---------- tea cups ---------- */
  for (const [cx, cz] of [[0.5, 0.42], [0.62, 0.3]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.12, 12), std('#fff1dc', { roughness: 0.45 }));
    cup.position.set(cx, TOP + 0.06, cz);
    cup.castShadow = true;
    table.add(cup);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 12), std('#d9a37a', { roughness: 0.3 }));
    tea.position.set(cx, TOP + 0.116, cz);
    table.add(tea);
  }

  /* ================= PHOTO GARLAND ================= */
  const garland = quad([-6.2, 3.58, -2.96], [-2.9, 3.74, -2.76], 0.5);
  group.add(wire(garland, 0.01));

  photos.forEach((ph, i) => {
    const t = 0.1 + i * 0.2;
    const p = garland.getPoint(t);
    const root = new THREE.Group();
    root.position.copy(p);
    const stringLen = 0.2 + (i % 2) * 0.06;

    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, stringLen, 4), wireMat);
    str.position.y = -stringLen / 2;
    root.add(str);

    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.035), std('#c98a5a', { roughness: 0.6 }));
    clip.position.set(0, -stringLen * 0.6, 0.01);
    root.add(clip);

    const map = T.polaroid(ph.image, ph.label, ph.zoom ? 1.6 : 1.06);
    const frameMat = std('#ffffff', {
      map,
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.26,
    });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.86), frameMat);
    frame.position.y = -(stringLen + 0.43);
    frame.castShadow = false;
    root.add(frame);

    const entryRoot = root;
    root.userData.bob = { phase: rand(0, TAU), rotZ: rand(-0.07, 0.07), baseY: root.position.y };
    updaters.push((dt, tt) => {
      const bob = root.userData.bob;
      root.rotation.z = bob.rotZ + Math.sin(tt * 0.9 + bob.phase) * 0.035;
      root.rotation.y = Math.sin(tt * 0.7 + bob.phase) * 0.055;
      root.position.y = bob.baseY + Math.sin(tt * 1.1 + bob.phase) * 0.012;
    });
    addInteractive(entryRoot, { kind: 'photo', index: i, hoverScale: 1.1, glowMat: frameMat });
    group.add(entryRoot);
  });

  /* ================= BALLOONS ================= */
  const balloons = new THREE.Group();
  balloons.position.set(2.5, 0, -2.1);
  group.add(balloons);
  ['#ff8fb0', '#e8496f', '#ffd9c4', '#c79cff'].forEach((c, i) => {
    const b = new THREE.Group();
    b.position.set((i - 1.5) * 0.36 + rand(-0.08, 0.08), 2.2 + rand(-0.1, 0.22), rand(-0.12, 0.12));
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 12),
      std(c, { roughness: 0.32, emissive: c, emissiveIntensity: 0.22 })
    );
    ball.scale.y = 1.22;
    b.add(ball);
    const knotB = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.07, 6), std(c));
    knotB.position.y = -0.35;
    b.add(knotB);
    const strB = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.72, 4), wireMat);
    strB.position.y = -0.4 - 0.86;
    b.add(strB);
    balloons.add(b);
  });
  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), std('#e9567d', { roughness: 0.7 }));
  weight.position.set(0, 0.07, 0);
  balloons.add(weight);
  updaters.push((dt, t) => {
    balloons.rotation.z = Math.sin(t * 0.7) * 0.035;
    balloons.rotation.x = Math.sin(t * 0.5 + 1) * 0.02;
  });

  /* ================= FIREFLIES ================= */
  {
    const count = 70;
    const arr = new Float32Array(count * 3);
    const base = [];
    for (let i = 0; i < count; i++) {
      base.push({ x: rand(-9, 7), y: rand(0.5, 4.6), z: rand(-6, 4.5), p: rand(0, TAU), s: rand(0.3, 0.85) });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      map: T.glow,
      color: '#ffc98a',
      size: 0.3,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
      toneMapped: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    updaters.push((dt, t) => {
      for (let i = 0; i < count; i++) {
        const b = base[i];
        arr[i * 3] = b.x + Math.sin(t * b.s + b.p) * 0.9;
        arr[i * 3 + 1] = b.y + Math.sin(t * b.s * 0.7 + b.p * 2) * 0.5;
        arr[i * 3 + 2] = b.z + Math.cos(t * b.s * 0.8 + b.p) * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.62 + 0.2 * Math.sin(t * 1.7);
    });
  }

  /* ================= UPDATE ================= */
  function update(dt, t) {
    for (const f of updaters) f(dt, t);

    // candle flicker
    if (!cakeBlown) {
      for (const f of flames) {
        const k = 0.82 + 0.18 * Math.sin(t * 13 + f.phase) + 0.08 * Math.sin(t * 29 + f.phase * 2);
        f.glow.material.opacity = 0.85 * k;
        f.glow.scale.setScalar(0.34 + 0.05 * k);
        f.flame.scale.set(1, 0.9 + 0.15 * k, 1);
      }
    }

    // hover scale + highlight
    for (const e of interactives) {
      const want = e.baseScale * (e.hovering ? e.hoverScale : 1);
      const s = e.root.scale.x + (want - e.root.scale.x) * Math.min(1, dt * 10);
      e.root.scale.setScalar(s);
      if (e.glowMat) {
        const target = e.hovering ? 0.62 : 0.26;
        e.glowMat.emissiveIntensity += (target - e.glowMat.emissiveIntensity) * Math.min(1, dt * 8);
      }
    }
  }

  return { interactives, update, openGift, blowCandles, resizeSky };
}
