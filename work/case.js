// Elmera case study: code-drawn figures, the working Storybook copy, the TOC that
// follows the section in view, shot presets and scroll reveals.
import { PROJECTS, MARK, CHEVRON_LEFT, CLIENT_LOGO, BRANDS, STEPS, ramp, SHOT, ANIMATE, cardHTML, fitStages, fixInternalLinks } from './common.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

$$('[data-mark]').forEach(el => { el.innerHTML = MARK; });
$$('[data-chev]').forEach(el => { el.outerHTML = CHEVRON_LEFT; });
$$('[data-client]').forEach(el => { el.innerHTML = CLIENT_LOGO[el.dataset.client]; });
fixInternalLinks();

const RAMPS = Object.fromEntries(BRANDS.map(b => [b.id, ramp(b)]));

// ---------- hero: five brand ramps fanned out like a swatch deck ----------
(function fan() {
  const el = $('#fan');
  const order = ['ge', 'telinet', 'fjordkraft', 'trondelagkraft', 'bedrift'];
  const angles = [-36, -18, 0, 18, 36];
  el.innerHTML = order.map((id, i) => {
    const b = BRANDS.find(x => x.id === id);
    const cells = RAMPS[id].map(c => `<i style="background:${c}"></i>`).join('');
    return `<div class="fan-blade" style="--a:${angles[i]}deg;--z:${10 - Math.abs(i - 2)}" title="${b.name}"><div class="fan-cells">${cells}</div></div>`;
  }).join('') + '<span class="fan-pin"></span>';
})();

// ---------- problem figure: ramps drifting off the expected steps ----------
(function drift() {
  const el = $('#drift');
  const offs = { fjordkraft: [0, 1, -1, 2, 0, 1, 3, 2, 4, 3], telinet: [0, -2, 1, -3, -1, 2, 4, 6, 5, 8], trondelagkraft: [1, 0, 2, 1, -2, -3, -1, 0, 2, 1], ge: [0, 2, 1, 3, 5, 4, 7, 10, 14, 28], bedrift: [0, 0, -1, 1, 2, 1, 0, -2, -1, 0] };
  const dl = { fjordkraft: '0.8', telinet: '1.6', trondelagkraft: '1.1', ge: '4.2', bedrift: '0.6' };
  const head = `<div class="dr-row dr-head"><span></span>${STEPS.map(s => `<b>${s}</b>`).join('')}<span class="dr-dl">max ΔL*</span></div>`;
  const rows = BRANDS.map(b => {
    const cells = RAMPS[b.id].map((c, j) => `<i style="background:${c};transform:translateX(${offs[b.id][j]}px)"${b.id === 'ge' && j >= 8 ? ' class="hit"' : ''}></i>`).join('');
    return `<div class="dr-row${b.id === 'ge' ? ' is-bad' : ''}"><span class="dr-name">${b.name}</span>${cells}<span class="dr-dl">${dl[b.id]}</span></div>`;
  }).join('');
  el.innerHTML = `<div class="dr-guides">${STEPS.map(() => '<i></i>').join('')}</div>${head}${rows}<div class="dr-note"><span class="dr-bracket"></span>GE 800 and 900: two names, one colour</div>`;
})();

// ---------- step 03 figure: Figma description becomes Storybook docs ----------
(function docs() {
  const fk = RAMPS.fjordkraft, ge = RAMPS.ge;
  $('#docs').innerHTML = `
  <div class="dc-figma">
    <div class="dc-head"><span class="dc-dots"><i></i><i></i><i></i></span>Elmera Core · Variables</div>
    <div class="dc-var"><i style="background:${fk[5]}"></i><b>brand/roles/primary</b><span>Fjordkraft 500</span></div>
    <label>Description</label>
    <div class="dc-field">Primary actions only. One per view. Never as text on white.</div>
  </div>
  <svg class="dc-arrow" viewBox="0 0 60 20" aria-hidden="true"><path d="M2 10h50M46 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <div class="dc-sb">
    <div class="dc-head">Foundations / Colors</div>
    <div class="dc-sw"><i style="background:${fk[5]}"></i><div><b>brand.roles.primary</b><span>Primary actions only. One per view. Never as text on white.</span></div></div>
    <div class="dc-sw is-empty"><i style="background:${ge[7]}"></i><div><b>brand.shades.700</b><span class="dc-blank">No description</span></div></div>
    <div class="dc-count"><b>93</b> tokens without a description</div>
  </div>`;
})();

