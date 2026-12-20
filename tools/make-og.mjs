/**
 * Render the social card from the page's own design.
 *
 * Not stock, not generated art — the same tokens, the same self-hosted faces
 * and the same words as the hero, laid out at 1200x630. It renders inside the
 * real page so the fonts and custom properties are exactly the live ones.
 *
 *   node tools/make-og.mjs [url]
 */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'public/img/og.png';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);

await page.evaluate(() => {
  const card = document.createElement('div');
  card.id = 'og';
  card.innerHTML = `
    <div class="og__meta">
      <img src="${new URL('img/wafito-mark.png', location.href.replace(/\/?$/, '/')).href}"
           width="20" height="20" alt="">
      <span class="og__brand">WafiTo</span>
      <span class="og__rule"></span>
      <span>Exhibit hall</span>
    </div>
    <h1 class="og__h1"><span>Solutions built</span><span>to fit</span><span class="og__a">your needs.</span></h1>
    <div class="og__foot">
      <span>Salalah, Oman · EN · AR</span>
      <span>mywafito.com/work</span>
    </div>`;

  const css = document.createElement('style');
  css.textContent = `
    #og {
      position: fixed; inset: 0; z-index: 99999;
      width: 1200px; height: 630px; box-sizing: border-box;
      background: #0b0c14; color: #e9e9ed;
      display: grid; grid-template-rows: auto 1fr auto;
      padding: 58px 64px;
      /* the field grid, held still */
      background-image:
        linear-gradient(to right, rgba(145,132,217,0.16) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(145,132,217,0.16) 1px, transparent 1px);
      background-size: 56px 56px;
    }
    #og .og__meta {
      display: flex; align-items: center; gap: 14px;
      font-family: 'IBM Plex Mono', monospace; font-size: 13px;
      letter-spacing: 0.2em; text-transform: uppercase; color: #75798c;
    }
    #og .og__meta img { width: 20px; height: 20px; object-fit: contain; display: block; }
    #og .og__brand { color: #b2b6ca; }
    #og .og__rule { width: 44px; height: 1px; background: rgba(233,233,237,0.2); display: block; }
    #og .og__h1 {
      font-family: 'Bricolage Grotesque', system-ui, sans-serif;
      font-weight: 250; font-size: 108px; line-height: 0.86;
      letter-spacing: -0.045em; margin: 0; align-self: center;
    }
    #og .og__h1 span { display: block; }
    #og .og__a { font-weight: 600; color: #9184d9; }
    #og .og__foot {
      display: flex; justify-content: space-between; gap: 20px;
      border-top: 1px solid rgba(233,233,237,0.14); padding-top: 18px;
      font-family: 'IBM Plex Mono', monospace; font-size: 13px;
      letter-spacing: 0.2em; text-transform: uppercase; color: #75798c;
    }`;
  document.head.appendChild(css);
  document.body.appendChild(card);
});

await page.evaluate(() => new Promise((r) => setTimeout(r, 350)));
const el = await page.$('#og');
await el.screenshot({ path: OUT });
console.log(`wrote ${OUT}`);

await browser.close();
