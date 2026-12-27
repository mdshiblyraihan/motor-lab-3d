import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/hind-siliguri/bengali-500.css';
import '@fontsource/hind-siliguri/bengali-700.css';
import './style.css';
import { MOTORS, FAMILIES, ENAMEL, ACCENT } from './catalog.js';
import { radial } from './motors/radial.js';
import { special } from './motors/special.js';
import { applyLook, setQuarter, dispose, look, SECT, NORTH, SOUTH } from './kit.js';
import { OUT, IN } from './motors/rotors.js';

const $ = (s) => document.querySelector(s);
const bn = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const still = !!window.__still; // set by the screenshot script
const calm = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth <= 860;
const thumbs = import.meta.glob('./thumbs/*.webp', { eager: true, query: '?url', import: 'default' });

const MODES = [['outside', 'বাইরে'], ['inside', 'ভেতরে'], ['open', 'খোলা'], ['work', 'কাজের নীতি'], ['build', 'জোড়া লাগানো']];
// Out of the way when looking at the slice from the front.
const SHELL = ['shieldDE', 'shieldNDE', 'seal', 'bearingDE', 'bearingNDE', 'fan', 'fanCover', 'terminalBox', 'terminals', 'lid', 'nameplate', 'eyebolt', 'encoder', 'encoderCover', 'connectors', 'capStart', 'capRun', 'slipRings', 'centrifugal', 'resistors', 'feet', 'driver', 'frame'];
const ORDER = ['base', 'yoke', 'statorCore', 'insulation', 'winding', 'frame', 'feet', 'shaft', 'rotorCore', 'cage', 'hysRing', 'innerCore', 'rotorWinding', 'commutator', 'slipRings', 'magnets', 'centrifugal', 'bearingDE', 'bearingNDE', 'brushes', 'shieldDE', 'shieldNDE', 'seal', 'fan', 'fanCover', 'encoder', 'encoderCover', 'eyebolt', 'terminalBox', 'terminals', 'lid', 'connectors', 'capStart', 'capRun', 'resistors', 'nameplate', 'driver'];

/* ---------- studio ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, alpha: true });
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();

// Softboxes: long bright strips give metal the clean highlights of a product photo.
function studio() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: '#6f767c', side: THREE.BackSide }));
  s.add(room);
  const lamp = (w, h, x, y, z, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(22, 9, 0, 19, 2, 7);
  lamp(5, 20, -19, 5, 9, 6);
  lamp(3, 20, 17, 4, 12, 4);
  lamp(16, 4, 4, 7, -20, 5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(29, 32), new THREE.MeshBasicMaterial({ color: '#c9ced2' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -10;
  s.add(floor);
  return s;
}
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio(), 0.03).texture;
scene.environmentIntensity = 0.85;
const sun = new THREE.DirectionalLight('#fff8ee', 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.03;
sun.shadow.bias = -0.0004;
sun.shadow.radius = 7;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.22 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// Soft dark patch where the motor meets the floor.
const contact = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(18,26,36,.55)');
  g.addColorStop(0.55, 'rgba(18,26,36,.2)');
  g.addColorStop(1, 'rgba(18,26,36,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return m;
})();
const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 400);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;

/* ---------- state ---------- */
const state = { e: 0.6, rotor: 0, slip: 0.05, speed: 1, dir: 1, running: true, still: false };
const ui = { mode: 'inside', step: 0, playing: !calm, picked: null, auto: false };
let model = null;
let info = null;
let steps = [];
let cut = { now: 0, goal: 0 };
let spread = { now: 0, goal: 0 };
let shot = null;
let clock = 0;
const history = [];
const size = { w: 1, h: 1 };
const isLinear = () => info.id === 'lim';
const slips = () => info.family === 'ind3';

function resize() {
  size.w = innerWidth;
  size.h = phone() ? Math.round(innerHeight * 0.56) : innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(size.w, size.h, false);
  camera.aspect = size.w / size.h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => {
  resize();
  if (model) frame(true);
});

