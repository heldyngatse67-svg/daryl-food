/** Owns the restaurant renderer, the visitor camera, tables, hotspots and the entrance sequence. */
import { Renderer, HIGH, LOW } from './renderer';
import { buildRestaurant, Restaurant } from '../scene/restaurant';
import { Tweens } from './tween';
import { V3, lerp, clamp, norm, sub, cross, rayBox } from './math';

export interface View { id: string; label: string; eye: V3; target: V3; text: string }
export const views: View[] = [
  { id: 'hall', label: 'Accueil', eye: [0, 2.3, 5.2], target: [0, 1.8, -6], text: 'Vue d’ensemble de la salle.' },
  { id: 'reception', label: 'Réception', eye: [-3.2, 1.9, 5.0], target: [-6.4, 1.1, 2.4], text: 'Notre comptoir d’accueil.' },
  { id: 'kitchen', label: 'Cuisine', eye: [0.4, 2.5, -4.9], target: [-0.6, 1.6, -11], text: 'La cuisine ouverte : tout est préparé sous vos yeux.' },
  { id: 'dining', label: 'Salle', eye: [-7.4, 3.3, 3.8], target: [0, 0.6, -2.6], text: 'Tables de 2 à 6 personnes.' },
  { id: 'booths', label: 'Banquettes', eye: [3.9, 2.7, 4.3], target: [8, 0.7, -1.5], text: 'Banquettes en cuir, côté brique.' },
  { id: 'sign', label: 'Enseigne', eye: [0, 2.1, -3.0], target: [0, 3.4, -8], text: 'Taste the experience.' },
];
export const hotspots: { id: string; label: string; pos: V3; action: 'view' | 'tables' | 'menu' | 'builder'; view?: string }[] = [
  { id: 'h-rec', label: 'Réception', pos: [-6.1, 1.7, 2.9], action: 'view', view: 'reception' },
  { id: 'h-kit', label: 'Cuisine ouverte', pos: [-3.4, 1.9, -9], action: 'view', view: 'kitchen' },
  { id: 'h-menu', label: 'Voir la carte', pos: [0, 1.65, -8.1], action: 'menu' },
  { id: 'h-book', label: 'Réserver une table', pos: [-2.2, 1.5, -2.4], action: 'tables' },
  { id: 'h-booth', label: 'Banquettes', pos: [7.2, 1.8, -0.9], action: 'view', view: 'booths' },
  { id: 'h-build', label: 'Composer mon menu', pos: [3.6, 1.7, -7.7], action: 'builder' },
];

export type Mode = 'outside' | 'entering' | 'explore' | 'tables';

export class World {
  r: Renderer; rest: Restaurant; tweens = new Tweens(); mode: Mode = 'outside';
  eye: V3 = [0, 2.4, 17]; target: V3 = [0, 2.3, 0]; private fov = 0.95; private pointer = [0, 0];
  private keys = new Set<string>(); private raf = 0; private last = performance.now(); private drag?: { x: number; y: number; moved: number };
  private frames = 0; private slow = 0; private dirty = 3; private lastKey = ''; private roofOn = true; paused = false; low = false; view = 'hall';
  private selected: string | null = null; private hover: string | null = null; private taken = new Set<string>();
  dancing = false; private danceFrame = 0;
  onPick: (id: string) => void = () => {}; onFrame: () => void = () => {}; onQuality: (low: boolean) => void = () => {};
  private cleanup: (() => void)[] = [];

