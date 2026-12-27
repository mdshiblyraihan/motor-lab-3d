// Shared materials and geometry. Every motor is drawn from code; the shaft is the Z axis.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;

export const PHASE = { R: '#e5484d', Y: '#f2b705', B: '#2f6fed', A: '#8b5cf6', AUX: '#12a594' };
export const NORTH = '#e5484d';
export const SOUTH = '#2f6fed';

// Three ways to open a motor: a quarter removed towards the camera, or a slice across the shaft.
export const SECT = 0.6;
export const quarter = [new THREE.Plane(V(1, 0, 0), 9), new THREE.Plane(V(0, -1, 0), 9)];
const slice = [new THREE.Plane(V(0, 0, -1), SECT)];
const sectionOn = { value: 0 };
export const look = { live: false, enamel: '#17507a', section: '#c23b2a' };

/** 0 = closed, 1 = the whole quarter is gone. */
export function setQuarter(t) {
  quarter.forEach((p) => (p.constant = (1 - t) * 3.4));
}

let grain = null;
function castGrain() {
  if (grain) return grain;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const d = x.createImageData(256, 256);
  let seed = 7;
  for (let i = 0; i < d.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 110 + (seed % 60);
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  grain = new THREE.CanvasTexture(c);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(1.5, 1.5);
  grain.userData.shared = true;
  return grain;
}

/**
 * phase: the teaching colour used in the principle view; color is the real one.
 * section: colour of the cut face. A clipped solid shows its inner back faces, and
 * painting those flat makes it read as solid metal that was sawn through.
 */
export function mat(color, { metal = 0.6, rough = 0.42, cut = false, opacity = 1, coat = 0, cast = false, phase = null, section = null, solid = true, noClip = false } = {}) {
  const Type = coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Type({ color, metalness: metal, roughness: rough, side: THREE.DoubleSide, transparent: opacity < 1, opacity });
  if (coat) {
    m.clearcoat = coat;
    m.clearcoatRoughness = 0.28;
  }
  if (cast) {
    m.bumpMap = castGrain();
    m.bumpScale = 0.6;
  }
  m.clipShadows = true;
  const face = new THREE.Color(section || color);
  Object.assign(m.userData, { real: color, phase, cut, noClip, face, section: { value: face.clone() } });
  if (solid) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSection = m.userData.section;
      sh.uniforms.uSectionOn = sectionOn;
      sh.fragmentShader = `uniform vec3 uSection;\nuniform float uSectionOn;\n${sh.fragmentShader.replace('#include <opaque_fragment>',
        'if (uSectionOn > 0.5 && !gl_FrontFacing) outgoingLight = uSection;\n#include <opaque_fragment>')}`;
    };
    m.customProgramCacheKey = () => 'section';
  }
  return m;
}

/** mode: 'solid', 'quarter' or 'slice'. live switches real colours to teaching colours. */
export function applyLook(root, mode, live) {
  look.live = live;
  sectionOn.value = mode === 'solid' ? 0 : 1;
  root.traverse((o) => {
    if (o.userData.liveOnly) o.visible = live && (mode === 'slice' || !o.userData.sliceOnly);
    const m = o.material;
    if (!m || !m.userData.section) return;
    const u = m.userData;
    m.clippingPlanes = mode === 'quarter' && u.cut ? quarter : mode === 'slice' && !u.noClip ? slice : null;
    m.clipIntersection = mode === 'quarter';
    m.color.set(live && u.phase ? u.phase : u.real);
    u.section.value.copy(live && u.phase ? new THREE.Color(u.phase) : u.face);
    if (m.emissive) m.emissiveIntensity = 0;
  });
}