/** The part of the screen the motor may fill in this view. */
let thumbRegion = null;
function region() {
  if (thumbRegion) return thumbRegion;
  if (phone()) return { l: 14, r: 14, t: $('#title').offsetTop + $('#title').offsetHeight + 6, b: ui.mode === 'work' ? 70 : 18 };
  if (ui.mode === 'open') return { l: 70, r: 70, t: 236, b: 200 };
  if (ui.mode === 'work') return { l: info.build.kind === 'radial' ? 230 : 60, r: 440, t: 116, b: info.build.kind === 'radial' ? 84 : 210 };
  return { l: 50, r: 430, t: 116, b: 92 };
}
const VIEW = {
  outside: [-0.95, 0.36, 0.8],
  inside: [-1, 0.42, 0.72],
  open: [-1, 0.24, 0.34],
  work: [-0.16, 0.12, 1],
  build: [-1, 0.42, 0.72],
};

const boxes = (skip = []) => {
  const box = new THREE.Box3();
  model.group.updateMatrixWorld(true);
  model.parts.forEach((p) => p.visible && !skip.includes(p.name) && box.expandByObject(p));
  return box;
};

/** Find the camera distance at which the whole motor just fits its region. */
function frame(jump = false) {
  const slice = ui.mode === 'work' && info.build.kind === 'radial';
  const v = slice || info.build.kind === 'radial' ? VIEW[ui.mode] : VIEW[ui.mode === 'work' ? 'inside' : ui.mode];
  const dir = new THREE.Vector3(...(phone() && ui.mode === 'open' ? [-1, 0.9, 0.9] : v)).normalize();
  // Fit the real outline: sample the vertices of every part and project them.
  const pts = [];
  const box = new THREE.Box3();
  if (slice) {
    for (let a = 0; a < 48; a++) pts.push(new THREE.Vector3(2.0 * Math.cos((a / 48) * 6.2832), 2.0 * Math.sin((a / 48) * 6.2832), SECT));
    pts.forEach((p) => box.expandByPoint(p));
  } else {
    model.group.updateMatrixWorld(true);
    model.parts.filter((p) => p.visible && p.name !== 'driver' && p.name !== 'fieldMarks').forEach((part) => part.traverse((o) => {
      if (!o.geometry || o.name === 'cable' || o.userData.liveOnly) return;
      const at = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(at.count / 40));
      for (let i = 0; i < at.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld));
    }));
    pts.forEach((p) => box.expandByPoint(p));
  }
  const target = box.getCenter(new THREE.Vector3());
  const r = region();
  const [rw, rh] = [size.w - r.l - r.r, size.h - r.t - r.b];
  const probe = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.1, 500);
  let dist = 30;
  let mid = [0, 0];
  for (let i = 0; i < 8; i++) {
    probe.position.copy(target).addScaledVector(dir, dist);
    probe.lookAt(target);
    probe.updateMatrixWorld();
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (const p of pts) {
      const v = p.clone().project(probe);
      const [x, y] = [((v.x + 1) / 2) * size.w, ((1 - v.y) / 2) * size.h];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    mid = [(x0 + x1) / 2, (y0 + y1) / 2];
    dist = Math.max(dist * Math.max((x1 - x0) / rw, (y1 - y0) / rh), 4);
  }
  const goal = {
    target,
    pos: target.clone().addScaledVector(dir, dist),
    x: mid[0] - (r.l + rw / 2),
    y: mid[1] - (r.t + rh / 2),
  };
  const from = { target: controls.target.clone(), pos: camera.position.clone(), x: camera.view?.offsetX || 0, y: camera.view?.offsetY || 0 };
  shot = { from, goal, t: jump || calm ? 1 : 0 };
  moveCamera(0);

  // Light and floor follow the size of the motor.
  const floorBox = boxes();
  ground.position.y = floorBox.min.y - 0.002;
  const reach = Math.max(6, box.getSize(new THREE.Vector3()).length() * 0.62);
  sun.target.position.copy(target);
  sun.position.copy(target).add(new THREE.Vector3(-0.35, 1.25, 0.75).multiplyScalar(18));
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  const s = floorBox.getSize(new THREE.Vector3());
  contact.visible = ui.mode !== 'open' && !slice;
  ground.visible = !slice;
  sun.castShadow = !slice; // a cross-section reads best evenly lit
  const cable = model.group.getObjectByName('cable');
  if (cable) cable.visible = ui.mode !== 'open';
  contact.position.set(Math.min(target.x, 0.2), floorBox.min.y + 0.004, target.z);
  contact.scale.set(Math.min(s.x, 5.4) * 1.45, s.z * 1.45, 1);
}

