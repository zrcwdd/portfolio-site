/**
 * The record — selected work.
 *
 * Two rules govern this file.
 *
 * 1. A value of `null` in a spec row renders as an em dash in --muted-2. Where
 *    a figure is not yet confirmed it appears as a dash rather than an
 *    estimate. NEVER replace a null with a guess, a rounded number or a range.
 *
 * 2. Every record carries exactly one `status`. A site being publicly
 *    reachable is NOT the same as having owned its deployment or maintaining
 *    it, and a delivered design is NOT the same as permission to publish it.
 *    The status vocabulary exists so neither can be implied by omission.
 */

export type Status =
  /** Completed and handed over. */
  | 'Delivered'
  /** Implementation complete; formal handover still outstanding. */
  | 'Built · awaiting handover'
  /** Active work remains. */
  | 'In progress'
  /** A defined part of something larger, without claiming the whole. */
  | 'Contribution'
  /** Research or experiment that did not become a deliverable. */
  | 'Exploratory';

export interface SpecRow {
  /** Row label. */
  k: string;
  /** Confirmed value, or null for "not yet confirmed" -> em dash. */
  v: string | null;
}

export interface Slot {
  ratio: '16/9' | '16/10' | '8/3' | '4/5';
  /** What the image IS. An alt describing an expectation is a lie to a screen reader. */
  alt: string;
  /** Slug in public/img/work/. Absent = no image. */
  img?: string;
  /** Shown under the image. Alt is for a screen reader; this is for everyone,
      and the two say different things on purpose. */
  caption?: string;
  /** The image's own background, for a film frame it does not fill. */
  ground?: string;
}

export interface Record {
  n: string;
  /** Whose project this was — not a service category. */
  category: string;
  status: Status;
  /** featured = full case study; minor = compact entry. */
  tier: 'featured' | 'minor';
  spec: SpecRow[];
  asideNote?: string;
  client: string;
  /** Set when `client` is Arabic, so the heading carries lang and dir. */
  clientLang?: 'ar';
  subtitle: string;
  slots: Slot[];
  /**
   * How the images are presented.
   *   'single'   (default) one image.
   *   'compare'  two versions of one page with a divider between them.
   *   'film'     the animated Sahal mark, then the process as a sideways strip.
   *   'site'     a live website the cursor scrolls and re-themes. Needs `href`.
   */
  media?: 'single' | 'compare' | 'film' | 'site';
  /** The live site, for `site`. */
  href?: string;
  /** Adds the Khalid episodes underneath. */
  reels?: boolean;
  /** The project's own colour, taken from its brand; tints the live background. */
  mood?: string;
  /** How far the background rolls like water, in pixels. */
  swell?: number;
  /** The two sides of a `compare`, left then right. */
  sides?: [string, string];
  labels: [string, string];
  columns: [string, string];
  /** Capability labels — the broader skills this project evidences. */
  chips: string[];
  /** Concrete tools and technologies, kept separate from capabilities. */
  tools?: string[];
  /** A longer write-up of the project, published elsewhere. */
  caseStudy?: { href: string; label: string };
  /** Limits, permissions and anything that would otherwise be implied. */
  footnote?: string;
}

