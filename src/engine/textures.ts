import { rng } from './math';
/** All surface textures are generated at runtime on 2D canvases (no downloads, works from file://). */
type Draw = (c: CanvasRenderingContext2D, s: number, r: () => number) => void;
const cache = new Map<string, HTMLCanvasElement>();

function speckle(c: CanvasRenderingContext2D, s: number, r: () => number, n: number, colors: string[], min: number, max: number, alpha = 0.5) {
  for (let k = 0; k < n; k++) {
    c.globalAlpha = r() * alpha; c.fillStyle = colors[(r() * colors.length) | 0];
    const x = r() * s, y = r() * s, z = min + r() * (max - min);
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { c.beginPath(); c.arc(x + dx, y + dy, z, 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
}
const fill = (c: CanvasRenderingContext2D, s: number, col: string) => { c.fillStyle = col; c.fillRect(0, 0, s, s); };
const organic = (base: string, tones: string[], n = 1400, max = 14): Draw => (c, s, r) => {
  fill(c, s, base); speckle(c, s, r, n / 4, tones, max, max * 2.5, 0.25); speckle(c, s, r, n, tones, 1, max / 2, 0.55);
};

const recipes: Record<string, Draw> = {
  wood: (c, s, r) => {
    fill(c, s, '#70492d');
    for (let p = 0; p < 4; p++) {
      c.fillStyle = `hsl(${22 + r() * 8},${38 + r() * 12}%,${22 + r() * 12}%)`; c.fillRect(p * s / 4, 0, s / 4 - 2, s);
      for (let k = 0; k < 40; k++) {
        c.strokeStyle = r() > 0.5 ? '#2e1a0e' : '#a5764d'; c.globalAlpha = r() * 0.4; c.lineWidth = 0.5 + r() * 2;
        const x = p * s / 4 + r() * s / 4; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r() * 14 - 7, s * 0.33, x + r() * 14 - 7, s * 0.66, x, s); c.stroke();
      }
      c.globalAlpha = 1;
    }
  },
  floor: (c, s, r) => {
    fill(c, s, '#090807');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = `hsl(20,6%,${13 + r() * 3}%)`; c.fillRect(i * s / 2 + 2, j * s / 2 + 2, s / 2 - 4, s / 2 - 4);
    }
    speckle(c, s, r, 1800, ['#000', '#776b60', '#2c2420'], 0.5, 3, 0.45);
    for (let k = 0; k < 9; k++) {
      c.strokeStyle = '#b9a892'; c.globalAlpha = 0.06 + r() * 0.09; c.lineWidth = r() * 1.6;
      let x = r() * s, y = r() * s; c.beginPath(); c.moveTo(x, y);
      for (let t = 0; t < 8; t++) { x += r() * 70 - 20; y += r() * 60 - 30; c.lineTo(x, y); } c.stroke();
    }
    c.globalAlpha = 1;
  },
  brick: (c, s, r) => {
    fill(c, s, '#1b1614'); const h = s / 8, w = s / 4;
    for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) {
      c.fillStyle = `hsl(${9 + r() * 7},${32 + r() * 12}%,${17 + r() * 6}%)`; c.fillRect(i * w + (j % 2) * w / 2 + 2, j * h + 2, w - 4, h - 4);
    }
    speckle(c, s, r, 2200, ['#000', '#c08a6a'], 0.5, 2.5, 0.35);
  },
  plaster: organic('#302b29', ['#1d1a19', '#4a433f'], 900, 22),
  asphalt: organic('#151516', ['#000', '#47474a'], 3000, 4),
  leather: organic('#8e2b1d', ['#5c160d', '#b4452f'], 2600, 6),
  marble: (c, s, r) => {
    fill(c, s, '#eadfcd'); speckle(c, s, r, 200, ['#c9b699', '#fff8ec'], 10, 45, 0.25);
    for (let k = 0; k < 12; k++) {
      c.strokeStyle = '#8d7c66'; c.globalAlpha = r() * 0.35; c.lineWidth = r() * 2;
      let x = r() * s, y = 0; c.beginPath(); c.moveTo(x, y); while (y < s) { x += r() * 50 - 25; y += r() * 40; c.lineTo(x, y); } c.stroke();
    }
    c.globalAlpha = 1;
  },
  bun: organic('#c77a2c', ['#a85512', '#e5a34e', '#8f450e'], 1100, 22),
  crumb: organic('#ecc77f', ['#d9a45a', '#fbe4ad', '#c58b43'], 2000, 9),
  meat: organic('#4a2415', ['#1c0b05', '#7b4023', '#a15a2c'], 2400, 10),
  cheese: organic('#f5ae1b', ['#e89a0c', '#ffc640'], 700, 16),
  lettuce: (c, s, r) => {
    fill(c, s, '#63a52b'); speckle(c, s, r, 600, ['#3f7d18', '#9ccf4b'], 4, 24, 0.5);
    c.strokeStyle = '#cfe79a'; c.globalAlpha = 0.5;
    for (let k = 0; k < 30; k++) { c.lineWidth = r() * 3; c.beginPath(); c.moveTo(s / 2, s / 2); c.quadraticCurveTo(r() * s, r() * s, r() * s, r() * s); c.stroke(); }
    c.globalAlpha = 1;
  },
  tomato: (c, s, r) => {
    fill(c, s, '#c8241a'); speckle(c, s, r, 500, ['#8f100a', '#ef5a3c'], 3, 18, 0.55);
    speckle(c, s, r, 90, ['#ffd58a'], 2, 4, 1);
  },
  crust: organic('#cf8a3c', ['#8c4a15', '#eeb566', '#5e2d0a'], 1200, 18),
  pizza: (c, s, r) => {
    fill(c, s, '#f0b63c'); speckle(c, s, r, 420, ['#a8210c', '#d4541c'], 7, 26, 0.75);
    speckle(c, s, r, 500, ['#ffe08a', '#fff0bd'], 4, 20, 0.7); speckle(c, s, r, 200, ['#8a4a10'], 2, 9, 0.6);
  },
  fried: organic('#c8771f', ['#8a4408', '#f0ae45', '#ffd078'], 2600, 9),
  potato: organic('#f2bd48', ['#d68f1d', '#ffdd80'], 900, 14),
  dough: organic('#d99b4e', ['#a96a26', '#f0c27c'], 900, 16),
  cake: organic('#4a2212', ['#2a1007', '#6d381d'], 1800, 9),
};

export function texture(name: string): HTMLCanvasElement {
  let cv = cache.get(name);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = cv.height = 512;
    let seed = 7; for (const ch of name) seed = seed * 31 + ch.charCodeAt(0);
    recipes[name](cv.getContext('2d')!, 512, rng(seed)); cache.set(name, cv);
  }
  return cv;
}
