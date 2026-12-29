import { Renderer, Quality, HIGH, LOW } from './renderer';
import { studioScene, Item } from '../scene/food';
import { V3 } from './math';

/** Turntable for dishes. Drag to rotate. */
export class FoodViewer {
  private r: Renderer; private s?: ReturnType<typeof studioScene>; private angle = 0.5; private tilt = 0.36;
  private raf = 0; private drag = false; private last = [0, 0]; private born = 0; private group = false; private sway = 0; private touched = false;
  constructor(private canvas: HTMLCanvasElement, q: Quality = HIGH) {
    this.r = new Renderer(canvas, { ...q, reflect: false, shadow: 1024, ssao: q === HIGH }); this.r.transparentBackground = true;
    canvas.onpointerdown = e => { this.drag = true; this.touched = true; this.last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointerup = canvas.onpointercancel = () => (this.drag = false);
    canvas.onpointermove = e => {
      if (!this.drag) return;
      this.angle -= (e.clientX - this.last[0]) * 0.01; this.tilt = Math.min(1.2, Math.max(0.1, this.tilt + (e.clientY - this.last[1]) * 0.006)); this.last = [e.clientX, e.clientY];
    };
    let prev = performance.now();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t;
      if (!this.s || !canvas.clientWidth) return;
      if (!this.drag && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // a single dish turns around; a whole meal only sways so that every item stays visible
        if (!this.group) this.angle += dt * 0.45;
        else if (!this.touched) { this.sway += dt * 0.5; this.angle = Math.sin(this.sway) * 0.32; }
      }
      const k = Math.min(1, (t - this.born) / 700), e = 1 - (1 - k) ** 3;
      const aspect = canvas.clientWidth / canvas.clientHeight;
      const d = this.s.dist * 1.1 * (1 + (1 - e) * 0.5) * Math.max(1, 1.05 / aspect);
      const a = this.angle - (1 - e) * 1.6, ty = this.s.targetY;
      const eye: V3 = [Math.sin(a) * Math.cos(this.tilt) * d, ty + Math.sin(this.tilt) * d, Math.cos(a) * Math.cos(this.tilt) * d];
      this.r.render(this.s.scene, { eye: [eye[0], eye[1] - ty * 0.12, eye[2]], target: [0, ty * 0.88, 0], fov: this.s.fov });
    };
    this.raf = requestAnimationFrame(loop);
  }
  show(items: Item[], intro = true) {
    if (this.s) this.r.release(this.s.scene.nodes);
    this.s = studioScene(items); this.group = items.length > 1; if (intro) { this.born = performance.now(); this.touched = false; }
  }
  dispose() {
    cancelAnimationFrame(this.raf); if (this.s) this.r.release(this.s.scene.nodes);
    this.r.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
export { LOW };
