import { drawSystem } from '../shared/fuse-art.js';
import { ANIMATE } from './common.js';

const cover = document.querySelector('.hero-media canvas');
const ctx = cover.getContext('2d');
const motion = ANIMATE && !location.hash;
drawSystem(ctx, cover.width, cover.height, motion ? 0 : 1);

// Separate the layers once on arrival, then leave the illustration still.
if (motion) {
  const start = performance.now();
  function open(now) {
    const t = Math.max(0, Math.min(1, (now - start) / 1100));
    drawSystem(ctx, cover.width, cover.height, 1 - (1 - t) ** 4);
    if (t < 1) requestAnimationFrame(open);
  }
  requestAnimationFrame(open);
}
