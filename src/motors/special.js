// Motors whose shape is not "rotor inside stator".
import * as THREE from 'three';
import { Model, V, TAU, PHASE, NORTH, SOUTH, M, glow, mat, mesh, box, cyl, ring, arc, polar, tube, toothCoil, bearing, plate, rrect, look } from '../kit.js';
import { driver } from './radial.js';

const { cos, sin, PI } = Math;

function arrow(parent, color, head = 0.18) {
  const a = new THREE.ArrowHelper(V(1, 0, 0), V(), 1, color, head, head * 0.7);
  for (const o of [a.line, a.cone]) {
    o.material.depthTest = false;
    o.renderOrder = 10;
  }
  parent.add(a);
  return (from, dir, len) => {
    a.visible = len > 0.04;
    a.position.copy(from);
    a.setDirection(dir.clone().normalize());
    a.setLength(Math.max(len, 0.01), head, head * 0.7);
  };
}

function base(m, w, d, y = -2, cradle = null) {
  const g = m.part('base', 'বেস', 'Base', 'সব অংশ যার ওপর বসানো।', V(0, -2.5, 0));
  plate(rrect(w, d, 0.18), 0.2, mat('#2d3238', { metal: 0.2, rough: 0.6 }), V(0, y, 0), g, 0.03).rotation.x = Math.PI / 2;
  if (!cradle) return;
  // A saddle that carries a round body.
  const s = new THREE.Shape();
  s.absarc(0, 0, cradle.r, -PI / 2 - 0.6, -PI / 2 + 0.6, false);
  s.lineTo(cradle.r * 0.72, y + 0.1);
  s.lineTo(-cradle.r * 0.72, y + 0.1);
  s.closePath();
  plate(s, cradle.len, mat('#2d3238', { metal: 0.2, rough: 0.6 }), V(0, 0, cradle.z), g, 0.02);
}

/** Flat three-phase primary under a moving secondary (LIM) or magnet track mover (LSM). */
function linear(o) {
  const m = new Model();
  const L = 7.2;
  const core = m.part('statorCore', 'প্রাইমারি কোর (খুলে সোজা করা স্টেটর)', 'Flat primary core', 'গোল স্টেটরকে কেটে সোজা করলে যা হয়। ঘূর্ণায়মান ক্ষেত্রের বদলে এখানে চলমান (travelling) ক্ষেত্র।', V(0, -1.2, 0));
  box(L, 0.45, 1.4, M.lam(), V(0, -1.4, 0), core);
  const n = 18;
  const step = L / n;
  for (let i = 0; i <= n; i++) box(step * 0.42, 0.6, 1.4, M.lam(), V(-L / 2 + i * step, -0.9, 0), core);
  const wind = m.part('winding', 'থ্রি-ফেজ কয়েল', 'Three-phase coils', 'R, -B, Y, -R, B, -Y ক্রমে সাজানো; তাই চৌম্বক তরঙ্গ এক দিকে গড়িয়ে যায়।', V(0, 1.2, 0));
  const coils = [];
  const order = [['R', 1, 0], ['B', -1, 2], ['Y', 1, 1], ['R', -1, 0], ['B', 1, 2], ['Y', -1, 1]];
  for (let i = 0; i < n; i++) {
    const [ph, sign, k] = order[i % 6];
    const material = M.winding(PHASE[ph]);
    const g = toothCoil(0, -1.12, -0.66, step * 0.5, 1.5, material, wind, 4);
    g.rotation.z = PI / 2;
    g.position.x = -L / 2 + (i + 0.5) * step;
    coils.push({ material, k, sign, ph });
  }
  const rails = m.part('rails', 'গাইড রেল', 'Guide rails', 'চলন্ত অংশকে সোজা পথে ও নির্দিষ্ট ফাঁকে রাখে।', V(0, 0, 2.6));
  for (const z of [-1.15, 1.15]) cyl(0.09, L + 1.4, M.steel(), V(0, -0.38, z), rails, 20).rotation.y = PI / 2;
  const mover = new THREE.Group();
  m.group.add(mover);
  const car = m.part('mover', 'চলন্ত গাড়ি', 'Carriage', 'রেলের ওপর চলে; লোড এখানে বসে।', V(0, 2.8, 0), mover);
  box(2.2, 0.16, 2.6, M.cover(), V(0, -0.2, 0), car);
  for (const x of [-0.8, 0.8]) for (const z of [-1.15, 1.15]) box(0.4, 0.3, 0.3, M.dark(), V(x, -0.36, z), car);
  const sec = m.part('secondary', o.sync ? 'চুম্বক সারি' : 'অ্যালুমিনিয়াম সেকেন্ডারি', o.sync ? 'Magnet array' : 'Aluminium reaction plate',
    o.sync ? 'পর্যায়ক্রমে N-S চুম্বক। চলমান ক্ষেত্রের সাথে তাল মিলিয়ে সমান গতিতে চলে (slip নেই)।' : 'পাতে eddy current আবেশিত হয়ে ধাক্কা তৈরি করে। এটি খুলে সোজা করা কেজ রোটর।', V(0, 1.5, 0), mover);
  if (o.sync) for (let i = 0; i < 6; i++) box(0.34, 0.12, 1.4, i % 2 ? M.south() : M.north(), V(-1.0 + i * 0.4, -0.34, 0), sec);
  else box(2.4, 0.08, 1.6, M.alu(), V(0, -0.34, 0), sec);
  const waves = m.part('fieldMarks', 'চলমান চৌম্বক তরঙ্গ', 'Travelling field', 'লাল N, নীল S। তরঙ্গটি প্রাইমারি বরাবর সরে যায়।');
  waves.userData.liveOnly = true;
  const arrows = Array.from({ length: n }, () => [arrow(waves, NORTH, 0.12), arrow(waves, SOUTH, 0.12)]);
  base(m, L + 1.8, 3.2, -1.75);
  m.onUpdate((s) => {
    for (const c of coils) glow(c.material, cos(s.e - (c.k * TAU) / 3) * c.sign, PHASE[c.ph]);
    arrows.forEach(([up, down], i) => {
      const x = -L / 2 + i * step;
      const b = cos(s.e - (i * PI) / 3);
      up(V(x, -0.62, 0.8), V(0, 1, 0), b > 0 ? b * 0.6 : 0);
      down(V(x, -0.02, 0.8), V(0, -1, 0), b < 0 ? -b * 0.6 : 0);
    });
    const speed = o.sync ? 1 : 1 - s.slip * 4;
    const x = ((((s.e * 0.34 * Math.max(0.3, speed)) % 5) + 5) % 5) - 2.5;
    mover.position.x = x;
    return ['R', 'Y', 'B'].map((k, i) => ({ label: k, color: PHASE[k], v: cos(s.e - (i * TAU) / 3) }));
  });
  return m;
}

