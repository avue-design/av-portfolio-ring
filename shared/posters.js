// Code-drawn project imagery. Every image on the landing pages comes from here:
// no image files except the portrait. drawPoster(id, frame, opts) returns a canvas.
//   frame 0 = hero (ring card + first panel image), 1..3 = panel image stack.
//   opts.label: draw the ring label + arrow button into the image (ring cards only).
//   opts.theme: 'dark' | 'light' (only changes the about card).

const FONT_SANS = '"Inter Tight", "DM Sans", system-ui, sans-serif';
const FONT_SERIF = '"Instrument Serif", Georgia, serif';
const FONT_MONO = '"DM Mono", ui-monospace, monospace';

// ---------- small math helpers ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeNoise(seed) {
  const rnd = mulberry(seed);
  const p = new Uint8Array(512);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const g = (h, x, y) => ((h & 1) ? x : -x) + ((h & 2) ? y : -y);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = p[X] + Y, b = p[X + 1] + Y;
    const l1 = g(p[a], x, y) + u * (g(p[b], x - 1, y) - g(p[a], x, y));
    const l2 = g(p[a + 1], x, y - 1) + u * (g(p[b + 1], x - 1, y - 1) - g(p[a + 1], x, y - 1));
    return l1 + v * (l2 - l1);
  };
  const fbm = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f, y * f); f *= 2; a *= 0.5; } return s; };
  return { noise, fbm };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---------- drawing primitives ----------
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, fill) { rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }
function shadow(ctx, blur, oy, color) { ctx.shadowBlur = blur; ctx.shadowOffsetY = oy; ctx.shadowOffsetX = 0; ctx.shadowColor = color; }
function noShadow(ctx) { ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowColor = 'transparent'; }
function text(ctx, str, x, y, { size = 20, weight = 400, font = FONT_SANS, color = '#111', align = 'left', base = 'alphabetic', italic = false, track = 0 } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
  if ('letterSpacing' in ctx) ctx.letterSpacing = track ? `${track}px` : '0px';
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
function lines(ctx, x, y, w, n, gap, color, h = 8, seed = 1) {
  const r = mulberry(seed);
  for (let i = 0; i < n; i++) fillRR(ctx, x, y + i * gap, w * (i === n - 1 ? 0.55 : 0.82 + r() * 0.18), h, h / 2, color);
}
function grain(ctx, w, h, amt = 10, seed = 7) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data; const r = mulberry(seed);
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}
function softBlob(ctx, x, y, rx, ry, color, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color); g.addColorStop(1, color.length === 7 ? color + '00' : 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function arrowBtn(ctx, cx, cy, r, bg = '#0b0b0b', fg = '#fff') {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = fg; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const a = r * 0.36;
  ctx.beginPath(); ctx.moveTo(cx - a, cy); ctx.lineTo(cx + a, cy); ctx.moveTo(cx + a * 0.25, cy - a * 0.72); ctx.lineTo(cx + a, cy); ctx.lineTo(cx + a * 0.25, cy + a * 0.72); ctx.stroke();
}

// ---------- scenes ----------
function landscape(ctx, w, h, pal, seed, { horizon = 0.62, ridges = 5, water = true, sun = null } = {}) {
  const { fbm } = makeNoise(seed);
  const sky = ctx.createLinearGradient(0, 0, 0, h * horizon);
  pal.sky.forEach((c, i) => sky.addColorStop(i / (pal.sky.length - 1), c));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  if (sun) softBlob(ctx, sun[0] * w, sun[1] * h, w * 0.5, h * 0.32, pal.sunHaze, 0.55);
  const base = h * horizon;
  for (let i = 0; i < ridges; i++) {
    const t = i / (ridges - 1);
    const amp = h * lerp(0.34, 0.07, t);
    const yb = base - h * lerp(0.14, -0.02, t);
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) {
      const n = fbm(x / w * lerp(2.2, 5.5, t) + i * 7.3, i * 1.7, 6);
      const peak = Math.pow(Math.abs(n) * 1.6, 1.25);
      ctx.lineTo(x, yb - amp * peak - amp * 0.18);
    }
    ctx.lineTo(w, h); ctx.closePath();
    const g = ctx.createLinearGradient(0, yb - amp, 0, yb + h * 0.1);
    g.addColorStop(0, pal.ridge[i] || pal.ridge[pal.ridge.length - 1]);
    g.addColorStop(1, pal.ridgeLow[i] || pal.ridgeLow[pal.ridgeLow.length - 1]);
    ctx.fillStyle = g; ctx.fill();
    // mist between ridges
    const m = ctx.createLinearGradient(0, yb - amp * 0.4, 0, yb + 10);
    m.addColorStop(0, 'rgba(255,255,255,0)'); m.addColorStop(1, pal.mist);
    ctx.fillStyle = m; ctx.fillRect(0, yb - amp * 0.4, w, amp * 0.4 + 10);
  }
  if (water) {
    const wy = base + h * 0.02;
    const wg = ctx.createLinearGradient(0, wy, 0, h);
    pal.water.forEach((c, i) => wg.addColorStop(i / (pal.water.length - 1), c));
    ctx.fillStyle = wg; ctx.fillRect(0, wy, w, h - wy);
    const r = mulberry(seed + 3);
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 260; i++) {
      const y = wy + Math.pow(r(), 1.6) * (h - wy); const x = r() * w; const len = lerp(10, 120, (y - wy) / (h - wy)) * (0.4 + r());
      ctx.fillStyle = r() > 0.5 ? pal.glint : 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y, len, 1.5 + (y - wy) / (h - wy) * 2);
    }
    ctx.globalAlpha = 1;
    if (sun) { // sun path on water: broken horizontal glints that widen toward the viewer
      const sx = sun[0] * w; const r2 = mulberry(seed + 9);
      ctx.fillStyle = pal.sunHaze;
      for (let i = 0; i < 420; i++) {
        const t = Math.pow(r2(), 1.4); const y = wy + t * (h - wy);
        const spread = w * (0.015 + t * 0.09); const x = sx + (r2() + r2() + r2() - 1.5) * spread;
        ctx.globalAlpha = (1 - t) * 0.55 * r2(); ctx.fillRect(x, y, (6 + t * 70) * (0.3 + r2()), 1.2 + t * 2.5);
      }
      ctx.globalAlpha = 1;
    }
  }
}

