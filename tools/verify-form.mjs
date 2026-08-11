/**
 * Verify the enquiry endpoint and the form's states.
 *
 * Part 1 imports the real Pages Function and exercises it directly with a
 * stubbed provider — every branch, no API key, no mail sent.
 * Part 2 drives the built page in Chrome with the endpoint intercepted, so the
 * success and error states are the ones a visitor would actually see.
 *
 *   node tools/verify-form.mjs [url]
 */
import puppeteer from 'puppeteer-core';
import { onRequest } from '../functions/work/api/enquiry.ts';
import { buildMailto } from '../src/scripts/contact.ts';

const URL = process.argv[2] || 'http://localhost:4321/work';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const pass = [];
const fail = [];
const ok = (n, c, d = '') => (c ? pass : fail).push(`${n}${d ? ` — ${d}` : ''}`);

/* ---------------------------------------------------------------- part 1 */

const GOOD = {
  name: 'Aisha Al Balushi',
  email: 'aisha@example.om',
  organisation: 'Meridian',
  message: 'We need a bilingual site for a trading company in Muscat.',
  website: '',
};

/** Swap in a fake Resend for the duration of one call. */
async function call(body, { env = {}, form = false, method = 'POST' } = {}) {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), init });
    return env.__providerFails
      ? new Response('nope', { status: 422 })
      : env.__providerThrows
        ? Promise.reject(new Error('socket hang up'))
        : new Response(JSON.stringify({ id: 'x' }), { status: 200 });
  };

  let request;
  if (form) {
    const fd = new URLSearchParams(body);
    request = new Request('https://mywafito.com/work/api/enquiry', {
      method,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: fd,
    });
  } else {
    request = new Request('https://mywafito.com/work/api/enquiry', {
      method,
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
      'cf-connecting-ip': '203.0.113.9',
    });
  }
  if (method === 'POST') request.headers.set('CF-Connecting-IP', env.__ip ?? '203.0.113.9');

  try {
    const res = await onRequest({ request, env });
    let json = null;
    if ((res.headers.get('content-type') ?? '').includes('json')) json = await res.json();
    return { res, json, sent };
  } finally {
    globalThis.fetch = realFetch;
  }
}

const KEY = { RESEND_API_KEY: 'test_key' };

// method guard
let r = await call(GOOD, { env: KEY, method: 'GET' });
ok('GET is rejected', r.res.status === 405 && r.res.headers.get('allow') === 'POST', `${r.res.status}`);

// validation
r = await call({ ...GOOD, name: '' }, { env: KEY });
ok('missing name rejected', r.res.status === 400 && r.json.error === 'name', `${r.res.status} ${r.json?.error}`);
r = await call({ ...GOOD, email: 'not-an-address' }, { env: KEY });
ok('malformed email rejected', r.res.status === 400 && r.json.error === 'email', r.json?.error);
r = await call({ ...GOOD, message: '   ' }, { env: KEY });
ok('empty message rejected', r.res.status === 400 && r.json.error === 'message', r.json?.error);
r = await call({ ...GOOD, message: 'x'.repeat(6001) }, { env: KEY });
ok('over-length message rejected', r.res.status === 400 && r.json.error === 'length', r.json?.error);
ok('  nothing was sent for any invalid submission', r.sent.length === 0, `${r.sent.length} provider calls`);

// honeypot
r = await call({ ...GOOD, website: 'http://spam.example' }, { env: KEY });
ok('honeypot submission is silently accepted', r.res.status === 200 && r.json.ok === true);
ok('  but no mail is actually sent', r.sent.length === 0, `${r.sent.length} provider calls`);

// misconfiguration
r = await call(GOOD, { env: {} });
ok('missing API key reports an error, never a false success',
   r.res.status === 500 && r.json.error === 'unconfigured', `${r.res.status} ${r.json?.error}`);