/** Disc-shaped motor: flux runs along the shaft. */
function axial() {
  const m = new Model();
  const spin = new THREE.Group();
  m.group.add(spin);
  const coils = [];
  const stator = m.part('winding', 'চাকতি স্টেটর (কয়েল)', 'Disc stator with coils', 'গোল চাকতিতে সাজানো কয়েল; ফ্লাক্স যায় শ্যাফট বরাবর।');
  const core = m.part('statorCore', 'স্টেটর রিং', 'Stator ring', 'কয়েল ধরে রাখে।', V(0, -2.6, 0));
  ring(2.05, 1.86, 0.5, M.lam(), null, core, 0.02);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const material = M.winding([PHASE.R, PHASE.Y, PHASE.B][i % 3]);
    const g = new THREE.Group();
    // Flat wedge-shaped coils that fill the disc, as in real pancake motors.
    for (let layer = 0; layer < 5; layer++) {
      for (let n = 0; n < 4; n++) {
        const t = n * 0.05;
        const [x0, x1] = [0.98 + t, 1.82 - t];
        const half = (x) => x * Math.tan(PI / 12) - 0.035 - t;
        const [h0, h1] = [Math.max(half(x0), 0.02), half(x1)];
        const c = 0.05;
        tube([V(x0, -h0 + 0.01, 0), V(x0 + c, -h0 - 0.02, 0), V(x1 - c, -h1, 0), V(x1, -h1 + c, 0), V(x1, h1 - c, 0), V(x1 - c, h1, 0), V(x0 + c, h0 + 0.02, 0), V(x0, h0 - 0.01, 0)], 0.026, material, g, true, 44, 6)
          .position.z = (layer - 2) * 0.054;
      }
    }
    g.rotation.z = a;
    stator.add(g);
    coils.push({ material, k: i % 3, ph: 'RYB'[i % 3] });
  }
  for (const [side, id] of [[1, 'rotorFront'], [-1, 'rotorRear']]) {
    const disc = m.part(id, side > 0 ? 'সামনের রোটর চাকতি' : 'পেছনের রোটর চাকতি', side > 0 ? 'Front rotor disc' : 'Rear rotor disc',
      'স্টিল চাকতিতে পর্যায়ক্রমে N-S চুম্বক। দুই পাশে দুটি চাকতি বেশি টর্ক দেয়।', V(0, 0, side * 2.6), spin);
    ring(1.95, 0.24, 0.16, M.steel(), V(0, 0, side * 0.72), disc, 0.02);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const mg = arc(1.82, 0.95, a + 0.05, a + TAU / 8 - 0.05, 0.18, (i + (side > 0 ? 0 : 1)) % 2 ? M.south() : M.north(), disc);
      mg.position.z = side * 0.55;
    }
  }
  const shaft = m.part('shaft', 'শ্যাফট', 'Shaft', 'দুই রোটর চাকতিকে যুক্ত করে।', V(), spin);
  cyl(0.24, 3.6, M.steel(), V(), shaft);
  const bm = m.part('bearingDE', 'বিয়ারিং', 'Bearing', 'শ্যাফটকে মাঝে ধরে রাখে।', V(0, 0, 4));
  bearing(0.24, 0.5, 0.26, bm, 1.2);
  base(m, 4.6, 2.4, -2.3);
  driver(m, 'AXIAL-FLUX INVERTER', -2.4);
  m.onUpdate((s) => {
    for (const c of coils) glow(c.material, cos(s.e - (c.k * TAU) / 3), PHASE[c.ph]);
    spin.rotation.z = s.e / 4;
    return ['R', 'Y', 'B'].map((k, i) => ({ label: k, color: PHASE[k], v: cos(s.e - (i * TAU) / 3) }));
  });
  return m;
}