function meshGradient(ctx, w, h, base, blobs, seed = 1) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.filter = `blur(${Math.round(w * 0.05)}px)`;
  for (const b of blobs) softBlob(ctx, b[0] * w, b[1] * h, b[2] * w, b[3] * h, b[4], b[5] ?? 1);
  ctx.restore();
  // fluid folds: soft diagonal light bands
  const { fbm } = makeNoise(seed);
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.filter = `blur(${Math.round(w * 0.012)}px)`;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    const y0 = h * (0.15 + i * 0.15);
    ctx.moveTo(0, y0);
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y0 + fbm(x / w * 2 + i, i * 3.1) * h * 0.5);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)'; ctx.fill();
  }
  ctx.restore();
}

function aurora(ctx, w, h, seed) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#030a14'); g.addColorStop(0.55, '#06202c'); g.addColorStop(1, '#0a3036');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const { fbm } = makeNoise(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let band = 0; band < 3; band++) {
    const yBase = h * (0.32 + band * 0.12);
    for (let x = -20; x < w + 20; x += 3) {
      const n = fbm(x / w * 1.6 + band * 4, band * 2.3, 4);
      const yc = yBase + n * h * 0.32;
      const height = h * (0.18 + 0.22 * (fbm(x / w * 4 + 9, band, 3) + 0.5));
      const inten = clamp(0.5 + fbm(x / w * 3 + band * 7, 4.2, 3) * 1.6);
      const lg = ctx.createLinearGradient(0, yc - height, 0, yc + 30);
      const c1 = band === 1 ? '120,255,200' : '60,230,170';
      lg.addColorStop(0, 'rgba(90,120,255,0)');
      lg.addColorStop(0.55, `rgba(${c1},${0.09 * inten})`);
      lg.addColorStop(0.92, `rgba(${c1},${0.3 * inten})`);
      lg.addColorStop(1, 'rgba(60,230,170,0)');
      ctx.fillStyle = lg; ctx.fillRect(x, yc - height, 3, height + 30);
    }
  }
  ctx.restore();
  ctx.save(); ctx.filter = 'blur(6px)'; ctx.drawImage(ctx.canvas, 0, 0); ctx.restore();
}

function topo(ctx, w, h, seed, { bg = ['#efdcc6', '#e3b58f'], line = 'rgba(122,62,30,0.28)', levels = 16 } = {}) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const { fbm } = makeNoise(seed);
  const cs = 12, cols = Math.ceil(w / cs) + 1, rows = Math.ceil(h / cs) + 1;
  const f = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) f[j * cols + i] = fbm(i * cs / w * 2.6, j * cs / h * 1.8, 5);
  ctx.strokeStyle = line; ctx.lineWidth = 1.6;
  for (let L = 0; L < levels; L++) {
    const iso = -0.5 + L / levels;
    ctx.beginPath();
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = f[j * cols + i], b = f[j * cols + i + 1], c = f[(j + 1) * cols + i + 1], d = f[(j + 1) * cols + i];
      const x = i * cs, y = j * cs; const pts = [];
      const edge = (v0, v1, x0, y0, x1, y1) => { if ((v0 < iso) !== (v1 < iso)) { const t = (iso - v0) / (v1 - v0); pts.push([lerp(x0, x1, t), lerp(y0, y1, t)]); } };
      edge(a, b, x, y, x + cs, y); edge(b, c, x + cs, y, x + cs, y + cs); edge(c, d, x + cs, y + cs, x, y + cs); edge(d, a, x, y + cs, x, y);
      if (pts.length >= 2) { ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); }
      if (pts.length === 4) { ctx.moveTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[3][0], pts[3][1]); }
    }
    ctx.lineWidth = L % 4 === 0 ? 2.4 : 1.3; ctx.stroke();
  }
}

function phone(ctx, x, y, w, h, drawScreen, { bezel = '#0b0d10', shadowColor = 'rgba(0,0,0,0.45)' } = {}) {
  const r = w * 0.16;
  ctx.save(); shadow(ctx, w * 0.25, w * 0.08, shadowColor); fillRR(ctx, x, y, w, h, r, bezel); noShadow(ctx); ctx.restore();
  const p = w * 0.035;
  ctx.save(); rr(ctx, x + p, y + p, w - 2 * p, h - 2 * p, r - p); ctx.clip();
  drawScreen(ctx, x + p, y + p, w - 2 * p, h - 2 * p);
  ctx.restore();
  fillRR(ctx, x + w / 2 - w * 0.14, y + p + w * 0.03, w * 0.28, w * 0.075, w * 0.04, bezel);
}
function browser(ctx, x, y, w, h, drawPage, { dark = false, shadowColor = 'rgba(20,10,0,0.28)', radius = 18 } = {}) {
  ctx.save(); shadow(ctx, 60, 24, shadowColor); fillRR(ctx, x, y, w, h, radius, dark ? '#16181c' : '#ffffff'); noShadow(ctx); ctx.restore();
  ctx.save(); rr(ctx, x, y, w, h, radius); ctx.clip();
  const bar = 44;
  ctx.fillStyle = dark ? '#1e2126' : '#f3f2ef'; ctx.fillRect(x, y, w, bar);
  ['#ff6159', '#ffbd2e', '#28c941'].forEach((c, i) => { ctx.beginPath(); ctx.arc(x + 24 + i * 20, y + bar / 2, 6, 0, 7); ctx.fillStyle = c; ctx.fill(); });
  fillRR(ctx, x + w * 0.3, y + 11, w * 0.4, 22, 11, dark ? '#2a2e34' : '#e6e4df');
  drawPage(ctx, x, y + bar, w, h - bar);
  ctx.restore();
}

// ---------- project screens ----------
const BRANDS = [
  { name: 'Fjordkraft', c: ['#fff1ea', '#ffd2bd', '#ffa47f', '#ff7a45', '#ff5b1f', '#e04a12', '#b8390b', '#8a2a08', '#5c1c05'] },
  { name: 'Telinet', c: ['#eef3ff', '#cfdcff', '#a5bdff', '#7898fb', '#4f73ef', '#3557d2', '#2741a8', '#1b2e7c', '#111d50'] },
  { name: 'Trøndelagkraft', c: ['#eaf7ef', '#c6ead4', '#94d6b0', '#5ebd88', '#2fa063', '#1f844f', '#17673e', '#104a2d', '#0a301d'] },
  { name: 'GE', c: ['#fff8e6', '#ffecb8', '#ffdb7e', '#fcc646', '#f2b01e', '#d29312', '#a6720e', '#5b3f08', '#563b07'] },
  { name: 'Bedrift', c: ['#f1f1f4', '#d9d9e0', '#b6b6c2', '#8d8d9c', '#686878', '#4d4d5c', '#383846', '#262631', '#16161d'] },
];