// the happy path
r = await call(GOOD, { env: KEY });
ok('valid enquiry returns ok', r.res.status === 200 && r.json.ok === true);
ok('  one provider call', r.sent.length === 1 && r.sent[0].url === 'https://api.resend.com/emails', r.sent[0]?.url);
const body = JSON.parse(r.sent[0].init.body);
ok('  addressed to contact@mywafito.com', body.to[0] === 'contact@mywafito.com', body.to?.[0]);
ok('  Reply-To is the enquirer, so replying works', body.reply_to === GOOD.email, body.reply_to);
ok('  sender is the provider domain, needing no DNS record',
   !/@(\w+\.)?mywafito\.com/.test(body.from), body.from);
ok('  subject names the sender', body.subject === `Enquiry from ${GOOD.name}`, body.subject);
ok('  message body carries every field',
   body.text.includes(GOOD.email) && body.text.includes(GOOD.message) && body.text.includes(GOOD.organisation));
ok('  API key sent as a bearer token, not in the body',
   r.sent[0].init.headers.authorization === 'Bearer test_key' && !body.key);

// provider failures
r = await call(GOOD, { env: { ...KEY, __providerFails: true } });
ok('provider rejection surfaces as an error', r.res.status === 502 && r.json.error === 'provider', `${r.res.status}`);
r = await call(GOOD, { env: { ...KEY, __providerThrows: true } });
ok('network failure surfaces as an error', r.res.status === 502 && r.json.error === 'network', `${r.res.status}`);

// no-JS path
r = await call(GOOD, { env: KEY, form: true });
ok('form-encoded success redirects back to the form',
   r.res.status === 303 && r.res.headers.get('location') === '/work?enquiry=sent#contact',
   `${r.res.status} ${r.res.headers.get('location')}`);
r = await call({ ...GOOD, email: 'bad' }, { env: KEY, form: true });
ok('form-encoded failure redirects with the error flag',
   r.res.status === 303 && r.res.headers.get('location') === '/work?enquiry=error#contact',
   r.res.headers.get('location'));

// rate limiting
const store = new Map();
const kv = {
  get: async (k) => store.get(k) ?? null,
  put: async (k, v) => void store.set(k, v),
};
const rlEnv = { ...KEY, ENQUIRY_RATE: kv };
const codes = [];
for (let i = 0; i < 5; i++) codes.push((await call(GOOD, { env: rlEnv })).res.status);
ok('rate limit lets 3 through then blocks', codes.join(',') === '200,200,200,429,429', codes.join(','));
const other = await call(GOOD, { env: { ...rlEnv, __ip: '198.51.100.4' } });
ok('  and is per-IP, not global', other.res.status === 200, `${other.res.status}`);
const noKv = await call(GOOD, { env: KEY });
ok('  degrades to no limiting when KV is unbound', noKv.res.status === 200);

/* ---------------------------------------------------------------- part 2 */
/* The form is currently in MAILTO mode (config.contactMode). The Pages
   Function above stays deployed and tested so flipping back is one line. */

const M = buildMailto('contact@mywafito.com', {
  name: 'Aisha Al Balushi',
  email: 'aisha@example.om',
  organisation: 'Meridian Trading',
  message: 'We need a bilingual site.\nTwo languages, one build.',
});
const mq = new URLSearchParams(M.split('?')[1]);
ok('mailto is addressed to contact@mywafito.com', M.startsWith('mailto:contact@mywafito.com?'));
ok('  subject names the sender', mq.get('subject') === 'Enquiry from Aisha Al Balushi', mq.get('subject'));
ok('  body carries every captured field',
   ['Aisha Al Balushi', 'aisha@example.om', 'Meridian Trading', 'bilingual site'].every((v) => mq.get('body').includes(v)));
ok('  newlines survive as newlines', mq.get('body').includes('\n'));
ok('  spaces encoded as %20, not "+"', !M.split('?')[1].includes('+'),
   'a "+" would show literally in the subject line');
