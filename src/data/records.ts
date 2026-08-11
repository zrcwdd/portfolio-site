/**
 * The record — four engagements, no inflation.
 *
 * A value of `null` in a spec row renders as an em dash in --muted-2. That is
 * the page's central promise: where a figure is not yet confirmed it appears as
 * a dash rather than an estimate. NEVER replace a null here with a guess, a
 * rounded number or a range — the dash is the feature.
 */

export interface SpecRow {
  /** Row label. */
  k: string;
  /** Confirmed value, or null for "not yet confirmed" -> em dash. */
  v: string | null;
}

export interface Slot {
  /**
   * Aspect ratio of the reserved box.
   *
   * All three slots in a record share a ratio on purpose: the lower two sit
   * side by side in one grid row, and mismatched ratios would either stretch
   * one out of proportion or leave a gap under the shorter of them.
   */
  ratio: '16/9' | '16/10' | '4/5';
  /**
   * What this slot expects while empty; what the image IS once filled. An alt
   * that still describes an expectation after the file has landed is a lie to
   * anyone using a screen reader.
   */
  alt: string;
  /** Slug in public/img/work/. Absent = the slot stays reserved and empty. */
  img?: string;
}

export interface Record {
  n: string;
  category: string;
  spec: SpecRow[];
  /** Optional note under the spec table, left column. */
  asideNote?: string;
  client: string;
  subtitle: string;
  /** Only slots with a real image. An empty list renders no media block. */
  slots: Slot[];
  /** Record 04 asks its two columns differently from the other three. */
  labels: [string, string];
  columns: [string, string];
  chips: string[];
  /** Optional note under the chips, right column. */
  footnote?: string;
}

export const records: Record[] = [
  {
    n: '01',
    category: 'Client engagement',
    spec: [
      { k: 'Industry', v: 'Logistics & trading services' },
      { k: 'Platform', v: 'HTML · CSS · JavaScript' },
      { k: 'Pages', v: '8' },
      { k: 'Breakpoints', v: '3 designed' },
      { k: 'Duration', v: null },
      { k: 'Infra', v: 'Configured by us' },
      { k: 'Status', v: 'Production · maintained' },
    ],
    client: 'Rain Breezes',
    subtitle: 'Logistics · freight forwarding · industrial trading',
    slots: [
      {
        ratio: '16/9',
        img: 'rainbreeze-home',
        alt: 'Rain Breeze Trading & Services home page in Arabic, showing the shipping hero and the services bar beneath it',
      },
    ],
    labels: ['Situation', 'What we did'],
    columns: [
      'An established operating business with no modern online presence. Sharing the company online cost them credibility rather than earning it — a real commercial problem for a firm bidding on industrial work.',
      'Designed and built a responsive corporate site, then took ownership of everything around it: hosting, DNS, SSL, business email, performance, SEO foundations and the production deployment. Layouts designed at three breakpoints, not inherited from a theme.',
    ],
    chips: ['HTML', 'CSS', 'JavaScript', 'DNS', 'SSL', 'Business email', 'Microsoft 365'],
    // No "launch pending" note: the screenshot above shows a finished site and
    // the Status row already reads "Production · maintained". Add a link here
    // once there is a public URL to point at.
  },
  {
    n: '02',
    category: 'Digital product',
    spec: [
      { k: 'Type', v: 'Landing page & funnel' },
      { k: 'Language', v: 'Arabic, RTL-first' },
      { k: 'Focus', v: 'Conversion' },
      { k: 'Iterations', v: null },
      { k: 'Breakpoints', v: '3 designed' },
    ],
    asideNote: 'Exhibit 01 above is this thinking, made draggable',
    client: 'Khutwa',
    subtitle: 'Arabic-first landing page & marketing funnel',
    slots: [
      {
        ratio: '16/9',
        img: 'khutwa-landing',
        alt: 'Khutwa landing page in Arabic — the book cover, the headline and the launch price',
      },
      {
        ratio: '16/9',
        img: 'khutwa-dark',
        alt: 'The same Khutwa landing page in its dark theme, with a second headline variant',
      },
    ],
    labels: ['Situation', 'What we did'],
    columns: [
      'A digital product selling to an Arabic-speaking audience. A translated page was never going to be enough: reading direction, type, rhythm and the order of persuasion all differ.',
      "Built RTL-first, with the funnel designed as one sequence — traffic source through to conversion — rather than a page with a button on it. Hierarchy laid out around where an Arabic reader's attention actually lands.",
    ],
    chips: ['HTML', 'CSS', 'JavaScript', 'RTL layout', 'CRO'],
  },
  {
    n: '03',
    category: 'We are the client',
    spec: [
      { k: 'Role', v: 'Client and builder' },
      { k: 'Languages', v: 'Arabic & English' },
      { k: 'Scope', v: 'Brand · UX · CRO · legal · delivery · security' },
      { k: 'Iterations', v: null },
      { k: 'Policy pages', v: null },
    ],
    client: 'WafiTo',
    subtitle: 'Our own company site & digital-product storefront',
    slots: [
      {
        ratio: '16/9',
        img: 'wafito-home',
        alt: 'mywafito.com home page in Arabic, dark theme, with the two primary calls to action',
      },
    ],
    labels: ['Situation', 'What we did'],
    columns: [
      'We sell digital products to a bilingual audience, so we face exactly what our clients face: a stranger deciding whether to trust us in eight seconds. A case study, not a testimonial — we are the client here and we say so.',
      'Brand, UX, Arabic-first interface decisions, landing pages tested against each other, conversion structure, policy pages, product delivery, security and the trust systems around a purchase. Including this page. The third exhibit is the room you are standing in.',
    ],
    chips: ['Bilingual UX', 'CRO', 'Trust systems', 'Delivery', 'Security'],
  },
  {
    n: '04',
    category: 'Internal prototype · anonymised',
    spec: [
      { k: 'Type', v: 'Frontend application' },
      { k: 'Interfaces', v: 'Customer · driver · dispatch' },
      { k: 'Status', v: 'Prototype, client anonymised' },
      { k: 'Screens', v: null },
      { k: 'Breakpoints', v: '3 designed' },
    ],
    client: 'Freight platform',
    subtitle: 'Logistics web application — customer, driver, dispatch',
    slots: [
      {
        ratio: '16/9',
        img: 'freight-board',
        alt: 'The dispatch status board: every Bill of Lading with its customs, work-order, arrival and invoice stage. Client references and consignee names are redacted.',
      },
    ],
    labels: ['Problem', 'What we built'],
    columns: [
      'Small freight businesses still coordinate shipments over phone calls and spreadsheets. There was no request-match-track-complete workflow for them, so we built one to find out where the hard parts really are.',
      'Three connected interfaces — booking flow, driver view, dispatch dashboard with live maps — all responsive, because logistics happens on a phone in a truck cab and on a monitor in an office within the same minute.',
    ],
    chips: ['JavaScript', 'Responsive dashboard', 'Maps', 'Logistics UI'],
  },
];
