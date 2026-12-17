import './fuse-demo.js';
import { PROJECTS, MARK, CHEVRON_LEFT, CLIENT_LOGO, SHOT, ANIMATE, cardHTML, fitStages, fixInternalLinks } from './common.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

$$('[data-mark]').forEach(el => { el.innerHTML = MARK; });
$$('[data-chev]').forEach(el => { el.outerHTML = CHEVRON_LEFT; });
$$('[data-client]').forEach(el => { el.innerHTML = CLIENT_LOGO[el.dataset.client]; });
fixInternalLinks();

// ---------- up next ----------
const upnext = $('#upnext');
upnext.innerHTML = PROJECTS.filter(p => p.id === 'nordlys' || p.id === 'atlas').map(p => cardHTML(p, { small: true })).join('');
fitStages(upnext);

// ---------- TOC: follows the section in view, smooth on click ----------
const secs = $$('[data-sec]');
const sectionLabels = secs.map(section => section.querySelector('.label') || section);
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
  // Keep the next chapter from taking over while a short subsection is still in view.
  const line = Math.min(innerHeight * 0.32, 240);
  let id = secs[0].dataset.sec;
  // Ignore the space above a chapter until its label reaches the reading line.
  sectionLabels.forEach((label, index) => {
    if (label.getBoundingClientRect().top <= line) id = secs[index].dataset.sec;
  });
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
  if (SHOT === 'problem') scrollTo(0, labelTop('problem') - 100);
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
    if (t) document.fonts.ready.then(() => t.scrollIntoView({ block: 'start' }));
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
    gsap.from('.case-intro > *', { y: 18, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.2, clearProps: 'transform,opacity' });
    gsap.from('.case-side, .case-logo', { opacity: 0, x: -8, duration: 0.8, ease: 'power2.out', delay: 0.3, clearProps: 'transform,opacity' });
  });
}
