export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export class Tweens {
  private list: { t: number; d: number; fn: (k: number) => void; done?: () => void; tag: string }[] = [];
  to(tag: string, d: number, fn: (k: number) => void, done?: () => void) {
    this.list = this.list.filter(a => a.tag !== tag); this.list.push({ t: 0, d, fn, done, tag });
  }
  update(dt: number) {
    for (const a of [...this.list]) {
      a.t += dt; const k = Math.min(1, a.t / a.d); a.fn(ease(k));
      if (k === 1) { this.list = this.list.filter(x => x !== a); a.done?.(); }
    }
  }
  busy(tag: string) { return this.list.some(a => a.tag === tag); }
}
