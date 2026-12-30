import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createMusic } from './music.js';
import { loadModels } from './models.js';
import { tween, updateTweens } from './tween.js';
import { SETTINGS, PHOTOS, DATES, BOOK_PAGES, LETTER, SONG, FINAL, BALL, JAR, CAKE, CAMERA } from './data.js';
import { adminHTML, collectAdmin, saveAdmin, resetAdmin } from './admin.js';

/* ================= CAMERA ================= */
const STATIONS = [
  { label: 'Ертөнц', pos: [0.8, 3.2, 10.5], target: [0, 2.8, -1.5] },
  { label: 'Бэлэг', pos: [-0.15, 2.1, 2.15], target: [-0.9, 1.3, 0.25] },
  { label: 'Дурсамжууд', pos: [-3.9, 2.5, 1.8], target: [-4.55, 2.8, -2.85] },
  { label: 'Ширээ', pos: [2.3, 2.7, 4.0], target: [-0.1, 1.25, -0.1] },
  { label: 'Тэнгэр', pos: [0, 2.0, 11.0], target: [0, 4.6, -2.5] },
  { label: 'Төгсгөл', pos: [0, 4.4, 17.5], target: [0, 4.4, -3.0], final: true },
];

const INTRO = { pos: [-0.1, 2.35, 3.35], target: [-0.9, 1.25, 0.25] };

// Объект дээр дархад камер очих байрлал
const FOCUS = {
  gift: { pos: [-0.35, 1.95, 1.85], target: [-0.9, 1.25, 0.25] },
  camera: { pos: [1.55, 1.75, 2.25], target: [0.62, 1.16, 0.5] },
  cassette: { pos: [0.3, 2.3, 1.5], target: [0.38, 1.16, -0.5] },
  calendar: { pos: [1.65, 1.85, 2.05], target: [0.95, 1.36, 0.16] },
  book: { pos: [0.05, 2.0, 2.2], target: [-0.42, 1.14, 0.55] },
  ball: { pos: [1.9, 1.9, 2.15], target: [1.36, 1.2, 0.42] },
  jar: { pos: [-1.0, 2.05, 2.05], target: [-1.38, 1.2, 0.44] },
  cake: { pos: [0.2, 2.3, 2.2], target: [0.1, 1.22, 0.03] },
};

/* ================= DOM ================= */
const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const cover = $('cover');
const loader = $('loader');
const modal = $('modal');
const modalBody = $('modal-body');
const dotsEl = $('dots');
const hintEl = $('hint');
const toastEl = $('toast');
const musicBtn = $('music-btn');
const finale = $('finale');

/* ================= STATE ================= */
let entered = false;
let current = 0;
let aspect = window.innerWidth / window.innerHeight;
let camTween = null;
let hovered = null;
let state = 'welcome'; // welcome | exploring | gift | memories | camera | calendar | book | cassette | ball | jar | cake | admin | final
let finaleTimer = 0;
let goStationRef = null; // boot дотор үүснэ; closeModal үүгээр камерыг буцаана
const music = createMusic(SONG.tracks);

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

let hintTimer = 0;
function showHint() {
  hintEl.classList.remove('hide');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, 9000);
}
function hideHint() {
  hintEl.classList.add('hide');
  clearTimeout(hintTimer);
}

const aspectK = () => THREE.MathUtils.clamp(0.95 / aspect, 1, 1.9);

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

/* ================= MODAL CONTENT ================= */
function openModal(html) {
  stopFx();
  modalBody.innerHTML = html;
  modal.hidden = false;
}
function closeModal() {
  stopFx();
  modal.hidden = true;
  modalBody.innerHTML = '';
  // Объектын цонхыг хаасны дараа камерыг үндсэн байрлал руу буцаана
  if (!goStationRef) return;
  if (state === 'gift') {
    state = 'exploring';
    goStationRef(0, 1.8);
  } else if (['memories', 'camera', 'calendar', 'book', 'cassette', 'ball', 'jar', 'cake', 'admin'].includes(state)) {
    const wasAdmin = state === 'admin';
    state = 'exploring';
    if (!wasAdmin) goStationRef(current, 1.4);
    else if (finale.classList.contains('show')) state = 'final';
  }
}