function elmeraStorybook(ctx, x, y, w, h, brand = 0) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
  const side = w * 0.2;
  ctx.fillStyle = '#f6f5f2'; ctx.fillRect(x, y, side, h);
  text(ctx, 'ELMERA CORE', x + 22, y + 40, { size: 13, weight: 500, font: FONT_MONO, color: '#8a867e', track: 1.5 });
  ['Foundations', 'Colors', 'Typography', 'Spacing', 'Components', 'Button', 'Input', 'Card', 'Dialog'].forEach((s, i) => {
    const active = i === 1;
    if (active) fillRR(ctx, x + 12, y + 62 + i * 36, side - 24, 30, 8, '#ebe8e1');
    text(ctx, s, x + (i > 4 ? 40 : 24), y + 82 + i * 36, { size: 15, weight: i === 0 || i === 4 ? 600 : 400, color: active ? '#111' : '#55524c' });
  });
  const cx = x + side + 36;
  text(ctx, 'Colors', cx, y + 58, { size: 30, weight: 600, color: '#121212' });
  fillRR(ctx, x + w - 236, y + 30, 200, 38, 10, '#f1efea');
  ctx.beginPath(); ctx.arc(x + w - 212, y + 49, 8, 0, 7); ctx.fillStyle = BRANDS[brand].c[4]; ctx.fill();
  text(ctx, BRANDS[brand].name, x + w - 196, y + 55, { size: 15, weight: 500, color: '#222' });
  text(ctx, '▾', x + w - 58, y + 55, { size: 14, color: '#777' });
  const gw = w - side - 72; const rowH = (h - 130) / 5;
  BRANDS.forEach((b, r) => {
    const yy = y + 96 + r * rowH;
    text(ctx, b.name, cx, yy + 16, { size: 13, weight: 500, color: '#6c6860' });
    const sw = gw / 9;
    b.c.forEach((c, i) => {
      fillRR(ctx, cx + i * sw, yy + 26, sw - 6, rowH - 44, 8, c);
      text(ctx, String((i + 1) * 100), cx + i * sw + 6, yy + rowH - 26, { size: 10, font: FONT_MONO, color: i < 4 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.75)' });
    });
  });
}

function nordlysScreen(ctx, x, y, w, h, kind = 0) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#f4fbf9'); g.addColorStop(1, '#e6f3ef');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const s = w / 360; const P = 22 * s;
  text(ctx, '9:41', x + P, y + 34 * s, { size: 14 * s, weight: 600, color: '#0b1d26' });
  if (kind === 0) {
    text(ctx, 'God morgen, Ingrid', x + P, y + 92 * s, { size: 15 * s, color: '#4b6670' });
    text(ctx, '24 380,00 kr', x + P, y + 132 * s, { size: 34 * s, weight: 600, color: '#071a22', track: -0.5 });
    text(ctx, 'Available after bills this month', x + P, y + 156 * s, { size: 12 * s, color: '#6b8790' });
    // chart
    ctx.save(); ctx.translate(x + P, y + 190 * s);
    const cw = w - 2 * P, ch = 110 * s;
    fillRR(ctx, 0, 0, cw, ch + 40 * s, 18 * s, '#ffffff');
    const pts = [0.62, 0.58, 0.64, 0.5, 0.55, 0.42, 0.46, 0.36, 0.4, 0.3, 0.33, 0.24];
    const gr = ctx.createLinearGradient(0, 0, 0, ch);
    gr.addColorStop(0, 'rgba(47,200,160,0.35)'); gr.addColorStop(1, 'rgba(47,200,160,0)');
    ctx.beginPath(); ctx.moveTo(14 * s, ch);
    pts.forEach((p, i) => ctx.lineTo(14 * s + i * (cw - 28 * s) / (pts.length - 1), 18 * s + p * ch * 0.9));
    ctx.lineTo(cw - 14 * s, ch); ctx.closePath(); ctx.fillStyle = gr; ctx.fill();
    ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](14 * s + i * (cw - 28 * s) / (pts.length - 1), 18 * s + p * ch * 0.9));
    ctx.strokeStyle = '#18a884'; ctx.lineWidth = 2.6 * s; ctx.stroke();
    ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'].forEach((m, i) => text(ctx, m, 14 * s + i * (cw - 40 * s) / 5, ch + 26 * s, { size: 10 * s, color: '#8aa3aa' }));
    ctx.restore();
    const items = [['Rema 1000', 'Groceries', '-412,50'], ['Vy', 'Travel', '-89,00'], ['Salary', 'Elmera Group', '+38 200,00']];
    items.forEach((it, i) => {
      const yy = y + (360 + i * 62) * s;
      fillRR(ctx, x + P, yy, 40 * s, 40 * s, 12 * s, ['#d8f3ea', '#e2ecff', '#fff1d6'][i]);
      text(ctx, it[0], x + P + 54 * s, yy + 17 * s, { size: 14 * s, weight: 600, color: '#0b1d26' });
      text(ctx, it[1], x + P + 54 * s, yy + 35 * s, { size: 12 * s, color: '#6b8790' });
      text(ctx, it[2], x + w - P, yy + 25 * s, { size: 14 * s, weight: 600, color: i === 2 ? '#138a6a' : '#0b1d26', align: 'right' });
    });
  } else if (kind === 1) {
    text(ctx, 'Spending', x + P, y + 92 * s, { size: 26 * s, weight: 600, color: '#071a22' });
    text(ctx, 'November', x + P, y + 116 * s, { size: 13 * s, color: '#6b8790' });
    const cats = [['Home', 0.82, '#18a884'], ['Food', 0.56, '#4f73ef'], ['Travel', 0.34, '#f2b01e'], ['Fun', 0.22, '#ff7a45'], ['Other', 0.12, '#8d8d9c']];
    cats.forEach((c, i) => {
      const yy = y + (160 + i * 64) * s;
      text(ctx, c[0], x + P, yy, { size: 14 * s, weight: 500, color: '#0b1d26' });
      fillRR(ctx, x + P, yy + 12 * s, w - 2 * P, 12 * s, 6 * s, '#d9e9e4');
      fillRR(ctx, x + P, yy + 12 * s, (w - 2 * P) * c[1], 12 * s, 6 * s, c[2]);
    });
  } else {
    text(ctx, 'Savings', x + P, y + 92 * s, { size: 26 * s, weight: 600, color: '#071a22' });
    ctx.save(); ctx.translate(x + w / 2, y + 250 * s);
    ctx.lineWidth = 18 * s; ctx.strokeStyle = '#d9e9e4'; ctx.beginPath(); ctx.arc(0, 0, 100 * s, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#18a884'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 100 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.68); ctx.stroke();
    text(ctx, '68%', 0, 10 * s, { size: 38 * s, weight: 600, color: '#071a22', align: 'center' });
    ctx.restore();
    text(ctx, 'Lofoten trip', x + w / 2, y + 400 * s, { size: 18 * s, weight: 600, color: '#071a22', align: 'center' });
    text(ctx, '13 600 of 20 000 kr', x + w / 2, y + 424 * s, { size: 13 * s, color: '#6b8790', align: 'center' });
    fillRR(ctx, x + P, y + h - 110 * s, w - 2 * P, 50 * s, 25 * s, '#071a22');
    text(ctx, 'Add 500 kr every Friday', x + w / 2, y + h - 79 * s, { size: 14 * s, weight: 600, color: '#fff', align: 'center' });
  }
}

