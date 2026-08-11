# WafiTo — Exhibit hall

A one-page portfolio for a small web studio in Salalah, Oman, built on a single
idea: **don't claim, demonstrate.** Three of its sections are working
instruments rather than screenshots — you can drag them, press them, and watch
real layout happen.

**Live:** [mywafito.com/work](https://mywafito.com/work) — deployed as one route
added to an existing production site, not a standalone deployment.

Astro 5 · TypeScript · **zero runtime dependencies** · 23 kB gzipped HTML ·
7.7 kB of JavaScript · Lighthouse 100 on desktop, CLS 0.

---

## The three exhibits

### 01 — The seam

<img src="docs/screenshots/seam.png" alt="A draggable seam splitting one demo site into an English left half and an Arabic right half, with every row aligning across the divide" width="100%">

Two layers render **the same container-queried demo site at the same width** —
one `dir="ltr"` in Inter, one `dir="rtl"` in IBM Plex Sans Arabic — revealed by
`clip-path` as you drag. There is no mirrored stylesheet and no `[dir='rtl']`
override anywhere in the component: every directional rule is a logical property
(`border-inline-end`, `padding-inline`), so direction flips the layout for free.

The claim it makes is row-for-row alignment across the divide, which is why the
script measures `.s-sub` and `.s-cards` on both layers and gives each pair one
shared height. Without that, the two scripts set text at different heights and
the whole argument collapses.

### 02 — The rig

<img src="docs/screenshots/rig.png" alt="A browser frame containing a demo site, with a live pixel readout showing 1090px wide and a rail tracking the travel between mobile and desktop" width="100%">

A real site inside a measuring frame. Pressing **Mobile** / **Desktop**
transitions the frame's `width`; the container queries inside reflow the site as
it travels — navigation collapses to a burger, three columns become one, the
stat band goes from four across to two. No scroll hijack, no sticky pin, no
scrubbing: the motion is the browser interpolating a CSS transition.

The pixel readout is **authored on the same curve** as that transition rather
than measured off the DOM, because measuring the animating element races
re-render and settles on stale values.

### 03 — The wire

<img src="docs/screenshots/wire.png" alt="A vertical accent line tracking scroll progress down six infrastructure steps, with square dots filling as the head passes each one" width="100%">

The infrastructure under a launch — domain, DNS, SSL, business email, edge,
hosting — as a wire the scroll runs along. Dots fill as the head passes them.

---

## Engineering constraints

The brief was unusually strict, and the constraints are the interesting part:

| | |
|---|---|
| **No animation library** | CSS transitions, `@keyframes`, and hand-written `requestAnimationFrame` tweens only |
| **No UI library, no Tailwind** | scoped CSS built on `clamp()` fluid scales and container queries |
| **No state library** | component-local state and imperative DOM writes |
| **Container queries are load-bearing** | Exhibits 01 and 02 resize a site *inside a resizing box* — a media query reads the viewport and would do nothing |
| **Border radius is 0 everywhere** | one accent colour, exposed as a single CSS custom property |
| **Em dashes are load-bearing** | an unconfirmed figure renders as `—`, never an estimate. Enforced by the data shape: a spec value is `string \| null`, and only `null` renders the dash |

`package.json` has an empty `dependencies` block. Nothing ships to the browser
except this project's own code.

## Performance

Measured with Lighthouse against the built output, not estimated:

| | performance | accessibility | best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| desktop | **100** | 97 | 96 | **100** | 0.7 s | **0** |
| mobile *(simulated slow 4G, 4× CPU)* | 90 | 97 | **100** | **100** | 3.2 s | **0** |

CSS is inlined (zero render-blocking stylesheets), fonts are self-hosted and
subset, images are AVIF with WebP and JPEG fallbacks at four widths. Every
scroll-linked instrument shares **one** `requestAnimationFrame` loop that
no-ops while the tab is hidden and dirty-checks before any DOM write.

## Verification

Interaction-heavy work is not something you can eyeball. This repo carries five
Chrome-driven suites — **186 assertions** — run against the real built site:

```bash
npm run build
npm run preview            # in another shell
node tools/verify-seam.mjs         # 35 — geometry, drag, keyboard, hint, CLS
node tools/verify-rig.mjs          # 45 — travel, readout sync, compact stages
node tools/verify-instruments.mjs  # 28 — the shared loop and its contract
node tools/verify-form.mjs         # 41 — endpoint branches + mailto payload
node tools/verify-page.mjs         # 37 — a11y, contrast, overflow, SEO
```

They assert things that are otherwise invisible: that there is exactly **one**
rAF loop at rest, that a sub-2px scroll produces **zero** DOM writes, that
document height is re-read once across 61 scrolling frames, that the Arabic
layer carries `lang="ar"`, that no element exceeds the viewport at 320 / 390 /
768 / 1024 / 1440 / 1920 px.

## Three problems worth reading about

**The readout drifted 654 px from the frame it described.** Interrupting a
travel mid-flight made the number jump to a target it never reached. Two
separate causes: the tween started from the *logical* target instead of the
on-screen value, and — once that was fixed — CSS applies a **reversing
shortening factor**, so a reversed transition doesn't run its full duration.
Taking both the clock *and* the duration from the transition's own
`getAnimations()` entry took worst-case divergence from **654 px to 0 px**.

**`aspect-ratio` resolves in both directions.** A CLS reservation on the seam
widget quietly broke its layout: once script set an explicit height, the box
derived its *width* from that height and collapsed from 1112 px to 921 px.
Pinning `width: 100%` means the ratio can only ever compute height.

**On a phone, the rig was showing a square.** The frame was scaled up to fill
the stage while its height stretched to match, producing a 0.68 aspect where a
handset is 0.46 — and desktop then overflowed the stage by 367 px. Fitting both
ends naively is the documented trap (they land ~20 px apart and the travel looks
like nothing happened), so the phone end is now held at a fixed share of the
stage: handset proportions, everything in frame, and desktop still visibly ~47%
wider.

## Stack and layout

```
src/
  components/exhibits/   Seam, Rig, Wire + their demo sites
  scripts/               seam.ts · rig.ts · instruments.ts · contact.ts
  data/                  records.ts · seam.ts  (copy lives in data, not markup)
  styles/                tokens.css · global.css
functions/work/api/      Cloudflare Pages Function for the enquiry form
tools/                   build + five verification suites
docs/HANDOFF.md          the original design specification
```

Deployment is the unusual part: this is **not** a standalone site. It builds
with `base: '/work'` and syncs into an existing Cloudflare Pages project as one
more directory, so the whole property remains a single build with a single
`_headers` file. `tools/sync-to-site.mjs` refuses to run unless it can
fingerprint the target as the real site, and is dry-run by default.

## Running it

```bash
npm install
npm run fonts      # self-hosts the four families (already committed)
npm run dev
```

Build with `npm run build`; preview the built output with `npm run preview`.
The page is served at `/work`, not `/`.

## What's not here

In the spirit of the page itself:

- The contact form currently opens a prefilled `mailto:` rather than sending
  server-side. The Pages Function behind it is written, deployed and tested —
  it needs an API key, and `config.contactMode` flips between the two.
- Mobile screenshots and a portrait were never supplied, so those slots were
  removed rather than filled with stock.
- Mobile Lighthouse sits at 90 against a 95 target. It is render delay under a
  deliberately pessimistic profile, not network — CLS and TBT are both 0.

## Credits and licence

Design specification and copy by WafiTo. Client screenshots are used with
permission and are redacted where they carried operational data.

The **source code** is MIT licensed (see `LICENSE`). The **copy, brand marks,
fonts and screenshots** are not — they belong to WafiTo and its clients, and are
included here only so the project reads as what it is.
