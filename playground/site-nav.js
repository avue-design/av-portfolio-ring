// The site menu bar for every Playground page: the same shared nav as the front page.
import { navHTML, wireNav } from '../shared/nav.js';

export function mountNav(options) {
  document.body.insertAdjacentHTML('afterbegin', navHTML({
    home: '../',
    links: [
      { href: '../work/index.html?from=a', label: 'Projects' },
      { href: './', label: 'Playground', current: true },
      { href: '../#about', label: 'About' },
      { href: 'mailto:hello@andrevu.studio', label: 'Contact' },
    ],
  }));
  const nav = document.getElementById('nav');
  wireNav(nav, options);
  return nav;
}
