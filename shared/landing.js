// Boots a ring landing for one direction. Each direction's index.html calls boot(config).
import { PROJECTS, PERSON, RING } from './data.js';
import { drawPoster, loadStudioPoster } from './posters.js?v=2';
import { createRing } from './ring.js';
import { createPanel } from './panel.js?v=2';

const FONTS = ['500 expanded 40px "Archivo"', 'italic 600 40px "Inter Tight"', '500 40px "Inter Tight"', '600 40px "Inter Tight"', '400 20px "DM Mono"', '500 20px "DM Mono"', '40px "Instrument Serif"', 'italic 40px "Instrument Serif"', '400 20px "DM Sans"'];

export function labelFor(id) {
  if (id === 'about') return PERSON.name;
  if (id === 'field') return 'Playground';
  return PROJECTS.find(p => p.id === id).name;
}

function metaFor(id) {
  if (id === 'about') return PERSON.role;
  if (id === 'field') return 'Studio Module';
  const p = PROJECTS.find(x => x.id === id); return `${p.tags[0]}, ${p.year}`;
}
let mcapT;
function mcap(id, instant) {
  const el = document.querySelector('.mcap'); if (!el) return;
  const apply = () => { el.querySelector('.mcap-name').textContent = labelFor(id); el.querySelector('.mcap-meta').textContent = metaFor(id); el.classList.remove('is-swap'); };
  if (instant) return apply();
  el.classList.add('is-swap'); clearTimeout(mcapT); mcapT = setTimeout(apply, 220);
}