function atlasCard(ctx, x, y, w, h, day, place, items) {
  ctx.save(); shadow(ctx, 50, 18, 'rgba(80,30,10,0.25)'); fillRR(ctx, x, y, w, h, 22, '#fffaf4'); noShadow(ctx); ctx.restore();
  text(ctx, day, x + 28, y + 46, { size: 13, font: FONT_MONO, color: '#b0582c', track: 1.5 });
  text(ctx, place, x + 28, y + 92, { size: 38, weight: 600, color: '#2a1a12', track: -0.5 });
  items.forEach((it, i) => {
    const yy = y + 130 + i * 58;
    ctx.beginPath(); ctx.arc(x + 40, yy + 14, 7, 0, 7); ctx.fillStyle = i === 0 ? '#e2733d' : '#e9cdb5'; ctx.fill();
    text(ctx, it[0], x + 62, yy + 12, { size: 17, weight: 600, color: '#2a1a12' });
    text(ctx, it[1], x + 62, yy + 34, { size: 14, color: '#8b6a58' });
  });
}

function route(ctx, pts, w, h, labels) {
  ctx.save(); ctx.setLineDash([2, 14]); ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#2a1a12';
  ctx.beginPath();
  pts.forEach((p, i) => { const X = p[0] * w, Y = p[1] * h; if (!i) ctx.moveTo(X, Y); else { const q = pts[i - 1]; ctx.quadraticCurveTo((q[0] * w + X) / 2 + 40, (q[1] * h + Y) / 2 - 50, X, Y); } });
  ctx.stroke(); ctx.restore();
  pts.forEach((p, i) => {
    const X = p[0] * w, Y = p[1] * h;
    ctx.beginPath(); ctx.arc(X, Y, 15, 0, 7); ctx.fillStyle = '#fffaf4'; ctx.fill();
    ctx.beginPath(); ctx.arc(X, Y, 8, 0, 7); ctx.fillStyle = i === pts.length - 1 ? '#e2733d' : '#2a1a12'; ctx.fill();
    if (labels[i]) {
      ctx.font = `600 18px ${FONT_SANS}`; const tw = ctx.measureText(labels[i]).width;
      fillRR(ctx, X + 22, Y - 18, tw + 26, 36, 18, '#2a1a12');
      text(ctx, labels[i], X + 35, Y + 6, { size: 18, weight: 600, color: '#fffaf4' });
    }
  });
}

function fjordStore(ctx, x, y, w, h) {
  ctx.fillStyle = '#f7f8f9'; ctx.fillRect(x, y, w, h);
  text(ctx, 'Fjord & Co', x + 32, y + 52, { size: 26, weight: 600, color: '#0f1d2b', track: -0.4 });
  ['Shells', 'Knit', 'Base', 'Field notes'].forEach((s, i) => text(ctx, s, x + w * 0.4 + i * 110, y + 50, { size: 15, color: '#3c4d5e' }));
  text(ctx, 'Cart (1)', x + w - 32, y + 50, { size: 15, weight: 500, color: '#0f1d2b', align: 'right' });
  const cols = 3, gx = 32, top = y + 92, cw = (w - gx * (cols + 1)) / cols, ch = h - 150;
  const tones = [['#c9d6df', '#2f5d8a'], ['#e3ddd3', '#7a5c3e'], ['#d6dfd3', '#3f6b4a']];
  const names = [['Field Shell', '2 490 kr'], ['Merino Crew', '1 190 kr'], ['Moss Fleece', '1 690 kr']];
  for (let i = 0; i < cols; i++) {
    const X = x + gx + i * (cw + gx);
    fillRR(ctx, X, top, cw, ch - 60, 16, tones[i][0]);
    garment(ctx, X + cw / 2, top + (ch - 60) / 2 + 10, cw * 0.36, tones[i][1], i);
    text(ctx, names[i][0], X, top + ch - 26, { size: 18, weight: 600, color: '#0f1d2b' });
    text(ctx, names[i][1], X + cw, top + ch - 26, { size: 18, color: '#3c4d5e', align: 'right' });
  }
}
function garment(ctx, cx, cy, s, color, kind) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = color;
  ctx.beginPath();
  // simple jacket / sweater silhouette
  ctx.moveTo(-0.35 * s, -0.9 * s); ctx.quadraticCurveTo(0, -0.7 * s, 0.35 * s, -0.9 * s);
  ctx.lineTo(0.95 * s, -0.55 * s); ctx.lineTo(1.25 * s, 0.75 * s); ctx.lineTo(0.85 * s, 0.82 * s); ctx.lineTo(0.68 * s, -0.05 * s);
  ctx.lineTo(0.7 * s, 1.0 * s); ctx.lineTo(-0.7 * s, 1.0 * s); ctx.lineTo(-0.68 * s, -0.05 * s);
  ctx.lineTo(-0.85 * s, 0.82 * s); ctx.lineTo(-1.25 * s, 0.75 * s); ctx.lineTo(-0.95 * s, -0.55 * s); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = s * 0.03;
  if (kind === 0) { ctx.beginPath(); ctx.moveTo(0, -0.75 * s); ctx.lineTo(0, 1.0 * s); ctx.stroke(); }
  if (kind === 1) for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-0.7 * s, 0.6 * s + i * 0.08 * s); ctx.lineTo(0.7 * s, 0.6 * s + i * 0.08 * s); ctx.stroke(); }
  const sh = ctx.createLinearGradient(-s, 0, s, 0); sh.addColorStop(0, 'rgba(0,0,0,0.18)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.08)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sh; ctx.fill();
  ctx.restore();
}

