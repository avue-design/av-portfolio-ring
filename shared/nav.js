// Shared header for all portfolio routes.
export function mountNav(current = 'Home') {
  const root = current === 'Home' ? './' : '../';
  const pages = [
    ['Home', root],
    ['Projects', root + 'work/index.html?from=a'],
    ['Playground', root + 'playground/'],
    ['About', root + 'about/'],
  ];
  const name = '<span class="nav-name">André Vu</span><span class="nav-logo">AV</span>';
  const nav = document.createElement('header');
  nav.id = 'nav';
  nav.className = 'nav';
  nav.innerHTML = `
    <nav class="nav-pill" aria-label="Main">
      <a class="nav-brand" href="${root}" aria-label="AV André Vu, home">${name}</a>
      <button class="nav-toggle" id="navToggle" type="button" aria-label="AV André Vu, menu" aria-expanded="false" aria-controls="navLinks">${name}</button>
      <div class="nav-links" id="navLinks">
        ${pages.map(([label, href]) => `<a href="${href}"${current === label ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      </div>
      <a class="nav-contact" href="mailto:hello@andrevu.studio">Contact</a>
    </nav>`;
  const skip = document.querySelector('.skip');
  if (skip) skip.after(nav);
  else document.body.prepend(nav);

  // Measure the resting, compact row only when its type or available space changes.
  const pill = nav.querySelector('.nav-pill');
  const links = nav.querySelector('#navLinks');
  const toggle = nav.querySelector('#navToggle');
  function measure() {
    const width = pill.getBoundingClientRect().width;
    const inset = (nav.clientWidth - width) / 2;
    const center = (width - links.offsetWidth) / 2 - links.offsetLeft;
    nav.classList.remove('is-ready');
    nav.style.setProperty('--inset', inset + 'px');
    nav.style.setProperty('--center', center + 'px');
    requestAnimationFrame(() => nav.classList.add('is-ready'));
  }
  const resize = new ResizeObserver(measure);
  resize.observe(pill);
  resize.observe(nav);

  function scroll() {
    // Ignore elastic overscroll beyond the document's actual scroll range.
    const root = document.documentElement;
    const y = Math.min(scrollY, root.scrollHeight - root.clientHeight);
    nav.classList.toggle('over-content', y > 24 && y < 80);
    if (y >= 80) nav.classList.add('is-folded');
    else if (y < 56) nav.classList.remove('is-folded');
  }
  scroll();
  window.addEventListener('scroll', scroll, { passive: true });

  function menu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => menu(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !toggle.contains(e.target)) menu(false);
  });
  document.addEventListener('focusin', e => {
    if (nav.classList.contains('open') && !nav.contains(e.target)) menu(false);
  });
  nav.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      e.stopPropagation();
      menu(false);
      toggle.focus({ preventScroll: true });
    }
  });
  matchMedia('(min-width: 768px)').addEventListener('change', () => menu(false));
  return nav;
}
