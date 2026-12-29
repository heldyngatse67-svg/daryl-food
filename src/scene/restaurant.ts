/** The DARYL'S FOOD building: everything is procedural geometry batched per material. */
import { Geo, empty, append, box, cylinder, ellipsoid, lathe, torus, tube, surface } from '../engine/geometry';
import { trs, V3, M4, mul, rng } from '../engine/math';
import { Material, Node, Scene, Light } from '../engine/renderer';
import { foodNodes } from './food';
import { tableSpots } from '../data/tables';

export interface Table { id: string; seats: number; pos: V3; kind: 'table' | 'booth'; min: V3; max: V3 }
export interface Restaurant { scene: Scene; tables: Table[]; glows: Node[]; doors: (open: number) => void; signNodes: Node[]; dancerNodes: Node[]; animateDancer: (time: number) => void; obstacles: [number, number, number, number][] }

const M: Record<string, Material> = {
  floor: { map: 'floor', tile: 0.45, rough: 0.2, reflect: 0.55 }, asphalt: { map: 'asphalt', tile: 0.4, rough: 0.55 },
  wall: { map: 'plaster', tile: 0.35, rough: 0.9 }, brick: { map: 'brick', tile: 0.8, rough: 0.8 }, ceiling: { color: '#141211', rough: 0.95, cast: false },
  wood: { map: 'wood', tile: 0.7, rough: 0.35 }, leather: { map: 'leather', tile: 1.4, rough: 0.32 }, marble: { map: 'marble', tile: 0.5, rough: 0.12 },
  black: { color: '#161413', rough: 0.35, metal: 0.4 }, steel: { color: '#c9ccce', rough: 0.24, metal: 0.95 }, brass: { color: '#d99a4e', rough: 0.22, metal: 0.95 },
  orange: { color: '#f2761b', rough: 0.35 }, red: { color: '#b72a1d', rough: 0.3 }, cream: { color: '#f3e5c8', rough: 0.6 }, leaf: { color: '#2e6b2a', rough: 0.45 },
  pot: { color: '#37302b', rough: 0.6 }, soil: { color: '#1d130c', rough: 1 }, tile: { color: '#e9ddc6', rough: 0.14 },
  neon: { color: '#ff6408', emissive: 2.3, cast: false }, neonRed: { color: '#ff2412', emissive: 2.8, cast: false }, neonCream: { color: '#ffe9bd', emissive: 2.4, cast: false },
  skin: { color: '#8a5638', rough: 0.6 },
  bulb: { color: '#ffd39a', emissive: 4, cast: false }, screen: { color: '#ffb057', emissive: 0.55 }, fire: { color: '#ff5a10', emissive: 4, cast: false },
  glass: { color: '#a9c4cc', rough: 0.04, alpha: 0.13, cast: false },
};

/* ---------- 3D lettering: neon tube strokes on a 2 x 3 grid ---------- */
type Stroke = [number, number][];
const GLYPHS: Record<string, { w: number; s: Stroke[] }> = {
  D: { w: 2, s: [[[0, 0], [0, 3], [1.2, 3], [2, 2.3], [2, 0.7], [1.2, 0], [0, 0]]] },
  A: { w: 2, s: [[[0, 0], [0, 2], [1, 3], [2, 2], [2, 0]], [[0, 1.2], [2, 1.2]]] },
  R: { w: 2, s: [[[0, 0], [0, 3], [1.5, 3], [2, 2.5], [2, 1.9], [1.5, 1.4], [0, 1.4]], [[1, 1.4], [2, 0]]] },
  Y: { w: 2, s: [[[0, 3], [1, 1.6], [2, 3]], [[1, 1.6], [1, 0]]] },
  L: { w: 1.7, s: [[[0, 3], [0, 0], [1.7, 0]]] },
  "'": { w: 0.3, s: [[[0.3, 3], [0, 2.3]]] },
  S: { w: 2, s: [[[2, 2.6], [1.5, 3], [0.5, 3], [0, 2.5], [0, 2], [0.5, 1.55], [1.5, 1.45], [2, 1], [2, 0.5], [1.5, 0], [0.5, 0], [0, 0.4]]] },
  F: { w: 1.8, s: [[[1.8, 3], [0, 3], [0, 0]], [[0, 1.6], [1.4, 1.6]]] },
  O: { w: 2, s: [[[0.6, 0], [1.4, 0], [2, 0.7], [2, 2.3], [1.4, 3], [0.6, 3], [0, 2.3], [0, 0.7], [0.6, 0]]] },
};
export function lettering(text: string, height: number, radius: number): Geo {
  const u = height / 3, gap = 0.75;
  let width = -gap; for (const c of text) width += (GLYPHS[c]?.w ?? 1) + gap;
  let x = -width / 2; const g = empty();
  for (const c of text) {
    const gl = GLYPHS[c];
    if (gl) for (const s of gl.s) append(g, tube(s.map(([a, b]): V3 => [(x + a) * u, b * u, 0]), radius, 8));
    x += (gl?.w ?? 1) + gap;
  }
  return g;
}

