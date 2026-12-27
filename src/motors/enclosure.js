// The body of an industrial (TEFC) motor, and a lighter open frame for the other types.
import * as THREE from 'three';
import { M, V, cutPlanes, TAU, PHASE, mesh, box, cyl, ring, arc, polar, textPlate, tube } from '../kit.js';
import { YOKE, LEN } from './stators.js';

const FRAME_LEN = 3.2;
const END = FRAME_LEN / 2;

function bolts(parent, radius, z, count = 4, offset = Math.PI / 4) {
  const material = M.steel();
  material.clippingPlanes = cutPlanes;
  material.clipIntersection = true;
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * TAU;
    const head = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 6).rotateX(Math.PI / 2), material, polar(radius, a, z), parent);
    head.rotation.z = a;
  }
}

function endShield(m, id, bn, en, z, dir) {
  const g = m.part(id, bn, en, 'ফ্রেমের মুখ বন্ধ করে আর বিয়ারিংকে ঠিক মাঝখানে বসিয়ে রাখে।', V(0, 0, dir * 4.4));
  const mt = M.cover();
  ring(YOKE + 0.16, YOKE - 0.12, 0.22, mt, V(0, 0, z), g, 0.03);
  ring(YOKE - 0.1, 0.56, 0.1, mt, V(0, 0, z + dir * 0.1), g);
  ring(0.72, 0.53, 0.34, mt, V(0, 0, z + dir * 0.06), g, 0.03);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const rib = box(1.05, 0.09, 0.1, mt, polar(1.2, a, z + dir * 0.18), g);
    rib.rotation.z = a;
  }
  bolts(g, YOKE + 0.02, z + dir * 0.16);
  return g;
}

