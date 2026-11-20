// Work grid page: builds the cards from shared data, the profile block, the dock,
// shot presets and the (subtle) entrance and scroll reveals.
import { PERSON, PROJECTS, MARK, SHOT, ANIMATE, cardHTML, fitStages, featuredHref, fixInternalLinks } from './common.js';

const cards = document.getElementById('cards');
document.querySelectorAll('[data-mark]').forEach(el => { el.innerHTML = MARK; });

const profile = `<article class="card card-profile" id="profile" data-project="profile">
  <div class="card-media profile-media">
    <img class="profile-photo" src="../assets/portrait.jpg" alt="Portrait of André Vu" width="1456" height="972">
    <div class="profile-copy">
      <span class="mono-label">Profile</span>
      <p class="profile-lede">${PERSON.role}, based in ${PERSON.location.split(',')[0]}.</p>
      <p class="profile-about">${PERSON.about}</p>
      <span class="mono-label profile-loc">${PERSON.location}</span>
    </div>
  </div>
  <div class="card-meta">
    <div class="card-row"><span class="client"><span class="client-mark">${MARK}</span><span>${PERSON.name}</span></span><span class="pill status"><i class="dot dot-shipped"></i><span>Open to work</span></span></div>
    <h3 class="card-title"><a href="mailto:${PERSON.email}">${PERSON.email}</a></h3>
  </div>
</article>`;

cards.innerHTML = PROJECTS.map(p => cardHTML(p)).join('') + profile;
fitStages(cards);
fixInternalLinks();
document.getElementById('dock-featured').setAttribute('href', featuredHref());

// smooth scroll to the profile block (nav + dock)
document.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => {
  const t = document.getElementById(a.dataset.scroll);
  if (!t) return;
  e.preventDefault();
  const y = t.getBoundingClientRect().top + scrollY - 92;
  scrollTo({ top: y, behavior: ANIMATE ? 'smooth' : 'auto' });
  t.classList.add('is-pinged');
  setTimeout(() => t.classList.remove('is-pinged'), 1200);
}));

// dock: the active pill follows the section in view (work vs profile)
const dockItems = [...document.querySelectorAll('.dock-item')];
const profileEl = document.getElementById('profile');
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => {
    dockItems[0].classList.toggle('is-active', !e.isIntersecting);
    dockItems[2].classList.toggle('is-active', e.isIntersecting);
  }, { threshold: 0.55 }).observe(profileEl);
}

// "case study soon" hint follows the pointer on cards without a case study
cards.querySelectorAll('.card-soon').forEach(card => {
  const tip = card.querySelector('.soon');
  card.addEventListener('pointermove', e => {
    const r = card.querySelector('.card-media').getBoundingClientRect();
    tip.style.setProperty('--x', `${e.clientX - r.left}px`);
    tip.style.setProperty('--y', `${e.clientY - r.top}px`);
  });
});

// ---------- motion ----------
function ready(fn) {
  if (window.gsap) return fn(window.gsap);
  window.addEventListener('load', () => window.gsap && fn(window.gsap), { once: true });
}

if (SHOT) {
  scrollTo(0, 0);
  window.__shotReady = true;
} else if (ANIMATE) {
  ready(gsap => {
    const all = [...cards.children];
    const firstRow = all.filter(c => c.getBoundingClientRect().top < innerHeight);
    const later = all.filter(c => !firstRow.includes(c));
    gsap.from('.top > *', { y: -8, opacity: 0, duration: 0.7, ease: 'power2.out', stagger: 0.08 });
    gsap.from(firstRow, { y: 36, opacity: 0, duration: 1.0, ease: 'power3.out', stagger: 0.09, delay: 0.1, clearProps: 'transform,opacity' });
    gsap.from('.dock', { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 0.45, clearProps: 'transform,opacity' });
    gsap.set(later, { y: 40, opacity: 0 });
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      gsap.to(en.target, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity' });
    }), { rootMargin: '0px 0px -8% 0px' });
    later.forEach(c => io.observe(c));
  });
}