function makeDancer(x: number, z: number) {
  const nodes: Node[] = [];
  const part = (geo: Geo, color: string, rough = 0.5) => {
    const node: Node = { geo, mat: { color, rough, cast: false }, model: trs(), visible: false };
    nodes.push(node);
    return node;
  };
  const torso = part(ellipsoid(0.27, 0.37, 0.18), '#e96824', 0.44);
  const waist = part(box(0.34, 0.12, 0.22, 0.045), '#24202a', 0.62);
  const neck = part(cylinder(0.075, 0.075, 0.13, 14), '#89583f', 0.65);
  const head = part(ellipsoid(0.205, 0.225, 0.19, 20), '#89583f', 0.65);
  const hair = part(ellipsoid(0.21, 0.105, 0.195, 20), '#171312', 0.72);
  const nose = part(ellipsoid(0.035, 0.05, 0.04, 12), '#a66d4d', 0.65);
  const eyeL = part(ellipsoid(0.022, 0.024, 0.016, 10), '#171312', 0.7);
  const eyeR = part(ellipsoid(0.022, 0.024, 0.016, 10), '#171312', 0.7);
  const armL = part(cylinder(0.075, 0.068, 0.5, 14), '#e96824', 0.48);
  const armR = part(cylinder(0.075, 0.068, 0.5, 14), '#e96824', 0.48);
  const handL = part(ellipsoid(0.085, 0.085, 0.085, 12), '#89583f', 0.65);
  const handR = part(ellipsoid(0.085, 0.085, 0.085, 12), '#89583f', 0.65);
  const legL = part(cylinder(0.105, 0.09, 0.52, 14), '#25222b', 0.62);
  const legR = part(cylinder(0.105, 0.09, 0.52, 14), '#25222b', 0.62);
  const shoeL = part(box(0.17, 0.11, 0.28, 0.045), '#f3e5c8', 0.34);
  const shoeR = part(box(0.17, 0.11, 0.28, 0.045), '#f3e5c8', 0.34);

  const animate = (time: number) => {
    const beat = time * 3.4;
    const step = Math.sin(beat);
    const bounce = (Math.sin(beat * 2) + 1) * 0.055;
    const sway = Math.sin(beat) * 0.15;
    torso.model = trs([x + sway * 0.25, 1.08 + bounce, z], [0, Math.sin(beat * 0.5) * 0.16, Math.sin(beat * 0.7) * 0.055]);
    waist.model = trs([x + sway * 0.2, 0.79 + bounce * 0.35, z]);
    neck.model = trs([x + sway * 0.3, 1.46 + bounce, z]);
    const hx = x + sway * 0.5;
    head.model = trs([hx, 1.66 + bounce, z], [0, Math.sin(beat * 0.65) * 0.16, 0]);
    hair.model = trs([hx, 1.82 + bounce, z - 0.01], [0, Math.sin(beat * 0.65) * 0.16, 0]);
    nose.model = trs([hx, 1.65 + bounce, z + 0.188]);
    eyeL.model = trs([hx - 0.073, 1.70 + bounce, z + 0.174]);
    eyeR.model = trs([hx + 0.073, 1.70 + bounce, z + 0.174]);
    const arm = (side: number, angle: number, limb: Node, hand: Node) => {
      const sx = x + side * 0.29 + sway * 0.2, sy = 1.22 + bounce;
      limb.model = trs([sx, sy, z], [0, 0, angle]);
      hand.model = trs([sx + Math.sin(angle) * 0.25, sy - Math.cos(angle) * 0.25, z]);
    };
    arm(-1, -0.15 + step * 0.85, armL, handL);
    arm(1, 0.15 - step * 0.85, armR, handR);
    const stride = step * 0.09;
    const legAngleL = step * 0.22, legAngleR = -step * 0.22;
    legL.model = trs([x - 0.13, 0.45 + bounce * 0.2, z + stride], [legAngleL, 0, legAngleL * 0.35]);
    legR.model = trs([x + 0.13, 0.45 + bounce * 0.2, z - stride], [legAngleR, 0, legAngleR * 0.35]);
    shoeL.model = trs([x - 0.13 + Math.sin(legAngleL) * 0.22, 0.11 + bounce * 0.15, z + stride + 0.08], [0, 0, legAngleL * 0.25]);
    shoeR.model = trs([x + 0.13 + Math.sin(legAngleR) * 0.22, 0.11 + bounce * 0.15, z - stride + 0.08], [0, 0, legAngleR * 0.25]);
  };
  animate(0);
  return { nodes, animate };
}

