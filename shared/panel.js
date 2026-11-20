// Project panel: the white sheet that opens out of a ring card.
// The ring zooms the card flat over the viewport, then this sheet takes over
// (same image, full bleed), insets itself and moves the image into the media column.
import { PROJECTS, PERSON } from './data.js';
import { drawPoster, FRAME_COUNT } from './posters.js';

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

export function panelContent(id, { theme = 'dark', from = 'a' } = {}) {
  if (id === 'about') {
    return {
      title: PERSON.name,
      blurb: `${PERSON.about} Based in ${PERSON.location}, working with teams anywhere.`,
      tags: [PERSON.role.split(' and ')[0], 'Oslo'],
      href: `mailto:${PERSON.email}`, hrefLabel: 'Email André',
      images: [{ src: 'assets/portrait.jpg', alt: 'Portrait of André Vu', portrait: true }],
    };
  }
  if (id === 'field') {
    return {
      title: 'Playground',
      blurb: 'Between projects I photograph places at the edge of the day. Light, distance and quiet are the same things I look for in an interface.',
      tags: ['Photography', '2021 to now'], href: null,
      images: [0, 1, 2].map(f => ({ canvas: () => drawPoster('field', f, { scale: 0.75 }), alt: 'Landscape study ' + (f + 1) })),
    };
  }
  const p = PROJECTS.find(x => x.id === id);
  return {
    title: p.name, blurb: p.blurb, tags: [p.tags[0], p.year],
    href: p.href ? `${p.href}?from=${from}` : null, hrefLabel: 'Read the case study',
    images: [...Array(FRAME_COUNT[id]).keys()].map(f => ({ canvas: () => drawPoster(id, f, { scale: 0.75 }), alt: `${p.name}, image ${f + 1}` })),
  };
}

// encoded images are cached: encoding a 1536 px canvas costs tens of ms, so do it once, ahead of time
const urlCache = new Map();
function urlFor(key, make) { if (!urlCache.has(key)) urlCache.set(key, make()); return urlCache.get(key); }
// encode off the main thread (toBlob) into an object URL; urlFor() above stays as the synchronous fallback
const pending = new Map();
function encodeAsync(key, canvas, q) {
  if (urlCache.has(key)) return Promise.resolve(urlCache.get(key));
  if (!pending.has(key)) pending.set(key, new Promise(res => canvas.toBlob(b => { const u = b ? URL.createObjectURL(b) : canvas.toDataURL('image/jpeg', q); urlCache.set(key, u); res(u); }, 'image/jpeg', q)));
  return pending.get(key);
}
const decoded = new Map();
function warm(src) { if (!decoded.has(src)) { const im = new Image(); im.src = src; decoded.set(src, im.decode().catch(() => {})); } return decoded.get(src); }