function moveCamera(dt) {
  if (!shot) return;
  shot.t = Math.min(1, shot.t + dt / 1.1);
  const k = shot.t * shot.t * (3 - 2 * shot.t);
  const { from, goal } = shot;
  controls.target.lerpVectors(from.target, goal.target, k);
  camera.position.lerpVectors(from.pos, goal.pos, k);
  camera.setViewOffset(size.w, size.h, from.x + (goal.x - from.x) * k, from.y + (goal.y - from.y) * k, size.w, size.h);
  if (shot.t >= 1) shot = null;
}

/* ---------- modes ---------- */
function setMode(mode, jump = false) {
  ui.mode = mode;
  ui.step = 0;
  ui.picked = null;
  ui.auto = mode === 'build' && !calm;
  document.body.dataset.mode = mode;
  const rad = info.build.kind === 'radial';
  const live = mode === 'work';
  state.still = mode === 'open' || mode === 'build';
  Object.assign(state, { rotor: 0, e: 0.6, dir: 1, running: true });
  history.length = 0;
  spread.goal = mode === 'open' ? 1 : 0;
  const opens = mode === 'inside' || mode === 'build';
  cut.goal = opens ? 1 : 0;
  if (mode === 'inside' && !jump) cut.now = 0;
  if (mode === 'build') cut.now = 1;
  model.parts.forEach((p) => (p.position.copy(p.userData.home), (p.visible = true)));
  applyLook(model.group, live && rad ? 'slice' : opens ? 'quarter' : 'solid', live);
  fadeAll(1);
  if (jump || calm) {
    spread.now = spread.goal;
    cut.now = cut.goal;
  }
  // Fit the camera to where things will end up, not to where they are now.
  const eased = spread.now;
  spread.now = spread.goal;
  pose(0, true);
  model.update(state);
  frame(jump);
  $('#labels').hidden = mode !== 'open' || phone();
  if (mode === 'open') layoutLabels();
  spread.now = eased;
  $('#leaders').style.display = mode !== 'open' || phone() ? 'none' : '';
  $('#scope').hidden = !live;
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  if (live) prefill();
  write();
  if (live) teach(0);
  if (mode === 'build') buildTo(0);
}

const listed = () => model.parts.filter((p) => p.name !== 'fieldMarks').sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name));