export function buildRestaurant(): Restaurant {
  const batches = new Map<string, Geo>(), extra: Node[] = [], lights: Light[] = [], glows: Node[] = [], tables: Table[] = [], signNodes: Node[] = [];
  const obstacles: [number, number, number, number][] = [];
  let roof = false; // parts that must disappear for the top view
  const add = (mat: string, geo: Geo, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) => {
    const key = roof ? '~' + mat : mat;
    let g = batches.get(key); if (!g) batches.set(key, g = empty());
    append(g, geo, trs(p, r, s));
  };
  const bx = (mat: string, w: number, h: number, d: number, x: number, y: number, z: number, bevel = 0.02, ry = 0) => add(mat, box(w, h, d, bevel), [x, y, z], [0, ry, 0]);
  const solid = (x: number, z: number, w: number, d: number) => obstacles.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  const light = (pos: V3, color: V3, range: number) => lights.push({ pos, color, range });
  const rand = rng(31);

  /* shell */
  bx('floor', 18, 0.2, 18, 0, -0.1, -3, 0);
  bx('asphalt', 40, 0.2, 18, 0, -0.14, 15, 0);
  bx('wall', 0.3, 4.6, 18, -9.15, 2.3, -3, 0); bx('wall', 0.3, 4.6, 18, 9.15, 2.3, -3, 0); bx('brick', 18, 4.6, 0.3, 0, 2.3, -12.15, 0);
  roof = true;
  add('ceiling', box(18.6, 0.2, 18.3, 0), [0, 4.7, -3]);
  for (let z = -6.4; z < 6; z += 3) { bx('wood', 18, 0.22, 0.24, 0, 4.48, z, 0.03); }
  roof = false;
  for (let z = -6; z <= 4.4; z += 0.32) bx('wood', 0.07, 2.9, 0.16, -8.96, 1.55, z, 0.015);
  bx('brick', 0.08, 4.6, 11, 8.98, 2.3, -1, 0);
  for (const x of [-8.98, 8.95]) { bx('neon', 0.03, 0.035, 11, x, 3.35, -1, 0); bx('black', 0.1, 0.16, 17.8, x, 0.08, -3, 0.01); }

  /* facade */
  roof = true;
  for (const s of [-1, 1]) {
    bx('brick', 0.7, 4.8, 0.6, s * 9, 2.4, 6.2, 0.04); bx('brick', 0.6, 4.8, 0.55, s * 1.95, 2.4, 6.2, 0.04);
    bx('black', 6.4, 0.6, 0.45, s * 5.45, 0.3, 6.15, 0.03);
    add('glass', box(6.4, 2.85, 0.03, 0), [s * 5.45, 2.03, 6.15]);
    for (const x of [2.3, 4.4, 6.5, 8.6]) bx('black', 0.08, 2.9, 0.14, s * x, 2.05, 6.15);
    bx('black', 6.5, 0.12, 0.2, s * 5.45, 3.5, 6.15);
    /* lanterns and planters outside */
    bx('brass', 0.18, 0.55, 0.18, s * 1.95, 2.55, 6.62); bx('bulb', 0.12, 0.38, 0.2, s * 1.95, 2.55, 6.62);
    light([s * 2.1, 2.5, 7.2], [2.6, 1.5, 0.7], 6);
    plant(s * 2.85, 7.0, 1.15); light([s * 6, 1.2, 7.4], [1.3, 0.55, 0.2], 4.5);
  }
  bx('black', 18.7, 1.35, 0.55, 0, 4.2, 6.2, 0.05); bx('neonRed', 18.4, 0.04, 0.04, 0, 3.58, 6.51, 0);
  bx('black', 3.5, 0.14, 1.2, 0, 3.42, 6.8, 0.04); bx('neon', 3.4, 0.03, 0.04, 0, 3.4, 7.42, 0);
  add('neonCream', lettering("DARYL'S", 0.62, 0.042), [-1.29, 3.86, 6.54]); add('neon', lettering('FOOD', 0.62, 0.042), [1.96, 3.86, 6.54]);
  bx('black', 0.12, 3.3, 0.2, -1.6, 1.65, 6.15); bx('black', 0.12, 3.3, 0.2, 1.6, 1.65, 6.15); bx('black', 3.3, 0.14, 0.22, 0, 3.3, 6.15);
  bx('wood', 2.6, 0.02, 1.1, 0, 0.0, 7.0, 0.005);

  /* sliding glass doors (dynamic) */
  const leafNodes: { node: Node; side: number }[] = [];
  for (const side of [-1, 1]) {
    const parts: [string, Geo, V3][] = [
      ['glass', box(1.44, 3.0, 0.025, 0), [0, 1.65, 0]], ['black', box(0.07, 3.16, 0.07, 0.01), [-0.73, 1.6, 0]], ['black', box(0.07, 3.16, 0.07, 0.01), [0.73, 1.6, 0]],
      ['black', box(1.5, 0.22, 0.07, 0.01), [0, 0.13, 0]], ['black', box(1.5, 0.09, 0.07, 0.01), [0, 3.17, 0]], ['brass', cylinder(0.025, 0.025, 1.1, 12), [-side * 0.6, 1.45, 0.09]],
    ];
    const by = new Map<string, Geo>();
    for (const [m, g, p] of parts) { if (!by.has(m)) by.set(m, empty()); append(by.get(m)!, g, trs(p)); }
    for (const [m, geo] of by) leafNodes.push({ node: { geo, mat: { ...M[m], cast: false }, model: trs([side * 0.77, 0, 6.14]) }, side });
  }
  leafNodes.forEach(l => (l.node.roof = true));
  extra.push(...leafNodes.map(l => l.node));
  roof = false;
  const doors = (open: number) => leafNodes.forEach(l => (l.node.model = trs([l.side * (0.77 + open * 1.35), 0, 6.14])));

  /* open kitchen */
  for (let i = 0; i < 40; i++) for (let j = 0; j < 9; j++) bx('tile', 0.3, 0.14, 0.02, -6 + i * 0.31 + (j % 2) * 0.15, 0.95 + j * 0.155, -11.98, 0.006);
  for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    bx('steel', 2.6, 0.95, 0.95, x, 0.48, -11.3, 0.04); bx('black', 2.3, 0.05, 0.7, x, 0.98, -11.3);
    for (const dx of [-0.6, 0.6]) { add('steel', torus(0.22, 0.025, 28, 6), [x + dx, 1.03, -11.3]); }
    bx('steel', 2.4, 0.42, 1.0, x, 2.95, -11.45, 0.06); bx('steel', 0.7, 1.4, 0.5, x, 3.85, -11.7); bx('neonCream', 2.0, 0.02, 0.08, x, 2.73, -11.05, 0);
  }
  for (const x of [-4.8, -3.6, 0.8, 2]) add('fire', torus(0.14, 0.018, 24, 6), [x, 1.02, -11.3]);
  for (const x of [-2, 3.6]) { add('steel', lathe([[0, 0], [0.24, 0], [0.26, 0.36], [0.28, 0.37]], 28), [x, 1.0, -11.3]); }
  light([-4.2, 1.6, -10.9], [2.4, 0.9, 0.25], 3.5); light([0, 2.5, -10.2], [4.5, 3.9, 3.2], 6.5); light([4.5, 2.5, -10.2], [3.6, 3.1, 2.5], 5.5); light([-4.5, 2.6, -9.6], [3, 2.6, 2.1], 5);
  /* cooks */
  for (const [x, ry] of [[-2.6, 0.3], [2.7, -0.4]] as const) {
    add('cream', lathe([[0, 0.9], [0.25, 0.92], [0.3, 1.45], [0.22, 1.62], [0, 1.66]], 24), [x, 0, -10.1]);
    add('black', cylinder(0.2, 0.18, 0.95, 16), [x, 0.48, -10.1]); add('red', box(0.4, 0.55, 0.06, 0.02), [x, 1.15, -9.82], [0, ry, 0]);
    add('skin', ellipsoid(0.15, 0.18, 0.15), [x, 1.84, -10.1]); add('cream', cylinder(0.17, 0.14, 0.26, 20), [x, 2.08, -10.1]);
    for (const s of [-1, 1]) add('cream', tube([[x + s * 0.25, 1.52, -10.1], [x + s * 0.38, 1.2, -10.02], [x + s * 0.2, 1.1, -9.72]], 0.075));
  }
  /* pass counter with stools */
  bx('wood', 11, 1.05, 0.8, 0, 0.525, -8.2, 0.05); bx('marble', 11.3, 0.1, 1.1, 0, 1.11, -8.15, 0.03); bx('neon', 10.9, 0.035, 0.035, 0, 0.14, -7.78, 0);
  for (let x = -5.4; x <= 5.4; x += 0.27) bx('black', 0.05, 0.82, 0.04, x, 0.6, -7.79, 0.01);
  solid(0, -10, 12.4, 4.6);
  light([-3, 0.3, -7.4], [1.6, 0.55, 0.12], 2.6); light([3, 0.3, -7.4], [1.6, 0.55, 0.12], 2.6);
  for (const x of [-4.2, -2.6, 2.6, 4.2]) stool(x, -7.15);
  /* menu boards and hanging canopy */
  for (const x of [-7.35, 7.35]) {
    bx('black', 2.5, 1.55, 0.1, x, 2.75, -11.9, 0.03);
    for (let i = 0; i < 6; i++) { bx('screen', 1.25 - (i % 3) * 0.2, 0.06, 0.02, x - 0.42 + (i % 3) * 0.1, 3.25 - i * 0.2, -11.83, 0); bx('screen', 0.36, 0.06, 0.02, x + 0.8, 3.25 - i * 0.2, -11.83, 0); }
  }
  bx('black', 11.3, 0.95, 0.35, 0, 3.78, -8.15, 0.05); bx('neonRed', 11.1, 0.03, 0.03, 0, 3.29, -7.97, 0);
  /* the big illuminated 3D sign */
  const signAt = (mat: string, geo: Geo, p: V3) => { const n: Node = { geo, mat: M[mat], model: trs(p) }; extra.push(n); signNodes.push(n); };
  signAt('neonCream', lettering("DARYL'S", 0.52, 0.04), [-1.08, 3.5, -7.9]); signAt('neon', lettering('FOOD', 0.52, 0.04), [1.64, 3.5, -7.9]);
  light([0, 3.3, -7.2], [3.4, 1.6, 0.6], 5);

  /* reception */
  add('wood', box(2.6, 1.08, 0.85, 0.1), [-6.1, 0.54, 2.9]); add('marble', box(2.85, 0.09, 1.05, 0.03), [-6.1, 1.12, 2.9]);
  for (let x = -7.2; x <= -5; x += 0.17) bx('brass', 0.035, 0.85, 0.03, x, 0.55, 3.34, 0.008);
  bx('black', 0.55, 0.36, 0.05, -6.6, 1.42, 2.75, 0.02); bx('screen', 0.49, 0.3, 0.01, -6.6, 1.42, 2.718, 0); bx('black', 0.1, 0.12, 0.1, -6.6, 1.2, 2.75);
  add('brass', ellipsoid(0.1, 0.07, 0.1), [-5.4, 1.2, 3.05]); plant(-7.9, 3.0, 1.0); solid(-6.1, 2.9, 2.9, 1.2);
  add('neon', lettering('DARYL', 0.2, 0.014), [-6.1, 0.62, 3.39]);
  pendant(-6.1, 2.9, 2.6);

  /* tables */
  for (const { id, x, z, seats } of tableSpots.filter(t => t.kind === 'table')) {
    const w = seats > 4 ? 2.2 : seats > 2 ? 1.35 : 0.9, d = seats > 4 ? 1.1 : seats > 2 ? 1.0 : 0.9;
    add('wood', box(w, 0.08, d, 0.035), [x, 0.77, z]); add('black', cylinder(0.055, 0.055, 0.72, 16), [x, 0.38, z]); add('black', cylinder(0.34, 0.36, 0.04, 28), [x, 0.02, z]);
    const places: [number, number, number][] = seats === 2 ? [[-0.8, 0, Math.PI / 2], [0.8, 0, -Math.PI / 2]]
      : seats === 4 ? [[-0.34, -0.82, 0], [0.34, -0.82, 0], [-0.34, 0.82, Math.PI], [0.34, 0.82, Math.PI]]
      : [[-0.6, -0.87, 0], [0.6, -0.87, 0], [-0.6, 0.87, Math.PI], [0.6, 0.87, Math.PI], [-1.42, 0, Math.PI / 2], [1.42, 0, -Math.PI / 2]];
    places.forEach(([dx, dz, ry]) => chair(x + dx, z + dz, ry));
    setting(x, z);
    pendant(x, z, 2.35 + rand() * 0.15);
    const hw = seats === 2 ? 1.1 : seats === 4 ? 0.8 : 1.7, hd = seats === 2 ? 0.55 : 1.15;
    register(id, seats, x, z, hw, hd, 'table');
    solid(x, z, w + 0.2, d + 0.2);
  }
  /* leather booths */
  for (const { id, x, z } of tableSpots.filter(t => t.kind === 'booth')) {
    for (const s of [-1, 1]) {
      const cz = z + s * 0.95;
      bx('black', 2.2, 0.2, 0.62, x + 0.2, 0.1, cz); add('leather', box(2.3, 0.3, 0.68, 0.13), [x + 0.2, 0.38, cz]);
      for (let i = 0; i < 5; i++) add('leather', box(0.45, 1.0, 0.26, 0.12), [x - 0.7 + i * 0.45, 0.98, cz + s * 0.34]);
      bx('brass', 2.34, 0.05, 0.3, x + 0.2, 1.52, cz + s * 0.34);
    }
    add('marble', box(1.6, 0.07, 0.82, 0.03), [x, 0.78, z]); add('black', cylinder(0.06, 0.06, 0.74, 14), [x + 0.2, 0.38, z]);
    setting(x, z); pendant(x, z, 2.2); register(id, 4, x, z, 1.35, 1.35, 'booth'); solid(x + 0.2, z, 2.5, 2.8);
  }
  /* decor */
  plant(8.3, 4.9, 1.5); plant(-8.3, 4.9, 1.6); plant(8.3, -6.3, 1.5); plant(-8.3, -7.2, 1.7); plant(5.3, 4.9, 1.0);
  bx('wood', 0.35, 1.1, 5.2, 4.55, 0.55, -1.4, 0.04); bx('black', 0.45, 0.08, 5.3, 4.55, 1.13, -1.4);
  for (let z = -3.8; z <= 1.1; z += 0.55) bush(4.55, 1.2, z, 0.3); solid(4.55, -1.4, 0.5, 5.3);
  for (const [z, c] of [[-4.6, 'orange'], [-1.6, 'red'], [1.4, 'cream']] as const) { bx('black', 0.06, 1.5, 1.2, -8.82, 2.3, z); add(c, torus(0.32, 0.09, 40, 10), [-8.76, 2.3, z], [0, 0, Math.PI / 2]); add('brass', ellipsoid(0.04, 0.16, 0.16), [-8.76, 2.3, z]); }
  for (const x of [-6, 0, 6]) light([x, 3.9, 3.6], [1.6, 1.25, 0.95], 6);
  light([-8, 2.8, -2], [2.0, 0.8, 0.25], 5); light([8, 3.2, 3.8], [2.0, 0.8, 0.25], 5);
  /* a real dish on the pass */
  for (const [id, x] of [['daryl-signature', -0.9], ['fries', -0.3], ['cola', 0.25]] as const) {
    const { nodes } = foodNodes(id); const m = trs([x, 1.16, -8.1], [0, 0, 0], 0.19); nodes.forEach(n => (n.model = m)); extra.push(...nodes);
  }
  const dancer = makeDancer(0, 2.55);
  extra.push(...dancer.nodes);

  function register(id: string, seats: number, x: number, z: number, hw: number, hd: number, kind: 'table' | 'booth') {
    tables.push({ id, seats, pos: [x, 0.8, z], kind, min: [x - hw, 0, z - hd], max: [x + hw, 1.3, z + hd] });
    const node: Node = { geo: torus(1, 0.022, 80, 6), mat: { color: '#000000', rough: 1, cast: false }, model: trs([x, 0.04, z], [0, 0, 0], [hw * 1.08, 1, hd * 1.08]), glow: [0, 0, 0] };
    glows.push(node); extra.push(node);
  }
  function chair(x: number, z: number, ry: number) {
    const base = trs([x, 0, z], [0, ry, 0]);
    const part = (mat: string, geo: Geo, p: V3, r: V3 = [0, 0, 0]) => { let g = batches.get(mat); if (!g) batches.set(mat, g = empty()); append(g, geo, mul(base, trs(p, r)) as M4); };
    part('leather', box(0.48, 0.09, 0.46, 0.04), [0, 0.48, 0]); part('leather', box(0.48, 0.32, 0.07, 0.033), [0, 0.86, -0.23], [-0.1, 0, 0]);
    for (const [a, b] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) part('black', cylinder(0.022, 0.016, 0.46, 8), [a, 0.23, b]);
    for (const a of [-0.19, 0.19]) part('black', cylinder(0.018, 0.018, 0.45, 8), [a, 0.66, -0.22], [-0.08, 0, 0]);
  }
  function stool(x: number, z: number) {
    add('leather', cylinder(0.23, 0.23, 0.11, 28, 0.045), [x, 0.78, z]); add('steel', cylinder(0.03, 0.03, 0.72, 12), [x, 0.37, z]);
    add('steel', cylinder(0.24, 0.26, 0.03, 28), [x, 0.015, z]); add('brass', torus(0.16, 0.014, 28, 6), [x, 0.3, z]);
  }
  function setting(x: number, z: number) {
    for (const s of [-1, 1]) add('cream', lathe([[0, 0], [0.11, 0], [0.16, 0.022], [0.15, 0.025], [0.1, 0.012], [0, 0.012]], 24), [x + s * 0.24, 0.815, z]);
    add('red', cylinder(0.035, 0.035, 0.17, 14), [x, 0.9, z - 0.08]); add('orange', cylinder(0.035, 0.035, 0.15, 14), [x, 0.89, z + 0.08]);
  }
  function pendant(x: number, z: number, y: number) {
    roof = true;
    add('black', cylinder(0.008, 0.008, 4.6 - y, 6), [x, (4.6 + y) / 2, z]);
    add('black', lathe([[0.3, -0.05], [0.28, 0.04], [0.17, 0.17], [0.05, 0.23], [0, 0.24]], 32), [x, y, z]);
    add('brass', torus(0.3, 0.012, 40, 6), [x, y - 0.05, z]);
    add('bulb', ellipsoid(0.085, 0.085, 0.085, 16), [x, y - 0.02, z]);
    light([x, y - 0.25, z], [2.5, 1.55, 0.78], 4.2);
    roof = false;
  }
  function bush(x: number, y: number, z: number, s: number) {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, t = (i % 9) / 9, r = s * (0.25 + rand() * 0.75);
      add('leaf', ellipsoid(s * 0.55, s * 0.05, s * 0.23, 10), [x + Math.cos(a) * r * 0.7, y + t * s * 1.6, z + Math.sin(a) * r * 0.7], [rand() - 0.5, -a, 0.3 + rand() * 0.7]);
    }
  }
  function plant(x: number, z: number, s: number) {
    add('pot', lathe([[0, 0], [0.2, 0], [0.3, 0.55], [0.33, 0.57], [0.27, 0.57]], 28), [x, 0, z], [0, 0, 0], s);
    add('soil', cylinder(0.26, 0.26, 0.02, 24), [x, 0.53 * s, z], [0, 0, 0], [s, 1, s]);
    bush(x, 0.65 * s, z, 0.44 * s); solid(x, z, 0.6 * s, 0.6 * s);
  }

  const nodes: Node[] = [...[...batches].map(([k, geo]): Node => k.startsWith('~') ? { geo, mat: { ...M[k.slice(1)], cast: false }, roof: true } : { geo, mat: M[k] }), ...extra];
  /* keep the lights that matter most: warm pendants are merged in pairs when above the budget */
  const merged: Light[] = [...lights];
  while (merged.length > 20) {
    let best = [0, 1], dist = 1e9;
    for (let i = 0; i < merged.length; i++) for (let j = i + 1; j < merged.length; j++) {
      const d = Math.hypot(...merged[i].pos.map((v, k) => v - merged[j].pos[k]));
      if (d < dist) { dist = d; best = [i, j]; }
    }
    const [a, b] = [merged[best[0]], merged[best[1]]];
    merged[best[0]] = { pos: a.pos.map((v, k) => (v + b.pos[k]) / 2) as V3, color: a.color.map((v, k) => (v + b.color[k]) * 0.78) as V3, range: Math.max(a.range, b.range) + dist * 0.35 };
    merged.splice(best[1], 1);
  }
  const scene: Scene = {
    nodes, lights: merged, sunDir: [0.22, 0.93, 0.3], sunColor: [0.55, 0.48, 0.42], sky: [0.16, 0.14, 0.135], ground: [0.085, 0.052, 0.032],
    shadowCenter: [0, 1, 0], shadowSize: 13, background: [0.008, 0.008, 0.014], exposure: 1.05, envPower: 0.3, fog: 0.012,
  };
  return { scene, tables, glows, doors, signNodes, dancerNodes: dancer.nodes, animateDancer: dancer.animate, obstacles };
}
