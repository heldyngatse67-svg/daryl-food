/** Procedural 3D food. Unit scale: a burger is about 2 units wide. */
import { Geo, empty, append, box, cylinder, ellipsoid, lathe, torus, tube, surface } from '../engine/geometry';
import { trs, V3, rng } from '../engine/math';
import { Material, Node, Scene } from '../engine/renderer';
import { byId } from '../data/catalogue';

const M: Record<string, Material> = {
  bun: { map: 'bun', rough: 0.42 }, crumb: { map: 'crumb', rough: 0.8 }, seed: { color: '#f6e3b4', rough: 0.45 },
  meat: { map: 'meat', rough: 0.55 }, cheese: { map: 'cheese', rough: 0.3 }, lettuce: { map: 'lettuce', rough: 0.55 },
  tomato: { map: 'tomato', rough: 0.22 }, onion: { color: '#b05a8c', rough: 0.3 }, pickle: { color: '#6f8f22', rough: 0.25 },
  sauce: { color: '#e88a3c', rough: 0.2 }, hot: { color: '#c2170c', rough: 0.18 }, white: { color: '#f7efe0', rough: 0.3 },
  fried: { map: 'fried', rough: 0.55 }, potato: { map: 'potato', rough: 0.55 }, dough: { map: 'dough', rough: 0.55 }, crust: { map: 'crust', rough: 0.5 },
  pizza: { map: 'pizza', rough: 0.38 }, pepperoni: { color: '#a8271a', rough: 0.3 }, olive: { color: '#211a14', rough: 0.22 },
  basil: { color: '#2f7a1f', rough: 0.4 }, pepper: { color: '#3f9b35', rough: 0.25 },
  red: { color: '#c4271b', rough: 0.35 }, black: { color: '#1b1918', rough: 0.35 }, cream: { color: '#f4e7cc', rough: 0.45 }, orange: { color: '#ee7a1c', rough: 0.4 },
  plate: { color: '#26221f', rough: 0.25 }, board: { map: 'wood', rough: 0.45, tile: 0.55 }, paper: { color: '#eadbc0', rough: 0.85 },
  glass: { color: '#dfeef2', rough: 0.05, alpha: 0.16, cast: false }, ice: { color: '#eaf6ff', rough: 0.08, alpha: 0.42 },
  cola: { color: '#3b1206', rough: 0.12 }, bissap: { color: '#7d0a26', rough: 0.1 }, ginger: { color: '#dda52a', rough: 0.15 }, milk: { color: '#f5dfae', rough: 0.3 },
  vanilla: { color: '#f8e6b6', rough: 0.6 }, choco: { color: '#2e1307', rough: 0.14 }, cake: { map: 'cake', rough: 0.55 },
  pink: { color: '#ef5d80', rough: 0.2 }, yolk: { color: '#ffa410', rough: 0.15 }, plantain: { map: 'fried', color: '#ffe0a0', rough: 0.4 },
};

class Kit {
  parts = new Map<string, Geo>();
  add(mat: string, geo: Geo, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    let g = this.parts.get(mat); if (!g) this.parts.set(mat, g = empty());
    append(g, geo, trs(p, r, s)); return this;
  }
  nodes(): Node[] { return [...this.parts].map(([k, geo]) => ({ geo, mat: M[k] })); }
}

const noise = (x: number, y: number, z: number, f: number) =>
  Math.sin(x * f + Math.sin(z * f * 1.7)) * Math.sin(y * f * 1.3 + Math.sin(x * f * 0.9)) * Math.sin(z * f * 1.1 + y * f);
const lumpy = (amt: number, f = 7) => (x: number, y: number, z: number) => 1 + noise(x, y, z, f) * amt + noise(x, z, y, f * 2.7) * amt * 0.5;
const chunk = (rx: number, ry: number, rz: number, amt = 0.12, seg = 30) => ellipsoid(rx, ry, rz, seg, 0.85, lumpy(amt, 8));

/** Round patty: circular footprint, flattened profile, rough seared edge. */
const patty = (R: number, h: number, amt: number): Geo => surface(72, 20, (u, v) => {
  const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, c = Math.pow(Math.max(0, Math.cos(b)), 0.45), s = Math.sign(Math.sin(b)) * Math.pow(Math.abs(Math.sin(b)), 0.6);
  const x = Math.cos(a) * c, z = -Math.sin(a) * c, k = 1 + noise(x, s * 0.4, z, 11) * amt + noise(z, x, s, 27) * amt * 0.6;
  return [x * R * k, s * h * (1 + noise(x, z, s, 13) * amt * 2), z * R * k];
});
/** Thin ruffled disc (lettuce). */
const leaf = (R: number, wave: number, seed: number): Geo => surface(120, 8, (u, v) => {
  const a = u * Math.PI * 2, r = v * R * (1 + 0.07 * Math.sin(a * 7 + seed) + 0.04 * Math.sin(a * 17));
  return [Math.cos(a) * r, Math.sin(a * 11 + seed) * wave * v * v + Math.sin(a * 5) * wave * 0.5 * v, -Math.sin(a) * r];
});
/** Cheese slice that droops over the edge. */
const cheeseSlice = (half: number): Geo => surface(18, 18, (u, v) => {
  const x = (u - 0.5) * 2 * half, z = (0.5 - v) * 2 * half, d = Math.max(0, Math.hypot(x, z) - 0.97);
  return [x * (1 - d * 0.18), -d * d * 1.3 - d * 0.12, z * (1 - d * 0.18)];
});

