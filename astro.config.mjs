// @ts-check
import { defineConfig } from 'astro/config';

// This page is one route added to the already-live mywafito.com, served at
// /work. Every emitted asset URL, link and anchor has to carry that prefix —
// a `/`-rooted URL would 404 or, worse, silently hit the parent site.
//
// trailingSlash matches the parent exactly: it 308s /about/ -> /about, so this
// page is /work, never /work/.
export default defineConfig({
  site: 'https://mywafito.com',
  base: '/work',
  trailingSlash: 'never',
  output: 'static',
  build: {
    // /work/index.html, so Cloudflare Pages serves it at /work with the same
    // extensionless behaviour as every other route on the site.
    format: 'directory',
    // One page, one visit: a separate stylesheet is a render-blocking round
    // trip that buys nothing here. Inlining it removes ~300ms from first paint
    // on throttled mobile, and the HTML is no-cache anyway so there is no
    // second-visit cache to preserve.
    inlineStylesheets: 'always',
  },
  // The parent site emits its own sitemap.xml and robots.txt; we add one <url>
  // entry to the existing file rather than shipping competing ones.
  devToolbar: { enabled: false },
  compressHTML: true,
});