// ---------- pipeline diagram ----------
(function pipe() {
  const outs = ['CSS variables', 'TypeScript', 'Flat JSON', 'shadcn theme', 'Storybook docs'];
  $('#pipe').innerHTML = `
  <div class="pp-col"><div class="pp-node pp-src"><span class="pp-sw">${BRANDS.map(b => `<i style="background:${RAMPS[b.id][5]}"></i>`).join('')}</span><b>Figma variables</b><small>Elmera Core</small></div></div>
  <div class="pp-link"></div>
  <div class="pp-col"><div class="pp-node"><b>tokens.json</b><small>603 tokens</small></div></div>
  <div class="pp-link"></div>
  <div class="pp-col"><div class="pp-node pp-sd"><b>Style Dictionary</b><small>7 composed themes</small></div></div>
  <svg class="pp-fan" viewBox="0 0 60 220" preserveAspectRatio="none" aria-hidden="true">${[22, 66, 110, 154, 198].map(y => `<path d="M0 110C30 110 30 ${y} 60 ${y}" />`).join('')}</svg>
  <div class="pp-col pp-outs">${outs.map(o => `<div class="pp-out">${o}</div>`).join('')}</div>`;
})();

// ---------- check-ramps terminal ----------
(function term() {
  const rows = [['fjordkraft', 'ok', '0.8'], ['telinet', 'ok', '1.6'], ['trondelagkraft', 'ok', '1.1'], ['ge', 'fail', '800/900 0.4 L* apart'], ['bedrift', 'ok', '0.6']];
  $('#term').innerHTML = `<div class="tm-bar"><i></i><i></i><i></i><span>elmera-design-system</span></div>
  <pre><span class="tm-p">$</span> npm run check-ramps
${rows.map(([b, s, v]) => `<span class="tm-${s}">${s === 'ok' ? '  ok  ' : ' fail '}</span> ${b.padEnd(15)} ${s === 'ok' ? 'max ΔL* ' + v : v}`).join('\n')}
<span class="tm-dim">exit 1 · non-blocking in CI, known GE failure stays visible</span></pre>`;
})();

// ---------- visual diff (impact figure) ----------
(function diff() {
  const cells = BRANDS.map(b => {
    const r = RAMPS[b.id];
    return `<div class="df-cell"><span>${b.id === 'trondelagkraft' ? 'Trøndelag' : b.name}</span><div class="df-pair"><div class="df-btn" style="background:${r[6]}">Bytt avtale</div><div class="df-btn df-after" style="background:${r[5]}">Bytt avtale</div></div></div>`;
  }).join('');
  $('#diff').innerHTML = `<div class="df-top"><span class="df-chip">brand.roles.primary</span><span>950 → 900, all five brands</span><span class="df-badge">5 changes · review</span></div><div class="df-grid">${cells}</div><div class="df-legend"><span><i class="before"></i>before</span><span><i class="after"></i>after</span></div>`;
})();