function burger(k: Kit, variant: string | undefined, opts: string[], add: string[]) {
  const r = rng(5);
  let y = 0;
  k.add('bun', lathe([[0, 0], [0.86, 0], [0.96, 0.08], [0.98, 0.2], [0.94, 0.3], [0.85, 0.34]], 48));
  k.add('crumb', cylinder(0.87, 0.87, 0.03, 48), [0, 0.335, 0]); y = 0.36;
  k.add(variant === 'hot' ? 'hot' : variant === 'chicken' ? 'white' : 'sauce', cylinder(0.82, 0.84, 0.035, 36), [0, y, 0]); y += 0.05;
  k.add('lettuce', leaf(1.1, 0.075, 1), [0, y, 0]); k.add('lettuce', leaf(1.0, 0.09, 4), [0, y + 0.04, 0], [0, 1, 0]); y += 0.12;
  if (!opts.includes('noTomato')) {
    for (const a of [0, 2.1, 4.2]) k.add('tomato', cylinder(0.46, 0.46, 0.11, 36, 0.035), [Math.cos(a) * 0.4, y + 0.02 + a * 0.004, Math.sin(a) * 0.4], [0.02, 0, 0.02]);
    y += 0.11;
  }
  const patties = opts.includes('doublePatty') ? 2 : 1;
  for (let i = 0; i < patties; i++) {
    const meat = variant === 'chicken' ? 'fried' : 'meat';
    k.add(meat, patty(0.99, 0.19, variant === 'chicken' ? 0.075 : 0.035), [0, y + 0.15, 0], [0, i * 2, 0]);
    y += 0.33;
    k.add('cheese', cheeseSlice(0.86), [0, y + 0.015, 0], [0, 0.4 + i * 0.8, 0]); y += 0.035;
    if (opts.includes('extraCheese') || add.includes('x-cheese')) { k.add('cheese', cheeseSlice(0.82), [0, y + 0.012, 0], [0, 1.2, 0]); y += 0.03; }
  }
  if (variant === 'hot') for (const a of [0.55, 1.35, 2.15]) k.add('pepper', torus(0.15, 0.055, 24, 10), [Math.cos(a) * 0.97, y + 0.04, Math.sin(a) * 0.97], [0.35 * Math.sin(a), 0, -0.35 * Math.cos(a)]);
  if (add.includes('x-bacon')) { for (const z of [-0.4, 0.05, 0.45]) k.add('pepperoni', surface(30, 2, (u, v) => [(u - 0.5) * 2.1, Math.sin(u * 17) * 0.05, (v - 0.5) * 0.3]), [0, y + 0.07, z], [0, z * 0.3, 0]); y += 0.12; }
  if (add.includes('x-egg')) { k.add('white', leaf(0.85, 0.02, 2), [0, y + 0.04, 0]); k.add('yolk', ellipsoid(0.28, 0.16, 0.28), [0.25, y + 0.09, 0.45]); y += 0.12; }
  if (!opts.includes('noOnion')) { for (let i = 0; i < 4; i++) k.add('onion', torus(0.2 + r() * 0.2, 0.028, 36, 8), [(r() - 0.5) * 0.9, y + 0.03 + i * 0.008, (r() - 0.5) * 0.9], [r() * 0.1, 0, r() * 0.1]); y += 0.07; }
  if (variant !== 'chicken') { for (const a of [1, 3.3, 5.4]) k.add('pickle', cylinder(0.22, 0.22, 0.05, 24, 0.015), [Math.cos(a) * 0.66, y + 0.025, Math.sin(a) * 0.66]); y += 0.05; }
  if (add.includes('x-jalapeno')) { for (let i = 0; i < 6; i++) k.add('pepper', torus(0.1, 0.035, 20, 8), [Math.cos(i * 1.05) * 0.6, y + 0.03, Math.sin(i * 1.05) * 0.6]); y += 0.06; }
  k.add('crumb', cylinder(0.9, 0.9, 0.05, 48), [0, y + 0.02, 0]);
  k.add('bun', lathe([[0, 0], [0.88, 0], [0.99, 0.08], [1.0, 0.18], [0.95, 0.34], [0.82, 0.49], [0.62, 0.61], [0.36, 0.69], [0, 0.73]], 56), [0, y + 0.03, 0]);
  const dome: [number, number][] = [[0.95, 0.34], [0.82, 0.49], [0.62, 0.61], [0.36, 0.69], [0, 0.73]];
  for (let i = 0; i < 90; i++) {
    const t = r() * 3.4, s = Math.floor(t), f = t - s, a = r() * 6.283;
    const rad = dome[s][0] + (dome[s + 1][0] - dome[s][0]) * f, h = dome[s][1] + (dome[s + 1][1] - dome[s][1]) * f;
    const tilt = Math.atan2(dome[s + 1][1] - dome[s][1], dome[s][0] - dome[s + 1][0]);
    k.add('seed', ellipsoid(0.042, 0.015, 0.025, 8), [Math.cos(a) * rad, y + 0.036 + h, Math.sin(a) * rad], [0, -a, -tilt]);
  }
  k.add(variant === 'hot' ? 'hot' : 'sauce', tube([[0.91, y + 0.03, 0.2], [0.965, y - 0.07, 0.22]], 0.04, 10));
}

