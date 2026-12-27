// Radial-flux motors: a stator, a rotor, a body and the rule that drives them.
import { Model, V, TAU, PHASE, NORTH, SOUTH, M, glow, fieldArrows, box, cyl, mesh, ring, textPlate, tube } from '../kit.js';
import * as THREE from 'three';
import { BORE, YOKE, LEN, threePhaseLayout, singlePhaseLayout, slottedStator, salientStator, magnetStator, lightPoles } from './stators.js';
import * as R from './rotors.js';
import { tefc, openFrame } from './enclosure.js';

const DEG = Math.PI / 180;
const cos = Math.cos;

function rotorFor(m, spin, o) {
  const explode = V(0, 0, 0);
  switch (o.rotor) {
    case 'cage': return R.cageRotor(m, spin, { explode });
    case 'double': return R.cageRotor(m, spin, { explode, double: true, bars: 24 });
    case 'wound': return R.woundRotor(m, spin, { explode, layout: threePhaseLayout(24, o.poles) });
    case 'salient': return R.salientFieldRotor(m, spin, { explode, poles: o.poles });
    case 'round': return R.roundFieldRotor(m, spin, { explode });
    case 'spm': return R.pmRotor(m, spin, { explode, poles: o.poles });
    case 'ipm': return R.pmRotor(m, spin, { explode, poles: o.poles, interior: true });
    case 'synrel': return R.synrelRotor(m, spin, { explode });
    case 'hysteresis': return R.hysteresisRotor(m, spin, { explode });
    default: return {};
  }
}

function capacitorCan(parent, x, len, color, label) {
  const g = new THREE.Group();
  g.position.set(x, YOKE + 0.62, 0);
  cyl(0.34, len, M.alu(), null, g, 40);
  cyl(0.35, len * 0.6, M.plastic(color), null, g, 40);
  for (const s of [-1, 1]) cyl(0.36, 0.08, M.plastic(), V(0, 0, (s * len) / 2), g, 40);
  const t = textPlate([label], 0.55, 0.22);
  t.position.set(0, 0.36, 0);
  t.rotation.x = -Math.PI / 2;
  g.add(t);
  tube([V(0, 0, len / 2), V(-x * 0.4, -0.35, len / 2 + 0.3), V(-x * 0.8, -0.75, len / 2)], 0.03, M.winding(PHASE.AUX), g, false, 20);
  parent.add(g);
}

/** Capacitor(s) and starting switch of single-phase motors. */
function starterGear(m, spin, start) {
  if (start === 'split') {
    // resistance split: no capacitor
  } else if (start === 'capStart') {
    const g = m.part('capStart', 'স্টার্ট ক্যাপাসিটর', 'Start capacitor', 'বড় মানের ইলেকট্রোলাইটিক ক্যাপাসিটর, শুধু চালুর কয়েক সেকেন্ড কাজ করে। বেশি স্টার্টিং টর্ক দেয়।', V(0, 3.2, 0));
    capacitorCan(g, 0.5, 1.6, '#1f2328', 'START');
  } else if (start === 'capRun') {
    const g = m.part('capRun', 'রান ক্যাপাসিটর', 'Run capacitor', 'ছোট মানের অয়েল/ফিল্ম ক্যাপাসিটর, সবসময় অক্জিলিয়ারি ওয়াইন্ডিংয়ের সাথে থাকে।', V(0, 3.2, 0));
    capacitorCan(g, -0.5, 1.1, '#cbd5e1', 'RUN');
  } else {
    starterGear(m, spin, 'capStart');
    starterGear(m, spin, 'capRun');
  }
  if (start !== 'capRun') {
    const sw = m.part('centrifugal', 'সেন্ট্রিফিউগাল সুইচ', 'Centrifugal switch', 'গতি প্রায় ৭৫% এ উঠলে ওজন বাইরে ছিটকে সুইচ খুলে দেয়, স্টার্ট সার্কিট বিচ্ছিন্ন হয়।', V(0, 0, -3.4), spin);
    const collar = new THREE.Group();
    sw.add(collar);
    ring(0.44, R.SHAFT, 0.16, M.plastic('#444b55'), V(0, 0, -1.4), collar);
    const weights = [0, Math.PI].map((a) => {
      const w = box(0.22, 0.18, 0.18, M.brass(), V(Math.cos(a) * 0.4, Math.sin(a) * 0.4, -1.52), sw);
      return { w, a };
    });
    m.onUpdate((s) => {
      const out = s.running ? 0.62 : 0.4;
      for (const { w, a } of weights) w.position.set(Math.cos(a) * out, Math.sin(a) * out, -1.52);
      collar.position.z = s.running ? -0.1 : 0;
    });
  }
}

