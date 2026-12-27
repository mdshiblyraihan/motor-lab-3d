// Rotors. Each returns the spinning group; materials that light up are returned too.
import * as THREE from 'three';
import { M, V, TAU, PHASE, NORTH, SOUTH, mat, markMaterial, markDisc, setMark, SECT, mesh, box, cyl, ring, arc, polar, plateShape, toothed, laminations, sliceFace, slotCoil, toothCoil, tube, bearing, glow, lathe, rrect, plate } from '../kit.js';
import { BORE, LEN } from './stators.js';

export const SHAFT = 0.24;
const RR = BORE - 0.05;
// Rotor currents: towards you, away from you.
export const OUT = '#ff9d0a';
export const IN = '#7a4dff';

/** Shaft, key and two ball bearings. Everything that turns goes inside `spin`. */
export function shaftAssembly(m, { zFront = 3.15, zRear = -2.7, bearingZ = 1.72, bearings = true } = {}) {
  const spin = new THREE.Group();
  m.group.add(spin);
  const shaft = m.part('shaft', 'শ্যাফট ও কী', 'Shaft and key',
    'রোটরের ঘূর্ণন বাইরে লোডে পৌঁছে দেয়। সামনের খাঁজে বসানো কী পুলি বা কাপলিং কে পিছলাতে দেয় না।', V(0, 0, 0), spin);
  // Solid of revolution: a shoulder at the bearings and a chamfered nose.
  lathe([[0.001, zRear], [SHAFT, zRear], [SHAFT, zFront - 0.06], [SHAFT - 0.06, zFront], [0.001, zFront]], M.shaft(), shaft, 0.012, 64);
  const key = plate(rrect(0.11, 0.62, 0.05), 0.12, mat('#8b9197', { metal: 1, rough: 0.35, noClip: true }), V(0, SHAFT + 0.005, zFront - 0.48), shaft, 0.01);
  key.rotation.x = Math.PI / 2;
  if (bearings) {
    for (const [id, bn, z, e] of [['bearingDE', 'সামনের বিয়ারিং (DE)', bearingZ, 3.3], ['bearingNDE', 'পেছনের বিয়ারিং (NDE)', -bearingZ, -3.3]]) {
      const b = m.part(id, bn, id === 'bearingDE' ? 'Drive-end bearing' : 'Non-drive-end bearing',
        'বল বিয়ারিং রোটরকে ঠিক মাঝখানে ধরে রাখে, যাতে সরু এয়ার গ্যাপ সব দিকে সমান থাকে আর ঘর্ষণ কম হয়।', V(0, 0, e), spin);
      const br = bearing(SHAFT, 0.52, 0.28, b, z);
      m.onUpdate((s) => {
        br.userData.spin.rotation.z = -s.rotor * 0.6;
      });
    }
  }
  return spin;
}

