// Motor bodies. Five real housing styles, so each motor looks like what you meet in a workshop:
// finned casting, rolled-steel barrel, square servo/stepper frame, open drum, small can.
import * as THREE from 'three';
import { M, V, TAU, look, mat, mesh, box, cyl, polar, textPlate, tube, lathe, plate, rrect, plateShape } from '../kit.js';
import { YOKE, BORE } from './stators.js';

const T = {
  frame: ['ফ্রেম (বডি)', 'Frame', 'স্টেটর কোর এর ভেতরে চেপে বসানো থাকে; পুরো মোটরকে ধরে রাখে আর তাপ বাইরে ছাড়ে।'],
  shieldDE: ['সামনের এন্ড শিল্ড', 'Drive-end shield', 'ফ্রেমের মুখ বন্ধ করে আর সামনের বিয়ারিংকে ঠিক মাঝখানে বসিয়ে রাখে।'],
  shieldNDE: ['পেছনের এন্ড শিল্ড', 'Non-drive-end shield', 'পেছনের বিয়ারিং ধরে রাখে। এর পেছনেই ফ্যান বা স্লিপ রিং থাকে।'],
};
const part = (m, id) => m.part(id, ...T[id]);

function hexBolt(parent, pos, r = 0.1, axis = 'z', material = M.zinc(true)) {
  const g = new THREE.Group();
  g.position.copy(pos);
  if (axis === 'y') g.rotation.x = -Math.PI / 2;
  const h = r * 0.7;
  cyl(r * 1.5, 0.022, material, V(0, 0, 0.011), g, 28);
  mesh(new THREE.CylinderGeometry(r, r, h, 6).rotateX(Math.PI / 2), material, V(0, 0, 0.022 + h / 2), g);
  cyl(r * 0.8, 0.012, material, V(0, 0, 0.026 + h), g, 24);
  parent.add(g);
}

/** Floor height: shaft centre sits just over one body radius up, as in the IEC frame sizes. */
export const FLOOR = -2.26;

/** Low cast feet running along the frame. */
function feet(m, z = 1.12, len = 2.9) {
  const g = m.part('feet', 'পা (ফুট মাউন্ট)', 'Mounting feet', 'বেস প্লেটে বোল্ট দিয়ে মোটর আটকানোর জায়গা।');
  const mt = M.frame();
  for (const s of [1, -1]) {
    const pts = [[1.72, -0.95], [1.8, -1.35], [1.86, -1.9], [2.0, -2.0], [2.42, -2.02], [2.42, FLOOR], [1.05, FLOOR], [1.05, -1.66]];
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0] * s, pts[0][1]);
    pts.slice(1).forEach(([x, y]) => shape.lineTo(x * s, y));
    shape.closePath();
    plate(shape, len, mt, null, g, 0.035);
    for (const e of [1, -1]) hexBolt(g, V(2.17 * s, -2.01, e * z), 0.095, 'y', M.zinc());
  }
}

/** One lathe-turned end shield: hub for the bearing, dished web, spigot rim. */
function castShield(m, id, z, dir, { R = 2.02, ribs = 8, screws = 4 } = {}) {
  const g = part(m, id);
  const mt = M.cover();
  const p = [[0.54, -0.14], [0.54, 0.32], [0.8, 0.32], [0.92, 0.13], [R - 0.46, 0.1], [R - 0.1, 0.02], [R, -0.08], [R, -0.2], [R - 0.3, -0.2], [R - 0.42, -0.05], [0.92, -0.02], [0.8, -0.14]];
  lathe(p.map(([r, h]) => [r, z + dir * h]), mt, g, 0.06);
  for (let i = 0; i < ribs; i++) {
    const a = ((i + 0.5) / ribs) * TAU;
    // Tapered rib: tall at the hub, gone at the rim.
    const s = new THREE.Shape([new THREE.Vector2(0.74, 0.02), new THREE.Vector2(0.8, 0.24), new THREE.Vector2(R - 0.2, 0.075), new THREE.Vector2(R - 0.2, 0.0)]);
    const rib = plate(s, 0.085, mt, null, null, 0.02);
    rib.geometry.rotateX(Math.PI / 2 * dir);
    rib.position.z = z;
    rib.rotation.z = a;
    g.add(rib);
  }
  for (let i = 0; i < screws; i++) {
    const a = Math.PI / 4 + (i / screws) * TAU;
    const lug = box(0.42, 0.36, 0.3, mt, polar(R + 0.02, a, z - dir * 0.05), g);
    lug.rotation.z = a;
    const b = new THREE.Group();
    b.position.copy(polar(R + 0.08, a, z + dir * 0.1));
    if (dir < 0) b.rotation.y = Math.PI;
    hexBolt(b, V(), 0.09);
    g.add(b);
  }
  return g;
}

