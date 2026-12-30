import * as THREE from 'three';

const cvs = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};

const tex = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const rand = (a, b) => a + Math.random() * (b - a);

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Зургийг хүрээнд дүүргэж (cover) тавина. zoom > 1 бол гол хэсгийг томруулна.
function drawCover(ctx, img, x, y, w, h, zoom = 1) {
  const ir = img.width / img.height;
  const r = w / h;
  let sw, sh;
  if (ir > r) {
    sh = img.height / zoom;
    sw = sh * r;
  } else {
    sw = img.width / zoom;
    sh = sw / r;
  }
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

export function glowTexture() {
  const [c, ctx] = cvs(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return tex(c);
}

export function ginghamTextures() {
  const S = 512;
  const [c, ctx] = cvs(S, S);
  // Бараан цагаан даавуун суурь
  const base = ctx.createLinearGradient(0, 0, S, S);
  base.addColorStop(0, '#fdf4e6');
  base.addColorStop(0.5, '#f8ead6');
  base.addColorStop(1, '#fdf2e2');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  const n = 8;
  const s = S / n;
  // Улаан судал (нэхмэл мэт бага зэрэг тунгалаг)
  for (let i = 0; i < n; i += 2) {
    const gx = ctx.createLinearGradient(i * s, 0, i * s + s, 0);
    gx.addColorStop(0, 'rgba(214, 62, 96, 0.5)');
    gx.addColorStop(0.5, 'rgba(226, 80, 112, 0.62)');
    gx.addColorStop(1, 'rgba(200, 50, 84, 0.5)');
    ctx.fillStyle = gx;
    ctx.fillRect(i * s, 0, s, S);
    const gy = ctx.createLinearGradient(0, i * s, 0, i * s + s);
    gy.addColorStop(0, 'rgba(214, 62, 96, 0.5)');
    gy.addColorStop(0.5, 'rgba(226, 80, 112, 0.62)');
    gy.addColorStop(1, 'rgba(200, 50, 84, 0.5)');
    ctx.fillStyle = gy;
    ctx.fillRect(0, i * s, S, s);
  }
  // Уулзварын бараан хэсэг
  ctx.fillStyle = 'rgba(150, 26, 54, 0.16)';
  for (let i = 0; i < n; i += 2) {
    for (let j = 0; j < n; j += 2) ctx.fillRect(i * s, j * s, s, s);
  }
  // Нэхмэлийн утас (нарийн шугам)
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 4) {
    ctx.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(90,30,40,0.05)';
    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(S, i + 0.5);
    ctx.stroke();
  }
  for (let i = 0; i < S; i += 4) {
    ctx.strokeStyle = i % 8 === 1 ? 'rgba(255,255,255,0.07)' : 'rgba(90,30,40,0.04)';
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, S);
    ctx.stroke();
  }
  const mk = (rx, ry) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    return t;
  };
  return { draped: mk(3.2, 1.8), top: mk(2, 1), sideZ: mk(2, 0.25), sideX: mk(1, 0.25) };
}