/** Squirrel cage: skewed bars shorted by end rings. */
export function cageRotor(m, spin, { bars = 28, double = false, skew = 0.22, explode = V(0, 0, 0) }) {
  const core = m.part('rotorCore', 'রোটর কোর', 'Rotor core',
    'পাতলা স্টিল পাতের স্তূপ, শ্যাফটে শক্ত করে বসানো। এর গায়ের স্লটে রোটর বার থাকে।', explode, spin);
  const inner = RR - (double ? 0.52 : 0.3);
  const rows = double ? [[RR - 0.09, 0.05, M.brass], [RR - 0.36, 0.08, M.copper]] : [[RR - 0.125, 0.08, M.alu]];
  // Closed slots: the surface is ground smooth and hides the bars.
  const plateOutline = plateShape(RR, SHAFT + 0.005);
  for (const [r, thick] of rows) {
    for (let i = 0; i < bars; i++) {
      const c = polar(r, (i / bars) * TAU);
      const h = new THREE.Path();
      h.absarc(c.x, c.y, thick + 0.004, 0, TAU, true);
      plateOutline.holes.push(h);
    }
  }
  laminations(plateOutline, LEN, M.rotorLam(), core, skew);

  const cage = m.part('cage', 'স্কুইরেল কেজ (বার ও এন্ড রিং)', 'Squirrel cage: bars and end rings',
    'অ্যালুমিনিয়াম বা তামার বার, দুই মাথায় রিং দিয়ে শর্ট করা। বাইরে থেকে কোনো তার নেই; ঘূর্ণায়মান ক্ষেত্র থেকেই বারে কারেন্ট আবেশিত হয়। বার সামান্য বাঁকা (skew) রাখা হয় যাতে শব্দ ও cogging কমে।',
    explode.clone().add(V(0, 2.9, 0)), spin);
  const list = [];
  for (const [r, thick, material] of rows) {
    for (let i = 0; i < bars; i++) {
      const a = (i / bars) * TAU;
      const path = (rr, len) => Array.from({ length: 9 }, (_, k) => polar(rr, a + skew * (k / 8 - 0.5), (k / 8 - 0.5) * len));
      const mt = material();
      tube(path(r, LEN + 0.16), thick, mt, cage, false, 24);
      list.push({ a, material: mt });
    }
  }
  // Die-cast end rings with their stirring blades and balancing pins.
  const castAlu = mat('#c9ccce', { metal: 0.75, rough: 0.5, cast: true, section: '#e6e9eb' });
  for (const d of [-1, 1]) {
    const z = d * (LEN / 2 + 0.1);
    ring(RR - 0.005, inner - 0.04, 0.2, castAlu, V(0, 0, z), cage, 0.03);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      box(0.26, 0.06, 0.3, castAlu, polar(RR - 0.18, a, z + d * 0.22), cage).rotation.z = a;
      if (i % 2) cyl(0.045, 0.2, castAlu, polar(RR - 0.2, a + 0.36, z + d * 0.17), cage, 18);
    }
  }
  /** b(worldAngle) is the flux each bar is cutting. */
  const induce = (rotorAngle, b, k) => {
    for (const bar of list) {
      const i = b(bar.a + rotorAngle) * k;
      glow(bar.material, i, i >= 0 ? OUT : IN);
    }
  };
  return { induce, bars: list };
}

function slipRings(m, spin, count, z, explode) {
  const rings = m.part('slipRings', 'স্লিপ রিং', 'Slip rings',
    'শ্যাফটে বসানো পেতলের রিং। ঘুরন্ত কয়েলের দুই বা তিন প্রান্ত এখানে যুক্ত থাকে।', explode, spin);
  for (let i = 0; i < count; i++) {
    ring(0.46, SHAFT, 0.1, M.brass(), V(0, 0, z - i * 0.19), rings, 0.01);
    ring(0.4, SHAFT, 0.08, M.plastic(), V(0, 0, z - i * 0.19 - 0.095), rings);
  }
  const brushes = m.part('brushes', 'কার্বন ব্রাশ', 'Carbon brushes',
    'স্প্রিং দিয়ে রিংয়ের গায়ে চেপে থাকা কার্বন। ঘুরন্ত অংশের সাথে স্থির তারের সংযোগ দেয়।', explode.clone().add(V(0, 1.2, 0)));
  for (let i = 0; i < count; i++) {
    const a = Math.PI / 2 + (i - (count - 1) / 2) * 0.5;
    const b = box(0.24, 0.16, 0.1, M.carbon(), polar(0.58, a, z - i * 0.19), brushes);
    b.rotation.z = a;
    const x = (i - (count - 1) / 2) * 0.42;
    tube([polar(0.68, a, z - i * 0.19), polar(0.95, a, z - i * 0.19 - 0.25), V(x, 0.3, -3.2), V(x, -1.5, -3.35), V(x, -1.95, -3.4)], 0.03, M.cable([PHASE.R, PHASE.Y, PHASE.B][i] || '#333333'), brushes, false, 40, 8, 0.5);
  }
}

