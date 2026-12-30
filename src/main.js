import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createMusic } from './music.js';
import { tween, updateTweens } from './tween.js';

/* ================= CONTENT ================= */
const PHOTOS = [
  {
    img: 'photos/p1.jpg',
    label: 'Толины өмнө',
    title: 'Толины өмнө',
    text: 'Толины өмнө хамтдаа. Чиний инээмсэглэл, миний аз жаргал — нэг кадрт багтсан.',
    zoom: false,
  },
  {
    img: 'photos/p3.jpg',
    label: 'Хамтдаа',
    title: 'Хамтдаа',
    text: 'Хоёр шил ундаа, нэг ширээ. Энгийн мөч байсан ч хамгийн дулаан дурсамж.',
    zoom: true,
  },
  {
    img: 'photos/p2.jpg',
    label: 'Инээмсэглэл',
    title: 'Чиний инээмсэглэл',
    text: 'Сүүтэй цай бариад инээмсэглэх чинийг харах бүрдээ өдөр сайхан болдог.',
    zoom: false,
  },
  {
    img: 'photos/p1c.jpg',
    label: 'Хоёулаа',
    title: 'Хоёулаа',
    text: 'Камер руу хамтдаа харсан тэр мөч. Хамт байх нь л хамгийн сайхан.',
    zoom: false,
  },
  {
    img: 'photos/p3c.jpg',
    label: 'Миний хүн',
    title: 'Миний хүн',
    text: 'Миний хамгийн дуртай хүн. Дараагийн олон дурсамжийг хамтдаа бүтээе.',
    zoom: true,
  },
];

const STATIONS = [
  { label: 'Ертөнц', pos: [0.8, 3.2, 10.5], target: [0, 2.8, -1.5] },
  { label: 'Бэлэг', pos: [-0.15, 2.1, 2.15], target: [-0.9, 1.3, 0.25] },
  { label: 'Дурсамжууд', pos: [-3.9, 2.5, 1.8], target: [-4.55, 2.8, -2.85] },
  { label: 'Ширээ', pos: [2.3, 2.7, 4.0], target: [-0.1, 1.25, -0.1] },
  { label: 'Тэнгэр', pos: [0, 2.0, 11.0], target: [0, 4.6, -2.5] },
];

const INTRO = { pos: [-0.1, 2.35, 3.35], target: [-0.9, 1.25, 0.25] };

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

/* ================= STATE ================= */
let entered = false;
let current = 0;
let aspect = window.innerWidth / window.innerHeight;
let camTween = null;
let hovered = null;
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

/* ================= MODALS ================= */
function openModal(html) {
  modalBody.innerHTML = html;
  modal.hidden = false;
}
function closeModal() {
  modal.hidden = true;
  modalBody.innerHTML = '';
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
    <h2>Бидний дурсамжууд</h2>
    <p class="gallery-sub">Зураг дээр дарж томоор хар.</p>
    ${thumbs}
  </div>`;
}

function letterHTML() {
  return `<div class="letter">
    <p class="letter-eyebrow">Чамд зориулсан захидал</p>
    <h2>Халуун</h2>
    <p class="letter-hello">Халуун,</p>
    <p>Өнөөдөр чиний төрсөн өдөр. Энэ жижиг ертөнцийг би чамд зориулав: одтой тэнгэр, асаалттай лаа, модон дээр өлгөсөн бидний зурагнууд.</p>
    <p>Чиний инээмсэглэл бол миний хамгийн дуртай гэрэл. Чамтай өнгөрүүлсэн энгийн өдөр бүр надад баяр баясгалан бэлэглэдэг.</p>
    <p>11-р сарын 20-нд мэндэлсэн өдрийн мэнд хүргэе. Хүсэл бүхэн чинь биелэх болтугай. Дараагийн жил ч хамтдаа олон сайхан дурсамж бүтээцгээе.</p>
    <p class="letter-sign">— Чиний хүн</p>
  </div>`;
}

/* ================= BOOT ================= */
async function boot() {
  // Зураг + фонт ачаалах
  const fontsPromise = Promise.all([
    document.fonts.load('600 58px Caveat'),
    document.fonts.load('700 205px Caveat'),
    document.fonts.load('800 38px Nunito'),
  ]).catch(() => {});
  const [images] = await Promise.all([
    Promise.all(PHOTOS.map((p) => loadImage(p.img))),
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
  controls.maxDistance = 30;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.rotateSpeed = 0.5;
  controls.zoomSpeed = 0.7;
  controls.target.set(...INTRO.target);
  controls.enabled = false;
  controls.update();

  /* ---------- world ---------- */
  const textures = createTextures();
  const world = createWorld(scene, textures, PHOTOS);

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

  let enteredOnce = false;
  function goStation(i, dur = 2.0) {
    i = ((i % STATIONS.length) + STATIONS.length) % STATIONS.length;
    current = i;
    updateNav();
    const st = STATIONS[i];
    const k = aspectK();
    const toT = new THREE.Vector3(...st.target);
    const toP = new THREE.Vector3(...st.pos).sub(toT).multiplyScalar(k).add(toT);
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

  $('prev').addEventListener('click', () => entered && goStation(current - 1));
  $('next').addEventListener('click', () => entered && goStation(current + 1));
  controls.addEventListener('start', hideHint);

  /* ---------- cover / enter ---------- */
  function enter(withMusic) {
    if (entered) return;
    entered = true;
    enteredOnce = true;
    cover.classList.add('hide');
    if (withMusic) {
      music.start();
      musicBtn.classList.remove('off');
      musicBtn.setAttribute('aria-pressed', 'true');
    }
    goStation(0, 3.8);
    setTimeout(showHint, 4000);
  }
  $('enter').addEventListener('click', () => enter(true));
  $('enter-silent').addEventListener('click', () => enter(false));

  musicBtn.addEventListener('click', () => {
    if (!entered) enteredOnce = true;
    const on = music.toggle();
    musicBtn.classList.toggle('off', !on);
    musicBtn.setAttribute('aria-pressed', String(on));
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
    if (entry.kind === 'photo') {
      openPhoto(entry.index);
    } else if (entry.kind === 'gift') {
      const first = world.openGift();
      if (first) setTimeout(openLetter, 1500);
      else openLetter();
    } else if (entry.kind === 'cake') {
      const first = world.blowCandles();
      toast(first ? 'Хүсэл чинь биелэх болтугай ✦' : 'Хүсэл аль хэдийн биелсэн ✦');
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
    if (entry) {
      hideHint();
      onEntryClick(entry);
    }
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
  window.__world = { goStation, STATIONS, openPhoto, openLetter };
  frame();
}

boot().catch((err) => {
  console.error(err);
  loader.textContent = 'Алдаа гарлаа. Хуудсыг дахин ачаална уу.';
});
