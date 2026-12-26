/**
 * Sync the /work page into the live site tree: new-page/work.html -> site/work.html
 * and new-page/work/ -> site/work/.
 *
 * Since 26 Dec 2026 the page is the hand-written one in new-page/ (plain HTML,
 * CSS and JS, no build step; see new-page/START-HERE.md). The Astro build in
 * dist/ is the OLD page and is never copied any more, so a later `npm run build`
 * followed by this script cannot bring the old page back.
 *
 * The parent site is hand-written static HTML deployed by direct wrangler
 * upload — there is no build step and no git repo. So this page builds here and
 * lands there as one more directory, and the whole tree deploys as a single
 * Cloudflare Pages upload: one project, one _headers, one sitemap.
 *
 *   npm run sync:site           dry run — prints what would change
 *   npm run sync:site -- --write  actually writes
 *
 * Guard rails, because this writes into a LIVE site:
 *   - it writes to exactly two places: site/work/ and site/functions/work/
 *   - it refuses to run if the target root does not look like the real site
 *   - it never touches _headers, sitemap.xml, robots.txt or any parent route;
 *     those edits are listed as instructions for a human to apply
 *
 * NOTE: site/functions/ is new. Adding it turns the parent Pages project from a
 * pure static upload into one with Functions. That is supported and changes
 * nothing about the existing routes — every current page is still served as a
 * static asset — but it IS a change to how the property deploys, so it is
 * called out here rather than slipped in.
 */
import { cp, rm, mkdir, stat, readdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'new-page');
const SRC_PAGE = join(SRC, 'work.html');
const SRC_DIR = join(SRC, 'work');
const SITE = resolve(ROOT, '..', 'handoff', 'site');
const TARGET = join(SITE, 'work');

/** The Pages Function that backs the contact form. */
const FN_SRC = join(ROOT, 'functions', 'work');
const FN_TARGET = join(SITE, 'functions', 'work');

const WRITE = process.argv.includes('--write');

/** Files that prove we are pointed at the real site and not an empty folder. */
const FINGERPRINT = ['index.html', '_headers', 'sitemap.xml', 'assets/shell.css'];

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  for (const f of [SRC_PAGE, SRC_DIR]) {
    if (!(await exists(f))) throw new Error(`Refusing to sync: ${f} is missing.`);
  }

  for (const f of FINGERPRINT) {
    if (!(await exists(join(SITE, f)))) {
      throw new Error(
        `Refusing to sync: ${SITE} does not look like the live site (missing ${f}).`
      );
    }
  }

  // Belt and braces: both resolved targets must sit inside the site root and
  // end in /work. A path bug here would overwrite the live homepage.
  for (const t of [TARGET, FN_TARGET]) {
    if (!t.startsWith(SITE + '/') || !t.endsWith('/work')) {
      throw new Error(`Refusing to sync: unsafe target ${t}`);
    }
  }

  const files = [];
  const walk = async (dir, rel = '') => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(join(dir, e.name), r);
      else files.push(r);
    }
  };
  await walk(SRC_DIR);

  const had = await exists(TARGET);
  console.log(`${WRITE ? 'SYNC' : 'DRY RUN'}  ${SRC}\n     -> ${SITE}/work.html + ${TARGET}${had ? '  (replacing)' : '  (new)'}\n`);
  for (const f of files.sort()) console.log(`  work/${f}`);
  console.log(`  work.html\n\n  ${files.length + 1} files`);

  const hasFn = await exists(FN_SRC);
  if (hasFn) {
    console.log(`\n  ${FN_SRC}\n     -> ${FN_TARGET}\n`);
    const entries = await readdir(FN_SRC, { recursive: true, withFileTypes: true });
    entries
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .sort()
      .forEach((f) => console.log(`  functions/work/api/${f}`));
  }

  if (WRITE) {
    await rm(TARGET, { recursive: true, force: true });
    await mkdir(TARGET, { recursive: true });
    await cp(SRC_DIR, TARGET, { recursive: true });
    // The page goes in as a FLAT FILE beside about.html / contact.html, not as
    // work/index.html: Cloudflare Pages would 308 /work to /work/ for a
    // directory index, which contradicts the canonical URL.
    await cp(SRC_PAGE, join(SITE, 'work.html'));

    if (hasFn) {
      await rm(FN_TARGET, { recursive: true, force: true });
      await mkdir(FN_TARGET, { recursive: true });
      await cp(FN_SRC, FN_TARGET, { recursive: true });
    }
    console.log('\nWritten.');
  }

  console.log(`
Manual edits still required in ${SITE} (this script will not make them):

  1. _headers — add ONLY Cache-Control rules. Cloudflare Pages APPENDS header
     values across matching rules, so re-declaring Content-Security-Policy for
     /work/* would concatenate with the /* rule and produce an invalid value.
     The existing CSP already covers this page: self-hosted fonts, same-origin
     island JS and a same-origin form endpoint are all 'self'.

        /work
          Cache-Control: public, max-age=600, must-revalidate

        /work/_astro/*
          Cache-Control: public, max-age=31536000, immutable

        /work/fonts/*
          Cache-Control: public, max-age=31536000, immutable

  2. sitemap.xml — add one entry to the EXISTING file, do not emit a new one:

        <url><loc>https://mywafito.com/work</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>

  3. robots.txt — no change. It already allows everything.
  4. DNS and mail — no change. contact@mywafito.com is live, and the enquiry
     form deliberately sends from the provider's own verified domain with
     Reply-To set to the enquirer, precisely so no DKIM/SPF record is needed.

  5. Cloudflare Pages > Settings > Environment variables (Production):

        RESEND_API_KEY   the secret, from resend.com  — required
        ENQUIRY_TO       optional, defaults to contact@mywafito.com
        ENQUIRY_FROM     optional, defaults to the provider's shared sender

     Set these in the dashboard, never in the repo. Without RESEND_API_KEY the
     form returns a clean error state rather than pretending to have sent.

  6. Optional, for rate limiting: create a KV namespace and bind it to this
     Pages project as ENQUIRY_RATE. Without it the honeypot and the field
     length caps still apply — submissions just are not counted per IP.
`);
}

main().catch((e) => {
  console.error(`\n${e.message}\n`);
  process.exit(1);
});
