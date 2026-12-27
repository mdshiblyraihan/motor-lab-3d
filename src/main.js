import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/hind-siliguri/bengali-500.css';
import '@fontsource/hind-siliguri/bengali-700.css';
import '@fontsource/hind-siliguri/latin-500.css';
import './style.css';
import { MOTORS, FAMILIES } from './catalog.js';
import { radial } from './motors/radial.js';
import { special } from './motors/special.js';
import { setCut, dispose } from './kit.js';

const $ = (s) => document.querySelector(s);
const bnDigits = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const BODY = ['frame', 'feet', 'eyebolt', 'shieldDE', 'shieldNDE', 'seal', 'fanCover', 'terminalBox', 'terminals', 'lid', 'nameplate', 'fan'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: !window.__still });
renderer.localClippingEnabled = true;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#eef1f4');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const sun = new THREE.DirectionalLight('#ffffff', 1.4);
sun.position.set(5, 8, 6);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const state = { e: 0.6, rotor: 0, slip: 0.05, speed: 1, running: true, playing: !reduced };
const ui = { explode: 0, cut: false, body: true, field: true, step: null, selected: null };
let model = null;
let info = null;
let shown = 0; // eased explode amount
const history = [];

function frameSize() {
  const wide = innerWidth > 980;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // Keep the model centred in the space between the two side panels.
  if (wide) camera.setViewOffset(innerWidth, innerHeight, (364 - 294) / 2, 50, innerWidth, innerHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', frameSize);

function place(dir) {
  const wide = innerWidth > 980;
  const box = new THREE.Box3();
  model.parts.forEach((p) => p.visible && box.expandByObject(p));
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const room = wide ? Math.max(0.45, (innerWidth - 660) / innerHeight) : camera.aspect;
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const dist = (sphere.radius / Math.sin(half)) * (room < 1 ? 1 / Math.max(room, 0.4) : 1) * 0.92;
  controls.target.copy(sphere.center);
  camera.position.copy(sphere.center).addScaledVector(new THREE.Vector3(...dir).normalize(), dist);
  controls.update();
}
const ISO = [-0.75, 0.5, 0.75];
// Pulled apart, the parts spread along the shaft, so look at it more from the side.
const SIDE = [-1, 0.35, 0.3];

function load(id) {
  info = MOTORS.find((x) => x.id === id) || MOTORS[0];
  if (model) {
    scene.remove(model.group);
    dispose(model.group);
  }
  model = info.build.kind === 'radial' ? radial(info.build) : special(info.build);
  model.parts.forEach((p) => (p.userData.home = p.position.clone()));
  scene.add(model.group);
  Object.assign(state, { e: 0.6, rotor: 0, running: true });
  history.length = 0;
  shown = 0;
  Object.assign(ui, { explode: 0, step: null, selected: null, body: true });
  ui.cut = info.build.kind === 'radial';
  $('#explode').value = 0;
  $('#caption').hidden = true;
  $('#slipBox').hidden = !(info.family === 'ind3' || info.id === 'lim');
  $('#body').hidden = !model.parts.some((p) => p.name === 'frame');
  sync();
  fillInfo();
  place(ISO);
  location.hash = info.id;
}

function sync() {
  setCut(ui.cut);
  $('#cut').setAttribute('aria-pressed', ui.cut);
  $('#body').setAttribute('aria-pressed', ui.body);
  $('#field').setAttribute('aria-pressed', ui.field);
  $('#play').textContent = state.playing ? 'থামান' : 'ঘোরান';
}

function fillInfo() {
  $('#nameBn').textContent = info.bn;
  $('#nameEn').textContent = info.en;
  $('#how').replaceChildren(...info.how.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('#formula').textContent = info.formula;
  $('#uses').textContent = info.uses;
  $('#good').textContent = info.good;
  $('#bad').textContent = info.bad;
  $('#parts').replaceChildren(...model.parts.filter((p) => p.name !== 'fieldMarks').map((p) => {
    const li = document.createElement('li');
    li.tabIndex = 0;
    li.dataset.id = p.name;
    li.innerHTML = `<b></b><small lang="en"></small><p></p>`;
    li.querySelector('b').textContent = p.userData.bn;
    li.querySelector('small').textContent = p.userData.en;
    li.querySelector('p').textContent = p.userData.info;
    li.onclick = () => select(ui.selected === p.name ? null : p.name);
    li.onkeydown = (ev) => ev.key === 'Enter' && li.onclick();
    return li;
  }));
  document.querySelectorAll('#motors button').forEach((b) => b.classList.toggle('on', b.dataset.id === info.id));
}

/** Highlight one part by fading everything else. */
function select(id) {
  ui.selected = id;
  model.parts.forEach((p) => fade(p, id && p.name !== id ? 0.12 : 1));
  document.querySelectorAll('#parts li').forEach((li) => li.classList.toggle('on', li.dataset.id === id));
  document.querySelector('#parts li.on')?.scrollIntoView({ block: 'nearest' });
}

function fade(part, amount) {
  part.traverse((o) => {
    if (!o.material) return;
    const m = o.material;
    m.userData.base ??= { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite };
    const b = m.userData.base;
    const transparent = amount < 1 || b.transparent;
    if (m.transparent !== transparent) m.needsUpdate = true;
    m.transparent = transparent;
    m.opacity = b.opacity * amount;
    m.depthWrite = amount < 1 ? false : b.depthWrite;
  });
}

/* ---- step-by-step assembly ---- */
const ASSEMBLY = ['statorCore', 'yoke', 'insulation', 'winding', 'magnets', 'frame', 'feet', 'eyebolt', 'shaft', 'rotorCore', 'cage', 'rotorWinding', 'commutator', 'slipRings', 'centrifugal', 'bearingDE', 'bearingNDE', 'shieldDE', 'shieldNDE', 'brushes', 'seal', 'fan', 'fanCover', 'terminalBox', 'terminals', 'lid', 'nameplate'];
function steps() {
  const rank = (p) => (ASSEMBLY.indexOf(p.name) + 1 || 100);
  return model.parts.filter((p) => p.name !== 'fieldMarks').sort((a, b) => rank(a) - rank(b));
}
function goStep(n) {
  const list = steps();
  ui.step = Math.max(0, Math.min(list.length - 1, n));
  select(null);
  const p = list[ui.step];
  $('#caption').hidden = false;
  $('#caption b').textContent = `ধাপ ${bnDigits(ui.step + 1)} / ${bnDigits(list.length)}: ${p.userData.bn}`;
  $('#caption span').textContent = p.userData.info;
  // Start the arriving part from its pulled-out position.
  p.position.copy(p.userData.home).addScaledVector(p.userData.explode, 0.8);
}

/* ---- per-frame ---- */
function pose(dt) {
  shown += (ui.explode - shown) * Math.min(1, dt * 6);
  const list = ui.step === null ? null : steps();
  model.parts.forEach((p) => {
    const at = list ? list.indexOf(p) : -1;
    const target = p.userData.home.clone();
    if (!list) target.addScaledVector(p.userData.explode, shown * 0.8);
    p.position.lerp(target, list ? Math.min(1, dt * 3) : 1);
    let visible = true;
    if (list && at > ui.step) visible = false;
    if (!list && !ui.body && BODY.includes(p.name)) visible = false;
    if (!ui.field && p.name === 'fieldMarks') visible = false;
    p.visible = visible;
  });
  const arrows = model.group.getObjectByName('field');
  const closed = info.build.body === 'tefc' && ui.body && !ui.cut;
  if (arrows) arrows.visible = !closed && ui.field && shown < 0.05 && ui.step === null && !ui.selected;
}

const wave = $('#wave').getContext('2d');
function drawScope(signals) {
  if (state.playing) history.push(signals.map((s) => s.v));
  if (history.length > 300) history.shift();
  const { width: w, height: h } = wave.canvas;
  wave.clearRect(0, 0, w, h);
  wave.strokeStyle = '#dde2e8';
  wave.lineWidth = 2;
  wave.beginPath();
  wave.moveTo(0, h / 2);
  wave.lineTo(w, h / 2);
  wave.stroke();
  signals.forEach((s, i) => {
    wave.strokeStyle = s.color;
    wave.lineWidth = 4;
    wave.beginPath();
    history.forEach((row, x) => {
      const px = (x / 299) * w;
      const py = h / 2 - (row[i] ?? 0) * h * 0.44;
      if (x) wave.lineTo(px, py);
      else wave.moveTo(px, py);
    });
    wave.stroke();
  });
  const key = info.id + signals.map((s) => s.label).join();
  const legend = $('#legend');
  if (legend.dataset.key !== key) {
    legend.dataset.key = key;
    legend.innerHTML = signals.map((s) => `<span><i style="background:${s.color}"></i>${s.label}</span>`).join('');
  }
}

function readout() {
  let text = 'স্লো মোশনে দেখানো হচ্ছে';
  if (info.family === 'ind3') {
    const poles = 4;
    const ns = (120 * 50) / poles;
    text = `৫০ Hz, ৪ পোল: Ns ${bnDigits(ns)} rpm, রোটর ${bnDigits(Math.round(ns * (1 - state.slip)))} rpm, স্লিপ ${bnDigits(Math.round(state.slip * 100))}%`;
  } else if (info.family === 'ind1' && info.build.start && info.build.start !== 'capRun') {
    text = state.running ? 'চলছে: সুইচ খুলে গেছে' : 'চালু হচ্ছে: স্টার্ট সার্কিট যুক্ত';
  }
  if ($('#readout').textContent !== text) $('#readout').textContent = text;
}

function advance(dt) {
  const w = dt * state.speed * 1.6;
  state.e += w;
  const p = (info.build.poles || 4) / 2;
  const slip = info.family === 'ind3' && info.id !== 'im-cage' && info.id !== 'im-double' && info.id !== 'im-slipring' ? 0 : state.slip;
  if (info.build.drive === 'three') {
    const inductive = info.family === 'ind3';
    state.slip = +$('#slip').value;
    state.rotor = ((state.e / p) * (1 - (inductive ? slip : 0))) + (inductive ? 0 : Math.PI / 2 / p);
  } else if (info.build.drive === 'single') {
    state.running = state.e > 9;
    const ramp = Math.min(1, Math.max(0.1, state.e / 10));
    state.rotor += (w / 2) * ramp * 0.95;
  } else if (info.build.drive === 'brushed') {
    state.rotor += w * 0.6;
  } else {
    state.rotor += w * 0.35;
  }
}

let last = performance.now();
function tick(now, step, draw = true) {
  const dt = step ?? Math.min(0.05, (now - last) / 1000);
  last = now;
  state.slip = +$('#slip').value;
  if (state.playing) advance(dt);
  pose(dt);
  const signals = model.update(state);
  drawScope(signals);
  readout();
  controls.update();
  if (draw) renderer.render(scene, camera);
  // The screenshot test draws single frames itself; a software GPU cannot keep up with a live loop.
  if (!window.__still) requestAnimationFrame(tick);
}

/* ---- UI ---- */
$('#count').textContent = `${bnDigits(MOTORS.length)} ধরনের মোটর, কাজের নীতিসহ`;
const nav = $('#motors');
for (const [fid, name] of FAMILIES) {
  const group = document.createElement('div');
  group.append(Object.assign(document.createElement('h4'), { textContent: name }));
  for (const x of MOTORS.filter((m) => m.family === fid)) {
    const b = document.createElement('button');
    b.dataset.id = x.id;
    b.dataset.text = `${x.bn} ${x.en}`.toLowerCase();
    b.innerHTML = `${x.bn}<small lang="en">${x.en}</small>`;
    b.onclick = () => {
      load(x.id);
      $('#list').classList.remove('open');
    };
    group.append(b);
  }
  nav.append(group);
}
$('#search').oninput = (ev) => {
  const q = ev.target.value.trim().toLowerCase();
  for (const g of nav.children) {
    let any = false;
    for (const b of g.querySelectorAll('button')) {
      b.hidden = !b.dataset.text.includes(q);
      any ||= !b.hidden;
    }
    g.hidden = !any;
  }
};
document.querySelectorAll('#tabs button').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('[data-pane]').forEach((s) => (s.hidden = s.dataset.pane !== b.dataset.tab));
  };
});
$('#play').onclick = () => {
  state.playing = !state.playing;
  sync();
};
$('#speed').oninput = (ev) => (state.speed = +ev.target.value);
$('#explode').oninput = (ev) => {
  ui.explode = +ev.target.value;
  ui.step = null;
  $('#caption').hidden = true;
  shown = ui.explode;
  pose(1);
  place(ui.explode > 0.3 ? SIDE : ISO);
};
$('#cut').onclick = () => {
  ui.cut = !ui.cut;
  sync();
};
$('#body').onclick = () => {
  ui.body = !ui.body;
  sync();
};
$('#field').onclick = () => {
  ui.field = !ui.field;
  sync();
};
$('#front').onclick = () => {
  ui.body = false;
  ui.cut = false;
  sync();
  pose(1);
  place([0, 0, 1]);
};
$('#iso').onclick = () => {
  ui.body = true;
  sync();
  pose(1);
  place(ISO);
};
$('#assemble').onclick = () => {
  ui.explode = shown = 0;
  $('#explode').value = 0;
  ui.cut = false;
  ui.body = true;
  sync();
  pose(1);
  place(ISO);
  goStep(0);
};
$('#next').onclick = () => goStep(ui.step + 1);
$('#prev').onclick = () => goStep(ui.step - 1);
$('#done').onclick = () => {
  ui.step = null;
  $('#caption').hidden = true;
};
$('#openList').onclick = () => {
  $('#info').classList.remove('open');
  $('#list').classList.toggle('open');
};
$('#openInfo').onclick = () => {
  $('#list').classList.remove('open');
  $('#info').classList.toggle('open');
};