function write() {
  const box = $('#copy');
  box.replaceChildren();
  box.scrollTop = 0;
  if (ui.mode === 'outside') {
    box.append(el('h2', { textContent: 'কোথায় লাগে' }), el('p', { textContent: `${info.uses}।` }),
      el('h3', { textContent: 'সুবিধা' }), el('p', { textContent: `${info.good}।` }),
      el('h3', { textContent: 'অসুবিধা' }), el('p', { textContent: `${info.bad}।` }));
  } else if (ui.mode === 'inside') {
    box.append(el('h2', { textContent: `${bn(listed().length)}টি অংশ` }));
    const ul = el('ul', { className: 'parts' });
    listed().forEach((p) => {
      const li = el('li', { tabIndex: 0 }, p.userData.bn, el('small', { lang: 'en', textContent: p.userData.en }), el('p', { textContent: p.userData.info }));
      li.dataset.id = p.name;
      li.onclick = () => pick(ui.picked === p.name ? null : p.name);
      li.onkeydown = (ev) => ev.key === 'Enter' && li.onclick();
      ul.append(li);
    });
    box.append(ul);
  } else if (ui.mode === 'open') {
    const p = model.parts.find((x) => x.name === ui.picked);
    if (p) box.append(el('h2', { textContent: p.userData.bn }), el('p', { textContent: p.userData.info }));
    else if (phone()) listed().forEach((x) => box.append(el('h3', { textContent: x.userData.bn }), el('p', { textContent: x.userData.info })));
    else box.append(el('p', { textContent: 'যেকোনো অংশে ক্লিক করলে তার কাজ দেখাবে।' }));
  } else if (ui.mode === 'work') {
    const ol = el('ol', { className: 'steps' });
    info.how.forEach((t, i) => {
      const li = el('li', { tabIndex: 0, textContent: t });
      li.dataset.n = bn(i + 1);
      li.onclick = () => teach(i);
      li.onkeydown = (ev) => ev.key === 'Enter' && teach(i);
      ol.append(li);
    });
    box.append(ol);
    if (info.formula) box.append(el('p', { className: 'formula', lang: 'en', textContent: info.formula }));
    if (info.build.kind === 'radial') box.append(legend());
    box.append(settings());
  } else {
    box.append(el('h2', { id: 'stepName' }), el('p', { id: 'stepText' }));
    const acts = el('div', { className: 'acts' });
    const go = (n) => () => {
      ui.auto = false;
      buildTo(n());
    };
    acts.append(el('button', { textContent: 'আগের ধাপ', onclick: go(() => ui.step - 1) }), el('button', { textContent: 'পরের ধাপ', onclick: go(() => ui.step + 1) }),
      el('button', { textContent: 'শুরু থেকে', onclick: () => { buildTo(0); ui.auto = true; } }));
    box.append(acts);
  }
}

function legend() {
  const items = [[NORTH, 'N পোল'], [SOUTH, 'S পোল']];
  if (info.build.drive === 'three' && slips() && info.build.rotor !== 'wound') items.push([OUT, 'বারে কারেন্ট ⊙'], [IN, 'বারে ⊗']);
  const k = el('div', { className: 'key' });
  items.forEach(([c, t]) => k.append(el('span', {}, Object.assign(el('i'), { style: `background:${c}` }), t)));
  k.append(el('span', { textContent: '⊙ কারেন্ট আপনার দিকে, ⊗ উল্টো দিকে' }));
  return k;
}

function settings() {
  const box = el('div', { className: 'set' });
  const slider = (name, key, min, max, step, show) => {
    const out = el('output', { textContent: show(state[key]) });
    const input = el('input', { type: 'range', min, max, step });
    input.value = state[key];
    input.oninput = () => {
      state[key] = +input.value;
      // Keep the rotor where it is; only its speed changes from now on.
      if (key === 'slip') state.base = state.rotor - (state.dir * state.e * (1 - state.slip)) / pairs();
      out.textContent = show(state[key]);
      rpm();
    };
    box.append(el('label', {}, name, input, out));
  };
  slider('গতি', 'speed', 0.1, 3, 0.05, (v) => `${bn(v.toFixed(1))}×`);
  const line = el('p', { className: 'rpm' });
  const rpm = () => {
    const n = 1500 * (1 - state.slip);
    line.textContent = slips() ? `ক্ষেত্র ${bn(1500)} rpm, রোটর ${bn(Math.round(n))} rpm (৫০ Hz, ৪ পোল)` : 'বোঝার সুবিধার জন্য খুব ধীরে দেখানো হচ্ছে।';
  };
  if (slips() || isLinear()) slider('স্লিপ', 'slip', 0.01, 0.4, 0.01, (v) => `${bn(Math.round(v * 100))}%`);
  rpm();
  box.append(line);
  const acts = el('div', { className: 'acts' });
  const play = el('button', { textContent: ui.playing ? 'থামান' : 'চালান' });
  play.onclick = () => {
    ui.playing = !ui.playing;
    play.textContent = ui.playing ? 'থামান' : 'চালান';
  };
  acts.append(play);
  if (info.build.drive === 'three') acts.append(el('button', { textContent: 'দুই ফেজ অদলবদল', onclick: reverse }));
  if (info.build.start && info.build.start !== 'capRun') acts.append(el('button', { textContent: 'আবার চালু করুন', onclick: () => Object.assign(state, { e: 0, running: false }) }));
  box.append(acts);
  return box;
}

