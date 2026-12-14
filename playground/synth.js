const panel = document.querySelector('.panel');
const keys = document.querySelector('.keys');
const wave = panel.querySelector('select');
const settings = { Tone: 55, Detune: 24, Attack: 10, Release: 35, Volume: 55 };
const voices = new Map();
let audio, filter, master;

function tune() {
  if (!audio) return;
  const now = audio.currentTime;
  master.gain.setTargetAtTime(settings.Volume / 500, now, .012);
  filter.frequency.setTargetAtTime(250 * 64 ** (settings.Tone / 100), now, .02);
  for (const { oscillators } of voices.values()) {
    oscillators[0].type = wave.value;
    oscillators[1].detune.setTargetAtTime(settings.Detune / 4, now, .02);
  }
}
wave.onchange = tune;

for (const name of Object.keys(settings)) {
  const label = document.createElement('label');
  label.innerHTML = `<span class="dial"><span></span><input type="range" value="${settings[name]}"></span>${name}`;
  panel.append(label);
  const input = label.querySelector('input');
  input.oninput = () => {
    settings[name] = input.valueAsNumber;
    label.style.setProperty('--angle', (settings[name] * 2.7 - 135) + 'deg');
    label.title = name + ' ' + settings[name] + '%';
    tune();
  };
  input.oninput();
  let start;
  input.onpointerdown = event => {
    event.preventDefault();
    input.focus({preventScroll:true});
    input.setPointerCapture(event.pointerId);
    start = settings[name] + event.clientY - event.clientX;
  };
  input.onpointermove = event => {
    if (!input.hasPointerCapture(event.pointerId)) return;
    input.value = start - event.clientY + event.clientX;
    input.oninput();
  };
}

function play(id, key) {
  if (voices.get(id)?.key === key) return;
  release(id);
  if (!key) return;
  if (!audio) {
    audio = new AudioContext();
    filter = audio.createBiquadFilter();
    master = audio.createGain();
    master.gain.value = 0;
    filter.connect(master).connect(audio.createDynamicsCompressor()).connect(audio.destination);
  }
  if (audio.state !== 'running') audio.resume();
  const now = audio.currentTime;
  const envelope = audio.createGain();
  envelope.connect(filter);
  const peak = now + .008 + (settings.Attack / 100) ** 2;
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(.55, peak);
  envelope.gain.setTargetAtTime(.38, peak, .12);
  const oscillators = [wave.value, 'triangle'].map(type => {
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.value = 261.626 * 2 ** (key.dataset.note / 12);
    osc.connect(envelope);
    osc.start();
    return osc;
  });
  voices.set(id, { key, envelope, oscillators });
  key.classList.add('pressed');
  tune();
}

function release(id) {
  const voice = voices.get(id);
  if (!voice) return;
  voices.delete(id);
  const {key, envelope, oscillators} = voice;
  if (![...voices.values()].some(v => v.key === key)) key.classList.remove('pressed');
  const now = audio.currentTime;
  const decay = .012 + .32 * (settings.Release / 100) ** 2;
  if (envelope.gain.cancelAndHoldAtTime) envelope.gain.cancelAndHoldAtTime(now);
  else {
    const value = envelope.gain.value;
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setValueAtTime(value, now);
  }
  envelope.gain.setTargetAtTime(0, now, decay);
  oscillators.forEach(osc => osc.stop(now + 7 * decay));
}

const shortcuts = 'AWSEDFTGYHUJKOLP;';
let whites = 0;
[...shortcuts].forEach((letter, note) => {
  const key = document.createElement('button');
  const pitch = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[note % 12];
  key.dataset.note = note;
  key.textContent = letter;
  key.setAttribute('aria-label', pitch + (4 + Math.floor(note / 12)) + ' (' + letter + ')');
  if (pitch.includes('♯')) {
    key.className = 'black';
    key.style.setProperty('--left', whites * 10 + '%');
  } else whites++;
  key.onclick = event => {
    if (event.detail) return;
    const id = Symbol();
    play(id, key);
    setTimeout(() => release(id), 250);
  };
  keys.append(key);
});

function pointer(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  play(event.pointerId, hit?.parentElement === keys ? hit : undefined);
}
keys.onpointerdown = event => {
  if (event.button !== 0) return;
  event.preventDefault();
  keys.setPointerCapture(event.pointerId);
  pointer(event);
};
keys.onpointermove = event => {
  if (keys.hasPointerCapture(event.pointerId)) pointer(event);
};
keys.onpointerup = keys.onpointercancel = keys.onlostpointercapture = event => release(event.pointerId);
keys.oncontextmenu = event => event.preventDefault();
window.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
  const key = keys.children[shortcuts.indexOf(event.key.toUpperCase())];
  if (key) {
    event.preventDefault();
    play(event.code, key);
  }
});
window.addEventListener('keyup', event => release(event.code));
function silence() {
  for (const id of voices.keys()) release(id);
}
window.addEventListener('blur', silence);
window.addEventListener('pagehide', silence);
document.addEventListener('visibilitychange', silence);
