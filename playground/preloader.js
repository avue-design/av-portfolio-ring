// Gooey preloader for Studio Module, shown once per browser session.
// Five drops spiral into a growing centre drop while an SVG goo filter fuses
// them; a rolling counter steps 0 → 100 in four bursts as it crosses the
// bottom of the screen; then the studio opens through an expanding circle.
// Click, tap, Escape, Enter or Space skips it.
const root = document.documentElement;
const loader = document.querySelector('.pl');
const SEEN = 'studio:preloaded';

if (loader && !root.classList.contains('pl-off')) run();

function run() {
  const svg = loader.querySelector('.pl-goo');
  const blur = svg.querySelector('feGaussianBlur');
  const count = loader.querySelector('.pl-count');
  const skip = loader.querySelector('.pl-skip');
  const image = document.querySelector('.scene img');
  const others = [...document.body.children].filter(el => el !== loader);
  others.forEach(el => { el.inert = true; });
  document.addEventListener('DOMContentLoaded', () => {
    [...document.body.children].forEach(el => { if (el !== loader) el.inert = true; });
  }, { once: true });

  const ease = {
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
    out: t => 1 - (1 - t) ** 3,
    inOutQuart: t => (t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  };
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // Counter: three rolling strips (hundreds holds a blank and a 1).
  const strips = [['', '1'], [...'01234567890'], [...'01234567890']].map((cells, i) => {
    const digit = document.createElement('span');
    digit.className = 'pl-digit';
    const strip = document.createElement('span');
    strip.className = 'pl-strip' + (i === 0 ? ' is-hundreds' : '');
    for (const c of cells) strip.append(Object.assign(document.createElement('span'), { textContent: c }));
    digit.append(strip);
    count.append(digit);
    return strip;
  });

  // Satellite drops: radius (share of the centre drop's final size), start angle, orbit share.
  const drops = [[.34, -1.25, .92], [.26, -.45, .7], [.4, .55, .78], [.22, 1.75, .84], [.3, 2.85, .96]];
  const NS = 'http://www.w3.org/2000/svg';
  const group = svg.querySelector('g');
  const centre = document.createElementNS(NS, 'circle');
  group.append(centre);
  const satellites = drops.map(() => group.appendChild(document.createElementNS(NS, 'circle')));

  let w = 0, h = 0, unit = 0;
  const resize = () => {
    w = innerWidth; h = innerHeight; unit = Math.min(w, h);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  };
  resize();
  addEventListener('resize', resize);

  // Progress steps 0 → 25 → 50 → 75 → 100, a burst every ~0.62s. The last
  // step waits for the studio image (at most 6s), like a real loader.
  const loaded = new Promise(resolve => {
    if (!image || image.complete) resolve();
    else { image.addEventListener('load', resolve, { once: true }); image.addEventListener('error', resolve, { once: true }); }
    setTimeout(resolve, 6000);
  });
  let ready = false;
  loaded.then(() => { ready = true; });
  // Every timing below is multiplied by SPEED (0.6 = 40% faster than the first cut).
  const SPEED = .6;
  const steps = [.3, .92, 1.54, 2.16].map(s => s * SPEED);
  const BURST = .46 * SPEED;
  let from = 0, to = 0, burstAt = 0, step = 0;
  let value = 0;
  let revealAt = null;
  let skipped = false;
  const start = performance.now();

  const finish = () => {
    if (revealAt !== null) return;
    revealAt = performance.now();
  };
  const skipNow = event => {
    if (event?.type === 'keydown' && !['Escape', 'Enter', ' '].includes(event.key)) return;
    event?.preventDefault();
    skipped = true;
    value = 100;
    finish();
  };
  loader.addEventListener('click', skipNow);
  addEventListener('keydown', skipNow);
  skip.focus({ preventScroll: true });

  function frame(now) {
    const t = (now - start) / 1000;
    // advance the counter
    if (revealAt === null) {
      if (step < 4 && t >= steps[step] && (step < 3 || ready)) {
        from = value; to = (step + 1) * 25; burstAt = t; step++;
      }
      value = from + (to - from) * ease.inOut(clamp01((t - burstAt) / BURST));
      if (step === 4 && value >= 100 && t - burstAt > BURST + .08 * SPEED) finish();
    }
    const p = value / 100;
    const shown = Math.round(value);
    if (+loader.getAttribute('aria-valuenow') !== shown) loader.setAttribute('aria-valuenow', shown);

    // rolling digits: ones roll continuously, tens and hundreds roll on the carry
    const ones = value % 10 + (value >= 100 ? 10 : 0);
    const tens = Math.floor(value / 10) % 10 + Math.max(0, value % 10 - 9) + (value >= 100 ? 10 : 0);
    const hundreds = clamp01(value - 99);
    const roll = [hundreds, Math.min(10, tens), Math.min(10, ones)];
    strips.forEach((s, i) => { s.style.transform = `translateY(${-roll[i]}em)`; });
    const gutter = Math.min(40, w * .025);
    count.style.transform = `translateX(${gutter + p * (w - count.offsetWidth - gutter * 2)}px)`;

    // drops spiral in; the goo strengthens as they near the centre
    const cx = w / 2, cy = h / 2;
    const big = unit * .075;
    const pull = ease.inOut(clamp01(p / .92));
    centre.setAttribute('cx', cx); centre.setAttribute('cy', cy);
    centre.setAttribute('r', (big * (.46 + .54 * p)).toFixed(2));
    drops.forEach(([size, angle, orbit], i) => {
      const a = angle + t * .9 / SPEED + pull * 2.2;
      const d = unit * .34 * orbit * (1 - pull);
      satellites[i].setAttribute('cx', (cx + Math.cos(a) * d).toFixed(2));
      satellites[i].setAttribute('cy', (cy + Math.sin(a) * d).toFixed(2));
      satellites[i].setAttribute('r', (big * size).toFixed(2));
    });
    let goo = 14 * clamp01((p - .22) / .55);

    // reveal: goo relaxes, the centre drop becomes a window onto the studio
    if (revealAt !== null) {
      const r = (now - revealAt) / 1000;
      const speed = skipped ? .55 : 1.05 * SPEED;
      const k = clamp01(r / speed);
      goo = 14 * (1 - clamp01(r / (.22 * SPEED)));
      const radius = big + (Math.hypot(w, h) / 2 + 2 - big) * ease.inOutQuart(k);
      loader.style.setProperty('--pl-hole', radius.toFixed(1) + 'px');
      svg.style.opacity = 1 - clamp01(r / (.18 * SPEED));
      count.style.opacity = 1 - clamp01(r / (.3 * SPEED));
      skip.style.opacity = 1 - clamp01(r / (.2 * SPEED));
      if (k >= 1) return done();
    }
    blur.setAttribute('stdDeviation', goo.toFixed(2));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function done() {
    removeEventListener('keydown', skipNow);
    removeEventListener('resize', resize);
    loader.remove();
    [...document.body.children].forEach(el => { el.inert = false; });
    try { sessionStorage.setItem(SEEN, '1'); } catch {}
    const title = document.querySelector('main h1');
    title?.animate([{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 700 * SPEED, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
}