function reverse() {
  state.dir *= -1;
  state.base = state.rotor - (state.dir * state.e * (slips() ? 1 - state.slip : 1)) / pairs();
}

/** Each sentence of the principle also changes what the picture stresses. */
function teach(i) {
  const last = ui.step;
  ui.step = i;
  document.querySelectorAll('.steps li').forEach((li, k) => li.classList.toggle('on', k === i));
  const get = (n) => model.group.getObjectByName(n);
  fadeAll(1);
  if (get('force')) get('force').visible = false;
  state.bars = info.id !== 'im-cage' || i > 0;
  if (info.id !== 'im-cage') return;
  if (i >= 2) get('force').visible = true;
  if (i === 4 && last !== 4) reverse();
}

function buildTo(n) {
  steps = listed();
  ui.step = Math.max(0, Math.min(steps.length - 1, n));
  clock = 0;
  const p = steps[ui.step];
  steps.forEach((x, i) => {
    x.visible = i <= ui.step;
    if (i < ui.step) x.position.copy(x.userData.home);
  });
  if (!calm) p.position.copy(p.userData.home).addScaledVector(p.userData.explode, 0.75);
  $('#stepName').textContent = `ধাপ ${bn(ui.step + 1)}/${bn(steps.length)}: ${p.userData.bn}`;
  $('#stepText').textContent = p.userData.info;
}

function pick(id) {
  ui.picked = id;
  model.parts.forEach((p) => fade(p, id && p.name !== id ? 0.045 : 1));
  if (ui.mode === 'open') write();
  document.querySelectorAll('.parts li, #labels button').forEach((x) => x.classList.toggle('on', x.dataset.id === id));
  document.querySelector('.parts li.on')?.scrollIntoView({ block: 'nearest' });
}

const fadeAll = (v) => model.parts.forEach((p) => fade(p, v));
function fade(part, amount) {
  part.traverse((o) => {
    if (!o.material || o.userData.liveOnly) return;
    const m = o.material;
    m.userData.base ??= { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite };
    const b = m.userData.base;
    const see = amount < 1 || b.transparent;
    if (m.transparent !== see) m.needsUpdate = true;
    m.transparent = see;
    m.opacity = b.opacity * amount;
    m.depthWrite = amount < 1 ? false : b.depthWrite;
    if (o.isMesh) o.castShadow = amount === 1;
  });
}

/* ---------- exploded-view labels, like a workshop drawing ---------- */
let tags = [];
function layoutLabels() {
  const host = $('#labels');
  host.replaceChildren();
  tags = model.parts.filter((p) => !['fieldMarks', 'driver'].includes(p.name)).map((p) => {
    const box = new THREE.Box3().setFromObject(p);
    const b = el('button', { textContent: p.userData.bn });
    b.dataset.id = p.name;
    b.onclick = () => pick(ui.picked === p.name ? null : p.name);
    host.append(b);
    const high = p.userData.explode.y > 0.5;
    const c = box.getCenter(new THREE.Vector3());
    return { b, high, at: c.setY(high ? box.max.y : c.y), w: b.offsetWidth, i: 0 };
  });
  // Low parts alternate between the lanes above and below the shaft.
  const flat = tags.filter((t) => !t.high).sort((a, b) => a.at.z - b.at.z);
  flat.forEach((t, i) => (t.top = i % 2 === 0));
  tags.forEach((t) => t.high && (t.top = true));
}