/** Induction and synchronous machines with a three-phase stator. */
function rotatingField(m, o) {
  const poles = o.poles || 4;
  const p = poles / 2;
  const slots = 36;
  const { materials } = slottedStator(m, { slots, coils: threePhaseLayout(slots, poles), explodeCore: V() });
  const spin = R.shaftAssembly(m);
  const rotor = rotorFor(m, spin, { ...o, poles });
  // Axis of phase R: half way between its "go" and "return" belts.
  const axis = ((slots / poles / 3 - 1) / 2 + slots / poles / 2) * (TAU / slots);
  const arrows = fieldArrows(m, BORE - 0.02, LEN / 2 + 0.12);
  m.onUpdate((s) => {
    const i = [cos(s.e), cos(s.e - TAU / 3), cos(s.e - (2 * TAU) / 3)];
    ['R', 'Y', 'B'].forEach((k, n) => glow(materials[k], i[n], PHASE[k]));
    const psi = axis + s.e / p;
    const b = (a) => cos(p * (a - psi));
    arrows.set(b, psi);
    rotor?.induce?.(s.rotor, b, 0.25 + s.slip * 3);
    if (rotor?.materials) ['R', 'Y', 'B'].forEach((k, n) => glow(rotor.materials[k], cos(s.e * s.slip - (n * TAU) / 3) * Math.min(1, s.slip * 6), PHASE[k]));
    spin.rotation.z = s.rotor;
    return ['R', 'Y', 'B'].map((k, n) => ({ label: `i${k}`, color: PHASE[k], v: i[n] }));
  });
  return spin;
}

/** Single-phase motors with main and auxiliary windings. */
function singlePhase(m, o) {
  const poles = 4;
  const p = 2;
  const { materials } = slottedStator(m, { slots: 24, coils: singlePhaseLayout(poles), colors: PHASE });
  const spin = R.shaftAssembly(m);
  const rotor = R.cageRotor(m, spin, {});
  starterGear(m, spin, o.start);
  const arrows = fieldArrows(m, BORE - 0.02, LEN / 2 + 0.12);
  m.onUpdate((s) => {
    const main = cos(s.e);
    const auxOn = o.start === 'capRun' || o.start === 'capStartRun' || !s.running;
    // Resistance split gives a small phase shift, a capacitor nearly 90 degrees.
    const lag = o.start === 'split' ? 35 * DEG : 90 * DEG;
    const aux = auxOn ? cos(s.e - lag) * (o.start === 'split' ? 0.75 : 1) : 0;
    glow(materials.R, main, PHASE.R);
    glow(materials.AUX, aux, PHASE.AUX);
    const axMain = Math.PI / 4;
    const axAux = axMain + Math.PI / 4;
    const b = (a) => (main * cos(p * (a - axMain)) + aux * cos(p * (a - axAux))) / (auxOn ? 1.25 : 1);
    const x = main * cos(p * axMain) + aux * cos(p * axAux);
    const y = main * Math.sin(p * axMain) + aux * Math.sin(p * axAux);
    arrows.set(b, Math.atan2(y, x) / p, Math.min(1, Math.hypot(x, y)));
    rotor.induce(s.rotor, b, 0.4);
    spin.rotation.z = s.rotor;
    return [{ label: 'i main', color: PHASE.R, v: main }, { label: 'i aux', color: PHASE.AUX, v: aux }];
  });
}

/** Brushed machines: field on the stator, commutated armature on the rotor. */
function brushed(m, o) {
  let field = null;
  if (o.field === 'pm') magnetStator(m, { poles: 2 });
  else field = salientStator(m, { count: 2, poleArc: 0.66, colorOf: () => (o.field === 'series' ? '#a855f7' : '#c8772f') });
  if (field) {
    field.core.rotation.z = Math.PI / 2;
    field.coils.rotation.z = Math.PI / 2;
  }
  const spin = R.shaftAssembly(m, { bearingZ: 1.95 });
  const arm = R.armature(m, spin, { coreless: o.coreless });
  if (o.field === 'repulsion') {
    // Brushes joined to each other and set off the field axis.
    const br = m.parts.find((x) => x.name === 'brushes');
    tube([V(1.6, 0, -2.5), V(1.1, -1.2, -2.7), V(0, -1.6, -2.75), V(-1.1, -1.2, -2.7), V(-1.6, 0, -2.5)], 0.045, M.copper(), br, false, 40);
    br.rotation.z = 0.35;
  }
  if (o.coreless) {
    const core = m.part('innerCore', 'স্থির ভেতরের চুম্বক/কোর', 'Stationary inner core', 'ঝুড়ির ভেতরে স্থির থাকে, ঘোরে না।', V(0, 0, 3.4));
    ring(BORE - 0.16, R.SHAFT + 0.03, LEN * 0.8, M.dark(), null, core, 0.02);
  }
  const arrows = fieldArrows(m, BORE + 0.02, LEN / 2 + 0.12);
  m.onUpdate((s) => {
    const ac = o.ac ? cos(s.e * 2) : 1;
    arm.commutate(s.rotor, ac);
    if (field) lightPoles(field.poles, (i) => (i ? -1 : 1) * ac * 0.8);
    arrows.set((a) => Math.sin(a) * Math.abs(cos(a - Math.PI / 2)) ** 0.3 * ac, Math.PI / 2 + (ac < 0 ? Math.PI : 0), Math.abs(ac));
    spin.rotation.z = s.rotor;
    return o.ac
      ? [{ label: 'supply i', color: PHASE.R, v: ac }, { label: 'torque ∝ i²', color: PHASE.AUX, v: ac * ac }]
      : [{ label: 'brush V (DC)', color: PHASE.R, v: 0.75 }, { label: 'coil i', color: PHASE.B, v: Math.sign(Math.sin(s.rotor + 0.001)) * 0.6 }];
  });
  if (o.field && o.field !== 'pm') connectionPanel(m, o.field);
}