function arcticPhoto(ctx, x, y, w, h, seed) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
  landscape(ctx, w, h, {
    sky: ['#c9d5dc', '#e6ebed', '#f4f1ea'], sunHaze: '#fff6e6',
    ridge: ['#d7dfe3', '#c3ced4', '#9fb1ba', '#7f939d'], ridgeLow: ['#eef1f2', '#e3e8ea', '#cbd5da', '#aebdc4'],
    mist: 'rgba(240,244,245,0.7)', water: ['#4c6472', '#2a3d48', '#1b2a33'], glint: 'rgba(255,255,255,0.5)',
  }, seed, { horizon: 0.58, ridges: 4 });
  // ice floes
  const r = mulberry(seed);
  for (let i = 0; i < 22; i++) {
    const fy = h * (0.62 + Math.pow(r(), 1.3) * 0.36); const fx = r() * w; const s = (fy / h - 0.55) * w * 0.12 * (0.5 + r());
    ctx.beginPath();
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; ctx.lineTo(fx + Math.cos(a) * s * (0.7 + r() * 0.5), fy + Math.sin(a) * s * 0.22 * (0.7 + r() * 0.5)); }
    ctx.closePath(); ctx.fillStyle = '#f2f5f6'; ctx.fill();
    ctx.fillStyle = 'rgba(120,150,165,0.35)'; ctx.fillRect(fx - s * 0.8, fy + s * 0.12, s * 1.6, s * 0.06);
  }
  ctx.restore();
}

// ---------- the posters ----------
const W = 1536, H = 1056;

function posterElmera(ctx, w, h, frame) {
  if (frame === 0) {
    meshGradient(ctx, w, h, '#ff6a2b', [[0.2, 0.25, 0.6, 0.5, '#ff9a5c'], [0.85, 0.8, 0.6, 0.5, '#f04a14'], [0.6, 0.15, 0.4, 0.3, '#ffc39a', 0.8], [0.15, 0.95, 0.5, 0.35, '#e8400f']], 3);
    // one bold idea: five brand ramps as tall swatch strips, fanned like a paint deck
    const cx = w * 0.7, base = h * 0.98;
    BRANDS.forEach((b, i) => {
      ctx.save(); ctx.translate(cx + (i - 2) * 22, base); ctx.rotate((i - 2) * 0.17);
      const sw = 132, sh = 96;
      ctx.save(); shadow(ctx, 40, 16, 'rgba(90,20,0,0.35)'); fillRR(ctx, -sw / 2, -sh * 9 - 30, sw, sh * 9 + 30, 18, '#fbf7f2'); noShadow(ctx); ctx.restore();
      b.c.forEach((c, k) => { fillRR(ctx, -sw / 2 + 10, -sh * (9 - k) - 18 + 4, sw - 20, sh - 8, 8, c); });
      ctx.restore();
    });
    text(ctx, '603', w * 0.06, h * 0.42, { size: 250, weight: 600, color: '#ffffff', track: -12 });
    text(ctx, 'tokens, five brands,', w * 0.065, h * 0.52, { size: 52, weight: 500, color: 'rgba(255,255,255,0.92)', track: -1.5 });
    text(ctx, 'one source of truth.', w * 0.065, h * 0.58, { size: 52, weight: 500, color: 'rgba(255,255,255,0.92)', track: -1.5 });
  } else if (frame === 1) {
    ctx.fillStyle = '#f3efe6'; ctx.fillRect(0, 0, w, h);
    text(ctx, 'One button, five brands', 80, 128, { size: 66, weight: 600, color: '#14231c', track: -1.5 });
    text(ctx, 'Brand and mode compose as cascade layers.', 80, 184, { size: 30, color: '#6c6860' });
    BRANDS.forEach((b, i) => {
      const X = 80 + i * ((w - 160) / 5); const cw = (w - 160) / 5 - 24;
      const dark = i % 2 === 1;
      fillRR(ctx, X, 240, cw, h - 330, 22, dark ? '#16161d' : '#ffffff');
      text(ctx, b.name, X + 24, 292, { size: 24, weight: 600, color: dark ? '#fff' : '#14231c' });
      text(ctx, dark ? 'dark' : 'light', X + 24, 322, { size: 17, font: FONT_MONO, color: dark ? '#9a9aa6' : '#8a867e', track: 1 });
      fillRR(ctx, X + 24, 360, cw - 48, 58, 29, b.c[4]);
      text(ctx, 'Get a quote', X + cw / 2, 397, { size: 21, weight: 600, color: i === 3 ? '#1c1405' : '#fff', align: 'center' });
      rr(ctx, X + 24, 440, cw - 48, 58, 29); ctx.strokeStyle = b.c[dark ? 3 : 5]; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, 'Compare plans', X + cw / 2, 477, { size: 21, weight: 500, color: dark ? b.c[2] : b.c[6], align: 'center' });
      fillRR(ctx, X + 24, 540, cw - 48, 54, 12, dark ? '#24242e' : '#f4f2ee');
      text(ctx, 'Postcode', X + 42, 573, { size: 16, color: dark ? '#8d8d9c' : '#9a958c' });
      for (let k = 0; k < 6; k++) fillRR(ctx, X + 24 + k * ((cw - 48) / 6), 630, (cw - 48) / 6 - 6, 120, 8, b.c[k + 2]);
    });
  } else if (frame === 2) {
    ctx.fillStyle = '#101614'; ctx.fillRect(0, 0, w, h);
    text(ctx, 'tokens.pipeline', 80, 120, { size: 26, font: FONT_MONO, color: '#6f8a7d', track: 2 });
    const boxes = [['Figma variables', 'Elmera - Core'], ['tokens.json', '603 tokens'], ['Style Dictionary', 'transform + layer'], ['CSS / JS / JSON', '7 themes'], ['Storybook', '60 stories']];
    boxes.forEach((b, i) => {
      const X = 80 + i * ((w - 160) / 5), Y = h * 0.4, bw = (w - 160) / 5 - 50;
      fillRR(ctx, X, Y, bw, 170, 18, i === 0 ? '#ff5b1f' : '#1b2522');
      rr(ctx, X, Y, bw, 170, 18); ctx.strokeStyle = i === 0 ? '#ff5b1f' : '#2e3d38'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, b[0], X + 22, Y + 64, { size: 27, weight: 600, color: i === 0 ? '#1a0a02' : '#eaf2ee' });
      text(ctx, b[1], X + 22, Y + 104, { size: 21, font: FONT_MONO, color: i === 0 ? '#3b1405' : '#7f9a8e' });
      if (i < 4) { ctx.strokeStyle = '#ff5b1f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X + bw + 8, Y + 85); ctx.lineTo(X + bw + 42, Y + 85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X + bw + 32, Y + 75); ctx.lineTo(X + bw + 42, Y + 85); ctx.lineTo(X + bw + 32, Y + 95); ctx.stroke(); }
    });
    text(ctx, 'Themes compose, they do not multiply.', 80, h - 120, { size: 58, weight: 500, color: '#eaf2ee', track: -1.2 });
  } else {
    ctx.fillStyle = '#ece7dc'; ctx.fillRect(0, 0, w, h);
    fillRR(ctx, 90, 90, w - 180, h - 180, 20, '#0d1110');
    const L = [['$ npm run check-ramps', '#d6e2dc'], ['', ''], ['  fjordkraft   ok   max drift 0.9 L*', '#7fc79f'], ['  telinet      ok   max drift 1.2 L*', '#7fc79f'], ['  trondelag    ok   max drift 0.7 L*', '#7fc79f'], ['  bedrift      ok   max drift 1.1 L*', '#7fc79f'], ['  ge           FAIL 800 and 900 are 0.4 L* apart', '#ff7a45'], ['', ''], ['  1 brand outside tolerance (known, non-blocking)', '#9aa8a2'], ['  exit 1', '#9aa8a2']];
    L.forEach((l, i) => text(ctx, l[0], 140, 180 + i * 52, { size: 28, font: FONT_MONO, color: l[1] }));
  }
}