function seal(m, z, cap = M.cover()) {
  const g = m.part('seal', 'বিয়ারিং কভার ও সিল', 'Bearing cap and seal', 'ধুলা-পানি আটকায়, গ্রিজ ভেতরে রাখে।');
  // A cap over the bearing seat, and the black rubber lip that rides on the shaft.
  lathe([[0.4, z - 0.035], [0.4, z + 0.05], [0.6, z + 0.05], [0.68, z], [0.68, z - 0.035]], cap, g, 0.02, 72);
  lathe([[0.242, z - 0.03], [0.242, z + 0.07], [0.33, z + 0.075], [0.41, z + 0.055], [0.41, z - 0.03]], M.plastic(), g, 0.02, 64);
}

function nameplate(m, lines, r, a = Math.PI + 0.27, drop = 0) {
  const np = m.part('nameplate', 'নেমপ্লেট', 'Nameplate', 'ভোল্টেজ, কারেন্ট, kW, rpm, ফ্রিকোয়েন্সি, কানেকশন ও ইনসুলেশন ক্লাস লেখা থাকে। মোটর লাগানোর আগে এটাই পড়তে হয়।');
  const g = new THREE.Group();
  g.rotation.z = a;
  g.position.y = -drop;
  np.add(g);
  // On a finned body the plate sits on a pad cast between the fins.
  if (drop) box(0.5, 0.9, 1.5, M.frame(false), V(r - 0.29, 0, 0), g);
  box(0.05, 0.82, 1.4, M.zinc(), V(r - 0.026, 0, 0), g);
  const label = textPlate(lines, 1.34, 0.76, '#e4e7e9', '#1b232d');
  label.geometry.rotateZ(Math.PI);
  label.geometry.rotateY(Math.PI / 2);
  label.position.x = r + 0.004;
  g.add(label);
  for (const y of [-0.37, 0.37]) for (const z of [-0.66, 0.66]) mesh(new THREE.SphereGeometry(0.02, 12, 8), M.zinc(), V(r, y, z), g);
}

