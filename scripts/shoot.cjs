/**
 * Renders the product photos and restaurant views from the 3D models, and exports GLB models + PNG textures.
 * Needs Playwright + Chrome/Chromium.
 * Usage: node scripts/shoot.cjs [productId ...]
 */
const fs = require('fs'), path = require('path'), os = require('os');
const esbuild = require('esbuild'), { chromium } = require('playwright');
const root = path.join(__dirname, '..');

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'daryl-shoot-'));
  await esbuild.build({ entryPoints: [path.join(__dirname, 'shoot-entry.ts')], outfile: path.join(tmp, 's.js'), bundle: true, nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean) });
  fs.writeFileSync(path.join(tmp, 's.html'), '<body style="margin:0"><canvas id="c" style="display:block"></canvas><script src="s.js"></script>');
  const exe = process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  const args = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])];
  const browser = await chromium.launch({ executablePath: exe, args });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
  await page.goto('file://' + path.join(tmp, 's.html'));
  const save = (rel, url) => { fs.writeFileSync(path.join(root, 'public/assets', rel), Buffer.from(url.split(',')[1], 'base64')); console.log(rel); };
  const wanted = process.argv.slice(2);
  const ids = await page.evaluate(() => window.productIds);
  for (const id of ids.filter(i => !wanted.length || wanted.includes(i))) save(`products/${id}.webp`, await page.evaluate(i => window.shootProduct(i), id));
  if (!wanted.length) for (const v of ['facade', 'salle']) save(`views/${v}.webp`, await page.evaluate(n => window.shootView(n), v));
  if (!wanted.length) {
    const out = path.join(root, 'assets-3d');
    fs.mkdirSync(path.join(out, 'modeles'), { recursive: true }); fs.mkdirSync(path.join(out, 'textures'), { recursive: true });
    for (const id of [...ids, 'restaurant']) fs.writeFileSync(path.join(out, 'modeles', id + '.glb'), Buffer.from(await page.evaluate(i => window.modelGLB(i), id), 'base64'));
    for (const t of await page.evaluate(() => window.textureNames)) fs.writeFileSync(path.join(out, 'textures', t + '.png'), Buffer.from((await page.evaluate(n => window.texturePNG(n), t)).split(',')[1], 'base64'));
    console.log('assets-3d: modèles GLB et textures PNG');
  }
  await browser.close();
})();
