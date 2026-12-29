import { V3, sub, cross, norm, add, scale, M4 } from './math';

export interface Geo { p: number[]; n: number[]; uv: number[]; i: number[] }
export const empty = (): Geo => ({ p: [], n: [], uv: [], i: [] });

/** Parametric surface f(u,v) with numerically smooth normals. */
export function surface(nu: number, nv: number, f: (u: number, v: number) => V3, flip = false, uvs: [number, number] = [1, 1]): Geo {
  const g = empty();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    g.p.push(...f(u, v)); g.uv.push(u * uvs[0], v * uvs[1]); g.n.push(0, 0, 0);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (flip) g.i.push(a, c, b, b, c, d); else g.i.push(a, b, c, b, d, c);
  }
  smooth(g);
  return g;
}
export function smooth(g: Geo) {
  const acc = new Map<string, V3>();
  const P = (k: number): V3 => [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]];
  const key = (k: number) => P(k).map(x => Math.round(x * 2000)).join(',');
  for (let t = 0; t < g.i.length; t += 3) {
    const [a, b, c] = [g.i[t], g.i[t + 1], g.i[t + 2]];
    const fn = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    for (const k of [a, b, c]) { const s = key(k); acc.set(s, add(acc.get(s) ?? [0, 0, 0], fn)); }
  }
  for (let k = 0; k < g.p.length / 3; k++) g.n.splice(k * 3, 3, ...norm(acc.get(key(k)) ?? [0, 1, 0]));
}
const sp = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** Rounded box built as a superellipsoid-like shell with real bevels. */
export function box(w: number, h: number, d: number, r = 0, uvScale = 1): Geo {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = empty(); const half: V3 = [w / 2, h / 2, d / 2];
  const faces: [number, number, number, number][] = [[0, 1, 2, 1], [0, -1, 2, 1], [1, 1, 0, 2], [1, -1, 0, 2], [2, 1, 1, 0], [2, -1, 0, 1]];
  for (const [ax, s, u0, v0] of faces) {
    let u = u0, v = v0;
    const eu: V3 = [0, 0, 0], ev: V3 = [0, 0, 0], en: V3 = [0, 0, 0];
    eu[u] = 1; ev[v] = 1; en[ax] = s;
    if (cross(eu, ev)[ax] * s < 0) [u, v] = [v, u];
    const coords = (a: number) => r > 0 ? [-half[a], -half[a] + r * 0.3, -half[a] + r, half[a] - r, half[a] - r * 0.3, half[a]] : [-half[a], half[a]];
    const cu = coords(u), cv = coords(v), base = g.p.length / 3;
    for (const y of cv) for (const x of cu) {
      const q: V3 = [0, 0, 0]; q[u] = x; q[v] = y; q[ax] = s * half[ax];
      let n: V3 = [...en];
      if (r > 0) {
        const inner = q.map((c, k) => Math.max(-half[k] + r, Math.min(half[k] - r, c))) as V3;
        n = norm(sub(q, inner)); const np = add(inner, scale(n, r)); q[0] = np[0]; q[1] = np[1]; q[2] = np[2];
      }
      g.p.push(...q); g.n.push(...n); g.uv.push((x + half[u]) * uvScale, (y + half[v]) * uvScale);
    }
    const nu = cu.length;
    for (let j = 0; j < cv.length - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = base + j * nu + i, b = a + 1, c = a + nu, dd = c + 1;
      g.i.push(a, b, c, b, dd, c);
    }
  }
  return g;
}
/** Surface of revolution from a [radius, y] profile (bottom to top). */
export function lathe(profile: [number, number][], seg = 40, wobble?: (a: number, k: number) => number): Geo {
  return surface(seg, profile.length - 1, (u, v) => {
    const k = Math.round(v * (profile.length - 1)), a = u * Math.PI * 2;
    const [r, y] = profile[k]; const w = wobble ? wobble(a, k) : 1;
    return [Math.cos(a) * r * w, y, -Math.sin(a) * r * w];
  });
}
export const cylinder = (rt: number, rb: number, h: number, seg = 24, bevel = 0.008): Geo => {
  const b = Math.min(bevel, h / 3, rt, rb);
  return lathe([[0, -h / 2], [rb - b, -h / 2], [rb, -h / 2 + b], [rt, h / 2 - b], [rt - b, h / 2], [0, h / 2]], seg);
};
export function ellipsoid(rx: number, ry: number, rz: number, seg = 24, e = 1, bump?: (x: number, y: number, z: number) => number): Geo {
  return surface(seg, Math.max(8, seg >> 1), (u, v) => {
    const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI;
    const x = sp(Math.cos(b), e) * sp(Math.cos(a), e), y = sp(Math.sin(b), e), z = -sp(Math.cos(b), e) * sp(Math.sin(a), e);
    const k = bump ? bump(x, y, z) : 1;
    return [x * rx * k, y * ry * k, z * rz * k];
  });
}
export const torus = (R: number, r: number, seg = 48, sec = 12, arc = Math.PI * 2): Geo =>
  surface(seg, sec, (u, v) => {
    const a = u * arc, b = v * Math.PI * 2, k = R + r * Math.cos(b);
    return [Math.cos(a) * k, r * Math.sin(b), -Math.sin(a) * k];
  });
/** Tube following a polyline, with rounded joints. */
export function tube(points: V3[], r: number, sec = 8): Geo {
  const g = empty();
  for (let s = 0; s < points.length - 1; s++) {
    const a = points[s], b = points[s + 1], d = norm(sub(b, a));
    const x = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(d, x);
    append(g, surface(sec, 1, (u, v) => add(v ? b : a, add(scale(x, Math.cos(u * 6.2832) * r), scale(y, Math.sin(u * 6.2832) * r))), false));
  }
  for (const p of points) append(g, ellipsoid(r, r, r, sec), undefined, p);
  return g;
}
export function append(dst: Geo, src: Geo, m?: M4, offset?: V3): Geo {
  const base = dst.p.length / 3;
  for (let k = 0; k < src.p.length; k += 3) {
    let x = src.p[k], y = src.p[k + 1], z = src.p[k + 2], a = src.n[k], b = src.n[k + 1], c = src.n[k + 2];
    if (m) {
      [x, y, z] = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
      // inverse-transpose for rotation + non-uniform scale: divide each column by its squared length
      const s0 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2, s1 = m[4] ** 2 + m[5] ** 2 + m[6] ** 2, s2 = m[8] ** 2 + m[9] ** 2 + m[10] ** 2;
      [a, b, c] = norm([m[0] * a / s0 + m[4] * b / s1 + m[8] * c / s2, m[1] * a / s0 + m[5] * b / s1 + m[9] * c / s2, m[2] * a / s0 + m[6] * b / s1 + m[10] * c / s2]);
    }
    if (offset) { x += offset[0]; y += offset[1]; z += offset[2]; }
    dst.p.push(x, y, z); dst.n.push(a, b, c);
  }
  for (const u of src.uv) dst.uv.push(u);
  for (const i of src.i) dst.i.push(i + base);
  return dst;
}
