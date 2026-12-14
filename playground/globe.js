// Travel log: a dotted network globe with a visited / upcoming checklist.
//
// Edit this list to change the destinations. The order is the itinerary: each
// place draws a route to the one before and after it. `visited: false` marks an
// upcoming trip. These are sample places until André's real list is in.
const DESTINATIONS = [
  { name: 'Oslo', country: 'Norway', lat: 59.91, lon: 10.75, timeZone: 'Europe/Oslo', visited: true },
  { name: 'New York', country: 'United States', lat: 40.71, lon: -74.01, timeZone: 'America/New_York', visited: true },
  { name: 'São Paulo', country: 'Brazil', lat: -23.55, lon: -46.63, timeZone: 'America/Sao_Paulo', visited: true },
  { name: 'Cape Town', country: 'South Africa', lat: -33.92, lon: 18.42, timeZone: 'Africa/Johannesburg', visited: true },
  { name: 'Mumbai', country: 'India', lat: 19.08, lon: 72.88, timeZone: 'Asia/Kolkata', visited: false },
  { name: 'Tokyo', country: 'Japan', lat: 35.68, lon: 139.69, timeZone: 'Asia/Tokyo', visited: false },
  { name: 'Sydney', country: 'Australia', lat: -33.87, lon: 151.21, timeZone: 'Australia/Sydney', visited: false },
];

// Photos for each place, shown as a cluster of circles beside the globe. Keep the
// keys in step with the names above. The first photo is drawn largest, the rest
// get smaller down the list; six per place fills the cluster best. A photo listed
// under several places (same `src`) is one circle that glides to its new spot
// when you switch, like KIT below. These are picsum.photos placeholders with
// fixed seeds: swap each `src` for a real photo (e.g. 'photographs/oslo-1.jpg').
const photo = seed => ({ src: `https://picsum.photos/seed/${seed}/600/600`, alt: 'Placeholder photo' });
const KIT = photo('av-travel-kit');
const GALLERY = {
  'Oslo': [photo('av-oslo-1'), photo('av-oslo-2'), photo('av-oslo-3'), KIT, photo('av-oslo-4'), photo('av-oslo-5')],
  'New York': [photo('av-newyork-1'), KIT, photo('av-newyork-2'), photo('av-newyork-3'), photo('av-newyork-4'), photo('av-newyork-5')],
  'São Paulo': [photo('av-saopaulo-1'), photo('av-saopaulo-2'), photo('av-saopaulo-3'), photo('av-saopaulo-4'), KIT, photo('av-saopaulo-5')],
  'Cape Town': [photo('av-capetown-1'), photo('av-capetown-2'), KIT, photo('av-capetown-3'), photo('av-capetown-4'), photo('av-capetown-5')],
  'Mumbai': [photo('av-mumbai-1'), photo('av-mumbai-2'), photo('av-mumbai-3'), photo('av-mumbai-4'), photo('av-mumbai-5'), KIT],
  'Tokyo': [photo('av-tokyo-1'), KIT, photo('av-tokyo-2'), photo('av-tokyo-3'), photo('av-tokyo-4'), photo('av-tokyo-5')],
  'Sydney': [photo('av-sydney-1'), photo('av-sydney-2'), photo('av-sydney-3'), photo('av-sydney-4'), KIT, photo('av-sydney-5')],
};

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 900px)');
const gsap = () => (window.gsap && !reduced.matches ? window.gsap : null);
const rad = Math.PI / 180;
const ROLL = -14 * rad;          // the globe's axis leans right, like the reference
const TILT = 20;                 // the reference holds a fixed tilt and only spins in longitude
const SPIN = 3;                  // idle drift, degrees per second
const storageKey = 'studio:sample-travel';

const view = { lon: 0, lat: TILT };
const trail = { head: 1, tail: 0 };
let size = { w: 0, h: 0, cx: 0, cy: 0, r: 0 };
let selected;
let idleAt = 0;
let drag = null;
let routeTimeline;

let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(storageKey)) || {};
} catch {
  $('#notice').textContent = 'Sample destinations · Ticks last for this visit';
}

function sphere(lat, lon) {
  const c = Math.cos(lat * rad);
  return [c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad)];
}

