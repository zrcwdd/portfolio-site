/**
 * Base-path helper.
 *
 * This page is served at mywafito.com/work, so a `/`-rooted asset URL does not
 * 404 — it silently resolves against the PARENT site, which is worse. Every
 * asset reference goes through here.
 *
 * Astro's BASE_URL may or may not carry a trailing slash depending on config,
 * so normalise rather than assume.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Resolve a path inside public/ against the /work base. */
export const asset = (path: string): string => `${BASE}/${path.replace(/^\/+/, '')}`;

/** The page's own root URL. */
export const base = BASE || '/';