const cast = (cut = true) => mat(look.enamel, { metal: 0.05, rough: 0.52, coat: 0.55, cast: true, cut, section: look.section });
export const M = {
  frame: (cut) => cast(cut),
  cover: (cut) => cast(cut),
  sheet: (cut = true) => mat(look.enamel, { metal: 0.1, rough: 0.36, coat: 0.8, cut, section: look.section }),
  lam: () => mat('#9aa1a8', { metal: 0.85, rough: 0.42, cut: true, section: '#b9c0c6' }),
  rotorLam: () => mat('#adb3b9', { metal: 0.85, rough: 0.38, section: '#c6ccd1' }),
  steel: () => mat('#d3d7db', { metal: 1, rough: 0.2, section: '#dfe3e6' }),
  zinc: (cut = false) => mat('#c4c6c0', { metal: 0.9, rough: 0.34, cut }),
  shaft: () => mat('#d6dade', { metal: 1, rough: 0.17, noClip: true }),
  dark: () => mat('#33383e', { metal: 0.6, rough: 0.5 }),
  alu: (cut = false) => mat('#dcdfe2', { metal: 0.9, rough: 0.36, cut, section: cut ? look.section : '#e6e9eb' }),
  copper: () => mat('#b8683a', { metal: 1, rough: 0.27, section: '#d18a5c' }),
  brass: () => mat('#cfa64a', { metal: 1, rough: 0.27 }),
  carbon: () => mat('#1d2024', { metal: 0.1, rough: 0.85 }),
  plastic: (c = '#1d2024') => mat(c, { metal: 0, rough: 0.55 }),
  insul: () => mat('#f0e6c8', { metal: 0, rough: 0.8, cut: true }),
  north: () => mat('#b9bdc2', { metal: 0.95, rough: 0.3, phase: NORTH }),
  south: () => mat('#a9adb3', { metal: 0.95, rough: 0.3, phase: SOUTH }),
  // Enamelled copper in real life, phase colour in the principle view.
  winding: (c) => mat('#ad6035', { metal: 0.95, rough: 0.3, phase: c, section: '#d18a5c' }),
  cable: (c) => mat(c, { metal: 0, rough: 0.5 }),
};

/** Make a conductor light up in the principle view. level runs -1..1. */
export function glow(material, level, color) {
  if (!look.live) return;
  const k = Math.min(1, Math.abs(level));
  const c = color || material.userData.phase || material.color;
  material.emissive.set(c);
  material.emissiveIntensity = k * 0.55;
  material.userData.section?.value.set(c).multiplyScalar(0.28 + 0.9 * k);
}

/** Point every triangle outwards, so back faces really are the inside. */
export function outward(g) {
  const p = g.attributes.position;
  const ix = g.index;
  const n = ix ? ix.count : p.count;
  const at = (i) => (ix ? ix.getX(i) : i);
  const [a, b, c] = [V(), V(), V()];
  let vol = 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, at(i));
    b.fromBufferAttribute(p, at(i + 1));
    c.fromBufferAttribute(p, at(i + 2));
    vol += a.dot(b.cross(c));
  }
  if (vol < 0 && ix) {
    for (let i = 0; i < n; i += 3) {
      const t = ix.getX(i);
      ix.setX(i, ix.getX(i + 2));
      ix.setX(i + 2, t);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Turn a closed [radius, z] outline round the shaft, with every corner filleted. */
export function lathe(points, material, parent, fillet = 0.05, seg = 96) {
  const pts = [];
  const n = points.length;
  const vec = points.map(([r, z]) => new THREE.Vector2(r, z));
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2] = [vec[(i + n - 1) % n], vec[i], vec[(i + 1) % n]];
    const r = Math.min(fillet, p1.distanceTo(p0) * 0.45, p1.distanceTo(p2) * 0.45);
    const s0 = p1.clone().add(p0.clone().sub(p1).setLength(r));
    const s1 = p1.clone().add(p2.clone().sub(p1).setLength(r));
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      pts.push(new THREE.Vector2(
        (1 - t) ** 2 * s0.x + 2 * t * (1 - t) * p1.x + t * t * s1.x,
        (1 - t) ** 2 * s0.y + 2 * t * (1 - t) * p1.y + t * t * s1.y,
      ));
    }
  }
  pts.push(pts[0].clone());
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2);
  return mesh(outward(g), material, null, parent);
}

/** Rounded rectangle outline. */
export function rrect(w, h, r, Type = THREE.Shape) {
  const s = new Type();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function plate(shape, depth, material, pos, parent, bevel = 0.03) {
  return mesh(extrude(shape, depth, bevel), material, pos, parent);
}

export function mesh(geometry, material, pos, parent) {
  const m = new THREE.Mesh(geometry, material);
  if (pos) m.position.copy(pos);
  if (parent) parent.add(m);
  return m;
}

export function box(w, h, d, material, pos, parent) {
  return mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.03, Math.min(w, h, d) * 0.2)), material, pos, parent);
}

/** Cylinder along Z. */
export function cyl(r, len, material, pos, parent, seg = 48, open = false) {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open);
  g.rotateX(Math.PI / 2);
  return mesh(g, material, pos, parent);
}

