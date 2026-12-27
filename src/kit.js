// Shared materials and geometry. Every motor is drawn from code; the shaft is the Z axis.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;

export const PHASE = { R: '#e5484d', Y: '#f2b705', B: '#2f6fed', A: '#8b5cf6', AUX: '#12a594' };
export const NORTH = '#e5484d';
export const SOUTH = '#2f6fed';

// Quarter cutaway: a fragment goes only when it is past both planes.
export const cutPlanes = [new THREE.Plane(V(-1, 0, 0), 1e6), new THREE.Plane(V(0, -1, 0), 1e6)];
export function setCut(on) {
  cutPlanes.forEach((p) => (p.constant = on ? 0 : 1e6));
}

export function mat(color, { metal = 0.6, rough = 0.42, cut = false, opacity = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough, side: THREE.DoubleSide,
    transparent: opacity < 1, opacity,
  });
  if (cut) {
    m.clippingPlanes = cutPlanes;
    m.clipIntersection = true;
  }
  return m;
}

export const M = {
  frame: () => mat('#2d6a8f', { metal: 0.35, rough: 0.5, cut: true }),
  cover: () => mat('#35789f', { metal: 0.35, rough: 0.5, cut: true }),
  lam: () => mat('#8d949c', { metal: 0.75, rough: 0.45, cut: true }),
  rotorLam: () => mat('#a7adb4', { metal: 0.75, rough: 0.4 }),
  steel: () => mat('#c9ced3', { metal: 0.9, rough: 0.25 }),
  dark: () => mat('#3a3f45', { metal: 0.5, rough: 0.55 }),
  alu: () => mat('#d8dbde', { metal: 0.8, rough: 0.35 }),
  copper: () => mat('#c8772f', { metal: 0.85, rough: 0.3 }),
  brass: () => mat('#c9a24b', { metal: 0.85, rough: 0.32 }),
  carbon: () => mat('#22252a', { metal: 0.2, rough: 0.8 }),
  plastic: (c = '#1f2328') => mat(c, { metal: 0.05, rough: 0.6 }),
  insul: () => mat('#e9dcae', { metal: 0, rough: 0.8, cut: true }),
  north: () => mat(NORTH, { metal: 0.3, rough: 0.45 }),
  south: () => mat(SOUTH, { metal: 0.3, rough: 0.45 }),
  winding: (c) => mat(c, { metal: 0.45, rough: 0.35 }),
};

/** Make a coil or bar light up. level runs 0..1, sign flips to the second colour. */
export function glow(material, level, color) {
  material.emissive.set(color || material.color);
  material.emissiveIntensity = Math.min(1, Math.abs(level)) * 0.85;
}

export function mesh(geometry, material, pos, parent) {
  const m = new THREE.Mesh(geometry, material);
  if (pos) m.position.copy(pos);
  if (parent) parent.add(m);
  return m;
}

export function box(w, h, d, material, pos, parent) {
  return mesh(new THREE.BoxGeometry(w, h, d), material, pos, parent);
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
  const g = new THREE.ExtrudeGeometry(shape, { depth: pitch * 0.86, bevelEnabled: false, curveSegments: 48 });
  const inst = new THREE.InstancedMesh(g, material, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) inst.setMatrixAt(i, m.makeTranslation(0, 0, -length / 2 + i * pitch));
  parent.add(inst);
  return inst;
}

export function tube(points, radius, material, parent, closed = true, segments = 90) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.15);
  return mesh(new THREE.TubeGeometry(curve, segments, radius, 8, closed), material, null, parent);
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
  // Three parallel strands read as a bundle of turns.
  for (const d of [-1, 0, 1]) {
    const k = 1 + (d * wire * 1.7) / r;
    tube(pts.map((p) => V(p.x * k, p.y * k, p.z + d * wire * 0.4)), wire * 0.62, material, g);
  }
  return g;
}

/** Turns wound round a radial tooth that points at angle a, between radius r0 and r1. */
export function toothCoil(a, r0, r1, width, length, material, parent, turns = 5) {
  const g = new THREE.Group();
  const wire = Math.min((r1 - r0) / (turns * 2), 0.06);
  for (let i = 0; i < turns; i++) {
    const r = r0 + ((i + 0.5) / turns) * (r1 - r0);
    const w = width / 2 + wire;
    const l = length / 2 + wire;
    const p = [
      V(r, -w, -l * 0.8), V(r, -w, l * 0.8), V(r, -w * 0.6, l), V(r, w * 0.6, l),
      V(r, w, l * 0.8), V(r, w, -l * 0.8), V(r, w * 0.6, -l), V(r, -w * 0.6, -l),
    ];
    tube(p, wire, material, g, true, 48);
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
      m.map?.dispose();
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

/** Arrows round the air gap showing where the field points and how strong it is. */
export function fieldArrows(model, radius, z, count = 24) {
  const g = new THREE.Group();
  g.name = 'field';
  model.group.add(g);
  const arrows = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const h = new THREE.ArrowHelper(polar(1, a), polar(radius, a, z), 0.3, NORTH, 0.11, 0.08);
    for (const o of [h.line, h.cone]) {
      o.material.depthTest = false;
      o.renderOrder = 10;
    }
    g.add(h);
    arrows.push({ h, a });
  }
  const main = new THREE.ArrowHelper(V(1, 0, 0), V(0, 0, z), radius, '#111827', 0.24, 0.16);
  for (const o of [main.line, main.cone]) {
    o.material.depthTest = false;
    o.renderOrder = 11;
  }
  g.add(main);
  return {
    /** b(a) gives the radial flux density (-1..1) at angle a; dir is the resultant angle. */
    set(b, dir, strength = 1) {
      for (const { h, a } of arrows) {
        const v = b(a);
        h.visible = Math.abs(v) > 0.08;
        if (!h.visible) continue;
        const len = 0.42 * Math.abs(v);
        const out = polar(1, a);
        h.setDirection(v > 0 ? out : out.clone().negate());
        h.position.copy(polar(v > 0 ? radius - len / 2 : radius + len / 2, a, z));
        h.setLength(len, len * 0.42, len * 0.3);
        h.setColor(v > 0 ? NORTH : SOUTH);
      }
      main.visible = dir !== null && strength > 0.05;
      if (main.visible) {
        const d = polar(1, dir);
        const len = radius * 1.5 * strength;
        main.setDirection(d);
        main.position.copy(d.clone().multiplyScalar(-len / 2)).setZ(z);
        main.setLength(len, 0.24, 0.16);
      }
    },
  };
}