function drawLabels() {
  const svg = $('#leaders');
  const r = region();
  const px = (v) => {
    const p = v.clone().project(camera);
    return [((p.x + 1) / 2) * size.w, ((1 - p.y) / 2) * size.h];
  };
  let out = '';
  const a = px(new THREE.Vector3(0, 0, -12));
  const b = px(new THREE.Vector3(0, 0, 14));
  out += `<line class="axis" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
  tags.forEach((t) => ([t.x, t.y] = px(t.at)));
  const spill = [];
  for (const top of [true, false]) {
    const lane = [...tags.filter((t) => t.top === top), ...(top ? [] : spill)].sort((p, q) => p.x - q.x);
    const ends = [];
    for (const t of lane) {
      // First row with room; rows are 30 px apart, going away from the motor.
      let row = ends.findIndex((e) => t.x - t.w / 2 > e + 14);
      if (row < 0) row = ends.length;
      // Never climb into the title: the rest goes below.
      if (top && row > 3) {
        spill.push(t);
        continue;
      }
      ends[row] = t.x + t.w / 2;
      const y = top ? r.t - 24 - row * 30 : size.h - r.b + 6 + row * 30;
      t.b.style.left = `${t.x}px`;
      t.b.style.top = `${y}px`;
      out += `<line x1="${t.x}" y1="${top ? y + 24 : y}" x2="${t.x}" y2="${t.y}"/><circle cx="${t.x}" cy="${t.y}" r="3"/>`;
    }
  }
  svg.innerHTML = out;
}

/* ---------- per frame ---------- */
const pairs = () => (info.build.poles || 4) / 2;

function advance(dt) {
  const w = dt * state.speed * 1.3;
  state.e += w;
  if (info.build.drive === 'three') {
    state.rotor = state.base + (state.dir * state.e * (slips() ? 1 - state.slip : 1)) / pairs();
  } else if (info.build.drive === 'single') {
    state.running = state.e > 9;
    state.rotor += (w / 2) * Math.min(1, Math.max(0.1, state.e / 10)) * 0.95;
  } else if (info.build.drive === 'brushed') state.rotor += w * 0.6;
  else state.rotor += w * 0.35;
}

function pose(dt, all = false) {
  const slice = ui.mode === 'work' && info.build.kind === 'radial';
  model.parts.forEach((p) => {
    if (ui.mode === 'build' && !all) {
      p.position.lerp(p.userData.home, Math.min(1, dt * 4));
      return;
    }
    p.position.copy(p.userData.home).addScaledVector(p.userData.explode, spread.now);
    p.visible = slice ? !SHELL.includes(p.name) : p.userData.liveOnly ? look.live : true;
  });
}

function prefill() {
  // Start with a full trace instead of an empty graph.
  const keep = { ...state };
  if (!(info.build.start && info.build.start !== 'capRun')) {
    for (let i = 0; i < 220; i++) {
      advance(1 / 60);
      history.push(model.update(state).map((s) => s.v));
    }
  } else Object.assign(state, { ...keep, e: 0, running: false });
}

const wave = $('#wave');
const pen = wave.getContext('2d');
function drawScope(signals, moving) {
  if (moving) history.push(signals.map((s) => s.v));
  while (history.length > 220) history.shift();
  const k = Math.min(devicePixelRatio, 2);
  const [w, h] = [wave.clientWidth, wave.clientHeight];
  if (wave.width !== w * k) Object.assign(wave, { width: w * k, height: h * k });
  pen.setTransform(k, 0, 0, k, 0, 0);
  pen.clearRect(0, 0, w, h);
  const room = 92;
  pen.fillStyle = '#9aa5b1';
  pen.fillRect(0, h / 2, w - room, 1);
  pen.font = '700 14px Manrope, "Hind Siliguri"';
  pen.textBaseline = 'middle';
  const tips = [];
  signals.forEach((s, i) => {
    pen.strokeStyle = s.color;
    pen.lineWidth = 2.5;
    pen.beginPath();
    history.forEach((row, x) => {
      const p = [((x + 220 - history.length) / 219) * (w - room - 6), h / 2 - (row[i] ?? 0) * (h * 0.42)];
      if (x) pen.lineTo(...p);
      else pen.moveTo(...p);
    });
    pen.stroke();
    tips.push({ s, y: h / 2 - s.v * h * 0.42 });
  });
  // Names ride at the tip of each line, nudged apart when they meet.
  tips.sort((a, b) => a.y - b.y);
  tips.forEach((t, i) => (t.ly = Math.max(9, t.y, i ? tips[i - 1].ly + 16 : 0)));
  const over = tips.length ? tips[tips.length - 1].ly - (h - 9) : 0;
  tips.forEach((t) => {
    pen.fillStyle = t.s.color;
    pen.beginPath();
    pen.arc(w - room - 6, t.y, 4, 0, 7);
    pen.fill();
    pen.fillText(t.s.label, w - room + 6, t.ly - Math.max(0, over), room - 6);
  });
}

let last = performance.now();
function tick(now, step, draw = true) {
  const dt = step ?? Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = (v, rate) => {
    const d = v.goal - v.now;
    v.now = Math.abs(d) < 0.002 ? v.goal : v.now + d * Math.min(1, dt * rate);
  };
  ease(cut, 2.6);
  ease(spread, 3.2);
  setQuarter(cut.now);
  const moving = ui.playing && !state.still;
  if (moving) advance(dt);
  if (ui.mode === 'build' && ui.auto && (clock += dt) > 1.9) {
    if (ui.step < steps.length - 1) buildTo(ui.step + 1);
    else ui.auto = false;
  }
  pose(dt);
  const signals = model.update(state);
  if (ui.mode === 'work') drawScope(signals, moving);
  moveCamera(dt);
  if (!shot) controls.update();
  else camera.lookAt(controls.target);
  if (ui.mode === 'open' && !phone()) {
    camera.updateMatrixWorld();
    drawLabels();
    const ready = spread.now > 0.97 && !shot;
    $('#labels').style.opacity = $('#leaders').style.opacity = ready ? 1 : 0;
  }
  if (draw) renderer.render(scene, camera);
  // The screenshot script draws single frames itself.
  if (!still) requestAnimationFrame(tick);
}

/* ---------- loading ---------- */
function load(id, mode = 'inside', jump = false) {
  info = MOTORS.find((x) => x.id === id) || MOTORS[0];
  if (model) {
    scene.remove(model.group);
    dispose(model.group);
  }
  // Servos and small PM machines are black-anodised, not painted.
  look.enamel = info.build.body === 'square' ? '#25282b' : ENAMEL[info.family];
  look.section = '#b8321f';
  document.documentElement.style.setProperty('--paint', ACCENT[info.family]);
  model = info.build.kind === 'radial' ? radial(info.build) : special(info.build);
  model.group.traverse((o) => {
    if (o.isMesh && !(o.material.isMeshBasicMaterial)) o.castShadow = o.receiveShadow = true;
  });
  model.parts.forEach((p) => (p.userData.home = p.position.clone()));
  scene.add(model.group);
  state.base = 0;
  spread = { now: 0, goal: 0 };
  $('#nameBn').textContent = info.bn;
  $('#nameEn').textContent = info.en;
  document.title = `${info.bn}, মোটর ল্যাব 3D`;
  setMode(mode, jump);
  window.history.replaceState(null, '', `#${info.id}`);
}