function posterNordlys(ctx, w, h, frame) {
  if (frame === 0) {
    aurora(ctx, w, h, 11);
    // the wordmark sits behind the phone, so the phone reads as standing in the light
    text(ctx, 'Nordlys', w * 0.055, h * 0.5, { size: 280, font: FONT_SERIF, italic: true, color: 'rgba(220,255,240,0.94)', track: -5 });
    text(ctx, 'Money without the noise.', w * 0.065, h * 0.5 + 84, { size: 40, weight: 500, color: 'rgba(220,255,240,0.7)', track: -1 });
    phone(ctx, w * 0.66, h * 0.16, w * 0.24, h * 0.92, (c, x, y, pw, ph) => nordlysScreen(c, x, y, pw, ph, 0), { shadowColor: 'rgba(0,0,0,0.6)' });
  } else if (frame === 1) {
    ctx.fillStyle = '#dcefe9'; ctx.fillRect(0, 0, w, h);
    [0, 1, 2].forEach(i => phone(ctx, w * (0.14 + i * 0.26), h * 0.1, w * 0.2, h * 0.86, (c, x, y, pw, ph) => nordlysScreen(c, x, y, pw, ph, i), { shadowColor: 'rgba(10,50,40,0.25)' }));
  } else {
    aurora(ctx, w, h, 5);
    ctx.save(); shadow(ctx, 80, 30, 'rgba(0,0,0,0.5)'); fillRR(ctx, w * 0.24, h * 0.2, w * 0.52, h * 0.6, 36, '#f4fbf9'); noShadow(ctx); ctx.restore();
    text(ctx, 'Lofoten trip', w * 0.29, h * 0.33, { size: 64, weight: 600, color: '#071a22', track: -1.5 });
    text(ctx, '13 600 of 20 000 kr', w * 0.29, h * 0.395, { size: 32, color: '#4b6670' });
    fillRR(ctx, w * 0.29, h * 0.47, w * 0.42, 22, 11, '#d9e9e4'); fillRR(ctx, w * 0.29, h * 0.47, w * 0.42 * 0.68, 22, 11, '#18a884');
    ['Friday, 500 kr', 'Friday, 500 kr', 'Round-ups, 64 kr'].forEach((s, i) => text(ctx, s, w * 0.29, h * (0.585 + i * 0.065), { size: 30, color: '#0b1d26' }));
  }
}

function posterAtlas(ctx, w, h, frame) {
  if (frame === 0) {
    topo(ctx, w, h, 21);
    text(ctx, 'Fjords in', w * 0.06, h * 0.25, { size: 150, font: FONT_SERIF, color: '#2a1a12', track: -3 });
    text(ctx, 'seven days', w * 0.06, h * 0.25 + 140, { size: 150, font: FONT_SERIF, italic: true, color: '#2a1a12', track: -3 });
    route(ctx, [[0.2, 0.86], [0.42, 0.66], [0.6, 0.76], [0.8, 0.46]], w, h, ['Bergen', 'Flåm', 'Geiranger', 'Ålesund']);
    atlasCard(ctx, w * 0.66, h * 0.08, w * 0.28, h * 0.4, 'DAY 3 OF 7', 'Geiranger', [['Fjord ferry', '09:40, 1 h 05 min'], ['Ørnesvingen', 'Viewpoint, 20 min walk']]);
  } else if (frame === 1) {
    ctx.fillStyle = '#f6ece1'; ctx.fillRect(0, 0, w, h);
    text(ctx, 'Your journey', 90, 130, { size: 60, weight: 600, color: '#2a1a12', track: -1.2 });
    const days = ['Bergen', 'Flåm', 'Geiranger', 'Ålesund', 'Runde', 'Molde', 'Oslo'];
    days.forEach((d, i) => {
      const X = 90 + (i % 4) * ((w - 180) / 4), Y = 210 + Math.floor(i / 4) * 400, cw = (w - 180) / 4 - 26;
      ctx.save(); ctx.beginPath(); rr(ctx, X, Y, cw, 240, 20); ctx.clip(); ctx.translate(X, Y);
      topo(ctx, cw, 240, 30 + i, { bg: [['#e9cdb5', '#d9875a'], ['#d8e3d0', '#8fae86'], ['#cfe0e6', '#6e9bb0']][i % 3], line: 'rgba(60,30,10,0.22)', levels: 10 });
      ctx.restore();
      text(ctx, `DAY ${i + 1}`, X, Y + 280, { size: 14, font: FONT_MONO, color: '#b0582c', track: 1.5 });
      text(ctx, d, X, Y + 318, { size: 28, weight: 600, color: '#2a1a12' });
    });
  } else {
    topo(ctx, w, h, 44, { bg: ['#f1e4d4', '#e8c2a0'] });
    phone(ctx, w * 0.38, h * 0.08, w * 0.24, h * 0.9, (c, x, y, pw, ph) => {
      c.save(); c.translate(x, y); topo(c, pw, ph, 51, { bg: ['#efdcc6', '#e3b58f'], levels: 12 }); c.restore();
      route(c, [[0.3, 0.55], [0.55, 0.38], [0.7, 0.2]].map(p => [x / w + p[0] * pw / w, y / h + p[1] * ph / h]), w, h, ['', '', '']);
      fillRR(c, x, y + ph * 0.62, pw, ph * 0.4, 30, '#fffaf4');
      fillRR(c, x + pw / 2 - 30, y + ph * 0.64, 60, 6, 3, '#e3cfbf');
      text(c, 'Geiranger', x + 28, y + ph * 0.72, { size: 30, weight: 600, color: '#2a1a12' });
      text(c, 'Day 3 · 4 stops', x + 28, y + ph * 0.76, { size: 17, color: '#8b6a58' });
      fillRR(c, x + 28, y + ph * 0.8, pw - 56, 58, 29, '#2a1a12');
      text(c, 'Start the day', x + pw / 2, y + ph * 0.8 + 37, { size: 18, weight: 600, color: '#fffaf4', align: 'center' });
    }, { shadowColor: 'rgba(80,30,10,0.35)' });
  }
}