// Spin by longitude, tilt by latitude, then lean the axis.
function project([x, y, z]) {
  const cL = Math.cos(view.lon * rad), sL = Math.sin(view.lon * rad);
  const cT = Math.cos(view.lat * rad), sT = Math.sin(view.lat * rad);
  const x1 = x * cL - z * sL, z1 = x * sL + z * cL;
  const y2 = y * cT - z1 * sT, z2 = y * sT + z1 * cT;
  const cR = Math.cos(ROLL), sR = Math.sin(ROLL);
  return {
    x: size.cx + size.r * (x1 * cR - y2 * sR),
    y: size.cy - size.r * (x1 * sR + y2 * cR),
    z: z2,
  };
}

const places = DESTINATIONS.map(d => ({
  ...d,
  visited: saved[d.name] ?? d.visited,
  point: sphere(d.lat, d.lon),
  clock: new Intl.DateTimeFormat('en-GB', { timeZone: d.timeZone, timeStyle: 'short' }),
}));

// Land dots, sampled from the Natural Earth mask at even spacing along each parallel.
const dots = [];
const atlas = new Image();
atlas.onload = () => {
  const mask = document.createElement('canvas');
  mask.width = 1440;
  mask.height = 720;
  const mctx = mask.getContext('2d', { willReadFrequently: true });
  mctx.drawImage(atlas, 0, 0, mask.width, mask.height);
  const pixels = mctx.getImageData(0, 0, mask.width, mask.height).data;
  const step = 1.6;
  for (let lat = -84; lat < 84; lat += step) {
    const lonStep = step / Math.cos(lat * rad);
    for (let lon = -180; lon < 180; lon += lonStep) {
      const px = Math.floor((lon + 180) * 4), py = Math.floor((90 - lat) * 4);
      if (pixels[4 * (py * mask.width + px)] > 126) dots.push(sphere(lat, lon));
    }
  }
};
atlas.src = 'atlas.webp';

const meridians = [];
for (let lon = 0; lon < 180; lon += 30) {
  meridians.push(Array.from({ length: 181 }, (_, i) => sphere(i * 2 - 180, lon)));
}

// A raised great-circle arc; long hops fly higher.
function arc(start, end) {
  const dot = start.reduce((sum, v, i) => sum + v * end[i], 0);
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
  const axis = start.map((v, i) => end[i] - v * dot);
  const length = Math.hypot(...axis);
  if (length < 1e-6) return [];
  const height = Math.min(.42, .08 + angle * .16);
  return Array.from({ length: 121 }, (_, j) => {
    const t = j / 120;
    const r = 1 + height * Math.sin(Math.PI * t);
    return start.map((v, i) => r * (v * Math.cos(t * angle) + axis[i] / length * Math.sin(t * angle)));
  });
}

// The sphere hides a point when it is behind it and inside its disc.
const hidden = p => p.z < 0 && Math.hypot(p.x - size.cx, p.y - size.cy) < size.r;

function strokePath(points, from = 0, to = 1) {
  const last = points.length - 1;
  const a = Math.floor(from * last), b = Math.ceil(to * last);
  ctx.beginPath();
  let pen = false;
  for (let i = a; i <= b; i++) {
    const p = project(points[i]);
    if (hidden(p)) { pen = false; continue; }
    pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    pen = true;
  }
  ctx.stroke();
}

