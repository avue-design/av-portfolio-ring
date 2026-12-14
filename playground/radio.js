const radio = document.querySelector('.radio');
const track = radio.querySelector('audio');
const play = radio.querySelector('#play');
const mute = radio.querySelector('#mute');
const cover = radio.querySelector('#cover');
const youtube = radio.querySelector('#youtube');
const preview = radio.querySelector('.radio-preview');
const stream = radio.querySelector('#stream');
const error = radio.querySelector('.radio-error');

function label(button, text) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

function show(mode) {
  const live = mode === 'youtube';
  const expanded = mode === 'cover';
  radio.classList.toggle('live', live);
  preview.hidden = !mode;
  preview.querySelector('canvas').hidden = !expanded;
  preview.querySelector('a').hidden = stream.hidden = !live;
  cover.setAttribute('aria-expanded', expanded);
  youtube.setAttribute('aria-expanded', live);
  label(cover, expanded ? 'Close animation' : 'Expand animation');
  label(youtube, live ? 'Close YouTube radio' : 'Play Christmas lo-fi radio on YouTube');
  stream.replaceChildren();
  error.textContent = '';
  if (live) {
    track.pause();
    const iframe = document.createElement('iframe');
    iframe.title = 'Christmas lo-fi radio';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.src = 'https://www.youtube-nocookie.com/embed/4t4AQ15yj1M?autoplay=1&playsinline=1&mute=' + Number(track.muted);
    stream.append(iframe);
  }
}

cover.onclick = () => show(cover.getAttribute('aria-expanded') === 'true' ? null : 'cover');
youtube.onclick = () => show(stream.hidden ? 'youtube' : null);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !preview.hidden) show(null);
});
document.addEventListener('pointerdown', event => {
  if (!preview.hidden && stream.hidden && !radio.contains(event.target)) show(null);
});

function sync() {
  label(play, track.paused ? 'Play Snowfall' : 'Pause Snowfall');
  play.querySelector('path').setAttribute('d', track.paused ? 'M6 3v18l15-9Z' : 'M5 4h5v16H5ZM14 4h5v16h-5Z');
  label(mute, track.muted ? 'Unmute Snowfall' : 'Mute Snowfall');
  mute.querySelector('.sound').setAttribute('d', track.muted ? 'M16 9l6 6m0-6-6 6' : 'M15 8q4 4 0 8M18 5q7 7 0 14');
}
track.volume = .42;
track.onplay = track.onpause = track.onvolumechange = sync;
play.onclick = async () => {
  if (!stream.hidden) show(null);
  error.textContent = '';
  if (!track.paused) return track.pause();
  try {
    await track.play();
  } catch (e) {
    if (e.name !== 'AbortError') error.textContent = 'Snowfall could not play. Try YouTube radio.';
  }
};
mute.onclick = () => { track.muted = !track.muted; };
window.addEventListener('pagehide', () => {
  track.pause();
  show(null);
});

// Draw the same performance onto the small CRT and the larger album view.
const crt = document.querySelector('#crt');
const context = crt.getContext('2d');
const large = preview.querySelector('canvas').getContext('2d');
const art = cover.querySelector('img');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const flakes = Array.from({ length: 48 }, () => ({
  x: 22 + Math.random() * 136, y: Math.random() * 218,
  speed: 12 + Math.random() * 23, size: 1 + Math.random() * 3,
}));
const silhouette = new Path2D('M210 0H400V214L320 208L187 180L165 108L166 80L183 68L179 42L208 36Z');
let timer;
function draw() {
  const time = motion.matches ? 0 : performance.now() / 1000;
  const beat = Math.sin(time * Math.PI / .8);
  context.drawImage(art, 0, 0, 400, 320);
  context.save();
  context.clip(silhouette);
  context.translate(295, 164);
  context.rotate(beat * .034);
  context.translate(-295, -164 + 3 * beat);
  context.drawImage(art, -3, -6, 407, 327);
  context.restore();
  context.fillStyle = '#fffcefcc';
  for (const flake of flakes) {
    const x = flake.x + 5 * Math.sin(time + flake.y);
    const y = (flake.y + time * flake.speed) % 218;
    if (x < 111 || x > 125) context.fillRect(x, y, flake.size, flake.size);
  }
  context.fillStyle = '#17122e25';
  for (let row = 0; row < 320; row += 4) context.fillRect(0, row, 400, 1);
  if (!preview.hidden && stream.hidden) large.drawImage(crt, 0, 0);
}

function animate() {
  clearInterval(timer);
  if (document.hidden) return;
  draw();
  if (!motion.matches) timer = setInterval(draw, 1000 / 20);
}
art.decode().then(() => {
  animate();
  motion.addEventListener('change', animate);
  document.addEventListener('visibilitychange', animate);
  cover.addEventListener('click', draw);
});