/* ---------- controls ---------- */
MODES.forEach(([id, name]) => {
  const b = el('button', { textContent: name, onclick: () => setMode(id) });
  b.dataset.mode = id;
  $('#modes').append(b);
});
for (const [fid, name] of FAMILIES) {
  const grid = el('div', { className: 'grid' });
  MOTORS.filter((x) => x.family === fid).forEach((x) => {
    const src = thumbs[`./thumbs/${x.id}.webp`];
    const b = el('button', { onclick: () => { $('#all').close(); load(x.id); } });
    if (src) b.append(el('img', { src, alt: '' }));
    b.append(el('b', { textContent: x.bn }), el('small', { lang: 'en', textContent: x.en }));
    b.dataset.text = `${x.bn} ${x.en}`.toLowerCase();
    grid.append(b);
  });
  $('#motors').append(el('section', { className: 'fam' }, el('h3', { textContent: name }), grid));
}
$('#openAll').onclick = () => $('#all').showModal();
$('#closeAll').onclick = () => $('#all').close();
$('#search').oninput = (ev) => {
  const q = ev.target.value.trim().toLowerCase();
  let hits = 0;
  document.querySelectorAll('.fam').forEach((f) => {
    let any = 0;
    f.querySelectorAll('.grid button').forEach((b) => {
      b.hidden = !b.dataset.text.includes(q);
      any += !b.hidden;
    });
    f.hidden = !any;
    hits += any;
  });
  $('#none').hidden = hits > 0;
};

