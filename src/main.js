import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createMusic } from './music.js';
import { loadModels } from './models.js';
import { tween, updateTweens } from './tween.js';
import { SETTINGS, PHOTOS, DATES, BOOK_PAGES, LETTER, SONG, FINAL } from './data.js';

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
let state = 'welcome'; // welcome | exploring | gift | memories | camera | calendar | book | cassette | final
let finaleTimer = 0;
let goStationRef = null; // boot дотор үүснэ; closeModal үүгээр камерыг буцаана
const music = createMusic();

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
  if (on) music.start();
  else music.stop();
  const playing = music.playing;
  musicBtn.classList.toggle('off', !playing);
  musicBtn.setAttribute('aria-pressed', String(playing));
}

/* ================= MODAL CONTENT ================= */
function openModal(html) {
  modalBody.innerHTML = html;
  modal.hidden = false;
}
function closeModal() {
  modal.hidden = true;
  modalBody.innerHTML = '';
  // Объектын цонхыг хаасны дараа камерыг үндсэн байрлал руу буцаана
  if (!goStationRef) return;
  if (state === 'gift') {
    state = 'exploring';
    goStationRef(0, 1.8);
  } else if (['memories', 'camera', 'calendar', 'book', 'cassette'].includes(state)) {
    state = 'exploring';
    goStationRef(current, 1.4);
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
    <p class="letter-eyebrow">${LETTER.eyebrow}</p>
    <h2>${LETTER.title}</h2>
    <p class="letter-hello">${LETTER.hello}</p>
    ${LETTER.paragraphs.map((p) => `<p>${p}</p>`).join('')}
    <p class="letter-sign">${LETTER.sign}</p>
  </div>`;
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

function songHTML() {
  return `<div class="song">
    <p class="photo-count">${SONG.subtitle}</p>
    <h2>${SONG.title}</h2>
    <p class="photo-desc">${SONG.text}</p>
    <div class="photo-actions">
      <button class="pill" data-music="toggle">${music.playing ? 'Таслах' : 'Тоглуулах'}</button>
      <button class="pill" data-photo="all">Зургийн сан</button>
    </div>
  </div>`;
}

/* ================= BOOT ================= */
async function boot() {
  // Зураг + фонт + 3D модель зэрэг ачаална
  const fontsPromise = Promise.all([
    document.fonts.load('600 58px Caveat'),
    document.fonts.load('700 205px Caveat'),
    document.fonts.load('800 38px Nunito'),
  ]).catch(() => {});
  // Төгсгөлийн overlay-ийн текст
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

  /* ---------- camera flight ---------- */
  function flyTo(pos, target, dur = 1.9) {
    const k = aspectK();
    const toT = new THREE.Vector3(...target);
    const toP = new THREE.Vector3(...pos).sub(toT).multiplyScalar(k).add(toT);
    const fromP = camera.position.clone();
    const fromT = controls.target.clone();
    if (camTween) camTween.kill();
    controls.enabled = false;
    camTween = tween({
      duration: dur,
      onUpdate: (v) => {
        camera.position.lerpVectors(fromP, toP, v);
        controls.target.lerpVectors(fromT, toT, v);
        camera.lookAt(controls.target);
      },
      onComplete: () => {
        camTween = null;
        controls.enabled = true;
        controls.update();
      },
    });
  }

  function enterFinal() {
    state = 'final';
    world.setFinal(true);
    clearTimeout(finaleTimer);
    finaleTimer = setTimeout(() => {
      finale.hidden = false;
      requestAnimationFrame(() => finale.classList.add('show'));
    }, 1100);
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
    }
    flyTo(st.pos, st.target, dur);
    if (st.final) enterFinal();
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
    } else if (entry.kind === 'cake') {
      const first = world.blowCandles();
      toast(first ? 'Хүсэл чинь биелэх болтугай ✦' : 'Хүсэл аль хэдийн биелсэн ✦');
    } else if (entry.kind === 'camera') {
      state = 'camera';
      flyTo(FOCUS.camera.pos, FOCUS.camera.target, 1.5);
      setTimeout(() => {
        if (state === 'camera') openModal(galleryHTML());
      }, 450);
    } else if (entry.kind === 'calendar') {
      state = 'calendar';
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
    const musicBtn2 = e.target.closest('[data-music]');
    if (musicBtn2) {
      setMusic(!music.playing);
      musicBtn2.textContent = music.playing ? 'Таслах' : 'Тоглуулах';
      return;
    }
    const btn = e.target.closest('[data-photo]');
    if (btn) {
      const v = btn.dataset.photo;
      if (v === 'all') openModal(galleryHTML());
      else openPhoto(parseInt(v, 10));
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
  window.__world = {
    goStation,
    STATIONS,
    openPhoto,
    openLetter,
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