function tacos(k: Kit, variant: string | undefined, opts: string[]) {
  const r = rng(11);
  for (const [z, rot] of [[-0.55, -0.12], [0.55, 0.14]] as const) {
    const base: V3 = [0, 0.02, z];
    for (const side of [-1, 1]) k.add('dough', surface(30, 16, (u, v) => {
      const a = (u - 0.5) * 2.7, rad = v * 1.05 * (1 + 0.02 * Math.sin(u * 40));
      return [Math.sin(a) * rad * 1.15, Math.cos(a) * rad, side * (0.05 + Math.pow(v, 1.4) * 0.36)];
    }), base, [0, rot, 0]);
    const n = opts.includes('extraMeat') ? 46 : 30;
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 1.8, top = 0.78 * Math.cos(x * 0.8);
      k.add(variant === 'chicken' ? 'fried' : 'meat', chunk(0.16, 0.12, 0.13, 0.2, 14), [x, 0.3 + r() * (top - 0.2), z + (r() - 0.5) * 0.34], [r() * 3, r() * 3, 0]);
    }
    for (let i = 0; i < 9; i++) k.add('lettuce', leaf(0.24, 0.07, i), [-0.85 + i * 0.21, 0.82 - Math.abs(i - 4) * 0.06, z + (r() - 0.5) * 0.25], [r() - 0.5, r() * 3, r() - 0.5]);
    for (let i = 0; i < 8; i++) k.add('tomato', box(0.14, 0.14, 0.14, 0.03), [-0.75 + i * 0.22, 0.9 - Math.abs(i - 3.5) * 0.07, z + (r() - 0.5) * 0.3], [r(), r(), r()]);
    for (let i = 0; i < 26; i++) k.add('cheese', box(0.3, 0.022, 0.028, 0.01), [(r() - 0.5) * 1.5, 0.93 - r() * 0.15, z + (r() - 0.5) * 0.35], [r() - 0.5, r() * 3, r() - 0.5]);
    if (variant === 'chicken') k.add('white', tube(Array.from({ length: 9 }, (_, i): V3 => [-0.8 + i * 0.2, 0.96 - Math.abs(i - 4) * 0.06, z + (i % 2 ? 0.14 : -0.14)]), 0.03));
    if (opts.includes('gratine')) k.add('cheese', ellipsoid(0.8, 0.1, 0.26, 30, 0.9, lumpy(0.18, 9)), [0, 0.92, z]);
    if (opts.includes('spicy')) for (let i = 0; i < 7; i++) k.add('hot', torus(0.07, 0.025, 14, 6), [(r() - 0.5) * 1.4, 1.02, z + (r() - 0.5) * 0.25], [r() - 0.5, 0, r() - 0.5]);
  }
}

