/**
 * Site config. These are the four props the prototype exposed to its editor,
 * kept as configuration rather than baked into markup.
 */
export const config = {
  /** THE accent. Written to --a on the root; every accent usage reads it. */
  accent: '#9184d9',
  /** The live grid behind the page. Not drawn under prefers-reduced-motion. */
  showField: true,
  /** The "engineering underneath" table in § About. */
  showEngineering: true,
  /**
   * Contact form endpoint. Empty means "use the built-in Pages Function at
   * <base>/api/enquiry" — set this only to point the form somewhere else.
   */
  formEndpoint: '',

  /**
   * How the enquiry form submits.
   *
   *   'mailto'   opens the visitor's own mail client with every field already
   *              filled in. Needs no API key and nothing server-side, but the
   *              enquiry only reaches you once THEY press send.
   *   'endpoint' POSTs to the Pages Function, which sends via Resend. Requires
   *              RESEND_API_KEY in the Cloudflare environment.
   *
   * The Function stays deployed and tested either way; flipping this back to
   * 'endpoint' is the only change needed once the key is in place.
   */
  contactMode: 'mailto' as 'mailto' | 'endpoint',
} as const;

/** Deployment facts, kept in one place because several of them are traps. */
export const meta = {
  title: 'Ibrahim Ismail — Selected work',
  description:
    'Selected work by Ibrahim Ismail — multilingual web development, brand identity, AI-assisted content. Three working exhibits, and the real status on every project.',
  /** This page is a sub-route of the already-live mywafito.com. */
  canonical: 'https://mywafito.com/work',
  email: 'contact@mywafito.com',
  whatsapp: '+968 9092 8132',
  whatsappHref: 'https://wa.me/96890928132',
  /** The parent site's root — the HUD and footer link back to it. */
  home: '/',
} as const;