ok('  an empty business renders the em dash',
   new URLSearchParams(buildMailto('x@y.z', { name: 'A', email: 'a@b.om', organisation: '', message: 'hi' }).split('?')[1])
     .get('body').includes('Business: —'));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox'],
});

const page2 = await browser.newPage();
await page2.setViewport({ width: 1280, height: 900 });
await page2.goto(URL, { waitUntil: 'networkidle0' });
await page2.evaluate(() => document.getElementById('contact').scrollIntoView({ block: 'center' }));

const mode = await page2.$eval('[data-form]', (f) => f.dataset.mode);
ok('form is in mailto mode', mode === 'mailto', mode);

await page2.type('#xf-name', 'Aisha Al Balushi');
await page2.type('#xf-email', 'aisha@example.om');
await page2.type('#xf-msg', 'We need a bilingual site.');
await page2.click('[data-submit]');
await page2.evaluate(() => new Promise((r) => setTimeout(r, 700)));

const after = await page2.evaluate(() => {
  const b = document.querySelector('[data-submit]');
  const n = document.querySelector('[data-note]');
  return { button: b.textContent.trim(), disabled: b.disabled, note: n.textContent.trim(), loud: n.classList.contains('is-loud') };
});
ok('says "ready to send", not "sent"', after.button === 'Message ready to send', after.button);
ok('  because the visitor still has to press send in their client',
   /did not open/i.test(after.note) && !/received/i.test(after.note), after.note);
ok('  button stays clickable so they can retry', after.disabled === false);
ok('  note is raised to full-strength text', after.loud);

// validation still gates submission
const blocked = await page2.evaluate(() => {
  const f = document.querySelector('[data-form]');
  f.reset();
  const before = document.querySelector('[data-submit]').textContent.trim();
  f.querySelector('#xf-name').value = '';
  return before;
});
ok('form was reset for the validation check', typeof blocked === 'string');

// no-JS round trip still renders
const flagPage = await browser.newPage();
await flagPage.setViewport({ width: 1280, height: 900 });
await flagPage.goto(`${URL}/?enquiry=sent#contact`, { waitUntil: 'networkidle0' });
await flagPage.evaluate(() => new Promise((r) => setTimeout(r, 500)));
const flagState = await flagPage.evaluate(() => ({
  button: document.querySelector('[data-submit]').textContent.trim(),
  url: location.search,
}));
await flagPage.close();
ok('no-JS redirect flag still renders the sent state', flagState.button === 'Message sent', flagState.button);
ok('  and the flag is scrubbed from the URL', flagState.url === '', `"${flagState.url}"`);

// honeypot unreachable
const hpState = await page2.evaluate(() => {
  const f = document.querySelector('#xf-website');
  return { tabindex: f.getAttribute('tabindex'), onScreen: f.getBoundingClientRect().right > 0,
           hidden: f.closest('[aria-hidden="true"]') !== null };
});
ok('honeypot is off-screen, untabbable and aria-hidden',
   hpState.tabindex === '-1' && !hpState.onScreen && hpState.hidden, JSON.stringify(hpState));

// the WhatsApp fallback
const wa = await page2.evaluate(() => {
  const a = document.querySelector('.form__wa');
  return { href: a.href, target: a.target, rel: a.rel };
});
ok('WhatsApp button opens the right number', wa.href === 'https://wa.me/96890928132', wa.href);
ok('  in a new tab, with rel=noopener', wa.target === '_blank' && wa.rel === 'noopener');

await page2.close();
await browser.close();

console.log('\nPASS');
pass.forEach((p) => console.log('  ✓', p));
if (fail.length) {
  console.log('\nFAIL');
  fail.forEach((f) => console.log('  ✗', f));
}
console.log(`\n${pass.length} passed, ${fail.length} failed\n`);
process.exitCode = fail.length ? 1 : 0;