/** Wound rotor of a slip-ring induction motor. */
export function woundRotor(m, spin, { layout, explode = V() }) {
  const core = m.part('rotorCore', 'রোটর কোর', 'Rotor core', 'স্লটওয়ালা ল্যামিনেটেড কোর, এর স্লটে রোটরের থ্রি-ফেজ কয়েল।', explode, spin);
  const slots = 24;
  laminations(plateShape(toothed(RR, RR - 0.34, slots, 0.45), SHAFT + 0.005), LEN, M.rotorLam(), core);
  const w = m.part('rotorWinding', 'রোটর ওয়াইন্ডিং', 'Three-phase rotor winding',
    'স্টেটরের মতোই তিন ফেজের কয়েল, স্টার করা; তিন প্রান্ত তিনটি স্লিপ রিংয়ে যায়।', explode.clone().add(V(0, 2.9, 0)), spin);
  const materials = {};
  layout.forEach((c, i) => {
    materials[c.phase] ||= M.winding(PHASE[c.phase]);
    const layer = ['R', 'Y', 'B'].indexOf(c.phase);
    slotCoil(RR - 0.17, c.a1, c.a2, LEN / 2 + 0.06, 0.12 + layer * 0.08 + (i % 2) * 0.01, materials[c.phase], w, 0.035, RR - 0.3);
  });
  slipRings(m, spin, 3, -2.12, V(0, 0, -2.4));
  const res = m.part('resistors', 'বাহ্যিক রেজিস্টর', 'External rotor resistance',
    'ব্রাশ হয়ে রোটর সার্কিটে বাড়তি রেজিস্ট্যান্স যোগ করা যায়। চালুর সময় বেশি রেজিস্ট্যান্সে বেশি টর্ক ও কম কারেন্ট; পরে ধাপে ধাপে শর্ট করা হয়।', V(0, 1.4, -1.5));
  [PHASE.R, PHASE.Y, PHASE.B].forEach((c, i) => {
    for (let k = 0; k < 9; k++) ring(0.14, 0.09, 0.035, M.winding(c), V((i - 1) * 0.42, -2.02, -3.3 - k * 0.07), res);
    box(0.34, 0.1, 0.75, M.plastic('#565d66'), V((i - 1) * 0.42, -2.2, -3.58), res);
  });
  return { materials };
}

/** Salient-pole field rotor (synchronous). */
export function salientFieldRotor(m, spin, { poles = 4, explode = V(), damper = true }) {
  const core = m.part('rotorCore', 'স্যালিয়েন্ট পোল রোটর', 'Salient-pole rotor',
    'বাইরে বেরিয়ে থাকা আলাদা আলাদা পোল। কম গতির সিনক্রোনাস মেশিনে ব্যবহার হয়।', explode, spin);
  const coils = m.part('rotorWinding', 'DC ফিল্ড কয়েল', 'DC field winding',
    'স্লিপ রিং দিয়ে DC দেওয়া হয়, ফলে প্রতিটি পোল স্থায়ী N বা S হয়ে যায়।', explode.clone().add(V(0, 2.9, 0)), spin);
  // A bevel eats into the hole, so leave room for it round the shaft.
  const iron = M.rotorLam();
  ring(0.55, SHAFT + 0.025, LEN * 0.9, iron, null, core, 0.02);
  sliceFace(plateShape(0.57, SHAFT + 0.005), iron, core);
  for (let i = 0; i < poles; i++) {
    const a = (i / poles) * TAU;
    const body = box(0.45, 0.36, LEN * 0.88, M.rotorLam(), polar(0.73, a), core);
    body.rotation.z = a;
    const h = (Math.PI / poles) * 0.62;
    arc(RR, RR - 0.17, a - h, a + h, LEN * 0.9, M.rotorLam(), core);
    toothCoil(a, 0.6, 0.95, 0.36, LEN * 0.9, M.winding(i % 2 ? SOUTH : NORTH), coils);
    if (damper) for (const d of [-0.6, 0, 0.6]) cyl(0.035, LEN * 0.95, M.copper(), polar(RR - 0.07, a + d * h), core, 12);
  }
  slipRings(m, spin, 2, -2.12, V(0, 0, -2.4));
}

