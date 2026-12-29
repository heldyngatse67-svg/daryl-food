import { Renderer, HIGH, Scene, Camera } from '../src/engine/renderer';
import { studioScene } from '../src/scene/food';
import { buildRestaurant } from '../src/scene/restaurant';
import { products } from '../src/data/catalogue';
import { rng, norm, V3 } from '../src/engine/math';
import { toGLB, base64 } from './glb';
import { texture } from '../src/engine/textures';
import { foodNodes } from '../src/scene/food';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new Renderer(canvas, { ...HIGH, dpr: 1, shadow: 1024 }, true);

/** Averages many renders with a jittered key light and camera: soft shadows and clean edges. */
function accumulate(scene: Scene, cam: Camera, w: number, h: number, samples: number, soft: number) {
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  const g = tmp.getContext('2d', { willReadFrequently: true })!;
  const sum = new Float32Array(w * h * 4), r = rng(5);
  for (let s = 0; s < samples; s++) {
    const sunDir = norm(scene.sunDir.map(v => v + (r() - 0.5) * soft) as V3);
    renderer.render({ ...scene, sunDir }, cam, [r() - 0.5, r() - 0.5]);
    g.clearRect(0, 0, w, h); g.drawImage(canvas, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; sum[i] += d[i] * a; sum[i + 1] += d[i + 1] * a; sum[i + 2] += d[i + 2] * a; sum[i + 3] += d[i + 3]; }
  }
  const out = g.createImageData(w, h);
  for (let i = 0; i < sum.length; i += 4) {
    const a = sum[i + 3] / samples, k = a > 0 ? 255 / (a * samples) : 0;
    out.data[i] = sum[i] * k; out.data[i + 1] = sum[i + 1] * k; out.data[i + 2] = sum[i + 2] * k; out.data[i + 3] = a;
  }
  g.putImageData(out, 0, 0);
  return tmp.toDataURL('image/webp', 0.9);
}

Object.assign(window, {
  productIds: products.map(p => p.id),
  textureNames: ['wood', 'floor', 'brick', 'plaster', 'asphalt', 'leather', 'marble', 'bun', 'crumb', 'meat', 'cheese', 'lettuce', 'tomato', 'crust', 'pizza', 'fried', 'potato', 'dough', 'cake'],
  texturePNG: (name: string) => texture(name).toDataURL('image/png'),
  modelGLB(id: string) {
    if (id !== 'restaurant') return base64(toGLB(foodNodes(id).nodes, id));
    const rest = buildRestaurant();
    rest.glows.forEach(g => (g.visible = false)); // the table-status rings are interface elements
    return base64(toGLB(rest.scene.nodes, id));
  },
  shootProduct(id: string) {
    const s = studioScene([{ id }], false);
    // a soft ground disc would cut the cut-out: photos are floating objects with self-shadowing
    const d = s.dist * 0.93, a = 0.5, t = 0.38;
    renderer.transparentBackground = true;
    const url = accumulate(s.scene, { eye: [Math.sin(a) * Math.cos(t) * d, s.targetY + Math.sin(t) * d, Math.cos(a) * Math.cos(t) * d], target: [0, s.targetY, 0], fov: s.fov }, 512, 512, 20, 0.28);
    renderer.release(s.scene.nodes);
    return url;
  },
  shootView(name: string) {
    const rest = buildRestaurant();
    rest.glows.forEach(g => (g.visible = false));
    rest.doors(name === 'facade' ? 0 : 1);
    renderer.transparentBackground = false;
    const cam: Camera = name === 'facade' ? { eye: [0, 2.4, 17], target: [0, 2.3, 0], fov: 0.95 } : { eye: [0, 2.3, 5.2], target: [0, 1.8, -6], fov: 0.95 };
    const url = accumulate(rest.scene, cam, 1600, 900, 6, 0.08);
    renderer.release(rest.scene.nodes);
    return url;
  },
});
