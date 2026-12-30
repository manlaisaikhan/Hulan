import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createMusic } from './music.js';
import { loadModels } from './models.js';
import { tween, updateTweens, easeInOutCubic } from './tween.js';
import { SETTINGS, PHOTOS, LETTER, CALENDAR, SONG, FINAL, BALL, JAR, CAMERA } from './data.js';
import { adminHTML, collectAdmin, saveAdmin, resetAdmin } from './admin.js';

/* ================= CAMERA ================= */
const STATIONS = [
  { label: 'Ертөнц', pos: [0.8, 3.2, 10.5], target: [0, 2.8, -1.5] },
  { label: 'Дурсамжууд', pos: [-3.9, 2.5, 1.8], target: [-4.55, 2.8, -2.85] },
  { label: 'Ширээ', pos: [2.3, 2.7, 4.0], target: [-0.1, 1.25, -0.1] },
  { label: 'Тэнгэр', pos: [0, 2.0, 11.0], target: [0, 4.6, -2.5] },
  { label: 'Төгсгөл', pos: [0, 4.4, 17.5], target: [0, 4.4, -3.0], final: true },
];
const FINAL_STATION = STATIONS.length - 1;

const INTRO = { pos: [-0.1, 2.35, 3.35], target: [-0.9, 1.25, 0.25] };

// Объект бүрийн camera position / target
const FOCUS = {
  letter: { pos: [-0.45, 1.55, 1.5], target: [-0.92, 1.3, 0.16] },
  letterClose: { pos: [-0.35, 1.85, 2.2], target: [-0.92, 1.5, 0.16] },
  camera: { pos: [1.75, 1.9, 2.65], target: [0.5, 1.18, 0.45] },
  cassette: { pos: [0.3, 2.3, 1.5], target: [0.38, 1.16, -0.5] },
  calendar: { pos: [1.64, 1.56, 1.52], target: [0.96, 1.36, 0.15] },
  ball: { pos: [1.9, 1.9, 2.15], target: [1.36, 1.2, 0.42] },
  jar: { pos: [-1.0, 2.05, 2.05], target: [-1.38, 1.2, 0.44] },
};

/* ================= DOM ================= */
const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const cover = $('cover');
const loader = $('loader');
const modal = $('modal');
const modalBody = $('modal-body');
const dotsEl = $('dots');
const toastEl = $('toast');
const musicBtn = $('music-btn');
const finale = $('finale');
const viewerUI = $('viewer-ui');
const letterLayer = $('letter-layer');
const letterBody = $('letter-body');
const letterSheet = $('letter-sheet');
const calLayer = $('cal-layer');
const calCaption = $('cal-caption');
const hintEl = $('hint');

// Объект дээр хулгана очиход гарч ирэх жижиг шошго
const hoverTag = document.createElement('div');
hoverTag.id = 'hover-tag';
document.body.appendChild(hoverTag);

/* ================= STATE ================= */
let entered = false;
let current = 0;
let aspect = window.innerWidth / window.innerHeight;
let camTween = null;
let hovered = null;
let state = 'welcome'; // welcome | exploring | photo | letter | calendar | camera | cassette | ball | jar | admin | final
let busy = false;
let finaleTimer = 0;
let goStationRef = null;
let hintTimer = 0;
let ptrX = -999;
let ptrY = -999;
const music = createMusic(SONG.tracks);

const photoView = { index: 0, entry: null, phase: 'idle', hidden: [] };
let blurTarget = 0;
let blurNow = 0;

/* ================= HELPERS ================= */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Зураг ачаалагдсангүй: ' + src));
    im.src = src;
  });
}

let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

const aspectK = () => THREE.MathUtils.clamp(0.95 / aspect, 1, 1.9);
const esc = (s) =>
  String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setMusic(on) {
  if (on) music.play();
  else music.stop();
  syncMusicBtn();
}
function syncMusicBtn() {
  const playing = music.playing;
  musicBtn.classList.toggle('off', !playing);
  musicBtn.setAttribute('aria-pressed', String(playing));
}

/* ---------- typewriter + hearts (letter / calendar) ---------- */
let typeTimer = null;
let heartTimer = null;
let typing = null;
function stopTyping() {
  clearTimeout(typeTimer);
  typeTimer = null;
  typing = null;
}
function startTyping(nodes, onDone, speed = 15) {
  if (!nodes.length) {
    if (onDone) onDone();
    return;
  }
  const texts = nodes.map((n) => n.textContent);
  nodes.forEach((n) => (n.textContent = ''));
  typing = { nodes, texts, done: false, onDone };
  let ni = 0;
  let ci = 0;
  const step = () => {
    if (!typing || ni >= nodes.length) {
      if (typing) {
        typing.done = true;
        typing.nodes.forEach((n) => n.classList.remove('typing'));
        const cb = typing.onDone;
        typing.onDone = null;
        if (cb) cb();
      }
      return;
    }
    const node = nodes[ni];
    node.classList.add('typing');
    ci++;
    node.textContent = texts[ni].slice(0, ci);
    if (ci >= texts[ni].length) {
      node.classList.remove('typing');
      ni++;
      ci = 0;
      typeTimer = setTimeout(step, 190);
    } else {
      typeTimer = setTimeout(step, speed);
    }
  };
  typeTimer = setTimeout(step, 280);
}
function finishTyping() {
  if (!typing || typing.done) return;
  clearTimeout(typeTimer);
  typing.nodes.forEach((n, i) => {
    n.classList.remove('typing');
    n.textContent = typing.texts[i] || '';
  });
  typing.done = true;
  const cb = typing.onDone;
  typing.onDone = null;
  if (cb) cb();
}
function startHearts(box) {
  if (!box) return;
  const spawn = () => {
    if (letterLayer.hidden || !box.isConnected) return;
    const s = document.createElement('span');
    s.className = 'fheart';
    s.textContent = Math.random() < 0.5 ? '♥' : '♡';
    s.style.left = 6 + Math.random() * 88 + '%';
    s.style.fontSize = 13 + Math.random() * 19 + 'px';
    s.style.animationDuration = 3.4 + Math.random() * 2.2 + 's';
    box.appendChild(s);
    setTimeout(() => s.remove(), 6000);
  };
  spawn();
  heartTimer = setInterval(spawn, 620);
}
function stopHearts() {
  clearInterval(heartTimer);
  heartTimer = null;
}

