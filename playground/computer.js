const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const { width, height } = canvas;
const cursor = document.querySelector('.cursor');
const palette = document.querySelector('.inks');
const eraser = palette.querySelector('button');
const colors = {
  Amber: '#ffce59', Coral: '#ff7355', Mint: '#8edcad',
  Sky: '#78c8ef', Lavender: '#c7a1ff', Ivory: '#fff5cf'
};
let ink;
let position = [12, 8];
let pointer = null;

function select(tool) {
  for (const button of palette.children) {
    button.setAttribute('aria-pressed', button === tool);
  }
  ink = tool.style.getPropertyValue('--ink');
}

for (const [name, color] of Object.entries(colors)) {
  const button = document.createElement('button');
  button.title = name;
  button.setAttribute('aria-label', name);
  button.style.setProperty('--ink', color);
  button.onclick = () => select(button);
  palette.insertBefore(button, eraser);
}
eraser.onclick = () => select(eraser);

function paint(x, y, color = ink) {
  if (!color) return context.clearRect(x, y, 1, 1);
  context.fillStyle = color;
  context.fillRect(x, y, 1, 1);
}

function reset() {
  context.clearRect(0, 0, width, height);
  select(palette.firstElementChild);
  [
    '....####....',
    '..##....##..',
    '.#........#.',
    '.#..#..#..#.',
    '#...#..#...#',
    '#..........#',
    '#..........#',
    '#..#....#..#',
    '.#..####..#.',
    '.#........#.',
    '..##....##..',
    '....####....'
  ].forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === '#') paint(x + 6, y + 2);
  }));
  position = [12, 8];
  cursor.hidden = true;
}
document.querySelector('#reset').onclick = reset;
reset();

function move(x, y) {
  position = [
    Math.max(0, Math.min(width - 1, x)),
    Math.max(0, Math.min(height - 1, y))
  ];
  cursor.style.left = position[0] / width * 100 + '%';
  cursor.style.top = position[1] / height * 100 + '%';
  cursor.hidden = false;
}

function draw(event) {
  if (pointer !== null && pointer !== event.pointerId) return;
  const rect = canvas.getBoundingClientRect();
  const [x, y] = position;
  move(Math.floor((event.clientX - rect.left) * width / rect.width),
       Math.floor((event.clientY - rect.top) * height / rect.height));
  if (pointer === null) return;

  // Fill gaps between samples on fast strokes.
  const dx = position[0] - x;
  const dy = position[1] - y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 1; i <= steps; i++) {
    paint(Math.round(x + dx * i / steps), Math.round(y + dy * i / steps));
  }
}

canvas.onpointerdown = event => {
  if (event.button !== 0 || pointer !== null) return;
  draw(event);
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
  paint(...position);
};
canvas.onpointermove = draw;
canvas.onlostpointercapture = event => {
  if (event.pointerId === pointer) pointer = null;
};
canvas.onpointerleave = () => { cursor.hidden = true; };
canvas.onblur = () => { cursor.hidden = true; };
canvas.onfocus = () => move(...position);
canvas.onkeydown = event => {
  const [x, y] = position;
  switch (event.key) {
    case 'ArrowLeft': move(x - 1, y); break;
    case 'ArrowRight': move(x + 1, y); break;
    case 'ArrowUp': move(x, y - 1); break;
    case 'ArrowDown': move(x, y + 1); break;
    case ' ':
    case 'Enter': paint(x, y); break;
    case 'Backspace':
    case 'Delete': paint(x, y, null); break;
    default: return;
  }
  event.preventDefault();
};

document.querySelector('#save').onclick = () => {
  const output = document.createElement('canvas');
  output.width = width * 48;
  output.height = height * 48;
  const ctx = output.getContext('2d');
  ctx.fillStyle = '#24170d';
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, output.width, output.height);
  const link = document.createElement('a');
  link.download = 'pixel-studio.png';
  link.href = output.toDataURL();
  link.click();
};
