/**
 * Verify Exhibit 01 against the traps in CLAUDE.md, in real Chrome.
 *
 * The in-app browser pane runs as a hidden tab, so it delivers no rAF ticks and
 * no ResizeObserver callbacks — which makes it useless for checking anything
 * animated or resize-driven. This drives the system Chrome headlessly instead,
 * where the rendering loop actually runs.
 *
 *   node tools/verify-seam.mjs [url]
 */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const pass = [];
const fail = [];
const ok = (name, cond, detail = '') => (cond ? pass : fail).push(`${name}${detail ? ` — ${detail}` : ''}`);

const settle = (page, ms = 900) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms);

/** Read the widget's whole geometric state in one go. */
const readState = (page) =>
  page.evaluate(() => {
    const wrap = document.querySelector('[data-seam]');
    const layers = [...wrap.querySelectorAll('[data-layer]')];
    const inners = layers.map((l) => l.firstElementChild);
    const b = wrap.getBoundingClientRect();
    return {
      wrapW: wrap.clientWidth,
      wrapH: parseFloat(wrap.style.height || '0'),
      rectW: +b.width.toFixed(1),
      rectH: +b.height.toFixed(1),
      innerW: inners.map((i) => i.style.width),
      innerScale: inners.map((i) => i.style.transform),
      innerMargin: inners.map((i) => `${i.style.marginLeft}/${i.style.marginRight}`),
      layerTransform: layers.map((l) => l.style.transform || 'none'),
      layerBox: layers.map((l) => {
        const r = l.getBoundingClientRect();
        return `${Math.round(r.left)}:${Math.round(r.width)}x${Math.round(r.height)}`;
      }),
      subH: inners.map((i) => i.querySelector('.s-sub')?.style.height),
      cardsH: inners.map((i) => i.querySelector('.s-cards')?.style.height),
      readout: document.querySelector('[data-seam-read]')?.textContent,
      valuenow: wrap.querySelector('[data-seam-grip]')?.getAttribute('aria-valuenow'),
      navShown: getComputedStyle(wrap.querySelector('.s-nav')).display !== 'none',
      burgerShown: getComputedStyle(wrap.querySelector('.s-burger')).display !== 'none',
      artShown: getComputedStyle(wrap.querySelector('.s-art')).display !== 'none',
      cardCols: getComputedStyle(wrap.querySelector('.s-cards')).gridTemplateColumns.split(' ').length,
    };
  });

