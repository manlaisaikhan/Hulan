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

export function shadowTexture() {
  const [c, ctx] = cvs(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(4, 5, 16, 0.62)');
  g.addColorStop(0.45, 'rgba(4, 5, 16, 0.34)');
  g.addColorStop(1, 'rgba(4, 5, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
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

// Polaroid хүрээ: зөвхөн зураг, бичиггүй. Зургийн харьцааг хадгалж бүтнээр нь багтаана.
export function polaroidTexture(img, zoom = 1) {
  const W = 512;
  const H = 612;
  const [c, ctx] = cvs(W, H);
  ctx.fillStyle = '#fdf6e8';
  rr(ctx, 0, 0, W, H, 14);
  ctx.fill();

  const ix = 26;
  const iy = 24;
  const iw = W - 52;
  const ih = W - 52;
  ctx.save();
  rr(ctx, ix, iy, iw, ih, 6);
  ctx.clip();
  ctx.fillStyle = '#e8dcc9';
  ctx.fillRect(ix, iy, iw, ih);
  const ir = img.width / img.height;
  const r = iw / ih;
  let dw, dh;
  if (ir > r) {
    dw = iw;
    dh = iw / ir;
  } else {
    dh = ih;
    dw = ih * ir;
  }
  const z = Math.min(1.25, Math.max(1, zoom || 1));
  const sw = dw * z;
  const sh = dh * z;
  ctx.shadowColor = 'rgba(50, 26, 34, 0.35)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(img, ix + (iw - sw) / 2, iy + (ih - sh) / 2, sw, sh);
  ctx.restore();

  // доод цагаан хэсэгт маш бага сүүдэр
  ctx.fillStyle = 'rgba(120, 90, 60, 0.06)';
  ctx.fillRect(ix, iy + ih + 8, iw, 4);
  return tex(c);
}

// Хуанли: 12 сарын 31 (DECEMBER 2026)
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
  ctx.font = '800 36px Nunito, sans-serif';
  ctx.fillText('DECEMBER 2026', W / 2, 64);

  // 2026 оны 12 сар: 1-ний өдөр мягмар гараг
  const cols = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const gx = 42;
  const gy = 128;
  const cw = (W - gx * 2) / 7;
  const ch = 84;
  ctx.font = '800 18px Nunito, sans-serif';
  ctx.fillStyle = '#c85574';
  cols.forEach((d, i) => ctx.fillText(d, gx + cw * i + cw / 2, gy));

  ctx.font = '700 32px Nunito, sans-serif';
  ctx.fillStyle = '#6b4455';
  let day = 1;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) {
      const slot = row * 7 + col;
      if (slot < 1) continue; // 1-нийг мягмарт эхлүүлнэ
      if (day > 31) break;
      const x = gx + col * cw + cw / 2;
      const y = gy + 34 + row * ch + (ch - 34) / 2;
      const isSun = col === 6 ? '#d8345a' : '#6b4455';
      ctx.fillStyle = day === 31 ? '#d8345a' : isSun;
      if (day === 31) {
        ctx.font = '800 34px Nunito, sans-serif';
        ctx.fillText(String(day), x, y);
        ctx.font = '700 32px Nunito, sans-serif';
      } else {
        ctx.fillText(String(day), x, y);
      }
      day++;
    }
  }

  ctx.fillStyle = 'rgba(216,52,90,0.22)';
  ctx.fillRect(70, 608, W - 140, 2);
  ctx.fillStyle = '#b03055';
  ctx.font = '600 46px Caveat, cursive';
  ctx.fillText('12 сарын 31', W / 2, 646);
  return tex(c);
}

// Хуудас эргэсний дараах илчлэгдэх хуудас: том 31
export function calendarRevealTexture() {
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
  ctx.font = '800 36px Nunito, sans-serif';
  ctx.fillText('DECEMBER 2026', W / 2, 64);

  ctx.fillStyle = '#d8345a';
  ctx.font = '800 330px Nunito, sans-serif';
  ctx.fillText('31', W / 2, 360);

  ctx.fillStyle = 'rgba(216,52,90,0.25)';
  ctx.fillRect(70, 566, W - 140, 2);

  ctx.fillStyle = '#b03055';
  ctx.font = '600 62px Caveat, cursive';
  ctx.fillText('12 сарын 31', W / 2, 618);
  return tex(c);
}