export async function boot(cfg) {
  mcap((cfg.order || RING)[0], true);
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (shot) document.documentElement.classList.add('is-shot');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await Promise.race([Promise.allSettled([loadStudioPoster(), ...FONTS.map(f => document.fonts.load(f))]), new Promise(r => setTimeout(r, 2500))]);

  const mobile = innerWidth < 700;
  const order = cfg.order || RING;
  const items = [];
  // posters at 0.75 (cards never show wider than ~1150 device px) and one per task, so the main thread breathes
  const pscale = mobile ? 0.55 : 0.75;
  const yieldNow = () => new Promise(r => setTimeout(r, 0));
  for (let k = 0; k < (cfg.repeat ?? 2); k++) for (const id of order) {
    if (k === 0) await yieldNow();
    const canvas = drawPoster(id, 0, { label: cfg.labels === false || (mobile && document.querySelector('.mcap')) ? null : labelFor(id), theme: cfg.posterTheme || 'dark', about: PERSON.ringText, scale: pscale });
    const canvasPlain = cfg.plainToo ? drawPoster(id, 0, { label: null, theme: cfg.posterTheme || 'dark', about: PERSON.ringText, scale: pscale }) : null;
    items.push({ id, texKey: id, canvas, canvasPlain, label: labelFor(id) });
  }

  const container = document.querySelector('.gl-stage');
  const panelRoot = document.querySelector('.pn');
  let ring = null;
  const panelOrder = order;
  let openIdx = -1;

  const panel = createPanel({
    root: panelRoot, order: panelOrder, theme: cfg.theme.name, from: cfg.variant, titleSerif: !!cfg.titleSerif,
    onNav: async (kind, id) => {
      if (kind === 'close') {
        await panel.close();
      } else if (kind === 'closing') {
        // panel has expanded back to full bleed: un-zoom the GL card underneath
        const i = openIdx;
        if (i >= 0) { await ring.zoomTo(i, { to: 0, duration: 0.95 }); openIdx = -1; }
        document.documentElement.classList.remove('is-zoomed');
      } else if (kind === 'step') {
        // keep the ring in sync so closing lands on the project now shown
        const i = ring.cards.findIndex(c => c.id === id);
        if (i >= 0) {
          const cur = ring.cards[openIdx];
          cur.open = 0;
          ring.cards[i].open = 1; openIdx = i;
          const st = ring.state; const d = Math.atan2(Math.sin(ring.cards[i].base + st.rot), Math.cos(ring.cards[i].base + st.rot));
          st.rot -= d; st.target = st.rot;
          await ring.zoomTo(i, { to: 1, duration: 0.01 });
        }
      }
    },
  });

  // no WebGL: show the project list as plain links to the work page instead of an empty stage
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) {
    document.documentElement.classList.add('no-webgl');
    const list = document.querySelector('.sr-list');
    if (list) list.innerHTML = order.filter(id => id !== 'about' && id !== 'field').map(id => `<li><a href="work/index.html?from=${cfg.variant}">${labelFor(id)}</a></li>`).join('');
    return {};
  }
  ring = createRing({
    container, items, theme: cfg.theme, shot, reducedMotion, wheel: cfg.wheel !== false,
    onOpen: async (card, i) => {
      if (card.id === 'field') return location.assign('playground/');
      openIdx = i;
      document.documentElement.classList.add('is-zoomed');
      cfg.onOpenStart?.(card);
      // wait for the ring to bring the card to the front, then zoom it flat over the viewport;
      // the panel's images encode while that happens
      const warmed = panel.prewarm(card.id, card.canvas);
      await new Promise(r => setTimeout(r, 380));
      ring.zoomTo(i, { to: 1, duration: 0.9 });
      await Promise.all([warmed, new Promise(r => setTimeout(r, 790))]);
      await panel.open(card.id, { fromCanvas: card.canvas });
    },
    onFocus: card => { cfg.onFocus?.(card); mcap(card.id); },
  });
  window.__ring = ring;

  // corners
  document.querySelectorAll('[data-open]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const id = a.dataset.open;
    const i = ring.cards.findIndex(c => c.id === id);
    if (i >= 0) { const st = ring.state; st.frozen = false; ring.cards[i] && ringOpen(i); }
  }));
  function ringOpen(i) {
    if (ring.cards[i].id === 'field') return location.assign('playground/');
    const st = ring.state; const cd = ring.cards[i];
    const d = Math.atan2(Math.sin(cd.base + st.rot), Math.cos(cd.base + st.rot));
    st.target = st.rot - d;
    st.frozen = true;
    openIdx = i;
    (async () => {
      document.documentElement.classList.add('is-zoomed');
      const warmed = panel.prewarm(cd.id, cd.canvas);
      await new Promise(r => setTimeout(r, 520));
      ring.zoomTo(i, { to: 1, duration: 0.9 });
      await Promise.all([warmed, new Promise(r => setTimeout(r, 790))]);
      await panel.open(cd.id, { fromCanvas: cd.canvas });
    })();
  }
  // accessible list of projects, also the no-WebGL fallback
  const list = document.querySelector('.sr-list');
  if (list) {
    list.innerHTML = order.map(id => `<li><button data-id="${id}">${labelFor(id)}</button></li>`).join('');
    list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ringOpen(ring.cards.findIndex(c => c.id === b.dataset.id)); });
  }

  // shot presets
  if (shot === 'panel') {
    const id = q.get('p') || 'elmera';
    const i = ring.cards.findIndex(c => c.id === id);
    openIdx = i; ring.state.frozen = true;
    await ring.zoomTo(i, { to: 1, duration: 0.01 });
    await panel.open(id, { instant: true });
  }
  if (shot) {
    await new Promise(r => { const t = () => (window.__ringReady ? r() : requestAnimationFrame(t)); t(); });
    await new Promise(r => setTimeout(r, 120));
    window.__shotReady = true;
  }
  // mobile caption sits right under the focus card
  const mc = document.querySelector('.mcap');
  if (mc) {
    const place = () => { if (innerWidth > 700) { mc.style.top = ''; return; } const r = ring.cardRect(ring.focusIndex()); mc.style.top = (r.top + r.height + 26) + 'px'; mc.style.bottom = 'auto'; };
    const loop = () => { place(); requestAnimationFrame(loop); }; loop();
  }
  // corners and hint arrive after the ring starts turning in
  if (!shot && window.gsap && !reducedMotion) {
    gsap.from('.corner, .hint, .mintro, .mcap, .cap, .dock, .c-intro', { autoAlpha: 0, y: (i, el) => (el.matches('.corner--bl, .corner--br, .hint, .dock, .c-intro, .mcap, .mintro') ? 12 : -12), duration: 1.4, ease: 'expo.out', stagger: 0.06, delay: 0.9, clearProps: 'transform,opacity,visibility' });
  }
  // FULL mode (direction A): the ring melts away and every project is listed as one centred line of names
  if (cfg.full) setupFull();
  function setupFull() {
    const root = document.createElement('section');
    root.className = 'full'; root.hidden = true; root.setAttribute('aria-label', 'All projects');
    const ids = [...PROJECTS.map(p => p.id), 'field', 'about'];
    const name = id => (id === 'about' ? 'About' : labelFor(id));
    root.innerHTML = '<p class="full-list">' + ids.map((id, i) =>
      `<span class="fi"><a href="#${id}" data-id="${id}">${name(id)}</a>${i < ids.length - 1 ? '<i aria-hidden="true">·</i>' : ''}</span>`).join(' ') + '</p>' +
      '<div class="full-peek" aria-hidden="true"><img alt=""></div>';
    document.body.appendChild(root);
    const peek = root.querySelector('.full-peek'), peekImg = peek.querySelector('img');
    const thumbs = {};
    const thumb = id => thumbs[id] || (thumbs[id] = drawPoster(id, 0, { theme: cfg.posterTheme || 'dark', about: PERSON.ringText, scale: 0.4 }).toDataURL('image/jpeg', 0.85));
    let mx = innerWidth / 2, my = innerHeight / 2, px = mx, py = my, on = false, view = 'featured', busy = false;
    root.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; });
    root.querySelectorAll('a[data-id]').forEach(a => {
      a.addEventListener('pointerenter', () => { peekImg.src = thumb(a.dataset.id); on = true; peek.classList.add('is-on'); root.classList.add('is-hovering'); a.classList.add('is-hot'); });
      a.addEventListener('pointerleave', () => { on = false; peek.classList.remove('is-on'); root.classList.remove('is-hovering'); a.classList.remove('is-hot'); });
      a.addEventListener('click', e => {
        e.preventDefault();
        const cd = ring.cards.find(c => c.id === a.dataset.id);
        panel.prewarm(a.dataset.id, cd?.canvas).then(() => panel.open(a.dataset.id, { fromCanvas: cd?.canvas }));
      });
    });
    // the preview trails the pointer and leans into the motion
    const follow = () => {
      const vx = mx - px; px += (mx - px) * 0.14; py += (my - py) * 0.14;
      peek.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-108%, -18%) rotate(${Math.max(-12, Math.min(12, vx * 0.08))}deg) scale(${on ? 1 : 0.6})`;
      requestAnimationFrame(follow);
    };
    follow();
    const items = [...root.querySelectorAll('.fi')];
    const toggles = document.querySelectorAll('[data-view]');
    const mark = v => toggles.forEach(t => { const cur = t.dataset.view === v; t.classList.toggle('is-dim', !cur); if (cur) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    async function setView(v) {
      if (busy || v === view) return; busy = true; view = v; mark(v);
      document.documentElement.classList.toggle('is-full', v === 'full');
      if (v === 'full' && cfg.fullHref) {
        // the melt swallows the ring, the page washes to the projects page's paper, then we go there
        await ring.melt(1, reducedMotion ? 0.01 : 1.5);
        const wash = document.createElement('div'); wash.className = 'page-wash'; document.body.appendChild(wash);
        await gsap.to(wash, { opacity: 1, duration: reducedMotion ? 0.01 : 0.45, ease: 'power2.inOut' });
        location.href = cfg.fullHref;
        return;
      }
      if (v === 'full') {
        await ring.melt(1, reducedMotion ? 0.01 : 1.5);
        ring.pause();
        root.hidden = false;
        gsap.fromTo(items, { yPercent: 115, opacity: 0 }, { yPercent: 0, opacity: 1, duration: reducedMotion ? 0.01 : 1.1, ease: 'expo.out', stagger: 0.06 });
        gsap.fromTo(root.querySelector('.full-list'), { scale: 1.12 }, { scale: 1, duration: reducedMotion ? 0.01 : 1.8, ease: 'expo.out' });
      } else {
        await gsap.to(items, { yPercent: -115, opacity: 0, duration: reducedMotion ? 0.01 : 0.5, ease: 'power3.in', stagger: 0.025 });
        root.hidden = true; ring.resume();
        await ring.melt(0, reducedMotion ? 0.01 : 1.2);
      }
      busy = false;
    }
    toggles.forEach(t => t.addEventListener('click', e => { e.preventDefault(); setView(t.dataset.view); }));
    addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'full' && !panel.isOpen) setView('featured'); });
    addEventListener('pageshow', ev => { if (ev.persisted) { busy = false; view = 'featured'; } });
    if (q.get('view') === 'full') setTimeout(() => setView('full'), shot ? 0 : 1200);
  }

  // custom cursor over the stage (mouse only)
  if (cfg.cursor && matchMedia('(hover: hover) and (pointer: fine)').matches && !shot) {
    const cur = document.createElement('div'); cur.className = 'cursor'; cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<div class="cursor-disc"></div><span class="cursor-label">Open</span>';
    document.body.appendChild(cur); document.documentElement.classList.add('has-cursor');
    const label = cur.querySelector('.cursor-label');
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    const canvas = container.querySelector('canvas');
    const refresh = () => {
      const over = document.elementFromPoint(x, y) === canvas && !document.documentElement.classList.contains('panel-open') && !ring.state.frozen;
      cur.classList.toggle('is-on', over);
      const hov = ring.state.hoverIdx >= 0;
      cur.classList.toggle('is-open', over && hov && !ring.state.dragging);
    };
    addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; refresh(); });
    // scrolling (direction C) moves the page under a still mouse
    addEventListener('scroll', refresh, { passive: true });
    addEventListener('pointerdown', () => cur.classList.add('is-down'));
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    const follow = () => { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; cur.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(follow); };
    follow();
  }

  // leaving for another page: fade the stage out first
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href === './' || a.dataset.view) return;
    e.preventDefault();
    document.documentElement.classList.add('is-leaving');
    setTimeout(() => { location.href = a.href; }, 420);
  });
  addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    document.documentElement.classList.remove('is-leaving', 'is-full');
    document.querySelectorAll('.page-wash').forEach(w => w.remove());
    ring.resume(); ring.state.melt = 0; ring.state.frozen = false;
    document.querySelectorAll('[data-view]').forEach(t => { const cur = t.dataset.view === 'featured'; t.classList.toggle('is-dim', !cur); if (cur) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  });
  // The About link opens its panel after the intro.
  if (location.hash === '#about' && !shot) {
    setTimeout(() => {
      const index = ring.cards.findIndex(card => card.id === 'about');
      if (index >= 0) ringOpen(index);
    }, 2600);
  }

  // warm every project's panel images in idle time after the intro
  if (!shot) {
    const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
    const ids = [...new Set(order)];
    setTimeout(() => { const next = () => { const id = ids.shift(); if (!id) return; const cd = ring.cards.find(c => c.id === id); panel.prewarm(id, cd?.canvas).then(() => idle(next)); }; idle(next); }, 3200);
  }
  cfg.after?.(ring, panel, { shot, q });
  return { ring, panel };
}