/** Outer-rotor BLDC (drone / fan) and in-wheel hub motor. */
function outrunner(o) {
  const m = new Model();
  const fixed = m.part('statorCore', 'ভেতরের স্টেটর', 'Inner stator', 'মাঝখানে স্থির; দাঁতে কয়েল প্যাঁচানো।', V(0, 0, -3));
  const wind = m.part('winding', 'থ্রি-ফেজ কয়েল', 'Three-phase coils', 'ইলেকট্রনিক ড্রাইভার পালা করে U, V, W তে কারেন্ট দেয়।', V(0, 0, -1.6));
  ring(0.75, 0.28, 0.8, M.lam(), null, fixed, 0.02);
  const n = 12;
  const poles = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    box(0.65, 0.16, 0.8, M.lam(), polar(1.0, a), fixed).rotation.z = a;
    arc(1.42, 1.3, a - 0.2, a + 0.2, 0.8, M.lam(), fixed);
    const material = M.winding([PHASE.R, PHASE.Y, PHASE.B][i % 3]);
    toothCoil(a, 0.8, 1.27, 0.2, 0.84, material, wind, 5);
    poles.push({ material, k: i % 3 });
  }
  const spin = new THREE.Group();
  m.group.add(spin);
  const bell = m.part('rotorCore', 'বাইরের রোটর (বেল)', 'Outer rotor bell', 'বাইরের খোলটাই ঘোরে, তাই ব্যাস বড় আর টর্ক বেশি।', V(0, 0, 2.6), spin);
  ring(1.82, 1.66, 1.0, o.hub ? M.dark() : M.cover(), null, bell, 0.02);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    box(1.65, 0.18, 0.1, M.alu(), polar(0.9, a, 0.6), bell).rotation.z = a;
  }
  ring(0.42, 0.18, 0.2, M.alu(), V(0, 0, 0.6), bell);
  const mags = m.part('magnets', 'ভেতরের গায়ে চুম্বক', 'Magnets inside the bell', '১৪টি চুম্বক, পর্যায়ক্রমে N-S।', V(0, 0, 4.4), spin);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    arc(1.65, 1.49, a + 0.03, a + TAU / 14 - 0.03, 0.8, i % 2 ? M.south() : M.north(), mags);
  }
  if (o.hub) {
    const tyre = m.part('tyre', 'টায়ার ও রিম', 'Tyre and rim', 'চাকার ভেতরেই মোটর; চেইন, গিয়ার কিছু লাগে না।', V(0, 0, 6.2), spin);
    ring(2.0, 1.83, 0.8, M.alu(), null, tyre, 0.04);
    mesh(new THREE.TorusGeometry(2.36, 0.4, 24, 96), M.plastic('#17191c'), null, tyre);
  }
  const axle = m.part('shaft', o.hub ? 'স্থির অ্যাক্সেল' : 'শ্যাফট', o.hub ? 'Fixed axle' : 'Shaft', o.hub ? 'অ্যাক্সেল ঘোরে না, গাড়ির ফ্রেমে আটকানো।' : 'রোটর বেলের সাথে ঘোরে।', V(0, 0, -5), o.hub ? m.group : spin);
  cyl(0.18, 3.0, M.steel(), V(0, 0, -0.5), axle);
  base(m, 3, 2, o.hub ? -3 : -2.3);
  driver(m, 'BLDC ESC', o.hub ? -3.1 : -2.4);
  m.onUpdate((s) => {
    const i = [0, 1, 2].map((k) => {
      const c = cos(s.e - (k * TAU) / 3);
      return Math.abs(c) < 0.3 ? 0 : Math.sign(c);
    });
    for (const p of poles) glow(p.material, i[p.k], [PHASE.R, PHASE.Y, PHASE.B][p.k]);
    spin.rotation.z = s.e / 7;
    return i.map((v, k) => ({ label: 'UVW'[k], color: [PHASE.R, PHASE.Y, PHASE.B][k], v: v * 0.8 }));
  });
  return m;
}