/** Shows how the field winding is wired to the armature. */
function connectionPanel(m, type) {
  const text = {
    series: ['SERIES', 'ফিল্ড — আর্মেচার এক লাইনে'],
    shunt: ['SHUNT', 'ফিল্ড — আর্মেচারের সমান্তরালে'],
    compound: ['COMPOUND', 'সিরিজ + শান্ট দুটোই'],
    separate: ['SEPARATELY EXCITED', 'ফিল্ডের আলাদা সাপ্লাই'],
    repulsion: ['REPULSION', 'ব্রাশ শর্ট, সাপ্লাই শুধু স্টেটরে'],
  }[type];
  const g = m.part('connection', 'ফিল্ড কানেকশন', 'Field connection', 'ফিল্ড আর আর্মেচার কীভাবে যুক্ত, তার ওপরই টর্ক-গতির চরিত্র নির্ভর করে।', V(0, 2.2, 0));
  const plate = textPlate(text, 2.2, 0.8);
  plate.position.set(0, YOKE + 0.75, 0);
  g.add(plate);
}

const STEP_HZ = 0.8;
function stepClock(s) {
  const t = s.e * STEP_HZ;
  const n = Math.floor(t);
  const f = Math.min(1, (t - n) * 2.4);
  return { n, ease: f * f * (3 - 2 * f) };
}

/** Steppers, switched reluctance and BLDC: poles switched in sequence by electronics. */
function switched(m, o) {
  const type = o.variant;
  const names = ['A', 'B', 'C', 'D'];
  const colors = [PHASE.R, PHASE.Y, PHASE.B, PHASE.AUX];
  const phases = type === 'srm' || type === 'vr' ? 4 : type === 'bldc' ? 3 : 2;
  const count = type === 'bldc' ? 6 : type === 'pmstep' ? 4 : 8;
  const stator = salientStator(m, {
    count,
    teeth: type === 'hybrid' ? 5 : 0,
    poleArc: type === 'bldc' ? 0.78 : 0.45,
    colorOf: (i) => colors[i % phases],
  });
  const spin = R.shaftAssembly(m, { bearingZ: 1.72 });
  if (type === 'srm' || type === 'vr') R.toothRotor(m, spin, { teeth: 6 });
  else if (type === 'hybrid') R.hybridRotor(m, spin, {});
  else if (type === 'pmstep') R.magnetCylinder(m, spin, { poles: 2, radius: BORE - 0.05 });
  else R.pmRotor(m, spin, { poles: 4, radius: BORE - 0.04 });
  const arrows = fieldArrows(m, BORE - 0.01, LEN * 0.42 + 0.1);
  const pitch = TAU / count;

  m.onUpdate((s) => {
    const level = new Array(count).fill(0);
    let dir = null;
    let out = [];
    if (type === 'bldc') {
      // Six-step: the stator field jumps 60° electrical and stays about 90° ahead of the rotor.
      const elec = s.rotor * 2;
      const sector = Math.floor(elec / (Math.PI / 3));
      const psi = (sector + 0.5) * (Math.PI / 3) + Math.PI / 2;
      const i = [0, 1, 2].map((k) => {
        const c = cos(psi - (k * TAU) / 3);
        return Math.abs(c) < 0.3 ? 0 : Math.sign(c);
      });
      for (let k = 0; k < count; k++) level[k] = i[k % 3];
      dir = psi / 2;
      spin.rotation.z = s.rotor;
      out = i.map((v, k) => ({ label: `i${'UVW'[k]}`, color: colors[k], v: v * 0.8 }));
    } else {
      const { n, ease } = stepClock(s);
      if (type === 'srm' || type === 'vr') {
        // 8/6: each phase pulls the nearest tooth 15°, opposite to the firing order.
        const ph = ((n % 4) + 4) % 4;
        level[ph] = 1;
        level[ph + 4] = -1;
        dir = ph * pitch;
        spin.rotation.z = -15 * DEG * (n - 1 + ease);
      } else {
        const seq = [[1, 0], [0, 1], [-1, 0], [0, -1]][((n % 4) + 4) % 4];
        for (let k = 0; k < count; k++) {
          const sign = k % 4 < 2 ? 1 : -1;
          level[k] = seq[k % 2] * sign;
        }
        dir = ((n % 4) * Math.PI) / 2;
        spin.rotation.z = (type === 'hybrid' ? 1.8 * DEG : 90 * DEG) * (n - 1 + ease);
      }
      out = Array.from({ length: phases }, (_, k) => ({
        label: `phase ${names[k]}`,
        color: colors[k],
        v: (type === 'srm' || type === 'vr' ? level[k] : [[1, 0], [0, 1], [-1, 0], [0, -1]][((n % 4) + 4) % 4][k]) * 0.8,
      }));
    }
    lightPoles(stator.poles, (i) => level[i]);
    arrows.set((a) => {
      const k = Math.round(a / pitch);
      const off = Math.abs(a - k * pitch);
      return off < pitch * 0.3 ? level[((k % count) + count) % count] : 0;
    }, dir, type === 'hybrid' ? 0.6 : 1);
    return out;
  });
  driver(m, type === 'bldc' ? 'BLDC ESC' : type === 'srm' ? 'SRM CONVERTER' : 'STEPPER DRIVER');
}