export function cloudTexture() {
  const [c, ctx] = cvs(512, 256);
  for (let i = 0; i < 16; i++) {
    const x = rand(70, 442);
    const y = rand(105, 160);
    const r = rand(45, 100);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return tex(c);
}

export function polaroidTexture(img, label, zoom = 1.05) {
  const W = 512;
  const H = 612;
  const [c, ctx] = cvs(W, H);
  ctx.fillStyle = '#fdf6e8';
  rr(ctx, 0, 0, W, H, 14);
  ctx.fill();
  // маш хөнгөн сүүдэр
  ctx.fillStyle = 'rgba(60, 30, 40, 0.10)';
  ctx.fillRect(30, 28, W - 60, 452);
  drawCover(ctx, img, 30, 28, W - 60, 452, zoom);
  ctx.fillStyle = '#3b2433';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 58px Caveat, cursive';
  ctx.fillText(label, W / 2, H - 36);
  return tex(c);
}

export function calendarTexture() {
  const W = 512;
  const H = 690;
  const [c, ctx] = cvs(W, H);
  ctx.fillStyle = '#fff8ec';
  rr(ctx, 0, 0, W, H, 22);
  ctx.fill();

  ctx.save();
  rr(ctx, 0, 0, W, H, 22);
  ctx.clip();
  ctx.fillStyle = '#d8345a';
  ctx.fillRect(0, 0, W, 104);
  ctx.fillStyle = '#f6c9a8';
  for (const x of [150, 362]) ctx.fillRect(x - 9, -4, 18, 30);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff1e2';
  ctx.font = '800 38px Nunito, sans-serif';
  ctx.fillText('NOVEMBER 2026', W / 2, 64);

  ctx.fillStyle = '#d8345a';
  ctx.font = '800 330px Nunito, sans-serif';
  ctx.fillText('20', W / 2, 352);

  ctx.fillStyle = 'rgba(216,52,90,0.25)';
  ctx.fillRect(70, 512, W - 140, 2);

  ctx.fillStyle = '#b03055';
  ctx.font = '600 64px Caveat, cursive';
  ctx.fillText('11-р сарын 20', W / 2, 566);

  ctx.fillStyle = '#9a7785';
  ctx.font = '700 21px Nunito, sans-serif';
  ctx.fillText('ХАЛУУНЫ ӨДӨР', W / 2, 624);
  return tex(c);
}

export function letterTexture() {
  const W = 512;
  const H = 640;
  const [c, ctx] = cvs(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fff8ea');
  g.addColorStop(1, '#f3dfc6');
  ctx.fillStyle = g;
  rr(ctx, 0, 0, W, H, 10);
  ctx.fill();
  // нугалах шугам
  ctx.fillStyle = 'rgba(120, 80, 60, 0.10)';
  ctx.fillRect(0, H / 2 - 1, W, 2);
  ctx.fillStyle = '#3b2433';
  ctx.textAlign = 'left';
  ctx.font = '600 50px Caveat, cursive';
  const lines = [
    'Халуун,',
    '',
    'Энэ ертөнцийг чамд',
    'зориулж бүтээв.',
    '',
    '11-р сарын 20 —',
    'хамгийн сайхан өдөр.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 44, 96 + i * 62));
  ctx.fillStyle = '#e2497a';
  ctx.font = '600 64px Caveat, cursive';
  ctx.fillText('♥', 44, 560);
  ctx.strokeStyle = 'rgba(226,73,122,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 590);
  ctx.quadraticCurveTo(160, 578, 290, 594);
  ctx.stroke();
  return tex(c);
}

function heartPath(ctx, s = 12) {
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * s;
    const y =
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * -s - 72 * (s / 12);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function heartTexture() {
  const S = 512;
  const [c, ctx] = cvs(S, S);
  ctx.translate(S / 2, 250);
  const g = ctx.createLinearGradient(0, -140, 0, 140);
  g.addColorStop(0, '#ffb1cd');
  g.addColorStop(0.5, '#ff5f8f');
  g.addColorStop(1, '#e02d66');
  ctx.shadowColor = 'rgba(255,80,130,0.95)';
  const blurs = [72, 38, 12];
  for (const b of blurs) {
    ctx.shadowBlur = b;
    ctx.fillStyle = g;
    heartPath(ctx);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.beginPath();
  ctx.ellipse(-72, -70, 46, 24, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return tex(c);
}

export function skyNameTexture(name, sub) {
  const W = 1024;
  const H = 360;
  const [c, ctx] = cvs(W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 205px Caveat, cursive';
  ctx.fillStyle = '#fff6ee';
  ctx.shadowColor = 'rgba(255,110,160,0.95)';
  ctx.shadowBlur = 56;
  ctx.fillText(name, W / 2, 195);
  ctx.shadowBlur = 26;
  ctx.fillText(name, W / 2, 195);
  ctx.shadowBlur = 8;
  ctx.fillText(name, W / 2, 195);
  ctx.shadowBlur = 0;
  ctx.fillText(name, W / 2, 195);

  ctx.font = '700 46px Nunito, sans-serif';
  ctx.fillStyle = '#ffc4d8';
  ctx.shadowColor = 'rgba(255,110,160,0.9)';
  ctx.shadowBlur = 18;
  ctx.fillText(sub, W / 2, 296);
  return tex(c);
}

export function bookCoverTexture() {
  const W = 512;
  const H = 360;
  const [c, ctx] = cvs(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#ee6c90');
  g.addColorStop(1, '#c93f6c');
  ctx.fillStyle = g;
  rr(ctx, 0, 0, W, H, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,210,0.55)';
  ctx.lineWidth = 5;
  rr(ctx, 18, 18, W - 36, H - 36, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3df';
  ctx.shadowColor = 'rgba(80,10,30,0.5)';
  ctx.shadowBlur = 10;
  ctx.font = '700 104px Caveat, cursive';
  ctx.fillText('Бидний', W / 2, 132);
  ctx.fillText('дурсамж', W / 2, 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe1ec';
  ctx.font = '600 36px Caveat, cursive';
  ctx.fillText('♥ 20 · 11 ♥', W / 2, 306);
  return tex(c);
}

export function createTextures() {
  return {
    glow: glowTexture(),
    heart: heartTexture(),
    skyName: skyNameTexture('Халуун', '20 · 11'),
    cloud: cloudTexture(),
    gingham: ginghamTextures(),
    calendar: calendarTexture(),
    letter: letterTexture(),
    bookCover: bookCoverTexture(),
    polaroid: (img, label, zoom) => polaroidTexture(img, label, zoom),
  };
}