/** Shaded-pole fan motor on an open C-shaped core. */
function shaded() {
  const m = new Model();
  const core = m.part('statorCore', 'দুই পোলের স্টেটর', 'Two-pole stator core', 'খুব সরল কোর; পোল মুখের এক কোনায় খাঁজ কাটা।', V(0, -2.4, 0));
  for (const x of [-1.85, 1.85]) box(0.4, 3.4, 1.0, M.lam(), V(x, 0, 0), core);
  box(4.1, 0.4, 1.0, M.lam(), V(0, -1.9, 0), core);
  box(4.1, 0.4, 1.0, M.lam(), V(0, 1.9, 0), core);
  for (const s of [-1, 1]) {
    arc(1.45, 1.02, (s > 0 ? 0 : PI) - 0.85, (s > 0 ? 0 : PI) + 0.85, 1.0, M.lam(), core);
    box(0.45, 1.1, 1.0, M.lam(), V(s * 1.6, 0, 0), core);
  }
  const wind = m.part('winding', 'মেইন কয়েল', 'Main coil', 'সিঙ্গেল ফেজ AC সরাসরি এই কয়েলে।', V(0, 3, 0));
  const material = M.winding('#e0762a');
  const c = toothCoil(0, -0.55, 0.55, 0.55, 1.12, material, wind, 8);
  c.rotation.z = PI / 2;
  c.position.y = -1.9;
  c.scale.set(1.6, 1.4, 1);
  const shade = m.part('shadeRing', 'শেডিং রিং', 'Shading rings', 'পোলের কোনা ঘিরে মোটা তামার রিং। এতে আবেশিত কারেন্ট ওই অংশের ফ্লাক্সকে দেরি করায়; ফলে ক্ষেত্র এক কোনা থেকে অন্য দিকে সরে যায়।', V(0, 0, 3));
  const rings = [];
  for (const a of [0.55, PI + 0.55]) {
    const mt = M.copper();
    const p = [];
    for (const [r, t, z] of [[1.0, -0.22, 0.56], [1.0, 0.27, 0.56], [1.0, 0.27, -0.56], [1.0, -0.22, -0.56], [1.5, -0.22, -0.56], [1.5, -0.22, 0.56]]) p.push(polar(r, a + t, z));
    tube(p, 0.07, mt, shade);
    rings.push(mt);
  }
  const spin = new THREE.Group();
  m.group.add(spin);
  const rotor = m.part('cage', 'ছোট কেজ রোটর', 'Small cage rotor', 'মাঝখানে ছোট স্কুইরেল কেজ রোটর।', V(0, 0, 4.6), spin);
  cyl(0.93, 1.0, M.rotorLam(), V(), rotor);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    cyl(0.06, 1.08, M.alu(), polar(0.86, a), rotor, 10);
  }
  for (const z of [-0.55, 0.55]) ring(0.93, 0.5, 0.1, M.alu(), V(0, 0, z), rotor);
  cyl(0.16, 3.4, M.steel(), V(0, 0, 0.4), rotor);
  const fan = m.part('fan', 'ফ্যানের পাখা', 'Fan blade', 'ছোট টেবিল ফ্যান, এক্সহস্ট, কুলারে এভাবেই ব্যবহার হয়।', V(0, 0, 7), spin);
  cyl(0.3, 0.3, M.plastic('#c2410c'), V(0, 0, 2.0), fan);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const blade = mesh(new THREE.CircleGeometry(0.62, 32), M.plastic('#ea580c'), V(0.9, 0, 0), g);
    blade.scale.y = 0.62;
    blade.rotation.x = 0.45;
    g.position.z = 2.0;
    g.rotation.z = (i / 4) * TAU;
    fan.add(g);
  }
  const marks = m.part('fieldMarks', 'ক্ষেত্রের সরে যাওয়া', 'Sweeping field', 'তীরটি শেড-ছাড়া অংশ থেকে শেডেড অংশের দিকে সরে।');
  marks.userData.liveOnly = true;
  const big = arrow(marks, '#111827', 0.25);
  base(m, 4.8, 2.2, -2.45);
  m.onUpdate((s) => {
    const main = cos(s.e);
    const lag = cos(s.e - 1.0);
    glow(material, main, PHASE.R);
    rings.forEach((r) => glow(r, lag, PHASE.AUX));
    const x = main * 0.9 + lag * 0.45 * cos(0.55);
    const y = lag * 0.45 * sin(0.55);
    const d = V(x, y, 0);
    big(d.clone().multiplyScalar(-0.6).setZ(0.75), d, d.length() * 1.2);
    spin.rotation.z = s.e * 0.7;
    return [{ label: 'মূল ফ্লাক্স', color: PHASE.R, v: main }, { label: 'শেডেড ফ্লাক্স', color: PHASE.AUX, v: lag * 0.7 }];
  });
  return m;
}