/* ---------- letter typewriter + heeding hearts ---------- */
let typeTimer = null;
let heartTimer = null;
let typeState = null;
function stopFx() {
  clearTimeout(typeTimer);
  clearInterval(heartTimer);
  typeTimer = null;
  heartTimer = null;
  typeState = null;
}
function startTypewriter() {
  const nodes = [...modalBody.querySelectorAll('[data-type]')];
  if (!nodes.length) return;
  const texts = nodes.map((n) => n.textContent);
  nodes.forEach((n) => (n.textContent = ''));
  typeState = { done: false, texts };
  let ni = 0;
  let ci = 0;
  const step = () => {
    if (!typeState || ni >= nodes.length) {
      if (typeState) typeState.done = true;
      nodes.forEach((n) => n.classList.remove('typing'));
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
      typeTimer = setTimeout(step, 200);
    } else {
      typeTimer = setTimeout(step, 17);
    }
  };
  typeTimer = setTimeout(step, 320);
}
function finishTypewriter() {
  if (!typeState || typeState.done) return;
  clearTimeout(typeTimer);
  const { texts } = typeState;
  typeState.done = true;
  [...modalBody.querySelectorAll('[data-type]')].forEach((n, i) => {
    n.classList.remove('typing');
    n.textContent = texts[i] || '';
  });
}
function startHearts() {
  const box = modalBody.querySelector('.letter-hearts');
  if (!box) return;
  const spawn = () => {
    if (modal.hidden || !box.isConnected) return;
    const s = document.createElement('span');
    s.className = 'fheart';
    s.textContent = Math.random() < 0.5 ? '♥' : '♡';
    s.style.left = 6 + Math.random() * 88 + '%';
    s.style.fontSize = 13 + Math.random() * 19 + 'px';
    s.style.animationDuration = 3 + Math.random() * 2 + 's';
    box.appendChild(s);
    setTimeout(() => s.remove(), 5400);
  };
  spawn();
  heartTimer = setInterval(spawn, 460);
}

/* ---------- camera flash + confetti (DOM) ---------- */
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
function burstConfetti(n = 90) {
  let box = document.getElementById('confetti');
  if (!box) {
    box = document.createElement('div');
    box.id = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box);
  }
  const colors = ['#ff8fb0', '#ffd98c', '#c79cff', '#fff0df', '#ff6b8a', '#9ed8ff', '#ffb3c8'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[(Math.random() * colors.length) | 0];
    p.style.animationDelay = Math.random() * 0.45 + 's';
    p.style.animationDuration = 2.3 + Math.random() * 1.8 + 's';
    p.style.setProperty('--dx', (Math.random() * 2 - 1) * 170 + 'px');
    p.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
    p.style.width = 6 + Math.random() * 6 + 'px';
    p.style.height = 10 + Math.random() * 10 + 'px';
    p.style.borderRadius = Math.random() < 0.4 ? '50%' : '2px';
    p.style.opacity = 0.7 + Math.random() * 0.3;
    box.appendChild(p);
    setTimeout(() => p.remove(), 4800);
  }
}

function photoHTML(i) {
  const p = PHOTOS[i];
  const n = PHOTOS.length;
  return `<div class="photo-view">
    <div class="photo-frame${p.zoom ? ' zoom' : ''}"><img src="${p.img}" alt="${p.title}" /></div>
    <div class="photo-info">
      <p class="photo-count">Дурсамж · ${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}</p>
      <h2>${p.title}</h2>
      <p class="photo-desc">${p.text}</p>
      <div class="photo-actions">
        <button class="pill" data-photo="${(i - 1 + n) % n}">‹ Өмнөх</button>
        <button class="pill" data-photo="all">Бүх зураг</button>
        <button class="pill" data-photo="${(i + 1) % n}">Дараах ›</button>
      </div>
    </div>
  </div>`;
}

