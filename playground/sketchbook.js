const print = document.querySelector('#print');
const pieces = document.querySelector('#pieces');
const grain = document.querySelector('canvas');
const ctx = grain.getContext('2d');
const texture = ctx.createImageData(grain.width, grain.height);
for (let i = 0; i < texture.data.length; i += 4) {
  const value = Math.random() * 256;
  texture.data[i] = texture.data[i + 1] = texture.data[i + 2] = value;
  texture.data[i + 3] = Math.random() < .008 ? 110 : 16;
}
ctx.putImageData(texture, 0, 0);

const ink = '#242627';
const red = '#ef4527';
const gold = '#edb23e';
const shapes = [
  ['Vermilion disc', red, 'M-106 0a106 106 0 1 0 212 0a106 106 0 1 0 -212 0'],
  ['Ochre half circle', gold, 'M-110 -55h220a110 110 0 0 1 -220 0'],
  ['Ink arch', ink, 'M-84 96V-12a84 84 0 0 1 168 0V96H28V-12a28 28 0 0 0 -56 0V96Z'],
  ['Ink stripes', ink, Array.from({length: 7}, (_, i) => `M-66 ${i * 12 - 39}h132v6h-132Z`).join('')],
  ['Vermilion triangle', red, 'M-56 56L56 -56V56Z'],
  ['Ink dot', ink, 'M-27 0a27 27 0 1 0 54 0a27 27 0 1 0 -54 0'],
];
const layouts = [
  [[150,150],[246,310],[128,358],[288,143,90],[300,398],[327,71]],
  [[250,190],[153,104,180],[248,355,90],[115,312,-45],[102,206,180],[74,423]],
  [[244,347],[160,226,90],[256,132,180],[125,367],[98,103,270],[315,247]],
  [[166,265],[275,187,270],[137,140,270],[280,393],[107,396],[240,66]],
];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function place(shape, [x, y, angle = 0], animate = false) {
  const draw = () => shape.node.setAttribute('transform',
    `translate(${shape.x} ${shape.y}) rotate(${shape.angle})`);
  window.gsap?.killTweensOf(shape);
  if (animate && window.gsap && !reduce.matches) {
    gsap.to(shape, {x, y, angle, duration: .42, ease: 'power3.out', onUpdate: draw});
  } else {
    Object.assign(shape, {x, y, angle});
    draw();
  }
}
const clamp = (n, max) => Math.max(28, Math.min(max - 28, n));
function move(shape, x, y) {
  place(shape, [clamp(x, 400), clamp(y, 500), shape.angle]);
}
function rotate(shape) {
  place(shape, [shape.x, shape.y, Math.round(shape.angle / 45) * 45 + 45], true);
}

let drag;
const blocks = shapes.map(([label, color, path], index) => {
  const node = document.createElementNS(print.namespaceURI, 'path');
  for (const [key, value] of Object.entries({
    d: path, fill: color, tabindex: 0, role: 'button', 'aria-label': label, 'aria-describedby': 'guide',
  })) node.setAttribute(key, value);
  const shape = {node};
  pieces.append(node);
  place(shape, layouts[0][index]);
  node.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    window.gsap?.killTweensOf(shape);
    node.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: shape.x, y: shape.y, startX: e.clientX, startY: e.clientY,
      scale: 400 / print.getBoundingClientRect().width};
  });
  node.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) move(shape, drag.x + dx * drag.scale, drag.y + dy * drag.scale);
  });
  node.addEventListener('lostpointercapture', e => {
    if (drag?.id === e.pointerId) drag = null;
  });
  node.addEventListener('click', e => {
    if (!e.detail) rotate(shape);
  });
  node.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved) rotate(shape);
    drag = null;
  });
  node.addEventListener('keydown', e => {
    const step = e.shiftKey ? 20 : 4;
    const offsets = {ArrowLeft: [-step,0], ArrowRight: [step,0], ArrowUp: [0,-step], ArrowDown: [0,step]};
    if (offsets[e.key]) {
      const [dx, dy] = offsets[e.key];
      move(shape, shape.x + dx, shape.y + dy);
    } else if (e.key === 'Enter' || e.key === ' ') rotate(shape);
    else return;
    e.preventDefault();
  });
  return shape;
});

let layout = 0;
document.querySelector('#shuffle').onclick = () => {
  layout = (layout + 1 + Math.floor(Math.random() * (layouts.length - 1))) % layouts.length;
  blocks.forEach((shape, i) => place(shape, layouts[layout][i], true));
};

document.querySelector('#save').onclick = async () => {
  const copy = print.cloneNode(true);
  copy.setAttribute('width', grain.width);
  copy.setAttribute('height', grain.height);
  copy.querySelectorAll('path').forEach(node => node.style.mixBlendMode = 'multiply');
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await image.decode();
  const output = grain.cloneNode();
  const context = output.getContext('2d');
  context.drawImage(image, 0, 0);
  context.drawImage(grain, 0, 0);
  output.toBlob(blob => {
    const link = document.createElement('a');
    link.download = 'shape-study.png';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
};