/** Does the reveal edge land on the bar and the grip, at this scale? */
const probeDrift = (page) =>
  page.evaluate(() => {
    const wrap = document.querySelector('[data-seam]');
    const ar = wrap.querySelector('[data-layer="ar"]');
    const bar = wrap.querySelector('[data-seam-bar]');
    const grip = wrap.querySelector('[data-seam-grip]');
    const wb = wrap.getBoundingClientRect();
    const saved = ar.style.clipPath;
    let worst = 0;
    for (const p of [0, 0.13, 0.25, 0.5, 0.735, 0.94, 1]) {
      const pct = `${(p * 100).toFixed(2)}%`;
      ar.style.clipPath = `inset(0 0 0 ${pct})`;
      bar.style.left = pct;
      grip.style.left = pct;
      const clipPx = p * wb.width;
      const barPx = bar.getBoundingClientRect().left - wb.left;
      const gb = grip.getBoundingClientRect();
      const gripPx = gb.left + gb.width / 2 - wb.left;
      worst = Math.max(worst, Math.abs(barPx - clipPx), Math.abs(gripPx - clipPx));
    }
    ar.style.clipPath = saved;
    return +worst.toFixed(2);
  });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=1'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  // The favicons are deliberately root-relative — they belong to the parent
  // site and only exist once this is served from mywafito.com. Locally they
  // 404, which is expected and not a defect.
  const expected404 = (m) => /favicon/i.test(`${m.location?.()?.url ?? ''} ${m.text()}`);
  page.on('console', (m) => m.type() === 'error' && !expected404(m) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  // Anything that 404s other than the parent site's favicons is a real fault.
  page.on('response', (r) => {
    if (r.status() >= 400 && !/favicon/i.test(r.url())) errors.push(`${r.status()} ${r.url()}`);
  });

  /* --- 1. rendering loop is genuinely alive here ------------------------ */
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  const raf = await page.evaluate(
    () =>
      new Promise((res) => {
        let n = 0;
        const t = () => {
          n++;
          if (n < 30) requestAnimationFrame(t);
          else res(n);
        };
        requestAnimationFrame(t);
        setTimeout(() => res(n), 800);
      })
  );
  ok('rendering loop live (rAF ticks)', raf > 10, `${raf} frames`);

  /* --- 2. the four traps, at a scaled-up width -------------------------- */
  await settle(page);
  let s = await readState(page);

  ok('TRAP 1 · scale on inner, never the layer',
     s.layerTransform.every((t) => t === 'none') && s.innerScale.every((t) => t.startsWith('scale')),
     `layer=${s.layerTransform[0]}, inner=${s.innerScale[0]}`);

  ok('TRAP 2 · both inners pinned left (physical margins)',
     s.innerMargin.every((m) => m === '0px/auto'), s.innerMargin.join(' | '));

  ok('TRAP 3 · .s-sub equalised across layers', s.subH[0] === s.subH[1] && parseFloat(s.subH[0]) > 0, s.subH.join(' vs '));
  ok('TRAP 3 · .s-cards equalised across layers', s.cardsH[0] === s.cardsH[1] && parseFloat(s.cardsH[0]) > 0, s.cardsH.join(' vs '));
  const sealed = await page.$$eval('.s-root', (r) => r.every((e) => getComputedStyle(e).isolation === 'isolate'));
  ok('neither language can show through the other', sealed);
  const rows = await page.evaluate(() => {
    const box = (l, c) => {
      const r = document.querySelector(`[data-layer="${l}"] ${c}`).getBoundingClientRect();
      return [Math.round(r.top), Math.round(r.height)].join('+');
    };
    return ['.s-top', '.s-kick', '.s-h1', '.s-sub', '.s-acts', '.s-art', '.s-cards'].filter((c) => box('en', c) !== box('ar', c));
  });
  ok('every row starts AND ends level in both languages', rows.length === 0, rows.join(' ') || 'all seven');
  const foot = await page.$$eval('[data-layer]', (layers) =>
    layers.map((l) => Math.round(l.getBoundingClientRect().bottom - l.querySelector('.s-cards').getBoundingClientRect().bottom))
  );
  ok('nothing is cut off the foot when scaled up', foot.every((f) => f >= 0), foot.join(' / ') + 'px spare');
  ok('both layers occupy an identical box', s.layerBox[0] === s.layerBox[1], s.layerBox.join(' vs '));
  ok('design width capped at 1000 and scaled UP', s.innerW.every((w) => w === '1000px') && parseFloat(s.innerScale[0].slice(6)) > 1,
     `${s.innerW[0]} @ ${s.innerScale[0]}`);

  const drift1280 = await probeDrift(page);
  ok('seam edge tracks the grip at 1.11x scale', drift1280 <= 1.5, `worst drift ${drift1280}px`);

  /* --- 3. relayout on resize (ResizeObserver) --------------------------- */
  for (const [w, label] of [[1024, '1024'], [900, '900'], [768, '768'], [430, '430'], [320, '320']]) {
    await page.setViewport({ width: w, height: 900 });
    await settle(page, 500);
    const st = await readState(page);
    const expectDesign = Math.min(st.wrapW, 1000);
    ok(`relayout at ${label}px viewport`,
       parseFloat(st.innerW[0]) === expectDesign,
       `wrap ${st.wrapW} -> design ${st.innerW[0]} (expected ${expectDesign}px), h=${st.wrapH}`);
    ok(`  rows still equalised at ${label}px`, st.subH[0] === st.subH[1] && st.cardsH[0] === st.cardsH[1]);
    const d = await probeDrift(page);
    ok(`  seam edge exact at ${label}px`, d <= 1.5, `worst ${d}px`);
  }

  /* --- 4. container queries fire off the WIDGET, not the viewport ------- */
  await page.setViewport({ width: 1280, height: 900 });
  await settle(page, 500);
  const wide = await readState(page);
  await page.setViewport({ width: 620, height: 900 });
  await settle(page, 500);
  const narrow = await readState(page);
  ok('demo is 3-up + full nav when the widget is wide',
     wide.cardCols === 3 && wide.navShown && !wide.burgerShown && wide.artShown);
  ok('demo stacks to burger + 1 column when the widget is narrow',
     narrow.cardCols === 1 && !narrow.navShown && narrow.burgerShown && narrow.artShown);

  /* --- 5. the opening hint: 0.94 -> 0.50 over 1000ms -------------------- */
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  const samples = await page.evaluate(() => {
    const read = () => document.querySelector('[data-seam-read]').textContent;
    const wrap = document.querySelector('[data-seam]');
    wrap.scrollIntoView({ block: 'center' });
    return new Promise((res) => {
      const out = [];
      const t0 = performance.now();
      const tick = () => {
        out.push([Math.round(performance.now() - t0), read()]);
        if (performance.now() - t0 < 1600) setTimeout(tick, 100);
        else res(out);
      };
      tick();
    });
  });
  const nums = samples.map(([, t]) => parseInt(t.replace(/\D/g, ''), 10));
  const startsHigh = nums[0] >= 88;
  const endsHalf = nums[nums.length - 1] === 50;
  const moved = new Set(nums).size > 3;
  ok('hint opens near 94% and eases to 50%', startsHigh && endsHalf && moved,
     `${nums[0]}% -> ${nums[nums.length - 1]}% over ${new Set(nums).size} distinct values`);

  /* --- 6. keyboard ------------------------------------------------------ */
  await page.focus('[data-seam-grip]');
  const before = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  const afterLeft = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  await page.keyboard.down('Shift');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Shift');
  const afterShift = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  ok('ArrowLeft steps 2% each', before - afterLeft === 4, `${before} -> ${afterLeft}`);
  ok('Shift+Arrow steps 10%', afterShift - afterLeft === 10, `${afterLeft} -> ${afterShift}`);
  await page.keyboard.press('Home');
  const home = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  ok('Home jumps to 0%', home === 0);

  /* --- 7. drag ---------------------------------------------------------- */
  const box = await page.$eval('[data-seam]', (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  await page.mouse.move(box.x + box.w * 0.2, box.y + box.h / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.66, box.y + box.h / 2, { steps: 12 });
  const mid = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  await page.mouse.up();
  // released outside the widget: pointer capture must still have tracked it
  await page.mouse.move(box.x + box.w * 0.9, box.y - 200);
  const afterRelease = await page.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  ok('drag moves the seam', Math.abs(mid - 66) <= 2, `landed at ${mid}%`);
  ok('seam stops tracking after pointerup', mid === afterRelease, `${mid} -> ${afterRelease}`);

  /* --- 8. reduced motion ------------------------------------------------ */
  const rm = await browser.newPage();
  await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.setViewport({ width: 1280, height: 900 });
  await rm.goto(URL, { waitUntil: 'networkidle0' });
  await rm.evaluate(() => document.querySelector('[data-seam]').scrollIntoView({ block: 'center' }));
  await rm.evaluate(() => new Promise((r) => setTimeout(r, 1500)));
  const rmSeam = await rm.$eval('[data-seam-grip]', (g) => +g.getAttribute('aria-valuenow'));
  const fieldHidden = await rm.evaluate(() => {
    const l = document.querySelector('[data-field]');
    return !l || getComputedStyle(l).display === 'none';
  });
  ok('reduced motion: seam starts at 50%, no hint', rmSeam === 50, `${rmSeam}%`);
  ok('reduced motion: field disabled', fieldHidden);
  await rm.close();

  /* --- 9. CLS ----------------------------------------------------------- */
  const cls = await (async () => {
    const p2 = await browser.newPage();
    await p2.setViewport({ width: 1280, height: 900 });
    await p2.evaluateOnNewDocument(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await p2.goto(URL, { waitUntil: 'networkidle0' });
    await p2.evaluate(() => new Promise((r) => setTimeout(r, 1800)));
    const v = await p2.evaluate(() => window.__cls);
    await p2.close();
    return v;
  })();
  ok('CLS under the 0.05 target', cls < 0.05, `CLS ${cls.toFixed(4)}`);

  ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

  /* --- report ----------------------------------------------------------- */
  console.log('\nPASS');
  pass.forEach((p) => console.log('  ✓', p));
  if (fail.length) {
    console.log('\nFAIL');
    fail.forEach((f) => console.log('  ✗', f));
  }
  console.log(`\n${pass.length} passed, ${fail.length} failed\n`);
  process.exitCode = fail.length ? 1 : 0;
} finally {
  await browser.close();
}
