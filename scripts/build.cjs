/** Builds the static site into site/. Usage: node scripts/build.cjs */
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild'), { compile } = require('tailwindcss');
const root = path.join(__dirname, '..'), dist = path.join(root, 'site');
const nodePaths = (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean);

const sources = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? sources(path.join(dir, e.name)) : [path.join(dir, e.name)]);

(async () => {
  fs.mkdirSync(dist, { recursive: true });
  fs.cpSync(path.join(root, 'public'), dist, { recursive: true });
  await esbuild.build({
    entryPoints: [path.join(root, 'src/main.tsx')], outfile: path.join(dist, 'app.js'), bundle: true, format: 'iife',
    minify: true, target: 'es2022', jsx: 'automatic', nodePaths, define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'eof',
  });
  // Tailwind
  const tw = path.dirname(require.resolve('tailwindcss/package.json'));
  const compiler = await compile(fs.readFileSync(path.join(root, 'src/index.css'), 'utf8'), {
    base: root, loadStylesheet: async () => ({ base: tw, content: fs.readFileSync(path.join(tw, 'index.css'), 'utf8') }),
  });
  const candidates = new Set();
  for (const f of sources(path.join(root, 'src')).filter(f => f.endsWith('.tsx'))) for (const t of fs.readFileSync(f, 'utf8').split(/[\s"'`{}<>=;]+/)) if (t) candidates.add(t);
  // fonts are inlined: browsers refuse to load font files from a page opened with file://
  const face = (name, file, weight) => `@font-face{font-family:"${name}";font-weight:${weight};font-display:swap;src:url(data:font/ttf;base64,${fs.readFileSync(path.join(root, 'public/assets/fonts', file)).toString('base64')}) format("truetype")}`;
  fs.writeFileSync(path.join(dist, 'app.css'), face('Anton', 'Anton-Regular.ttf', 400) + face('DM Sans', 'DMSans.ttf', '100 1000') + compiler.build([...candidates]));
  fs.writeFileSync(path.join(dist, 'index.html'), `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>DARYL'S FOOD — Taste the experience.</title>
<meta name="description" content="Visitez le restaurant Daryl's Food en 3D, réservez une table et composez votre menu.">
<meta name="theme-color" content="#100e0d">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='%23100e0d'/><text x='32' y='47' font-family='Impact,sans-serif' font-size='42' text-anchor='middle' fill='%23ff7a1a'>D</text></svg>">
<link rel="stylesheet" href="app.css">
</head>
<body>
<div id="root"></div>
<noscript>Activez JavaScript pour visiter Daryl's Food.</noscript>
<script defer src="app.js"></script>
</body>
</html>
`);
  for (const f of ['app.js', 'app.css']) console.log(f, (fs.statSync(path.join(dist, f)).size / 1024).toFixed(0) + ' Ko');
})().catch(e => { console.error(e); process.exit(1); });