/* ---------- camera flash (DOM) ---------- */
function domFlash() {
  let el = document.getElementById('dom-flash');
  if (!el) {
    el = document.createElement('div');
    el.id = 'dom-flash';
    document.body.appendChild(el);
  }
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
}

/* ================= MODAL CONTENT ================= */
function openModal(html) {
  modalBody.innerHTML = html;
  modal.hidden = false;
}
function closeModal() {
  modal.hidden = true;
  modalBody.innerHTML = '';
  if (state === 'admin') {
    state = finale.classList.contains('show') ? 'final' : 'exploring';
    return;
  }
  if (['cassette'].includes(state)) {
    const back = current;
    state = 'exploring';
    if (goStationRef) goStationRef(back, 1.4);
  }
}

function ballHTML() {
  return `<div class="magic">
    <div class="magic-orb" aria-hidden="true"><i></i><b>♥</b></div>
    <h2>${BALL.title}</h2>
    <p class="photo-desc">${BALL.text}</p>
  </div>`;
}
function jarHTML() {
  return `<div class="magic jar-magic">
    <div class="magic-orb" aria-hidden="true"><i></i><b>✦</b></div>
    <h2>${JAR.title}</h2>
    <p class="photo-desc">${JAR.text}</p>
  </div>`;
}

function polaroidHTML(i) {
  const p = PHOTOS[i];
  return `<div class="snap">
    <div class="polaroid"><img src="${p.img}" alt="" /><p>${CAMERA.caption}</p><p class="polaroid-date">${SETTINGS.dateShort}</p></div>
    <div class="photo-actions">
      <button class="pill on" data-snap="save">${CAMERA.save}</button>
      <button class="pill" data-snap="again">${CAMERA.again}</button>
    </div>
  </div>`;
}

let camIdx = 0;
let camShots = 0;
function cameraHTML(mode = 'view') {
  if (mode === 'result') return polaroidHTML(camIdx);
  const p = PHOTOS[camIdx % PHOTOS.length];
  return `<div class="snap">
    <h2>${CAMERA.title}</h2>
    <p class="photo-desc">${CAMERA.hint}</p>
    <div class="viewfinder"><img src="${p.img}" alt="" /><i class="vf-corner tl"></i><i class="vf-corner tr"></i><i class="vf-corner bl"></i><i class="vf-corner br"></i><span class="vf-rec">● REC</span></div>
    <div class="photo-actions">
      <button class="pill on" data-snap="shoot">${CAMERA.shoot}</button>
    </div>
  </div>`;
}

function savePolaroid() {
  const p = PHOTOS[camIdx];
  const img = p.image || p.img;
  const cv = document.createElement('canvas');
  cv.width = 720;
  cv.height = 900;
  const g = cv.getContext('2d');
  g.fillStyle = '#fdf6ec';
  g.fillRect(0, 0, 720, 900);
  g.fillStyle = '#241a2c';
  g.fillRect(48, 48, 624, 624);
  const iw = img.naturalWidth || img.width || 624;
  const ih = img.naturalHeight || img.height || 624;
  const sc = Math.min(624 / iw, 624 / ih);
  const dw = iw * sc;
  const dh = ih * sc;
  try {
    g.drawImage(img, 48 + (624 - dw) / 2, 48 + (624 - dh) / 2, dw, dh);
  } catch (err) {
    // зураг зурагдаагүй ч polaroid хадгална
  }
  g.textAlign = 'center';
  g.fillStyle = '#5a2c3c';
  g.font = '600 62px Caveat, cursive';
  g.fillText(CAMERA.caption, 360, 760);
  g.fillStyle = '#b07088';
  g.font = '700 26px Nunito, sans-serif';
  g.fillText(SETTINGS.dateShort, 360, 812);
  const done = (blob) => {
    if (!blob) return toast('Зураг хадгалагдсангүй');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hulan-polaroid.jpg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Зураг хадгалагдлаа ♥');
  };
  if (cv.toBlob) cv.toBlob(done, 'image/jpeg', 0.92);
}