/** Voice-coil actuator and linear resonant actuator: a coil pushed along a magnet gap. */
function voicecoil(o) {
  const m = new Model();
  const pot = m.part('yoke', 'স্টিল পট', 'Steel pot yoke', 'চুম্বকের ফ্লাক্সকে সরু গোল ফাঁকে জড়ো করে।', V(0, 0, -2.6));
  ring(1.7, 1.35, 1.8, M.lam(), V(0, 0, -0.3), pot, 0.03);
  cyl(1.7, 0.3, M.lam(), V(0, 0, -1.35), pot);
  const mag = m.part('magnets', 'স্থায়ী চুম্বক ও কেন্দ্রীয় পোল', 'Magnet and centre pole', 'স্থির থাকে।', V(0, 0, -0.6));
  cyl(0.9, 0.7, M.north(), V(0, 0, -0.85), mag);
  cyl(0.9, 1.0, M.lam(), V(0, 0, 0), mag);
  const mover = new THREE.Group();
  m.group.add(mover);
  const coil = m.part('winding', o.lra ? 'কয়েল ও চলন্ত ভর' : 'ভয়েস কয়েল', o.lra ? 'Coil and moving mass' : 'Voice coil', 'ফাঁকের ভেতরে থাকা কয়েল। F = B·I·l, কারেন্টের দিকে বল উল্টায়।', V(0, 0, 2.4), mover);
  const material = M.winding('#e0762a');
  for (let i = 0; i < 14; i++) mesh(new THREE.TorusGeometry(1.13, 0.05, 10, 96), material, V(0, 0, -0.35 + i * 0.085), coil);
  ring(1.09, 1.05, 1.7, M.plastic('#8a5a2b'), V(0, 0, 0.45), coil);
  const top = m.part('diaphragm', o.lra ? 'ভর' : 'ডায়াফ্রাম / লোড', o.lra ? 'Mass' : 'Load plate', o.lra ? 'ভারী ভর স্প্রিংয়ের অনুনাদে কাঁপে; ফোনের টাচ ভাইব্রেশন।' : 'স্পিকারে কাগজের কোন, হার্ডডিস্কে হেড আর্ম এখানে থাকে।', V(0, 0, 4.2), mover);
  if (o.lra) cyl(1.2, 0.5, M.brass(), V(0, 0, 1.5), top);
  else {
    const cone = mesh(new THREE.CylinderGeometry(2.3, 1.07, 0.9, 64, 1, true), mat('#475569', { metal: 0.1, rough: 0.8, solid: false }), V(0, 0, 1.75), top);
    cone.rotation.x = PI / 2;
    mesh(new THREE.TorusGeometry(2.34, 0.11, 12, 96), M.plastic(), V(0, 0, 2.2), top);
    mesh(new THREE.SphereGeometry(1.0, 32, 16, 0, TAU, 0, 0.9), M.plastic('#334155'), V(0, 0, 0.65), top).rotation.x = PI / 2;
  }
  const spring = m.part('spring', 'সাসপেনশন স্প্রিং', 'Suspension spring', 'কয়েলকে মাঝখানে ফিরিয়ে আনে।', V(0, 3, 0));
  const wave = [];
  for (let k = 1; k <= 3; k++) wave.push(mesh(new THREE.TorusGeometry(1.18 + k * 0.14, 0.035, 8, 96), M.brass(), V(0, 0, 0.95), spring));
  const marks = m.part('fieldMarks', 'বলের দিক', 'Force direction', 'কয়েল যে দিকে ঠেলা খাচ্ছে।');
  marks.userData.liveOnly = true;
  const force = arrow(marks, '#111827', 0.3);
  base(m, 4, 3.6, -2.6, { r: 1.72, z: -0.45, len: 1.1 });
  m.onUpdate((s) => {
    const i = cos(s.e * (o.lra ? 3 : 2));
    glow(material, i, i >= 0 ? NORTH : SOUTH);
    mover.position.z = i * (o.lra ? 0.18 : 0.28);
    wave.forEach((w, k) => (w.position.z = 0.95 + i * 0.07 * (3 - k)));
    force(V(0, 2.2, 0.3), V(0, 0, Math.sign(i) || 1), Math.abs(i) * 1.4);
    return [{ label: 'কারেন্ট', color: PHASE.R, v: i }, { label: 'অবস্থান', color: PHASE.AUX, v: i * 0.6 }];
  });
  return m;
}

