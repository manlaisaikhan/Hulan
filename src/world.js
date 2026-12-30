import * as THREE from 'three';
import { tween, easeOutCubic, easeInOutCubic, easeOutBack } from './tween.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, ...extra });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createWorld(scene, T, photos, M = {}) {
  const interactives = [];
  const updaters = [];
  const group = new THREE.Group();
  scene.add(group);
  const LOW = window.innerWidth < 760;
  const MID = window.innerWidth < 1000;

  /* ================= LIGHTS ================= */
  const hemi = new THREE.HemisphereLight('#8a96ea', '#3a2244', 1.1);
  scene.add(hemi);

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

  const treeLight = new THREE.PointLight('#ff7ba6', 7.5, 11, 2);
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

  /* ================= GLB MODELS ================= */
  const has = (n) => !!(M && M[n]);
  const swayers = []; // салхинд найгах өвс, бут

  // Моделийг өгөгдсөн хэмжээнд тааруулж, доод төвийг (0,0,0) болгоно.
  function model(name, { size = 1, mode = 'height' } = {}) {
    const src = M && M[name];
    if (!src) return null;
    const obj = src.clone(true);
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const wrap = new THREE.Group();
    wrap.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const sz = box.getSize(new THREE.Vector3());
    const dim = mode === 'max' ? Math.max(sz.x, sz.y, sz.z) : sz.y;
    const s = size / (dim || 1);
    obj.scale.multiplyScalar(s);
    obj.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(obj);
    const c = box2.getCenter(new THREE.Vector3());
    obj.position.x -= c.x;
    obj.position.z -= c.z;
    obj.position.y -= box2.min.y;
    return wrap;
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

  // ---- moon (GLB, байхгүй бол бөмбөрцөг) ----
  const moonPos = V3(26, 34, -66);
  let moon = model('moon', { size: 8.4, mode: 'max' });
  if (moon) {
    moon.traverse((o) => {
      if (o.isMesh) {
        o.material = new THREE.MeshBasicMaterial({ color: '#fff3d6', fog: false, toneMapped: false });
        o.castShadow = false;
      }
    });
  } else {
    moon = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#fff3d6', fog: false })
    );
  }
  moon.position.copy(moonPos);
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

  // ---- clouds (GLB, байхгүй бол sprite) ----
  const clouds = [];
  const cloudTones = ['#ff9cc4', '#d98cff', '#ff86b4', '#b58cff'];
  if (has('clouds')) {
    const cloudSrc = model('clouds', { size: 1, mode: 'max' });
    const n = LOW ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const cl = new THREE.Group();
      const body = cloudSrc.clone(true);
      body.traverse((o) => {
        if (o.isMesh) {
          o.material = new THREE.MeshBasicMaterial({
            color: cloudTones[i % cloudTones.length],
            transparent: true,
            opacity: rand(0.42, 0.72),
            depthWrite: false,
            fog: false,
            toneMapped: false,
          });
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      cl.add(body);
      const w = rand(24, 44);
      cl.scale.set(w, w * rand(0.36, 0.52), w);
      cl.position.set(rand(-72, 72), rand(16, 31), rand(-92, -66));
      cl.userData.speed = rand(0.15, 0.45);
      group.add(cl);
      clouds.push(cl);
    }
  } else {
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
  let heart = null;
  let heartMesh = false;
  let heartBase = null;
  if (has('heart')) {
    heart = model('heart', { size: 7.6, mode: 'max' });
    heart.traverse((o) => {
      if (o.isMesh) {
        o.material = new THREE.MeshStandardMaterial({
          color: '#ff5a8c',
          emissive: '#ff3f7d',
          emissiveIntensity: 1.5,
          roughness: 0.35,
          metalness: 0,
          fog: false,
          toneMapped: false,
        });
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    heartMesh = true;
    heart.position.y = 2.4;
    heart.rotation.set(0.08, 0.22, -0.06);
  } else {
    heart = new THREE.Sprite(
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
  }
  heartBase = heart.scale.clone();
  skyGroup.add(heart);
  // зүрхний ард зөөлөн гэрэл
  const heartGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.glow,
      color: '#ff6f9f',
      transparent: true,
      opacity: heartMesh ? 0.4 : 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    })
  );
  heartGlow.scale.set(30, 30, 1);
  heartGlow.position.set(0, 1.4, -1.2);
  skyGroup.add(heartGlow);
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
  nameSprite.position.y = -5.6;
  skyGroup.add(nameSprite);
  // Төгсгөлд нэрний эргэн тойронд зүрхэн хүрээ (гэрэлт цэгүүд)
  const nameRing = new THREE.Group();
  skyGroup.add(nameRing);
  const ringSprites = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T.glow,
        color: i % 2 ? '#ffd98c' : '#ff8fb0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    s.scale.setScalar(1.6);
    nameRing.add(s);
    ringSprites.push({ s, a: (i / 14) * TAU });
  }
  nameRing.visible = false;
  let ringOn = 0;
  group.add(skyGroup);
  updaters.push((dt, t) => {
    const s = 1 + Math.sin(t * 1.4) * 0.03;
    if (heartMesh) {
      heart.scale.set(heartBase.x * s, heartBase.y * s, heartBase.z * s);
      heart.rotation.y = 0.22 + Math.sin(t * 0.55) * 0.16;
      heart.traverse((o) => {
        if (o.isMesh) o.material.emissiveIntensity = 1.35 + Math.sin(t * 1.4) * 0.3;
      });
    } else {
      heart.scale.set(23 * s, 23 * s, 1);
      heart.material.opacity = 0.86 + Math.sin(t * 1.4) * 0.1;
    }
    heartGlow.material.opacity = (heartMesh ? 0.34 : 0.2) + Math.sin(t * 1.4) * 0.06;
  });
  const resizeSky = () => {
    const a = window.innerWidth / window.innerHeight;
    skyGroup.scale.setScalar(THREE.MathUtils.clamp(a / 0.95, 0.55, 1));
  };
  resizeSky();

  /* ================= FAR MOUNTAINS ================= */
  {
    const mtA = std('#211d52', { roughness: 1, flatShading: true });
    const mtB = std('#2b2466', { roughness: 1, flatShading: true });
    const spots = [
      [-64, -70, 22, 13],
      [-38, -76, 18, 10],
      [-14, -82, 26, 15],
      [14, -78, 20, 12],
      [40, -72, 24, 14],
      [66, -66, 18, 11],
      [-86, -62, 16, 9],
    ];
    spots.forEach(([x, z, w, h], i) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5, 1), i % 2 ? mtA : mtB);
      m.position.set(x, h / 2 - 2.6, z);
      m.rotation.y = rand(0, TAU);
      group.add(m);
    });
  }

  /* ================= GROUND ================= */
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(80, 64),
    std('#21462f', { roughness: 1, emissive: '#0a1a10', emissiveIntensity: 0.6 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // grass tufts (алслагдсан хэсэгт; ойрхон хэсэгт GLB grass patch)
  {
    const count = LOW ? 300 : 700;
    const geo = new THREE.ConeGeometry(0.07, 0.5, 4);
    const mat = std('#2a6a3e', { flatShading: true });
    const grass = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x, z;
      do {
        x = rand(-32, 32);
        z = rand(-28, 16);
      } while (Math.hypot(x, z + 0.5) < 9.5 || (Math.abs(x) < 2.2 && Math.abs(z) < 4));
      const sy = rand(0.7, 1.5);
      dummy.position.set(x, 0.25 * sy, z);
      dummy.rotation.set(rand(-0.12, 0.12), rand(0, TAU), rand(-0.12, 0.12));
      dummy.scale.set(rand(0.7, 1.4), sy, 1);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
      col.setHSL(rand(0.3, 0.38), rand(0.35, 0.5), rand(0.16, 0.3));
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
  const pineSpots = [[-12, -12, 8], [-8.5, -16, 9], [10.5, -13.5, 8.5], [15.5, -9, 7], [-16.5, -8, 8.5], [6, -19, 10], [-20, -3, 8], [20, -2, 8.5], [7, -17, 6.2], [-7, -20, 9.5]];
  const usePineModel = has('pines');
  pineSpots.forEach(([x, z, h], i) => {
    if (usePineModel && !(LOW && i > 6)) {
      const t = model('pines', { size: h * 0.55 });
      t.position.set(x, 0, z);
      t.rotation.y = rand(0, TAU);
      t.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.material = o.material.clone();
          o.material.color.multiplyScalar(0.45);
          o.material.roughness = 1;
          o.material.metalness = 0;
        }
      });
      group.add(t);
    } else if (!usePineModel) {
      group.add(pine(x, z, h));
    }
  });

  // GLB: том мод (шөнийн цэцэрлэгийн гол чимэглэл)
  if (has('bigTree')) {
    const bt = model('bigTree', { size: 9.4 });
    bt.position.set(8.8, 0, -9.4);
    bt.rotation.y = 0.7;
    bt.traverse((o) => {
      if (o.isMesh) o.castShadow = !MID;
    });
    group.add(bt);
  }
  // GLB: жижиг моднууд
  if (has('tree')) {
    [[-10.4, 1.4, 4.6, 0.3], [10.8, 2.4, 5.2, 1.9], [-13.6, -5.6, 5.8, 3.4], [6.6, -15.5, 6.0, 0.9]].forEach(([x, z, h, r], i) => {
      if (LOW && i > 1) return;
      const t = model('tree', { size: h });
      t.position.set(x, 0, z);
      t.rotation.y = r;
      group.add(t);
    });
  }
  // GLB: цэцэгтэй бут
  if (has('bush')) {
    const spots = [[-3.3, -2.0], [2.5, -1.3], [-6.3, -0.3], [4.7, -3.6], [-1.7, 2.7], [3.7, 2.7], [-4.5, 2.2], [6.7, 0.9], [-8.3, -2.8], [1.3, -5.4], [5.4, 1.2], [-2.6, -5.2]];
    spots.forEach(([x, z], i) => {
      if (LOW && i > 6) return;
      const b = model('bush', { size: rand(0.8, 1.3) });
      b.position.set(x, 0, z);
      b.rotation.y = rand(0, TAU);
      b.userData.sway = { p: rand(0, TAU), r: rand(0.025, 0.055) };
      swayers.push(b);
      b.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
      group.add(b);
    });
  }
  // Салхи: өвс, бут зөөлөн найгана
  updaters.push((dt, t) => {
    for (const s of swayers) {
      const w = s.userData.sway;
      s.rotation.z = Math.sin(t * 1.15 + w.p) * w.r + Math.sin(t * 2.3 + w.p * 2) * w.r * 0.3;
      s.rotation.x = Math.cos(t * 0.85 + w.p * 1.7) * w.r * 0.55;
    }
  });
  // GLB: өвсний ширхэг (ширээний эргэн тойронд)
  if (has('grass')) {
    const n = LOW ? 7 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.4;
      const r = 3.3 + (i % 3) * 1.5;
      const gp = model('grass', { size: 2.3, mode: 'max' });
      gp.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 0.82 - 0.7);
      gp.rotation.y = rand(0, TAU);
      gp.userData.sway = { p: rand(0, TAU), r: rand(0.018, 0.04) };
      swayers.push(gp);
      gp.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.material = o.material.clone();
          o.material.side = THREE.DoubleSide;
        }
      });
      group.add(gp);
    }
  }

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
  tree.add(branch(V3(0, 4.0, 0.1), V3(-1.2, 5.2, -0.5), 0.12));
  tree.add(branch(V3(0, 4.2, 0.1), V3(1.2, 5.3, -0.4), 0.12));
  tree.add(branch(V3(0, 4.6, 0.1), V3(0.3, 6.2, 0.3), 0.11));
  tree.add(branch(V3(-1.8, 3.74, 1.28), V3(-2.5, 4.5, 2.0), 0.075));
  tree.add(branch(V3(1.85, 3.86, 1.4), V3(2.5, 4.6, 2.05), 0.075));

  const canopyTones = [
    '#d4608c', '#b94a7a', '#c95684', '#e283a4', '#e07a9e', '#a63f6f', '#9c3a68',
    '#f09cba', '#ea8fb0', '#f2a6c0', '#e58aa8', '#f4b2c8',
  ];
  const canopyBlobs = [
    [0, 6.2, 0.1, 2.0],
    [-1.6, 5.6, 0.4, 1.45],
    [1.6, 5.7, 0.0, 1.5],
    [0.3, 7.5, 0.0, 1.35],
    [-0.6, 5.9, 1.1, 1.15],
    [0.9, 6.4, 1.1, 0.95],
    [-0.3, 6.9, -0.9, 1.3],
    [-1.9, 6.6, -0.4, 1.15],
    [1.9, 6.7, -0.5, 1.1],
    [0.1, 8.3, 0.1, 0.95],
    [-1.0, 5.2, 1.6, 0.8],
    [1.1, 5.4, 1.5, 0.75],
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
  const bulbGeo = new THREE.SphereGeometry(0.052, 8, 6);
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
      size: 0.92,
      transparent: true,
      opacity: 0.95,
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
      gm.opacity = 0.8 + 0.2 * Math.sin(t * 2.1 + phase) + 0.05 * Math.sin(t * 5.3 + phase * 2);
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

  // Даавуун бүрээс: ширээн дээр тэгш, ирмэгээс нугалж унасан үрчлээстэй mesh
  const g = T.gingham;
  {
    const tx = 1.62;
    const tz = 0.77;
    const dropX = 0.4;
    const dropZ = 0.36;
    const foldR = 0.085;
    const clothW = (tx + dropX) * 2;
    const clothD = (tz + dropZ) * 2;
    const geo = new THREE.PlaneGeometry(clothW, clothD, 72, 48);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const sx = Math.sign(x) || 1;
      const sz = Math.sign(z) || 1;
      const ox = Math.max(0, Math.abs(x) - tx);
      const oz = Math.max(0, Math.abs(z) - tz);
      const o = Math.hypot(ox, oz);
      let y = TOP;
      let dx = 0;
      let dz = 0;
      // Ширээн дээрх хэсгийн бага зэргийн долгион
      const rip = Math.sin(x * 2.6 + z * 1.7) * 0.006 + Math.sin(z * 3.1 - x * 1.1) * 0.004;
      y += rip;
      if (o > 0) {
        const dirX = ox > 0 ? sx * (ox / o) : 0;
        const dirZ = oz > 0 ? sz * (oz / o) : 0;
        const arc = Math.min(o, foldR);
        const hang = Math.max(0, o - foldR);
        const a = (arc / foldR) * (Math.PI / 2);
        y = TOP - foldR * (1 - Math.cos(a)) - hang * 0.98;
        // Унасан хэсгийн үрчлээ: ирмэгийн дагуу долгиолно
        const along = ox > 0 ? z : x;
        const foldAmp = hang > 0 ? Math.min(0.05, hang * 0.35) : 0;
        const fold =
          Math.sin(along * 11 + (ox > 0 ? sz * 1.3 : sx * 2.1)) * 0.65 +
          Math.sin(along * 21 + 0.7) * 0.25 +
          Math.sin(along * 5 + 1.9) * 0.35;
        const out = fold * foldAmp;
        y += out * 0.9;
        dx += dirX * (Math.sin(along * 9 + o * 20) * 0.018 * (hang > 0 ? 1 : 0) - out * 0.55);
        dz += dirZ * (Math.sin(along * 8 + o * 17) * 0.018 * (hang > 0 ? 1 : 0) - out * 0.55);
        if (ox > 0 && oz > 0) y -= ox * oz * 0.35;
      }
      p.setXYZ(i, x + dx, y, z + dz);
    }
    geo.computeVertexNormals();
    const cloth = new THREE.Mesh(
      geo,
      std('#ffffff', { map: g.draped, roughness: 0.92, metalness: 0, side: THREE.DoubleSide })
    );
    cloth.castShadow = true;
    cloth.receiveShadow = true;
    table.add(cloth);
  }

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
      duration: 1.4,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        // Таг бага зэрэг хэтрээд буцаж суух (bounce)
        const kb = Math.min(1.12, k < 0.75 ? easeOutBack(k / 0.75) : 1 + Math.sin((k - 0.75) / 0.25 * Math.PI) * 0.04);
        const kc = Math.min(1, k);
        lid.rotation.x = -1.95 * kb;
        lid.position.y = 0.42 + Math.sin(kc * Math.PI) * 0.4 + kb * 0.1;
        const lt = Math.max(0, (kc - 0.25) / 0.75);
        letter.position.y = 0.12 + lt * 0.78;
        letter.rotation.x = -lt * 0.32;
        letter.rotation.y = Math.sin(lt * Math.PI) * 0.12;
        letter.position.z = Math.sin(lt * Math.PI) * 0.05;
        giftGlow.material.opacity = Math.min(1, kc * 1.5) * 0.85;
        giftGlow.scale.setScalar(1.2 + kc * 0.9);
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
  // Лааны дулаан гэрэл
  const cakeLight = new THREE.PointLight('#ffb35a', 2.2, 2.8, 2);
  cakeLight.position.set(0, 0.62, 0);
  cake.add(cakeLight);
  let cakeBlown = false;
  function blowCandles() {
    if (cakeBlown) return false;
    cakeBlown = true;
    // Лаанууд нэг нэгээрээ унтарна; утааны жижиг үүл гарна
    const puffs = [];
    for (const f of flames) {
      const p = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: T.glow,
          color: '#d9d2ff',
          transparent: true,
          opacity: 0,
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
    const total = 2.2;
    tween({
      duration: total,
      ease: (x) => x,
      onUpdate: (k) => {
        for (let i = 0; i < flames.length; i++) {
          const f = flames[i];
          const ki = Math.max(0, Math.min(1, (k * total - i * 0.32) / 0.34));
          const s = Math.max(0.0001, 1 - ki * 1.35);
          f.flame.scale.setScalar(s);
          f.glow.material.opacity = 0.9 * s;
          const pf = puffs[i];
          pf.p.position.set(pf.x + Math.sin(ki * 5 + pf.y * 30) * 0.06, pf.y + ki * 0.55, pf.p.position.z);
          pf.p.scale.setScalar(0.22 + ki * 0.5);
          pf.p.material.opacity = ki > 0 ? 0.7 * (1 - ki) : 0;
        }
        cakeLight.intensity = 2.2 * Math.max(0, 1 - k * 1.25);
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
  addInteractive(cal, { kind: 'calendar', hoverScale: 1.08 });
  const calBaseRot = { x: cal.rotation.x, y: cal.rotation.y };
  let calPulse = 0;
  function pulseCalendar() {
    calPulse = 1;
  }

  /* ---------- tea cups ---------- */
  for (const [cx, cz] of [[0.18, 0.6], [0.3, 0.66]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.12, 12), std('#fff1dc', { roughness: 0.45 }));
    cup.position.set(cx, TOP + 0.06, cz);
    cup.castShadow = true;
    table.add(cup);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 12), std('#d9a37a', { roughness: 0.3 }));
    tea.position.set(cx, TOP + 0.116, cz);
    table.add(tea);
  }

  /* ---------- instant camera (GLB) ---------- */
  if (has('camera')) {
    const cam = model('camera', { size: 0.38, mode: 'max' });
    cam.position.set(0.62, TOP, 0.5);
    cam.rotation.y = 0.35;
    // Models are dark: lift near-black materials so shape reads at night
    cam.traverse((o) => {
      if (o.isMesh && o.material && o.material.color) {
        o.material = o.material.clone();
        const c = o.material.color;
        const l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
        if (l < 0.22) c.setRGB(0.5, 0.4, 0.48);
        o.material.roughness = 0.65;
      }
    });
    table.add(cam);
    addInteractive(cam, { kind: 'camera', hoverScale: 1.1 });
  } else {
    const cam = new THREE.Group();
    cam.position.set(0.62, TOP, 0.5);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.16), std('#f3b7c8', { roughness: 0.5 }));
    cb.position.y = 0.1;
    cb.castShadow = true;
    cam.add(cb);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 16), std('#3a2a36', { roughness: 0.4 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.1, 0.11);
    cam.add(lens);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), std('#e9567d'));
    btn.position.set(0.1, 0.21, 0);
    cam.add(btn);
    table.add(cam);
    addInteractive(cam, { kind: 'camera', hoverScale: 1.1 });
  }
  // Камерын flash (дарвал анивчина)
  const camFlash = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.glow,
      color: '#fff6e8',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  camFlash.position.set(0.62, TOP + 0.32, 0.66);
  camFlash.scale.setScalar(0.2);
  table.add(camFlash);
  const flashLight = new THREE.PointLight('#fff2e0', 0, 7, 2);
  flashLight.position.set(0.62, TOP + 0.55, 0.85);
  table.add(flashLight);
  let flashT = 0;
  function flashCamera() {
    flashT = 1;
  }

  /* ---------- cassette player (GLB, Jason Toff) + цонх, эргэлддэг ороомог ---------- */
  const cassette = new THREE.Group();
  cassette.position.set(0.38, TOP, -0.5);
  cassette.rotation.y = 0.2;
  table.add(cassette);
  if (has('cassette')) {
    cassette.add(model('cassette', { size: 0.4, mode: 'max' }));
  } else {
    // Fallback: винтиж загварын cassette player (ягаан хайрцаг биш)
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.26, 4, 2, 2), std('#e9ded2', { roughness: 0.55 }));
    shell.position.y = 0.08;
    shell.castShadow = true;
    cassette.add(shell);
    const darkMat = std('#2a2028', { roughness: 0.5 });
    for (const sx of [-0.13, 0.13]) {
      for (let i = 0; i < 5; i++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), darkMat);
        slot.position.set(sx, 0.05 + i * 0.022, 0.131);
        cassette.add(slot);
      }
    }
    ['#ffd98c', '#ff8fb0', '#fff0df', '#c79cff', '#ff8fb0'].forEach((c, i) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.02, 0.03),
        std(c, { roughness: 0.4, emissive: c, emissiveIntensity: 0.2 })
      );
      b.position.set(-0.14 + i * 0.055, 0.167, -0.09);
      cassette.add(b);
    });
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.012, 6, 16, Math.PI),
      std('#c9b6a6', { roughness: 0.4, metalness: 0.3 })
    );
    handle.position.set(0, 0.16, -0.02);
    handle.rotation.y = Math.PI / 2;
    cassette.add(handle);
  }
  // Кассетны цонх + эргэлддэг ороомог (декийн дээд талд)
  cassette.updateMatrixWorld(true);
  const casBox = new THREE.Box3().setFromObject(cassette);
  const casTop = casBox.max.y - TOP + 0.004;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.14), std('#3a2c36', { roughness: 0.4 }));
  panel.position.set(0, casTop, 0.01);
  cassette.add(panel);
  const reels = [];
  for (const sx of [-0.058, 0.058]) {
    const reel = new THREE.Group();
    reel.position.set(sx, casTop + 0.012, 0.01);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16),
      std('#fff0df', { roughness: 0.5, emissive: '#4a3a2a', emissiveIntensity: 0.3 })
    );
    reel.add(hub);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.011, 12), std('#2a2028', { roughness: 0.5 }));
    reel.add(hole);
    for (let k = 0; k < 3; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.01, 0.012), std('#3a2c36', { roughness: 0.5 }));
      spoke.rotation.y = (k / 3) * Math.PI;
      reel.add(spoke);
    }
    cassette.add(reel);
    reels.push(reel);
  }
  const casGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.25, 0.15),
    new THREE.MeshBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.16, depthWrite: false })
  );
  casGlass.rotation.x = -Math.PI / 2;
  casGlass.position.set(0, casTop + 0.026, 0.01);
  cassette.add(casGlass);
  addInteractive(cassette, { kind: 'cassette', hoverScale: 1.08 });
  let cassetteSpin = false;
  let cassetteSpinNow = 0;
  function setCassetteSpin(on) {
    cassetteSpin = on;
  }

  /* ---------- extra present (GLB) ---------- */
  if (has('present')) {
    const pr = model('present', { size: 0.34 });
    pr.position.set(0.95, TOP, -0.42);
    pr.rotation.y = 0.4;
    table.add(pr);
  }

  /* ---------- memory jar: шилэн сав + таг + дотор гэрлүүд (дардаг) ---------- */
  const jarGroup = new THREE.Group();
  jarGroup.position.set(-1.38, TOP, 0.44);
  table.add(jarGroup);
  if (has('jar')) {
    const jar = model('jar', { size: 0.32 });
    jar.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    jarGroup.add(jar);
  } else {
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.22, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.28, roughness: 0.05, side: THREE.DoubleSide })
    );
    glass.position.y = 0.11;
    jarGroup.add(glass);
  }
  const jarLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.08, 0.035, 16),
    std('#d9a3b8', { roughness: 0.45, metalness: 0.25 })
  );
  jarLid.position.y = 0.29;
  jarLid.castShadow = true;
  jarGroup.add(jarLid);
  const jarKnob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), std('#ffd9c4', { roughness: 0.4 }));
  jarKnob.position.y = 0.03;
  jarLid.add(jarKnob);
  const jarGlows = [];
  for (let i = 0; i < 5; i++) {
    const jg = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T.glow,
        color: i % 2 ? '#ffd08a' : '#ff9fc0',
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    jg.position.set(rand(-0.045, 0.045), 0.08 + i * 0.03, rand(-0.045, 0.045));
    jg.scale.setScalar(0.14);
    jarGroup.add(jg);
    jarGlows.push({ sp: jg, base: jg.position.clone(), p: rand(0, TAU), out: rand(0.22, 0.5) });
  }
  let jarOpen = false;
  let jarOpenT = 0;
  function openJar() {
    if (jarOpen) return false;
    jarOpen = true;
    jarOpenT = 1;
    return true;
  }
  addInteractive(jarGroup, { kind: 'jar', hoverScale: 1.07 });

  /* ---------- шидэт болмболгийн бөмбөлөг (crystal ball) ---------- */
  const ball = new THREE.Group();
  ball.position.set(1.36, TOP, 0.42);
  table.add(ball);
  const ballBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.145, 0.06, 18),
    std('#d9a3b8', { roughness: 0.45, metalness: 0.25 })
  );
  ballBase.position.y = 0.03;
  ballBase.castShadow = true;
  ball.add(ballBase);
  const ballCoreMat = new THREE.MeshStandardMaterial({
    color: '#ff9cc8',
    emissive: '#ff4f9a',
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.94,
  });
  const ballOrb = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 18), ballCoreMat);
  ballOrb.position.y = 0.19;
  ballOrb.castShadow = true;
  ball.add(ballOrb);
  const ballGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.139, 24, 18),
    new THREE.MeshStandardMaterial({
      color: '#c9a8ff',
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.24,
      emissive: '#5a2a9a',
      emissiveIntensity: 0.3,
    })
  );
  ballGlass.position.y = 0.19;
  ball.add(ballGlass);
  const ballLight = new THREE.PointLight('#ff6fb0', 0.4, 3.4, 2);
  ballLight.position.set(0, 0.24, 0);
  ball.add(ballLight);
  const ballGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: T.glow,
      color: '#ff8ec8',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  ballGlow.position.set(0, 0.19, 0);
  ballGlow.scale.setScalar(0.7);
  ball.add(ballGlow);
  const ballSparkles = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T.glow,
        color: i % 2 ? '#ffd9ec' : '#c9a8ff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    sp.scale.setScalar(rand(0.06, 0.12));
    ball.add(sp);
    ballSparkles.push({ sp, a: rand(0, TAU), r: rand(0.1, 0.34), y: rand(0.12, 0.55), s: rand(0.5, 1.5) });
  }
  let ballOn = false;
  let ballT = 0;
  function glowBall() {
    ballOn = true;
    ballT = 1;
  }
  addInteractive(ball, { kind: 'ball', hoverScale: 1.08 });

  /* ---------- empty picture frame (GLB) + зураг ---------- */
  if (has('frame')) {
    const fr = model('frame', { size: 0.5, mode: 'max' });
    fr.position.set(1.36, TOP, -0.3);
    fr.rotation.y = -0.5;
    table.add(fr);
  }

  /* ---------- memory book (3D, нээгддэг) ---------- */
  const book = new THREE.Group();
  book.position.set(-0.42, TOP, 0.5);
  book.rotation.y = 0.22;
  table.add(book);
  const bookCoverMat = std('#e9567d', { roughness: 0.6, emissive: '#3a0f1e', emissiveIntensity: 0.3 });
  const bookPageMat = std('#fff3df', { roughness: 0.9 });
  const bookBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.44), bookCoverMat);
  bookBack.position.set(0, 0.0125, 0);
  bookBack.castShadow = true;
  book.add(bookBack);
  const bookPagesMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.075, 0.4), bookPageMat);
  bookPagesMesh.position.set(0.015, 0.0625, 0);
  bookPagesMesh.castShadow = true;
  book.add(bookPagesMesh);
  const bookSpine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.44), bookCoverMat);
  bookSpine.position.set(-0.27, 0.06, 0);
  book.add(bookSpine);
  const bookLid = new THREE.Group();
  bookLid.position.set(-0.27, 0.105, 0);
  book.add(bookLid);
  const bookLidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.026, 0.44), bookCoverMat);
  bookLidMesh.position.set(0.28, 0.013, 0);
  bookLidMesh.castShadow = true;
  bookLid.add(bookLidMesh);
  const bookLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.36),
    std('#ffffff', {
      map: T.bookCover,
      roughness: 0.75,
      emissive: '#ffffff',
      emissiveMap: T.bookCover,
      emissiveIntensity: 0.3,
      side: THREE.DoubleSide,
    })
  );
  bookLabel.rotation.x = -Math.PI / 2;
  bookLabel.position.set(0.28, 0.028, 0);
  bookLid.add(bookLabel);
  // дээд хуудас (номын цаас)
  const topPage = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.37),
    std('#fff6e6', { roughness: 0.95, side: THREE.DoubleSide, emissive: '#4a3a2a', emissiveIntensity: 0.25 })
  );
  topPage.rotation.x = -Math.PI / 2;
  topPage.position.set(0.015, 0.1015, 0);
  book.add(topPage);
  // Эргэх хуудас
  const pageFlip = new THREE.Group();
  pageFlip.position.set(-0.27, 0.095, 0);
  book.add(pageFlip);
  const flipMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.37),
    std('#fff6e6', { roughness: 0.95, side: THREE.DoubleSide, emissive: '#4a3a2a', emissiveIntensity: 0.25 })
  );
  flipMesh.rotation.x = -Math.PI / 2;
  flipMesh.position.set(0.27, 0, 0);
  pageFlip.add(flipMesh);
  let bookOpened = false;
  function openBook() {
    if (bookOpened) return false;
    bookOpened = true;
    tween({
      duration: 1.3,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        bookLid.rotation.z = k * 2.25;
        bookLid.position.y = 0.105 + Math.sin(k * Math.PI) * 0.05;
        const pk = Math.max(0, Math.min(1, (k - 0.28) / 0.72));
        const pe = pk < 0.5 ? 2 * pk * pk : 1 - Math.pow(-2 * pk + 2, 2) / 2;
        pageFlip.rotation.z = pe * Math.PI * 0.98;
        pageFlip.position.y = 0.095 + Math.sin(pe * Math.PI) * 0.05;
      },
    });
    return true;
  }
  addInteractive(book, { kind: 'book', hoverScale: 1.06 });

  /* ================= PHOTO GARLAND ================= */
  const garland = quad([-6.2, 3.58, -2.96], [-2.9, 3.74, -2.76], 0.5);
  group.add(wire(garland, 0.01));

  photos.forEach((ph, i) => {
    const t = 0.1 + i * 0.2;
    const p = garland.getPoint(t);
    const root = new THREE.Group();
    root.position.copy(p);
    const stringLen = 0.2 + (i % 2) * 0.07;
    const frameW = 0.72;
    const frameH = 0.86;
    const frameCenterY = -(stringLen + frameH / 2);
    const frameTopY = frameCenterY + frameH / 2;

    // V хэлбэрийн хоёр утас + модон хавчуур (хоёр дээд буланд)
    for (const sx of [-1, 1]) {
      const topX = sx * (frameW / 2 - 0.07);
      const a = V3(0, -0.01, 0);
      const b = V3(topX, frameTopY, 0.006);
      const len = a.distanceTo(b);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, len, 4), wireMat);
      str.position.copy(a).add(b).multiplyScalar(0.5);
      str.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize());
      root.add(str);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.032), std('#c98a5a', { roughness: 0.65 }));
      clip.position.set(topX, frameTopY - 0.014, 0.02);
      root.add(clip);
      const clipTop = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.02, 0.038), std('#a86c40', { roughness: 0.6 }));
      clipTop.position.set(topX, frameTopY + 0.022, 0.02);
      root.add(clipTop);
    }

    const map = T.polaroid(ph.image, ph.label, ph.zoom ? 1.6 : 1.06);
    const frameMat = std('#ffffff', {
      map,
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.26,
    });
    // Цагаан цаасан хавтан (ар тал)
    const backing = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.012), std('#f4ead8', { roughness: 0.9 }));
    backing.position.set(0, frameCenterY, -0.009);
    root.add(backing);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(frameW, frameH), frameMat);
    frame.position.set(0, frameCenterY, 0.002);
    frame.castShadow = false;
    root.add(frame);

    // Салхинд найгах pendulum
    root.userData.bob = { phase: rand(0, TAU), rotZ: rand(-0.06, 0.06), baseY: root.position.y };
    updaters.push((dt, tt) => {
      const bob = root.userData.bob;
      root.rotation.z = bob.rotZ + Math.sin(tt * 1.05 + bob.phase) * 0.05;
      root.rotation.x = Math.sin(tt * 0.85 + bob.phase * 1.3) * 0.04;
      root.rotation.y = Math.sin(tt * 0.6 + bob.phase) * 0.075;
      root.position.y = bob.baseY + Math.sin(tt * 1.1 + bob.phase) * 0.01;
    });
    addInteractive(root, { kind: 'photo', index: i, hoverScale: 1.1, glowMat: frameMat });
    group.add(root);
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
      mat.opacity = (0.62 + 0.2 * Math.sin(t * 1.7)) * (1 - 0.55 * dimNow);
    });
  }

  /* ================= FIREWORKS + FINAL ================= */
  const fwMax = LOW ? 600 : 1300;
  const fwPos = new Float32Array(fwMax * 3);
  const fwCol = new Float32Array(fwMax * 3);
  const fwAlpha = new Float32Array(fwMax);
  const fwSize = new Float32Array(fwMax);
  const fwVel = new Float32Array(fwMax * 3);
  const fwLife = new Float32Array(fwMax);
  const fwMaxLife = new Float32Array(fwMax);
  let fwCursor = 0;
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('aColor', new THREE.BufferAttribute(fwCol, 3));
  fwGeo.setAttribute('aAlpha', new THREE.BufferAttribute(fwAlpha, 1));
  fwGeo.setAttribute('aSize', new THREE.BufferAttribute(fwSize, 1));
  const fwMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPx: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSize;
      uniform float uPx;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPx * (420.0 / max(1.0, -mv.z));
        vColor = aColor;
        vAlpha = aAlpha;
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor * (0.7 + 0.7 * a), a * vAlpha);
      }`,
  });
  const fwPoints = new THREE.Points(fwGeo, fwMat);
  fwPoints.frustumCulled = false;
  fwPoints.visible = false;
  fwPoints.renderOrder = 2;
  group.add(fwPoints);
  // Галт уулын гэрэл: цэцэрлэгийг түр гэрэлтүүлнэ
  const fwLight = new THREE.PointLight('#ff9fc0', 0, 48, 2);
  fwLight.position.set(0, 11, -9);
  group.add(fwLight);
  const fwPalette = ['#ffd98c', '#ff8fb0', '#f5a6c5', '#fff0df', '#ffb3c8', '#ff6b8a', '#ffe6b0', '#c79cff'].map(
    (c) => new THREE.Color(c)
  );
  let finalOn = false;
  let fwTimer = 0;
  let dimNow = 0;
  let fwLightLevel = 0;

  function burst() {
    const cx = rand(-10, 10);
    let cy = rand(8.5, 15);
    let cz = rand(-16, -7);
    const c1 = fwPalette[(Math.random() * fwPalette.length) | 0];
    const c2 = fwPalette[(Math.random() * fwPalette.length) | 0];
    const n = LOW ? 54 : 88;
    const speed = rand(3.6, 6.2);
    const shapeRoll = Math.random();
    const shape = shapeRoll < 0.3 ? 'heart' : shapeRoll < 0.55 ? 'ring' : 'sphere';
    if (shape === 'heart') {
      cy += 1.2;
      cz -= 1;
    }
    // Цэцэрлэгийг гэрэлтүүлэх flash
    fwLight.color.copy(c1);
    fwLight.position.set(cx, cy, cz);
    fwLightLevel = Math.max(fwLightLevel, 1);
    for (let i = 0; i < n; i++) {
      const idx = fwCursor;
      fwCursor = (fwCursor + 1) % fwMax;
      let vx, vy, vz;
      if (shape === 'heart') {
        const a = Math.random() * TAU;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        const sc = speed * 0.15 * rand(0.9, 1.04);
        vx = hx * sc;
        vy = hy * sc + 0.6;
        vz = rand(-0.6, 0.6);
      } else if (shape === 'ring') {
        const a = Math.random() * TAU;
        const sp = speed * rand(0.85, 1);
        vx = Math.cos(a) * sp;
        vy = Math.sin(a) * sp * 0.45 + rand(0.4, 1.4);
        vz = rand(-0.6, 0.6);
      } else {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * TAU;
        const rr = Math.sqrt(1 - u * u);
        const sp = speed * rand(0.3, 1);
        vx = Math.cos(th) * rr * sp;
        vy = u * sp;
        vz = Math.sin(th) * rr * sp;
      }
      fwPos[idx * 3] = cx;
      fwPos[idx * 3 + 1] = cy;
      fwPos[idx * 3 + 2] = cz;
      fwVel[idx * 3] = vx;
      fwVel[idx * 3 + 1] = vy;
      fwVel[idx * 3 + 2] = vz;
      const c = Math.random() < 0.7 ? c1 : c2;
      fwCol[idx * 3] = c.r;
      fwCol[idx * 3 + 1] = c.g;
      fwCol[idx * 3 + 2] = c.b;
      fwLife[idx] = 0;
      fwMaxLife[idx] = rand(1.4, 2.6);
      fwAlpha[idx] = 1;
      fwSize[idx] = rand(0.6, 1.15);
    }
    fwGeo.attributes.position.needsUpdate = true;
    fwGeo.attributes.aColor.needsUpdate = true;
    fwGeo.attributes.aAlpha.needsUpdate = true;
    fwGeo.attributes.aSize.needsUpdate = true;
    fwPoints.visible = true;
  }

  function setFinal(on) {
    if (finalOn === on && !on) return;
    finalOn = on;
    if (!on) {
      for (let i = 0; i < fwMax; i++) fwAlpha[i] = 0;
      fwGeo.attributes.aAlpha.needsUpdate = true;
      fwPoints.visible = false;
    }
    const from = { hemi: hemi.intensity, moon: moonLight.intensity, table: tableLight.intensity, tree: treeLight.intensity };
    const to = on
      ? { hemi: 0.5, moon: 0.55, table: 3.6, tree: 3.4 }
      : { hemi: 1.1, moon: 1.35, table: 7, tree: 6 };
    tween({
      duration: 2.4,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        hemi.intensity = from.hemi + (to.hemi - from.hemi) * k;
        moonLight.intensity = from.moon + (to.moon - from.moon) * k;
        tableLight.intensity = from.table + (to.table - from.table) * k;
        treeLight.intensity = from.tree + (to.tree - from.tree) * k;
      },
    });
  }

  function updateFireworks(dt) {
    if (finalOn) {
      fwTimer -= dt;
      if (fwTimer <= 0) {
        burst();
        fwTimer = rand(0.32, 0.72);
        if (Math.random() < 0.35) burst();
      }
    }
    let any = false;
    for (let i = 0; i < fwMax; i++) {
      if (fwAlpha[i] <= 0) continue;
      any = true;
      fwLife[i] += dt;
      const k = fwLife[i] / fwMaxLife[i];
      if (k >= 1) {
        fwAlpha[i] = 0;
        continue;
      }
      fwVel[i * 3 + 1] -= 2.3 * dt;
      const drag = Math.max(0, 1 - 1.05 * dt);
      fwVel[i * 3] *= drag;
      fwVel[i * 3 + 1] *= drag;
      fwVel[i * 3 + 2] *= drag;
      fwPos[i * 3] += fwVel[i * 3] * dt;
      fwPos[i * 3 + 1] += fwVel[i * 3 + 1] * dt;
      fwPos[i * 3 + 2] += fwVel[i * 3 + 2] * dt;
      // Гялбаа: эхэнд гэрэлтэж, дараа нь бөхөх
      fwAlpha[i] = k < 0.08 ? k / 0.08 : Math.pow(1 - k, 1.5) * (0.75 + 0.25 * Math.sin(fwLife[i] * 26 + i));
    }
    if (any || finalOn) {
      fwGeo.attributes.position.needsUpdate = true;
      fwGeo.attributes.aAlpha.needsUpdate = true;
    }
    if (!any && !finalOn) fwPoints.visible = false;
    // Галт уулын гэрлийн бөхөлт
    fwLightLevel = Math.max(0, fwLightLevel - dt * 1.9);
    fwLight.intensity = fwLightLevel * fwLightLevel * 60;
  }

  /* ================= UPDATE ================= */
  function update(dt, t) {
    for (const f of updaters) f(dt, t);
    dimNow += ((finalOn ? 1 : 0) - dimNow) * Math.min(1, dt * 1.5);
    updateFireworks(dt);

    // cassette ороомог: дуу тоглож байхад л эргэлдэнэ
    cassetteSpinNow += ((cassetteSpin ? 1 : 0) - cassetteSpinNow) * Math.min(1, dt * 6);
    if (cassetteSpinNow > 0.01) {
      for (const r of reels) r.rotation.y += dt * 3.6 * cassetteSpinNow;
    }

    // хуанли дарахад ганхах хөдөлгөөн
    if (calPulse > 0) {
      calPulse = Math.max(0, calPulse - dt * 2.0);
      const e = Math.sin((1 - calPulse) * Math.PI);
      cal.rotation.x = calBaseRot.x - e * 0.18;
      cal.rotation.y = calBaseRot.y + e * 0.14;
      calPage.material.emissiveIntensity = 0.35 + e * 1.0;
    }

    // камерын flash
    if (flashT > 0) {
      flashT = Math.max(0, flashT - dt * 2.8);
      const e = flashT * flashT;
      camFlash.material.opacity = e;
      camFlash.scale.setScalar(0.2 + e * 3.4);
      flashLight.intensity = e * 16;
    }

    // candle flicker
    if (!cakeBlown) {
      for (const f of flames) {
        const k = 0.82 + 0.18 * Math.sin(t * 13 + f.phase) + 0.08 * Math.sin(t * 29 + f.phase * 2);
        f.glow.material.opacity = 0.85 * k;
        f.glow.scale.setScalar(0.34 + 0.05 * k);
        f.flame.scale.set(1, 0.9 + 0.15 * k, 1);
        cakeLight.intensity = 1.8 + 0.5 * k;
      }
    }

    // memory jar: таг онгойж, гэрлүүд дээш хөвнө
    if (jarOpen) {
      jarOpenT = Math.max(0, jarOpenT - dt * 0.3);
      const k = 1 - jarOpenT;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      jarLid.position.set(e * 0.24, 0.29 + e * 0.2, -e * 0.06);
      jarLid.rotation.z = -e * 1.1;
      jarLid.rotation.x = e * 0.6;
    }
    for (const g of jarGlows) {
      const t2 = jarOpen ? 1 - jarOpenT : 0;
      const rise = Math.max(0, (t2 - 0.15) / 0.85);
      const e2 = rise * rise * (3 - 2 * rise);
      g.sp.position.x = g.base.x + Math.sin(t * 1.3 + g.p) * 0.02 + Math.cos(g.p) * g.out * e2;
      g.sp.position.y = g.base.y + Math.sin(t * 1.7 + g.p) * 0.012 + e2 * (0.5 + g.out);
      g.sp.position.z = g.base.z + Math.cos(t * 1.1 + g.p) * 0.02 + Math.sin(g.p) * g.out * e2;
      g.sp.material.opacity = Math.min(1, 0.55 + 0.35 * Math.sin(t * 2.4 + g.p * 2) + (jarOpen ? 0.1 : 0));
      g.sp.scale.setScalar(0.13 + 0.05 * Math.abs(Math.sin(t * 2 + g.p)) + (jarOpen ? 0.06 : 0));
    }

    // crystal ball: гэрэл, pulse, sparkle
    if (ballT > 0) ballT = Math.max(0, ballT - dt * 0.4);
    {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      const live = Math.max(ballT, ballOn ? 0.6 : 0.18);
      ballCoreMat.emissiveIntensity = 0.45 + 0.75 * live + pulse * 0.15 * (ballOn ? 1 : 0.3);
      ballLight.intensity = (ballOn ? 2.2 + pulse * 1.2 : 0.5 + pulse * 0.2) * (0.35 + 0.65 * live);
      ballGlow.material.opacity = 0.28 + 0.12 * pulse + 0.32 * live;
      ballGlow.scale.setScalar(0.6 + 0.22 * pulse + 0.45 * ballT);
      const show = ballOn ? Math.min(1, ballT * 2 + 0.2) : 0;
      for (const s of ballSparkles) {
        s.a += dt * 0.9 * s.s;
        s.sp.material.opacity = show * (0.35 + 0.65 * Math.abs(Math.sin(t * 3 * s.s + s.a)));
        s.sp.position.set(
          Math.cos(s.a + t * 0.5 * s.s) * s.r,
          0.19 + s.y * (0.35 + 0.65 * Math.abs(Math.sin(s.a * 0.7 + t * 0.6))),
          Math.sin(s.a + t * 0.5 * s.s) * s.r
        );
      }
    }

    // Төгсгөлд нэрний эргэн тойронд зүрхэн хүрээ
    ringOn += ((finalOn ? 1 : 0) - ringOn) * Math.min(1, dt * 1.1);
    nameRing.visible = ringOn > 0.01;
    if (nameRing.visible) {
      for (const r of ringSprites) {
        const a = r.a + t * 0.22;
        const hx = (16 * Math.pow(Math.sin(a), 3) / 16) * 13.2;
        const hy = ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17) * 6.4;
        r.s.position.set(hx, -5.6 + hy + 0.9, 0.3);
        r.s.material.opacity = ringOn * (0.4 + 0.35 * Math.sin(t * 2.2 + r.a * 3));
        r.s.scale.setScalar(1.15 + 0.5 * Math.abs(Math.sin(t * 1.8 + r.a)));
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

  return {
    interactives,
    update,
    openGift,
    blowCandles,
    openBook,
    setFinal,
    setCassetteSpin,
    flashCamera,
    pulseCalendar,
    glowBall,
    openJar,
    cakeBlown: () => cakeBlown,
    resizeSky,
  };
}