function draw() {
  const { w, h, cx, cy, r } = size;
  if (!w) return;
  ctx.clearRect(0, 0, w, h);

  // body, rim and meridians
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#141414';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,242,239,.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242,242,239,.055)';
  for (const line of meridians) {
    ctx.beginPath();
    let pen = false;
    for (const point of line) {
      const p = project(point);
      if (p.z < 0) { pen = false; continue; }
      pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      pen = true;
    }
    ctx.stroke();
  }

  // land dots, faded toward the rim
  const dotSize = Math.max(1.2, r * .0055);
  const buckets = [[], [], [], []];
  for (const point of dots) {
    const p = project(point);
    if (p.z <= 0) continue;
    buckets[Math.min(3, Math.floor(p.z * 4))].push(p);
  }
  ctx.fillStyle = 'rgb(138,138,133)';
  buckets.forEach((list, i) => {
    ctx.globalAlpha = .2 + i * .22;
    for (const p of list) ctx.fillRect(p.x - dotSize / 2, p.y - dotSize / 2, dotSize, dotSize);
  });
  ctx.globalAlpha = 1;

  // routes from the selected place
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(242,242,239,.9)';
  for (const route of selected.routes) {
    if (trail.head <= trail.tail) continue;
    ctx.setLineDash(route.planned ? [3, 4] : []);
    strokePath(route.points, trail.tail, trail.head);
    if (trail.head < 1) {
      const p = project(route.points[Math.round(trail.head * (route.points.length - 1))]);
      if (!hidden(p)) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = '#f2f2ef';
        ctx.fill();
      }
    }
  }
  ctx.setLineDash([]);

  // markers and their labels
  for (const place of places) {
    const p = project(place.point);
    const fade = Math.max(0, Math.min(1, (p.z - .02) / .18));
    const tip = place.tip;
    if (fade > 0) {
      const s = place === selected ? 7 : 4.5;
      ctx.globalAlpha = fade;
      if (place.visited) {
        ctx.fillStyle = '#f2f2ef';
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      } else {
        ctx.strokeStyle = '#f2f2ef';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x - s / 2 + .6, p.y - s / 2 + .6, s - 1.2, s - 1.2);
      }
      ctx.globalAlpha = 1;
      tip.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, calc(-100% - 10px))`;
    }
    tip.style.opacity = fade.toFixed(3);
    tip.style.visibility = fade > .05 ? 'visible' : 'hidden';
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  const busy = drag || (window.gsap && window.gsap.isTweening(view));
  if (!busy && !reduced.matches && now > idleAt) view.lon += SPIN * dt;
  draw();
  requestAnimationFrame(frame);
}

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = stage.clientWidth, h = stage.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(stage);
  const top = -parseFloat(css.marginTop) || 0, bottom = -parseFloat(css.marginBottom) || 0;
  const side = -parseFloat(css.marginLeft) || 0;
  const innerW = w - side * 2, innerH = h - top - bottom;
  const r = Math.min(innerW, innerH) * (narrow.matches ? .44 : .42);
  size = { w, h, cx: w / 2, cy: top + innerH / 2, r };
}

// Rolling city name in the pill.
function setPillCity(name) {
  const box = $('#city');
  box.setAttribute('aria-label', name);
  const chars = [...name].map(c => {
    const span = document.createElement('span');
    span.className = 'char';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = c;
    return span;
  });
  const g = gsap();
  if (!g || !box.childElementCount) {
    box.replaceChildren(...chars);
    return;
  }
  const old = [...box.children];
  g.killTweensOf(old);
  g.to(old, {
    yPercent: -110, opacity: 0, duration: .2, stagger: .012, ease: 'power2.in',
    onComplete: () => {
      box.replaceChildren(...chars);
      g.from(chars, { yPercent: 110, opacity: 0, duration: .45, stagger: .018, ease: 'power3.out' });
    },
  });
}

function playRoutes() {
  routeTimeline?.kill();
  const g = gsap();
  if (!g) {
    Object.assign(trail, { head: 1, tail: 0 });
    return;
  }
  Object.assign(trail, { head: 0, tail: 0 });
  routeTimeline = g.timeline({ repeat: -1, repeatDelay: .5, delay: .35 })
    .set(trail, { head: 0, tail: 0 })
    .to(trail, { head: 1, duration: 1.5, ease: 'power2.inOut' })
    .to(trail, { tail: 1, duration: 1.2, ease: 'power2.in' }, '+=1.8');
}

function select(place, { instant = false } = {}) {
  const previous = selected;
  selected = place;
  const index = places.indexOf(place);
  place.routes = [places[index - 1], places[index + 1]].filter(Boolean).map(other => ({
    points: arc(place.point, other.point),
    planned: !other.visited || !place.visited,
  }));
  for (const p of places) {
    p.tip.classList.toggle('is-focus', p === place);
    p.tip.setAttribute('aria-pressed', p === place);
    p.button.setAttribute('aria-pressed', p === place);
  }
  setPillCity(place.name);
  showGallery(place, { instant });
  playRoutes();

  const lon = place.lon + Math.round((view.lon - place.lon) / 360) * 360;
  const target = { lon, lat: TILT };
  const g = gsap();
  if (g && !instant) {
    g.to(view, { ...target, duration: .9, ease: 'power3.out', overwrite: 'auto' });
    if (previous !== place) {
      g.fromTo(place.tip.querySelector('.tip-text'), { yPercent: 110 }, { yPercent: 0, duration: .5, ease: 'power3.out' });
    }
  } else {
    Object.assign(view, target);
  }
  idleAt = performance.now() + 900;
}

// ---------------------------------------------------------------------------
// Photo bubbles. Each place's circles are packed by a small simulation: they
// start on a spiral, get pulled to the middle (more gently along the long side,
// so the cluster takes the shape of its box) and pushed apart where they touch.
// On a switch, circles both places share glide (rising a beat before they slide,
// so the path bows), the rest pop out, and new ones grow out from the middle.
const field = $('#bubbles');
const GAP = 10;
const SIZES = [1, .78, .62, .5, .34, .22]; // photo sizes by position in a place's list
const WORD_SIZE = { name: .46, status: .36 };
const bubbles = new Map();                     // key -> { el, img, ... }
let fieldSize = { w: 0, h: 0 };
let shown = null;                              // place whose circles are showing
let gallerySwitch;

// Cubic-bezier easing, solved for x by bisection.
function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return x => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      f(x1, x2, t) < x ? lo = t : hi = t;
    }
    return f(y1, y2, (lo + hi) / 2);
  };
}
const easeOut = bezier(.3, .9, .1, 1);         // quick start, long settle
const easeInOut = bezier(.7, 0, .15, .95);     // slow start, hard middle
const easeLift = bezier(.5, 0, .2, 1);         // leads easeInOut a little: the rise before the slide

function bubble(key, make) {
  if (bubbles.has(key)) return bubbles.get(key);
  const el = document.createElement('div');
  el.className = 'bubble';
  el.setAttribute('aria-hidden', 'true');
  const inner = document.createElement('div');
  inner.className = 'bubble-inner';
  el.append(inner);
  const b = { key, el, inner, x: 0, y: 0, scale: 0 };
  make(b);
  field.append(el);
  bubbles.set(key, b);
  return b;
}

function circlesFor(place) {
  const list = (GALLERY[place.name] || []).slice(0, SIZES.length).map((p, i) => {
    const b = bubble(`img:${p.src}`, b => {
      b.img = document.createElement('img');
      b.img.alt = p.alt;
      b.img.decoding = 'async';
      b.img.draggable = false;
      b.src = p.src;
      b.inner.append(b.img);
    });
    return { b, size: SIZES[i] };
  });
  const name = bubble(`name:${place.name}`, b => {
    b.el.classList.add('bubble-word', 'tone-light');
    b.inner.innerHTML = '<span></span>';
    b.inner.firstChild.textContent = place.name;
  });
  const status = bubble(`status:${place.visited}`, b => {
    b.el.classList.add('bubble-word', place.visited ? 'tone-green' : 'tone-bone');
    b.inner.innerHTML = `<span>${place.visited ? 'Visited' : 'Up next'}</span>`;
  });
  // word circles sit among the photos, in a different spot for each place
  const seed = hash(place.name);
  list.splice(1 + seed % 3, 0, { b: name, size: WORD_SIZE.name });
  list.splice(4 + (seed >> 3) % 3, 0, { b: status, size: WORD_SIZE.status });
  return list;
}

// A stable number per place, so each one packs differently but always the same way.
const hash = text => [...text].reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);

function pack(items, w, h, seed = 0) {
  if (!items.length || !w || !h) return [];
  // Size the circles so the cluster fills roughly half the box.
  const weights = items.map(it => .28 + .72 * it.size);
  const area = weights.reduce((sum, k) => sum + k * k, 0);
  const unit = Math.sqrt(w * h * .54 / (Math.PI * area));
  const nodes = weights.map((k, i) => {
    const angle = i * 2.39996 + (seed % 628) / 100, dist = Math.sqrt(i) * unit * .9;
    return { r: k * unit, x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
  });
  const aspect = w / h;
  const pullX = .06 * Math.min(1, 1 / aspect), pullY = .06 * Math.min(1, aspect);
  for (let step = 0; step < 320; step++) {
    for (const n of nodes) { n.x -= n.x * pullX; n.y -= n.y * pullY; }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          const min = a.r + b.r + GAP;
          if (d >= min) continue;
          if (d < 1e-3) { dx = 1; dy = 0; d = 1; }
          const push = (min - d) / d, ma = b.r * b.r / (a.r * a.r + b.r * b.r);
          a.x -= dx * push * ma; a.y -= dy * push * ma;
          b.x += dx * push * (1 - ma); b.y += dy * push * (1 - ma);
        }
      }
    }
  }
  // Centre the cluster and shrink it if it spills out of the box.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, n.x - n.r); x1 = Math.max(x1, n.x + n.r);
    y0 = Math.min(y0, n.y - n.r); y1 = Math.max(y1, n.y + n.r);
  }
  const fit = Math.min(1, (w - 4) / (x1 - x0), (h - 4) / (y1 - y0));
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return nodes.map(n => ({ x: w / 2 + (n.x - mx) * fit, y: h / 2 + (n.y - my) * fit, d: 2 * n.r * fit }));
}

function layout(place) {
  const items = circlesFor(place);
  const spots = pack(items, fieldSize.w, fieldSize.h, hash(place.name));
  return items.map((it, i) => ({ b: it.b, ...spots[i] }));
}

function apply(b) {
  b.el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0) scale(${b.scale.toFixed(4)})`;
  const on = b.scale > .001 && b.alpha !== 0;
  b.el.style.visibility = on ? 'inherit' : 'hidden';
  b.el.style.opacity = b.alpha ?? 1;
}

