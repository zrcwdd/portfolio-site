/**
 * Screenshot helper — the in-app browser pane runs hidden and returns black
 * frames for anything below the fold, so captures come from real Chrome.
 *
 *   node tools/shoot.mjs <outDir> [url]
 */
import { mkdir } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const OUT = process.argv[2] || 'shots';
const URL = process.argv[3] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=2'],
});

const shoot = async (name, { width, height = 900, seam, selector = '[data-seam]', wait = 1200 }) => {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 2 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), selector);
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), wait);

  if (seam !== undefined) {
    // Drive the real control rather than poking styles, so what is captured is
    // what a visitor would actually produce.
    await page.focus('[data-seam-grip]');
    await page.keyboard.press('Home');
    for (let i = 0; i < Math.round(seam * 100) / 10; i++) {
      await page.keyboard.down('Shift');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.up('Shift');
    }
    await page.evaluate(() => new Promise((r) => setTimeout(r, 250)));
  }

  const el = await page.$(selector);
  await (el || page).screenshot({ path: `${OUT}/${name}.png` });
  console.log(`${OUT}/${name}.png`);
  await page.close();
};

await shoot('seam-1280-50', { width: 1280, seam: 0.5 });
await shoot('seam-1280-20', { width: 1280, seam: 0.2 });
await shoot('seam-1280-80', { width: 1280, seam: 0.8 });
await shoot('seam-620-50', { width: 620, seam: 0.5 });
await shoot('seam-390-50', { width: 390, seam: 0.5 });
await shoot('seam-section-1280', { width: 1280, height: 1200, selector: '#seam' });

await browser.close();