function sandwich(k: Kit, variant: string | undefined, opts: string[]) {
  const r = rng(3);
  const half = (top: boolean) => surface(48, 14, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI / 2;
    const cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.7), sz = Math.sin(a);
    return [cx * 1.65 * Math.cos(b * 0.98), (top ? 1 : -0.6) * Math.pow(Math.sin(b), 0.8) * 0.45, -sz * 0.62 * Math.cos(b * 0.98)];
  }, !top);
  k.add('crust', half(false), [0, 0.27, 0]); k.add('crumb', cylinder(1, 1, 0.05, 48), [0, 0.28, 0], [0, 0, 0], [1.6, 1, 0.6]);
  for (let i = 0; i < 7; i++) k.add('lettuce', leaf(0.45, 0.09, i), [-1.2 + i * 0.4, 0.38, (r() - 0.5) * 0.2], [0, r() * 3, 0]);
  if (!opts.includes('noTomato')) for (let i = 0; i < 5; i++) k.add('tomato', cylinder(0.3, 0.3, 0.08, 28, 0.025), [-1 + i * 0.5, 0.48, 0.25], [0.15, 0, (r() - 0.5) * 0.2]);
  for (let i = 0; i < 13; i++) k.add(variant === 'chicken' ? 'fried' : 'meat', chunk(0.3, variant === 'chicken' ? 0.15 : 0.085, 0.24, 0.16, 18), [-1.2 + i * 0.2, 0.6 + (i % 3) * 0.045, (r() - 0.5) * 0.45 + 0.24], [r() * 0.3, r() * 3, r() * 0.3]);
  const cheeses = opts.includes('extraCheese') ? 2 : 1;
  for (let c = 0; c < cheeses; c++) for (let i = 0; i < 4; i++) k.add('cheese', cheeseSlice(0.82), [-0.92 + i * 0.62, 0.72 + c * 0.035, 0.05], [0, 0.6 + i, 0], [0.55, 0.55, 0.65]);
  for (let i = 0; i < 7; i++) k.add('onion', torus(0.17, 0.025, 30, 7), [-1.1 + i * 0.37, 0.78, (r() - 0.5) * 0.3], [r() * 0.2, 0, r() * 0.2]);
  k.add(opts.includes('spicy') ? 'hot' : 'white', tube(Array.from({ length: 13 }, (_, i): V3 => [-1.3 + i * 0.216, 0.81, i % 2 ? 0.3 : -0.05]), 0.03));
  k.add('crust', half(true), [0, 0.98, -0.12], [-0.22, 0, 0]); k.add('crumb', cylinder(1, 1, 0.04, 48), [0, 0.98, -0.12], [-0.22, 0, 0], [1.58, 1, 0.58]);
  for (let i = 0; i < 4; i++) k.add('crumb', ellipsoid(0.09, 0.03, 0.33, 16), [-0.85 + i * 0.56, 1.39 - Math.abs(i - 1.5) * 0.035, -0.02], [-0.22, 0.55, 0]);
}

function pizza(k: Kit, variant: string, opts: string[]) {
  const r = rng(9);
  k.add('crust', torus(1.55, 0.15, 90, 16), [0, 0.15, 0]);
  k.add('dough', cylinder(1.55, 1.55, 0.14, 64), [0, 0.07, 0]);
  k.add('pizza', surface(64, 12, (u, v) => {
    const a = u * Math.PI * 2, rad = v * 1.52;
    return [Math.cos(a) * rad, 0.155 + noise(Math.cos(a) * rad, 0.3, Math.sin(a) * rad, 6) * 0.02, -Math.sin(a) * rad];
  }));
  const spot = (i: number, n: number): [number, number] => { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / n) * 1.27; return [Math.cos(a) * d, Math.sin(a) * d]; };
  const top = (n: number, offset: number, fn: (x: number, z: number) => void) => { for (let i = 0; i < n; i++) { const [x, z] = spot(i, n); const c = Math.cos(offset), s = Math.sin(offset); fn(x * c - z * s, x * s + z * c); } };
  if (variant !== 'margherita') top(13, 0, (x, z) => k.add('pepperoni', lathe([[0, 0], [0.22, 0], [0.24, 0.04], [0.21, 0.05], [0.14, 0.035], [0, 0.04]], 24), [x, 0.17, z], [r() * 0.08, r() * 6, r() * 0.08]));
  else top(9, 0.3, (x, z) => k.add('white', ellipsoid(0.24, 0.05, 0.2, 20, 1, lumpy(0.2, 6)), [x, 0.17, z], [0, r() * 6, 0]));
  if (variant !== 'pepperoni') top(8, 1.9, (x, z) => k.add('basil', surface(10, 6, (u, v) => {
    const w = Math.sin(u * Math.PI) * 0.1, t = (v - 0.5) * 2;
    return [(u - 0.5) * 0.36, t * t * w * 0.5, t * w];
  }), [x, 0.24, z], [r() * 0.3, r() * 6, r() * 0.3]));
  if (variant === 'supreme') {
    top(11, 4, (x, z) => k.add('olive', torus(0.07, 0.035, 18, 8), [x, 0.22, z]));
    top(10, 2.9, (x, z) => k.add('pepper', torus(0.14, 0.03, 16, 7, 2.6), [x, 0.23, z], [0, r() * 6, 0]));
  }
  if (opts.includes('extraCheese')) top(20, 5, (x, z) => k.add('cheese', ellipsoid(0.17, 0.035, 0.14, 14, 1, lumpy(0.25, 8)), [x, 0.215, z], [0, r() * 6, 0]));
  if (opts.includes('spicy')) top(16, 0.9, (x, z) => k.add('hot', ellipsoid(0.04, 0.02, 0.04, 8), [x, 0.25, z]));
}

/** Breaded pieces. */
const breaded = (k: Kit, p: V3, rot: V3, s: V3, mat = 'fried') => k.add(mat, ellipsoid(1, 1, 1, 36, 0.9, lumpy(0.16, 7)), p, rot, s);

