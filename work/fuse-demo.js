// Light-scheme subset of Fuse's theme-input, brand-palettes, segment-sheets,
// corners and density-metrics. These are illustrative controls, not the Fuse runtime.
import { fjord, company, guen } from '../shared/fuse-art.js';

const brands = {
  fkas: { name: 'Fjordkraft', ...fjord, radius: 12, button: 29 },
  tkas: { name: 'TrøndelagKraft', page: 'oklch(0.97902 0.02928 188.87)', primary: 'oklch(0.30407 0.05238 190.82)', radius: 16, button: 16 },
  guen: { name: 'Gudbrandsdal Energi', ...guen, radius: 8, button: 8 },
  fkab: { name: 'Fjordkraft Företag', ...company, radius: 12, button: 29, only: 'company' },
  fkse: { name: 'Telinet', page: 'oklch(0.98014 0.01729 210.19)', primary: 'oklch(0.36735 0.09417 249.17)', radius: 12, button: 29, only: 'private' },
  elma: { name: 'Elmera', page: 'oklch(0.98177 0.011862 223.5)', primary: 'oklch(0.28898 0.051828 217.7)', radius: 6, button: 6 },
  ngfi: { name: 'Nordic Green Energy', page: 'oklch(0.9817261 0.0061352 137.7733593)', primary: 'oklch(0.3671893 0.072708 169.9789644)', radius: 6, button: 29 },
};
const neutral = { page: '#fff', primary: 'oklch(0.16 0 0)', radius: 8, button: 8 };
const $ = id => document.getElementById(id);
const demo = $('demo');
const brand = $('brand');
const segment = $('segment');
const identity = $('identity');
const density = $('density');
const form = $('move');
const meter = $('meter');
const error = $('meter-error');
const submit = $('confirm');
const status = $('move-status');

// Read the actual painted sRGB swatch, so the label doesn't repeat a hand-converted value.
const sample = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function hex(color) {
  sample.fillStyle = color;
  sample.fillRect(0, 0, 1, 1);
  const channels = sample.getImageData(0, 0, 1, 1).data.slice(0, 3);
  return '#' + Array.from(channels, n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function brandedTheme(code, audience) {
  return code === 'fkas' && audience === 'company' ? { ...brands.fkas, ...company } : brands[code];
}

for (const [code, spec] of Object.entries(brands)) {
  brand.add(new Option(spec.name, code));
  const row = $('coverage').insertRow();
  const name = document.createElement('th');
  name.scope = 'row';
  name.textContent = spec.name;
  row.append(name);
  for (const audience of ['private', 'company']) {
    const cell = row.insertCell();
    if (spec.only && spec.only !== audience) {
      cell.textContent = 'N/A';
      continue;
    }
    const pair = document.createElement('span');
    pair.setAttribute('role', 'img');
    pair.setAttribute('aria-label', 'Neutral and branded themes');
    pair.style.setProperty('--ink', brandedTheme(code, audience).primary);
    cell.append(pair);
  }
}

function paint() {
  const spec = brands[brand.value];
  for (const option of segment.options) option.disabled = !!spec.only && option.value !== spec.only;
  if (spec.only) segment.value = spec.only;
  const branded = identity.value === 'branded';
  const dense = density.value === 'dense';
  const palette = branded ? brandedTheme(brand.value, segment.value) : neutral;
  const inset = dense ? (branded ? 12 : 10) : 32;
  const height = dense ? 36 : 44;
  const size = dense ? 14 : 18;
  demo.dataset.identity = identity.value;
  demo.dataset.density = density.value;
  demo.style.setProperty('--page', palette.page);
  demo.style.setProperty('--primary', palette.primary);
  demo.style.setProperty('--radius', palette.radius + 'px');
  demo.style.setProperty('--radius-button', palette.button + 'px');
  demo.style.setProperty('--inset', inset + 'px');
  demo.style.setProperty('--height', height + 'px');
  demo.style.setProperty('--control-type', size + 'px');
  $('brand-label').textContent = spec.name;
  $('primary-value').textContent = hex(palette.primary);
  $('radius-value').textContent = palette.button + ' px';
  $('height-value').textContent = height + ' px';
  $('padding-value').textContent = inset + ' px';
  $('type-value').textContent = size + ' px';
  const restriction = spec.only ? spec.name + ' serves ' + (spec.only === 'private' ? 'households' : 'businesses') + ' only. ' : '';
  $('mode-note').textContent = restriction + (!branded
    ? 'The plain version uses grey for every brand.'
    : (brand.value === 'fkas' ? 'Switch from Private to Company to see Fjordkraft’s other colours.'
      : 'The main action stays filled and Cancel keeps its outline.'));
}
$('modes').addEventListener('change', paint);
paint();

let pending;
function clearError() {
  meter.removeAttribute('aria-invalid');
  error.textContent = '';
}
function endPending() {
  clearTimeout(pending);
  pending = null;
  submit.removeAttribute('aria-disabled');
  submit.removeAttribute('aria-busy');
  meter.readOnly = false;
}
meter.addEventListener('input', () => {
  clearError();
  status.textContent = '';
});
form.addEventListener('reset', () => {
  endPending();
  clearError();
  status.textContent = 'Example reset.';
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (pending) return;
  if (!/^\d{18}$/.test(meter.value)) {
    meter.setAttribute('aria-invalid', 'true');
    error.textContent = 'Enter all 18 digits of the meter point ID.';
    status.textContent = '';
    meter.focus();
    return;
  }
  clearError();
  meter.readOnly = true;
  submit.setAttribute('aria-disabled', 'true');
  submit.setAttribute('aria-busy', 'true');
  status.textContent = 'Confirming move…';
  pending = setTimeout(() => {
    endPending();
    status.textContent = 'Move confirmed in this example.';
  }, 1400);
});