/** Piezo ultrasonic motor: a travelling wave on a stator ring drags the rotor the other way. */
function ultrasonic() {
  const m = new Model();
  const piezo = m.part('piezo', 'পিজো সিরামিক রিং', 'Piezoelectric ring', 'দুই দল পিজো খণ্ডে ৯০° ফেজ পার্থক্যের উচ্চ ফ্রিকোয়েন্সি (২০ kHz এর বেশি) ভোল্টেজ।', V(0, 0, -2.4));
  const segs = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const material = mat(i % 2 ? '#e4dcc6' : '#cbbf9f', { metal: 0.1, rough: 0.7 });
    const s = arc(1.7, 1.15, a + 0.015, a + TAU / 24 - 0.015, 0.16, material, piezo);
    s.position.z = -0.5;
    segs.push({ material, a, group: Math.floor(i / 3) % 2 });
  }
  const stator = m.part('statorCore', 'ইলাস্টিক স্টেটর রিং (দাঁতসহ)', 'Elastic stator ring', 'পিজোর কাঁপুনিতে এই ধাতব রিং বরাবর ঢেউ ঘোরে (এখানে বহুগুণ বড় করে দেখানো)।', V(0, 0, -0.8));
  const teeth = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const t = box(0.55, 0.11, 0.3, M.brass(), polar(1.42, a, -0.25), stator);
    t.rotation.z = a;
    teeth.push({ t, a });
  }
  const spin = new THREE.Group();
  m.group.add(spin);
  const rotor = m.part('rotorCore', 'রোটর (ঘর্ষণ চাকতি)', 'Rotor with friction lining', 'স্প্রিং চাপে ঢেউয়ের চূড়ায় বসে থাকে; চূড়ার বিন্দুগুলো রোটরকে ঢেউয়ের উল্টো দিকে টানে।', V(0, 0, 2.4), spin);
  ring(1.75, 1.1, 0.14, M.plastic('#374151'), V(0, 0, 0.08), rotor);
  ring(1.75, 0.24, 0.22, M.alu(), V(0, 0, 0.28), rotor, 0.02);
  for (let i = 0; i < 3; i++) cyl(0.12, 0.05, M.dark(), polar(1.2, (i / 3) * TAU, 0.41), rotor, 16);
  const shaft = m.part('shaft', 'শ্যাফট', 'Shaft', 'ক্যামেরা লেন্সে এটি ফোকাস রিং ঘোরায়।', V(0, 0, 4.4), spin);
  cyl(0.22, 2.6, M.steel(), V(0, 0, 0.6), shaft);
  base(m, 4, 2.4, -2.2);
  driver(m, '40 kHz DRIVER', -2.3);
  m.onUpdate((s) => {
    const w = s.e * 2;
    for (const k of teeth) k.t.position.z = -0.25 + 0.09 * cos(6 * k.a - w);
    for (const k of segs) glow(k.material, cos(w - (k.group * PI) / 2), k.group ? PHASE.B : PHASE.R);
    spin.rotation.z = -s.e * 0.12;
    return [{ label: 'ফেজ A', color: PHASE.R, v: cos(w) }, { label: 'ফেজ B', color: PHASE.B, v: sin(w) }];
  });
  return m;
}

