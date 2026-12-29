/** End-to-end walkthrough of the built site (needs Playwright + Chrome). Usage: node scripts/test.cjs [shotsDir] */
const fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const out = path.resolve(process.argv[2] || 'test-shots'); fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.join(__dirname, '..', 'site', 'index.html');
const n = s => Number(s.replace(/\D/g, ''));

(async () => {
  const exe = process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  const browser = await chromium.launch({ executablePath: exe, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])] });
  const errors = [];
  const open = async (opts, suffix = '') => {
    const page = await (await browser.newContext(opts)).newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(url + suffix);
    await page.waitForSelector('.loader-out', { state: 'attached' });
    return page;
  };
  const shot = async (p, name, wait = 1500) => { await p.waitForTimeout(wait); await p.screenshot({ path: path.join(out, name + '.png') }); console.log('capture', name); };
  const nav = (p, id) => p.locator(`[data-nav="${id}"]:visible`).first().click();
  const settle = p => p.waitForFunction(() => !window.daryl || !window.daryl.tweens.busy('cam'), null, { polling: 500 });

  /* ---- desktop ---- */
  const p = await open({ viewport: { width: 1280, height: 800 } });
  await p.evaluate(() => window.daryl.setLow(false));
  await shot(p, '01-entree', 2500);
  await p.getByTestId('enter').click();
  await p.waitForSelector('nav[aria-label="Points de vue"]');
  await shot(p, '02-salle', 3000);
  for (const [label, name] of [['Réception', '03-reception'], ['Cuisine', '04-cuisine'], ['Banquettes', '05-banquettes']]) {
    await p.getByRole('navigation', { name: 'Points de vue' }).getByRole('button', { name: label }).click();
    await p.waitForTimeout(500); await settle(p); await shot(p, name, 2000);
  }

  /* free walking: keyboard moves the camera, obstacles stop it */
  const before = await p.evaluate(() => [...window.daryl.eye]);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(3000); await p.keyboard.up('KeyW');
  assert.notDeepStrictEqual(await p.evaluate(() => [...window.daryl.eye]), before, 'keyboard walking');

  /* table booking */
  await nav(p, 'tables'); await p.waitForTimeout(500); await settle(p);
  const freeBtn = p.locator('[aria-label="Tables"] button[aria-label$="libre"]').first();
  const tableId = await freeBtn.innerText(); await freeBtn.click();
  await shot(p, '06-tables', 2500);
  // clicking the 3D table itself selects it too
  const other = await p.evaluate(sel => {
    const w = window.daryl;
    for (const t of w.rest.tables) { if (t.id === sel) continue; const s = w.r.project([t.pos[0], 0.8, t.pos[2]]); if (s && s[0] > 40 && s[0] < 850 && w.pickTable(s[0], s[1]) === t.id) return { id: t.id, x: s[0], y: s[1] }; }
  }, tableId);
  await p.mouse.click(other.x, other.y);
  await p.waitForFunction(id => document.querySelector('[aria-label="Tables"] button[aria-pressed="true"]')?.textContent === id, other.id);
  await freeBtn.click();
  await p.getByRole('button', { name: 'Choisir cette table' }).click();
  await p.getByRole('button', { name: 'Confirmer la réservation' }).click();
  await p.getByText('Indiquez votre nom.').waitFor();
  await p.fill('input[name="guestName"]', 'Awa Test');
  await p.getByRole('button', { name: 'Confirmer la réservation' }).click();
  await p.getByText('Réservation de démonstration').waitFor(); await shot(p, '07-reservation', 800);
  await p.getByRole('button', { name: 'Nouvelle réservation' }).click();
  assert((await p.locator('[aria-label="Tables"] button', { hasText: new RegExp(`^${tableId}$`) }).getAttribute('aria-label')).endsWith('occupée'), 'booked table becomes unavailable');

  /* menu */
  await nav(p, 'menu'); await shot(p, '08-carte', 4000);
  await p.getByRole('button', { name: /Cheddar en plus/ }).click();
  await p.getByRole('button', { name: 'Augmenter' }).click();
  await p.getByRole('button', { name: /^Ajouter ·/ }).click(); // (4500 + 300) x 2
  await p.getByRole('navigation', { name: 'Catégories' }).getByRole('button', { name: 'Pizzas' }).click();
  await shot(p, '09-pizzas', 4000);

  /* composer: burger 4500 + frites 1000 + cola 700 + oeuf 400 + 2 sauces (200) - remise 500 = 6300 */
  await nav(p, 'builder');
  const step = async name => p.getByRole('button', { name }).first().click();
  await step(/Le Daryl's Signature/); await step('Suivant'); await step(/Frites Maison/); await step('Suivant'); await step(/Cola Glacé/); await step('Suivant');
  await step(/Œuf au plat/); await step('Suivant'); await step('Sauce Daryl'); await step('Piment maison');
  assert.strictEqual(n(await p.getByTestId('meal-total').innerText()), 6300, 'meal price');
  await shot(p, '10-composer', 5000);
  await step('Ajouter');

  /* cart: 9600 + 6300 = 15900 */
  assert.strictEqual(n(await p.getByTestId('cart-total').innerText()), 15900, 'cart total');
  const cart = p.getByRole('dialog', { name: 'Panier' });
  await cart.getByRole('button', { name: 'Augmenter' }).nth(1).click();
  assert.strictEqual(n(await p.getByTestId('cart-total').innerText()), 22200, 'quantity change');
  await cart.getByRole('button', { name: 'Diminuer' }).nth(1).click();
  await shot(p, '11-panier', 1000);
  await cart.getByRole('button', { name: 'Commander' }).click();
  await cart.getByRole('radio', { name: 'Livraison' }).click();
  assert.strictEqual(n(await p.getByTestId('order-total').innerText()), 16900, 'delivery fee');
  await cart.getByRole('button', { name: 'Confirmer (démo)' }).click();
  await cart.getByText('Indiquez l’adresse de livraison.').waitFor();
  await cart.locator('input[name="name"]').fill('Awa Test'); await cart.locator('input[name="phone"]').fill('+225 07 00 00 00 00'); await cart.locator('input[name="address"]').fill('Rue des Jardins, Cocody');
  await shot(p, '12-commande', 1000);
  await cart.getByRole('button', { name: 'Confirmer (démo)' }).click();
  await cart.getByText('non payée').waitFor(); await shot(p, '13-confirmation', 1000);
  const orders = await p.evaluate(() => JSON.parse(localStorage.getItem('daryl.orders')));
  assert(orders.length === 1 && orders[0].total === 16900 && orders[0].paid === false, 'order stored as unpaid');
  await cart.getByRole('button', { name: 'Retour au restaurant' }).click();
  await nav(p, 'tour'); await p.waitForTimeout(500); await settle(p);

  /* sound toggle */
  await p.getByRole('button', { name: 'Activer le son' }).click();
  await p.getByRole('button', { name: 'Couper le son' }).click();

  /* ---- phone ---- */
  const m = await open({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await shot(m, '20-mobile-entree', 2500);
  await m.getByTestId('enter').click(); await m.waitForSelector('nav[aria-label="Points de vue"]'); await shot(m, '21-mobile-salle', 2500);
  await nav(m, 'tables'); await m.waitForTimeout(500); await settle(m); await shot(m, '22-mobile-tables', 2500);
  await nav(m, 'menu'); await shot(m, '23-mobile-carte', 4000);
  await nav(m, 'builder'); await m.getByRole('button', { name: /Inferno/ }).click(); await shot(m, '24-mobile-composer', 4000);
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(overflow <= 0, 'no horizontal overflow on phone');

  /* ---- tablets ---- */
  for (const [name, width, height] of [['40-tablette-portrait', 820, 1180], ['41-tablette-paysage', 1024, 768]]) {
    const t = await open({ viewport: { width, height }, hasTouch: true });
    await t.getByTestId('enter').click(); await t.waitForSelector('nav[aria-label="Points de vue"]');
    await nav(t, 'tables'); await t.waitForTimeout(500); await settle(t); await shot(t, name + '-tables', 2500);
    await nav(t, 'menu'); await shot(t, name + '-carte', 4000);
  }

  /* ---- 2D fallback ---- */
  const f = await open({ viewport: { width: 1280, height: 800 } }, '?2d');
  await shot(f, '30-2d-entree', 1500);
  await f.getByTestId('enter').click(); await shot(f, '31-2d-salle', 1500);
  await nav(f, 'tables'); await f.locator('[aria-label="Tables"] button[aria-label$="libre"]').first().click(); await shot(f, '32-2d-plan', 1200);
  await nav(f, 'menu'); await shot(f, '33-2d-carte', 1500);

  await browser.close();
  assert.deepStrictEqual(errors, [], 'no page errors');
  console.log('OK — tout le parcours est passé');
})().catch(e => { console.error('ÉCHEC', e.message); process.exit(1); });