/** Smooth cylindrical field rotor (turbo type). */
export function roundFieldRotor(m, spin, { explode = V() }) {
  const core = m.part('rotorCore', 'সিলিন্ড্রিক্যাল রোটর', 'Cylindrical rotor',
    'মসৃণ গোল রোটর, কাটা স্লটে ফিল্ড কয়েল। উচ্চ গতিতে যান্ত্রিকভাবে মজবুত।', explode, spin);
  const slots = 20;
  const outline = [];
  for (let i = 0; i < slots; i++) {
    const c = (i / slots) * TAU;
    const pole = Math.abs(Math.cos(c)) > 0.92;
    for (const [r, d] of [[RR, -0.5], [RR, -0.22], [pole ? RR : RR - 0.3, -0.22], [pole ? RR : RR - 0.3, 0.22], [RR, 0.22]]) {
      outline.push(new THREE.Vector2(r * Math.cos(c + (d * TAU) / slots), r * Math.sin(c + (d * TAU) / slots)));
    }
  }
  laminations(plateShape(outline, SHAFT + 0.005), LEN, M.rotorLam(), core);
  const w = m.part('rotorWinding', 'DC ফিল্ড কয়েল', 'DC field winding', 'স্লিপ রিং হয়ে DC পায়; রোটরে দুটি বড় পোল তৈরি হয়।', explode.clone().add(V(0, 2.9, 0)), spin);
  const mt = M.winding('#c8772f');
  for (const side of [0, Math.PI]) {
    for (const d of [1, 2, 3]) {
      const a = (d / slots) * TAU;
      slotCoil(RR - 0.16, side - a - TAU / slots / 2 + TAU / slots / 2, side + a, LEN / 2 + 0.05, 0.08 + d * 0.08, mt, w, 0.035, RR - 0.22);
    }
  }
  slipRings(m, spin, 2, -2.12, V(0, 0, -2.4));
}

/** Surface magnets (SPM) or buried V magnets (IPM). */
export function pmRotor(m, spin, { poles = 4, interior = false, explode = V(), radius = RR }) {
  const core = m.part('rotorCore', 'রোটর কোর', 'Rotor core', 'ল্যামিনেটেড স্টিল কোর; চুম্বক ধরে রাখে ও ফ্লাক্সের পথ দেয়।', explode, spin);
  const magnets = m.part('magnets', interior ? 'ভেতরে পোঁতা চুম্বক' : 'পৃষ্ঠে বসানো চুম্বক', interior ? 'Interior permanent magnets' : 'Surface permanent magnets',
    interior ? 'V আকারে কোরের ভেতরে বসানো চুম্বক। উচ্চ গতিতে ছিটকে যায় না, আর reluctance টর্কও পাওয়া যায়।' : 'রোটরের গায়ে আঠা ও ব্যান্ড দিয়ে বসানো NdFeB চুম্বক, পর্যায়ক্রমে N ও S।',
    explode.clone().add(V(0, 2.9, 0)), spin);
  if (interior) {
    const shape = plateShape(radius, SHAFT + 0.005);
    for (let i = 0; i < poles; i++) {
      const a = (i / poles) * TAU;
      for (const s of [-1, 1]) {
        const b = box(0.1, 0.46, LEN + 0.04, i % 2 ? M.south() : M.north(), null, magnets);
        const c = a + s * (Math.PI / poles) * 0.36;
        b.position.copy(polar(radius - 0.26, c));
        b.rotation.z = a - s * 0.95;
        b.updateMatrix();
        shape.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => {
          const p = V(x * 0.054, y * 0.234, 0).applyMatrix4(b.matrix);
          return new THREE.Vector2(p.x, p.y);
        })));
      }
    }
    laminations(shape, LEN, M.rotorLam(), core);
  } else {
    laminations(plateShape(radius - 0.16, SHAFT + 0.005), LEN, M.rotorLam(), core);
    for (let i = 0; i < poles; i++) {
      const c = (i / poles) * TAU;
      const h = (Math.PI / poles) * 0.86;
      arc(radius, radius - 0.155, c - h, c + h, LEN, i % 2 ? M.south() : M.north(), magnets);
    }
  }
}