function extrude(shape, depth, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, curveSegments: 48,
    bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

function circlePath(r, cx = 0, cy = 0, hole = true) {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, TAU, hole);
  return p;
}

/** Thick ring (tube with wall) along Z. */
export function ring(ro, ri, len, material, pos, parent, bevel = 0) {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, TAU, false);
  s.holes.push(circlePath(ri));
  return mesh(extrude(s, len, bevel), material, pos, parent);
}

/** Flat annular sector between angles a0..a1 (radians), extruded along Z. */
export function arc(ro, ri, a0, a1, len, material, parent, bevel = 0.01) {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, a0, a1, false);
  s.absarc(0, 0, ri, a1, a0, true);
  s.closePath();
  return mesh(extrude(s, len, bevel), material, null, parent);
}

export function polar(r, a, z = 0) {
  return V(r * Math.cos(a), r * Math.sin(a), z);
}

/**
 * Outline of a toothed circle. Slots are cut from radius rTooth to rSlot
 * (rSlot > rTooth for a stator bore, rSlot < rTooth for a rotor surface).
 */
export function toothed(rTooth, rSlot, slots, open = 0.5, offset = 0) {
  const pts = [];
  const pitch = TAU / slots;
  for (let i = 0; i < slots; i++) {
    const c = offset + i * pitch;
    const h = (pitch * open) / 2;
    pts.push([rTooth, c - pitch / 2], [rTooth, c - h], [rSlot, c - h], [rSlot, c], [rSlot, c + h], [rTooth, c + h]);
  }
  return pts.map(([r, a]) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)));
}

export function plateShape(outer, inner) {
  const shape = new THREE.Shape(
    Array.isArray(outer) ? outer : new THREE.Path().absarc(0, 0, outer, 0, TAU).getPoints(96),
  );
  if (inner) {
    if (Array.isArray(inner)) shape.holes.push(new THREE.Path(inner.slice().reverse()));
    else shape.holes.push(circlePath(inner));
  }
  return shape;
}

/** A stack of thin laminations, so the core reads as real electrical steel. */
export function laminations(shape, length, material, parent, count = 30) {
  const pitch = length / count;
  const g = new THREE.ExtrudeGeometry(shape, { depth: pitch * 0.9, bevelEnabled: false, curveSegments: 48 });
  const inst = new THREE.InstancedMesh(g, material, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) inst.setMatrixAt(i, m.makeTranslation(0, 0, -length / 2 + i * pitch));
  parent.add(inst);
  return inst;
}

export function tube(points, radius, material, parent, closed = true, segments = 90, sides = 8, tension = 0.15) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', tension);
  return mesh(new THREE.TubeGeometry(curve, segments, radius, sides, closed), material, null, parent);
}

/**
 * One stator or rotor coil laid in two slots at angles a1 and a2 (radius r),
 * joined by end windings that stick out past the core.
 */
export function slotCoil(r, a1, a2, halfLen, bulge, material, parent, wire = 0.035, endR = r) {
  let span = a2 - a1;
  while (span <= 0) span += TAU;
  const at = (rr, a, z) => polar(rr, a, z);
  const pts = [at(r, a1, -halfLen), at(r, a1, 0), at(r, a1, halfLen)];
  for (const f of [0.12, 0.5, 0.88]) pts.push(at(endR, a1 + span * f, halfLen + bulge * (f === 0.5 ? 1 : 0.65)));
  pts.push(at(r, a2, halfLen), at(r, a2, 0), at(r, a2, -halfLen));
  for (const f of [0.88, 0.5, 0.12]) pts.push(at(endR, a1 + span * f, -halfLen - bulge * (f === 0.5 ? 1 : 0.65)));
  const g = new THREE.Group();
  parent.add(g);
  // A packed bundle: two wires across the slot, four deep.
  const w = wire * 0.72;
  for (const across of [-1, 1]) {
    for (const deep of [-1.5, -0.5, 0.5, 1.5]) {
      tube(pts.map((p) => {
        const rr = Math.hypot(p.x, p.y);
        const a = Math.atan2(p.y, p.x) + (across * w) / rr;
        const out = Math.sign(p.z) * Math.max(0, Math.abs(p.z) - halfLen);
        return polar(rr + deep * w * 2, a, p.z + Math.sign(out) * (across + deep) * w * 0.8);
      }), w, material, g, true, 72, 6);
    }
  }
  return g;
}