function galleryHTML() {
  const thumbs = PHOTOS.map(
    (p, i) =>
      `<button class="thumb" data-photo="${i}" style="--r:${i % 2 ? 1.6 : -1.8}deg"><img src="${p.img}" alt="${p.title}" /><span>${p.label}</span></button>`
  ).join('');
  return `<div class="gallery">
    <p class="photo-count">Камер · Зургийн сан</p>
    <h2>Бидний дурсамжууд</h2>
    <p class="gallery-sub">Зураг дээр дарж томоор хар.</p>
    ${thumbs}
  </div>`;
}

function letterHTML() {
  return `<div class="letter">
    <div class="letter-hearts" aria-hidden="true"></div>
    <div class="letter-head">
      <span class="wax" aria-hidden="true">♥</span>
      <p class="letter-eyebrow">${LETTER.eyebrow}</p>
      <h2>${LETTER.title}</h2>
    </div>
    <div class="letter-paper">
      <p class="letter-hello" data-type>${LETTER.hello}</p>
      ${LETTER.paragraphs.map((p) => `<p data-type>${p}</p>`).join('')}
      <p class="letter-sign" data-type>${LETTER.sign}</p>
    </div>
    <div class="photo-actions">
      <button class="pill" data-letter="skip">Бүтнээр харуулах</button>
    </div>
  </div>`;
}

function ballHTML() {
  return `<div class="magic">
    <div class="magic-orb" aria-hidden="true"><i></i><b>♥</b></div>
    <p class="photo-count">Crystal ball · Шидэт бөмбөлөг</p>
    <h2>${BALL.title}</h2>
    <p class="photo-desc">${BALL.text}</p>
  </div>`;
}

function jarHTML() {
  return `<div class="magic jar-magic">
    <div class="magic-orb" aria-hidden="true"><i></i><b>✦</b></div>
    <p class="photo-count">Memory jar · Дурсамжийн сав</p>
    <h2>${JAR.title}</h2>
    <p class="photo-desc">${JAR.text}</p>
  </div>`;
}

function cakeHTML(blown) {
  if (blown) {
    return `<div class="cake-modal">
      <p class="photo-count">${CAKE.title}</p>
      <h2>${CAKE.blown}</h2>
      <p class="photo-desc">${SETTINGS.name}-ын төрсөн өдрийн мэнд! Одоо тэнгэрийг харъя.</p>
      <div class="photo-actions"><button class="pill on" data-cake="fireworks">${CAKE.fireworks}</button></div>
    </div>`;
  }
  return `<div class="cake-modal">
    <p class="photo-count">${CAKE.title}</p>
    <h2>Хүслээ шивнэ</h2>
    <p class="photo-desc">${CAKE.wish}</p>
    <div class="candle-row" aria-hidden="true">${'<i class="cflame"></i>'.repeat(5)}</div>
    <div class="photo-actions"><button class="pill on" data-cake="blow">${CAKE.blow}</button></div>
    <p class="song-state" id="cake-state">Лаанууд асаалттай байна</p>
  </div>`;
}

function polaroidHTML(i) {
  const p = PHOTOS[i];
  return `<div class="snap">
    <p class="photo-count">Polaroid · Зураг бэлэн</p>
    <div class="polaroid"><img src="${p.img}" alt="${p.title}" /><p>${CAMERA.caption}</p><p class="polaroid-date">${SETTINGS.dateShort}</p></div>
    <div class="photo-actions">
      <button class="pill on" data-snap="save">${CAMERA.save}</button>
      <button class="pill" data-snap="again">${CAMERA.again}</button>
      <button class="pill" data-photo="all">Зургийн сан</button>
    </div>
  </div>`;
}

function cameraHTML(mode = 'view') {
  if (mode === 'result') return polaroidHTML(camIdx);
  return `<div class="snap">
    <p class="photo-count">${CAMERA.title}</p>
    <h2>Бэлэн үү?</h2>
    <p class="photo-desc">${CAMERA.hint}</p>
    <div class="viewfinder"><img src="${PHOTOS[camIdx].img}" alt="" /><i class="vf-corner tl"></i><i class="vf-corner tr"></i><i class="vf-corner bl"></i><i class="vf-corner br"></i><span class="vf-rec">● REC</span></div>
    <div class="photo-actions">
      <button class="pill on" data-snap="shoot">${CAMERA.shoot}</button>
      <button class="pill" data-photo="all">Зургийн сан</button>
    </div>
  </div>`;
}

