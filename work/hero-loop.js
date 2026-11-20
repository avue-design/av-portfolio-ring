// Case hero: a looping two-scene film like the reference's (dashboard <-> object), and the scroll
// collapse: the card holds near the top while the page rises into it, cut away from the bottom.
import { BRANDS, ramp } from './common.js';

const hero = document.querySelector('.hero-media');
const fan = document.getElementById('fan');
const shot = new URLSearchParams(location.search).get('shot');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (hero && fan) {
  // ---- scene: token dashboard that re-themes itself brand by brand ----
  const sw = document.createElement('div');
  sw.className = 'hl-scene hl-switch is-off';
  sw.setAttribute('aria-hidden', 'true');
  sw.innerHTML = `
    <div class="hl-panel">
      <span class="hl-k">Button / primary</span>
      <span class="hl-brand"><i></i><span class="hl-bname"></span></span>
      <div class="hl-btns"><span class="hl-btn p">Get a quote</span><span class="hl-btn s">Compare plans</span></div>
    </div>
    <div class="hl-panel">
      <span class="hl-k">Tokens resolved</span>
      <span class="hl-num">0</span>
      <span class="hl-sub">from one Figma file</span>
      <div class="hl-ramp">${'<i></i>'.repeat(10)}</div>
      <div class="hl-bar"><b></b></div>
      <div class="hl-check"><span>check-ramps</span><span class="hl-state ok">ok</span></div>
    </div>`;
  hero.appendChild(sw);
  const num = sw.querySelector('.hl-num'), bname = sw.querySelector('.hl-bname'), bar = sw.querySelector('.hl-bar b'), state = sw.querySelector('.hl-state');
  const cells = [...sw.querySelectorAll('.hl-ramp i')];
  const RAMPS = Object.fromEntries(BRANDS.map(b => [b.id, ramp(b)]));
  function applyBrand(k) {
    const b = BRANDS[k % BRANDS.length], r = RAMPS[b.id];
    sw.style.setProperty('--b5', r[5]); sw.style.setProperty('--b4', r[4]); sw.style.setProperty('--b3', r[2]);
    sw.style.setProperty('--on', b.id === 'ge' || b.id === 'bedrift' ? '#fff' : '#fff');
    bname.textContent = b.name;
    cells.forEach((c, i) => { c.style.background = r[i]; });
    const fail = b.id === 'ge';
    state.textContent = fail ? 'GE 800 / 900: 0.4 L*' : 'ok';
    state.className = 'hl-state ' + (fail ? 'warn' : 'ok');
  }
  applyBrand(0);

  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function countTo(n, ms) {
    const t0 = performance.now();
    await new Promise(res => { const f = now => { const k = Math.min(1, (now - t0) / ms); const e = 1 - Math.pow(1 - k, 3);
      num.textContent = Math.round(n * e); bar.style.width = (e * 100).toFixed(1) + '%'; k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
  }

  // ---- the loop: dashboard (brands cycle, counter ticks) -> fan breathes -> again ----
  async function loop() {
    let k = 0;
    for (;;) {
      if (document.hidden || !heroVisible) { await wait(500); continue; }
      sw.classList.remove('is-off'); fan.classList.add('is-off');
      num.textContent = '0'; bar.style.width = '0%';
      countTo(603, 1400);
      for (let i = 0; i < BRANDS.length; i++) { applyBrand(k++); await wait(900); }
      fan.classList.add('is-closed'); sw.classList.add('is-off'); fan.classList.remove('is-off');
      await wait(250); fan.classList.remove('is-closed');
      await wait(2600); fan.classList.add('is-closed'); await wait(1300); fan.classList.remove('is-closed');
      await wait(900);
    }
  }
  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting && scrollY < hero.offsetHeight; }).observe(hero);
  addEventListener('scroll', () => { heroVisible = scrollY < hero.offsetHeight; }, { passive: true });
  if (!shot && !reduced) setTimeout(loop, 1600);

  // ---- scroll collapse ----
  if (!shot) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const H = hero.offsetHeight;
      const s = Math.max(0, Math.min(scrollY, H + 40));
      if (s <= 0) { hero.style.transform = ''; hero.style.clipPath = ''; hero.style.webkitMaskImage = hero.style.maskImage = ''; return; }
      hero.style.transform = `translate3d(0, ${s}px, 0)`;
      hero.style.clipPath = `inset(0 0 ${Math.min(s, H)}px 0 round 17px)`;
      const edge = Math.max(0, H - s);
      const m = `linear-gradient(to bottom, #000 ${Math.max(0, edge - 90)}px, transparent ${edge}px)`;
      hero.style.webkitMaskImage = m; hero.style.maskImage = m;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
}