const FJORD_PAL = {
  sky: ['#9fb8cc', '#c9d7e1', '#e7ecef'], sunHaze: '#fdf3e2',
  ridge: ['#55697a', '#6c8193', '#8ea1b1', '#aebdca', '#c8d3dc'].reverse().reverse(), ridgeLow: ['#2c3a46', '#45586a', '#6d8193', '#93a5b4', '#b6c4cf'],
  mist: 'rgba(222,231,237,0.55)', water: ['#6f8798', '#3d5466', '#22323f'], glint: 'rgba(255,255,255,0.55)',
};
function posterFjord(ctx, w, h, frame) {
  if (frame === 0) {
    landscape(ctx, w, h, FJORD_PAL, 61, { horizon: 0.64, ridges: 5 });
    ctx.save(); ctx.globalAlpha = 0.92; fillRR(ctx, w * 0.05, h * 0.06, w * 0.9, 64, 32, '#f7f8f9'); ctx.restore();
    text(ctx, 'Fjord & Co', w * 0.05 + 32, h * 0.06 + 42, { size: 26, weight: 600, color: '#0f1d2b', track: -0.4 });
    ['Shells', 'Knit', 'Base', 'Field notes'].forEach((s, i) => text(ctx, s, w * 0.42 + i * 110, h * 0.06 + 40, { size: 16, color: '#3c4d5e' }));
    text(ctx, 'Made for weather.', w * 0.06, h * 0.9, { size: 84, weight: 600, color: '#ffffff', track: -2.5 });
    ctx.save(); shadow(ctx, 50, 20, 'rgba(10,20,30,0.35)'); fillRR(ctx, w * 0.7, h * 0.44, w * 0.25, h * 0.48, 22, '#f7f8f9'); noShadow(ctx); ctx.restore();
    fillRR(ctx, w * 0.7 + 18, h * 0.44 + 18, w * 0.25 - 36, h * 0.28, 14, '#c9d6df');
    garment(ctx, w * 0.825, h * 0.6, w * 0.045, '#2f5d8a', 0);
    text(ctx, 'Field Shell', w * 0.7 + 22, h * 0.8, { size: 22, weight: 600, color: '#0f1d2b' });
    text(ctx, '2 490 kr', w * 0.95 - 22, h * 0.8, { size: 22, color: '#3c4d5e', align: 'right' });
    ['#2f5d8a', '#7a5c3e', '#3f6b4a', '#1b1f24'].forEach((c, i) => { ctx.beginPath(); ctx.arc(w * 0.7 + 34 + i * 34, h * 0.86, 11, 0, 7); ctx.fillStyle = c; ctx.fill(); });
  } else if (frame === 1) {
    ctx.fillStyle = '#e3e9ee'; ctx.fillRect(0, 0, w, h);
    browser(ctx, w * 0.08, h * 0.1, w * 0.84, h * 0.82, (c, x, y, bw, bh) => fjordStore(c, x, y, bw, bh), { shadowColor: 'rgba(15,29,43,0.2)' });
  } else {
    landscape(ctx, w, h, { ...FJORD_PAL, sky: ['#f0c9a8', '#f6dcc0', '#fbeedd'], water: ['#b89a86', '#6a5a55', '#2c2a2e'], ridge: ['#7d6f74', '#8f8086', '#a99a9c', '#c2b4b2', '#d8cbc4'], ridgeLow: ['#3c3438', '#574c51', '#7d7073', '#a29495', '#c1b2ad'], mist: 'rgba(250,230,210,0.5)' }, 63, { horizon: 0.6, ridges: 5, sun: [0.62, 0.42] });
    text(ctx, 'Field notes, No. 12', w * 0.06, h * 0.12, { size: 18, font: FONT_MONO, color: 'rgba(40,30,30,0.7)', track: 2 });
  }
}

function posterPolar(ctx, w, h, frame) {
  if (frame === 0) {
    // the spread fills the card edge to edge
    ctx.fillStyle = '#fbfbf9'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(w * 0.5 - 1, 0, 2, h);
    text(ctx, 'POLAR ARCHIVE  /  NO. 07', w * 0.1, h * 0.16, { size: 15, font: FONT_MONO, color: '#6f7a80', track: 2 });
    text(ctx, 'Reading the', w * 0.1, h * 0.36, { size: 104, font: FONT_SERIF, color: '#101418', track: -2 });
    text(ctx, 'Far North', w * 0.1, h * 0.47, { size: 104, font: FONT_SERIF, italic: true, color: '#101418', track: -2 });
    lines(ctx, w * 0.1, h * 0.56, w * 0.17, 11, 22, '#d6dbde', 7, 4);
    lines(ctx, w * 0.29, h * 0.56, w * 0.17, 11, 22, '#d6dbde', 7, 9);
    arcticPhoto(ctx, w * 0.53, 0, w * 0.47, h * 0.74, 77);
    text(ctx, 'Plate 112. Pack ice off Svalbard, 1931.', w * 0.53, h * 0.8, { size: 17, color: '#6f7a80' });
  } else if (frame === 1) {
    ctx.fillStyle = '#f4f4f1'; ctx.fillRect(0, 0, w, h);
    text(ctx, 'Index of plates', 80, 120, { size: 64, font: FONT_SERIF, color: '#101418' });
    text(ctx, '4,012 plates  ·  1898 to 1962', w - 80, 120, { size: 18, font: FONT_MONO, color: '#6f7a80', align: 'right' });
    for (let i = 0; i < 12; i++) {
      const X = 80 + (i % 6) * ((w - 160) / 6), Y = 190 + Math.floor(i / 6) * 420, cw = (w - 160) / 6 - 20;
      arcticPhoto(ctx, X, Y, cw, 320, 100 + i * 7);
      text(ctx, `PL. ${String(100 + i * 13).padStart(4, '0')}`, X, Y + 352, { size: 14, font: FONT_MONO, color: '#6f7a80', track: 1 });
    }
  } else {
    ctx.fillStyle = '#101418'; ctx.fillRect(0, 0, w, h);
    arcticPhoto(ctx, 0, 0, w, h * 0.78, 91);
    text(ctx, 'Reading mode', 80, h * 0.9, { size: 40, font: FONT_SERIF, italic: true, color: '#eef1f2' });
    text(ctx, 'The photograph first. Text when you ask for it.', 80, h * 0.95, { size: 20, color: '#9aa6ad' });
  }
}

