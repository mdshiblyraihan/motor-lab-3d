// Runs on GitHub. "thumbs" draws the catalogue pictures; otherwise every motor is opened in
// every view, any error fails the run, and pictures are saved for review.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const thumbs = process.argv[2] === 'thumbs';
const SHARDS = 10;
const shard = Number(process.env.SHARD ?? 0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
page.setDefaultTimeout(240000);
await page.addInitScript(() => (window.__still = true));
const errors = [];
let current = 'start';
page.on('pageerror', (e) => errors.push(`${current}: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`${current}: ${m.text()}`));
await page.goto(pathToFileURL('dist/index.html').href);
await page.waitForFunction(() => window.__app);
const ids = await page.evaluate(() => window.__app.ids);

if (thumbs) {
  mkdirSync('src/thumbs', { recursive: true });
  for (const id of ids) {
    current = id;
    const url = await page.evaluate((i) => window.__app.thumb(i), id);
    writeFileSync(`src/thumbs/${id}.webp`, Buffer.from(url.split(',')[1], 'base64'));
  }
} else {
  mkdirSync('shots', { recursive: true });
  const shot = async (name, frames = 2) => {
    await page.evaluate((n) => window.__app.render(n), frames);
    await page.screenshot({ path: `shots/${name}.jpg`, type: 'jpeg', quality: 84 });
  };
  const hero = 'im-cage';
  for (const id of ids.filter((_, i) => i % SHARDS === shard)) {
    // Three views each; the main motor gets all five below.
    for (const mode of ['outside', 'inside', 'work']) {
      current = `${id} ${mode}`;
      const n = await page.evaluate(([i, m]) => window.__app.show(i, m), [id, mode]);
      if (!n) errors.push(`${current}: no parts`);
      await shot(`${id}-${mode}`);
      if (mode === 'inside') console.log(id, await page.evaluate(() => window.__app.triangles()), 'triangles');
    }
    current = `${id} open`;
    await page.evaluate((i) => window.__app.show(i, 'open'), id);
    await page.evaluate(() => window.__app.render(1));
    if (['im-cage', 'pmdc', 'servo-ac', 'cap-start', 'axial', 'step-hybrid'].includes(id)) await shot(`${id}-open`);
  }
  if (shard === 9) {
  current = 'principle steps';
  for (const i of [1, 2, 4]) {
    await page.evaluate(([h, k]) => (window.__app.show(h, 'work'), window.__app.teach(k)), [hero, i]);
    await shot(`hero-step${i + 1}`);
  }
  current = 'build';
  await page.evaluate((h) => (window.__app.show(h, 'build'), window.__app.buildTo(10)), hero);
  await shot('hero-build');
  await page.evaluate((h) => (window.__app.show(h, 'inside'), window.__app.pick('cage')), hero);
  await shot('hero-pick');
  await page.click('#openAll');
  await page.screenshot({ path: 'shots/catalogue.jpg', type: 'jpeg', quality: 84 });
  await page.click('#closeAll');
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(1500);
  for (const mode of ['inside', 'work', 'open']) {
    current = `phone ${mode}`;
    await page.evaluate(([h, m]) => (window.__app.resize(), window.__app.show(h, m)), [hero, mode]);
    await shot(`phone-${mode}`);
  }
  }
}
await browser.close();
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exit(1);
}
console.log('no errors');
