// Stators: distributed slot windings, salient poles with coils, permanent magnets.
import { M, V, lathe, semiClosed, tube, TAU, PHASE, NORTH, SOUTH, arc, ring, plateShape, toothed, laminations, slotCoil, toothCoil, polar, box, glow, mesh, markMaterial, markDisc, setMark } from '../kit.js';
import * as THREE from 'three';

export const BORE = 1.2;
export const YOKE = 1.85;
export const LEN = 2.2;

const DEG = Math.PI / 180;

/** Phase layout of a single-layer winding. Returns [{phase, a1, a2}] in mechanical radians. */
export function threePhaseLayout(slots, poles) {
  const q = slots / poles / 3;
  const pitch = slots / poles;
  const coils = [];
  for (let pair = 0; pair < poles / 2; pair++) {
    ['R', 'Y', 'B'].forEach((phase, k) => {
      const start = pair * (slots / (poles / 2)) + k * 2 * q;
      for (let i = 0; i < q; i++) {
        coils.push({ phase, a1: ((start + i) / slots) * TAU, a2: ((start + i + pitch) / slots) * TAU });
      }
    });
  }
  return coils;
}

/** Main winding plus a start winding set 90 electrical degrees away. */
export function singlePhaseLayout(poles) {
  const coils = [];
  const p = poles / 2;
  const half = Math.PI / p;
  for (let i = 0; i < poles; i += 2) {
    const base = (i / poles) * TAU;
    for (const k of [0, 1, 2]) coils.push({ phase: 'R', a1: base + (k * 8 * DEG) / (p / 2), a2: base + half - (k * 8 * DEG) / (p / 2) });
    for (const k of [0, 1]) coils.push({ phase: 'AUX', a1: base + half / 2 + (k * 8 * DEG) / (p / 2), a2: base + half * 1.5 - (k * 8 * DEG) / (p / 2) });
  }
  return coils;
}

/** Slotted laminated core with a distributed winding. */
export function slottedStator(m, { slots = 36, coils, explodeCore = V(), colors = PHASE }) {
  const core = m.part('statorCore', 'স্টেটর কোর', 'Stator core (laminated)',
    'পাতলা সিলিকন স্টিলের পাত একটার পর একটা চেপে বানানো। আলাদা পাত হওয়ায় eddy current লস কম হয়। ভেতরের দিকের স্লটে কয়েল বসে।', explodeCore);
  const bore = semiClosed(BORE, BORE + 0.4, slots, slots > 30 ? 0.18 : 0.13, 0.54);
  laminations(plateShape(YOKE, bore), LEN, M.lam(), core);

  const liners = m.part('insulation', 'স্লট ইনসুলেশন', 'Slot insulation',
    'প্রতিটি স্লটে কাগজ/ফিল্মের আস্তরণ, যাতে কয়েলের তামা আর কোরের লোহা কখনো না ছোঁয়।', explodeCore.clone().multiplyScalar(0.5));
  for (let i = 0; i < slots; i++) {
    const a = (i / slots) * TAU;
    const w = (TAU / slots) * 0.21;
    arc(BORE + 0.395, BORE + 0.375, a - w, a + w, LEN + 0.16, M.insul(), liners, 0);
    // Wedge that closes the slot mouth.
    arc(BORE + 0.085, BORE + 0.06, a - w * 0.9, a + w * 0.9, LEN + 0.16, M.insul(), liners, 0);
  }

  const winding = m.part('winding', 'স্টেটর ওয়াইন্ডিং', 'Stator winding (copper)',
    'এনামেল করা তামার তার। ফেজ অনুযায়ী রং: R লাল, Y হলুদ, B নীল। ফেজগুলো ১২০° ইলেকট্রিক্যাল ব্যবধানে বসানো, তাই ঘূর্ণায়মান চৌম্বক ক্ষেত্র তৈরি হয়।',
    explodeCore.clone().multiplyScalar(1.6));
  const materials = {};
  coils.forEach((c, i) => {
    materials[c.phase] ||= M.winding(colors[c.phase]);
    const layer = ['R', 'Y', 'B', 'AUX'].indexOf(c.phase);
    slotCoil(BORE + 0.23, c.a1, c.a2, LEN / 2 + 0.1, 0.06 + (layer % 3) * 0.07 + (i % 3) * 0.015,
      materials[c.phase], winding, 0.04, BORE + 0.2 + (layer % 3) * 0.05 + (i % 3) * 0.02);
  });
  Object.values(materials).forEach((x) => (x.userData.cut = true));
  // End turns are pressed into one tight ring and laced with cotton cord.
  for (const d of [1, -1]) {
    const [r, z, w, h] = [BORE + 0.275, d * (LEN / 2 + 0.27), 0.235, 0.165];
    const outline = [];
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * TAU;
      const bulge = 1 / (Math.abs(Math.cos(t)) ** 3 + Math.abs(Math.sin(t)) ** 3) ** (1 / 3);
      outline.push([r + w * bulge * Math.cos(t), z + h * bulge * Math.sin(t)]);
    }
    lathe(outline, M.bundle(), winding, 0.03, 120);
  }
  const cord = M.cord();
  const loops = coils.length > 12 ? 44 : 30;
  for (const d of [1, -1]) {
    for (let i = 0; i < loops; i++) {
      const a = ((i + 0.3 * Math.sin(i * 7)) / loops) * TAU;
      const pts = [];
      for (let k = 0; k < 10; k++) {
        const t = (k / 10) * TAU;
        pts.push(polar(BORE + 0.275 + 0.262 * Math.cos(t), a + 0.03 * Math.sin(t + i), d * (LEN / 2 + 0.27 + 0.172 * Math.sin(t))));
      }
      tube(pts, 0.013, cord, winding, true, 26, 5);
    }
  }
  // By the right-hand rule, positive current goes in at a1 and comes out at a2.
  const signs = {};
  coils.forEach((c) => {
    signs[c.phase] ||= [markMaterial(), markMaterial()];
    markDisc(signs[c.phase][0], BORE + 0.23, c.a1, 0.066, winding);
    markDisc(signs[c.phase][1], BORE + 0.23, c.a2, 0.066, winding);
  });
  const current = (phase, i) => {
    glow(materials[phase], i, colors[phase]);
    setMark(signs[phase][0], -i);
    setMark(signs[phase][1], i);
  };
  return { materials, core, winding, current };
}