const ray = new THREE.Raycaster();
let down = null;
function partAt(ev) {
  const box = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((ev.clientX - box.left) / box.width) * 2 - 1, -((ev.clientY - box.top) / box.height) * 2 + 1), camera);
  for (const hit of ray.intersectObject(model.group, true)) {
    const planes = hit.object.material?.clippingPlanes;
    if (planes) {
      const outside = planes.map((p) => p.distanceToPoint(hit.point) < 0);
      if (hit.object.material.clipIntersection ? outside.every(Boolean) : outside.some(Boolean)) continue;
    }
    let part = null;
    let seen = true;
    for (let o = hit.object; o; o = o.parent) {
      seen &&= o.visible;
      if (!part && o.userData.part) part = o;
    }
    if (part && seen) return part;
  }
  return null;
}
const view = renderer.domElement;
view.addEventListener('pointerdown', (ev) => {
  down = [ev.clientX, ev.clientY];
  if (shot) {
    shot.t = 1;
    moveCamera(0);
  }
});
view.addEventListener('pointerup', (ev) => {
  const click = down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 5;
  down = null;
  if (click && (ui.mode === 'inside' || ui.mode === 'open')) {
    const id = partAt(ev)?.name || null;
    pick(id === ui.picked ? null : id);
  }
});
let hover = 0;
view.addEventListener('pointermove', (ev) => {
  if (ev.pointerType !== 'mouse' || down || performance.now() - hover < 60) return;
  hover = performance.now();
  const p = partAt(ev);
  const tip = $('#tip');
  tip.hidden = !p;
  if (!p) return;
  tip.textContent = p.userData.bn;
  tip.style.left = `${ev.clientX + 16}px`;
  tip.style.top = `${ev.clientY + 14}px`;
});
view.addEventListener('pointerleave', () => ($('#tip').hidden = true));

resize();
Promise.all([document.fonts.load('700 20px Manrope'), document.fonts.load('700 20px "Hind Siliguri"', 'মোটর')]).then(() => {
  load(location.hash.slice(1), 'inside', still);
  if (!still) requestAnimationFrame(tick);
  window.__app = {
    ids: MOTORS.map((x) => x.id),
    triangles: () => renderer.info.render.triangles,
    show(id, mode) {
      load(id, mode, true);
      return model.parts.length;
    },
    teach,
    pick,
    buildTo,
    play: () => (ui.playing = true),
    resize,
    render(frames = 1) {
      for (let i = 0; i < frames; i++) tick(performance.now(), 0.05, i === frames - 1);
      renderer.getContext().finish();
    },
    /** Small transparent picture of one motor for the catalogue. */
    thumb(id) {
      load(id, 'inside', true);
      Object.assign(size, { w: 400, h: 300 });
      renderer.setPixelRatio(1);
      renderer.setSize(400, 300, false);
      camera.aspect = 4 / 3;
      thumbRegion = { l: 14, r: 14, t: 10, b: 14 };
      frame(true);
      thumbRegion = null;
      tick(performance.now(), 0.05);
      const url = view.toDataURL('image/webp', 0.86);
      resize();
      return url;
    },
  };
});