function terminalBox(m) {
  const y0 = YOKE + 0.18;
  const up = (shape, h, y, material, parent, bevel) => {
    const p = plate(shape, h, material, V(0, y + h / 2, 0.02), parent, bevel);
    p.rotation.x = -Math.PI / 2;
    return p;
  };
  const tb = m.part('terminalBox', 'টার্মিনাল বক্স', 'Terminal box', 'সাপ্লাই কেবল আর ওয়াইন্ডিংয়ের প্রান্তের সংযোগস্থল।');
  const mt = M.frame(false);
  up(rrect(1.3, 1.3, 0.14), 0.1, y0, mt, tb);
  const wall = rrect(1.44, 1.44, 0.2);
  wall.holes.push(rrect(1.24, 1.24, 0.12, THREE.Path));
  up(wall, 0.42, y0 + 0.06, mt, tb, 0.02);
  const gland = new THREE.Group();
  gland.position.set(0.72, y0 + 0.27, 0.02);
  gland.rotation.y = Math.PI / 2;
  tb.add(gland);
  const black = M.plastic();
  mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 6).rotateX(Math.PI / 2), black, V(0, 0, 0.06), gland);
  lathe([[0.1, 0.1], [0.19, 0.1], [0.19, 0.26], [0.13, 0.36], [0.1, 0.36]], black, gland, 0.03, 40);
  tube([V(0.95, y0 + 0.27, 0.02), V(1.7, y0 + 0.24, 0), V(2.65, y0 - 0.5, -0.1), V(2.95, -1.2, -0.3), V(3.2, FLOOR + 0.25, -0.6), V(4.4, FLOOR + 0.1, -1.0)], 0.095, black, tb, false, 80, 14, 0.5).name = 'cable';

  const block = m.part('terminals', 'টার্মিনাল ব্লক (U V W)', 'Terminal block',
    'ছয়টি প্রান্ত: U1 V1 W1 আর W2 U2 V2। পিতলের লিংক দিয়ে স্টার বা ডেল্টা করা হয়।');
  box(1.0, 0.12, 0.76, M.bakelite(), V(0, y0 + 0.15, 0.02), block);
  for (const x of [-0.16, 0.16]) box(0.035, 0.1, 0.76, M.bakelite(), V(x, y0 + 0.24, 0.02), block);
  const wires = ['#b3261e', '#d9a514', '#1f6b3a'];
  for (let i = 0; i < 6; i++) {
    const x = ((i % 3) - 1) * 0.32;
    const z = i < 3 ? 0.22 : -0.18;
    tube([V(x, y0 + 0.26, z), V(x + 0.05, y0 + 0.24, z * 1.9), V(x * 1.3, y0 + 0.14, z * 2.5), V(x * 0.6, y0 + 0.06, z * 2.2)], 0.026, M.cable(wires[i % 3]), block, false, 30, 8, 0.5);
  }
  ['U1', 'V1', 'W1', 'W2', 'U2', 'V2'].forEach((name, i) => {
    const x = ((i % 3) - 1) * 0.32;
    const z = i < 3 ? 0.22 : -0.18;
    const stud = new THREE.Group();
    stud.position.set(x, y0 + 0.2, z);
    stud.rotation.x = -Math.PI / 2;
    block.add(stud);
    cyl(0.035, 0.2, M.brass(), V(0, 0, 0.1), stud, 16);
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 6).rotateX(Math.PI / 2), M.brass(), V(0, 0, 0.09), stud);
    const label = textPlate([name], 0.18, 0.1, '#4a2c1c', '#f0e6d0');
    label.rotation.x = -Math.PI / 2;
    label.position.set(x, y0 + 0.216, z + (i < 3 ? 0.12 : -0.13));
    block.add(label);
  });
  // Delta links: each U1-W2, V1-U2, W1-V2 pair is bridged.
  for (const x of [-0.32, 0, 0.32]) box(0.11, 0.025, 0.52, M.brass(), V(x, y0 + 0.335, 0.02), block);

  const lid = m.part('lid', 'টার্মিনাল বক্সের ঢাকনা', 'Terminal box lid', 'গ্যাসকেটসহ ঢাকনা, ভেতরে পানি-ধুলা ঢুকতে দেয় না।');
  up(rrect(1.42, 1.42, 0.2), 0.03, y0 + 0.48, M.plastic(), lid, 0.005);
  up(rrect(1.52, 1.52, 0.22), 0.1, y0 + 0.51, M.cover(false), lid, 0.04);
  for (const x of [-0.6, 0.6]) for (const z of [-0.58, 0.62]) hexBolt(lid, V(x, y0 + 0.61, z), 0.05, 'y', M.zinc());
}

