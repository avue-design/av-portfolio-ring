// Shared pieces for the work grid and the case study: URL params, marks, brand ramps,
// status pills, client logos and the code-drawn card mockups. No image files except
// the portrait. No em dashes in any visible text.
import { PERSON, PROJECTS } from '../shared/data.js';

export { PERSON, PROJECTS };

// ---------- URL params ----------
const params = new URLSearchParams(location.search);
export const SHOT = params.get('shot');
const FROM = /^[abc]$/.test(params.get('from') || '') ? params.get('from') : null;
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ANIMATE = !SHOT && !REDUCED;

// keep ?from= on every internal link (never ?shot=)
export function withFrom(href) {
  if (!href || !FROM || /^(mailto:|https?:|#)/.test(href)) return href;
  const [path, hash] = href.split('#');
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}from=${FROM}${hash ? '#' + hash : ''}`;
}
export function featuredHref() {
  return withFrom('../index.html');
}
export function fixInternalLinks(root = document) {
  root.querySelectorAll('a[data-internal]').forEach(a => {
    a.setAttribute('href', withFrom(a.getAttribute('href')));
  });
}

// ---------- logo mark: scalloped rosette with an A and a V crossing ----------
function scallop(cx, cy, R, r, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = ((i * 360) / n - 180 / n - 90) * Math.PI / 180;
    pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    d += `A${r} ${r} 0 0 1 ${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  }
  return d + 'Z';
}
const SCALLOP = scallop(20, 20, 15.2, 5.6, 10);
export const MARK = `<svg class="mark" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" aria-hidden="true">
  <path d="${SCALLOP}"/>
  <path d="M20 8.6 31.4 20 20 31.4 8.6 20Z"/>
  <path d="M20 11.2 28.8 20 20 28.8 11.2 20Z" stroke-width="1"/>
  <path d="M15.2 25 20 14.4 24.8 25M16.8 21.6h6.4" />
  <path d="M15.2 15 20 25.6 24.8 15" opacity=".55"/>
</svg>`;

export const CHEVRON_LEFT = `<svg viewBox="0 0 10 16" width="7" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 2 8l6 6"/></svg>`;

// ---------- brand ramps (Material 3 style tonal steps, OKLCH) ----------
export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const L = [0.972, 0.935, 0.872, 0.795, 0.715, 0.638, 0.56, 0.475, 0.39, 0.3];
const CF = [0.1, 0.22, 0.44, 0.68, 0.88, 1, 0.96, 0.86, 0.72, 0.56];
export const BRANDS = [
  { id: 'fjordkraft', name: 'Fjordkraft', h: 40, c: 0.205 },
  { id: 'telinet', name: 'Telinet', h: 352, c: 0.17 },
  { id: 'trondelagkraft', name: 'Trøndelagkraft', h: 158, c: 0.125 },
  { id: 'ge', name: 'GE', h: 258, c: 0.155 },
  { id: 'bedrift', name: 'Bedrift', h: 232, c: 0.06 },
];
export function ramp(b) {
  return STEPS.map((s, i) => {
    let l = L[i];
    if (b.id === 'ge' && i === 9) l = L[8] - 0.004; // GE collapses at the dark end
    return `oklch(${l.toFixed(3)} ${(b.c * CF[i]).toFixed(3)} ${b.h})`;
  });
}

// ---------- status pill ----------
const TROPHY = `<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4 2h8v3.2A4 4 0 0 1 8 9.2 4 4 0 0 1 4 5.2Z" fill="#e2a90f"/><path d="M4 3.2H2.2v1.2A2.4 2.4 0 0 0 4.6 6.8M12 3.2h1.8v1.2a2.4 2.4 0 0 1-2.4 2.4" fill="none" stroke="#e2a90f" stroke-width="1.1"/><path d="M7.1 9h1.8v2.6H7.1z" fill="#c9900b"/><path d="M5 12h6v1.8H5z" fill="#9b6c06"/></svg>`;
export function statusPill(status) {
  const icon = status.kind === 'award' ? TROPHY : `<i class="dot dot-${status.kind}"></i>`;
  return `<span class="pill status">${icon}<span>${status.label}</span></span>`;
}

// ---------- client logos (small invented marks) ----------
export const CLIENT_LOGO = {
  elmera: `<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="18" height="18" rx="5.5" fill="#ff5b1f"/><path d="M11.4 4.2 6.6 11h3.2l-1.2 4.8L13.4 9h-3.2z" fill="#fff"/></svg>`,
  nordlys: `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#081c2a"/><path d="M4.2 13.2c1.6-4.4 4.6-6.6 11.6-7.2" stroke="#3fe0b0" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M6.6 14.6c1.4-2.8 3.6-4.2 8-4.6" stroke="#3fe0b0" stroke-opacity=".55" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`,
  atlas: `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#e2733d"/><path d="M4.4 14.2 8.6 7.4l2.2 3.4 1.4-2 3.4 5.4z" fill="#fff"/></svg>`,
  fjord: `<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="18" height="18" rx="4.5" fill="#2f5d8a"/><path d="M4.6 8.6c1.8-1.4 3.6-1.4 5.4 0s3.6 1.4 5.4 0M4.6 12.4c1.8-1.4 3.6-1.4 5.4 0s3.6 1.4 5.4 0" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`,
  polar: `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="#e7eef2" stroke="#9fb8c8" stroke-width="1"/><path d="M10 4.4v11.2M5.2 7.2l9.6 5.6M5.2 12.8l9.6-5.6" stroke="#101418" stroke-width="1.3" stroke-linecap="round"/></svg>`,
};

// ---------- mockups: each is a 800 x 450 stage scaled to the media box ----------
function swatchRows(withLabels = true, size = 26, gap = 4, h = size) {
  return BRANDS.map(b => {
    const r = ramp(b);
    const cells = r.map((c, i) => `<i style="background:${c};width:${size}px;height:${h}px"${b.id === 'ge' && i >= 8 ? ' class="flag"' : ''}></i>`).join('');
    return `<div class="sw-row" style="gap:${gap}px">${withLabels ? `<span>${b.name}</span>` : ''}${cells}</div>`;
  }).join('');
}

function mockElmera() {
  const fk = ramp(BRANDS[0]);
  return `<div class="stage mk-elmera">
  <div class="el-panel">
    <div class="el-head"><span>brand-shades</span><span class="el-count">603 tokens</span></div>
    <div class="el-steps"><span></span>${STEPS.map(s => `<b>${s}</b>`).join('')}</div>
    ${swatchRows(true, 26, 4, 33)}
    <div class="el-foot"><span class="el-warn">GE 800 / 900: 0.4 L* apart</span><span>check-ramps</span></div>
  </div>
  <div class="el-preview">
    <div class="el-select"><i style="background:${fk[5]}"></i>Fjordkraft<svg viewBox="0 0 10 6" width="9"><path d="M1 1l4 4 4-4" stroke="currentColor" fill="none" stroke-width="1.4"/></svg></div>
    <div class="el-price"><small>Spotpris</small><strong>0,89</strong><span>kr / kWh</span></div>
    <div class="el-btn" style="background:${fk[5]}">Bytt strømavtale</div>
    <div class="el-btn ghost">Se alle avtaler</div>
    <div class="el-row"><span>Varsler</span><i class="el-toggle" style="background:${fk[5]}"><b></b></i></div>
    <div class="el-row"><span>Mørk modus</span><i class="el-toggle off"><b></b></i></div>
    <div class="el-chips"><i style="background:${fk[1]};color:${fk[8]}">Fastpris</i><i style="background:${fk[1]};color:${fk[8]}">Spot</i></div>
  </div>
</div>`;
}

function mockNordlys() {
  return `<div class="stage mk-nordlys">
  <div class="nl-sky"></div>
  <div class="nl-float nl-insight">
    <small>This month</small>
    <p>You spent <b>12% less</b> on food than in October.</p>
    <div class="nl-bars"><i style="height:44%"></i><i style="height:62%"></i><i style="height:51%"></i><i style="height:70%"></i><i class="on" style="height:38%"></i></div>
  </div>
  <div class="nl-phone">
    <div class="nl-screen">
      <div class="nl-status"><span>9:41</span><span class="nl-sig"><i></i><i></i><i></i></span></div>
      <div class="nl-hello">Good morning, Ingrid</div>
      <div class="nl-label">Available</div>
      <div class="nl-balance">24 180<span>,50 kr</span></div>
      <svg class="nl-chart" viewBox="0 0 200 60" preserveAspectRatio="none"><defs><linearGradient id="nlg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3fe0b0" stop-opacity=".35"/><stop offset="1" stop-color="#3fe0b0" stop-opacity="0"/></linearGradient></defs><path d="M0 44C18 42 26 30 44 32s30 14 48 8 26-24 46-22 22 12 34 8 18-14 28-16V60H0z" fill="url(#nlg)"/><path d="M0 44C18 42 26 30 44 32s30 14 48 8 26-24 46-22 22 12 34 8 18-14 28-16" fill="none" stroke="#1fb98a" stroke-width="2"/><circle cx="172" cy="22" r="3.6" fill="#fff" stroke="#1fb98a" stroke-width="2"/></svg>
      <div class="nl-tabs"><i class="on">Week</i><i>Month</i><i>Year</i></div>
      <div class="nl-list">
        <div><i style="background:#ffe9d6">R</i><span>Rema 1000<small>Groceries</small></span><b>-182 kr</b></div>
        <div><i style="background:#e3eefc">T</i><span>Ruter<small>Transport</small></span><b>-39 kr</b></div>
        <div><i style="background:#dcf7ee">S</i><span>Weekly saving<small>Lofoten trip</small></span><b class="pos">+500 kr</b></div>
      </div>
    </div>
  </div>
  <div class="nl-float nl-goal">
    <svg viewBox="0 0 44 44" width="52" height="52"><circle cx="22" cy="22" r="18" stroke="#ffffff22" stroke-width="5" fill="none"/><circle cx="22" cy="22" r="18" stroke="#3fe0b0" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="70 114" transform="rotate(-90 22 22)"/></svg>
    <div><small>Summer in Lofoten</small><b>62%</b><span>6 200 of 10 000 kr</span></div>
  </div>
</div>`;
}

function mockAtlas() {
  return `<div class="stage mk-atlas">
  <div class="at-map">
    <svg viewBox="0 0 470 370" preserveAspectRatio="xMidYMid slice">
      <rect width="470" height="370" fill="#cfe0de"/>
      <path d="M118 0h352v370H186c8-18-6-30 8-44 16-16-10-26 4-42s-16-22-2-40-20-18-6-36-18-20-4-38c10-14-20-18-8-36 10-14-18-18-6-34 10-14-24-16-12-32 8-12-20-16-10-30 8-12-22-14-12-28z" fill="#f1e2cc"/>
      <path d="M260 0h210v370H330c10-30-20-50-2-80s-30-40-8-70-26-46-6-76-30-36-14-60c8-12-20-20-40-84z" fill="#ead6ba"/>
      <path d="M186 120c40 6 70-6 110 4M194 196c30-8 60 10 96 2M200 266c34 6 56-8 92 0" stroke="#cfe0de" stroke-width="7" fill="none" stroke-linecap="round"/>
      <g stroke="#d9c3a2" stroke-width="1" fill="none" opacity=".8"><path d="M300 40c30 10 40 40 70 46s50 30 60 60"/><path d="M310 160c24 4 40 24 64 26s40 20 48 40"/><path d="M290 300c30-6 50 10 80 6s40-16 70-10"/></g>
      <path id="route" d="M150 316C176 290 214 282 232 248s-8-58 22-80 64-10 76-44 4-56 34-74" fill="none" stroke="#c9531f" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
      <g font-family="DM Mono, monospace" font-size="11" fill="#2a1a12">
        <circle cx="150" cy="316" r="11" fill="#2a1a12"/><text x="150" y="320" fill="#fff" text-anchor="middle">1</text>
        <circle cx="244" cy="226" r="11" fill="#2a1a12"/><text x="244" y="230" fill="#fff" text-anchor="middle">2</text>
        <circle cx="330" cy="126" r="11" fill="#2a1a12"/><text x="330" y="130" fill="#fff" text-anchor="middle">3</text>
        <circle cx="364" cy="50" r="13" fill="#c9531f"/><circle cx="364" cy="50" r="4.5" fill="#fff"/>
        <text x="168" y="340" letter-spacing="1">BERGEN</text><text x="262" y="246" letter-spacing="1">FLÅM</text><text x="290" y="160" letter-spacing="1">GEIRANGER</text>
      </g>
    </svg>
    <div class="at-search"><svg viewBox="0 0 16 16" width="12"><circle cx="7" cy="7" r="5" stroke="#2a1a12" stroke-width="1.6" fill="none"/><path d="M11 11l3.5 3.5" stroke="#2a1a12" stroke-width="1.6"/></svg>Fjords in seven days</div>
  </div>
  <div class="at-days">
    <div class="at-day"><i style="background:linear-gradient(160deg,#9fc3d6,#f1d7b8 60%,#d68a5c)"></i><div><small>DAY 1 · 2 NIGHTS</small><b>Bergen</b><span>Bryggen, fish market, Fløyen</span></div></div>
    <div class="at-day on"><i style="background:linear-gradient(170deg,#b8d4cf,#6f8f7a 55%,#3e5446)"></i><div><small>DAY 3 · TRAIN</small><b>Flåm</b><span>Flåmsbana, Nærøyfjord by boat</span></div></div>
    <div class="at-day"><i style="background:linear-gradient(165deg,#d9e6ea,#8aa6b0 50%,#4e6670)"></i><div><small>DAY 5 · FERRY</small><b>Geiranger</b><span>Seven Sisters, Dalsnibba</span></div></div>
    <div class="at-cta">Plan this journey<span>→</span></div>
  </div>
</div>`;
}

const PRODUCTS = [
  { n: 'Storm Shell', p: '2 899 kr', svg: `<path d="M38 22l12-8h20l12 8 14 30-10 6-8-14v60H42V44l-8 14-10-6z" fill="#2f5d8a"/><path d="M50 14c4 8 16 8 20 0" stroke="#1d3d5e" stroke-width="3" fill="none"/><path d="M60 22v80" stroke="#1d3d5e" stroke-width="2"/>`, bg: '#e6edf3' },
  { n: 'Wool Beanie', p: '449 kr', svg: `<path d="M34 78c0-30 12-46 26-46s26 16 26 46z" fill="#c99a2e"/><rect x="30" y="74" width="60" height="16" rx="4" fill="#a87d1f"/><circle cx="60" cy="28" r="8" fill="#e8c873"/><g stroke="#a87d1f" stroke-width="2"><path d="M44 44v28M52 38v34M60 36v36M68 38v34M76 44v28"/></g>`, bg: '#f1ece2' },
  { n: 'Ridge Boot', p: '2 199 kr', svg: `<path d="M40 30h22v34l26 10c6 2 8 8 8 14v6H34V60z" fill="#6b4f3a"/><path d="M34 90h62v8H34z" fill="#2b211a"/><path d="M42 40h18M42 48h18M42 56h18" stroke="#c9a786" stroke-width="2"/>`, bg: '#efe8e1' },
  { n: 'Day Pack 22', p: '1 299 kr', svg: `<rect x="36" y="26" width="48" height="70" rx="14" fill="#3b4a3f"/><rect x="44" y="56" width="32" height="28" rx="6" fill="#53685a"/><path d="M48 26c0-10 24-10 24 0" stroke="#2a352d" stroke-width="5" fill="none"/><path d="M44 66h32" stroke="#2a352d" stroke-width="2"/>`, bg: '#e7ebe6' },
];
function mockFjord() {
  return `<div class="stage mk-fjord">
  <div class="fj-win">
    <div class="fj-chrome"><i></i><i></i><i></i><span>fjordco.no/autumn</span></div>
    <div class="fj-nav"><b>Fjord &amp; Co</b><span>Men</span><span>Women</span><span>Gear</span><span>Field notes</span><em>Bag (2)</em></div>
    <div class="fj-hero"><div><small>AUTUMN LAYERS</small><h4>Made for the wet side of the mountain</h4></div><span class="fj-filter">Sort: Newest</span></div>
    <div class="fj-grid">${PRODUCTS.map(p => `<div class="fj-item"><div class="fj-img" style="background:${p.bg}"><svg viewBox="0 0 120 110">${p.svg}</svg></div><b>${p.n}</b><span>${p.p}</span></div>`).join('')}</div>
  </div>
</div>`;
}

function mockPolar() {
  return `<div class="stage mk-polar">
  <div class="po-page">
    <div class="po-top"><span>POLAR ARCHIVE</span><span>STORIES</span><span>INDEX OF PLATES</span><span class="po-mode">READING MODE</span></div>
    <div class="po-body">
      <div class="po-text">
        <small>PLATE 0412 · SVALBARD · 1928</small>
        <h4>The Long Light at Kapp Linné</h4>
        <p>For three months the sun never set, and the expedition kept its clocks only out of habit. The plates from that summer are the quietest in the archive.</p>
        <div class="po-lines"><i></i><i></i><i style="width:84%"></i><i></i><i style="width:62%"></i></div>
      </div>
      <figure class="po-plate">
        <svg viewBox="0 0 300 220" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="pos" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#dfe6ea"/><stop offset="1" stop-color="#f4f4f1"/></linearGradient></defs><rect width="300" height="220" fill="url(#pos)"/><path d="M0 150 40 104l26 22 40-58 34 44 22-20 44 50 30-26 34 34 30-18v88H0z" fill="#9aa9b2"/><path d="M0 170l52-30 30 18 46-36 40 30 44-22 48 30 40-14v74H0z" fill="#6f7f89"/><path d="M106 68l12 16-8-2-6 10-4-12-8 4z" fill="#f4f4f1" opacity=".9"/><rect y="186" width="300" height="34" fill="#c9d3d8"/><path d="M0 192h300" stroke="#eef2f4" stroke-width="2" opacity=".7"/></svg>
        <figcaption>Pl. 0412. Kapp Linné at midnight, glass negative.</figcaption>
      </figure>
    </div>
  </div>
</div>`;
}

export const MOCKS = { elmera: mockElmera, nordlys: mockNordlys, atlas: mockAtlas, fjord: mockFjord, polar: mockPolar };

// scale each 800 x 450 stage to its media box
const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => {
  for (const e of entries) e.target.style.setProperty('--k', (e.contentRect.width / 800).toFixed(4));
}) : null;
export function fitStages(root = document) {
  root.querySelectorAll('.card-media').forEach(m => {
    m.style.setProperty('--k', (m.clientWidth / 800).toFixed(4));
    ro && ro.observe(m);
  });
}

// ---------- card ----------
export function cardHTML(p, { small = false, hrefPrefix = '' } = {}) {
  const href = p.href ? withFrom(hrefPrefix + p.href.replace(/^work\//, '')) : null;
  const tag = href ? 'a' : 'article';
  const attrs = href ? `href="${href}"` : `tabindex="0" aria-label="${p.title}, case study soon"`;
  return `<${tag} class="card${small ? ' card-sm' : ''}${href ? '' : ' card-soon'}" data-project="${p.id}" ${attrs}>
  <div class="card-media">${MOCKS[p.id]()}${href ? '' : '<span class="soon">Case study soon</span>'}</div>
  <div class="card-meta">
    <div class="card-row"><span class="client">${CLIENT_LOGO[p.id]}<span>${p.client}</span></span>${statusPill(p.status)}</div>
    <h3 class="card-title">${p.title}</h3>
  </div>
</${tag}>`;
}
