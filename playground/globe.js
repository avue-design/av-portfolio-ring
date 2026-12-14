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
select(places[0], { instant: true });
requestAnimationFrame(frame);