function showGallery(place, { instant = false } = {}) {
  const box = fieldSize.box;
  $('#gallery-city').textContent = place.name;
  field.setAttribute('aria-label', `Photos from ${place.name}`);
  if (!box) { shown = place; return; }
  const next = layout(place);
  const incoming = new Set(next.map(n => n.b));
  for (const { b } of next) {
    if (b.img && !b.img.src) b.img.src = b.src;
    b.el.setAttribute('aria-hidden', 'false');
  }

  gallerySwitch?.kill();
  const g = gsap();
  shown = place;
  if (!g || instant) {
    for (const b of bubbles.values()) {
      const n = next.find(n => n.b === b);
      Object.assign(b, n ? { x: n.x, y: n.y, scale: n.d / box, alpha: 1 } : { scale: 0, alpha: 0 });
      if (!n) b.el.setAttribute('aria-hidden', 'true');
      if (b.img) b.img.style.transform = '';
      apply(b);
    }
    return;
  }

  const tl = g.timeline({ onUpdate: () => bubbles.forEach(apply) });
  gallerySwitch = tl;
  // old circles pop out
  const leaving = [...bubbles.values()].filter(b => !incoming.has(b) && b.scale > .001);
  leaving.forEach((b, i) => {
    b.el.setAttribute('aria-hidden', 'true');
    tl.to(b, { scale: 0, alpha: 0, duration: .3, ease: easeInOut }, i * .012);
  });
  // shared circles glide and resize; new ones grow out from the middle
  let born = 0;
  for (const n of next) {
    const b = n.b, scale = n.d / box;
    if (b.scale > .001 && b.alpha > 0) {   // showing, or caught mid-pop: carry on from here
      tl.to(b, { x: n.x, scale, alpha: 1, duration: .85, ease: easeInOut }, .06);
      tl.to(b, { y: n.y, duration: .85, ease: easeLift }, .06);
    } else {
      const at = .18 + born++ * .05;
      const cx = fieldSize.w / 2, cy = fieldSize.h / 2;
      tl.fromTo(b, { x: cx + (n.x - cx) * .55, y: cy + (n.y - cy) * .55, scale: 0, alpha: 1 },
        { x: n.x, y: n.y, scale, duration: .62, ease: easeOut, immediateRender: false }, at);
      if (b.img) tl.fromTo(b.img, { scale: 1.16 }, { scale: 1, duration: .9, ease: easeOut, immediateRender: false }, at);
    }
  }
}

