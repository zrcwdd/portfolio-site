/**
 * Verify Exhibit 03 and the shared instrument loop in real Chrome.
 *
 * Most of this is about the PERFORMANCE CONTRACT, which is not something you
 * can confirm by reading the source: whether there is genuinely one loop,
 * whether the dirty checks actually suppress writes, whether the loop really
 * stops when the tab is hidden.
 *
 *   node tools/verify-instruments.mjs [url]
 */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const pass = [];
const fail = [];
const ok = (n, c, d = '') => (c ? pass : fail).push(`${n}${d ? ` — ${d}` : ''}`);
const wait = (p, ms) => p.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=1'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.status() >= 400 && !/favicon/i.test(r.url())) errors.push(`${r.status()} ${r.url()}`);
  });

  // Instrument before any page script runs: count rAF registrations, count
  // scrollHeight reads, and make document.hidden controllable.
  await page.evaluateOnNewDocument(() => {
    window.__raf = 0;
    const origRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => {
      window.__raf++;
      return origRaf(cb);
    };

    window.__scrollHeightReads = 0;
    const proto = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight');
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      configurable: true,
      get() {
        if (this === document.documentElement) window.__scrollHeightReads++;
        return proto.get.call(this);
      },
    });

    window.__hidden = false;
    Object.defineProperty(Document.prototype, 'hidden', {
      configurable: true,
      get() {
        return window.__hidden;
      },
    });
  });

  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await wait(page, 1600); // let the seam hint and any first-paint work settle

  /* --- 1. ONE loop -------------------------------------------------------- */
  const loopCount = await page.evaluate(
    () =>
      new Promise((res) => {
        const startRaf = window.__raf;
        let frames = 0;
        const t0 = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - t0 < 600) requestAnimationFrame(tick);
          else res({ frames, registrations: window.__raf - startRaf });
        };
        requestAnimationFrame(tick);
      })
  );
  // our own probe accounts for one registration per frame; anything beyond
  // 1 more per frame means a second self-perpetuating loop is running
  const perFrame = (loopCount.registrations - loopCount.frames) / loopCount.frames;
  ok('exactly one shared rAF loop at rest', perFrame > 0.8 && perFrame < 1.25,
     `${perFrame.toFixed(2)} loop registrations per frame over ${loopCount.frames} frames`);

  /* --- 2. no-op while the tab is hidden ---------------------------------- */
  const hiddenTest = await page.evaluate(async () => {
    const prog = document.querySelector('[data-hud-progress]');
    window.scrollTo(0, 400);
    await new Promise((r) => setTimeout(r, 200));
    const before = prog.style.width;
    window.__hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    window.scrollTo(0, 2400);
    await new Promise((r) => setTimeout(r, 300));
    const whileHidden = prog.style.width;
    window.__hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 300));
    const after = prog.style.width;
    return { before, whileHidden, after };
  });
  ok('loop no-ops while document.hidden', hiddenTest.before === hiddenTest.whileHidden,
     `${hiddenTest.before} -> ${hiddenTest.whileHidden} (hidden) -> ${hiddenTest.after} (visible)`);
  ok('  and resumes when visible again', hiddenTest.after !== hiddenTest.whileHidden, hiddenTest.after);

  /* --- 3. the 2px dirty check -------------------------------------------- */
  const dirty = await page.evaluate(async () => {
    const prog = document.querySelector('[data-hud-progress]');
    const count = () => {
      let writes = 0;
      const mo = new MutationObserver((m) => (writes += m.length));
      mo.observe(prog, { attributes: true, attributeFilter: ['style'] });
      return {
        stop: () => {
          mo.disconnect();
          return writes;
        },
      };
    };
    window.scrollTo(0, 1000);
    await new Promise((r) => setTimeout(r, 250));

    const tiny = count();
    window.scrollBy(0, 1); // below the 2px threshold
    await new Promise((r) => setTimeout(r, 250));
    const tinyWrites = tiny.stop();

    const big = count();
    window.scrollBy(0, 40);
    await new Promise((r) => setTimeout(r, 250));
    const bigWrites = big.stop();

    return { tinyWrites, bigWrites };
  });
  ok('a sub-2px scroll writes nothing', dirty.tinyWrites === 0, `${dirty.tinyWrites} writes`);
  ok('a real scroll does write', dirty.bigWrites > 0, `${dirty.bigWrites} writes`);

  /* --- 4. scrollHeight read budget --------------------------------------- */
  const shReads = await page.evaluate(async () => {
    window.__scrollHeightReads = 0;
    let frames = 0;
    const t0 = performance.now();
    await new Promise((res) => {
      const tick = () => {
        frames++;
        // keep scrolling so the dirty check never short-circuits
        window.scrollBy(0, 3);
        if (performance.now() - t0 < 1000) requestAnimationFrame(tick);
        else res();
      };
      requestAnimationFrame(tick);
    });
    return { frames, reads: window.__scrollHeightReads };
  });
  ok('document height re-read ~every 40 frames, not every frame',
     shReads.reads <= shReads.frames / 20 + 2,
     `${shReads.reads} reads over ${shReads.frames} scrolling frames`);

  /* --- 5. the wire -------------------------------------------------------- */
  const wireRun = await page.evaluate(async () => {
    const list = document.querySelector('[data-wire]');
    const fill = document.querySelector('[data-wire-fill]');
    const dots = [...document.querySelectorAll('[data-dot]')];
    const top = list.getBoundingClientRect().top + window.scrollY;
    const samples = [];
    for (let i = 0; i <= 10; i++) {
      window.scrollTo(0, top - 600 + i * 140);
      await new Promise((r) => setTimeout(r, 90));
      samples.push({
        fill: parseFloat(fill.style.height) || 0,
        on: dots.filter((d) => d.classList.contains('is-on')).length,
      });
    }
    return samples;
  });
  const fills = wireRun.map((s) => s.fill);
  const ons = wireRun.map((s) => s.on);
  ok('wire fill grows with scroll', fills[0] < fills[fills.length - 1] && Math.max(...fills) > 90,
     `${fills[0]}% -> ${fills[fills.length - 1]}%`);
  ok('wire fill is monotonic', fills.every((v, i) => i === 0 || v >= fills[i - 1] - 0.01), fills.join(' '));
  ok('dots activate in order as the head passes',
     ons.every((v, i) => i === 0 || v >= ons[i - 1]) && Math.max(...ons) === 6, ons.join(' '));

  /* --- 6. chapter tracking ------------------------------------------------ */
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(page, 300);
  const chapters = await page.evaluate(async () => {
    const out = {};
    for (const id of ['seam', 'morph', 'stack', 'work', 'method']) {
      const el = document.getElementById(id);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 60);
      await new Promise((r) => setTimeout(r, 320));
      const on = [...document.querySelectorAll('[data-chapter]')].filter((a) =>
        a.classList.contains('is-on')
      );
      out[id] = on.map((a) => a.dataset.chapter).join(',') || '(none)';
    }
    return out;
  });
  ok('HUD tracks the chapter you are in',
     Object.entries(chapters).every(([id, on]) => on === id),
     Object.entries(chapters).map(([k, v]) => `${k}:${v}`).join(' '));

  /* --- 7. HUD progress ---------------------------------------------------- */
  const prog = await page.evaluate(async () => {
    const p = document.querySelector('[data-hud-progress]');
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 250));
    const atTop = parseFloat(p.style.width) || 0;
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 400));
    const atEnd = parseFloat(p.style.width) || 0;
    const vp = document.querySelector('[data-hud-viewport]').textContent;
    return { atTop, atEnd, vp };
  });
  ok('progress bar spans 0 -> 100%', prog.atTop < 2 && prog.atEnd > 98, `${prog.atTop}% -> ${prog.atEnd}%`);
  ok('viewport readout is live', prog.vp === '1280 × 900', prog.vp);

  /* --- 8. reveals --------------------------------------------------------- */
  // Walk the page rather than jumping to the end: an instant scrollTo means
  // elements in between never intersect, so they would never be revealed by
  // any correct implementation either.
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.6);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    await new Promise((r) => setTimeout(r, 1200)); // let the last stagger finish
  });
  const reveal = await page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-rise],[data-wipe]')];
    const shown = all.filter((n) => n.classList.contains('is-in'));
    const delays = shown.map((n) => n.style.transitionDelay).filter(Boolean);
    const distinct = [...new Set(delays)].sort();
    const willChangeCleared = shown.filter((n) => n.style.willChange === 'auto').length;
    return {
      total: all.length,
      shown: shown.length,
      distinctDelays: distinct,
      willChangeCleared,
      hasJsClass: document.documentElement.classList.contains('js'),
      armed: document.documentElement.classList.contains('reveal-armed'),
      blanketFired: document.documentElement.classList.contains('reveal-all'),
    };
  });
  ok('reveal start state is CSS-gated on html.js', reveal.hasJsClass);
  ok('everything revealed after a full scroll', reveal.shown === reveal.total,
     `${reveal.shown}/${reveal.total}`);
  ok('stagger is capped at 5 steps of 70ms',
     reveal.distinctDelays.every((d) => ['0ms', '70ms', '140ms', '210ms', '280ms', '350ms'].includes(d)),
     reveal.distinctDelays.join(' '));
  ok('will-change released after the transition', reveal.willChangeCleared > 0,
     `${reveal.willChangeCleared} cleared`);
  ok('observer armed, so the blanket reveal stayed out of the way',
     reveal.armed && !reveal.blanketFired,
     `armed=${reveal.armed} blanket=${reveal.blanketFired}`);

  /* --- 9. the lens -------------------------------------------------------- */
  const lens = await page.evaluate(async () => {
    const el = document.querySelector('[data-lens]');
    const read = () => [
      parseFloat(getComputedStyle(el).getPropertyValue('--mx')),
      parseFloat(getComputedStyle(el).getPropertyValue('--my')),
      parseFloat(getComputedStyle(el).getPropertyValue('--mx2')),
      parseFloat(getComputedStyle(el).getPropertyValue('--my2')),
    ];
    const samples = [];
    for (let i = 0; i < 40; i++) {
      samples.push(read());
      await new Promise((r) => setTimeout(r, 100));
    }
    return { samples, opacity: getComputedStyle(el).opacity };
  });
  const xs = lens.samples.map((s) => s[0]);
  const ys = lens.samples.map((s) => s[1]);
  const x2s = lens.samples.map((s) => s[2]);
  const range = (a) => Math.max(...a) - Math.min(...a);
  ok('lens is visible', parseFloat(lens.opacity) === 1, lens.opacity);
  ok('both blobs drift', range(xs) > 40 && range(ys) > 20 && range(x2s) > 40,
     `x ${range(xs).toFixed(0)}px, y ${range(ys).toFixed(0)}px, x2 ${range(x2s).toFixed(0)}px`);
  ok('blobs stay clear of the edges (summed sines, not a product)',
     Math.min(...xs) > 1280 * 0.05 && Math.max(...xs) < 1280 * 0.95,
     `x range ${Math.min(...xs).toFixed(0)}-${Math.max(...xs).toFixed(0)} of 1280`);
  ok('the two blobs are never in step',
     lens.samples.some(([x, , x2]) => Math.abs(x - x2) > 120),
     `max separation ${Math.max(...lens.samples.map(([x, , x2]) => Math.abs(x - x2))).toFixed(0)}px`);

  /* --- 10. sticky column below 900px ------------------------------------- */
  await page.setViewport({ width: 1280, height: 900 });
  await wait(page, 200);
  const stickyWide = await page.$eval('[data-stick]', (e) => getComputedStyle(e).position);
  await page.setViewport({ width: 860, height: 900 });
  await wait(page, 300);
  const stickyNarrow = await page.$eval('[data-stick]', (e) => getComputedStyle(e).position);
  ok('sticky column is sticky above 900px', stickyWide === 'sticky', stickyWide);
  ok('sticky column goes static below 900px', stickyNarrow === 'static', stickyNarrow);

  /* --- 11. reduced motion ------------------------------------------------- */
  const rm = await browser.newPage();
  await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.setViewport({ width: 1280, height: 900 });
  await rm.goto(URL, { waitUntil: 'networkidle0' });
  await rm.evaluate(() => new Promise((r) => setTimeout(r, 700)));
  const rmState = await rm.evaluate(() => {
    const all = [...document.querySelectorAll('[data-rise],[data-wipe]')];
    const visible = all.filter((n) => parseFloat(getComputedStyle(n).opacity) === 1);
    const lensEl = document.querySelector('[data-lens]');
    return {
      total: all.length,
      visible: visible.length,
      lensDisplay: lensEl ? getComputedStyle(lensEl).display : 'absent',
      livePulse: getComputedStyle(document.querySelector('[data-live]')).animationName,
    };
  });
  await rm.close();
  ok('reduced motion: every reveal is already at final state', rmState.visible === rmState.total,
     `${rmState.visible}/${rmState.total}`);
  ok('reduced motion: lens off', rmState.lensDisplay === 'none', rmState.lensDisplay);
  ok('reduced motion: live pulse off', rmState.livePulse === 'none', rmState.livePulse);

  /* --- 12. safety net without the module --------------------------------- */
  const safe = await browser.newPage();
  await safe.setViewport({ width: 1280, height: 900 });
  // Simulate a reveal module that never arms — a throw, a bundle that failed to
  // parse, a blocked script. The head timer must then blanket-reveal.
  await safe.evaluateOnNewDocument(() => {
    // Patch the token list rather than observing mutations: this script runs at
    // document-start, where documentElement may not exist yet for an observer
    // to attach to.
    const add = DOMTokenList.prototype.add;
    DOMTokenList.prototype.add = function (...t) {
      return add.apply(this, t.filter((x) => x !== 'reveal-armed'));
    };
  });
  await safe.goto(URL, { waitUntil: 'networkidle0' });
  await safe.evaluate(() => new Promise((r) => setTimeout(r, 3400)));
  await safe.evaluate(() =>
    document.querySelectorAll('.is-in').forEach((n) => n.classList.remove('is-in'))
  );
  await safe.evaluate(() => new Promise((r) => setTimeout(r, 1400)));
  const safeState = await safe.evaluate(() => {
    const all = [...document.querySelectorAll('[data-rise],[data-wipe]')];
    return {
      total: all.length,
      visible: all.filter((n) => parseFloat(getComputedStyle(n).opacity) === 1).length,
      revealAll: document.documentElement.classList.contains('reveal-all'),
    };
  });
  await safe.close();
  ok('safety net still reveals everything if the module never arms',
     safeState.revealAll && safeState.visible === safeState.total,
     `${safeState.visible}/${safeState.total}, reveal-all=${safeState.revealAll}`);

  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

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