/** Synchronous reluctance: iron with curved air gaps, no magnet, no winding. */
export function synrelRotor(m, spin, { explode = V() }) {
  const core = m.part('rotorCore', 'ফ্লাক্স ব্যারিয়ার রোটর', 'Flux-barrier rotor',
    'কোনো চুম্বক বা কয়েল নেই। বাঁকা ফাঁকগুলোর কারণে এক দিকে চৌম্বক পথ সহজ, অন্য দিকে কঠিন; রোটর সহজ পথটিকে ক্ষেত্রের সাথে মিলিয়ে রাখে।', explode, spin);
  const shape = plateShape(RR, SHAFT + 0.005);
  for (let p = 0; p < 4; p++) {
    const c = Math.PI / 4 + (p * Math.PI) / 2;
    const cx = Math.cos(c) * RR * 1.414;
    const cy = Math.sin(c) * RR * 1.414;
    for (const rr of [0.62, 0.84, 1.06]) {
      const h = new THREE.Path();
      const span = 0.62 - (1.06 - rr) * 0.25;
      h.absarc(cx, cy, rr + 0.09, c + Math.PI - span * 0.62, c + Math.PI + span * 0.62, false);
      h.absarc(cx, cy, rr, c + Math.PI + span * 0.62, c + Math.PI - span * 0.62, true);
      h.closePath();
      shape.holes.push(h);
    }
  }
  laminations(shape, LEN, M.rotorLam(), core);
}

/** Plain toothed iron rotor (switched / variable reluctance). */
export function toothRotor(m, spin, { teeth = 6, explode = V() }) {
  const core = m.part('rotorCore', 'দাঁতওয়ালা লোহার রোটর', 'Toothed iron rotor',
    'শুধু লোহার দাঁত; চুম্বক নেই, তার নেই। চালু থাকা পোলের দিকে সবচেয়ে কাছের দাঁতটি টান খায়।', explode, spin);
  const outline = [];
  const pitch = TAU / teeth;
  for (let i = 0; i < teeth; i++) {
    const c = i * pitch;
    for (const [r, d] of [[0.72, -0.5], [0.72, -0.24], [RR, -0.19], [RR, 0], [RR, 0.19], [0.72, 0.24]]) {
      outline.push(new THREE.Vector2(r * Math.cos(c + d * pitch), r * Math.sin(c + d * pitch)));
    }
  }
  laminations(plateShape(outline, SHAFT + 0.005), LEN * 0.8, M.rotorLam(), core);
}

/** Hybrid stepper rotor: two 50-tooth caps, half a tooth apart, with an axial magnet between. */
export function hybridRotor(m, spin, { explode = V() }) {
  const caps = m.part('rotorCore', '৫০ দাঁতের দুই ক্যাপ', 'Two 50-tooth rotor cups',
    'সামনের ক্যাপ N, পেছনেরটা S। দুই ক্যাপের দাঁত আধা দাঁত সরানো। ৫০ দাঁত আর ২ ফেজে প্রতি স্টেপে ১.৮°।', explode, spin);
  const teeth = 50;
  [[0.2 + LEN * 0.19, 0, '#c96a6a'], [-0.2 - LEN * 0.19, TAU / teeth / 2, '#6d8fce']].forEach(([z, off, color]) => {
    const g = new THREE.Group();
    g.position.z = z;
    caps.add(g);
    const paint = M.rotorLam();
    paint.color.set(color);
    laminations(plateShape(toothed(RR, RR - 0.09, teeth, 0.5, off), SHAFT + 0.005), LEN * 0.36, paint, g);
  });
  const mag = m.part('magnets', 'অক্ষ বরাবর চুম্বক', 'Axial magnet', 'দুই ক্যাপের মাঝে চাকতি চুম্বক, শ্যাফট বরাবর চুম্বকিত।', explode.clone().add(V(0, 2.9, 0)), spin);
  ring(0.7, SHAFT + 0.025, 0.36, M.dark(), null, mag, 0.02);
}