/** Electrostatic motor: charged plates pull on a rotor, no magnetism at all. */
function electrostatic() {
  const m = new Model();
  const stator = m.part('statorCore', 'ইলেকট্রোড (স্টেটর)', 'Stator electrodes', 'গোল করে সাজানো ধাতব পাত; পালা করে উচ্চ ভোল্টেজ পায়।', V(0, 0, -2.6));
  const plates = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const material = mat('#cbd5e1', { metal: 0.9, rough: 0.3 });
    arc(1.85, 1.68, a - 0.2, a + 0.2, 1.6, material, stator);
    plates.push({ material, k: i % 3 });
  }
  const spin = new THREE.Group();
  m.group.add(spin);
  const rotor = m.part('rotorCore', 'রোটর পাত', 'Rotor vanes', 'বিপরীত চার্জের টানে পাতগুলো ঘোরে। চৌম্বক ক্ষেত্র লাগে না; বল খুব ছোট, তাই MEMS চিপে কাজে লাগে।', V(0, 0, 2.6), spin);
  cyl(0.55, 1.4, M.plastic('#334155'), V(), rotor);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    arc(1.55, 0.5, a - 0.3, a + 0.3, 1.5, M.alu(), rotor);
  }
  const shaft = m.part('shaft', 'শ্যাফট', 'Shaft', 'ঘূর্ণন বাইরে দেয়।', V(0, 0, 4.4), spin);
  cyl(0.18, 3.4, M.steel(), V(), shaft);
  base(m, 4, 2.6, -2.3);
  driver(m, 'HIGH VOLTAGE', -2.4);
  m.onUpdate((s) => {
    const k = ((Math.floor(s.e * 1.4) % 3) + 3) % 3;
    for (const p of plates) glow(p.material, p.k === k ? 1 : 0, '#a855f7');
    spin.rotation.z = (s.e * 1.4 * TAU) / 12;
    return [0, 1, 2].map((i) => ({ label: `V${i + 1}`, color: [PHASE.R, PHASE.Y, PHASE.B][i], v: i === k ? 0.8 : 0 }));
  });
  return m;
}

/** Homopolar (Faraday disc): DC through a disc in a one-way field. */
function homopolar() {
  const m = new Model();
  const mags = m.part('magnets', 'রিং চুম্বক', 'Ring magnet', 'পুরো চাকতির ওপর একই দিকের ক্ষেত্র।', V(0, 0, -2.6));
  ring(1.7, 0.5, 0.45, M.north(), V(0, 0, -0.55), mags, 0.02);
  ring(1.7, 0.5, 0.12, M.lam(), V(0, 0, -0.86), mags);
  const spin = new THREE.Group();
  m.group.add(spin);
  const disc = m.part('rotorCore', 'তামার চাকতি', 'Copper disc', 'কারেন্ট কেন্দ্র থেকে কিনারায় যায়; F = I × B বলে চাকতি একটানা ঘোরে। কমিউটেটর লাগে না।', V(0, 0, 1.4), spin);
  ring(1.6, 0.2, 0.1, M.copper(), V(), disc, 0.02);
  for (let i = 0; i < 6; i++) cyl(0.09, 0.02, M.dark(), polar(1.15, (i / 6) * TAU, 0.06), disc, 16);
  const shaft = m.part('shaft', 'পরিবাহী শ্যাফট', 'Conducting shaft', 'কারেন্টের একটি পথ।', V(0, 0, 3.6), spin);
  cyl(0.2, 3.0, M.steel(), V(0, 0, 0.3), shaft);
  const br = m.part('brushes', 'ব্রাশ', 'Brushes', 'একটি কিনারায়, একটি শ্যাফটে।', V(3, 0, 0));
  box(0.3, 0.2, 0.2, M.carbon(), V(1.72, 0, 0), br);
  box(0.2, 0.3, 0.2, M.carbon(), V(0, 0.34, 1.2), br);
  tube([V(1.86, 0, 0), V(2.4, -0.8, 0.2), V(2.0, -1.8, 0.6)], 0.05, M.cable(PHASE.R), br, false);
  tube([V(0, 0.48, 1.2), V(-0.9, 0.4, 1.4), V(-1.6, -1.8, 0.8)], 0.05, M.cable(PHASE.B), br, false);
  const marks = m.part('fieldMarks', 'B, I ও F', 'Field, current and force', 'নীল B, লাল I, কালো F।');
  marks.userData.liveOnly = true;
  const bs = Array.from({ length: 6 }, () => arrow(marks, SOUTH, 0.14));
  const cur = arrow(marks, NORTH, 0.2);
  const force = arrow(marks, '#111827', 0.2);
  base(m, 4.2, 2.4, -2.1);
  m.onUpdate((s) => {
    bs.forEach((f, i) => f(polar(1.0, (i / 6) * TAU + 0.5, -0.3), V(0, 0, 1), 0.7));
    cur(V(0.25, 0, 0.2), V(1, 0, 0), 1.3);
    force(V(1.0, 0, 0.25), V(0, -1, 0), 1.0);
    spin.rotation.z = -s.e * 0.9;
    return [{ label: 'DC কারেন্ট', color: PHASE.R, v: 0.7 }];
  });
  return m;
}

