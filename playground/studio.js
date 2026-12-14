import { navHTML, wireNav } from '../shared/nav.js';

document.body.insertAdjacentHTML('afterbegin', navHTML({
  home: '../index.html',
  links: [
    { href: '../work/index.html?from=a', label: 'Projects' },
    { href: './', label: 'Playground', current: true },
    { href: '../index.html#about', label: 'About' },
    { href: 'mailto:hello@andrevu.studio', label: 'Contact' },
  ],
}));
wireNav(document.querySelector('.nav'), { delay: 0 });

const scene = document.querySelector('.scene');
const room = document.querySelector('.room');
const sceneImage = scene.querySelector('img');
const tools = document.querySelector('.tools');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...scene.querySelectorAll('.object')];
const objects = links.map(link => {
  const style = getComputedStyle(link);
  link.setAttribute('aria-label', link.textContent);
  return {
    link,
    x: parseFloat(style.getPropertyValue('--x')) / 100,
    y: parseFloat(style.getPropertyValue('--y')) / 100,
  };
});
const initial = { zoom: 1, x: 0, y: 0, yaw: 0, pitch: 0 };
const view = { ...initial };
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
let drawRoom;
let leaving = false;

function draw() {
  const { zoom, x, y, yaw, pitch } = view;
  document.body.classList.toggle('zoomed', zoom > 1.05);
  scene.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${zoom})`;
  scene.style.setProperty('--inverse', 1 / zoom);
  document.getElementById('out').disabled = zoom <= 1;
  document.getElementById('in').disabled = zoom >= 2.75;
  if (zoom > 1.05 && sceneImage.sizes !== '3344px') sceneImage.sizes = '3344px';
  drawRoom?.(yaw, pitch);
}

function move(target, duration, onComplete) {
  if (window.gsap && !motion.matches) {
    gsap.to(view, { ...target, duration, overwrite: 'auto', ease: 'power3.out', onUpdate: draw, onComplete });
  } else {
    Object.assign(view, target);
    draw();
    onComplete?.();
  }
}

function reset() {
  if (leaving) return;
  move(initial, .65);
}

function zoomBy(delta) {
  if (leaving) return;
  const zoom = Math.min(2.75, Math.max(1, view.zoom + delta));
  const ratio = (zoom - 1) / (view.zoom - 1 || 1);
  move({ zoom, x: view.x * ratio, y: view.y * ratio }, .5);
}

document.getElementById('in').onclick = () => zoomBy(.6);
document.getElementById('out').onclick = () => zoomBy(-.6);
document.getElementById('reset').onclick = reset;
tools.hidden = false;

let drag;
let dragged = false;
room.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || leaving) return;
  dragged = false;
  drag = { startX: event.clientX, startY: event.clientY, ...view };
});
room.addEventListener('pointermove', event => {
  if (!event.isPrimary || leaving) return;
  if (!drag) {
    if (drawRoom && window.gsap && !motion.matches && event.pointerType === 'mouse') {
      move({ yaw: (event.clientX / innerWidth - .5) * .078, pitch: (event.clientY / innerHeight - .5) * .04 }, 1);
    }
    return;
  }
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!dragged && Math.hypot(dx, dy) < 6) return;
  if (!dragged) {
    window.gsap?.killTweensOf(view);
    room.setPointerCapture(event.pointerId);
    room.classList.add('dragging');
    dragged = true;
  }
  view.yaw = clamp(drag.yaw + dx * .00055, .115);
  view.pitch = clamp(drag.pitch + dy * .0004, .065);
  view.x = clamp(drag.x + dx, scene.offsetWidth * .38 * (view.zoom - 1));
  view.y = clamp(drag.y + dy, scene.offsetHeight * .38 * (view.zoom - 1));
  draw();
});
function endDrag() {
  drag = null;
  room.classList.remove('dragging');
}
room.addEventListener('pointerup', endDrag);
room.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', reset);
window.addEventListener('keydown', event => {
  if (event.key === 'Escape') reset();
});

for (const item of objects) {
  const { link, x, y } = item;
  const enter = event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (leaving || (dragged && event.detail && room.contains(event.currentTarget))) return;
    leaving = true;
    const zoom = Math.max(2.4, view.zoom + .5);
    document.body.classList.add('leaving');
    const target = {
      zoom, yaw: 0, pitch: 0,
      x: (.5 - x) * scene.offsetWidth * zoom,
      y: (.5 - y) * scene.offsetHeight * zoom,
    };
    move(target, .82, () => location.assign(link.href));
  };
  link.addEventListener('click', enter);
  document.querySelector(`.mobile-objects a[href="${link.getAttribute('href')}"]`).addEventListener('click', enter);
  link.addEventListener('focus', () => {
    if (link.matches(':focus-visible') && view.zoom > 1) reset();
  });
}
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  leaving = false;
  document.body.classList.remove('leaving');
  Object.assign(view, initial);
  draw();
});

draw();
if (!motion.matches && window.gsap) gsap.from(room, { opacity: 0, scale: .96, duration: 1.1, ease: 'power3.out' });

// The links and the original photo are usable before WebGL is available.
async function enhance() {
  const { createRoom } = await import('./room.js?v=atlas');
  if (leaving) return;
  drawRoom = await createRoom(scene, objects);
  draw();
  room.classList.add('interactive');
}
enhance().catch(error => console.warn('Using the still studio view.', error));