export function driver(m, label) {
  const g = m.part('driver', 'ইলেকট্রনিক ড্রাইভার', 'Electronic driver', 'মাইক্রোকন্ট্রোলার আর MOSFET/IGBT সুইচ ঠিক সময়ে ঠিক কয়েলে কারেন্ট দেয়। ড্রাইভার ছাড়া এই মোটর ঘোরে না।', V(4.2, 0, 0));
  box(1.5, 0.08, 2.0, M.plastic('#14532d'), V(3.2, -1.7, 0), g);
  for (let i = 0; i < 6; i++) {
    const x = 2.85 + (i % 2) * 0.55;
    const z = -0.65 + Math.floor(i / 2) * 0.5;
    box(0.3, 0.14, 0.32, M.plastic(), V(x, -1.58, z), g);
    box(0.3, 0.04, 0.14, M.steel(), V(x, -1.58, z - 0.22), g);
  }
  cyl(0.15, 0.4, M.alu(), V(3.7, -1.45, 0.75), g, 24).rotation.x = Math.PI / 2;
  const t = textPlate([label], 1.3, 0.28);
  t.rotation.x = -Math.PI / 2;
  t.position.set(3.2, -1.65, 0.82);
  g.add(t);
  for (const [i, c] of [PHASE.R, PHASE.Y, PHASE.B].entries()) {
    tube([V(2.5, -1.65, -0.4 + i * 0.3), V(2.0, -1.9, -0.3 + i * 0.2), V(1.5, -1.3, -0.2 + i * 0.15)], 0.03, M.winding(c), g, false, 20);
  }
}

export function radial(o) {
  const m = new Model();
  let spin = null;
  if (o.drive === 'three') spin = rotatingField(m, o);
  else if (o.drive === 'single') singlePhase(m, o);
  else if (o.drive === 'brushed') brushed(m, o);
  else switched(m, o);
  if (o.body === 'tefc') {
    spin ||= m.group.children.find((c) => c.isGroup && c.children.some((x) => x.name === 'shaft'));
    tefc(m, { spin, plate: o.plate || ['3~ INDUCTION MOTOR', '5.5 kW   400 V Δ/Y', '11 A   50 Hz   4 POLE', '1440 rpm   IP55   CL.F'] });
  } else {
    openFrame(m);
  }
  if (o.servo) encoder(m);
  return m;
}

function encoder(m) {
  const g = m.part('encoder', 'এনকোডার', 'Encoder (feedback)', 'শ্যাফটের অবস্থান ও গতি মেপে ড্রাইভে ফেরত পাঠায়। এই ফিডব্যাকই মোটরকে servo বানায়।', V(0, 0, -5));
  const disc = new THREE.Group();
  disc.position.z = -2.6;
  g.add(disc);
  ring(0.75, 0.2, 0.04, M.dark(), null, disc);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    box(0.14, 0.035, 0.05, M.alu(), V(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0), disc).rotation.z = a;
  }
  box(0.3, 0.45, 0.3, M.plastic('#14532d'), V(0, 0.8, -2.6), g);
  m.onUpdate((s) => {
    disc.rotation.z = s.rotor;
    return [{ label: 'encoder A', color: PHASE.AUX, v: Math.sign(Math.sin(s.rotor * 12)) * 0.45 }];
  });
}

export { mesh, NORTH, SOUTH };