// ---------- Storybook copy with a working brand switcher ----------
(function storybook() {
  // brand and mode stack as two classes, exactly like the shipped CSS
  const css = BRANDS.map(b => `.sb-canvas.brand-${b.id}{${RAMPS[b.id].map((c, i) => `--b-${STEPS[i]}:${c}`).join(';')}}`).join('\n');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  const tree = [['Foundations', ['Colors', 'Typography', 'Shadows']], ['Components', ['Button', 'Card', 'Input', 'Price', 'Switch', 'Tag']]];
  $('#sb').innerHTML = `
  <div class="sb-side">
    <div class="sb-brand"><span class="sb-logo">${MARK}</span><b>Elmera DS</b><small>v2.4</small></div>
    <div class="sb-search"><svg viewBox="0 0 16 16" width="11"><circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M11 11l3.5 3.5" stroke="currentColor" stroke-width="1.6"/></svg>Find components</div>
    ${tree.map(([g, items]) => `<p class="sb-group">${g}</p><ul>${items.map(it => `<li${it === 'Button' ? ' class="on"' : ''}><i></i>${it}</li>`).join('')}</ul>`).join('')}
  </div>
  <div class="sb-main">
    <div class="sb-tools">
      <span class="sb-tab on">Canvas</span><span class="sb-tab">Docs</span>
      <div class="sb-right">
        <div class="sb-dd">
          <button type="button" class="sb-dd-btn" aria-haspopup="listbox" aria-expanded="false"><i class="sb-dot"></i><span class="sb-dd-name">Fjordkraft</span><svg viewBox="0 0 10 6" width="9"><path d="M1 1l4 4 4-4" stroke="currentColor" fill="none" stroke-width="1.4"/></svg></button>
          <ul class="sb-dd-list" role="listbox" aria-label="Brand">${BRANDS.map(b => `<li role="option" data-brand="${b.id}" aria-selected="${b.id === 'fjordkraft'}"><i style="background:${RAMPS[b.id][5]}"></i>${b.name}</li>`).join('')}</ul>
        </div>
        <div class="sb-mode" role="group" aria-label="Mode"><button type="button" class="on" data-mode="light" aria-pressed="true">Light</button><button type="button" data-mode="dark" aria-pressed="false">Dark</button></div>
      </div>
    </div>
    <div class="sb-canvas brand-fjordkraft">
      <div class="sbc-head"><div><p class="sbc-kicker">Components / Button</p><p class="sbc-title">Button</p></div><code class="sbc-class">.brand-fjordkraft</code></div>
      <div class="sbc-matrix">
        <span></span><small>sm</small><small>md</small><small>lg</small>
        <small>primary</small><b class="bt bt-p sm">Bytt</b><b class="bt bt-p">Bytt avtale</b><b class="bt bt-p lg">Bytt avtale</b>
        <small>secondary</small><b class="bt bt-s sm">Les</b><b class="bt bt-s">Les mer</b><b class="bt bt-s lg">Les mer</b>
        <small>ghost</small><b class="bt bt-g sm">Avbryt</b><b class="bt bt-g">Avbryt</b><b class="bt bt-g lg">Avbryt</b>
      </div>
      <div class="sbc-row">
        <div class="sbc-price"><small>Spotpris i dag</small><b>0,89</b><span>kr / kWh</span><i class="sbc-tag">Billigst kl. 03</i></div>
        <div class="sbc-ctrls">
          <div class="sbc-sw"><span>Varsler</span><i class="tg on"><b></b></i></div>
          <div class="sbc-sw"><span>Autotrekk</span><i class="tg"><b></b></i></div>
          <div class="sbc-ramp">${STEPS.map(s => `<i style="background:var(--b-${s})"></i>`).join('')}</div>
        </div>
      </div>
    </div>
  </div>`;

  const sb = $('#sb');
  const canvas = $('.sb-canvas', sb);
  const btn = $('.sb-dd-btn', sb);
  const list = $('.sb-dd-list', sb);
  let brand = 'fjordkraft', mode = 'light', touched = false;
  function apply() {
    canvas.className = `sb-canvas brand-${brand}${mode === 'dark' ? ' dark' : ''}`;
    const b = BRANDS.find(x => x.id === brand);
    $('.sb-dd-name', sb).textContent = b.name;
    $('.sb-dot', sb).style.background = RAMPS[brand][5];
    $('.sbc-class', sb).textContent = `.brand-${brand}${mode === 'dark' ? '.dark' : ''}`;
    $$('[data-brand]', sb).forEach(li => li.setAttribute('aria-selected', String(li.dataset.brand === brand)));
    $$('[data-mode]', sb).forEach(m => { const on = m.dataset.mode === mode; m.classList.toggle('on', on); m.setAttribute('aria-pressed', String(on)); });
  }
  const open = v => { btn.setAttribute('aria-expanded', String(v)); sb.classList.toggle('dd-open', v); };
  btn.addEventListener('click', () => { touched = true; open(btn.getAttribute('aria-expanded') !== 'true'); });
  list.addEventListener('click', e => {
    const li = e.target.closest('[data-brand]');
    if (!li) return;
    brand = li.dataset.brand; touched = true; apply(); open(false); btn.focus();
  });
  document.addEventListener('click', e => { if (!e.target.closest('.sb-dd')) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  $$('[data-mode]', sb).forEach(m => m.addEventListener('click', () => { mode = m.dataset.mode; touched = true; apply(); }));
  apply();

  // until someone touches it, the canvas cycles brands slowly while in view
  if (ANIMATE && 'IntersectionObserver' in window) {
    let timer = null;
    new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (!e.isIntersecting) return;
      timer = setInterval(() => {
        if (touched) return clearInterval(timer);
        const i = BRANDS.findIndex(b => b.id === brand);
        brand = BRANDS[(i + 1) % BRANDS.length].id;
        apply();
      }, 2600);
    }, { threshold: 0.6 }).observe(sb);
  }
})();

