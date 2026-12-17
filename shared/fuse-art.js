// Portfolio illustration. A small set of actual light values from Fuse's theme tables.
// Positions and perspective in the cover are illustrative, not exported Figma assets.
export const fjord = {
  page: 'oklch(0.96042 0.0214 46.99)',
  primary: 'oklch(0.3209 0.10325 38.8)',
  soft: 'oklch(0.8861 0.05413 50.48)',
  feature: 'oklch(0.57866 0.19387 36.96)',
};
export const company = {
  page: 'oklch(0.9823 0.01428 213.1)',
  primary: 'oklch(0.30579 0.03693 215.45)',
  soft: 'oklch(0.95328 0.03401 215.01)',
  feature: 'oklch(0.55738 0.06979 216.27)',
};
export const guen = {
  page: 'oklch(0.95469 0.01887 279.53)',
  primary: 'oklch(0.19922 0.12072 268.2)',
  soft: 'oklch(0.88401 0.04497 277.34)',
  feature: 'oklch(0.57814 0.22881 270.38)',
};

function box(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function sheet(ctx, level, spread) {
  const cream = '#fff8e8';
  const paper = ['#253437', '#ffebce', '#fffaf2'][level];
  const edge = ['#122629', '#df995e', '#ffca94'][level];
  ctx.save();
  ctx.translate(546 + (1 - level) * spread * 14, 225 + (1 - level) * spread * 102);
  ctx.transform(.91, -.31, .69, .56, 0, 0);
  ctx.translate(-174, -64);
  ctx.save();
  const scale = ctx.canvas.width / 800;
  ctx.shadowColor = 'rgba(57, 14, 2, .4)';
  ctx.shadowBlur = scale * 16;
  ctx.shadowOffsetY = scale * 22;
  ctx.shadowOffsetX = scale * 5;
  box(ctx, 0, 0, 348, 128, 19, edge);
  ctx.restore();
  for (let i = 7; i > 0; i--) box(ctx, -i * .9, i * 1.25, 348, 128, 19, edge);
  box(ctx, 0, 0, 348, 128, 19, paper);
  if (level === 0) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#527275';
    for (let i = 0; i <= 348; i += 12) ctx.fillRect(i, 0, .65, 128);
    for (let i = 0; i <= 128; i += 12) ctx.fillRect(0, i, 348, .65);
    ctx.strokeStyle = '#a9eee6';
    ctx.lineWidth = 1.5;
    box(ctx, 24, 24, 300, 72, 0, null, '#a9eee6');
    box(ctx, 24, 24, 180, 72, 36, null, '#a9eee6');
    box(ctx, 216, 24, 108, 72, 36, null, '#a9eee6');
    for (const x of [24, 324]) for (const y of [24, 96]) box(ctx, x-5, y-5, 10, 10, 0, '#9df3d7');
    ctx.restore();
  } else if (level === 1) {
    ctx.fillStyle = fjord.primary;
    ctx.font = 'bold 71px Helvetica, Arial, sans-serif';
    ctx.fillText('Aa', 21, 87);
    [fjord.primary, fjord.feature, '#ff8445', fjord.soft, cream].forEach((color, i) => {
      box(ctx, 129 + 40 * i, 27, 37, 74, 7, color);
    });
  } else {
    box(ctx, 18, 28, 189, 72, 36, fjord.primary);
    ctx.lineWidth = 3;
    box(ctx, 219, 29.5, 110, 69, 35, null, fjord.primary);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px Helvetica, Arial, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Confirm move', 112, 72);
    ctx.fillStyle = fjord.primary;
    ctx.fillText('Cancel', 274, 72);
  }
  ctx.restore();
}

export function drawSystem(ctx, width, height, spread = 1) {
  ctx.save();
  const backdrop = ctx.createLinearGradient(0, 0, width * .7, height);
  backdrop.addColorStop(0, '#ffb374');
  backdrop.addColorStop(.46, '#ff8141');
  backdrop.addColorStop(1, '#f1511c');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(0, (height - width * 9 / 16) / 2);
  ctx.scale(width / 800, width / 800);
  ctx.fillStyle = '#54201140';
  for (let x = 12; x < 800; x += 18) {
    for (let y = -42; y < 510; y += 18) ctx.fillRect(x, y, 1.3, 1.3);
  }
  ctx.fillStyle = '#31150f';
  ctx.font = 'bold 126px Helvetica, Arial, sans-serif';
  ctx.letterSpacing = '-9px';
  ctx.fillText('Fuse', 49, 250);
  ctx.letterSpacing = '-.7px';
  ctx.font = '500 26px Helvetica, Arial, sans-serif';
  ctx.fillText('Design system', 56, 291);
  ctx.letterSpacing = '0px';
  for (let i = 0; i < 3; i++) sheet(ctx, i, spread);
  ctx.restore();
}