/** Turns wound round a radial tooth that points at angle a, between radius r0 and r1. */
export function toothCoil(a, r0, r1, width, length, material, parent, turns = 5, layers = 1) {
  const g = new THREE.Group();
  const wire = Math.min((r1 - r0) / (turns * 2), 0.06);
  for (let n = 0; n < layers; n++) {
    for (let i = 0; i < turns; i++) {
      const r = r0 + ((i + 0.5) / turns) * (r1 - r0);
      const grow = wire * (1 + n * 1.9);
      const w = width / 2 + grow;
      const l = length / 2 + grow;
      const c = Math.min(w, l) * 0.35;
      const p = [V(r, -w, -l + c), V(r, -w, l - c), V(r, -w + c, l), V(r, w - c, l), V(r, w, l - c), V(r, w, -l + c), V(r, w - c, -l), V(r, -w + c, -l)];
      tube(p, wire, material, g, true, 56, 6);
    }
  }
  g.rotation.z = a;
  parent.add(g);
  return g;
}

/** Ball bearing on the shaft. Returns the group; userData.spin holds the rolling set. */
export function bearing(rShaft, rOuter, width, parent, z) {
  const g = new THREE.Group();
  g.position.z = z;
  const t = (rOuter - rShaft) * 0.24;
  ring(rOuter, rOuter - t, width, M.steel(), null, g, 0.015);
  ring(rShaft + t, rShaft, width, M.steel(), null, g, 0.015);
  const mid = (rOuter + rShaft) / 2;
  const rb = (rOuter - rShaft) / 2 - t * 0.75;
  const balls = new THREE.Group();
  const count = 9;
  for (let i = 0; i < count; i++) {
    mesh(new THREE.SphereGeometry(rb, 24, 16), M.steel(), polar(mid, (i / count) * TAU), balls);
  }
  const cage = mesh(new THREE.TorusGeometry(mid, rb * 0.22, 8, 64), M.brass(), null, balls);
  cage.position.z = width * 0.24;
  g.add(balls);
  g.userData.spin = balls;
  parent.add(g);
  return g;
}

export function dispose(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    list.forEach((m) => {
      if (m.map && !m.map.userData.shared) m.map.dispose();
      m.dispose();
    });
  });
}

/** Small text plate drawn on a canvas. */
export function textPlate(lines, w, h, bg = '#d9dde1', fg = '#14181d') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const step = c.height / (lines.length + 0.4);
  lines.forEach((l, i) => {
    x.font = `${i ? 500 : 700} ${Math.round(step * 0.62)}px Manrope, "Hind Siliguri", sans-serif`;
    x.fillText(l, c.width / 2, step * (i + 0.7), c.width - 30);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

/**
 * A motor under construction: named parts that can be picked, pulled apart
 * along `explode`, and put together one by one in the order they were added.
 */
export class Model {
  constructor() {
    this.group = new THREE.Group();
    this.parts = [];
    this.updaters = [];
  }

  part(id, bn, en, info, explode = V(), parent = this.group) {
    const g = new THREE.Group();
    g.name = id;
    g.userData = { part: true, bn, en, info, explode };
    parent.add(g);
    this.parts.push(g);
    return g;
  }

  onUpdate(fn) {
    this.updaters.push(fn);
  }

  update(state) {
    const signals = [];
    this.updaters.forEach((fn) => signals.push(...(fn(state) || [])));
    return signals;
  }
}

const flat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide });

/**
 * Flux lines of a p-pole-pair field, drawn on the slice across the motor.
 * They are contours of the vector potential A = g(r)·sin(pθ): rising through the
 * rotor, falling to zero at the outer edge of the yoke. A rotating field turns as
 * one rigid picture, so the drawing is built once and simply rotated.
 */
