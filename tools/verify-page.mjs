/**
 * Whole-page hardening checks: accessibility, contrast, overflow, SEO,
 * prototype residue, and the cold deep-link load.
 *
 *   node tools/verify-page.mjs [url]
 */
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const pass = [];
const fail = [];
const warn = [];
const ok = (n, c, d = '') => (c ? pass : fail).push(`${n}${d ? ` — ${d}` : ''}`);

/* --- contrast, computed rather than eyeballed --------------------------- */
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const BG = '#0b0c14';
const BG_ALT = '#101220';
const PAIRS = [
  ['--fg  #e9e9ed on page', '#e9e9ed', BG, 4.5],
  ['--fg-2 #cfd3e5 on page', '#cfd3e5', BG, 4.5],
  ['--fg-3 #b2b6ca body copy', '#b2b6ca', BG, 4.5],
  ['--fg-4 #9397ab secondary', '#9397ab', BG, 4.5],
  ['--muted #75798c labels', '#75798c', BG, 3.0],
  ['--muted #75798c on alt bg', '#75798c', BG_ALT, 3.0],
  ['--muted-2 #595d6c footnotes', '#595d6c', BG, 3.0],
  ['--a #9184d9 links', '#9184d9', BG, 4.5],
  ['button text #0b0c14 on accent', '#0b0c14', '#9184d9', 4.5],
];

for (const [label, fg, bg, min] of PAIRS) {
  const r = ratio(fg, bg);
  const passes = r >= min;
  (passes ? pass : warn).push(
    `contrast ${label} — ${r.toFixed(2)}:1 (needs ${min}:1)${passes ? '' : ' BELOW TARGET'}`
  );
}