function finned(m, { spin, lines, box: withBox = true, fan = true }) {
  const g = part(m, 'frame');
  const base = YOKE + 0.14;
  // Body and fins are one profile, like a real casting; fins run level, the top is left bare for the box.
  const outline = [];
  const at = (y) => Math.sqrt(Math.max(0, base * base - y * y));
  const side = [];
  const levels = 13;
  for (let i = 0; i < levels; i++) {
    const y = -0.98 + i * 0.212;
    // Tips follow a squared-off envelope, so the motor looks boxy from the front.
    const tip = Math.min(2.36, at(y) + 0.62);
    side.push([at(y - 0.05), y - 0.05], [tip - 0.03, y - 0.026], [tip, y - 0.012], [tip, y + 0.012], [tip - 0.03, y + 0.026], [at(y + 0.05), y + 0.05]);
  }
  const arcTo = (from, to) => {
    for (let k = 1; k < 14; k++) outline.push([base * Math.cos(from + ((to - from) * k) / 14), base * Math.sin(from + ((to - from) * k) / 14)]);
  };
  const [y0, y1] = [side[0][1], side[side.length - 1][1]];
  outline.push(...side);
  arcTo(Math.asin(y1 / base), Math.PI - Math.asin(y1 / base));
  outline.push(...side.slice().reverse().map(([x, y]) => [-x, y]));
  arcTo(Math.PI - Math.asin(y0 / base), TAU + Math.asin(y0 / base));
  plate(plateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), YOKE + 0.005), 3.14, M.frame(), null, g, 0.02);
  if (withBox) plate(rrect(1.5, 1.5, 0.2), 0.16, M.frame(false), V(0, YOKE + 0.13, 0.02), g, 0.02).rotation.x = Math.PI / 2;
  feet(m);
  castShield(m, 'shieldDE', 1.7, 1);
  castShield(m, 'shieldNDE', -1.7, -1);
  seal(m, 2.06);

  const eye = m.part('eyebolt', 'লিফটিং আই বোল্ট', 'Lifting eye bolt', 'ভারী মোটর ক্রেনে তোলার জন্য।');
  const zinc = M.zinc();
  lathe([[0.001, 0], [0.2, 0], [0.2, 0.05], [0.1, 0.12], [0.001, 0.12]].map(([r, h]) => [r, h]), zinc, eye, 0.02, 40).rotation.x = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.17, 0.055, 16, 48), zinc, V(0, 0.27, 0), eye);
  eye.children.forEach((c) => c.position.add(V(0, base, 1.16)));

  if (fan) {
    const f = m.part('fan', 'কুলিং ফ্যান', 'Cooling fan', 'শ্যাফটের পেছনে লাগানো; মোটরের সাথে ঘুরে ফিনের ওপর দিয়ে বাতাস ঠেলে দেয়।', V(), spin);
    const pp = M.plastic('#2a2e33');
    lathe([[0.24, -2.45], [0.42, -2.45], [0.46, -2.14], [1.5, -2.06], [1.5, -2.02], [0.24, -2.02]], pp, f, 0.02);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Shape([new THREE.Vector2(0.4, -2.05), new THREE.Vector2(0.44, -2.4), new THREE.Vector2(1.5, -2.5), new THREE.Vector2(1.62, -2.05)]);
      const blade = plate(s, 0.05, pp, null, f, 0.012);
      blade.geometry.rotateX(Math.PI / 2);
      blade.rotation.z = (i / 9) * TAU;
    }
    const c = m.part('fanCover', 'ফ্যান কভার', 'Fan cover', 'ঘুরন্ত ফ্যান থেকে হাত বাঁচায় আর বাতাসকে ফিনের দিকে ঘুরিয়ে দেয়।');
    const mt = M.sheet();
    lathe([[2.42, -1.5], [2.42, -2.5], [2.14, -2.84], [1.72, -2.88], [1.72, -2.83], [2.11, -2.79], [2.37, -2.47], [2.37, -1.5]], mt, c, 0.05);
    for (let r = 0.36; r < 1.75; r += 0.17) mesh(new THREE.TorusGeometry(r, 0.024, 10, 96), mt, V(0, 0, -2.855), c);
    lathe([[0.001, -2.87], [0.3, -2.87], [0.3, -2.84], [0.001, -2.84]], mt, c, 0.01, 48);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      box(1.5, 0.05, 0.03, mt, polar(1.0, a, -2.835), c).rotation.z = a;
    }
  }
  if (withBox) terminalBox(m);
  nameplate(m, lines, 2.42, Math.PI, 0.5);
}

/** Pressed-steel fractional-horsepower motor: smooth shell, domed ends with louvres. */
function barrel(m, { lines }) {
  const g = part(m, 'frame');
  lathe([[1.86, -1.56], [1.98, -1.56], [1.98, -1.2], [2.01, -1.16], [1.98, -1.12], [1.98, 1.12], [2.01, 1.16], [1.98, 1.2], [1.98, 1.56], [1.86, 1.56]], M.sheet(), g, 0.03);
  for (const [id, d] of [['shieldDE', 1], ['shieldNDE', -1]]) {
    const s = part(m, id);
    const z = 1.6 * d;
    const p = [[0.54, 0], [0.54, 0.4], [0.76, 0.4], [0.86, 0.3], [1.5, 0.22], [1.86, 0.08], [2.02, -0.06], [2.02, -0.16], [1.8, -0.16], [1.74, -0.02], [1.42, 0.13], [0.86, 0.2], [0.76, 0]];
    lathe(p.map(([r, h]) => [r, z + d * h]), M.alu(true), s, 0.06);
    const slot = mat('#15181c', { metal: 0, rough: 0.9, cut: true });
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * TAU;
      const v = box(0.46, 0.13, 0.05, slot, polar(1.2, a, z + d * 0.262), s);
      v.rotation.set(0, d * 0.125, a, 'ZYX');
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * TAU;
      const b = new THREE.Group();
      b.position.copy(polar(1.78, a, z + d * 0.1));
      if (d < 0) b.rotation.y = Math.PI;
      hexBolt(b, V(), 0.07);
      s.add(b);
    }
  }
  feet(m, 1.0, 2.5);
  seal(m, 2.03, M.alu(true));
  nameplate(m, lines, 2.05);
}

