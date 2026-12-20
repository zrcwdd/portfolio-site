/**
 * The moving parts: the live field, the headline, the screenshot comparisons,
 * the Sahal mark and the process strip.
 *
 *   node tools/verify-motion.mjs [url]
 */
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const pass = [];
const fail = [];
const ok = (n, c, d = '') => (c ? pass : fail).push(`${n}${d !== '' ? ` — ${d}` : ''}`);
const wait = (p, ms) => p.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms);
const centre = (p, sel) =>
  p.evaluate((s) => {
    document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' });
  }, sel);

/** Scroll until `sel` is close, but still below the window. */
const approach = async (p, sel) => {
  await p.evaluate((s) => {
    scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - innerHeight - 500);
  }, sel);
  await wait(p, 250);
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--mute-audio', '--force-device-scale-factor=1'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.evaluateOnNewDocument(() => {
    window.__raf = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.__raf++, raf(f));
  });
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await wait(page, 1500);

  /* --- field ------------------------------------------------------------- */
  // Sum of ink in a region; changes whenever anything in it moves.
  const ink = (x, y, w, h) =>
    page.evaluate(
      (x, y, w, h) => {
        const c = document.querySelector('[data-field]');
        const k = c.width / c.clientWidth;
        const d = c.getContext('2d').getImageData(x * k, y * k, w * k, h * k).data;
        let s = 0;
        let hash = 0;
        for (let i = 3; i < d.length; i += 4) {
          s += d[i];
          hash = (hash * 31 + d[i]) | 0;
        }
        return { s, hash };
      },
      x, y, w, h
    );
  const a = await ink(0, 0, 1280, 860);
  await wait(page, 400);
  const b = await ink(0, 0, 1280, 860);
  ok('the field draws', a.s > 0, a.s);
  ok('the field moves with nobody touching it', a.hash !== b.hash);
  ok('the field is decorative', await page.$eval('[data-field]', (c) =>
    c.getAttribute('aria-hidden') === 'true' && getComputedStyle(c).pointerEvents === 'none'));

  const before = await ink(880, 380, 240, 240);
  await page.mouse.move(900, 300);
  await page.mouse.move(1000, 500, { steps: 12 });
  await wait(page, 700);
  const near = await ink(880, 380, 240, 240);
  ok('the field lights up under the pointer', near.s > before.s * 1.25, `${before.s} -> ${near.s}`);

  const rate = await page.evaluate(async () => {
    const from = window.__raf;
    let frames = 0;
    const channel = new Promise((done) => {
      const t0 = performance.now();
      const tick = () => {
        frames++;
        performance.now() - t0 < 800 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });
    await channel;
    return (window.__raf - from) / frames;
  });
  ok('everything shares one loop', Math.abs(rate - 2) < 0.1, `${(rate - 1).toFixed(2)} requests per frame`);

  /* --- headline ----------------------------------------------------------- */
  const h1 = await page.$eval('[data-headline]', (h) => ({
    name: h.getAttribute('aria-label'),
    hidden: [...h.children].every((c) => c.getAttribute('aria-hidden') === 'true'),
    letters: h.querySelectorAll('.hl-letter').length,
  }));
  ok('headline reads as one sentence', h1.name === 'Solutions built to fit your needs.' && h1.hidden, h1.name);
  const spot = await page.$eval('.hl-letter', (l) => {
    const r = l.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.move(spot.x + 60, spot.y, { steps: 8 });
  await wait(page, 500);
  const pushed = await page.$eval('.hl-letter', (l) => l.style.transform);
  const shift = Math.hypot(...(pushed.match(/-?[\d.]+/g) ?? [0]).map(Number));
  ok('letters give way, by too little to hurt reading', shift > 0.5 && shift <= 6 && !/rotate/.test(pushed), pushed);
  await page.mouse.move(1270, 890, { steps: 8 });
  await page.waitForFunction(() => !document.querySelector('.hl-letter').style.transform, { timeout: 4000 })
    .then(() => ok('  and return exactly to rest', true))
    .catch(() => ok('  and return exactly to rest', false));

  /* --- comparisons --------------------------------------------------------- */
  const now = () => page.$eval('[data-compare-grip]', (g) => Number(g.getAttribute('aria-valuenow')));
  const list = await page.$$eval('.rec h3, .min h3', (h) => h.map((x) => x.textContent.trim()));
  ok('four projects, none of them repeated elsewhere',
    list.length === 4 && !/Khutwa|WafiTo|email|Trading/.test(list.join()) && !(await page.$('[data-index]')), list.join(' | '));
  await approach(page, '[data-compare]');
  ok('divider opens off-centre', (await now()) === 94, await now());
  await centre(page, '[data-compare]');
  await page.waitForFunction(
    () => document.querySelector('[data-compare-grip]').getAttribute('aria-valuenow') === '50',
    { timeout: 6000 }
  ).catch(() => {});
  ok('  and sweeps to the middle when seen', (await now()) === 50, await now());
  const box = await page.$eval('[data-compare]', (e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  await page.mouse.move(box.x + box.w * 0.8, box.y + box.h * 0.4, { steps: 8 });
  await wait(page, 700);
  ok('hovering moves the divider', Math.abs((await now()) - 80) <= 1, await now());
  const clip = await page.$eval('[data-compare-over]', (e) => e.style.clipPath);
  ok('  and the picture with it', /(79|80|81)\.?\d*%/.test(clip), clip);
  await page.focus('[data-compare-grip]');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  ok('arrow keys move it', (await now()) === 2, await now());
  ok('  with a spoken value', (await page.$eval('[data-compare-grip]', (g) => g.getAttribute('aria-valuetext'))) === '2% Light');

  /* --- the Sahal mark ------------------------------------------------------- */
  const vehicles = () => page.$$eval('[data-vehicle]', (v) => v.map((e) => e.getAttribute('transform')));
  await approach(page, '[data-journey]');
  ok('vehicles wait off the line', (await vehicles()).every(Boolean));
  await centre(page, '[data-journey]');
  const atRest = () =>
    page.waitForFunction(
      () =>
        document.querySelector('[data-journey]').dataset.state === 'rest' &&
        !document.querySelector('[data-jm-replay]').hidden,
      { timeout: 25000 }
    ).catch(() => {});
  await atRest();
  const rest = await page.evaluate(() => ({
    transforms: [...document.querySelectorAll('[data-vehicle],[data-jm-line],[data-jm-bar],.jm__word path')]
      .filter((e) => e.hasAttribute('transform')).length,
    faded: [...document.querySelectorAll('[data-journey] svg *')].filter((e) => e.style.opacity).length,
    name: document.querySelector('[data-journey] svg').getAttribute('aria-label'),
  }));
  ok('the mark comes to rest on the approved lockup', rest.transforms === 0 && rest.faded === 0, JSON.stringify([rest.transforms, rest.faded]));
  ok('  and keeps its description', rest.name?.startsWith('Sahal Global Solutions logo'));

  const line = await page.$eval('[data-jm-path]', (p) => {
    const r = p.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, d: p.getAttribute('d') };
  });
  await page.mouse.move(line.x + line.w * 0.6, line.y + line.h - 2);
  await page.mouse.move(line.x + line.w * 0.6, line.y + line.h + 20, { steps: 6 });
  await wait(page, 200);
  const bent = await page.evaluate(() => ({
    d: document.querySelector('[data-jm-path]').getAttribute('d'),
    ship: document.querySelector('[data-vehicle="vessel"]').getAttribute('transform') ?? '',
  }));
  ok('pulling the line bends it', bent.d !== line.d);
  ok('  and the ship rides the wave', Math.abs(parseFloat(bent.ship.split(' ')[1])) > 2, bent.ship);
  await page.mouse.move(5, 5);
  await atRest();
  const back = await page.evaluate(() => ({
    d: document.querySelector('[data-jm-path]').getAttribute('d'),
    moved: [...document.querySelectorAll('[data-vehicle]')].filter((v) => v.hasAttribute('transform')).length,
  }));
  ok('  then returns to the approved artwork exactly', back.d === line.d && back.moved === 0);

  /* --- the Sahal website ---------------------------------------------------- */
  await centre(page, '[data-screen]');
  await page.waitForFunction(
    () => [...document.querySelectorAll('[data-screen] img')].every((i) => i.complete && i.naturalWidth),
    { timeout: 15000 }
  ).catch(() => {});
  const screen = await page.$eval('[data-screen]', (e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  const state = () =>
    page.evaluate(() => {
      const of = (i) => parseFloat(i.style.transform.split(',')[1]);
      const [a, b, c, d] = [...document.querySelectorAll('[data-screen-page]')].map(of);
      const day = Number(document.querySelector('[data-screen-grip]').getAttribute('aria-valuenow'));
      return { a, b, c, d, day };
    });
  await page.mouse.move(screen.x + screen.w * 0.2, screen.y + screen.h * 0.12, { steps: 4 });
  await wait(page, 1300);
  const high = await state();
  await page.mouse.move(screen.x + screen.w * 0.8, screen.y + screen.h * 0.84, { steps: 8 });
  await wait(page, 1300);
  const low = await state();
  ok('moving down reads down the site', high.a > -5 && low.a < -75, `${high.a}% -> ${low.a}%`);
  ok('  light and dark stay on the same line', low.a === low.b && low.c === low.d);
  ok('moving across changes day to night', high.day < 30 && low.day > 80, `${high.day} -> ${low.day}`);

  /* --- the episodes ----------------------------------------------------------- */
  const early = await page.$$eval('[data-reel] video', (v) => v.filter((x) => x.src).length);
  ok('no video is fetched before the wall is near', early === 0, early);
  const ahead = await browser.newPage();
  const fetched = [];
  ahead.on('request', (r) => /reel-|sahal-site/.test(r.url()) && fetched.push(r.url().split('/').pop()));
  await ahead.goto(URL, { waitUntil: 'networkidle0' });
  ok('first screen downloads no stills, videos or site captures', fetched.length === 0, fetched.join(' '));
  await ahead.close();
  await centre(page, '[data-reels]');
  await page.waitForFunction(
    () => [...document.querySelectorAll('[data-reel] video')].every((v) => !v.paused && v.readyState >= 3),
    { timeout: 20000 }
  ).catch(() => {});
  const wall = () =>
    page.$$eval('[data-reel]', (r) =>
      r.map((e) => ({
        plays: !e.querySelector('video').paused,
        muted: e.querySelector('video').muted,
        on: e.getAttribute('aria-pressed'),
      }))
    );
  const quiet = await wall();
  ok('every episode plays, all silent', quiet.length > 0 && quiet.every((r) => r.plays && r.muted), quiet.length);
  await page.focus('[data-reel]');
  await page.keyboard.press('Enter');
  await wait(page, 500);
  const one = await wall();
  ok('choosing one gives it sound and pauses the rest',
    one[0].plays && !one[0].muted && one[0].on === 'true' &&
    one.slice(1).every((r) => !r.plays && r.muted && r.on === 'false'));
  await page.evaluate(() => scrollTo(0, 0));
  await wait(page, 500);
  ok('  and leaving the wall stops the sound', (await wall()).every((r) => !r.plays && r.muted));

  /* --- the strip ------------------------------------------------------------- */
  await centre(page, '[data-film]');
  const top = await page.evaluate(() => scrollY);
  for (let i = 0; i < 5; i++) {
    const want = String(i + 2).padStart(2, '0');
    await page.click('[data-film-next]');
    await page.waitForFunction((w) => document.querySelector('[data-film-now]').textContent === w, { timeout: 4000 }, want).catch(() => {});
    await wait(page, 350);
  }
  const strip = await page.evaluate(() => ({
    now: document.querySelector('[data-film-now]').textContent,
    end: document.querySelector('[data-film-next]').disabled,
    fit: [...document.querySelectorAll('[data-film] img')].every((i) => getComputedStyle(i).objectFit === 'contain'),
  }));
  ok('Next reaches the last frame', strip.now === '06' && strip.end, strip.now);
  ok('  without moving the page', Math.abs((await page.evaluate(() => scrollY)) - top) < 2);
  ok('no frame is cropped', strip.fit);
  ok('no script errors', errors.length === 0, errors.join(' | '));
  await page.close();

  /* --- touch ------------------------------------------------------------------ */
  const phone = await browser.newPage();
  await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await phone.goto(URL, { waitUntil: 'networkidle0' });
  /** Put the middle of `sel` at this fraction of the screen, then let it settle. */
  const place = async (sel, where) => {
    await phone.evaluate((s, w) => {
      const r = document.querySelector(s).getBoundingClientRect();
      scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight * w);
    }, sel, where);
    await wait(phone, 1100);
  };
  const first = await phone.evaluate(() =>
    ['.hero__work', '.hero__wa', '.hud__wa'].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return r.bottom <= innerHeight && r.height >= 44;
    })
  );
  ok('phone: work and WhatsApp are on the first screen, thumb-sized', first.every(Boolean), first.join());
  const bare = await browser.newPage();
  const asked = [];
  bare.on('request', (r) => asked.push(r.url().split('/').pop()));
  await bare.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await bare.setRequestInterception(true);
  bare.on('request', (r) => (r.resourceType() === 'script' ? r.abort() : r.continue()));
  await bare.goto(URL, { waitUntil: 'networkidle0' });
  await wait(bare, 1000);
  const opening = await bare.$eval('.hero__h1', (h) => [...h.children].map((l) => getComputedStyle(l).opacity).join());
  ok('phone: the headline shows even if no script ever loads', opening === '1,1,1', opening);
  // Inline scripts are not requests, so the page above still ran them. This
  // one has JavaScript switched off entirely.
  const plain = await browser.newPage();
  await plain.setJavaScriptEnabled(false);
  await plain.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await plain.goto(URL, { waitUntil: 'load' });
  const plainCut = await plain.$$eval('.rec__body', (t) => t.filter((e) => e.scrollHeight > e.clientHeight + 2).length);
  const plainFacts = await plain.$$eval('.rec__facts', (f) => f.filter((e) => !e.offsetHeight).length);
  ok('phone without JavaScript: no project text is cut or hidden', plainCut + plainFacts === 0, `${plainCut}, ${plainFacts}`);
  await plain.close();
  ok('  and the Arabic fonts do not hold up the first screen', !asked.some((f) => /arabic/.test(f)));
  await bare.close();
  const order = await phone.$$eval('.rec', (recs) =>
    recs.map((r) => {
      const y = (s) => r.querySelector(s)?.getBoundingClientRect().top ?? 0;
      return { name: y('h3') - r.getBoundingClientRect().top, media: y('.rec__media') > y('h3') && y('.rec__media') < y('.rec__cols') };
    })
  );
  ok('phone: every project opens with its name, then its picture', order.every((o) => o.name < 150 && o.media), order.map((o) => Math.round(o.name)).join());
  const fold = () => phone.evaluate(() => {
    const r = document.querySelector('.rec');
    return {
      facts: getComputedStyle(r.querySelector('.rec__facts')).display !== 'none',
      note: r.querySelector('.rec__footnote').offsetHeight > 0 && r.querySelector('.rec__status').offsetHeight > 0,
      height: r.offsetHeight,
      said: r.querySelector('[data-rec-more]').getAttribute('aria-expanded'),
    };
  });
  const shut = await fold();
  await phone.$eval('[data-rec-more]', (b) => b.click());
  const opened = await fold();
  ok('phone: detail is one tap away, status and limits always shown',
    !shut.facts && shut.note && shut.said === 'false' && opened.facts && opened.said === 'true' && opened.height > shut.height + 200);
  await phone.$eval('[data-rec-more]', (b) => b.click());

  // Any text on the page that is cut must have its own button right under it.
  const reader = await browser.newPage();
  const strays = [];
  const stuck = [];
  let folded = 0;
  for (const width of [320, 360, 390, 430, 768]) {
    await reader.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
    await reader.goto(URL, { waitUntil: 'load' });
    await reader.evaluate(() => document.fonts.ready.then(() => true));
    await wait(reader, 100);
    const cut = await reader.$$eval('main p, main dd', (all) =>
      all
        .filter((e) => /hidden|clip/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2 && !e.closest('[aria-hidden="true"], [data-seam], [data-rig-stage]'))
        .map((e) => {
          const b = e.nextElementSibling?.matches('[data-fold-btn]') ? e.nextElementSibling.getBoundingClientRect() : null;
          return { text: e.innerText.slice(0, 30), near: !!b && b.height >= 44 && b.top - e.getBoundingClientRect().bottom < 12 };
        })
    );
    folded += cut.length;
    strays.push(...cut.filter((c) => !c.near).map((c) => `${width}: ${c.text}`));
    // As a reader would: scroll to the button, then tap it.
    for (const b of await reader.$$('[data-fold="shut"] [data-fold-btn]')) {
      await b.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await b.tap();
    }
    const left = await reader.$$eval('.rec__body', (t) => t.filter((e) => e.scrollHeight > e.clientHeight + 2).map((e) => e.id));
    stuck.push(...left.map((id) => `${width}: ${id}`));
  }
  ok('phone: every shortened text has its own button right under it', folded > 0 && !strays.length, strays.join() || `${folded} texts over five widths`);
  ok('  and one tap shows all of it', !stuck.length, stuck.join());
  await reader.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await reader.goto(URL, { waitUntil: 'load' });
  const opener = await reader.$('[data-fold="shut"] .rec__body');
  await opener.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await opener.tap();
  ok('  tapping the text itself works too', (await reader.$$('[data-fold="open"]')).length === 1);
  const closed = await reader.evaluate(() => {
    const el = document.querySelector('[data-fold="open"]');
    if (!el) return ['never opened', -1];
    const button = el.querySelector('button');
    scrollTo({ top: button.getBoundingClientRect().top + scrollY - 300, behavior: 'instant' });
    button.click();
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done([el.dataset.fold, Math.round(el.getBoundingClientRect().top)]))));
  });
  ok('  and closing it keeps the reader there', closed[0] === 'shut' && closed[1] >= 0 && closed[1] < 600, closed.join());
  await reader.setViewport({ width: 1440, height: 900 });
  await reader.goto(URL, { waitUntil: 'load' });
  const whole = await reader.$$eval('.rec__col', (c) => c.every((e) => {
    const t = e.querySelector('.rec__body');
    return t.scrollHeight <= t.clientHeight + 2 && !e.querySelector('button').offsetHeight;
  }));
  ok('desktop: no text is shortened', whole);
  await reader.close();

  const divider = () => phone.$eval('[data-compare-grip]', (g) => Number(g.getAttribute('aria-valuenow')));
  await place('[data-compare]', 0.85);
  const below = await divider();
  await place('[data-compare]', 0.15);
  const above = await divider();
  ok('phone: scrolling slides the comparison across', below > 70 && above < 30, `${below} -> ${above}`);
  const day = () => phone.$eval('[data-screen-grip]', (g) => Number(g.getAttribute('aria-valuenow')));
  await place('[data-screen]', 0.8);
  const morning = await day();
  await place('[data-screen]', 0.2);
  const evening = await day();
  ok('phone: scrolling turns day to night', morning > 70 && evening < 30, `${morning} -> ${evening}`);
  await centre(phone, '[data-compare]');
  await wait(phone, 2600);
  const pb = await phone.$eval('[data-compare]', (e) => {
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, touch: getComputedStyle(e).touchAction };
  });
  const y = pb.y + pb.h / 2;
  await phone.touchscreen.touchStart(pb.x + pb.w * 0.5, y);
  for (let i = 1; i <= 6; i++) await phone.touchscreen.touchMove(pb.x + pb.w * (0.5 - i * 0.05), y);
  await wait(phone, 700);
  const dragged = await phone.$eval('[data-compare-grip]', (g) => Number(g.getAttribute('aria-valuenow')));
  await phone.touchscreen.touchEnd();
  ok('a finger drags the divider', Math.abs(dragged - 20) <= 2, dragged);
  ok('  and vertical swipes still scroll', pb.touch === 'pan-y', pb.touch);
  for (const w of [320, 390, 768, 1024, 1440, 1920]) {
    await phone.setViewport({ width: w, height: 844 });
    await wait(phone, 150);
    const s = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(`no sideways overflow at ${w}px`, s <= 0, s);
  }
  await phone.close();

  /* --- reduced motion ---------------------------------------------------------- */
  const calm = await browser.newPage();
  await calm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await calm.setViewport({ width: 1280, height: 900 });
  await calm.goto(URL, { waitUntil: 'networkidle0' });
  const still = await calm.evaluate(() => ({
    field: getComputedStyle(document.querySelector('[data-field]')).display,
    letters: document.querySelectorAll('.hl-letter').length,
    h1: document.querySelector('h1').innerText.replace(/\s+/g, ' ').trim(),
    vehicles: [...document.querySelectorAll('[data-vehicle]')].filter((v) => v.hasAttribute('transform')).length,
    divider: document.querySelector('[data-compare-grip]').getAttribute('aria-valuenow'),
    reels: [...document.querySelectorAll('[data-reel] video')].filter((v) => !v.paused).length,
  }));
  ok('reduced motion: nothing moves, everything is in place',
    still.field === 'none' && !still.letters && !still.vehicles && !still.reels && still.divider === '50' &&
    still.h1 === 'Solutions built to fit your needs.', JSON.stringify(still));
  await calm.close();
} finally {
  await browser.close();
}

if (fail.length) console.log('\nFAIL\n' + fail.map((f) => `  ✗ ${f}`).join('\n'));
console.log('\nPASS\n' + pass.map((p) => `  ✓ ${p}`).join('\n'));
console.log(`\n${pass.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