export const records: Record[] = [
  {
    n: '01',
    category: 'Client project',
    status: 'Delivered',
    tier: 'featured',
    spec: [
      { k: 'Industry', v: 'Logistics & freight services' },
      { k: 'Scope', v: 'Brand strategy · identity · digital setup' },
      { k: 'Rounds', v: '4 rounds · 3 directions · 17 lockup variants' },
      { k: 'Timeline', v: 'October – November 2026' },
      { k: 'Palette', v: 'Limestone & Basalt, with Khareef Mist and Dune' },
      { k: 'Contrast', v: '11.5:1 and 6.1:1' },
    ],
    client: 'Sahal Global Solutions',
    mood: '#ece6da',
    swell: 11,
    subtitle: 'Brand strategy, identity and digital setup for an Omani logistics company',
    /* Order, alt text and captions are taken from the client's own logo case
       study rather than rewritten. The approved construction caption covers two
       images, so its two sentences sit with the image each one describes. */
    media: 'film',
    slots: [
      {
        ratio: '16/9',
        img: 'sahal-01-hero',
        alt: 'Sahal Global Solutions logo in Limestone on Basalt: the SAHAL wordmark with a truck, vessel and plane on a journey line beneath it',
      },
      {
        ratio: '8/3',
        img: 'sahal-02-evolution',
        ground: '#ece6da',
        alt: 'Five steps of the Sahal logo, from the Exhale wordmark to the final journey line',
        caption: 'Four rounds, 17 variants. Each step kept the one before it intact.',
      },
      {
        ratio: '16/9',
        img: 'sahal-03-wordmark-construction',
        alt: 'SAHAL wordmark on a unit grid: 100 u cap height, 7 u stroke, 32 u gaps, level line 38 u above the baseline',
        caption: 'One stroke, one grid.',
      },
      {
        ratio: '16/9',
        img: 'sahal-04-vehicle-icons',
        alt: 'Truck, vessel and plane on a 120 × 40 unit grid, with the shared container row highlighted',
        caption: 'The truck carries the vessel’s own container row.',
      },
      {
        ratio: '16/10',
        img: 'sahal-05-lockup-specs',
        ground: '#ece6da',
        alt: 'Final Sahal lockup with clear space and the measurements of the journey line, vehicles and descriptor',
        caption: 'The Journey line: flat road, down to sea level, then take-off.',
      },
      {
        ratio: '8/3',
        img: 'sahal-06-palette',
        ground: '#ece6da',
        alt: 'Limestone, Basalt, Khareef Mist and Dune swatches with hex values',
        caption: 'Limestone & Basalt: the sand and stone of Salalah, with Khareef Mist as the accent.',
      },
      {
        ratio: '8/3',
        img: 'sahal-07-sizes',
        ground: '#ece6da',
        alt: 'The Sahal logo at 400, 240 and 160 px wide, and the name-only version at 96 px',
        caption: 'Below 160 px the journey line steps back and the name carries the brand.',
      },
    ],
    labels: ['Context', 'What I did'],
    columns: [
      'A new Oman-based logistics and freight business. The first wordmark was liked, but it read as finance or law rather than logistics — and the Omani market is already full of navy and orange, swooshes, globes and literal trucks and ships. The brief became: make it unmistakably logistics without reaching for any of that, and without losing the calm, premium feel the partners had chosen.',
      'Brand discovery with the partners — business model, services, customers, values and ambitions — then research into the Omani logistics market and competitor positioning. Three creative directions, developed across four rounds into seventeen lockup variants, with colour and visual identity exploration and presentation to stakeholders. Registered the company domain and configured Google Workspace business email. The positioning settled on ease, trust and responsibility — taking care of the complicated part so the customer can rest easy — rather than another claim about speed.',
    ],
    chips: [
      'Brand Strategy',
      'Creative Direction',
      'Visual Identity',
      'Market Research',
      'IT Infrastructure',
    ],
    tools: ['Google Workspace', 'Domain & DNS'],
    footnote:
      'Logo, construction and palette — 2026. Shown with the client’s permission. The website that followed is the next record.',
  },

  {
    n: '02',
    category: 'Client project',
    status: 'Delivered',
    tier: 'featured',
    spec: [
      { k: 'Live at', v: 'sahalgs.com' },
      { k: 'Launched', v: '3 December 2026' },
      { k: 'Pages', v: '6' },
      { k: 'Themes', v: 'Light and dark' },
      { k: 'Language', v: 'English, ready to mirror for Arabic' },
      { k: 'Lighthouse', v: '99–100 performance · 100 elsewhere' },
    ],
    client: 'Sahal — website',
    mood: '#9aaea6',
    swell: 5,
    subtitle: 'Company website, designed, built and put live',
    media: 'site',
    href: 'https://sahalgs.com',
    slots: [
      {
        ratio: '16/10',
        img: 'sahal-site-desk-light',
        alt: 'The Sahal home page, light theme beside dark: a truck on a desert road under the line “Give us your shipment. Rest easy.”, then the quote form, services, the five stages of a delivery and the main route',
      },
    ],
    labels: ['Context', 'What I did'],
    columns: [
      'With the identity settled, the company needed a website that could take a shipment enquiry from a phone. My first design read more like a software company than a logistics one, so I started again from the promise the brand already makes: hand over your shipment and rest easy.',
      'Six pages in plain HTML, CSS and JavaScript, with no framework, no trackers and no cookies. The quote form opens a ready-written WhatsApp message on a phone and an email on a computer. Light and dark themes follow the visitor’s device, and the layout is already written to mirror when an Arabic version comes. I put it live on Cloudflare without touching the company’s email records, then measured it there.',
    ],
    chips: ['Frontend Development', 'Web Design', 'Performance Optimisation', 'Technical SEO', 'Deployment'],
    tools: ['HTML', 'CSS', 'JavaScript', 'Python', 'Cloudflare'],
    footnote:
      'Built with an AI coding agent working to my direction; I set the design, the rules and the checks, and reviewed the result. The form hands off to WhatsApp or email and does not store enquiries.',
  },

  {
    n: '03',
    category: 'Own product',
    status: 'In progress',
    tier: 'featured',
    spec: [
      { k: 'Type', v: 'Arabic ebook & short-form video campaign' },
      { k: 'Book', v: '301 pages · 26 behaviours' },
      { k: 'Audience', v: 'Saudi & Gulf readers' },
      { k: 'Platforms', v: 'Reels · TikTok' },
      { k: 'Videos', v: '75+ finished · 35–60 seconds' },
      { k: 'Format', v: '1080×1920 at 30 fps' },
      { k: 'Results', v: '1.6M+ Instagram views in the last 60 days' },
    ],
    client: '«لماذا يربح السامّون؟»',
    mood: '#c9a45c',
    reels: true,
    clientLang: 'ar',
    subtitle: 'An Arabic ebook, and the AI-assisted video pipeline built to market it',
    media: 'compare',
    sides: ['Light', 'Dark'],
    slots: [
      {
        ratio: '16/9',
        img: 'wtpw-light',
        alt: 'The ebook’s sales page in Arabic, light theme, laid out right to left: the cover, the title, the price and the buy button',
        caption: 'The sales page, built right to left from the start.',
      },
      {
        ratio: '16/9',
        img: 'wtpw-dark',
        alt: 'The same sales page in its dark theme, laid out identically',
        caption: 'The same page in its dark theme.',
      },
    ],
    labels: ['Context', 'What I did'],
    columns: [
      'I wrote and sell an Arabic ebook about toxic behaviour, to a Saudi and Gulf readership. Marketing it on Reels and TikTok meant producing a lot of short video quickly, in Gulf dialect, with no studio and no budget for one.',
      'Designed a repeatable six-beat formula: the canvas clears, the character is introduced, the situation is set up, the behaviour from the book plays out, the outcome lands on a split screen, and the character turns to the viewer. Re-staged chapters in new everyday settings — an office, a family home, a university group project — so the videos do not give away the book’s own examples, and wrote the Gulf-dialect captions. When one video’s plot failed to hold together for viewers, I required every later one to follow a clear chain of cause and effect. Wrote the narrator specification, directed the voice-over against it, then diagnosed and corrected the drift where narration ran ahead of the animation. Chose tools on credit cost and commercial licensing — one provider’s free tier is non-commercial only — and dropped an earlier AI-video experiment once content-policy filters made it unworkable.',
    ],
    chips: [
      'AI-Assisted Content',
      'Creative Direction',
      'Social Media Creative',
      'Copywriting',
      'Arabic Localisation',
    ],
    tools: ['HTML/SVG animation', 'Playwright', 'ffmpeg', 'ElevenLabs', 'CapCut'],
    caseStudy: {
      href: 'https://github.com/zrcwdd/arabic-reels-pipeline',
      label: 'Read the case study on GitHub',
    },
    footnote:
      'The views are for the whole account, on Instagram only, from its Insights dashboard on 21 December 2026. Claude Code writes the first draft of each script and I rewrite it in natural Khaleeji Arabic. It also built the animation pipeline to my specification: I wrote the formula and the narrator spec, directed the iterations and fixed the timing — I did not hand-write that code, and I am not a trained animator. No voice cloning and no model training were involved.',
  },

  /* ----- compact entries ------------------------------------------------- */

  {
    n: '04',
    category: 'Client project',
    status: 'Contribution',
    tier: 'minor',
    spec: [
      { k: 'Covered', v: '62 containers · 49 shipments' },
    ],
    client: 'Rain Breeze — shipment dashboard',
    subtitle: 'Operational data and reporting contribution',
    slots: [
      {
        ratio: '16/9',
        img: 'freight-board',
        alt: 'The shipment status board: each Bill of Lading with its customs, work-order, arrival and invoice stage. Client references and consignee names are redacted.',
      },
    ],
    labels: ['What I did', ''],
    columns: [
      'Contributed to a shipment dashboard covering 62 containers across 49 shipments. The screenshot is the client’s own board, with references and consignee names redacted. Nothing beyond that contribution is claimed here: I did not build a booking flow, a driver interface or map functionality.',
      '',
    ],
    chips: ['Data Quality', 'Logistics UI'],
  },
];

/** Full case studies. */
export const featured = records.filter((r) => r.tier === 'featured');
/** Compact entries — smaller contributions and personal products. */
export const minor = records.filter((r) => r.tier === 'minor');