/** Two-pole or multi-pole cylindrical magnet. */
export function magnetCylinder(m, spin, { poles = 2, radius = RR, len = LEN * 0.8, explode = V() }) {
  const g = m.part('magnets', 'চুম্বক রোটর', 'Permanent-magnet rotor', 'ব্যাসার্ধ বরাবর চুম্বকিত সিলিন্ডার; স্টেটরের যে পোল চালু হয়, রোটর তার সাথে সারিবদ্ধ হয়।', explode, spin);
  for (let i = 0; i < poles; i++) {
    const c = (i / poles) * TAU;
    const [a0, a1] = [c - Math.PI / poles, c + Math.PI / poles];
    const mt = i % 2 ? M.south() : M.north();
    arc(radius, SHAFT + 0.015, a0, a1, len, mt, g);
    const face = new THREE.Shape();
    face.absarc(0, 0, radius + 0.01, a0, a1, false);
    face.absarc(0, 0, SHAFT + 0.005, a1, a0, true);
    sliceFace(face, mt, g);
  }
}

/** Hysteresis rotor: a smooth ring of magnetically hard steel. */
export function hysteresisRotor(m, spin, { explode = V() }) {
  const hub = m.part('rotorCore', 'অচুম্বকীয় হাব', 'Non-magnetic hub', 'অ্যালুমিনিয়াম হাব, শুধু রিংটিকে ধরে রাখে।', explode, spin);
  const alu = M.alu();
  ring(RR - 0.24, SHAFT + 0.025, LEN * 0.8, alu, null, hub, 0.02);
  sliceFace(plateShape(RR - 0.24, SHAFT + 0.005), alu, hub);
  const shell = m.part('hysRing', 'হিস্টেরেসিস রিং', 'Hysteresis ring',
    'শক্ত চৌম্বক ইস্পাতের মসৃণ রিং। ঘূর্ণায়মান ক্ষেত্র এতে পোল বানায় যেগুলো একটু পিছিয়ে থাকে; সেই পিছিয়ে থাকাই টর্ক দেয়। শব্দ প্রায় নেই।', explode.clone().add(V(0, 2.9, 0)), spin);
  const steel = mat('#8f979e', { metal: 1, rough: 0.25, section: '#8f979e' });
  ring(RR, RR - 0.235, LEN * 0.82, steel, null, shell, 0.02);
  sliceFace(plateShape(RR, RR - 0.235), steel, shell);
}

