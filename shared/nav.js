// Menu bar shared by direction A and the projects page: the frosted pill from the current site.
export function navHTML({ home = './', links }) {
  return `<header class="nav" id="nav">
    <div class="nav-pill">
      <a class="nav-brand" href="${home}" aria-label="André Vu, home"><span class="nav-logo">AV<sup>®</sup></span><span class="nav-byline">André Vu</span></a>
      <nav class="nav-links" id="navLinks" aria-label="Main">
        ${links.map(l => `<a href="${l.href}"${l.current ? ' aria-current="page"' : ''}${l.attrs ? ' ' + l.attrs : ''}>${l.label}</a>`).join('\n        ')}
      </nav>
      <button class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="navLinks">
        <span class="nav-toggle-label">Menu</span>
        <span class="nav-toggle-icon" aria-hidden="true"><i></i><i></i><i></i></span>
      </button>
    </div>
  </header>`;
}

export function wireNav(nav, { delay } = {}) {
  const toggle = nav.querySelector('#navToggle');
  const shot = new URLSearchParams(location.search).get('shot');
  setTimeout(() => nav.classList.add('is-ready'), delay ?? (shot ? 0 : 700));
  const close = () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); };
  toggle.addEventListener('click', () => { const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); });
  nav.querySelectorAll('#navLinks a').forEach(a => a.addEventListener('click', close));
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !nav.contains(e.target)) close(); });
}