/** Eccentric rotating mass vibration motor. */
function vibration() {
  const m = new Model();
  const can = m.part('yoke', 'ছোট DC মোটরের ক্যান', 'Small DC motor can', 'ভেতরে ক্ষুদ্র ব্রাশড DC মোটর।', V(0, 0, -3));
  ring(0.95, 0.82, 2.0, M.alu(), V(0, 0, -0.7), can, 0.03);
  cyl(0.95, 0.1, M.alu(), V(0, 0, -1.72), can);
  const mags = m.part('magnets', 'চুম্বক', 'Magnets', 'ফিল্ড।', V(0, 2.6, 0));
  for (const c of [PI / 2, -PI / 2]) {
    const a = arc(0.8, 0.62, c - 1, c + 1, 1.4, c > 0 ? M.north() : M.south(), mags);
    a.position.z = -0.7;
  }
  const spin = new THREE.Group();
  m.group.add(spin);
  const rot = m.part('rotorWinding', 'আর্মেচার', 'Armature', 'তিন কয়েলের ছোট রোটর।', V(0, -2.6, 0), spin);
  const coil = M.copper();
  for (let i = 0; i < 3; i++) toothCoil((i / 3) * TAU, 0.2, 0.55, 0.28, 1.1, coil, rot, 4).position.z = -0.7;
  const shaft = m.part('shaft', 'শ্যাফট', 'Shaft', 'বাইরের ওজন ঘোরায়।', V(), spin);
  cyl(0.09, 3.0, M.steel(), V(0, 0, 0.3), shaft);
  const mass = m.part('mass', 'অসম ওজন (এক্সেন্ট্রিক)', 'Eccentric mass', 'ভার এক পাশে, তাই ঘুরলে কেন্দ্রাতিগ বল চারদিকে ঝাঁকুনি দেয়।', V(0, 0, 3), spin);
  const half = arc(1.0, 0.09, -PI / 2, PI / 2, 0.65, M.brass(), mass, 0.03);
  half.position.z = 1.45;
  base(m, 2.6, 2.6, -1.8, { r: 0.97, z: -0.7, len: 1.3 });
  m.onUpdate((s) => {
    const a = s.e * 3;
    spin.rotation.z = a;
    spin.position.set(cos(a) * 0.035, sin(a) * 0.035, 0);
    glow(coil, 0.3);
    return [{ label: 'ঝাঁকুনি X', color: PHASE.R, v: cos(a) * 0.8 }, { label: 'ঝাঁকুনি Y', color: PHASE.B, v: sin(a) * 0.8 }];
  });
  return m;
}

// What the quarter cut removes; the rest stays whole.
const CUT = { voicecoil: ['yoke', 'magnets', 'diaphragm'], axial: ['rotorFront', 'statorCore'], vibration: ['yoke', 'magnets'], ultrasonic: ['rotorCore'], outrunner: ['rotorCore', 'tyre'] };
const BUILDERS = { linear, axial, outrunner, shaded, voicecoil, ultrasonic, electrostatic, homopolar, vibration };
export function special(o) {
  const m = BUILDERS[o.shape](o);
  const open = CUT[o.shape] || [];
  m.parts.forEach((p) => {
    p.userData.explode.multiplyScalar(0.8);
    p.traverse((x) => {
      if (!x.material?.userData.face) return;
      x.material.userData.cut = open.includes(p.name);
      if (open.includes(p.name) && p.name !== 'magnets') x.material.userData.face.set(look.section);
    });
  });
  return m;
}
