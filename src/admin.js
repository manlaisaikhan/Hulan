// Admin тохиргоо: контентыг код засахгүйгээр өөрчлөх жижиг самбар.
// Өөрчлөлтүүд localStorage-д хадгалагдана. Export/Import JSON-оор зөөж болно.
import { SETTINGS, PHOTOS, LETTER, FINAL, BALL, JAR, CAKE, CAMERA, SONG } from './data.js';

const KEY = 'hulan_admin_v1';

export const ROOT = { SETTINGS, PHOTOS, LETTER, FINAL, BALL, JAR, CAKE, CAMERA, SONG };

export const FIELDS = [
  { group: 'Ерөнхий', rows: [
    { path: 'SETTINGS.name', label: 'Хүний нэр', type: 'text' },
    { path: 'SETTINGS.from', label: 'Илгээгч', type: 'text' },
    { path: 'SETTINGS.dateShort', label: 'Огноо (богино)', type: 'text' },
    { path: 'SETTINGS.eyebrow', label: 'Дээд гарчиг', type: 'text' },
    { path: 'SETTINGS.coverSub', label: 'Нүүр дэлгэцийн мөр', type: 'text' },
    { path: 'SETTINGS.enterLabel', label: 'Орох товч', type: 'text' },
    { path: 'SETTINGS.silentLabel', label: 'Чимээгүй товч', type: 'text' },
  ] },
  { group: 'Хайрын захиа', rows: [
    { path: 'LETTER.eyebrow', label: 'Дээд гарчиг', type: 'text' },
    { path: 'LETTER.title', label: 'Гарчиг', type: 'text' },
    { path: 'LETTER.hello', label: 'Мэндчилгээ', type: 'text' },
    { path: 'LETTER.paragraphs', label: 'Захидлын догол мөр (мөр бүр нэг догол мөр)', type: 'lines' },
    { path: 'LETTER.sign', label: 'Гарын үсэг', type: 'text' },
  ] },
  { group: 'Төгсгөл', rows: [
    { path: 'FINAL.eyebrow', label: 'Дээд гарчиг', type: 'text' },
    { path: 'FINAL.names.0', label: 'Нэр 1', type: 'text' },
    { path: 'FINAL.names.1', label: 'Нэр 2', type: 'text' },
    { path: 'FINAL.title', label: 'Гарчиг', type: 'text' },
    { path: 'FINAL.text', label: 'Текст', type: 'area' },
    { path: 'FINAL.replay', label: 'Дахин үзэх товч', type: 'text' },
    { path: 'FINAL.close', label: 'Хаах товч', type: 'text' },
  ] },
  { group: 'Объектуудын мессеж', rows: [
    { path: 'BALL.title', label: 'Бөмбөлөг · гарчиг', type: 'text' },
    { path: 'BALL.text', label: 'Бөмбөлөг · мессеж', type: 'area' },
    { path: 'JAR.title', label: 'Сав · гарчиг', type: 'text' },
    { path: 'JAR.text', label: 'Сав · мессеж', type: 'area' },
    { path: 'CAKE.title', label: 'Бялуу · гарчиг', type: 'text' },
    { path: 'CAKE.wish', label: 'Бялуу · хүсэл', type: 'area' },
    { path: 'CAKE.blow', label: 'Бялуу · товч', type: 'text' },
    { path: 'CAKE.blown', label: 'Бялуу · хүсэл биелсэн текст', type: 'text' },
    { path: 'CAKE.fireworks', label: 'Бялуу · салют товч', type: 'text' },
    { path: 'CAMERA.title', label: 'Камер · гарчиг', type: 'text' },
    { path: 'CAMERA.hint', label: 'Камер · заавар', type: 'text' },
    { path: 'CAMERA.caption', label: 'Камер · зураг дээрх бичиг', type: 'text' },
  ] },
  { group: 'Дуу', rows: [
    { path: 'SONG.subtitle', label: 'Дээд гарчиг', type: 'text' },
    { path: 'SONG.text', label: 'Тайлбар', type: 'area' },
    { path: 'SONG.tracks.0.title', label: 'Дуу 1 нэр', type: 'text' },
    { path: 'SONG.tracks.1.title', label: 'Дуу 2 нэр', type: 'text' },
  ] },
  { group: 'Зургуудын тайлбар', rows: PHOTOS.flatMap((_, i) => [
    { path: `PHOTOS.${i}.label`, label: `Зураг ${i + 1} · шошго`, type: 'text' },
    { path: `PHOTOS.${i}.title`, label: `Зураг ${i + 1} · гарчиг`, type: 'text' },
    { path: `PHOTOS.${i}.text`, label: `Зураг ${i + 1} · тайлбар`, type: 'area' },
  ]) },
];

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, path, val) {
  const ks = path.split('.');
  const last = ks.pop();
  let o = obj;
  for (const k of ks) o = o[k];
  if (o) o[last] = val;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function readSaved() {
  try {
    const raw = localStorage.getItem(KEY);
    const obj = raw ? JSON.parse(raw) : null;
    return obj && typeof obj === 'object' ? obj : {};
  } catch (err) {
    return {};
  }
}

export function applyOverrides(map) {
  for (const [path, val] of Object.entries(map || {})) {
    const f = FIELDS.find((x) => x.path === path);
    if (!f) continue;
    if (f.type === 'lines' && Array.isArray(val)) setPath(ROOT, path, val.map(String));
    else if (typeof val === 'string') setPath(ROOT, path, val);
  }
}

// Хуудас ачаалахад хадгалсан өөрчлөлтийг контентод буулгана
applyOverrides(readSaved());

export function adminHTML() {
  const groups = FIELDS.map((g) => {
    const rows = g.rows
      .map((f) => {
        const v = getPath(ROOT, f.path);
        const val = f.type === 'lines' ? (Array.isArray(v) ? v.join('\n') : '') : v == null ? '' : String(v);
        const input =
          f.type === 'text'
            ? `<input class="adm-in" type="text" data-adm="${f.path}" value="${esc(val)}" />`
            : `<textarea class="adm-in" rows="${f.type === 'lines' ? 5 : 2}" data-adm="${f.path}">${esc(val)}</textarea>`;
        return `<label class="adm-row"><span>${esc(f.label)}</span>${input}</label>`;
      })
      .join('');
    return `<fieldset class="adm-group"><legend>${esc(g.group)}</legend>${rows}</fieldset>`;
  }).join('');
  return `<div class="admin">
    <p class="photo-count">Admin тохиргоо</p>
    <h2>Контент засах</h2>
    <p class="photo-desc">Өөрчлөлт нь энэ төхөөрөмж дээр хадгалагдана. JSON файлаар зөөж, нөөцөлж болно.</p>
    <div class="adm-list">${groups}</div>
    <div class="photo-actions adm-actions">
      <button class="pill on" data-admin="save">Хадгалах</button>
      <button class="pill" data-admin="export">JSON татах</button>
      <button class="pill" data-admin="import">JSON оруулах</button>
      <button class="pill" data-admin="reset">Анхны төлөв</button>
      <button class="pill" data-admin="reload">Дахин ачаалах</button>
    </div>
    <p class="song-state" id="adm-state"></p>
    <input type="file" id="adm-file" accept="application/json" hidden />
  </div>`;
}

export function collectAdmin(root) {
  const map = {};
  root.querySelectorAll('[data-adm]').forEach((el) => {
    const path = el.dataset.adm;
    const f = FIELDS.find((x) => x.path === path);
    if (!f) return;
    if (f.type === 'lines') map[path] = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
    else map[path] = el.value.trim();
  });
  return map;
}

export function saveAdmin(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch (err) {
    // localStorage дүүрсэн бол чимээгүй өнгөрнө
  }
  applyOverrides(map);
  return true;
}

export function resetAdmin() {
  try {
    localStorage.removeItem(KEY);
  } catch (err) {
    // ignore
  }
}