/** Aluminium extrusion with a shallow recess and two cooling grooves on every face. */
function grooved() {
  const one = [[1.98, -1.42], [1.98, -1.2], [1.9, -1.16], [1.9, -0.55], [1.8, -0.52], [1.8, -0.42], [1.9, -0.39], [1.9, 0.39], [1.8, 0.42], [1.8, 0.52], [1.9, 0.55], [1.9, 1.16], [1.98, 1.2], [1.98, 1.42]];
  const pts = [];
  for (let q = 0; q < 4; q++) {
    const [c, s] = [Math.cos((q * Math.PI) / 2), Math.sin((q * Math.PI) / 2)];
    const turn = ([x, y]) => new THREE.Vector2(x * c - y * s, x * s + y * c);
    pts.push(...one.map(turn));
    for (let k = 1; k < 8; k++) {
      const a = (k / 8) * (Math.PI / 2);
      pts.push(turn([1.42 + 0.56 * Math.cos(a), 1.42 + 0.56 * Math.sin(a)]));
    }
  }
  return new THREE.Shape(pts);
}

/** Square flange frame of servos and steppers. */
function square(m, { lines, laminated = false, servo = false }) {
  const g = part(m, 'frame');
  const body = laminated ? rrect(3.96, 3.96, 0.55) : grooved();
  body.holes.push(new THREE.Path().absarc(0, 0, YOKE + 0.005, 0, TAU, true));
  const black = mat('#26292c', { metal: 0.3, rough: 0.5, cut: true, section: '#a9a79f' });
  if (laminated) {
    for (let i = 0; i < 22; i++) plate(body, 0.095, black, V(0, 0, -1.1 + i * 0.105), g, 0.006);
  } else plate(body, 3.1, M.frame(), null, g, 0.05);
  const L = laminated ? 1.17 : 1.55;
  for (const [id, d] of [['shieldDE', 1], ['shieldNDE', -1]]) {
    const s = part(m, id);
    const cap = rrect(4, 4, 0.55);
    const inner = laminated ? 1.62 : 0.54;
    cap.holes.push(new THREE.Path().absarc(0, 0, inner, 0, TAU, true));
    const mt = laminated ? M.alu(true) : M.sheet();
    const end = 2.0;
    plate(cap, end - L - (laminated ? 0.2 : 0), mt, V(0, 0, (d * (end + L - (laminated ? 0.2 : 0))) / 2), s, 0.05);
    if (laminated) lathe([[0.54, 1.56], [0.54, 2.0], [2.2 - 0.55, 2.0], [1.66, 1.56]].map(([r, z]) => [r, d * z]), mt, s, 0.04);
    if (d > 0) lathe([[0.54, 1.96], [0.54, 2.1], [1.1, 2.1], [1.1, 1.96]], M.alu(true), s, 0.03);
    for (const x of [-1.62, 1.62]) for (const y of [-1.62, 1.62]) {
      const b = new THREE.Group();
      b.position.set(x, y, d * (laminated ? 1.8 : 2.0));
      if (d < 0) b.rotation.y = Math.PI;
      cyl(0.15, 0.1, M.zinc(true), V(0, 0, 0.05), b, 32);
      mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 6).rotateX(Math.PI / 2), mat('#1d2024', { metal: 0, rough: 0.8, cut: true }), V(0, 0, 0.105), b);
      s.add(b);
    }
  }
  seal(m, 2.14, M.alu(true));
  if (servo) {
    const e = m.part('encoderCover', 'এনকোডার কভার', 'Encoder cover', 'এনকোডারকে ধুলা ও তেল থেকে বাঁচায়।');
    const c = rrect(2.9, 2.9, 0.45);
    c.holes.push(rrect(2.7, 2.7, 0.38, THREE.Path));
    plate(c, 0.95, M.plastic(), V(0, 0, -2.5), e, 0.02);
    const lid = plate(rrect(2.9, 2.9, 0.45), 0.08, mat('#1d2024', { metal: 0, rough: 0.55, cut: true, section: '#5b636c' }), V(0, 0, -3.0), e, 0.03);
    lid.castShadow = true;
    e.traverse((o) => o.material && (o.material.userData.cut = true));
    const con = m.part('connectors', 'পাওয়ার ও সিগন্যাল কানেক্টর', 'Power and signal connectors', 'একটিতে তিন ফেজ পাওয়ার, অন্যটিতে এনকোডারের সিগন্যাল।');
    for (const [z, r] of [[-0.9, 0.36], [0.1, 0.28]]) {
      const t = new THREE.Group();
      t.position.set(0.7, 1.97, z);
      t.rotation.x = -Math.PI / 2;
      con.add(t);
      lathe([[r - 0.07, 0], [r + 0.06, 0], [r + 0.06, 0.14], [r, 0.2], [r, 0.62], [r - 0.07, 0.62]], M.zinc(), t, 0.02, 48);
      cyl(r - 0.08, 0.4, M.plastic(), V(0, 0, 0.2), t);
    }
  }
  const np = m.part('nameplate', 'নেমপ্লেট', 'Nameplate', 'মোটরের রেটিং: ভোল্টেজ, কারেন্ট, টর্ক, গতি।');
  if (!laminated) {
    const t = textPlate(lines, 1.3, 0.62, '#e4e7e9', '#1b232d');
    t.rotation.y = -Math.PI / 2;
    t.position.set(-1.985, -0.86, 0);
    np.add(t);
  } else {
    const t = textPlate(lines, 1.3, 0.62, '#e4e7e9', '#1b232d');
    t.rotation.y = -Math.PI / 2;
    t.position.set(-2.0, -0.8, 0);
    np.add(t);
  }
}