function resizeGallery() {
  const w = field.clientWidth, h = field.clientHeight;
  if (!w || !h || (w === fieldSize.w && h === fieldSize.h)) return;
  // Draw every circle at the largest size any place needs, and scale down from there.
  fieldSize = { w, h, box: 0 };
  const box = Math.ceil(Math.max(...places.map(p => Math.max(...layout(p).map(n => n.d)))));
  fieldSize.box = box;
  field.style.setProperty('--box', `${box}px`);
  if (shown) showGallery(shown, { instant: true });
}

// Fetch the other places' photos once the page is idle, so a switch never grows empty circles.
const preload = () => bubbles.forEach(b => { if (b.img && !b.img.src) b.img.src = b.src; });
addEventListener('load', () => (window.requestIdleCallback || setTimeout)(preload, { timeout: 2000 }));

function summary() {
  const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const say = n => words[n] ?? String(n);
  const seen = places.filter(p => p.visited).length;
  const next = places.length - seen;
  $('#summary').textContent = next
    ? `${say(seen)} visited, ${say(next).toLowerCase()} to go.`
    : `${say(seen)} places, all visited.`;
  $('#count').textContent = `${places.length} places`;
}

function group() {
  for (const place of places) {
    $(place.visited ? '#visited' : '#upcoming').append(place.row);
    place.tip.classList.toggle('upcoming', !place.visited);
  }
  $('#visited-count').textContent = $('#visited').childElementCount;
  $('#upcoming-count').textContent = $('#upcoming').childElementCount;
  summary();
}