const studio = new Image();
export function loadStudioPoster() {
  studio.src = new URL('../playground/studio.webp?v=atlas', import.meta.url);
  return studio.decode();
}

function posterField(ctx, w, h, frame) {
  if (studio.complete && studio.naturalWidth) {
    const width = h * studio.naturalWidth / studio.naturalHeight;
    ctx.drawImage(studio, (w - width) / 2, 0, width, h);
    return;
  }
  // Keep the original landscape as a fallback if the studio photo is unavailable.
  const pals = [
    { sky: ['#1d2b4a', '#6a5f86', '#e79a7c', '#f6c79a'], sunHaze: '#ffd2a1', ridge: ['#2c2a43', '#3f3a58', '#5d5373', '#857595', '#b096a4'], ridgeLow: ['#15142a', '#24223a', '#3b3653', '#5f5675', '#8c7890'], mist: 'rgba(245,190,160,0.35)', water: ['#d39b84', '#5a4c66', '#1c1c30'], glint: 'rgba(255,220,190,0.7)' },
    { sky: ['#9cc2d8', '#cfe2ea', '#f2f1e8'], sunHaze: '#fff8e6', ridge: ['#3e5a52', '#58756a', '#7f988d', '#a9bab2', '#c9d5cf'], ridgeLow: ['#1f302b', '#33493f', '#55695f', '#83968c', '#aebcb5'], mist: 'rgba(235,242,240,0.55)', water: ['#6d8f93', '#3a5559', '#1d2f33'], glint: 'rgba(255,255,255,0.6)' },
    { sky: ['#f3b678', '#f7d29f', '#fbe9cc'], sunHaze: '#fff1d0', ridge: ['#b8693d', '#c97f4f', '#d99a66', '#e6b585', '#efcca4'], ridgeLow: ['#7a3a1c', '#9a5230', '#b9724a', '#cf9468', '#e2b38b'], mist: 'rgba(255,230,190,0.4)', water: ['#c98a5b', '#8a5536', '#4a2a18'], glint: 'rgba(255,240,210,0.6)' },
  ];
  landscape(ctx, w, h, pals[frame % 3], 300 + frame * 17, { horizon: frame === 2 ? 0.7 : 0.6, ridges: 5, water: frame !== 2, sun: frame === 0 ? [0.5, 0.5] : frame === 2 ? [0.3, 0.45] : null });
  grain(ctx, w, h, 9, frame + 1);
}

function posterAbout(ctx, w, h, frame, theme, about) {
  const dark = theme !== 'light';
  ctx.fillStyle = dark ? '#050505' : '#ffffff'; ctx.fillRect(0, 0, w, h);
  // a soft overhead light, like a spot on a stage wall
  const g = ctx.createRadialGradient(w * 0.42, -h * 0.25, 0, w * 0.42, -h * 0.25, h * 1.25);
  g.addColorStop(0, dark ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.035)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  grain(ctx, w, h, dark ? 7 : 4, 31);
  const size = 54;
  const setFont = () => { ctx.font = `500 ${size}px "Archivo", ${FONT_SANS}`; if ('fontStretch' in ctx) ctx.fontStretch = 'expanded'; };
  setFont();
  const maxW = w * 0.8; const rows = []; let row = [];
  for (const wd of about.split(' ')) { const t = [...row, wd].join(' '); if (ctx.measureText(t).width > maxW && row.length) { rows.push(row.join(' ')); row = [wd]; } else row.push(wd); }
  rows.push(row.join(' '));
  const lh = size * 1.18; const y0 = h * 0.76 - (rows.length - 1) * lh;
  ctx.fillStyle = dark ? '#b3a554' : '#1d1d1b'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-0.5px';
  rows.forEach((r, i) => { setFont(); ctx.fillText(r, w * 0.1, y0 + i * lh); });
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
}

const DRAW = { elmera: posterElmera, nordlys: posterNordlys, atlas: posterAtlas, fjord: posterFjord, polar: posterPolar, field: posterField };

export const FRAME_COUNT = { elmera: 4, nordlys: 3, atlas: 3, fjord: 3, polar: 3, field: 3, about: 1 };

const cache = new Map();
export function drawPoster(id, frame = 0, { label = null, theme = 'dark', about = '', scale = 1, labelColor = '#ffffff' } = {}) {
  const key = [id, frame, label, theme, scale].join('|');
  if (cache.has(key)) return cache.get(key);
  const w = Math.round(W * scale), h = Math.round(H * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.save(); ctx.scale(scale, scale);
  if (id === 'about') posterAbout(ctx, W, H, frame, theme, about);
  else DRAW[id](ctx, W, H, frame);
  if (label) {
    // legibility scrim, then label bottom-left and arrow button bottom-right (ring cards)
    const g = ctx.createLinearGradient(0, H * 0.62, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, id === 'about' && theme === 'light' ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.38)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.62, W, H * 0.38);
    text(ctx, label, 52, H - 56, { size: 50, weight: 400, color: id === 'about' && theme === 'light' ? '#14231c' : labelColor, track: -0.8 });
    arrowBtn(ctx, W - 78, H - 70, 21, '#0b0b0b', '#ffffff');
  }
  ctx.restore();
  cache.set(key, c);
  return c;
}

export function posterURL(id, frame, opts) {
  return drawPoster(id, frame, opts).toDataURL('image/jpeg', 0.9);
}