export function fieldLines(model, bore, yoke, p) {
  const g = new THREE.Group();
  g.name = 'field';
  g.userData = { liveOnly: true, sliceOnly: true };
  g.position.z = SECT + 0.015;
  model.group.add(g);
  const ink = flat('#0f1b2d', 0.85);
  const blue = flat(SOUTH, 0.95);
  const red = flat(NORTH, 0.95);
  const half = Math.PI / p;
  for (let j = 0; j < 2 * p; j++) {
    for (const c of [0.1, 0.3, 0.52, 0.76]) {
      const r1 = bore * c ** (1 / p);
      const r2 = yoke - (yoke - bore) * c;
      const go = [];
      for (let k = 0; k <= 48; k++) {
        const r = r1 + (r2 - r1) * (0.5 - Math.cos((k / 48) * Math.PI) / 2);
        const q = r < bore ? (r / bore) ** p : (yoke - r) / (yoke - bore);
        go.push([r, Math.asin(Math.min(1, c / Math.max(q, c))) / p]);
      }
      const pts = [...go.map(([r, a]) => polar(r, a + j * half)), ...go.slice(1, -1).reverse().map(([r, a]) => polar(r, half - a + j * half))];
      tube(pts, 0.011, ink, g, true, 180, 5);
      // Arrow heads where the line crosses the air gap.
      const at = Math.asin(c) / p;
      for (const [a, sign] of [[at, 1], [half - at, -1]]) {
        const out = sign * (j % 2 ? -1 : 1);
        const s = new THREE.Shape([new THREE.Vector2(0.075, 0), new THREE.Vector2(-0.055, 0.05), new THREE.Vector2(-0.055, -0.05)]);
        const h = mesh(new THREE.ShapeGeometry(s), ink, polar(bore * 0.93, a + j * half, 0.004), g);
        h.rotation.z = a + j * half + (out > 0 ? 0 : Math.PI);
      }
    }
    // Flux leaves the stator at its N pole and comes back at its S pole.
    const pole = new THREE.RingGeometry(yoke + 0.05, yoke + 0.14, 48, 1, (j - 0.42) * half, half * 0.84);
    mesh(pole, j % 2 ? red : blue, null, g);
  }
  const force = new THREE.Group();
  force.name = 'force';
  force.position.z = SECT + 0.03;
  model.group.add(force);
  force.visible = false;
  const amber = flat('#0b7a55');
  for (let j = 0; j < 2 * p; j++) {
    const s = new THREE.Shape();
    const [r, w, a0, a1] = [bore * 0.66, 0.045, -0.3, 0.16];
    s.absarc(0, 0, r + w, a0, a1, false);
    s.lineTo((r + w * 3) * Math.cos(a1), (r + w * 3) * Math.sin(a1));
    s.lineTo(r * Math.cos(a1 + 0.24), r * Math.sin(a1 + 0.24));
    s.lineTo((r - w * 3) * Math.cos(a1), (r - w * 3) * Math.sin(a1));
    s.absarc(0, 0, r - w, a1, a0, true);
    mesh(new THREE.ShapeGeometry(s, 24), amber, null, force).rotation.z = j * half;
  }
  return {
    /** dir: angle where the flux points outwards. strength 0..1. */
    set(dir, strength = 1, turn = 1) {
      g.rotation.z = dir;
      ink.opacity = 0.85 * strength;
      red.opacity = blue.opacity = 0.95 * strength;
      force.rotation.z = dir;
      force.scale.y = 1;
      force.children.forEach((c, j) => {
        c.scale.y = turn;
        c.rotation.z = j * half;
      });
    },
  };
}

let marks = null;
/** Dot = current towards you, cross = away from you. */
export function currentMark(kind) {
  if (!marks) {
    marks = ['dot', 'cross'].map((k) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      x.beginPath();
      x.arc(32, 32, 27, 0, TAU);
      x.fillStyle = '#fff';
      x.fill();
      x.lineWidth = 6;
      x.strokeStyle = '#0f1b2d';
      x.stroke();
      x.beginPath();
      if (k === 'dot') {
        x.arc(32, 32, 9, 0, TAU);
        x.fillStyle = '#0f1b2d';
        x.fill();
      } else {
        x.moveTo(19, 19);
        x.lineTo(45, 45);
        x.moveTo(45, 19);
        x.lineTo(19, 45);
        x.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.userData.shared = true;
      return t;
    });
  }
  return marks[kind === 'dot' ? 0 : 1];
}

export function markMaterial() {
  return new THREE.MeshBasicMaterial({ map: currentMark('dot'), transparent: true });
}
/** current > 0 comes out of the picture. */
export function setMark(material, current) {
  material.map = currentMark(current >= 0 ? 'dot' : 'cross');
  material.opacity = Math.min(1, Math.abs(current) * 1.6);
}
export function markDisc(material, r, a, size, parent) {
  const d = mesh(new THREE.CircleGeometry(size, 24), material, polar(r, a, SECT + 0.02), parent);
  d.userData = { liveOnly: true, sliceOnly: true };
  return d;
}