/** Yoke ring with inward poles; each pole may carry a coil. */
export function salientStator(m, { count, coil = true, colorOf, teeth = 0, poleArc = 0.55, shoe = true, explode = V() }) {
  const core = m.part('statorCore', 'স্টেটর (পোল ও ইয়োক)', 'Stator yoke and poles',
    'বাইরের গোল অংশ ইয়োক, ভেতরের দিকে বেরিয়ে থাকা অংশগুলো পোল। পোলের মাথা চৌম্বক ফ্লাক্সকে এয়ার গ্যাপে ছড়িয়ে দেয়।', explode);
  const coils = m.part('winding', 'ফিল্ড / ফেজ কয়েল', 'Pole coils',
    'প্রতিটি পোলে তামার কয়েল। কারেন্ট দিলে পোলটি চুম্বক হয়ে যায়; কারেন্টের দিক বদলালে N আর S অদলবদল হয়।', explode.clone().multiplyScalar(1.7));
  ring(YOKE, YOKE - 0.24, LEN * 0.8, M.lam(), null, core, 0.02);
  const poles = [];
  const pitch = TAU / count;
  const w = 2 * BORE * Math.sin((pitch * poleArc) / 2) * 0.62;
  for (let i = 0; i < count; i++) {
    const a = i * pitch;
    const body = box(YOKE - 0.22 - BORE - 0.08, w, LEN * 0.78, M.lam(), null, core);
    body.position.copy(polar((YOKE - 0.22 + BORE + 0.08) / 2, a));
    body.rotation.z = a;
    if (shoe) {
      if (teeth) {
        for (let t = 0; t < teeth; t++) {
          const c = a + (t - (teeth - 1) / 2) * (TAU / 50);
          arc(BORE + 0.14, BORE, c - TAU / 200, c + TAU / 200, LEN * 0.78, M.lam(), core, 0);
        }
        arc(BORE + 0.22, BORE + 0.12, a - pitch * 0.36, a + pitch * 0.36, LEN * 0.78, M.lam(), core, 0);
      } else {
        arc(BORE + 0.13, BORE, a - (pitch * poleArc) / 2, a + (pitch * poleArc) / 2, LEN * 0.78, M.lam(), core);
      }
    }
    const material = M.winding(coil ? colorOf?.(i) || '#c8772f' : '#c8772f');
    if (coil) toothCoil(a, BORE + (teeth ? 0.24 : 0.15), YOKE - 0.25, w, LEN * 0.8, material, coils, 4, count < 3 ? 6 : count < 5 ? 5 : 3, count < 3);
    poles.push({ a, material });
  }
  return { poles, core, coils };
}

/** Curved permanent magnets glued inside a steel can. */
export function magnetStator(m, { poles = 2, explode = V(), span = 0.72 }) {
  const yoke = m.part('yoke', 'স্টিল ইয়োক (ক্যান)', 'Steel yoke',
    'চুম্বকের পেছনের লোহার খোল। চৌম্বক ফ্লাক্সের ফেরার পথ দেয়।', explode);
  ring(BORE + 0.55, BORE + 0.34, LEN * 0.95, M.zinc(true), null, yoke, 0.02);
  const magnets = m.part('magnets', 'স্থায়ী চুম্বক', 'Permanent magnets',
    'ফিল্ড তৈরি করে স্থায়ী চুম্বক (ferrite বা NdFeB), তাই ফিল্ড কয়েল বা তার জন্য বিদ্যুৎ লাগে না।', explode.clone().multiplyScalar(1.6));
  for (let i = 0; i < poles; i++) {
    const c = (i / poles) * TAU + Math.PI / 2;
    const h = (Math.PI / poles) * span;
    arc(BORE + 0.33, BORE + 0.03, c - h, c + h, LEN * 0.85, i % 2 ? M.south() : M.north(), magnets);
  }
  magnets.traverse((o) => o.material && (o.material.userData.cut = true));
  return { yoke, magnets };
}

/** Light up salient poles: value(i) in -1..1, red for N at the pole face, blue for S. */
export function lightPoles(poles, value) {
  poles.forEach((p, i) => {
    const v = value(i);
    glow(p.material, v, v >= 0 ? NORTH : SOUTH);
  });
}

export { THREE, mesh };