export function createPanel({ root, order, theme = 'dark', from = 'a', titleSerif = false, onClosed = () => {}, onNav = null }) {
  root.innerHTML = `
    <div class="pn-backdrop"></div>
    <button class="pn-sliver pn-sliver--l" aria-label="Previous project"></button>
    <button class="pn-sliver pn-sliver--r" aria-label="Next project"></button>
    <article class="pn-sheet" role="dialog" aria-modal="true" aria-labelledby="pn-title" tabindex="-1">
      <div class="pn-scroll">
        <div class="pn-info">
          <h2 id="pn-title" class="pn-title${titleSerif ? ' is-serif' : ''}"></h2>
          <p class="pn-blurb"></p>
          <div class="pn-meta"></div>
        </div>
        <div class="pn-media"></div>
      </div>
      <svg class="pn-progress" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="pn-progress-track"/><circle cx="18" cy="18" r="15" class="pn-progress-bar"/></svg>
      <button class="pn-close" aria-label="Close project">${CLOSE}</button>
    </article>
    <div class="pn-fly"></div>`;
  const $ = s => root.querySelector(s);
  const sheet = $('.pn-sheet'), scroller = $('.pn-scroll'), media = $('.pn-media'), fly = $('.pn-fly');
  const bar = $('.pn-progress-bar');
  let current = null, isOpen = false, lastFocus = null, flyKeep = null, openTl = null;

  function fill(id) {
    current = id;
    const c = panelContent(id, { theme, from });
    $('.pn-title').textContent = c.title;
    $('.pn-blurb').textContent = c.blurb;
    $('.pn-meta').innerHTML =
      (c.href ? `<a class="pn-go" href="${c.href}" aria-label="${c.hrefLabel}">${ARROW}</a>` : `<span class="pn-go is-off" aria-hidden="true">${ARROW}</span>`) +
      c.tags.map(t => `<span class="pn-tag">${t}</span>`).join('');
    media.innerHTML = '';
    c.images.forEach((im, k) => {
      const fig = document.createElement('figure');
      fig.className = 'pn-fig' + (im.portrait ? ' is-portrait' : '');
      if (im.canvas) { const img = new Image(); img.alt = im.alt; img.decoding = 'async'; img.src = urlFor(`${id}|${k}`, () => im.canvas().toDataURL('image/jpeg', 0.88)); fig.appendChild(img); }
      else { const img = new Image(); img.alt = im.alt; img.src = im.src; fig.appendChild(img); }
      media.appendChild(fig);
    });
    scroller.scrollTop = 0; progress();
  }
  function progress() {
    const max = scroller.scrollHeight - scroller.clientHeight;
    const t = max > 0 ? scroller.scrollTop / max : 0;
    bar.style.strokeDashoffset = String(94.25 * (1 - t));
  }
  scroller.addEventListener('scroll', progress, { passive: true });

  // open: from a full-bleed image (matching the zoomed GL card) to the inset sheet
  async function open(id, { instant = false, fromCanvas = null } = {}) {
    const gsap = window.gsap;
    lastFocus = document.activeElement;
    fill(id);
    isOpen = true;
    const firstImg = media.querySelector('img');
    // decode the hand-off image while the panel is still hidden, so nothing flashes in its final state
    let flyImg = null;
    if (!instant && gsap) {
      fly.innerHTML = '';
      flyImg = new Image(); flyImg.src = fromCanvas ? urlFor(`fly|${id}`, () => fromCanvas.toDataURL('image/jpeg', 0.9)) : firstImg?.src;
      fly.appendChild(flyImg);
      await flyImg.decode().catch(() => {});
      gsap.set(sheet, { autoAlpha: 0 });
    }
    root.hidden = false;
    document.documentElement.classList.add('panel-open');
    if (instant || !gsap) {
      gsap?.set([sheet, '.pn-info', '.pn-close', '.pn-progress', firstImg, root.querySelectorAll('.pn-sliver'), $('.pn-backdrop')], { clearProps: 'all' });
      root.classList.add('is-in');
      sheet.focus({ preventScroll: true });
      return Promise.resolve();
    }
    root.classList.remove('is-in');
    // the fly layer is the hand-off: same poster, full viewport, then into the media column
    const vw = innerWidth, vh = innerHeight;
    const target = firstImg.getBoundingClientRect();
    const cs = getComputedStyle(sheet);
    const fin = { top: cs.top, left: cs.left, right: cs.right, bottom: cs.bottom, borderRadius: cs.borderTopLeftRadius };
    // cover crop of the 1.4545 poster over the viewport, same as the GL zoom
    let fw = vw, fh = vw / 1.4545; if (fh < vh) { fh = vh; fw = vh * 1.4545; }
    gsap.set(fly, { autoAlpha: 1, left: (vw - fw) / 2, top: (vh - fh) / 2, width: fw, height: fh });
    gsap.set(['.pn-info > *', '.pn-close', '.pn-progress'].map(s => root.querySelectorAll(s)), { autoAlpha: 0, y: 14 });
    gsap.set(root.querySelectorAll('.pn-fig'), { autoAlpha: 0 });
    gsap.set(root.querySelectorAll('.pn-sliver'), { autoAlpha: 0, xPercent: (i) => (i ? 70 : -70) });
    gsap.set($('.pn-backdrop'), { autoAlpha: 1 });
    const tl = gsap.timeline(); openTl = tl;
    tl.fromTo(sheet, { top: 0, left: 0, right: 0, bottom: 0, borderRadius: 0, autoAlpha: 0 },
      { ...fin, autoAlpha: 1, duration: 1.05, ease: 'expo.inOut', clearProps: 'top,left,right,bottom,borderRadius' }, 0)
      .to(fly, { left: target.left, top: target.top, width: target.width, height: target.height, duration: 1.05, ease: 'expo.inOut' }, 0.08)
      .set(root.querySelectorAll('.pn-fig')[0], { autoAlpha: 1 }, 1.13)
      .to(fly, { autoAlpha: 0, duration: 0.15 }, 1.13)
      .to([...root.querySelectorAll('.pn-fig')].slice(1), { autoAlpha: 1, duration: 0.6, stagger: 0.08 }, 0.95)
      .to(['.pn-info > *', '.pn-close', '.pn-progress'].map(s => root.querySelectorAll(s)), { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, 0.7)
      .to(root.querySelectorAll('.pn-sliver'), { autoAlpha: 1, xPercent: 0, duration: 1.0, ease: 'expo.out' }, 0.75);
    return new Promise(r => tl.eventCallback('onComplete', () => { root.classList.add('is-in'); flyKeep = { id }; sheet.focus({ preventScroll: true }); r(); }));
  }

  async function close() {
    if (!isOpen) return;
    const gsap = window.gsap;
    isOpen = false;
    // closing mid-opening: land the opening first so the two timelines never fight
    if (openTl && openTl.isActive()) openTl.progress(1);
    const firstImg = media.querySelector('img');
    let r = firstImg ? firstImg.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    if (r.bottom < innerHeight * 0.25 || r.top > innerHeight * 0.75) {
      let best = 0;
      media.querySelectorAll('img').forEach(im => { const q = im.getBoundingClientRect(); const vis = Math.max(0, Math.min(q.bottom, innerHeight) - Math.max(q.top, 0)); if (vis > best) { best = vis; r = q; } });
    }
    // reuse the image kept from the opening hand-off when it is the same project (already decoded)
    if (!(flyKeep && flyKeep.id === current)) {
      fly.innerHTML = '';
      const im = new Image(); im.src = firstImg ? firstImg.src : ''; fly.appendChild(im);
      await im.decode().catch(() => {});
    }
    return new Promise(res => {
      const done = () => {
        root.hidden = true; root.classList.remove('is-in');
        document.documentElement.classList.remove('panel-open');
        fly.innerHTML = ''; flyKeep = null;
        gsap.set([fly, sheet, $('.pn-backdrop'), root], { clearProps: 'all' });
        onClosed(current); lastFocus?.focus?.({ preventScroll: true }); res();
      };
      if (!gsap) return done();
      // mirror of the opening: the sheet grows back to full bleed while the first image grows to cover it,
      // then the whole layer fades onto the zoomed GL card underneath, which shows the same picture
      const vw = innerWidth, vh = innerHeight;
      let fw = vw, fh = vw / 1.4545; if (fh < vh) { fh = vh; fw = vh * 1.4545; }
      const tl = gsap.timeline({ onComplete: done });
      gsap.set(fly, { autoAlpha: 1, left: r.left, top: r.top, width: r.width, height: r.height });
      tl.to(['.pn-info > *', '.pn-close', '.pn-progress', '.pn-fig'].map(s => root.querySelectorAll(s)), { autoAlpha: 0, duration: 0.25, ease: 'power2.in' }, 0)
        .to(root.querySelectorAll('.pn-sliver'), { autoAlpha: 0, xPercent: (i) => (i ? 70 : -70), duration: 0.4, ease: 'power2.in' }, 0)
        .to(sheet, { top: 0, left: 0, right: 0, bottom: 0, borderRadius: 0, duration: 0.85, ease: 'expo.inOut' }, 0.05)
        .to(fly, { left: (vw - fw) / 2, top: (vh - fh) / 2, width: fw, height: fh, duration: 0.85, ease: 'expo.inOut' }, 0.05)
        .add(() => onNav?.('closing', current), 0.82)
        .to(root, { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, 0.9);
    });
  }

  function step(dir) {
    if (!order?.length) return;
    const i = order.indexOf(current);
    const next = order[(i + dir + order.length) % order.length];
    const gsap = window.gsap;
    gsap.to([scroller], { autoAlpha: 0, x: -dir * 40, duration: 0.3, ease: 'power2.in', onComplete: () => {
      fill(next); onNav?.('step', next);
      gsap.fromTo(scroller, { autoAlpha: 0, x: dir * 40 }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'expo.out' });
    } });
  }

  $('.pn-close').addEventListener('click', () => onNav ? onNav('close', current) : close());
  $('.pn-backdrop').addEventListener('click', () => onNav ? onNav('close', current) : close());
  $('.pn-sliver--l').addEventListener('click', () => step(-1));
  $('.pn-sliver--r').addEventListener('click', () => step(1));
  document.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') onNav ? onNav('close', current) : close();
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Tab') { // keep focus inside the sheet
      const f = [...sheet.querySelectorAll('a[href], button')]; if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  // swipe between projects on touch
  let sx = null;
  sheet.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 70) step(dx < 0 ? 1 : -1); sx = null; });

  // encode + decode a project's images before they are needed (called while the GL zoom runs, and when idle)
  function prewarm(id, fromCanvas) {
    const c = panelContent(id, { theme, from });
    const jobs = c.images.map((im, k) => im.canvas ? encodeAsync(`${id}|${k}`, im.canvas(), 0.88).then(warm) : warm(im.src));
    if (fromCanvas) jobs.push(encodeAsync(`fly|${id}`, fromCanvas, 0.9).then(warm));
    return Promise.all(jobs);
  }

  return { open, close, prewarm, get current() { return current; }, get isOpen() { return isOpen; } };
}