function tick() {
  for (const place of places) place.time.textContent = place.clock.format(new Date());
}

for (const place of places) {
  const tip = document.createElement('button');
  tip.className = 'tip';
  tip.innerHTML = '<span class="tip-mask"><span class="tip-text"></span></span>';
  tip.querySelector('.tip-text').textContent = place.name;
  tip.setAttribute('aria-label', `${place.name}, ${place.country}`);
  stage.append(tip);

  const row = document.createElement('li');
  row.className = 'row';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = place.visited;
  check.setAttribute('aria-label', `Visited ${place.name}`);
  const button = document.createElement('button');
  const name = document.createElement('b');
  name.textContent = place.name;
  const country = document.createElement('small');
  country.textContent = place.country;
  const time = document.createElement('time');
  button.append(name, country, time);
  row.append(check, button);
  Object.assign(place, { tip, row, button, time });

  tip.onclick = button.onclick = () => select(place);
  check.onchange = () => {
    place.visited = check.checked;
    saved[place.name] = place.visited;
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      $('#notice').textContent = 'Sample destinations · Ticks last for this visit';
    }
    group();
    check.focus({ preventScroll: true });
    select(place);
  };
}

const step = direction => select(places[(places.indexOf(selected) + direction + places.length) % places.length]);
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);

// Drag to spin, with a little inertia on release.
stage.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest('.tip')) return;
  window.gsap?.killTweensOf(view);
  drag = { x: event.clientX, y: event.clientY, lon: view.lon, lat: view.lat, t: event.timeStamp, vx: 0, vy: 0 };
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-dragging');
});
stage.addEventListener('pointermove', event => {
  if (!drag || !event.isPrimary) return;
  const k = 57.3 / size.r * .9;
  const lon = drag.lon - (event.clientX - drag.x) * k;
  const lat = Math.max(-70, Math.min(70, drag.lat + (event.clientY - drag.y) * k));
  const dt = Math.max(8, event.timeStamp - drag.t);
  drag.vx = (lon - view.lon) / dt;
  drag.vy = (lat - view.lat) / dt;
  drag.t = event.timeStamp;
  view.lon = lon;
  view.lat = lat;
});
const release = event => {
  if (!drag || !event.isPrimary) return;
  const g = gsap();
  if (g && event.timeStamp - drag.t < 80) {
    g.to(view, {
      lon: view.lon + Math.max(-90, Math.min(90, drag.vx * 260)),
      lat: Math.max(-70, Math.min(70, view.lat + drag.vy * 160)),
      duration: 1.1, ease: 'power3.out',
    });
  }
  drag = null;
  stage.classList.remove('is-dragging');
  idleAt = performance.now() + 1500;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('keydown', event => {
  const delta = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, 15], ArrowDown: [0, -15] }[event.key];
  if (!delta || event.target !== stage) return;
  event.preventDefault();
  const target = { lon: view.lon + delta[0], lat: Math.max(-70, Math.min(70, view.lat + delta[1])) };
  const g = gsap();
  g ? g.to(view, { ...target, duration: .6, ease: 'power3.out', overwrite: 'auto' }) : Object.assign(view, target);
  idleAt = performance.now() + 1500;
});

group();
tick();
setInterval(tick, 15000);
new ResizeObserver(resize).observe(stage);
resize();
new ResizeObserver(resizeGallery).observe(field);
select(places[0], { instant: true });
requestAnimationFrame(frame);