function bucket(k: Kit, _v: string | undefined, opts: string[]) {
  const r = rng(21);
  k.add('red', lathe([[0, 0], [0.82, 0], [0.86, 0.05], [1.13, 1.45], [1.19, 1.47], [1.19, 1.55], [1.1, 1.55]], 48));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.add('cream', surface(4, 6, (u, v) => { const an = a + u * 0.34, y = 0.08 + v * 1.33, rad = 0.865 + (y - 0.05) * 0.193 + 0.008; return [Math.cos(an) * rad, y, -Math.sin(an) * rad]; })); }
  for (let i = 0; i < 9 + (opts.includes('extraPiece') ? 2 : 0); i++) {
    const a = i * 2.4, d = i < 6 ? 0.66 : i < 9 ? 0.25 : 0.5;
    breaded(k, [Math.cos(a) * d, 1.55 + (i < 6 ? 0 : 0.34) + (i > 8 ? 0.2 : 0), Math.sin(a) * d], [r() - 0.5, a, r() * 0.8 - 0.4], [0.46, 0.3, 0.33]);
  }
}
function tray(k: Kit) { k.add('board', box(3.2, 0.12, 2.2, 0.05), [0, 0.06, 0]); k.add('paper', box(2.6, 0.012, 1.7, 0.005), [0, 0.126, 0], [0, 0.05, 0]); }
function dip(k: Kit, mat: string, x: number, z: number) {
  k.add('black', lathe([[0, 0], [0.27, 0], [0.34, 0.28], [0.37, 0.29], [0.34, 0.31], [0.31, 0.28]], 32), [x, 0.13, z]);
  k.add(mat, cylinder(0.31, 0.3, 0.06, 32), [x, 0.36, z]);
}
function tenders(k: Kit, _v: string | undefined, opts: string[]) {
  tray(k); const r = rng(4);
  for (let i = 0; i < 5 + (opts.includes('extraPiece') ? 2 : 0); i++)
    breaded(k, [-1 + (i % 5) * 0.4, 0.34 + (i > 4 ? 0.28 : 0), -0.1 + (i % 2) * 0.16], [0, 1.25 + r() * 0.5, r() * 0.2], [0.7, 0.2, 0.25]);
  dip(k, opts.includes('spicy') ? 'hot' : 'sauce', 1.15, 0.55);
}
function wings(k: Kit, _v: string | undefined, opts: string[]) {
  tray(k); const r = rng(8);
  const mat = opts.includes('spicy') ? 'hot' : 'fried';
  for (let i = 0; i < 6 + (opts.includes('extraPiece') ? 2 : 0); i++) {
    const x = -0.95 + (i % 3) * 0.72, z = -0.42 + Math.floor(i / 3) * 0.64, a = r() * 2;
    breaded(k, [x, 0.34, z], [0, a, 0], [0.4, 0.21, 0.27], mat); breaded(k, [x + Math.cos(a) * 0.3, 0.3, z - Math.sin(a) * 0.3], [0, a + 0.6, 0], [0.25, 0.14, 0.17], mat);
    k.add('white', ellipsoid(0.06, 0.06, 0.06, 10), [x - Math.cos(a) * 0.43, 0.34, z + Math.sin(a) * 0.43]);
  }
  for (let i = 0; i < 5; i++) k.add('basil', ellipsoid(0.11, 0.012, 0.06, 10), [r() * 2 - 1, 0.57, r() - 0.5], [0, r() * 6, 0]);
  dip(k, 'white', 1.2, 0.5);
}
function fries(k: Kit, _v: string | undefined, opts: string[]) {
  const r = rng(2), big = opts.includes('large') ? 1.18 : 1;
  const carton = (front: boolean) => surface(24, 8, (u, v) => {
    const x = (u - 0.5) * (1.15 + v * 0.55), z = (front ? 1 : -1) * (0.3 + v * 0.18) * (1 - Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.45);
    const lip = front ? 0.95 - 0.28 * Math.cos((u - 0.5) * Math.PI) : 1.18;
    return [x, v * lip, z];
  }, !front);
  k.add('red', carton(true), [0, 0, 0], [0, 0, 0], big); k.add('red', carton(false), [0, 0, 0], [0, 0, 0], big);
  k.add('red', box(1.1, 0.05, 0.55, 0.02), [0, 0.03, 0], [0, 0, 0], big);
  k.add('cream', torus(0.2, 0.035, 32, 8), [0, 0.38 * big, 0.45 * big], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < (opts.includes('large') ? 105 : 80); i++) {
    const x = (r() - 0.5) * 1.25, z = (r() - 0.5) * 0.55, len = 0.85 + r() * 0.65;
    k.add('potato', box(0.095, len, 0.095, 0.018), [x * big, (0.62 + len * 0.28 + r() * 0.12) * big, z * big], [z * 0.55 + (r() - 0.5) * 0.2, r(), -x * 0.3 + (r() - 0.5) * 0.2], big);
  }
  if (opts.includes('cheeseSauce')) dip(k, 'cheese', 1.25, 0.45);
}
function rings(k: Kit, _v: string | undefined, opts: string[]) {
  tray(k); const r = rng(6);
  for (let i = 0; i < (opts.includes('large') ? 12 : 8); i++)
    k.add('fried', torus(0.36 + r() * 0.08, 0.11, 48, 12), [-0.55 + (i % 3) * 0.45 + r() * 0.15, 0.25 + Math.floor(i / 3) * 0.19, -0.2 + r() * 0.4], [(r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4]);
  dip(k, opts.includes('cheeseSauce') ? 'cheese' : 'sauce', 1.15, 0.55);
}
function alloco(k: Kit, _v: string | undefined, opts: string[]) {
  k.add('plate', lathe([[0, 0], [1.2, 0], [1.55, 0.14], [1.62, 0.18], [1.52, 0.19], [1.18, 0.07], [0, 0.07]], 56));
  const r = rng(12);
  for (let i = 0; i < (opts.includes('large') ? 30 : 21); i++) {
    const a = i * 2.39996, d = Math.sqrt(i / 24) * 0.92;
    k.add('plantain', ellipsoid(0.3, 0.13, 0.19, 24, 0.75), [Math.cos(a) * d, 0.21 + (1 - d) * 0.34 * r(), Math.sin(a) * d], [r() * 0.5 - 0.25, r() * 6, r() * 0.5 - 0.25]);
  }
  if (opts.includes('cheeseSauce')) dip(k, 'cheese', 1.0, 0.8); else dip(k, 'hot', 1.0, 0.8);
}
function salad(k: Kit, _v: string | undefined, opts: string[]) {
  const r = rng(14), n = opts.includes('large') ? 36 : 26;
  k.add('black', lathe([[0, 0], [0.7, 0], [1.2, 0.35], [1.38, 0.66], [1.31, 0.68], [1.14, 0.38], [0.68, 0.08], [0, 0.08]], 56));
  for (let i = 0; i < n; i++) { const a = i * 2.39996, d = Math.sqrt(i / n) * 0.9; k.add('lettuce', leaf(0.42, 0.14, i), [Math.cos(a) * d, 0.42 + r() * 0.25, Math.sin(a) * d], [r() - 0.5, r() * 6, r() - 0.5]); }
  for (let i = 0; i < 9; i++) k.add('tomato', ellipsoid(0.17, 0.16, 0.17), [Math.cos(i * 2.4) * (0.2 + i * 0.08), 0.79, Math.sin(i * 2.4) * (0.2 + i * 0.08)]);
  for (let i = 0; i < 6; i++) k.add('onion', torus(0.18, 0.022, 28, 6), [r() - 0.5, 0.83, r() - 0.5], [r() * 0.5, 0, r() * 0.5]);
  if (opts.includes('cheeseSauce')) dip(k, 'cheese', 1.35, 0.8);
}
function straw(k: Kit, mat: string, h: number) { k.add(mat, tube([[0.1, 0.4, 0], [0.34, h, 0], [0.62, h + 0.28, 0]], 0.065, 12)); }
function soda(k: Kit, _v: string | undefined, opts: string[]) {
  const s = opts.includes('large') ? 1.18 : 1, H = 1.9 * s;
  const rad = (y: number) => (0.53 + (y / H) * 0.22) * s;
  k.add('red', lathe([[0, 0], [rad(0), 0], [rad(0) + 0.01, 0.05], [rad(H), H]], 48));
  k.add('cream', lathe([[rad(H * 0.36) + 0.008, H * 0.36], [rad(H * 0.66) + 0.008, H * 0.66]], 48));
  k.add('orange', lathe([[rad(H * 0.66) + 0.01, H * 0.66], [rad(H * 0.72) + 0.01, H * 0.72]], 48));
  k.add('black', lathe([[rad(H) + 0.05, H - 0.02], [rad(H) + 0.06, H + 0.07], [rad(H) - 0.03, H + 0.11], [0.4 * s, H + 0.19], [0, H + 0.2]], 48));
  straw(k, 'cream', H + 0.55);
}
function glass(k: Kit, variant: string, opts: string[]) {
  const s = opts.includes('large') ? 1.18 : 1, r = rng(17);
  k.add(variant, lathe([[0, 0.12], [0.5, 0.12], [0.54, 0.2], [0.68, 1.65], [0, 1.65]], 48), [0, 0, 0], [0, 0, 0], s);
  k.add('glass', lathe([[0, 0], [0.56, 0], [0.58, 0.04], [0.77, 2.05], [0.74, 2.06]], 48), [0, 0, 0], [0, 0, 0], s);
  k.add('white', torus(0.757 * s, 0.014 * s, 64, 8), [0, 2.055 * s, 0]);
  if (!opts.includes('noIce')) for (let i = 0; i < 4; i++) k.add('ice', box(0.34, 0.34, 0.34, 0.07), [Math.cos(i * 1.7) * 0.3 * s, 1.66 * s, Math.sin(i * 1.7) * 0.3 * s], [r(), r(), r()], s);
  if (variant === 'bissap') for (let i = 0; i < 4; i++) k.add('basil', ellipsoid(0.2, 0.025, 0.11, 14), [-0.15 + Math.cos(i * 1.6) * 0.14, 1.83 * s, Math.sin(i * 1.6) * 0.14], [0.3, i * 1.6, 0.2]);
  else { k.add('cheese', cylinder(0.33, 0.33, 0.07, 36), [-0.72 * s, 2.0 * s, 0], [Math.PI / 2, 0.2, 0]); k.add('cream', torus(0.32, 0.022, 36, 8), [-0.72 * s, 2.0 * s, 0], [Math.PI / 2, 0.2, 0]); }
  straw(k, 'black', 2.35 * s);
}
function shake(k: Kit, _v: string | undefined, opts: string[]) {
  const s = opts.includes('large') ? 1.18 : 1;
  k.add('milk', lathe([[0, 0.08], [0.44, 0.08], [0.47, 0.16], [0.66, 1.75], [0, 1.75]], 48), [0, 0, 0], [0, 0, 0], s);
  k.add('glass', lathe([[0, 0], [0.5, 0], [0.52, 0.04], [0.73, 1.9]], 48), [0, 0, 0], [0, 0, 0], s);
  [0.62, 0.48, 0.34, 0.2].forEach((R, i) => k.add('white', torus(R * s, 0.17 * s * (1 - i * 0.1), 48, 12), [0, (1.84 + i * 0.19) * s, 0], [0.04 * i, i, 0]));
  k.add('white', ellipsoid(0.17 * s, 0.24 * s, 0.17 * s), [0, 2.6 * s, 0]); k.add('hot', ellipsoid(0.15, 0.15, 0.15), [0, 2.82 * s, 0]);
  straw(k, 'red', 2.8 * s);
}
function sundae(k: Kit, _v: string | undefined, opts: string[]) {
  const r = rng(19);
  k.add('vanilla', lathe([[0, 0.45], [0.35, 0.5], [0.66, 0.85], [0.8, 1.35], [0, 1.35]], 40));
  k.add('glass', lathe([[0, 0], [0.55, 0], [0.56, 0.06], [0.12, 0.14], [0.1, 0.36], [0.45, 0.52], [0.76, 0.86], [0.92, 1.45], [0.89, 1.46]], 48));
  for (const [x, y, z, R] of [[-0.36, 1.48, 0.1, 0.45], [0.36, 1.5, 0.05, 0.45], [0, 1.95, 0, 0.47]]) k.add('vanilla', ellipsoid(R, R * 0.9, R, 40, 1, lumpy(0.05, 14)), [x, y, z]);
  k.add('choco', ellipsoid(0.44, 0.24, 0.44, 40, 1, lumpy(0.09, 9)), [0, 2.24, 0]);
  for (let i = 0; i < (opts.includes('topping') ? 11 : 6); i++) { const a = i * 1.05; k.add('choco', tube([[Math.cos(a) * 0.3, 2.28, Math.sin(a) * 0.3], [Math.cos(a) * 0.46, 2.12, Math.sin(a) * 0.46], [Math.cos(a) * 0.48, 1.9 - r() * 0.15, Math.sin(a) * 0.48]], 0.045)); }
  k.add('hot', ellipsoid(0.16, 0.16, 0.16), [0, 2.55, 0]); k.add('basil', tube([[0, 2.68, 0], [0.08, 2.86, 0], [0.2, 2.94, 0]], 0.016, 6));
}
function brownie(k: Kit, _v: string | undefined, opts: string[]) {
  k.add('plate', lathe([[0, 0], [1.25, 0], [1.6, 0.1], [1.66, 0.14], [1.56, 0.15], [1.22, 0.06], [0, 0.06]], 56));
  k.add('cake', box(1.05, 0.5, 1.05, 0.07, 0.8), [-0.3, 0.32, -0.1], [0, 0.2, 0]); k.add('cake', box(0.95, 0.46, 0.95, 0.07, 0.8), [0.1, 0.79, 0.02], [0, 0.75, 0]);
  k.add('choco', ellipsoid(0.42, 0.07, 0.42, 36, 0.9, lumpy(0.2, 7)), [0.1, 1.04, 0.02]);
  k.add('vanilla', ellipsoid(0.4, 0.35, 0.4, 40, 1, lumpy(0.05, 14)), [0.8, 0.4, 0.4]);
  const zig = (y: number) => Array.from({ length: 9 }, (_, i): V3 => [-1.1 + i * 0.26, y, 0.8 + (i % 2) * 0.25]);
  k.add('choco', tube(zig(0.09), 0.025)); if (opts.includes('topping')) k.add('choco', tube(zig(1.1).map(p => [p[0] * 0.3 + 0.1, p[1], (p[2] - 0.92) * 2.4] as V3), 0.028));
}
function donut(k: Kit, _v: string | undefined, opts: string[]) {
  k.add('plate', lathe([[0, 0], [1.25, 0], [1.6, 0.1], [1.66, 0.14], [1.56, 0.15], [1.22, 0.06], [0, 0.06]], 56));
  k.add('dough', torus(0.72, 0.38, 72, 24), [0, 0.45, 0]);
  k.add('pink', surface(72, 14, (u, v) => {
    const a = u * Math.PI * 2, edge = 0.12 * Math.sin(a * 9) + 0.07 * Math.sin(a * 5);
    const b = -0.1 - edge * v + v * (Math.PI + 0.2 + edge * 2) - (1 - v) * edge, R = 0.72 + 0.398 * Math.cos(b);
    return [Math.cos(a) * R, 0.45 + 0.398 * Math.sin(b), -Math.sin(a) * R];
  }));
  const r = rng(23), cols = ['cream', 'cheese', 'basil', 'black', 'orange'];
  for (let i = 0; i < (opts.includes('topping') ? 130 : 70); i++) {
    const a = r() * 6.283, b = 0.5 + r() * 2.1, R = 0.72 + 0.41 * Math.cos(b);
    k.add(cols[i % 5], box(0.11, 0.028, 0.028, 0.012), [Math.cos(a) * R, 0.45 + 0.41 * Math.sin(b), -Math.sin(a) * R], [0, r() * 6, (r() - 0.5) * 0.4]);
  }
}

const MODELS: Record<string, (k: Kit, variant: any, opts: string[], add: string[]) => void> =
  { burger, tacos, sandwich, pizza, bucket, tenders, wings, fries, rings, alloco, salad, soda, glass, shake, sundae, brownie, donut };

function bounds(nodes: Node[]) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const n of nodes) for (let i = 0; i < n.geo.p.length; i++) { const a = i % 3; min[a] = Math.min(min[a], n.geo.p[i]); max[a] = Math.max(max[a], n.geo.p[i]); }
  return { min, max };
}
const SAUCE_MAT: Record<string, string> = { 's-daryl': 'sauce', 's-bbq': 'choco', 's-piment': 'hot', 's-blanche': 'white' };
export function foodNodes(productId: string, opts: string[] = [], add: string[] = []) {
  const k = new Kit();
  if (productId in SAUCE_MAT) dip(k, SAUCE_MAT[productId], 0, 0);
  else { const p = byId(productId); MODELS[p.model](k, p.variant, opts, add); }
  const nodes = k.nodes();
  return { nodes, ...bounds(nodes) };
}