function fmtTime(s) {
  s = Math.max(0, Math.floor(s || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function songHTML() {
  const p = music.playing;
  const paused = !p && music.time > 0;
  const tr = music.track;
  return `<div class="song">
    <p class="photo-count">${SONG.subtitle}</p>
    <h2 id="song-title">${tr.title}</h2>
    <p class="song-artist" id="song-artist">${tr.artist} · ${music.trackIndex + 1}/${music.trackCount}</p>
    <div class="progress" aria-hidden="true"><div class="progress-fill" id="song-fill"></div></div>
    <div class="song-time"><span id="song-cur">0:00</span><span id="song-dur">0:00</span></div>
    <div class="wave${p ? ' on' : ''}" id="song-wave" aria-hidden="true">${'<i></i>'.repeat(26)}</div>
    <div class="photo-actions song-actions">
      <button class="pill" data-music="prev" aria-label="Өмнөх дуу">⏮</button>
      <button class="pill${p ? ' on' : ''}" data-music="play">▶ Тоглуулах</button>
      <button class="pill${paused ? ' on' : ''}" data-music="pause">⏸ Түр зогсоох</button>
      <button class="pill" data-music="next" aria-label="Дараах дуу">⏭</button>
      <button class="pill" data-music="stop" aria-label="Зогсоох">⏹</button>
    </div>
    <p class="song-state" id="song-state">${p ? 'Тоглож байна…' : paused ? 'Түр зогссон' : 'Зогссон'}</p>
    <p class="photo-desc">${SONG.text}</p>
  </div>`;
}

function updateSongModal() {
  if (modal.hidden) return;
  const box = modalBody.querySelector('.song');
  if (!box) return;
  const p = music.playing;
  const paused = !p && music.time > 0;
  const tr = music.track;
  box.querySelectorAll('[data-music]').forEach((b) => {
    const a = b.dataset.music;
    b.classList.toggle('on', (a === 'play' && p) || (a === 'pause' && paused));
  });
  const st = box.querySelector('#song-state');
  if (st) st.textContent = p ? 'Тоглож байна…' : paused ? 'Түр зогссон' : 'Зогссон';
  const ti = box.querySelector('#song-title');
  if (ti) ti.textContent = tr.title;
  const ar = box.querySelector('#song-artist');
  if (ar) ar.textContent = `${tr.artist} · ${music.trackIndex + 1}/${music.trackCount}`;
  const dur = music.duration;
  const fill = box.querySelector('#song-fill');
  if (fill) fill.style.width = (dur > 0 ? Math.min(100, (music.time / dur) * 100) : 0) + '%';
  const cur = box.querySelector('#song-cur');
  if (cur) cur.textContent = fmtTime(music.time);
  const du = box.querySelector('#song-dur');
  if (du) du.textContent = fmtTime(dur);
  const wave = box.querySelector('#song-wave');
  if (wave) wave.classList.toggle('on', p);
}

/* ================= BOOT ================= */
async function boot() {
  const fontsPromise = Promise.all([
    document.fonts.load('600 58px Caveat'),
    document.fonts.load('700 205px Caveat'),
    document.fonts.load('800 38px Nunito'),
  ]).catch(() => {});
  document.title = `Our Little World — ${SETTINGS.name}`;
  document.querySelector('.cover-title').textContent = SETTINGS.name;
  document.querySelector('.cover-eyebrow').textContent = SETTINGS.eyebrow;
  document.querySelector('.cover-sub').textContent = SETTINGS.coverSub;
  $('enter').textContent = SETTINGS.enterLabel;
  $('enter-silent').textContent = SETTINGS.silentLabel;
  $('finale-eyebrow').textContent = FINAL.eyebrow;
  $('finale-a').textContent = FINAL.names[0];
  $('finale-b').textContent = FINAL.names[1];
  $('finale-title').textContent = FINAL.title;
  $('finale-text').textContent = FINAL.text;
  $('finale-replay').textContent = FINAL.replay;
  $('finale-close').textContent = FINAL.close;
  loader.textContent = 'Ертөнцийг бэлдэж байна… 0%';
  const [images, models] = await Promise.all([
    Promise.all(PHOTOS.map((p) => loadImage(p.img))),
    loadModels((p) => {
      loader.textContent = `Ертөнцийг бэлдэж байна… ${Math.round(p * 100)}%`;
    }),
    Promise.race([fontsPromise, new Promise((r) => setTimeout(r, 2500))]),
  ]);
  PHOTOS.forEach((p, i) => {
    p.image = images[i];
  });

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Утас дээр 1.5 дахин бага нягтрал → хөдөлгөөн жигд
  const dprCap = () => (window.innerWidth < 760 ? 1.5 : 2);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#241433', 0.016);

  const camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 52 : 44, aspect, 0.1, 400);
  camera.position.set(...INTRO.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.1;
  controls.maxDistance = 34;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.7;
  controls.target.set(...INTRO.target);
  controls.enabled = false;
  controls.update();

  /* ---------- blur pipeline (зураг үзэх үед орчныг зөөлөн blur болгоно) ---------- */
  const rtA = new THREE.WebGLRenderTarget(2, 2);
  const rtB = new THREE.WebGLRenderTarget(2, 2);
  rtA.texture.colorSpace = THREE.SRGBColorSpace;
  rtB.texture.colorSpace = THREE.SRGBColorSpace;
  rtA.texture.minFilter = THREE.LinearFilter;
  rtB.texture.minFilter = THREE.LinearFilter;
  const blurScene = new THREE.Scene();
  const blurCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blurMat = new THREE.ShaderMaterial({
    transparent: false,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
      uDir: { value: new THREE.Vector2(1, 0) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      uniform vec2 uDir;
      varying vec2 vUv;
      void main() {
        vec2 o = uTexel * uDir;
        vec4 c = texture2D(tDiffuse, vUv) * 0.206;
        c += (texture2D(tDiffuse, vUv + o) + texture2D(tDiffuse, vUv - o)) * 0.174;
        c += (texture2D(tDiffuse, vUv + o * 2.0) + texture2D(tDiffuse, vUv - o * 2.0)) * 0.121;
        c += (texture2D(tDiffuse, vUv + o * 3.0) + texture2D(tDiffuse, vUv - o * 3.0)) * 0.065;
        c += (texture2D(tDiffuse, vUv + o * 4.0) + texture2D(tDiffuse, vUv - o * 4.0)) * 0.027;
        gl_FragColor = c / 0.97;
      }`,
  });
  const blurQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat);
  blurQuad.frustumCulled = false;
  blurScene.add(blurQuad);

  function resizeBlur() {
    const w = Math.max(2, Math.floor(window.innerWidth * 0.5));
    const h = Math.max(2, Math.floor(window.innerHeight * 0.5));
    rtA.setSize(w, h);
    rtB.setSize(w, h);
  }
  resizeBlur();

  /* ---------- world ---------- */
  const textures = createTextures();
  const world = createWorld(scene, textures, PHOTOS, models);

  function renderToScreen() {
    if (photoView.phase !== 'idle' && blurNow > 0.01) {
      renderer.setRenderTarget(rtA);
      renderer.clear();
      renderer.render(scene, camera);
      // хэвтээ blur
      blurMat.uniforms.tDiffuse.value = rtA.texture;
      blurMat.uniforms.uTexel.value.set(1 / rtA.width, 1 / rtA.height);
      blurMat.uniforms.uDir.value.set(blurNow * 1.6, 0);
      renderer.setRenderTarget(rtB);
      renderer.clear();
      renderer.render(blurScene, blurCam);
      // босоо blur → дэлгэц
      blurMat.uniforms.tDiffuse.value = rtB.texture;
      blurMat.uniforms.uDir.value.set(0, blurNow * 1.6);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(blurScene, blurCam);
      // polaroid зургийг blurгүйгээр дээр нь
      if (world.viewer.visible) {
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(world.viewerScene, camera);
        renderer.autoClear = true;
      }
    } else {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
      // үзэж буй зургийг фонг blurгүйгээр, өөрийн хүрээтэй нь шууд дээр нь харуулна
      if (photoView.phase !== 'idle' && world.viewer.visible) {
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(world.viewerScene, camera);
        renderer.autoClear = true;
      }
    }
  }

  /* ---------- nav ---------- */
  STATIONS.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'dot';
    b.title = s.label;
    b.setAttribute('aria-label', s.label);
    b.addEventListener('click', () => entered && state === 'exploring' && !busy && goStation(i));
    dotsEl.appendChild(b);
  });
  function updateNav() {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle('active', i === current));
  }
  updateNav();

  /* ---------- camera flight: муруй замаар, зөөлөн нуман хөдөлгөөн ---------- */
  let curveSign = 1;
  function flyTo(pos, target, dur = 1.9, onDone) {
    const k = aspectK();
    const toT = new THREE.Vector3(...target);
    const toP = new THREE.Vector3(...pos).sub(toT).multiplyScalar(k).add(toT);
    const fromP = camera.position.clone();
    const fromT = controls.target.clone();
    if (camTween) camTween.kill();
    controls.enabled = false;

    const dist = fromP.distanceTo(toP);
    const arcSide = Math.min(2.4, dist * 0.16);
    const arcUp = Math.min(1.5, dist * 0.1);
    curveSign = -curveSign;
    const dir = toP.clone().sub(fromP);
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
    if (side.lengthSq() > 1e-6) side.normalize();
    else side.set(1, 0, 0);
    const mid = fromP.clone().add(toP).multiplyScalar(0.5);
    mid.addScaledVector(side, arcSide * curveSign * (dist > 0.6 ? 1 : 0.12));
    mid.y += arcUp + 0.06;
    const curve = new THREE.QuadraticBezierCurve3(fromP, mid, toP);
    const midT = fromT.clone().lerp(toT, 0.5);
    midT.y += Math.min(0.35, dist * 0.025);
    const tCurve = new THREE.QuadraticBezierCurve3(fromT, midT, toT);

    const baseFov = aspect < 0.8 ? 52 : 44;
    const closeup = toP.distanceTo(toT) < 3.4;
    const fov0 = camera.fov;
    const fov1 = baseFov - (closeup ? 3 : 0);
    // Нислэгийн дунд линз бага зэрэг "амьсгална" → амьд мэдрэмж
    const pulse = dist > 2.0 ? Math.min(3.6, 0.8 + dist * 0.22) : 0.8;

    camTween = tween({
      duration: dur,
      onUpdate: (v) => {
        curve.getPoint(v, camera.position);
        tCurve.getPoint(v, controls.target);
        camera.fov = fov0 + (fov1 - fov0) * v + Math.sin(v * Math.PI) * pulse;
        camera.updateProjectionMatrix();
        camera.lookAt(controls.target);
      },
      onComplete: () => {
        camTween = null;
        camera.updateProjectionMatrix();
        controls.enabled = state === 'exploring';
        controls.update();
        if (onDone) onDone();
      },
    });
  }

  function showFinale() {
    if (state !== 'final') return;
    clearTimeout(finaleTimer);
    finale.hidden = false;
    setTimeout(() => finale.classList.add('show'), 40);
  }
  function enterFinal() {
    state = 'final';
    world.setFinal(true);
  }
  function hideFinale() {
    clearTimeout(finaleTimer);
    finale.classList.remove('show');
    finale.hidden = true;
  }

  function goStation(i, dur = 2.0) {
    i = ((i % STATIONS.length) + STATIONS.length) % STATIONS.length;
    current = i;
    updateNav();
    const st = STATIONS[i];
    if (!st.final) {
      world.setFinal(false);
      hideFinale();
      if (state === 'final') state = 'exploring';
      flyTo(st.pos, st.target, dur);
    } else {
      enterFinal();
      flyTo(st.pos, st.target, Math.max(dur, 2.8), showFinale);
    }
  }

  goStationRef = goStation;
  $('prev').addEventListener('click', () => entered && state === 'exploring' && !busy && goStation(current - 1));
  $('next').addEventListener('click', () => entered && state === 'exploring' && !busy && goStation(current + 1));

  /* ---------- cover / enter ---------- */
  function enter(withMusic) {
    if (entered) return;
    entered = true;
    state = 'exploring';
    cover.classList.add('hide');
    if (withMusic) setMusic(true);
    hintEl.classList.remove('hide');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.add('hide'), 9000);
    goStation(0, 3.8);
  }
  $('enter').addEventListener('click', () => enter(true));
  $('enter-silent').addEventListener('click', () => enter(false));

  musicBtn.addEventListener('click', () => {
    setMusic(!music.playing);
  });
  setInterval(() => {
    syncMusicBtn();
    updateSongModal();
  }, 300);

  finale.addEventListener('click', (e) => {
    if (e.target.closest('#finale-replay')) {
      world.setFinal(false);
      hideFinale();
      state = 'exploring';
      goStation(0, 2.4);
    } else if (e.target.closest('#finale-close')) {
      hideFinale();
      state = 'exploring';
    }
  });

  /* ---------- pointer / interaction ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-10, -10);
  const roots = world.interactives.map((e) => e.root);

  function setPointer(e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  function pick() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(roots, true);
    for (const h of hits) {
      if (h.object.userData.noPick) continue;
      let o = h.object;
      let entry = null;
      let visible = true;
      while (o) {
        if (!o.visible) visible = false;
        if (!entry && o.userData.entry) entry = o.userData.entry;
        o = o.parent;
      }
      if (visible && entry) return entry;
    }
    return null;
  }

  function openAdmin() {
    if (state !== 'admin' && !finale.hidden) {
      hideFinale();
      world.setFinal(false);
    }
    state = 'admin';
    openModal(adminHTML());
  }
  $('admin-btn').addEventListener('click', () => {
    if (!entered || busy || (state !== 'exploring' && state !== 'admin')) return;
    if (state === 'admin') closeModal();
    else openAdmin();
  });
  if (new URLSearchParams(location.search).has('admin')) {
    setTimeout(() => {
      if (entered) openAdmin();
    }, 400);
  }

  /* ================= PHOTO VIEWER (3D) ================= */
  function viewerTargetPose() {
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const d = 2.4;
    const visH = 2 * d * Math.tan(fov / 2);
    const visW = visH * aspect;
    const vh = 612 / 512;
    const sc = Math.min((visH * 0.74) / vh, visW * 0.78);
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const pos = camera.position.clone().addScaledVector(dir, d);
    return { pos, quat: camera.quaternion.clone(), scale: sc };
  }

  function placeViewerInFront() {
    const to = viewerTargetPose();
    world.viewer.position.copy(to.pos);
    world.viewer.quaternion.copy(to.quat);
    world.viewer.scale.setScalar(to.scale);
  }

  function openPhotoView(index) {
    if (state !== 'exploring' || busy || !modal.hidden || !entered) return;
    const entry = world.photoEntry(index);
    if (!entry) return;
    state = 'photo';
    busy = true;
    photoView.index = index;
    photoView.entry = entry;
    photoView.phase = 'approach';
    document.body.classList.add('viewing');
    controls.enabled = false;
    entry.root.userData.paused = true;
    const pose = world.viewerPose(entry);
    const camPos = pose.pos.clone().addScaledVector(pose.normal, 1.45);
    camPos.y += 0.05;
    flyTo(camPos.toArray(), pose.pos.toArray(), 1.25, () => {
      if (state !== 'photo') return;
      controls.enabled = false;
      startLift();
    });
  }

  function startLift() {
    const entry = photoView.entry;
    const from = world.viewerPose(entry);
    world.setViewerPhoto(photoView.index);
    const v = world.viewer;
    const vh = 612 / 512;
    v.visible = true;
    v.position.copy(from.pos);
    v.quaternion.copy(from.quat);
    v.scale.setScalar(from.h / vh);
    entry.root.visible = false;
    if (!photoView.hidden.includes(entry)) photoView.hidden.push(entry);
    photoView.phase = 'lift';
    const to = viewerTargetPose();
    const p0 = from.pos.clone();
    const q0 = from.quat.clone();
    const s0 = from.h / vh;
    tween({
      duration: 0.95,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        v.position.lerpVectors(p0, to.pos, k);
        v.quaternion.copy(q0).slerp(to.quat, k);
        v.scale.setScalar(s0 + (to.scale - s0) * k);
      },
      onComplete: () => {
        photoView.phase = 'view';
        busy = false;
        viewerUI.hidden = false;
        viewerUI.classList.add('show');
      },
    });
  }

  function stepPhoto(dir) {
    if (state !== 'photo' || busy || photoView.phase !== 'view') return;
    const n = world.galleryIndices ? world.galleryIndices.length : 0;
    if (n < 2) return;
    busy = true;
    photoView.phase = 'slide';
    const list = world.galleryIndices;
    const curPos = Math.max(0, list.indexOf(photoView.index));
    const nextIdx = list[(curPos + dir + n) % n];
    const v = world.viewer;
    const to = viewerTargetPose();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const p0 = v.position.clone();
    const s0 = v.scale.x;
    const pOut = to.pos.clone().addScaledVector(right, -dir * to.scale * 1.15);
    tween({
      duration: 0.24,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        v.position.lerpVectors(p0, pOut, k);
        v.scale.setScalar(s0 + (to.scale * 0.72 - s0) * k);
      },
      onComplete: () => {
        if (photoView.entry && !photoView.hidden.includes(photoView.entry)) {
          photoView.entry.root.visible = false;
          photoView.entry.root.userData.paused = true;
          photoView.hidden.push(photoView.entry);
        }
        photoView.entry = world.photoEntry(nextIdx);
        photoView.index = nextIdx;
        world.setViewerPhoto(nextIdx);
        const pIn = to.pos.clone().addScaledVector(right, dir * to.scale * 1.15);
        v.position.copy(pIn);
        v.scale.setScalar(to.scale * 0.72);
        tween({
          duration: 0.34,
          ease: easeInOutCubic,
          onUpdate: (k) => {
            v.position.lerpVectors(pIn, to.pos, k);
            v.scale.setScalar(to.scale * (0.72 + 0.28 * k));
          },
          onComplete: () => {
            photoView.phase = 'view';
            busy = false;
          },
        });
      },
    });
  }

  function closeViewer() {
    if (state !== 'photo' || busy || photoView.phase !== 'view') return;
    busy = true;
    photoView.phase = 'closing';
    viewerUI.classList.remove('show');
    viewerUI.hidden = true;
    const entry = photoView.entry;
    const to = world.viewerPose(entry);
    const v = world.viewer;
    const vh = 612 / 512;
    const p0 = v.position.clone();
    const q0 = v.quaternion.clone();
    const s0 = v.scale.x;
    const s1 = to.h / vh;
    flyTo(STATIONS[0].pos, STATIONS[0].target, 1.35);
    tween({
      duration: 0.72,
      ease: easeInOutCubic,
      onUpdate: (k) => {
        v.position.lerpVectors(p0, to.pos, k);
        v.quaternion.copy(q0).slerp(to.quat, k);
        v.scale.setScalar(s0 + (s1 - s0) * k);
      },
      onComplete: () => {
        v.visible = false;
        for (const e of photoView.hidden) {
          e.root.visible = true;
          e.root.userData.paused = false;
        }
        photoView.hidden = [];
        world.setViewerLight(camera.position, false);
        state = 'exploring';
        current = 0;
        updateNav();
        busy = false;
        photoView.phase = 'idle';
        photoView.entry = null;
        document.body.classList.remove('viewing');
      },
    });
  }

  /* ================= LOVE LETTER (envelope) ================= */
  function openLetterScene() {
    if (state !== 'exploring' || busy || !modal.hidden || !entered) return;
    state = 'letter';
    busy = true;
    document.body.classList.add('cinema');
    controls.enabled = false;
    flyTo(FOCUS.letter.pos, FOCUS.letter.target, 1.15, () => {
      if (state !== 'letter') return;
      world.openEnvelope(() => {
        if (state !== 'letter') return;
        flyTo(FOCUS.letterClose.pos, FOCUS.letterClose.target, 0.85, () => {
          if (state !== 'letter') return;
          controls.enabled = false;
          letterBody.innerHTML = LETTER.paragraphs.map((p) => `<p data-type>${esc(p)}</p>`).join('');
          letterLayer.hidden = false;
          void letterLayer.offsetWidth;
          letterLayer.classList.add('show');
          const nodes = [...letterBody.querySelectorAll('[data-type]')];
          startTyping(nodes);
          startHearts(letterLayer.querySelector('.letter-hearts'));
          busy = false;
        });
      });
    });
  }

  function closeLetterScene() {
    if (state !== 'letter' || busy) return;
    busy = true;
    finishTyping();
    stopTyping();
    stopHearts();
    letterLayer.classList.remove('show');
    letterLayer.hidden = true;
    world.closeEnvelope(() => {
      if (state !== 'letter') return;
      flyTo(STATIONS[0].pos, STATIONS[0].target, 1.3, () => {
        state = 'exploring';
        current = 0;
        updateNav();
        busy = false;
        document.body.classList.remove('cinema');
      });
    });
  }

  /* ================= CALENDAR (12 сарын 31) ================= */
  function openCalendarScene() {
    if (state !== 'exploring' || busy || !modal.hidden || !entered) return;
    state = 'calendar';
    busy = true;
    document.body.classList.add('cinema');
    controls.enabled = false;
    flyTo(FOCUS.calendar.pos, FOCUS.calendar.target, 1.2, () => {
      if (state !== 'calendar') return;
      controls.enabled = false;
      world.openCalendar(() => {
        if (state !== 'calendar') return;
        calCaption.textContent = CALENDAR.text;
        calLayer.hidden = false;
        void calLayer.offsetWidth;
        calLayer.classList.add('show');
        startTyping([calCaption], null, 42);
        busy = false;
      });
    });
  }

  function closeCalendarScene() {
    if (state !== 'calendar' || busy) return;
    busy = true;
    finishTyping();
    stopTyping();
    calLayer.classList.remove('show');
    calLayer.hidden = true;
    world.closeCalendar(() => {
      if (state !== 'calendar') return;
      flyTo(STATIONS[0].pos, STATIONS[0].target, 1.2, () => {
        state = 'exploring';
        current = 0;
        updateNav();
        busy = false;
        document.body.classList.remove('cinema');
      });
    });
  }

  /* ================= CAMERA (3D, хэвлэгдэн гарах polaroid) ================= */
  function closeCameraScene() {
    if (state !== 'camera' || busy) return;
    busy = true;
    world.resetCamera(() => {
      if (state !== 'camera') return;
      state = 'exploring';
      current = 2;
      updateNav();
      flyTo(STATIONS[2].pos, STATIONS[2].target, 1.15, () => {
        busy = false;
      });
    });
  }
  function exitBall() {
    if (state !== 'ball' || busy) return;
    state = 'exploring';
    current = 3;
    updateNav();
    controls.enabled = true;
  }

  /* ---------- entry click ---------- */
  function onEntryClick(entry) {
    if (state !== 'exploring' || busy || !modal.hidden) return;
    hintEl.classList.add('hide');
    if (entry.kind === 'photo') {
      openPhotoView(entry.index);
    } else if (entry.kind === 'letter') {
      openLetterScene();
    } else if (entry.kind === 'calendar') {
      openCalendarScene();
    } else if (entry.kind === 'ball') {
      state = 'ball';
      busy = true;
      world.glowBall();
      flyTo(STATIONS[3].pos, STATIONS[3].target, 1.7, () => {
        if (state !== 'ball') return;
        controls.enabled = false;
        current = 3;
        updateNav();
        world.showStarName(() => {
          if (state === 'ball') busy = false;
        });
      });
    } else if (entry.kind === 'camera') {
      state = 'camera';
      busy = true;
      flyTo(FOCUS.camera.pos, FOCUS.camera.target, 1.2, () => {
        if (state !== 'camera') return;
        controls.enabled = false;
        world.playCamera(domFlash, () => {
          if (state === 'camera') busy = false;
        });
      });
    } else if (entry.kind === 'cassette') {
      state = 'cassette';
      busy = true;
      flyTo(FOCUS.cassette.pos, FOCUS.cassette.target, 1.4, () => {
        if (state === 'cassette') {
          setMusic(true);
          openModal(songHTML());
          busy = false;
        }
      });
    }
  }

  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    ptrX = e.clientX;
    ptrY = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    const moved = Math.hypot(dx, dy);
    const held = performance.now() - down.t;
    down = null;
    if (!entered || !modal.hidden) return;
    // Зургийг хажуу тийш шударч солих
    if (
      state === 'photo' &&
      photoView.phase === 'view' &&
      !busy &&
      held < 800 &&
      Math.abs(dx) > 44 &&
      Math.abs(dx) > Math.abs(dy) * 1.4
    ) {
      stepPhoto(dx < 0 ? 1 : -1);
      return;
    }
    if (moved > 8 || held > 700) return;
    // Гад талд дарахад хаагдана / буцаана
    if (state !== 'exploring') {
      if (busy) return;
      if (state === 'letter') closeLetterScene();
      else if (state === 'calendar') closeCalendarScene();
      else if (state === 'camera') closeCameraScene();
      else if (state === 'ball') exitBall();
      else if (state === 'photo') closeViewer();
      return;
    }
    if (busy) return;
    setPointer(e);
    const entry = pick();
    if (entry) onEntryClick(entry);
  });
  canvas.addEventListener('pointermove', (e) => {
    ptrX = e.clientX;
    ptrY = e.clientY;
    setPointer(e);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.set(-10, -10);
  });

  /* ---------- viewer / overlay buttons ---------- */
  $('viewer-prev').addEventListener('click', () => stepPhoto(-1));
  $('viewer-next').addEventListener('click', () => stepPhoto(1));
  $('viewer-close').addEventListener('click', () => closeViewer());
  letterSheet.addEventListener('click', () => finishTyping());

  /* ---------- modal events ---------- */
  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) {
      closeModal();
      return;
    }
    const mBtn = e.target.closest('[data-music]');
    if (mBtn) {
      const act = mBtn.dataset.music;
      if (act === 'play') music.play();
      else if (act === 'pause') music.pause();
      else if (act === 'stop') music.stop();
      else if (act === 'next') music.next();
      else if (act === 'prev') music.prev();
      else setMusic(!music.playing);
      syncMusicBtn();
      updateSongModal();
      return;
    }
    const sBtn = e.target.closest('[data-snap]');
    if (sBtn) {
      const act = sBtn.dataset.snap;
      if (act === 'shoot') {
        world.flashCamera();
        domFlash();
        camIdx = camShots % PHOTOS.length;
        camShots++;
        sBtn.disabled = true;
        setTimeout(() => {
          if (state === 'camera' && !modal.hidden) openModal(cameraHTML('result'));
        }, 950);
      } else if (act === 'save') {
        savePolaroid();
      } else if (act === 'again') {
        openModal(cameraHTML('view'));
      }
      return;
    }
    const aBtn = e.target.closest('[data-admin]');
    if (aBtn) {
      const act = aBtn.dataset.admin;
      const stEl = modalBody.querySelector('#adm-state');
      const say = (m) => {
        if (stEl) stEl.textContent = m;
      };
      if (act === 'save') {
        const map = collectAdmin(modalBody);
        saveAdmin(map);
        document.querySelector('.cover-title').textContent = SETTINGS.name;
        document.querySelector('.cover-sub').textContent = SETTINGS.coverSub;
        document.querySelector('.cover-eyebrow').textContent = SETTINGS.eyebrow;
        document.title = `Our Little World — ${SETTINGS.name}`;
        $('enter').textContent = SETTINGS.enterLabel;
        $('enter-silent').textContent = SETTINGS.silentLabel;
        $('finale-eyebrow').textContent = FINAL.eyebrow;
        $('finale-a').textContent = FINAL.names[0];
        $('finale-b').textContent = FINAL.names[1];
        $('finale-title').textContent = FINAL.title;
        $('finale-text').textContent = FINAL.text;
        $('finale-replay').textContent = FINAL.replay;
        $('finale-close').textContent = FINAL.close;
        say('Хадгаллаа ✓ Дуу болон 3D нэрийг шинэчлэхийн тулд «Дахин ачаалах» дар.');
      } else if (act === 'export') {
        const map = collectAdmin(modalBody);
        const blob = new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'hulan-content.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        say('JSON файл татагдлаа.');
      } else if (act === 'import') {
        const file = modalBody.querySelector('#adm-file');
        if (file) file.click();
      } else if (act === 'reset') {
        resetAdmin();
        say('Анхны төлөв рүү буцаалаа. «Дахин ачаалах» дар.');
      } else if (act === 'reload') {
        location.reload();
      }
      return;
    }
  });

  modal.addEventListener('change', (e) => {
    const file = e.target;
    if (file && file.id === 'adm-file' && file.files && file.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const map = JSON.parse(String(reader.result));
          saveAdmin(map);
          openModal(adminHTML());
          const st = modalBody.querySelector('#adm-state');
          if (st) st.textContent = 'JSON орууллаа ✓ «Дахин ачаалах» дар.';
        } catch (err) {
          toast('JSON уншигдсангүй');
        }
      };
      reader.readAsText(file.files[0]);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modal.hidden) closeModal();
      else if (state === 'photo') closeViewer();
      else if (state === 'letter') closeLetterScene();
      else if (state === 'calendar') closeCalendarScene();
      else if (state === 'camera') closeCameraScene();
      else if (state === 'ball') exitBall();
      else if (!finale.hidden) {
        hideFinale();
        state = 'exploring';
      }
      return;
    }
    if (state === 'photo') {
      if (e.key === 'ArrowRight') stepPhoto(1);
      if (e.key === 'ArrowLeft') stepPhoto(-1);
      return;
    }
    if (!modal.hidden || !entered || state !== 'exploring' || busy) return;
    if (e.key === 'ArrowRight') goStation(current + 1);
    if (e.key === 'ArrowLeft') goStation(current - 1);
  });

  /* ---------- resize ---------- */
  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.8 ? 52 : 44;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap()));
    renderer.setSize(w, h);
    resizeBlur();
    if (photoView.phase === 'view') placeViewerInFront();
    world.resizeSky();
  }
  window.addEventListener('resize', onResize);

  /* ---------- render loop ---------- */
  const clock = new THREE.Clock();
  let hoverAcc = 0;

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    updateTweens(dt);
    blurNow += (blurTarget - blurNow) * Math.min(1, dt * 6);
    if (blurNow < 0.002 && blurTarget === 0) blurNow = 0;
    if (controls.enabled && state === 'exploring') controls.update();
    world.setCassetteSpin(music.playing);
    world.update(dt, t);

    if (state === 'photo' && photoView.phase !== 'idle') {
      const dir = camera.getWorldDirection(new THREE.Vector3());
      const lp = camera.position.clone().addScaledVector(dir, 1.1);
      lp.y += 0.35;
      world.setViewerLight(lp, true);
      if (photoView.phase === 'view') placeViewerInFront();
    } else {
      world.setViewerLight(camera.position, false);
    }

    hoverAcc += dt;
    if (hoverAcc > 0.05) {
      hoverAcc = 0;
      const canHover = entered && state === 'exploring' && modal.hidden && controls.enabled && !busy;
      hovered = canHover ? pick() : null;
      canvas.classList.toggle('pointing', !!hovered);
      for (const e of world.interactives) e.hovering = e === hovered;
      if (hovered && hovered.label && canHover && ptrX > -100) {
        hoverTag.textContent = hovered.label;
        hoverTag.style.transform = `translate(${Math.min(ptrX, window.innerWidth - 190)}px, ${ptrY}px)`;
        hoverTag.classList.add('show');
      } else {
        hoverTag.classList.remove('show');
      }
    }

    renderToScreen();
  }

  /* ---------- go ---------- */
  renderer.render(scene, camera);
  loader.classList.add('done');

  function clickAt(sx, sy) {
    pointer.set(sx * 2 - 1, -(sy * 2 - 1));
    const e = pick();
    if (e) onEntryClick(e);
    return e ? e.kind : null;
  }
  function advance(sec) {
    let left = sec;
    while (left > 0) {
      const d = Math.min(left, 0.05);
      updateTweens(d);
      blurNow += (blurTarget - blurNow) * Math.min(1, d * 6);
      if (blurNow < 0.002 && blurTarget === 0) blurNow = 0;
      world.update(d, (clock.elapsedTime += d));
      left -= d;
    }
    if (photoView.phase === 'view') placeViewerInFront();
    renderToScreen();
  }

  {
    const qp = new URLSearchParams(location.search);
    if (qp.has('go') || qp.has('focus') || qp.has('final') || qp.has('instant')) {
      const instant = qp.has('instant');
      enter(false);
      if (qp.has('go')) goStation(parseInt(qp.get('go'), 10) || 0, instant ? 0.2 : 3.4);
      if (qp.has('focus') && FOCUS[qp.get('focus')]) {
        const f = FOCUS[qp.get('focus')];
        if (instant) flyTo(f.pos, f.target, 0.2);
        else setTimeout(() => flyTo(f.pos, f.target, 1.5), 2600);
      }
      if (qp.has('final')) goStation(FINAL_STATION, instant ? 0.2 : 2.8);
      if (instant) {
        advance(6);
        if (qp.has('final')) advance(2.4);
        document.getElementById('cover').style.display = 'none';
        document.getElementById('loader').style.display = 'none';
      }
    }
  }

  window.__world = {
    goStation,
    STATIONS,
    FOCUS,
    PHOTOS,
    openPhoto: openPhotoView,
    openLetter: openLetterScene,
    openCalendar: openCalendarScene,
    openAdmin,
    focus: flyTo,
    enterFinal,
    clickAt,
    advance,
    entries: world.interactives,
    world,
    camera,
    photoNext: () => stepPhoto(1),
    photoPrev: () => stepPhoto(-1),
    closeViewer,
    closeLetter: closeLetterScene,
    closeCalendar: closeCalendarScene,
    closeCamera: closeCameraScene,
    exitBall,
    showStarName: () => world.showStarName(),
    finishTyping,
    savePolaroid,
    get state() {
      return state;
    },
    get busy() {
      return busy;
    },
    get photo() {
      return { index: photoView.index, phase: photoView.phase, hidden: photoView.hidden.length };
    },
    get blur() {
      return blurNow;
    },
  };
  frame();
}

boot().catch((err) => {
  console.error(err);
  loader.textContent = 'Алдаа гарлаа. Хуудсыг дахин ачаална уу.';
});