  constructor(public canvas: HTMLCanvasElement, low: boolean, private autoQuality: boolean) {
    this.low = low; this.r = new Renderer(canvas, low ? LOW : HIGH); this.rest = buildRestaurant();
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, fn as EventListener, o); this.cleanup.push(() => t.removeEventListener(k, fn as EventListener, o));
    };
    on(canvas, 'pointerdown', e => { this.drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
    on(canvas, 'pointermove', e => {
      this.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
      if (this.drag) {
        const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y; this.drag = { x: e.clientX, y: e.clientY, moved: this.drag.moved + Math.abs(dx) + Math.abs(dy) };
        if (this.mode === 'explore') this.look(dx * 0.004, dy * 0.003);
      } else if (this.mode === 'tables' || this.mode === 'explore') {
        const h = this.pickTable(e.clientX, e.clientY); canvas.style.cursor = h ? 'pointer' : 'default';
        if (h !== this.hover) { this.hover = h; this.paint(); }
      }
    });
    on(canvas, 'pointerup', e => {
      const tap = this.drag && this.drag.moved < 8; this.drag = undefined;
      if (!tap) return;
      const t = this.pickTable(e.clientX, e.clientY);
      if (this.mode === 'tables' && t) this.onPick(t);
      else if (this.mode === 'explore') { if (t) this.onPick(t); else this.walkTo(e.clientX, e.clientY); }
    });
    on(canvas, 'wheel', e => { if (this.mode === 'explore') this.step(-Math.sign(e.deltaY) * 0.55, 0); }, { passive: true });
    on(window, 'keydown', e => { if (!(e.target as HTMLElement).closest?.('input,select,textarea')) this.keys.add(e.code); });
    on(window, 'keyup', e => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
    on(window, 'resize', () => { this.dirty = 3; if (this.mode === 'tables') this.showTables(); });
    this.paint();
    this.raf = requestAnimationFrame(this.loop);
  }
  setLow(low: boolean) { this.low = low; this.autoQuality = false; this.r.setQuality(low ? LOW : HIGH); this.dirty = 3; this.onQuality(low); }

  setDancing(active: boolean) {
    this.dancing = active;
    this.rest.dancerNodes.forEach(n => { n.visible = active; });
    if (active) this.rest.animateDancer(performance.now() / 1000);
    this.dirty = 2;
  }
  invalidate() { this.dirty = 2; }
  /** Used by the on-screen arrows on touch devices. */
  hold(code: string, on: boolean) { if (on) this.keys.add(code); else this.keys.delete(code); }
  private look(dx: number, dy: number) {
    const d = sub(this.target, this.eye), len = Math.hypot(...d);
    let yaw = Math.atan2(d[0], d[2]), pitch = Math.asin(d[1] / len);
    yaw += dx; pitch = clamp(pitch + dy, -0.6, 0.5);
    this.target = [this.eye[0] + Math.sin(yaw) * Math.cos(pitch) * len, this.eye[1] + Math.sin(pitch) * len, this.eye[2] + Math.cos(yaw) * Math.cos(pitch) * len];
    this.dirty = 2;
  }
  private free(x: number, z: number) {
    if (x < -8.5 || x > 8.5 || z > 5.6 || z < -7.5) return false;
    return !this.rest.obstacles.some(([a, b, c, d]) => x > a - 0.15 && x < c + 0.15 && z > b - 0.15 && z < d + 0.15);
  }
  private step(forward: number, side: number) {
    this.tweens.to('cam', 0.001, () => {});
    const f = norm([this.target[0] - this.eye[0], 0, this.target[2] - this.eye[2]]), right = cross(f, [0, 1, 0]);
    const dx = f[0] * forward + right[0] * side, dz = f[2] * forward + right[2] * side;
    const stuck = !this.free(this.eye[0], this.eye[2]); // a viewpoint may sit above furniture: always let the visitor leave
    const nx = stuck || this.free(this.eye[0] + dx, this.eye[2]) ? dx : 0, nz = stuck || this.free(this.eye[0] + nx, this.eye[2] + dz) ? dz : 0;
    this.eye = [this.eye[0] + nx, this.eye[1], this.eye[2] + nz]; this.target = [this.target[0] + nx, this.target[1], this.target[2] + nz];
    this.dirty = 2;
  }
  private aim(): V3 {
    const tall = this.canvas.clientWidth < this.canvas.clientHeight && (this.mode === 'explore' || this.mode === 'entering');
    return tall ? [this.target[0], this.target[1] - 1.3, this.target[2]] : this.target;
  }
  private ray(x: number, y: number): V3 {
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((x - rect.left) / rect.width) * 2 - 1, ny = 1 - ((y - rect.top) / rect.height) * 2;
    const f = norm(sub(this.aim(), this.eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), t = Math.tan(this.fovNow() / 2), a = rect.width / rect.height;
    return norm([0, 1, 2].map(i => f[i] + r[i] * nx * t * a + u[i] * ny * t) as V3);
  }
  pickTable(x: number, y: number) {
    const d = this.ray(x, y); let best: string | null = null, dist = 1e9;
    for (const t of this.rest.tables) { const h = rayBox(this.eye, d, t.min, t.max); if (h !== null && h < dist) { dist = h; best = t.id; } }
    return best;
  }
  private walkTo(x: number, y: number) {
    const d = this.ray(x, y); if (d[1] >= -0.05) return;
    const k = -this.eye[1] / d[1]; let px = this.eye[0] + d[0] * k, pz = this.eye[2] + d[2] * k;
    px = clamp(px, -8.3, 8.3); pz = clamp(pz, -7.4, 5.4);
    if (!this.free(px, pz)) return;
    const f = norm([px - this.eye[0], 0, pz - this.eye[2]]);
    this.flyTo([px, 1.9, pz], [px + f[0] * 5, 1.45, pz + f[2] * 5], 1.2);
  }
  flyTo(eye: V3, target: V3, duration = 1.6, done?: () => void) {
    const e0 = [...this.eye] as V3, t0 = [...this.target] as V3;
    // long trips arc upwards so the camera passes over furniture
    const lift = Math.min(1.4, Math.hypot(eye[0] - e0[0], eye[2] - e0[2]) * 0.13);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) duration = 0.2;
    this.tweens.to('cam', duration, k => {
      this.eye = [0, 1, 2].map(i => lerp(e0[i], eye[i], k)) as V3; this.eye[1] += Math.sin(k * Math.PI) * lift;
      this.target = [0, 1, 2].map(i => lerp(t0[i], target[i], k)) as V3; this.dirty = 2;
    }, done);
  }
  goView(id: string) { const v = views.find(v => v.id === id)!; this.view = id; this.mode = 'explore'; this.rest.doors(1); this.paint(); this.flyTo(v.eye, v.target); }
  enter(done: () => void) {
    this.mode = 'entering';
    this.flyTo([0, 2.0, 9.4], [0, 1.9, 0], 1.3, () => {
      this.tweens.to('door', 1.5, k => { this.rest.doors(k); this.dirty = 2; });
      setTimeout(() => this.flyTo(views[0].eye, views[0].target, 2.6, () => { this.mode = 'explore'; done(); }), 700);
    });
  }
  exit() { this.mode = 'outside'; this.rest.doors(0); this.paint(); this.flyTo([0, 2.4, 17], [0, 2.3, 0], 1.8); }
  showTables() {
    this.rest.doors(1); this.mode = 'tables'; this.keys.clear();
    // leave room for the booking panel: right column in landscape, bottom sheet otherwise (see .sheet in index.css)
    const W = this.canvas.clientWidth || innerWidth, H = this.canvas.clientHeight || innerHeight;
    if (W > H && W >= 700) {
      const z = Math.max(1, (1.15 * H) / (W - 376)), sx = (3196 * z) / H;
      this.flyTo([sx, 12.8 * z, -1.4 + 10.4 * z], [sx, 0, -1.4]);
    } else this.flyTo([0, 18, 14], [0, 0, 3.2]);
    this.paint();
  }
  setTables(selected: string | null, unavailable: Set<string>) { this.selected = selected; this.taken = unavailable; this.paint(); }
  private paint() {
    this.rest.tables.forEach((t, i) => {
      const show = this.mode === 'tables' || this.hover === t.id;
      this.rest.glows[i].visible = show;
      this.rest.glows[i].glow = this.taken.has(t.id) ? [0.9, 0.015, 0.01] : this.selected === t.id ? [2.4, 0.42, 0.0] : this.hover === t.id ? [0.6, 2.4, 0.9] : [0.04, 0.85, 0.22];
    });
    this.dirty = 2;
  }
  private fovNow() { const a = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight); return a < 1 ? Math.min(1.45, this.fov / Math.pow(a, 0.55)) : this.fov; }
  private loop = (t: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const real = (t - this.last) / 1000, dt = Math.min(0.1, real); this.last = t;
    this.tweens.update(dt);
    if (this.paused || document.hidden) return;
    if (this.mode === 'explore' && this.keys.size) {
      const k = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
      const f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), s = k('KeyD', 'KeyD') - k('KeyA', 'KeyA'), turn = k('ArrowLeft', 'KeyQ') - k('ArrowRight', 'KeyE');
      if (f || s) this.step(f * dt * 3.2, s * dt * 3.2);
      if (turn) this.look(turn * dt * 1.6, 0);
    }
    if (this.dancing && this.mode !== 'outside' && t - this.danceFrame >= 33) {
      this.danceFrame = t;
      this.rest.animateDancer(t / 1000);
      this.dirty = Math.max(this.dirty, 1);
    }
    // subtle parallax following the mouse
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || this.mode === 'tables' || matchMedia('(pointer: coarse)').matches;
    const px = still || this.drag ? 0 : this.pointer[0] * 0.09, py = still || this.drag ? 0 : this.pointer[1] * 0.05;
    const eye: V3 = [this.eye[0] + px, this.eye[1] - py, this.eye[2]];
    const roof = this.eye[1] < 4.5;
    if (roof !== this.roofOn) { this.roofOn = roof; this.rest.scene.nodes.forEach(n => n.roof && (n.visible = roof)); this.dirty = 2; }
    // render only when something changed: saves battery and heat
    const target = this.aim();
    const key = [...eye, ...target, this.canvas.clientWidth, this.canvas.clientHeight].map(v => v.toFixed(3)).join();
    if (key === this.lastKey && this.dirty <= 0) return;
    this.lastKey = key; this.dirty--;
    this.r.render(this.rest.scene, { eye, target, fov: this.fovNow() });
    this.onFrame();
    if (this.autoQuality && !this.low && this.frames < 90) {
      this.frames++; if (this.frames > 10 && real > 0.045) this.slow++;
      if (this.slow > 30) this.setLow(true);
    }
  };
  dispose() { cancelAnimationFrame(this.raf); this.cleanup.forEach(f => f()); this.r.release(this.rest.scene.nodes); }
}