/** Open drum of DC and slip-ring machines: heavy yoke, spider end brackets you can see through. */
function drum(m, { lines, end = 1.7 }) {
  const g = part(m, 'frame');
  const L = end - 0.1;
  lathe([[YOKE + 0.005, -L], [2.08, -L], [2.08, L], [YOKE + 0.005, L]], M.frame(), g, 0.05);
  for (const [id, d] of [['shieldDE', 1], ['shieldNDE', -1]]) {
    const s = part(m, id);
    const mt = M.cover();
    lathe([[0.54, -0.14], [0.54, 0.32], [0.82, 0.32], [0.9, 0.2], [0.9, -0.14]].map(([r, h]) => [r, d * (end + h)]), mt, s, 0.05);
    lathe([[1.72, -0.12], [1.72, 0.1], [2.0, 0.1], [2.1, 0.02], [2.1, -0.12]].map(([r, h]) => [r, d * (end + h)]), mt, s, 0.04);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + Math.PI / 2;
      box(1.0, 0.34, 0.17, mt, polar(1.31, a, d * (end + 0.02)), s).rotation.z = a;
      const b = new THREE.Group();
      b.position.copy(polar(1.88, a, d * (end + 0.1)));
      if (d < 0) b.rotation.y = Math.PI;
      hexBolt(b, V(), 0.09);
      s.add(b);
    }
  }
  feet(m);
  seal(m, end + 0.36);
  nameplate(m, lines, 2.14);
}

/** Small plated can: two drawn cups closing on the magnet yoke. */
function can(m, { end = 2.0, r = BORE + 0.55, inner = 1.05 }) {
  for (const [id, d] of [['shieldDE', 1], ['shieldNDE', -1]]) {
    const s = part(m, id);
    const w = r - 0.1;
    const p = [[0.54, end - 0.12], [0.54, end + 0.3], [0.74, end + 0.3], [0.78, end + 0.12], [r - 0.2, end + 0.1], [r, end - 0.1], [r, inner], [w, inner], [w, end - 0.14], [w - 0.1, end - 0.02], [0.8, end - 0.02], [0.72, end - 0.12]];
    lathe(p.map(([a, z]) => [a, d * z]), M.zinc(true), s, 0.06);
    s.traverse((o) => o.material?.userData.face?.set(look.section));
  }
  seal(m, end + 0.34, M.zinc(true));
}

const STYLES = { finned, barrel, square, drum, can };
export function enclose(m, style, options) {
  STYLES[style](m, options);
}
