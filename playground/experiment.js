import { mountNav } from './site-nav.js';

const nav = mountNav();
const back = nav.querySelector('a[aria-current="page"]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (window.gsap && !reduced.matches) {
  const main = document.querySelector('main');
  gsap.from(main, { opacity: 0, y: 14, duration: .55, ease: 'power2.out', clearProps: 'opacity,transform' });
  back.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    gsap.to(main, { opacity: 0, y: 10, duration: .25, onComplete: () => location.assign(back.href) });
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) gsap.set(main, { clearProps: 'opacity,transform' });
  });
}
