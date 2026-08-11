/**
 * Add the /work route to the parent site's _headers and sitemap.xml.
 *
 * These are the only two files this project ever touches outside site/work/,
 * and both belong to a LIVE site — so: idempotent, backed up, and dry-run by
 * default.
 *
 *   node tools/patch-site.mjs             show the diff
 *   node tools/patch-site.mjs --write     apply it
 */
import { readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = resolve(ROOT, '..', 'handoff', 'site');
const WRITE = process.argv.includes('--write');

/* Cache-Control ONLY.
   Cloudflare Pages APPENDS header values across every matching rule, so
   re-declaring Content-Security-Policy for /work/* would concatenate with the
   /* rule and emit an invalid, unparseable policy. The existing CSP already
   covers this page: self-hosted fonts, same-origin module scripts and a
   same-origin form endpoint are all 'self'. Nothing to add. */
const HEADERS_BLOCK = `
# --- /work: the exhibit page ------------------------------------------------
# Cache-Control only. Security headers are inherited from the /* rule above —
# re-declaring them here would APPEND, not override, and break the policy.
/work
  Cache-Control: public, max-age=600, must-revalidate

/work/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/work/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/work/img/*
  Cache-Control: public, max-age=31536000, immutable
`;

const SITEMAP_ENTRY =
  '  <url><loc>https://mywafito.com/work</loc><lastmod>DATE</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>';

const exists = async (p) => stat(p).then(() => true).catch(() => false);

function diff(before, after, label) {
  const b = before.split('\n');
  const a = after.split('\n');
  const added = a.filter((l) => !b.includes(l));
  console.log(`\n--- ${label} ---`);
  if (!added.length) {
    console.log('  (already applied — no change)');
    return false;
  }
  added.forEach((l) => console.log('  + ' + l));
  return true;
}

async function main() {
  for (const f of ['_headers', 'sitemap.xml', 'index.html']) {
    if (!(await exists(join(SITE, f)))) throw new Error(`Not the live site: missing ${f} in ${SITE}`);
  }

  let changed = false;

  /* --- _headers --------------------------------------------------------- */
  const hPath = join(SITE, '_headers');
  const headers = await readFile(hPath, 'utf8');
  let headersNext = headers;
  if (headers.includes('/work\n') || headers.includes('/work/_astro/*')) {
    console.log('\n--- _headers ---\n  (already applied — no change)');
  } else {
    headersNext = headers.trimEnd() + '\n' + HEADERS_BLOCK;
    changed = diff(headers, headersNext, '_headers') || changed;
  }

  /* --- sitemap.xml ------------------------------------------------------ */
  const sPath = join(SITE, 'sitemap.xml');
  const sitemap = await readFile(sPath, 'utf8');
  let sitemapNext = sitemap;
  if (sitemap.includes('mywafito.com/work')) {
    console.log('\n--- sitemap.xml ---\n  (already applied — no change)');
  } else {
    // Match the date format already in the file rather than inventing one.
    const lastmod = /<lastmod>([\d-]+)<\/lastmod>/.exec(sitemap)?.[1] ?? new Date().toISOString().slice(0, 10);
    const entry = SITEMAP_ENTRY.replace('DATE', lastmod);
    // Insert after the last <url> so the file keeps its existing ordering.
    const i = sitemap.lastIndexOf('</url>') + '</url>'.length;
    sitemapNext = sitemap.slice(0, i) + '\n' + entry + sitemap.slice(i);
    changed = diff(sitemap, sitemapNext, 'sitemap.xml') || changed;
  }

  if (!changed) {
    console.log('\nNothing to do.\n');
    return;
  }

  if (!WRITE) {
    console.log('\nDRY RUN — pass --write to apply.\n');
    return;
  }

  // Back up before touching a live file. Restore with: mv X.bak X
  for (const [p, next] of [[hPath, headersNext], [sPath, sitemapNext]]) {
    if (!(await exists(p + '.bak'))) await copyFile(p, p + '.bak');
    await writeFile(p, next);
  }
  console.log('\nApplied. Backups written alongside as _headers.bak / sitemap.xml.bak\n');
}

main().catch((e) => {
  console.error(`\n${e.message}\n`);
  process.exitCode = 1;
});