// Захидлын цаас: ягаан-цагаан, нугалаастай
export function paperTexture() {
  const W = 512;
  const H = 640;
  const [c, ctx] = cvs(W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fff7ee');
  g.addColorStop(0.5, '#ffeceb');
  g.addColorStop(1, '#ffdfe6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // цаасны ширхэг
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(150,90,110,0.05)';
    const x = rand(0, W);
    const y = rand(0, H);
    ctx.fillRect(x, y, rand(8, 40), 1);
  }
  // нугалаасын шугам (гурав хуваасан)
  for (const y of [H / 3, (H * 2) / 3]) {
    ctx.fillStyle = 'rgba(120, 70, 90, 0.14)';
    ctx.fillRect(0, y - 1, W, 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(0, y + 1, W, 2);
  }
  // ирмэгийн сүүдэр
  const eg = ctx.createLinearGradient(0, 0, W, 0);
  eg.addColorStop(0, 'rgba(120,60,90,0.12)');
  eg.addColorStop(0.08, 'rgba(120,60,90,0)');
  eg.addColorStop(0.92, 'rgba(120,60,90,0)');
  eg.addColorStop(1, 'rgba(120,60,90,0.12)');
  ctx.fillStyle = eg;
  ctx.fillRect(0, 0, W, H);
  return tex(c);
}

// Ягаан дугтуй (урд талын нугалаас)
export function envelopeTexture() {
  const W = 512;
  const H = 352;
  const [c, ctx] = cvs(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffd3de');
  g.addColorStop(0.55, '#f7b6c9');
  g.addColorStop(1, '#ee9fb7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // цаасны ширхэг
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(150,60,90,0.05)';
    ctx.fillRect(rand(0, W), rand(0, H), rand(8, 34), 1);
  }
  // доод болон хажуугийн нугалаас
  ctx.strokeStyle = 'rgba(170, 70, 100, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(W * 0.5, H * 0.42);
  ctx.lineTo(W, H);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.3, H * 0.46);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W * 0.7, H * 0.46);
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

  if (sub) {
    ctx.font = '700 46px Nunito, sans-serif';
    ctx.fillStyle = '#ffc4d8';
    ctx.shadowColor = 'rgba(255,110,160,0.9)';
    ctx.shadowBlur = 18;
    ctx.fillText(sub, W / 2, 296);
    ctx.shadowBlur = 0;
  }
  return tex(c);
}

// "Хулан" гэсэн бичгийн цэгүүд (одод нийлж үүсгэхэд ашиглана)
export function skyNamePoints(name) {
  const W = 1024;
  const H = 360;
  const [c, ctx] = cvs(W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 205px Caveat, cursive';
  ctx.fillStyle = '#fff';
  ctx.fillText(name, W / 2, 195);
  const data = ctx.getImageData(0, 0, W, H).data;
  const pts = [];
  const step = 8;
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const a = data[(y * W + x) * 4 + 3];
      if (a > 120 && Math.random() < 0.6) {
        pts.push([((x + rand(-3, 3)) / W - 0.5) * 2, (0.5 - (y + rand(-3, 3)) / H) * 2]);
      }
    }
  }
  return pts;
}

// Дулаан гэрэлтэй цонх (урд талын шил + хөшиг + хүрээ)
export function windowTexture() {
  const W = 512;
  const H = 480;
  const [c, ctx] = cvs(W, H);
  // гадна шөнийн харагдац
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a1f4a');
  bg.addColorStop(0.6, '#4a2a5a');
  bg.addColorStop(1, '#7a3f4e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // одод
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255,240,220,${rand(0.25, 0.9)})`;
    const s = rand(1, 2.6);
    ctx.fillRect(rand(0, W), rand(0, H * 0.62), s, s);
  }
  // дулаан гэрлийн туяа (дотороос)
  const warm = ctx.createRadialGradient(W * 0.5, H * 0.62, 10, W * 0.5, H * 0.62, W * 0.62);
  warm.addColorStop(0, 'rgba(255, 232, 178, 0.95)');
  warm.addColorStop(0.35, 'rgba(255, 196, 120, 0.55)');
  warm.addColorStop(1, 'rgba(255, 160, 90, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  // хөшиг
  const cg = ctx.createLinearGradient(0, 0, 90, 0);
  cg.addColorStop(0, 'rgba(255, 214, 226, 0.95)');
  cg.addColorStop(1, 'rgba(255, 214, 226, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, 120, H);
  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, 120, H);
  ctx.restore();
  // модон хүрээ + хөндлөн/босоо хавтс
  ctx.fillStyle = '#3a2430';
  ctx.fillRect(0, 0, 22, H);
  ctx.fillRect(W - 22, 0, 22, H);
  ctx.fillRect(0, 0, W, 22);
  ctx.fillRect(0, H - 22, W, 22);
  ctx.fillStyle = '#4a2e3a';
  ctx.fillRect(W / 2 - 9, 0, 18, H);
  ctx.fillRect(0, H * 0.5 - 9, W, 18);
  ctx.fillStyle = 'rgba(255, 236, 200, 0.22)';
  ctx.fillRect(22, 22, 9, H - 44);
  ctx.fillRect(W - 31, 22, 9, H - 44);
  ctx.fillRect(22, 22, W - 44, 9);
  ctx.fillRect(22, H - 31, W - 44, 9);
  const t = tex(c);
  return t;
}

export function createTextures() {
  return {
    glow: glowTexture(),
    shadow: shadowTexture(),
    heart: heartTexture(),
    skyName: skyNameTexture('Хулан', ''),
    namePoints: skyNamePoints('Хулан'),
    window: windowTexture(),
    cloud: cloudTexture(),
    gingham: ginghamTextures(),
    calendar: calendarTexture(),
    calendarReveal: calendarRevealTexture(),
    paper: paperTexture(),
    envelope: envelopeTexture(),
    polaroid: (img, zoom) => polaroidTexture(img, zoom),
  };
}