/** Full enclosure: finned frame, feet, end shields, fan, fan cover, terminal box, nameplate. */
export function tefc(m, { spin, plate }) {
  const frame = m.part('frame', 'ফ্রেম (বডি) ও কুলিং ফিন', 'Frame with cooling fins',
    'ঢালাই লোহা বা অ্যালুমিনিয়ামের বডি। স্টেটর কোর এর ভেতরে চেপে বসানো থাকে; বাইরের ফিন দিয়ে তাপ বের হয়।', V(0, -3.6, 0));
  const mt = M.frame();
  ring(YOKE + 0.14, YOKE + 0.005, FRAME_LEN, mt, null, frame, 0.02);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const deg = (a * 180) / Math.PI;
    if ((deg > 62 && deg < 118) || (deg > 232 && deg < 308)) continue;
    const fin = box(0.24, 0.045, FRAME_LEN - 0.3, mt, polar(YOKE + 0.25, a), frame);
    fin.rotation.z = a;
  }

  const feet = m.part('feet', 'পা (ফুট মাউন্ট)', 'Mounting feet', 'বেস প্লেটে বোল্ট দিয়ে মোটর আটকানোর জায়গা।', V(0, -4.8, 0));
  for (const x of [-1.25, 1.25]) {
    box(0.55, 0.55, FRAME_LEN * 0.82, mt, V(x * 0.82, -YOKE - 0.12, 0), feet);
    box(1.0, 0.2, FRAME_LEN * 0.9, mt, V(x * 1.05, -YOKE - 0.45, 0), feet);
    for (const z of [-1.1, 1.1]) cyl(0.12, 0.24, M.carbon(), V(x * 1.3, -YOKE - 0.42, z), feet, 24).rotation.x = Math.PI / 2;
  }

  const eye = m.part('eyebolt', 'লিফটিং আই বোল্ট', 'Lifting eye bolt', 'ভারী মোটর ক্রেনে তোলার জন্য।', V(-1.6, 3.6, 0));
  const t = mesh(new THREE.TorusGeometry(0.2, 0.065, 12, 32), M.steel(), V(-0.72, YOKE + 0.5, 0), eye);
  t.rotation.y = 0.4;
  cyl(0.08, 0.3, M.steel(), V(-0.72, YOKE + 0.22, 0), eye, 16).rotation.x = Math.PI / 2;

  endShield(m, 'shieldDE', 'সামনের এন্ড শিল্ড', 'Drive-end shield', END + 0.1, 1);
  endShield(m, 'shieldNDE', 'পেছনের এন্ড শিল্ড', 'Non-drive-end shield', -END - 0.1, -1);

  const seal = m.part('seal', 'বিয়ারিং কভার ও সিল', 'Bearing cap and seal', 'ধুলা-পানি আটকায়, গ্রিজ ভেতরে রাখে।', V(0, 0, 5.4));
  ring(0.5, 0.26, 0.12, M.dark(), V(0, 0, END + 0.4), seal, 0.02);

  const fan = m.part('fan', 'কুলিং ফ্যান', 'Cooling fan', 'শ্যাফটের পেছনে লাগানো; মোটরের সাথে ঘুরে ফিনের ওপর দিয়ে বাতাস ঠেলে দেয়।', V(0, 0, -5.8), spin);
  const red = M.plastic('#c2410c');
  red.clippingPlanes = null;
  ring(0.46, 0.24, 0.34, red, V(0, 0, -END - 0.55), fan, 0.02);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const blade = box(1.05, 0.06, 0.42, red, polar(0.94, a, -END - 0.55), fan);
    blade.rotation.set(0, 0, a);
  }
  ring(1.46, 1.36, 0.05, red, V(0, 0, -END - 0.36), fan);
  ring(1.46, 0.4, 0.04, red, V(0, 0, -END - 0.34), fan);

  const cover = m.part('fanCover', 'ফ্যান কভার', 'Fan cover', 'ঘুরন্ত ফ্যান থেকে হাত বাঁচায় আর বাতাসকে ফিনের দিকে ঘুরিয়ে দেয়।', V(0, 0, -7.4));
  const cm = M.cover();
  ring(YOKE + 0.42, YOKE + 0.36, 0.85, cm, V(0, 0, -END - 0.55), cover, 0.015);
  for (const r of [0.35, 0.72, 1.1, 1.48, 1.86]) ring(r + 0.07, r, 0.06, cm, V(0, 0, -END - 0.98), cover);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    box(YOKE + 0.1, 0.07, 0.06, cm, polar((YOKE + 0.4) / 2, a, -END - 0.98), cover).rotation.z = a;
  }

  const boxMat = M.frame();
  boxMat.clippingPlanes = null;
  const tb = m.part('terminalBox', 'টার্মিনাল বক্স', 'Terminal box', 'সাপ্লাই কেবল আর ওয়াইন্ডিংয়ের প্রান্তের সংযোগস্থল।', V(0, 3.3, 0));
  const top = YOKE + 0.42;
  box(1.45, 0.1, 1.45, boxMat, V(0, YOKE + 0.16, 0.1), tb);
  for (const [w, h, d, x, z] of [[1.45, 0.55, 0.1, 0, 0.775], [1.45, 0.55, 0.1, 0, -0.575], [0.1, 0.55, 1.45, 0.675, 0.1], [0.1, 0.55, 1.45, -0.675, 0.1]]) {
    box(w, h, d, boxMat, V(x, top, z), tb);
  }
  const gland = cyl(0.19, 0.34, M.plastic(), V(0.86, top, 0.1), tb, 8);
  gland.rotation.y = Math.PI / 2;

  const block = m.part('terminals', 'টার্মিনাল ব্লক (U V W)', 'Terminal block',
    'ছয়টি প্রান্ত: U1 V1 W1 আর W2 U2 V2। পিতলের লিংক দিয়ে স্টার বা ডেল্টা করা হয়।', V(0, 4.8, 0));
  box(1.0, 0.16, 0.85, M.plastic('#efe6cf'), V(0, YOKE + 0.3, 0.1), block);
  ['U1', 'V1', 'W1', 'W2', 'U2', 'V2'].forEach((name, i) => {
    const x = ((i % 3) - 1) * 0.32;
    const z = i < 3 ? 0.32 : -0.12;
    cyl(0.06, 0.26, M.brass(), V(x, YOKE + 0.48, z), block, 16).rotation.x = Math.PI / 2;
    const label = textPlate([name], 0.2, 0.11);
    label.rotation.x = -Math.PI / 2;
    label.position.set(x, YOKE + 0.386, z + 0.15);
    block.add(label);
    const c = [PHASE.R, PHASE.Y, PHASE.B][i % 3];
    tube([V(x, YOKE + 0.36, z), V(x * 0.8, YOKE + 0.05, z - 0.2), V(x * 1.4, YOKE - 0.25, LEN / 2 + 0.3)], 0.028, M.winding(c), block, false, 24);
  });
  for (const x of [-0.32, 0, 0.32]) box(0.1, 0.03, 0.02, M.brass(), V(x, YOKE + 0.6, -0.12), block).scale.x = 3;

  const lid = m.part('lid', 'টার্মিনাল বক্সের ঢাকনা', 'Terminal box lid', 'গ্যাসকেটসহ ঢাকনা, ভেতরে পানি-ধুলা ঢুকতে দেয় না।', V(0, 6.2, 0));
  const lidMat = M.cover();
  lidMat.clippingPlanes = null;
  box(1.52, 0.13, 1.52, lidMat, V(0, top + 0.34, 0.1), lid);
  for (const x of [-0.6, 0.6]) for (const z of [-0.5, 0.7]) cyl(0.07, 0.08, M.steel(), V(x, top + 0.44, z), lid, 6).rotation.x = Math.PI / 2;

  const np = m.part('nameplate', 'নেমপ্লেট', 'Nameplate', 'ভোল্টেজ, কারেন্ট, kW, rpm, ফ্রিকোয়েন্সি, কানেকশন ও ইনসুলেশন ক্লাস লেখা থাকে। মোটর লাগানোর আগে এটাই পড়তে হয়।', V(-3.4, 0, 0));
  const label = textPlate(plate, 1.35, 0.82);
  label.position.set(-YOKE - 0.4, -0.52, 0);
  label.rotation.y = -Math.PI / 2;
  np.add(label);
}

/** Simple two-ring stand, so the inside of small or special motors stays visible. */
export function openFrame(m, { radius = YOKE + 0.1 } = {}) {
  const frame = m.part('frame', 'ফ্রেম ও সাপোর্ট', 'Frame and supports', 'স্টেটর আর বিয়ারিং ধরে রাখার কাঠামো। ভেতরটা দেখানোর জন্য খোলা রাখা হয়েছে।', V(0, -3.4, 0));
  const mt = M.frame();
  box(radius * 1.7, 0.18, 4.0, mt, V(0, -radius - 0.36, 0), frame);
  for (const z of [-1.72, 1.72]) {
    box(0.6, radius + 0.3 - 0.5, 0.18, mt, V(0, -(radius + 0.3 + 0.5) / 2, z), frame);
    ring(0.68, 0.53, 0.3, mt, V(0, 0, z), frame, 0.03);
  }
  arc(radius + 0.12, radius - 0.02, Math.PI * 1.25, Math.PI * 1.75, 2.0, mt, frame);
  for (const z of [-0.8, 0.8]) box(0.8, 0.4, 0.3, mt, V(0, -radius - 0.16, z), frame);
}