let camIdx = 0;
let camShots = 0;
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
  const sc = Math.max(624 / iw, 624 / ih);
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

function calendarHTML() {
  const rows = DATES.map(
    (d) => `<div class="date-row${d.highlight ? ' hi' : ''}">
      <div class="date-mark"><b>${d.mark}</b><span>${d.month}</span></div>
      <div class="date-body"><h3>${d.title}</h3><p>${d.text}</p></div>
    </div>`
  ).join('');
  return `<div class="dates">
    <p class="photo-count">Хуанли · Онцгой өдрүүд</p>
    <h2>${SETTINGS.dateShort}</h2>
    <div class="date-list">${rows}</div>
  </div>`;
}

function bookHTML() {
  const pages = BOOK_PAGES.map(
    (pg, i) => `<div class="book-page">
      <span class="page-num">${String(i + 1).padStart(2, '0')}</span>
      <h3>${pg.title}</h3>
      <p>${pg.text}</p>
    </div>`
  ).join('');
  return `<div class="book-modal">
    <p class="photo-count">Дурсамжийн ном</p>
    <h2>Бидний дурсамж</h2>
    ${pages}
    <div class="photo-actions">
      <button class="pill" data-photo="all">Зургийн сан</button>
      <button class="pill" data-photo="0">Эхний зураг</button>
    </div>
  </div>`;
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
    <div class="photo-actions"><button class="pill" data-photo="all">Зургийн сан</button></div>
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
  // Зураг + фонт + 3D модель зэрэг ачаална
  const fontsPromise = Promise.all([
    document.fonts.load('600 58px Caveat'),
    document.fonts.load('700 205px Caveat'),
    document.fonts.load('800 38px Nunito'),
  ]).catch(() => {});
  // Нүүр + төгсгөлийн overlay-ийн текст (admin өөрчлөлтийг хүндэтгэнэ)
  document.title = `Our Little World — ${SETTINGS.name}`;
  document.querySelector('.cover-title').textContent = SETTINGS.name;
  document.querySelector('.cover-eyebrow').textContent = SETTINGS.eyebrow;
  document.querySelector('.cover-sub').textContent = SETTINGS.coverSub;
  document.querySelector('.brand-sub').textContent = SETTINGS.name;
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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

  /* ---------- world ---------- */
  const textures = createTextures();
  const world = createWorld(scene, textures, PHOTOS, models);

  /* ---------- nav ---------- */
  STATIONS.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'dot';
    b.title = s.label;
    b.setAttribute('aria-label', s.label);
    b.addEventListener('click', () => entered && goStation(i));
    dotsEl.appendChild(b);
  });
  function updateNav() {
    [...dotsEl.children].forEach((d, i) => d.classList.toggle('active', i === current));
    $('station-num').textContent = String(current + 1).padStart(2, '0');
    $('station-name').textContent = STATIONS[current].label;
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

    // Шулуун биш: хажуу тийш ба дээш нуман муруй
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

    // Close-up үед бага зэрэг zoom (fov буурна)
    const baseFov = aspect < 0.8 ? 52 : 44;
    const closeup = toP.distanceTo(toT) < 3.4;
    const fov0 = camera.fov;
    const fov1 = baseFov - (closeup ? 3 : 0);

    camTween = tween({
      duration: dur,
      onUpdate: (v) => {
        curve.getPoint(v, camera.position);
        tCurve.getPoint(v, controls.target);
        camera.fov = fov0 + (fov1 - fov0) * v;
        camera.updateProjectionMatrix();
        camera.lookAt(controls.target);
      },
      onComplete: () => {
        camTween = null;
        camera.updateProjectionMatrix();
        controls.enabled = true;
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
    hideHint();
    const st = STATIONS[i];
    if (!st.final) {
      world.setFinal(false);
      hideFinale();
      if (state === 'final') state = 'exploring';
      flyTo(st.pos, st.target, dur);
    } else {
      // Галт уул эхэлж, камер холдож дуусмагц төгсгөлийн мессеж гарна
      enterFinal();
      flyTo(st.pos, st.target, Math.max(dur, 2.8), showFinale);
    }
  }

  goStationRef = goStation;
  $('prev').addEventListener('click', () => entered && goStation(current - 1));
  $('next').addEventListener('click', () => entered && goStation(current + 1));
  controls.addEventListener('start', hideHint);

  /* ---------- cover / enter ---------- */
  function enter(withMusic) {
    if (entered) return;
    entered = true;
    state = 'exploring';
    cover.classList.add('hide');
    if (withMusic) setMusic(true);
    goStation(0, 3.8);
    setTimeout(showHint, 4000);
  }
  $('enter').addEventListener('click', () => enter(true));
  $('enter-silent').addEventListener('click', () => enter(false));

  musicBtn.addEventListener('click', () => {
    setMusic(!music.playing);
  });
  // Товчны төлөв + progress bar дуутай синхрон (дуу тасрах, эхлэх үед)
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

  function openPhoto(i) {
    openModal(photoHTML(i));
  }
  function openLetter() {
    openModal(letterHTML());
    startTypewriter();
    startHearts();
  }
  function openAdmin() {
    if (state !== 'admin' && !finale.hidden) {
      hideFinale();
      world.setFinal(false);
    }
    state = 'admin';
    openModal(adminHTML());
  }

  // Admin товч (topbar) + ?admin=1
  $('admin-btn').addEventListener('click', () => {
    if (!entered) return;
    if (state === 'admin') closeModal();
    else openAdmin();
  });
  if (new URLSearchParams(location.search).has('admin')) {
    setTimeout(() => {
      if (entered) openAdmin();
    }, 400);
  }

  function onEntryClick(entry) {
    hideHint();
    if (entry.kind === 'photo') {
      state = 'memories';
      flyTo(STATIONS[2].pos, STATIONS[2].target, 1.5);
      openPhoto(entry.index);
    } else if (entry.kind === 'gift') {
      state = 'gift';
      flyTo(FOCUS.gift.pos, FOCUS.gift.target, 1.6);
      const first = world.openGift();
      if (first) {
        setTimeout(() => {
          if (state === 'gift' && modal.hidden) openLetter();
        }, 1500);
      } else {
        openLetter();
      }
    } else if (entry.kind === 'ball') {
      state = 'ball';
      world.glowBall();
      flyTo(FOCUS.ball.pos, FOCUS.ball.target, 1.6);
      setTimeout(() => {
        if (state === 'ball') openModal(ballHTML());
      }, 750);
    } else if (entry.kind === 'jar') {
      state = 'jar';
      flyTo(FOCUS.jar.pos, FOCUS.jar.target, 1.6);
      world.openJar();
      setTimeout(() => {
        if (state === 'jar') openModal(jarHTML());
      }, 1050);
    } else if (entry.kind === 'cake') {
      state = 'cake';
      flyTo(FOCUS.cake.pos, FOCUS.cake.target, 1.6);
      setTimeout(() => {
        if (state === 'cake') openModal(cakeHTML(world.cakeBlown ? world.cakeBlown() : false));
      }, 500);
    } else if (entry.kind === 'camera') {
      state = 'camera';
      flyTo(FOCUS.camera.pos, FOCUS.camera.target, 1.5);
      setTimeout(() => {
        if (state === 'camera') openModal(cameraHTML('view'));
      }, 450);
    } else if (entry.kind === 'calendar') {
      state = 'calendar';
      world.pulseCalendar();
      flyTo(FOCUS.calendar.pos, FOCUS.calendar.target, 1.5);
      setTimeout(() => {
        if (state === 'calendar') openModal(calendarHTML());
      }, 450);
    } else if (entry.kind === 'book') {
      state = 'book';
      flyTo(FOCUS.book.pos, FOCUS.book.target, 1.5);
      world.openBook();
      setTimeout(() => {
        if (state === 'book') openModal(bookHTML());
      }, 850);
    } else if (entry.kind === 'cassette') {
      state = 'cassette';
      flyTo(FOCUS.cassette.pos, FOCUS.cassette.target, 1.5);
      setMusic(true);
      setTimeout(() => {
        if (state === 'cassette') openModal(songHTML());
      }, 450);
    }
  }

  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const held = performance.now() - down.t;
    down = null;
    if (moved > 8 || held > 700 || !entered || !modal.hidden) return;
    setPointer(e);
    const entry = pick();
    if (entry) onEntryClick(entry);
  });
  canvas.addEventListener('pointermove', (e) => {
    setPointer(e);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.set(-10, -10);
  });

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
    if (e.target.closest('[data-letter="skip"]')) {
      finishTypewriter();
      return;
    }
    const cBtn = e.target.closest('[data-cake]');
    if (cBtn) {
      const act = cBtn.dataset.cake;
      if (act === 'blow') {
        const first = world.blowCandles();
        modalBody.querySelectorAll('.cflame').forEach((f, i) => setTimeout(() => f.classList.add('out'), 100 + i * 160));
        const st = modalBody.querySelector('#cake-state');
        if (st) st.textContent = first ? 'Фүүү… ✦' : 'Хүсэл аль хэдийн биелсэн ✦';
        cBtn.disabled = true;
        cBtn.classList.remove('on');
        burstConfetti();
        setTimeout(() => {
          if (state === 'cake' && !modal.hidden) openModal(cakeHTML(true));
        }, first ? 2000 : 500);
      } else if (act === 'fireworks') {
        closeModal();
        goStation(5);
      }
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
        document.querySelector('.brand-sub').textContent = SETTINGS.name;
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
    const btn = e.target.closest('[data-photo]');
    if (btn) {
      const v = btn.dataset.photo;
      if (v === 'all') openModal(galleryHTML());
      else openPhoto(parseInt(v, 10));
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
      else if (!finale.hidden) {
        hideFinale();
        state = 'exploring';
      }
      return;
    }
    if (!modal.hidden || !entered) return;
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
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
    if (controls.enabled) controls.update();
    world.setCassetteSpin(music.playing);
    world.update(dt, t);

    hoverAcc += dt;
    if (hoverAcc > 0.05) {
      hoverAcc = 0;
      const canHover = entered && modal.hidden && controls.enabled;
      hovered = canHover ? pick() : null;
      canvas.classList.toggle('pointing', !!hovered);
      for (const e of world.interactives) e.hovering = e === hovered;
    }

    renderer.render(scene, camera);
  }

  /* ---------- go ---------- */
  renderer.render(scene, camera); // эхний кадр (cover ард)
  loader.classList.add('done');
  // Тест хийхэд хялбар байлгах: (sx, sy) нь 0..1 дэлгэцийн координат
  function clickAt(sx, sy) {
    pointer.set(sx * 2 - 1, -(sy * 2 - 1));
    const e = pick();
    if (e) onEntryClick(e);
    return e ? e.kind : null;
  }
  // Тестэд зориулж tween-үүдийг гараар урагшлуулах (rAF удаан үед)
  function advance(sec) {
    let left = sec;
    while (left > 0) {
      const d = Math.min(left, 0.05);
      updateTweens(d);
      world.update(d, (clock.elapsedTime += d));
      left -= d;
    }
    renderer.render(scene, camera);
  }
  // Auto-start (screenshot/QA): ?go=0..5, ?focus=cassette, ?final=1, ?instant=1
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
      if (qp.has('final')) goStation(5, instant ? 0.2 : 2.8);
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
    openPhoto,
    openLetter,
    openAdmin,
    focus: flyTo,
    enterFinal,
    clickAt,
    advance,
    entries: world.interactives,
    world,
    camera,
    get state() {
      return state;
    },
  };
  frame();
}

boot().catch((err) => {
  console.error(err);
  loader.textContent = 'Алдаа гарлаа. Хуудсыг дахин ачаална уу.';
});
