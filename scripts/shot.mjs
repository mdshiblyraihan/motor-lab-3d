// Runs on GitHub: opens the built file, loads every motor, fails on any error, saves pictures.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(240000);
await page.addInitScript(() => (window.__still = true));
const errors = [];
let current = 'start';
page.on('pageerror', (e) => errors.push(`${current}: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`${current}: ${m.text()}`));

await page.goto(pathToFileURL('dist/index.html').href);
await page.waitForFunction(() => window.__app);
const shot = async (name) => {
  const t = Date.now();
  // Enough frames for eased movements to settle and the scope to fill a little.
  await page.evaluate(() => window.__app.render(30));
  console.log(`${name} rendered in ${Date.now() - t} ms`);
  await page.screenshot({ path: `shots/${name}.jpg`, type: 'jpeg', quality: 78 });
  console.log(`${name} ${Date.now() - t} ms`);
};

for (const id of await page.evaluate(() => window.__app.ids)) {
  current = id;
  await page.evaluate((i) => window.__app.load(i), id);
  if (!(await page.evaluate(() => window.__app.parts()))) errors.push(`${id}: no parts`);
  await shot(id);
}

current = 'hero';
await page.evaluate(() => window.__app.load('im-cage'));
await page.evaluate(() => window.__app.set({ cut: false }));
await shot('hero-closed');
await page.evaluate(() => window.__app.set({ explode: 1 }));
await shot('hero-exploded');
await page.evaluate(() => window.__app.set({ explode: 0 }));
await page.evaluate(() => window.__app.front());
await shot('hero-front');
await page.evaluate(() => window.__app.assemble());
await shot('hero-assembly');
await page.evaluate(() => { for (let i = 0; i < 11; i++) document.querySelector('#next').click(); });
await shot('hero-assembly-mid');

await page.setViewportSize({ width: 390, height: 780 });
// Without a live loop the resize event needs a moment to arrive.
await page.waitForTimeout(1500);
await page.evaluate(() => window.__app.load('im-cage'));
await shot('phone');

await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('all motors loaded without errors');