export interface Item { id: string; opts?: string[]; add?: string[]; pos?: [number, number]; size?: number }
/** Studio scene containing one or several dishes, plus the camera distance that frames them. */
export function studioScene(items: Item[], pedestal = true) {
  const nodes: Node[] = [];
  let radius = 0, height = 0;
  for (const it of items) {
    const { nodes: ns, min, max } = foodNodes(it.id, it.opts, it.add);
    const w = Math.max(max[0] - min[0], (max[2] - min[2])), h = max[1] - min[1];
    const s = it.size ? it.size / Math.max(w, h) : 1;
    const [x, z] = it.pos ?? [0, 0];
    const m = trs([x, -min[1] * s, z], [0, 0, 0], s);
    ns.forEach(n => (n.model = m));
    nodes.push(...ns);
    radius = Math.max(radius, Math.hypot(x, z) + Math.max(Math.abs(min[0]), max[0], Math.abs(min[2]), max[2]) * s);
    height = Math.max(height, h * s);
  }
  if (pedestal) {
    const R = radius * 1.22;
    nodes.push({ geo: cylinder(R, R * 1.02, 0.16, 72, 0.04), mat: { color: '#1c1816', rough: 0.24 }, model: trs([0, -0.081, 0]) });
    nodes.push({ geo: torus(R * 1.015, 0.012, 96, 6), mat: { color: '#ff7a1a', emissive: 2.2, cast: false }, model: trs([0, -0.09, 0]) });
  }
  const scene: Scene = {
    nodes, sunDir: [-0.45, 0.82, 0.5], sunColor: [1.65, 1.52, 1.4], sky: [0.34, 0.3, 0.28], ground: [0.12, 0.08, 0.05],
    lights: [{ pos: [radius * 2, height * 1.1, -radius * 1.2], color: [radius * radius * 2.4, radius * radius * 1.05, radius * radius * 0.35], range: radius * 9 },
      { pos: [-radius * 2.2, height * 0.8, radius * 0.5], color: [radius * radius * 0.6, radius * radius * 0.6, radius * radius * 0.75], range: radius * 9 }],
    shadowCenter: [0, height / 2, 0], shadowSize: Math.max(radius * 1.35, height), background: [0.012, 0.009, 0.008], exposure: 0.98, envPower: 0.75, fog: 0,
  };
  const fov = 0.52, size = Math.max(radius * 1.12, height * 0.68);
  return { scene, fov, dist: size / Math.tan(fov / 2) * 1.12, targetY: height * 0.45 };
}