/* ---- picking ---- */
const ray = new THREE.Raycaster();
let down = null;
function partAt(ev) {
  ray.setFromCamera(new THREE.Vector2((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1), camera);
  for (const hit of ray.intersectObject(model.group, true)) {
    const m = hit.object.material;
    const clipped = ui.cut && m?.clippingPlanes && hit.point.x < 0 && hit.point.y > 0;
    let o = hit.object;
    let visible = true;
    let part = null;
    while (o) {
      visible &&= o.visible;
      if (o.name === 'field') visible = false;
      if (!part && o.userData.part) part = o;
      o = o.parent;
    }
    if (part && visible && !clipped) return part;
  }
  return null;
}
const view = renderer.domElement;
view.addEventListener('pointerdown', (ev) => (down = [ev.clientX, ev.clientY]));
view.addEventListener('pointerup', (ev) => {
  if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 5) select(partAt(ev)?.name || null);
  down = null;
});
view.addEventListener('pointermove', (ev) => {
  if (ev.pointerType !== 'mouse' || down) return;
  const p = partAt(ev);
  const tip = $('#tip');
  tip.hidden = !p;
  if (p) {
    tip.textContent = p.userData.bn;
    tip.style.left = `${ev.clientX + 14}px`;
    tip.style.top = `${ev.clientY + 14}px`;
  }
});

frameSize();
document.fonts.ready.then(() => {
  load(location.hash.slice(1));
  requestAnimationFrame(tick);
  window.__app = {
    ids: MOTORS.map((x) => x.id),
    render(frames = 1) {
      for (let i = 0; i < frames; i++) tick(performance.now(), 0.05, i === frames - 1);
      // Wait for the GPU so the screenshot does not queue behind it.
      renderer.getContext().finish();
    },
    load,
    parts: () => model.parts.length,
    set(patch) {
      Object.assign(ui, patch);
      if ('explode' in patch) shown = patch.explode;
      sync();
      pose(1);
      place(ui.explode > 0.3 ? SIDE : ISO);
    },
    front: () => $('#front').click(),
    assemble: () => $('#assemble').click(),
  };
});