/** Commutator-fed armature with brushes. Returns current markers for the slots. */
export function armature(m, spin, { slots = 12, explode = V(), coreless = false }) {
  const radius = coreless ? RR : RR - 0.03;
  const R = radius - (coreless ? 0 : 0.2);
  const marks = [];
  const coils = m.part('rotorWinding', coreless ? 'কোরলেস ঝুড়ি কয়েল' : 'আর্মেচার ওয়াইন্ডিং', coreless ? 'Ironless basket winding' : 'Armature winding',
    coreless ? 'লোহার কোর ছাড়া শুধু তারের ফাঁপা ঝুড়ি। খুব হালকা, তাই মুহূর্তে গতি তোলে আর cogging নেই।' : 'কোরের স্লটে বসানো কয়েল; কয়েলের প্রান্তগুলো কমিউটেটর সেগমেন্টে যুক্ত।',
    explode.clone().add(V(0, 2.9, 0)), spin);
  const mt = M.copper();
  if (coreless) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push(polar(radius, a + (k / 8 - 0.5) * 0.9, (k / 8 - 0.5) * LEN));
      tube(pts, 0.022, mt, coils, false, 20);
    }
    ring(radius + 0.01, SHAFT, 0.08, M.plastic('#7a5a2a'), V(0, 0, -LEN / 2), coils);
  } else {
    const core = m.part('rotorCore', 'আর্মেচার কোর', 'Armature core', 'স্লট কাটা ল্যামিনেটেড কোর, শ্যাফটে বসানো।', explode, spin);
    laminations(plateShape(toothed(radius, radius - 0.34, slots, 0.42), SHAFT + 0.005), LEN * 0.8, M.rotorLam(), core);
    for (let i = 0; i < slots; i++) {
      const a = (i / slots) * TAU;
      slotCoil(R, a, a + (TAU / slots) * (slots / 2 - 1), LEN * 0.4 + 0.04, 0.06 + i * 0.022, mt, coils, 0.026, R * 0.8);
    }
  }
  for (let i = 0; i < slots; i++) {
    const a = (i / slots) * TAU;
    const material = markMaterial();
    markDisc(material, R + (coreless ? 0 : 0.04), a, 0.095, coils);
    marks.push({ a, material });
  }
  const com = m.part('commutator', 'কমিউটেটর', 'Commutator',
    'আলাদা আলাদা তামার সেগমেন্ট। ঘোরার সাথে সাথে কয়েলের কারেন্টের দিক উল্টে দেয়, তাই টর্ক সবসময় একই দিকে থাকে।', explode.clone().add(V(0, 0, -2.2)), spin);
  ring(0.42, SHAFT, 0.45, M.plastic('#6b4a2a'), V(0, 0, 1.55), com);
  for (let i = 0; i < slots; i++) {
    const a = (i / slots) * TAU;
    const seg = arc(0.5, 0.42, a + 0.03, a + TAU / slots - 0.03, 0.42, M.copper(), com);
    seg.position.z = 1.55;
    tube([polar(0.5, a + 0.2, 1.33), polar(R * 0.8, a, LEN * 0.4)], 0.02, M.copper(), coils, false, 6);
  }
  const br = m.part('brushes', 'কার্বন ব্রাশ ও স্প্রিং', 'Brushes and springs',
    'স্থির কার্বন ব্রাশ ঘুরন্ত কমিউটেটরে কারেন্ট পৌঁছে দেয়। ঘষায় ক্ষয় হয়, তাই মাঝে মাঝে বদলাতে হয়।', V(0, 0, -3.6));
  for (const [a, color] of [[0, PHASE.R], [Math.PI, PHASE.B]]) {
    const b = box(0.28, 0.2, 0.3, M.carbon(), polar(0.64, a, 1.55), br);
    b.rotation.z = a;
    for (let k = 0; k < 5; k++) {
      const s = mesh(new THREE.TorusGeometry(0.08, 0.016, 8, 24), M.steel(), polar(0.82 + k * 0.06, a, 1.55), br);
      s.rotation.set(0, Math.PI / 2, a, 'ZYX');
    }
    box(0.1, 0.3, 0.36, M.brass(), polar(1.16, a, 1.55), br).rotation.z = a;
    tube([polar(1.18, a, 1.55), polar(1.34, a + 0.1, 1.62), polar(1.42, a + 0.35, 1.72)], 0.04, M.cable(color), br, false, 16);
  }
  for (const g of [com, br]) g.traverse((o) => o.material?.userData && (o.material.userData.noClip = true));
  /** Current direction depends only on where the conductor is, which is the commutator's job. */
  const commutate = (rotorAngle, sign) => {
    for (const k of marks) {
      // Under the N pole (top) the current goes away from you, under S it comes back.
      setMark(k.material, -Math.sin(k.a + rotorAngle) * sign);
    }
    glow(mt, 0.15 * Math.abs(sign));
  };
  return { commutate };
}
