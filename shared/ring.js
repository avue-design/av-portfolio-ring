// Curved card ring: cards sit on the outside of a drum, the camera stands in front of it,
// a perspective floor grid runs under it. Drag, wheel and keys rotate it; motion bends the cards.
import * as THREE from 'three';

const VERT = /* glsl */ `
uniform float uAngle;   // card centre angle on the drum (ring rotation included)
uniform float uR;       // drum radius
uniform float uVel;     // signed angular velocity, smoothed
uniform float uFlat;    // 0 = on the drum, 1 = flat target in camera space
uniform mat4 uCamWorld; // camera matrixWorld, for flat targets
uniform vec3 uFlatC;    // flat target centre, camera space
uniform vec2 uFlatS;    // flat target scale (world size / card size)
uniform float uCardY;
uniform float uWave;    // extra bend from speed
uniform float uHover;   // 0..1, hovered card eases toward the camera
varying vec2 vUv;
varying float vFacing;
void main() {
  vUv = uv;
  float speed = abs(uVel);
  // moving cards narrow a little, so the gaps open up like a fanned deck
  vec2 p = vec2(position.x * (1.0 - min(speed * 0.03, 0.04) * (1.0 - uFlat)), position.y);
  // lean: the top of the card trails the motion, like cloth catching air
  float a = uAngle + p.x / uR + uVel * p.y * 0.024;
  // speed pulls the card edges back, so the bend deepens while it moves
  // bend around the drum only (x), and turn each card a little with the motion, like blinds
  float r = uR - uWave * speed * (p.x * p.x) * 0.4 + p.x * uVel * 0.07 + uHover * 0.045 * (1.0 - uFlat);
  vec3 drum = vec3(sin(a) * r, p.y + uCardY, cos(a) * r);
  vec3 flatP = (uCamWorld * vec4(uFlatC + vec3(p.x * uFlatS.x, p.y * uFlatS.y, 0.0), 1.0)).xyz;
  vec3 world = mix(drum, flatP, uFlat);
  vec3 n = normalize(vec3(sin(a), 0.0, cos(a)));
  vec3 toCam = normalize(cameraPosition - drum);
  vFacing = mix(dot(n, toCam), 1.0, uFlat);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform sampler2D uTex2;
uniform float uMix;
uniform vec2 uSize;     // card size in local units (for the corner SDF)
uniform float uRadius;
uniform float uOpacity;
uniform float uBright;
uniform vec3 uFadeCol;
uniform float uFadeAmt;
uniform float uFlat;
uniform vec2 uCover;
uniform float uEdge;
varying vec2 vUv;
varying float vFacing;
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdRound(p, uSize * 0.5, uRadius);
  float aa = fwidth(d) * 0.9;
  float mask = 1.0 - smoothstep(-aa, aa, d);
  vec2 tuv = mix(vUv, (vUv - 0.5) * uCover + 0.5, uFlat);
  vec3 col = mix(texture2D(uTex, tuv).rgb, texture2D(uTex2, tuv).rgb, uMix) * uBright;
  float face = clamp(vFacing, 0.0, 1.0);
  float keep = mix(1.0 - uFadeAmt, 1.0, pow(face, 2.2));
  col = mix(uFadeCol, col, keep);
  // hairline edge so pale cards keep their outline on a pale page
  float edge = 1.0 - smoothstep(0.0, aa * 2.2, -d);
  col = mix(col, col * 0.92, edge * uEdge);
  gl_FragColor = vec4(col, mask * uOpacity * smoothstep(0.02, 0.18, face + uFlat));
}`;

const FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR_FRAG = /* glsl */ `
uniform vec3 uBg; uniform vec3 uLine; uniform float uPx; uniform float uClear; uniform float uCell; uniform float uStrength; uniform float uFade; uniform float uOffset; uniform float uOpacity;
varying vec3 vW;
void main() {
  vec2 c = vec2(vW.x + uOffset, vW.z) / uCell;
  vec2 g = abs(fract(c - 0.5) - 0.5) / max(fwidth(c) * uPx, 1e-4);
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  float dist = length(vW.xz - cameraPosition.xz);
  float fade = exp(-dist * uFade);
  // lines thin out with distance instead of turning into moire
  float lod = clamp(1.0 - length(fwidth(c)) * 1.4, 0.0, 1.0);
  float a = line * fade * lod * uStrength;
  vec3 col = mix(uBg, uLine, a);
  gl_FragColor = uClear > 0.5 ? vec4(uLine, a * uOpacity) : vec4(col, uOpacity);
}`;

// shaders write sRGB directly, so colours stay sRGB (THREE.Color would linearise them)
function hexVec(hex) { const n = parseInt(hex.replace('#', ''), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createRing({
  container, items, theme, shot = null, reducedMotion = false, wheel = true,
  onOpen = () => {}, onFocus = () => {}, onHover = () => {},
}) {
  const isMobile = () => container.clientWidth < 700;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !!theme.transparent, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!shot });
  const inFrame = window.top !== window.self;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, inFrame ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace; // shaders write sRGB values directly
  renderer.setClearColor(theme.bg, theme.transparent ? 0 : 1);
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'pan-y';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, 0.05, 80);

  // ---- layout constants (local units: card width = 1) ----
  const N = items.length;
  const CW = 1, CH = 1 / 1.4545, GAP = 0.016;
  const R = (N * (CW + GAP)) / (Math.PI * 2);
  const STEP = (Math.PI * 2) / N;
  const P = { D: 1.62, pitch: 4.5, cardY: 0.0, floorDrop: 0.64, fov: 46, yaw: -0.03, ...(theme.layout || {}) };

  // ---- cards ----
  const geo = new THREE.PlaneGeometry(CW, CH, 64, 12);
  const texCache = new Map();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const cards = items.map((it, i) => {
    let tex = texCache.get(it.texKey);
    if (!tex) {
      tex = new THREE.CanvasTexture(it.canvas);
      tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = Math.min(8, maxAniso);
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      texCache.set(it.texKey, tex);
    }
    let tex2 = tex;
    if (it.canvasPlain) {
      tex2 = texCache.get(it.texKey + ':plain');
      if (!tex2) { tex2 = new THREE.CanvasTexture(it.canvasPlain); tex2.colorSpace = THREE.NoColorSpace; tex2.anisotropy = Math.min(8, maxAniso); texCache.set(it.texKey + ':plain', tex2); }
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, side: THREE.FrontSide,
      uniforms: {
        uTex: { value: tex }, uTex2: { value: tex2 }, uMix: { value: 0 }, uAngle: { value: 0 }, uR: { value: R }, uVel: { value: 0 }, uWave: { value: 1 },
        uFlat: { value: 0 }, uCamWorld: { value: new THREE.Matrix4() }, uFlatC: { value: new THREE.Vector3(0, 0, -2) }, uFlatS: { value: new THREE.Vector2(1, 1) },
        uCardY: { value: P.cardY }, uSize: { value: new THREE.Vector2(CW, CH) }, uRadius: { value: 0.028 },
        uOpacity: { value: 1 }, uBright: { value: 1 }, uHover: { value: 0 }, uEdge: { value: theme.edge ?? 0 }, uCover: { value: new THREE.Vector2(1, 1) }, uFadeCol: { value: hexVec(theme.fade || theme.bg) }, uFadeAmt: { value: theme.fadeAmt ?? 0.55 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return { ...it, index: i, mesh, mat, base: i * STEP, hover: 0, open: 0 };
  });

  // ---- floor ----
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, depthWrite: false,
    uniforms: { uClear: { value: theme.transparent ? 1 : 0 }, uPx: { value: Math.max(1, Math.min(window.devicePixelRatio, 2)) }, uBg: { value: hexVec(theme.bg) }, uLine: { value: hexVec(theme.grid) }, uCell: { value: theme.cell ?? 0.36 }, uStrength: { value: theme.gridStrength ?? 1 }, uFade: { value: theme.gridFade ?? 0.16 }, uOffset: { value: 0 }, uOpacity: { value: 1 } },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 0;
  scene.add(floor);

  // ---- soft drop shadows (light theme): a blurred plate on the drum just behind each card ----
  let shadows = null;
  if (theme.shadows) {
    const SH_FRAG = /* glsl */ `
uniform vec2 uSize; uniform float uOpacity; uniform float uFlat; uniform float uStrength;
varying vec2 vUv; varying float vFacing;
float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d = sdRound(p, uSize * 0.5 - vec2(0.075), 0.04);
  float a = 1.0 - smoothstep(-0.07, 0.075, d);
  gl_FragColor = vec4(0.16, 0.14, 0.09, a * a * uStrength * uOpacity * (1.0 - uFlat) * clamp(vFacing, 0.0, 1.0));
}`;
    const sgeo = new THREE.PlaneGeometry(CW * 1.14, CH * 1.22, 48, 8);
    shadows = cards.map(cd => {
      const u = cd.mat.uniforms;
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: SH_FRAG, transparent: true, depthWrite: false,
        uniforms: { ...u, uR: { value: R - 0.014 }, uCardY: { value: P.cardY - 0.03 }, uSize: { value: new THREE.Vector2(CW * 1.14, CH * 1.22) }, uStrength: { value: theme.shadowStrength ?? 0.2 }, uFlat: u.uFlat, uOpacity: u.uOpacity, uHover: { value: 0 } },
      });
      const m = new THREE.Mesh(sgeo, mat); m.frustumCulled = false; m.renderOrder = 0.8; scene.add(m); return m;
    });
  }

  // ---- melt: a noisy dark hole with an iridescent rim opens over the ring (switch to the full list) ----
  const overlayScene = new THREE.Scene();
  const overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const meltMat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uP: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 }, uBg: { value: hexVec(theme.bg) }, uCenter: { value: new THREE.Vector2(0.5, 0.52) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
uniform float uP; uniform float uTime; uniform float uAspect; uniform vec3 uBg; uniform vec2 uCenter;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vUv - uCenter; p.x *= uAspect;
  float a = atan(p.y, p.x); float r = length(p);
  // the edge wobbles like a liquid: low-frequency lobes plus a little fast ripple
  float wob = noise(vec2(cos(a) * 1.6 + uTime * 0.5, sin(a) * 1.6 - uTime * 0.4)) * 0.45
            + noise(vec2(cos(a) * 5.0 - uTime * 1.3, sin(a) * 5.0 + uTime)) * 0.12;
  float R = pow(uP, 1.35) * 2.3 * (0.62 + wob);
  float d = r - R;
  float inside = 1.0 - smoothstep(-0.003, 0.003, d);
  float band = 0.012 + 0.006 * wob;
  float rim = exp(-pow(max(d, 0.0) / band, 2.0)) * step(0.0, d) * smoothstep(0.0, 0.06, uP) * (1.0 - smoothstep(0.9, 1.0, uP));
  vec3 irid = 0.62 + 0.22 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + d * 14.0 + a * 0.25 + uTime * 0.2));
  vec3 col = mix(irid, uBg, inside);
  gl_FragColor = vec4(col, max(inside, rim * 0.38));
}`,
  });
  overlayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), meltMat));

  // ---- state ----
  const S = {
    rot: 0, target: 0, vel: 0, velS: 0, dragging: false, lastX: 0, downX: 0, downY: 0, moved: 0, lastT: 0,
    pointer: new THREE.Vector2(-9, -9), px: 0, py: 0, parX: 0, parY: 0, idle: 0, intro: shot ? 1 : 0,
    zoom: 0, morph: 0, frozen: false, hoverIdx: -1, focusIdx: 0, wheelTimer: null, running: true, introT: 0,
  };
  let W = 1, H = 1;

  function layoutCamera() {
    W = container.clientWidth; H = container.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // keep the focus card about 44% of the width on desktop, 82% on phones
    const mob = W < 700;
    const fov = mob ? 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(P.fov) / 2) * 1.0) : THREE.MathUtils.degToRad(P.fov);
    camera.fov = THREE.MathUtils.radToDeg(fov);
    const wantFrac = mob ? (P.fracMobile ?? 0.88) : (P.frac ?? 0.44);
    const halfW = Math.tan(fov / 2) * camera.aspect;
    S.D = (CW / 2) / (halfW * wantFrac) * (1 + 0.04);
    // shift the whole view up or down without changing perspective (positive = content moves up)
    const sh = mob ? (P.shiftYMobile ?? 0.07) : (P.shiftY ?? 0);
    if (sh) camera.setViewOffset(W, H, 0, H * sh, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function placeCamera(dt) {
    const pitch = THREE.MathUtils.degToRad(W < 700 ? (P.pitchMobile ?? 11) : P.pitch);
    const dolly = S.D + (1 - easeOut(S.introT)) * 1.4 - (S.melt || 0) * S.D * 0.32;
    const sway = reducedMotion ? 0 : 1;
    S.parX = damp(S.parX, S.px * sway, 3, dt); S.parY = damp(S.parY, S.py * sway, 3, dt);
    const camZ = R + dolly;
    const camY = P.cardY - Math.tan(pitch) * dolly;
    camera.position.set(S.parX * 0.05, camY + S.parY * 0.025, camZ);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch - S.parY * 0.006, -S.parX * 0.012 + (W < 700 ? 0 : P.yaw), 0);
    floor.position.y = camY - P.floorDrop;
    camera.updateMatrixWorld();
  }
  const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

  // ---- picking ----
  const ray = new THREE.Raycaster();
  function pick(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    // ray vs cylinder x^2 + z^2 = R^2, nearest hit
    const a = d.x * d.x + d.z * d.z, b = 2 * (o.x * d.x + o.z * d.z), c = o.x * o.x + o.z * o.z - R * R;
    const disc = b * b - 4 * a * c; if (disc < 0) return -1;
    const t = (-b - Math.sqrt(disc)) / (2 * a); if (t < 0) return -1;
    const hit = o.clone().addScaledVector(d, t);
    if (Math.abs(hit.y - P.cardY) > CH / 2) return -1;
    const ang = Math.atan2(hit.x, hit.z);
    for (const cd of cards) {
      const dA = wrap(ang - (cd.base + S.rot));
      if (Math.abs(dA * R) < CW / 2) return cd.index;
    }
    return -1;
  }

  // screen rect of a card (CSS px), sampled along the bent surface
  function cardRect(i) {
    const cd = cards[i]; const pts = [];
    for (let sx = -0.5; sx <= 0.5001; sx += 0.125) for (const sy of [-0.5, 0.5]) {
      const a = cd.base + S.rot + (sx * CW) / R;
      const v = new THREE.Vector3(Math.sin(a) * R, P.cardY + sy * CH, Math.cos(a) * R).project(camera);
      pts.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]);
    }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  }

  // a flat target (camera space) that maps a CSS px rect onto the screen
  function flatFor(rect, L = 1.2) {
    const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * L, hw = hh * camera.aspect;
    const cx = (rect.left + rect.width / 2) / W * 2 - 1, cy = -((rect.top + rect.height / 2) / H * 2 - 1);
    return { c: new THREE.Vector3(cx * hw, cy * hh, -L), s: new THREE.Vector2((rect.width / W) * 2 * hw / CW, (rect.height / H) * 2 * hh / CH) };
  }

  // ---- input ----
  const el = renderer.domElement;
  const rotPerPx = () => (STEP * 1.25) / Math.max(320, W * 0.5);
  function down(e) {
    if (S.frozen || S.zoom > 0) return;
    S.dragging = true; S.lastX = e.clientX; S.downX = e.clientX; S.downY = e.clientY; S.moved = 0; S.lastT = performance.now(); S.pv = 0;
    el.setPointerCapture?.(e.pointerId);
    document.body.classList.add('is-dragging');
  }
  function move(e) {
    const r = el.getBoundingClientRect();
    // parallax follows a mouse only; on touch the camera stays centred
    if (e.pointerType === 'mouse') { S.px = ((e.clientX - r.left) / r.width) * 2 - 1; S.py = -((e.clientY - r.top) / r.height) * 2 + 1; }
    S.idle = 0;
    if (S.dragging) {
      const dx = e.clientX - S.lastX; S.lastX = e.clientX;
      // pointer speed in px/s, smoothed, so a flick carries into the release
      const now = performance.now(), mdt = Math.max(1, now - S.lastT) / 1000; S.lastT = now;
      S.pv = S.pv * 0.75 + (dx / mdt) * 0.25;
      S.moved += Math.abs(dx) + Math.abs(e.clientY - S.downY) * 0;
      S.target -= dx * rotPerPx();
    } else if (e.pointerType === 'mouse') {
      const h = pick(e.clientX, e.clientY);
      if (h !== S.hoverIdx) { S.hoverIdx = h; el.style.cursor = h >= 0 ? 'pointer' : 'grab'; onHover(h >= 0 ? cards[h] : null); }
    }
  }
  function up(e) {
    if (!S.dragging) return;
    S.dragging = false; document.body.classList.remove('is-dragging');
    if (S.moved < 6) {
      const h = pick(e.clientX, e.clientY);
      if (h >= 0) { open(h); return; }
    }
    // momentum, then settle on the nearest card
    // glide on with the flick's speed (about a third of a second of travel), then settle on the nearest card
    if (performance.now() - S.lastT > 90) S.pv = 0;
    S.target -= Math.max(-4000, Math.min(4000, S.pv)) * rotPerPx() * 0.34;
    snap();
  }
  function snap() { S.target = Math.round(S.target / STEP) * STEP; }
  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  if (wheel) el.addEventListener('wheel', e => {
    if (S.frozen || S.zoom > 0) return;
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    S.target += d * 0.0012; S.idle = 0;
    clearTimeout(S.wheelTimer); S.wheelTimer = setTimeout(snap, 180);
  }, { passive: false });
  window.addEventListener('keydown', e => {
    if (S.frozen || S.zoom > 0) return;
    if (e.key === 'ArrowRight') { S.target = Math.round(S.target / STEP) * STEP + STEP; }
    if (e.key === 'ArrowLeft') { S.target = Math.round(S.target / STEP) * STEP - STEP; }
    if (e.key === 'Enter' && document.activeElement === document.body) open(S.focusIdx);
  });

  // the card currently facing the camera
  function focusIndex() {
    let best = 0, bd = 9;
    for (const cd of cards) { const d = Math.abs(wrap(cd.base + S.rot)); if (d < bd) { bd = d; best = cd.index; } }
    return best;
  }

  // ---- open / close (zoom the card flat over the viewport) ----
  let zoomTween = null;
  function open(i) {
    const cd = cards[i];
    S.frozen = true;
    // turn the card to the front first
    const d = wrap(cd.base + S.rot);
    S.target = S.rot - d; // rotate so the card faces the camera
    onOpen(cd, i);
  }
  // used by the page to run the zoom; returns a promise
  function zoomTo(i, { duration = 0.9, to = 1 } = {}) {
    const cd = cards[i];
    const gsap = window.gsap;
    return new Promise(res => {
      const vw = { left: 0, top: 0, width: W, height: W / 1.4545 };
      if (vw.height < H) { vw.height = H; vw.width = H * 1.4545; }
      vw.left = (W - vw.width) / 2; vw.top = (H - vw.height) / 2;
      const f = flatFor(vw, 1.0);
      cd.mat.uniforms.uFlatC.value.copy(f.c); cd.mat.uniforms.uFlatS.value.copy(f.s);
      cd.mat.uniforms.uRadius.value = 0.028;
      cd.mat.uniforms.uCover.value.set(1, 1);
      zoomTween?.kill();
      const st = { z: S.zoom };
      zoomTween = gsap.to(st, {
        z: to, duration, ease: to ? 'power4.inOut' : 'power3.inOut',
        onUpdate: () => { S.zoom = st.z; cd.open = st.z; },
        onComplete: () => { if (!to) { S.frozen = false; cd.open = 0; } res(); },
      });
    });
  }

  // ---- morph (direction C): flatten cards onto DOM rects ----
  let morphTargets = null; // Map index -> rect (CSS px), others fade
  function setMorph(t, rects) { S.morph = t; S.dirty = 2; if (rects !== undefined) morphTargets = rects; }

  // ---- shot presets ----
  if (shot === 'drag') { S.rot = S.target = -STEP * 0.62; S.velS = 1.25; S.frozen = true; }
  if (shot === 'rest' || shot === 'panel') { S.rot = S.target = 0; }

  // ---- loop ----
  const clock = new THREE.Clock();
  let frames = 0;
  function frame() {
    if (!S.running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!shot && !reducedMotion) S.introT = Math.min(1, S.introT + dt / 2.4); else S.introT = 1;
    // intro spin
    const introOff = shot || reducedMotion ? 0 : (1 - easeOut(S.introT)) * -STEP * 2.2;
    if (!shot || shot === 'panel') {
      S.idle += dt;
      const prev = S.rot;
      S.rot = damp(S.rot, S.target, S.dragging ? 10 : 3.6, dt);
      const v = (S.rot - prev) / Math.max(dt, 1e-3);
      S.vel = v;
      S.velS = damp(S.velS, Math.max(-2.2, Math.min(2.2, v)), 8, dt);
    }
    placeCamera(dt);
    const fi = focusIndex();
    if (fi !== S.focusIdx) { S.focusIdx = fi; onFocus(cards[fi]); }
    for (const cd of cards) {
      const u = cd.mat.uniforms;
      u.uAngle.value = cd.base + S.rot + introOff;
      u.uVel.value = reducedMotion ? 0 : S.velS * (1 - S.morph);
      cd.hover = damp(cd.hover, cd.index === S.hoverIdx && !S.frozen ? 1 : 0, 10, dt);
      u.uBright.value = 1 + cd.hover * 0.05;
      u.uHover.value = cd.hover;
      u.uCamWorld.value.copy(camera.matrixWorld);
      if (morphTargets) {
        const r = morphTargets.get(cd.index);
        const m = r ? (r.flat ?? easeInOut(S.morph)) : 0;
        if (r) {
          const f = flatFor(r, 1.0); u.uFlatC.value.copy(f.c); u.uFlatS.value.copy(f.s);
          const at = r.width / r.height, ac = CW / CH;
          u.uCover.value.set(at > ac ? 1 : at / ac, at > ac ? ac / at : 1);
          u.uSize.value.set(CW * (1 + (f.s.x - 1) * m), CH * (1 + (f.s.y - 1) * m));
          u.uRadius.value = 0.028 + (((r.radius ?? 20) / r.width) * CW * f.s.x - 0.028) * m;
        } else { u.uSize.value.set(CW, CH); u.uRadius.value = 0.028; }
        u.uFlat.value = m;
        u.uMix.value = Math.min(1, S.morph / 0.25);
        u.uOpacity.value = r ? (r.opacity ?? 1) : 1 - Math.min(1, S.morph * 4);
      } else {
        u.uFlat.value = cd.open;
        u.uOpacity.value = (S.zoom > 0 && cd.open === 0 ? 1 - S.zoom : 1) * (shot ? 1 : Math.min(1, S.introT * 2.2));
      }
      // flat cards share one depth plane: order them explicitly instead of depth testing
      const mr = morphTargets && morphTargets.get(cd.index);
      const isFlat = cd.open > 0 || (mr && u.uFlat.value > 0.001);
      cd.mat.depthTest = !isFlat;
      cd.mesh.renderOrder = isFlat ? 3 + (mr?.order ?? 0) : 1;
    }
    floor.rotation.set(-Math.PI / 2, 0, S.rot + introOff);
    floorMat.uniforms.uOpacity.value = 1;
    // render on demand: skip the draw when nothing visible changed since the last frame
    let hov = 0, open = 0; for (const cd of cards) { hov += cd.hover; open += cd.open; }
    const key = [S.rot, S.velS, S.introT, S.zoom, S.melt || 0, S.morph, S.parX, S.parY, hov, open, W, H].map(v => Math.round(v * 2000)).join(',');
    const still = key === S.lastKey && !S.dirty && !(S.melt > 0.0005 && S.melt < 0.9995);
    S.lastKey = key; if (S.dirty) S.dirty--;
    if (still && frames > 3) { requestAnimationFrame(frame); return; }
    renderer.render(scene, camera);
    if (S.melt > 0.0005) {
      meltMat.uniforms.uP.value = S.melt; meltMat.uniforms.uTime.value += dt; meltMat.uniforms.uAspect.value = W / H;
      renderer.autoClear = false; renderer.render(overlayScene, overlayCam); renderer.autoClear = true;
    }
    frames++;
    if (shot && frames === 3) window.__ringReady = true;
    requestAnimationFrame(frame);
  }
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const ro = new ResizeObserver(() => { layoutCamera(); S.dirty = 2; });
  ro.observe(container);
  layoutCamera();
  requestAnimationFrame(frame);

  return {
    cards, camera, renderer, cardRect, zoomTo, setMorph, focusIndex,
    frontMost(id) { let best = -1, bd = 9; for (const cd of cards) if (cd.id === id) { const d = Math.abs(wrap(cd.base + S.rot)); if (d < bd) { bd = d; best = cd.index; } } return best; },
    get state() { return S; },
    setTheme(t) { renderer.setClearColor(t.bg, 1); floorMat.uniforms.uBg.value = hexVec(t.bg); floorMat.uniforms.uLine.value = hexVec(t.grid); cards.forEach(c => c.mat.uniforms.uFadeCol.value = hexVec(t.fade || t.bg)); },
    setBg(hex, grid) { S.dirty = 2; renderer.setClearColor(hex, 1); floorMat.uniforms.uBg.value = hexVec(hex); if (grid) floorMat.uniforms.uLine.value = hexVec(grid); cards.forEach(c => c.mat.uniforms.uFadeCol.value = hexVec(hex)); },
    setFloorOpacity(o) { S.dirty = 2; floorMat.uniforms.uStrength.value = (theme.gridStrength ?? 1) * o; },
    go(delta) { S.target = Math.round(S.target / STEP) * STEP + delta * STEP; },
    unfreeze() { S.frozen = false; },
    // FULL mode: melt the ring away (to = 1) or bring it back (to = 0)
    melt(to, duration = 1.4) {
      const gsap = window.gsap;
      S.frozen = true; S.melt = S.melt || 0;
      return new Promise(res => {
        const st = { m: S.melt };
        gsap.to(st, { m: to, duration, ease: to ? 'power2.in' : 'power3.out', onUpdate: () => { S.melt = st.m; },
          onComplete: () => { if (!to) S.frozen = false; res(); } });
      });
    },
    pause() { S.running = false; }, resume() { S.dirty = 2; if (!S.running) { S.running = true; clock.getDelta(); requestAnimationFrame(frame); } },
    STEP, R,
  };
}