/* --- prototype residue in the shipped HTML ------------------------------ */
const html = readFileSync('dist/index.html', 'utf8');
const RESIDUE = ['<x-dc', '</x-dc', '<helmet', 'sc-for', 'sc-if', 'image-slot', 'support.js', '_ds/', 'DCLogic', 'style-hover=', 'style-focus=', 'data-om-validate'];
const found = RESIDUE.filter((t) => html.includes(t));
ok('no prototype runtime artefacts in the output', found.length === 0, found.join(', ') || 'clean');
ok('no mustache placeholders left behind', !/\{\{[^}]*\}\}/.test(html));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--force-device-scale-factor=1'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/favicon/i.test(m.location?.()?.url ?? '') && errors.push(m.text()));
  page.on('response', (r) => {
    if (r.status() >= 400 && !/favicon/i.test(r.url())) errors.push(`${r.status()} ${r.url()}`);
  });

  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 900)));

  /* --- SEO -------------------------------------------------------------- */
  const seo = await page.evaluate(() => {
    const m = (sel, attr = 'content') => document.querySelector(sel)?.getAttribute(attr) ?? null;
    let ld = null;
    try {
      ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
    } catch {}
    return {
      lang: document.documentElement.lang,
      title: document.title,
      description: m('meta[name="description"]'),
      canonical: m('link[rel="canonical"]', 'href'),
      ogUrl: m('meta[property="og:url"]'),
      ogImage: m('meta[property="og:image"]'),
      twitter: m('meta[name="twitter:card"]'),
      ld,
    };
  });
  ok('lang="en" on <html>', seo.lang === 'en', seo.lang);
  ok('title and description present', Boolean(seo.title) && (seo.description?.length ?? 0) > 60);
  ok('canonical is https://mywafito.com/work', seo.canonical === 'https://mywafito.com/work', seo.canonical);
  ok('og:url matches canonical', seo.ogUrl === seo.canonical, seo.ogUrl);
  ok('og:image is an absolute /work URL', /^https:\/\/mywafito\.com\/work\/img\/og\.png$/.test(seo.ogImage ?? ''), seo.ogImage);
  ok('twitter card is summary_large_image', seo.twitter === 'summary_large_image', seo.twitter);
  ok('JSON-LD is ProfessionalService for WafiTo',
     seo.ld?.['@type'] === 'ProfessionalService' && seo.ld?.name === 'WafiTo', seo.ld?.['@type']);
  ok('JSON-LD carries Salalah, Oman, email and WhatsApp',
     seo.ld?.address?.addressLocality === 'Salalah' &&
     seo.ld?.areaServed?.name === 'Oman' &&
     seo.ld?.email === 'contact@mywafito.com' &&
     Boolean(seo.ld?.telephone));
  ok('JSON-LD invents no metrics',
     !('priceRange' in (seo.ld ?? {})) && !('aggregateRating' in (seo.ld ?? {})) && !('numberOfEmployees' in (seo.ld ?? {})));

  /* --- document structure ------------------------------------------------ */
  const structure = await page.evaluate(() => {
    const heads = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => ({
      level: Number(h.tagName[1]),
      text: h.textContent.trim().slice(0, 40),
    }));
    let skips = [];
    for (let i = 1; i < heads.length; i++) {
      if (heads[i].level > heads[i - 1].level + 1) skips.push(`${heads[i - 1].level}->${heads[i].level} at "${heads[i].text}"`);
    }
    const focusable = [...document.querySelectorAll('a[href],button,input,textarea,select,[tabindex]:not([tabindex="-1"])')];
    const unnamed = focusable.filter((el) => {
      const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim();
      const labelled = el.id && document.querySelector(`label[for="${el.id}"]`);
      return !name && !labelled;
    });
    return {
      h1s: heads.filter((h) => h.level === 1).length,
      skips,
      landmarks: {
        main: document.querySelectorAll('main').length,
        // A <footer> inside article/aside/blockquote/nav/section is scoped to
        // that element and is NOT a landmark — the attribution footer in the
        // blockquote is correct markup and must not be counted.
        footer: [...document.querySelectorAll('footer')].filter(
          (f) => !f.closest('article, aside, blockquote, nav, section')
        ).length,
        nav: document.querySelectorAll('nav').length,
      },
      focusableCount: focusable.length,
      unnamed: unnamed.map((e) => e.tagName + (e.id ? '#' + e.id : '')),
      arabicLayer: document.querySelector('[data-layer="ar"]')?.getAttribute('lang'),
      arabicDir: document.querySelector('[data-layer="ar"]')?.getAttribute('dir'),
      sliderRole: document.querySelector('[data-seam-grip]')?.getAttribute('role'),
      sliderNow: document.querySelector('[data-seam-grip]')?.getAttribute('aria-valuenow'),
      rigLabel: document.getElementById('morph')?.getAttribute('aria-label'),
      decorativeHidden: [...document.querySelectorAll('[data-lens],[data-wire-fill],[data-dot],[data-seam-bar]')]
        .every((e) => e.getAttribute('aria-hidden') === 'true' || e.closest('[aria-hidden="true"]')),
    };
  });
  ok('exactly one h1', structure.h1s === 1, `${structure.h1s}`);
  ok('no skipped heading levels', structure.skips.length === 0, structure.skips.join('; ') || 'clean');
  ok('landmarks present', structure.landmarks.main === 1 && structure.landmarks.footer === 1 && structure.landmarks.nav >= 1,
     JSON.stringify(structure.landmarks));
  ok('every focusable control has an accessible name', structure.unnamed.length === 0,
     structure.unnamed.join(', ') || `${structure.focusableCount} controls, all named`);
  ok('Arabic layer carries lang="ar" and dir="rtl"',
     structure.arabicLayer === 'ar' && structure.arabicDir === 'rtl',
     `${structure.arabicLayer}/${structure.arabicDir}`);
  ok('seam grip is a real slider', structure.sliderRole === 'slider' && structure.sliderNow !== null);
  ok('rig section is labelled', structure.rigLabel === 'Responsive demonstration', structure.rigLabel);
  ok('decorative layers are hidden from assistive tech', structure.decorativeHidden);

  /* --- focus visibility --------------------------------------------------- */
  const focusRing = await page.evaluate(() => {
    const b = document.querySelector('[data-seam-grip]');
    b.focus();
    const cs = getComputedStyle(b);
    return { outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, offset: cs.outlineOffset };
  });
  ok('focus-visible ring is present', focusRing.outlineStyle === 'solid' && parseFloat(focusRing.outlineWidth) >= 1,
     `${focusRing.outlineWidth} ${focusRing.outlineStyle} offset ${focusRing.offset}`);

  /* --- horizontal overflow, with the safety net lifted -------------------- */
  for (const w of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewport({ width: w, height: 900 });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 350)));
    const res = await page.evaluate(() => {
      // body{overflow-x:hidden} would mask a genuine overflow, so lift it for
      // the measurement and put it straight back.
      const prev = document.body.style.overflowX;
      document.body.style.overflowX = 'visible';
      const de = document.documentElement;
      const over = [...document.querySelectorAll('body *')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > de.clientWidth + 1 && getComputedStyle(el).position !== 'fixed';
        })
        .slice(0, 4)
        .map((el) => `${el.tagName}.${(el.className || '').toString().split(' ')[0]}`);
      const out = { scrollW: de.scrollWidth, clientW: de.clientWidth, over };
      document.body.style.overflowX = prev;
      return out;
    });
    ok(`no horizontal overflow at ${w}px`, res.scrollW <= res.clientW + 1,
       `scrollWidth ${res.scrollW} vs ${res.clientW}${res.over.length ? ' — ' + res.over.join(', ') : ''}`);
  }

  /* --- cold load of a deep anchor ----------------------------------------- */
  const deep = await browser.newPage();
  await deep.setViewport({ width: 1280, height: 900 });
  await deep.goto(`${URL}/#method`, { waitUntil: 'networkidle0' });
  await deep.evaluate(() => new Promise((r) => setTimeout(r, 900)));
  const anchored = await deep.evaluate(() => {
    const r = document.getElementById('method').getBoundingClientRect();
    return { scrollY: Math.round(window.scrollY), top: Math.round(r.top), hudH: 38, innerH: window.innerHeight };
  });
  await deep.close();
  ok('cold load of #method lands on the section',
     anchored.scrollY > 100 && Math.abs(anchored.top) < 60,
     `scrollY ${anchored.scrollY}, section top ${anchored.top}`);

  /* --- reduced motion transitions ----------------------------------------- */
  const rm = await browser.newPage();
  await rm.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await rm.setViewport({ width: 1280, height: 900 });
  await rm.goto(URL, { waitUntil: 'networkidle0' });
  await rm.evaluate(() => new Promise((r) => setTimeout(r, 500)));
  const rmDur = await rm.evaluate(() => {
    const sample = [...document.querySelectorAll('[data-rise],[data-wipe],.wire__dot,[data-rig-btn]')].slice(0, 20);
    const durations = new Set(sample.map((e) => getComputedStyle(e).transitionDuration));
    return [...durations];
  });
  await rm.close();
  ok('reduced motion collapses transitions to 1ms',
     rmDur.every((d) => d.split(',').every((x) => parseFloat(x) <= 0.001)), rmDur.join(' | '));

  ok('no console errors or failed requests', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

  console.log('\nPASS');
  pass.forEach((p) => console.log('  ✓', p));
  if (warn.length) {
    console.log('\nNOTE');
    warn.forEach((w) => console.log('  !', w));
  }
  if (fail.length) {
    console.log('\nFAIL');
    fail.forEach((f) => console.log('  ✗', f));
  }
  console.log(`\n${pass.length} passed, ${warn.length} noted, ${fail.length} failed\n`);
  process.exitCode = fail.length ? 1 : 0;
} finally {
  await browser.close();
}
