/** Minimal binary glTF 2.0 writer for the procedural models (Blender, Windows 3D viewer, three.js…). */
import type { Node } from '../src/engine/renderer';
import { identity } from '../src/engine/math';
import { texture } from '../src/engine/textures';

export function base64(data: Uint8Array) {
  let s = '';
  for (let i = 0; i < data.length; i += 0x8000) s += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(s);
}
const linear = (hex: string) => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

export function toGLB(nodes: Node[], name: string): Uint8Array {
  const json: any = { asset: { version: '2.0', generator: "Daryl's Food" }, scene: 0, scenes: [{ name, nodes: [] as number[] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [], textures: [], images: [], samplers: [{ wrapS: 10497, wrapT: 10497 }] };
  const chunks: Uint8Array[] = [];
  let size = 0;
  const view = (bytes: Uint8Array, target?: number) => {
    json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target ? { target } : {}) });
    const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4); padded.set(bytes); chunks.push(padded); size += padded.length;
    return json.bufferViews.length - 1;
  };
  const accessor = (arr: Float32Array | Uint32Array, type: 'SCALAR' | 'VEC2' | 'VEC3', bounds = false) => {
    const n = type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : 3;
    const a: any = { bufferView: view(new Uint8Array(arr.buffer), type === 'SCALAR' ? 34963 : 34962), componentType: type === 'SCALAR' ? 5125 : 5126, count: arr.length / n, type };
    if (bounds) {
      a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < arr.length; i++) { a.min[i % 3] = Math.min(a.min[i % 3], arr[i]); a.max[i % 3] = Math.max(a.max[i % 3], arr[i]); }
    }
    json.accessors.push(a); return json.accessors.length - 1;
  };
  const images = new Map<string, number>(), materials = new Map<string, number>();
  const material = (m: Node['mat']) => {
    const key = JSON.stringify(m);
    if (materials.has(key)) return materials.get(key)!;
    const color = linear(m.color ?? '#ffffff');
    const out: any = { doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...color, m.alpha ?? 1], metallicFactor: m.metal ?? 0, roughnessFactor: m.rough ?? 0.6 } };
    if ((m.alpha ?? 1) < 1) out.alphaMode = 'BLEND';
    if (m.map) {
      if (!images.has(m.map)) {
        const png = Uint8Array.from(atob(texture(m.map).toDataURL('image/jpeg', 0.9).split(',')[1]), c => c.charCodeAt(0));
        json.images.push({ name: m.map, mimeType: 'image/jpeg', bufferView: view(png) }); json.textures.push({ sampler: 0, source: json.images.length - 1 });
        images.set(m.map, json.textures.length - 1);
      }
      out.pbrMetallicRoughness.baseColorTexture = { index: images.get(m.map) };
    }
    if (m.emissive) {
      out.emissiveFactor = color.map(c => c * Math.min(1, m.emissive!));
      if (m.emissive > 1) { out.extensions = { KHR_materials_emissive_strength: { emissiveStrength: m.emissive } }; json.extensionsUsed = ['KHR_materials_emissive_strength']; }
    }
    json.materials.push(out); materials.set(key, json.materials.length - 1); return json.materials.length - 1;
  };

  for (const node of nodes) {
    if (node.visible === false || !node.geo.i.length) continue;
    const pos = new Float32Array(node.geo.p), nor = new Float32Array(node.geo.n), uv = new Float32Array(node.geo.uv), idx = new Uint32Array(node.geo.i);
    const M = node.model ?? identity(), tile = node.mat.tile;
    for (let k = 0; k < nor.length; k += 3) {
      const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]);
      if (l < 1e-6) nor.set([0, 1, 0], k); else { nor[k] /= l; nor[k + 1] /= l; nor[k + 2] /= l; }
      if (tile) { // same world-space mapping as the renderer
        const [x, y, z] = [0, 1, 2].map(r => M[r] * pos[k] + M[4 + r] * pos[k + 1] + M[8 + r] * pos[k + 2] + M[12 + r]);
        const ax = Math.abs(nor[k]), ay = Math.abs(nor[k + 1]), az = Math.abs(nor[k + 2]);
        const [u, v] = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y];
        uv.set([u * tile, v * tile], (k / 3) * 2);
      }
    }
    // round to power-of-two steps: invisible, and the files compress far better
    for (const [arr, step] of [[pos, 4096], [nor, 256], [uv, 1024]] as const) for (let k = 0; k < arr.length; k++) arr[k] = Math.round(arr[k] * step) / step;
    for (let t = 0; t < idx.length; t += 3) { // make the winding agree with the normals
      const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
      const e = [0, 1, 2].map(i => pos[b + i] - pos[a + i]), f = [0, 1, 2].map(i => pos[c + i] - pos[a + i]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      if (n.reduce((s, v, i) => s + v * (nor[a + i] + nor[b + i] + nor[c + i]), 0) < 0) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
    }
    json.meshes.push({ primitives: [{ attributes: { POSITION: accessor(pos, 'VEC3', true), NORMAL: accessor(nor, 'VEC3'), TEXCOORD_0: accessor(uv, 'VEC2') }, indices: accessor(idx, 'SCALAR'), material: material(node.mat) }] });
    json.nodes.push({ mesh: json.meshes.length - 1, matrix: Array.from(M) });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  if (!json.images.length) { delete json.images; delete json.textures; delete json.samplers; }
  json.buffers.push({ byteLength: size });
  let text = JSON.stringify(json); while (new TextEncoder().encode(text).length % 4) text += ' ';
  const head = new TextEncoder().encode(text);
  const out = new Uint8Array(12 + 8 + head.length + 8 + size), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, head.length, true); dv.setUint32(16, 0x4e4f534a, true); out.set(head, 20);
  let o = 20 + head.length; dv.setUint32(o, size, true); dv.setUint32(o + 4, 0x004e4942, true); o += 8;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