// ---------- up next ----------
const upnext = $('#upnext');
upnext.innerHTML = PROJECTS.filter(p => p.id === 'nordlys' || p.id === 'atlas').map(p => cardHTML(p, { small: true })).join('');
fitStages(upnext);

// ---------- TOC: follows the section in view, smooth on click ----------
const secs = $$('[data-sec]');
const tocLinks = $$('[data-toc]');
function setActive(id) {
  tocLinks.forEach(a => {
    const on = a.dataset.toc === id;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  secs.forEach(s => s.classList.toggle('is-current', s.dataset.sec === id));
}
function computeActive() {
  const line = innerHeight * 0.32;
  let id = secs[0].dataset.sec;
  for (const s of secs) if (s.getBoundingClientRect().top <= line) id = s.dataset.sec;
  // at the very bottom the last section wins
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = secs[secs.length - 1].dataset.sec;
  setActive(id);
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(computeActive, { rootMargin: '-32% 0px -60% 0px', threshold: [0, 1] });
  secs.forEach(s => io.observe(s));
}
addEventListener('scroll', () => requestAnimationFrame(computeActive), { passive: true });
addEventListener('resize', computeActive);
tocLinks.forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const t = document.getElementById(a.dataset.toc);
  const anchor = t.querySelector('.label') || t;
  const y = anchor.getBoundingClientRect().top + scrollY - 96;
  scrollTo({ top: Math.max(0, y), behavior: ANIMATE ? 'smooth' : 'auto' });
  history.replaceState(null, '', location.pathname + location.search + '#' + a.dataset.toc);
}));

// ---------- shot presets ----------
function labelTop(id) {
  const lab = $(`#${id} .label`);
  return lab.getBoundingClientRect().top + scrollY;
}
function placeShot() {
  if (SHOT === 'problem') scrollTo(0, labelTop('background') - 1);
  else if (SHOT === 'process') scrollTo(0, labelTop('process') - 120);
  else scrollTo(0, 0);
  computeActive();
  window.__shotReady = true;
}
if (SHOT) {
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(placeShot));
} else {
  if (location.hash) {
    const t = document.getElementById(location.hash.slice(1));
    if (t) setTimeout(() => scrollTo(0, t.getBoundingClientRect().top + scrollY - 64), 60);
  }
  computeActive();
}

// ---------- motion ----------
function ready(fn) {
  if (window.gsap) return fn(window.gsap);
  window.addEventListener('load', () => window.gsap && fn(window.gsap), { once: true });
}
if (ANIMATE) {
  ready(gsap => {
    gsap.from('.hero-media', { y: 28, opacity: 0, scale: 0.985, duration: 1.1, ease: 'power3.out', clearProps: 'transform,opacity' });
    // animate each blade to its own angle (a plain .from() lands every blade on 0deg)
    $$('.fan-blade').forEach((b, i) => { const a = b.style.getPropertyValue('--a').trim(); gsap.fromTo(b, { '--a': '0deg', opacity: 0 }, { '--a': a, opacity: 1, duration: 1.4, ease: 'power3.out', delay: 0.25 + i * 0.05, clearProps: 'opacity' }); });
    gsap.from('.case-intro > *', { y: 18, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.2, clearProps: 'transform,opacity' });
    gsap.from('.case-side, .case-logo', { opacity: 0, x: -8, duration: 0.8, ease: 'power2.out', delay: 0.3, clearProps: 'transform,opacity' });
    const targets = $$('.sec > *, .thanks, .upnext > *').filter(el => el.getBoundingClientRect().top > innerHeight * 0.9);
    gsap.set(targets, { y: 24, opacity: 0 });
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      gsap.to(en.target, { y: 0, opacity: 1, duration: 0.85, ease: 'power3.out', clearProps: 'transform,opacity' });
    }), { rootMargin: '0px 0px -10% 0px' });
    targets.forEach(t => io.observe(t));
  });
}
