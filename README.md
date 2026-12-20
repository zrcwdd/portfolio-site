# Ibrahim Ismail — selected work

My portfolio: one page, built on a single idea — **don't claim, demonstrate.**
Three of its sections are working instruments rather than screenshots, the
background is live, and every project carries its real status, including the ones
that are unfinished.

**Live:** [mywafito.com/work](https://mywafito.com/work)

<img src="docs/screenshots/hero.png" alt="The opening screen: the headline “Solutions built to fit your needs.” over a dark elastic grid with small packets running along its lines" width="100%">

Astro 5 · TypeScript · **zero runtime dependencies** · 33 kB of HTML and 16 kB of
JavaScript, gzipped · Lighthouse 100 on desktop · CLS 0

## Who did what

I set the concept, the content, the design direction, the rules and the checks,
and reviewed the result. **The code was written by an AI coding agent working to
that direction.** The specification it started from is in
[`docs/HANDOFF.md`](docs/HANDOFF.md); the page has moved on since, and where they
differ the page is right.

---

## The three exhibits

### 01 — The seam

<img src="docs/screenshots/seam.png" alt="A draggable seam splitting the Rain Breeze home page into an English left half and an Arabic right half, with every row aligned across the divide" width="100%">

A client's home page, rebuilt live in both of its directions. Two layers render
**the same container-queried component at the same width**, one `dir="ltr"` and
one `dir="rtl"`, and dragging reveals one over the other with `clip-path`. There
is no mirrored stylesheet: padding, borders and order are logical properties, so
direction flips the layout for free.

The claim is row-for-row alignment, so the script measures the headline, the
paragraph and the cards on both layers and gives each pair one shared height.
Without that, two scripts set text at two heights and the argument collapses.

### 02 — The rig

<img src="docs/screenshots/rig.png" alt="A demonstration site inside a measuring frame at phone width, with a live readout showing 390 pixels wide" width="100%">

A site for a fictional company inside a measuring frame. Pressing **Mobile** or
**Desktop** transitions the frame's `width`, and the container queries inside
reflow the site as it travels. A media query could not do this: it reads the
viewport, which never changes.

### 03 — The wire

<img src="docs/screenshots/wire.png" alt="A vertical line tracking scroll progress down six infrastructure steps, with square dots filling as it passes each one" width="100%">

The infrastructure under a launch — domain, DNS, SSL, business email, edge,
hosting — as a wire the scroll runs along.

## Phone first

<img src="docs/screenshots/phone.png" alt="Three phone screens: the opening with its two buttons, the English and Arabic seam, and the Sahal project with its animated logo" width="100%">

Most people open a portfolio link on their phone, so nothing depends on a cursor.
Scrolling does what hovering does on a desktop: it slides the light and dark
comparison across, turns a website capture from day to night, and draws the Sahal
journey line. Dragging sideways takes over from the scroll, and vertical swipes
always scroll the page.

## Engineering constraints

| | |
|---|---|
| **No animation library** | CSS transitions, `@keyframes` and hand-written `requestAnimationFrame` only, including the spring mesh behind the page |
| **No UI library, no Tailwind, no state library** | scoped CSS on `clamp()` scales and container queries |
| **One frame loop** | everything that moves shares a single `requestAnimationFrame` loop that does nothing while the tab is hidden |
| **Scrolling is never hijacked** | effects read the scroll position; they do not change it |
| **Reduced motion is a real path** | the field is off, nothing moves and all content is in place |
| **An unknown figure is an em dash** | a value is `string \| null`, and only `null` renders `—`. Never an estimate |
| **Every project has one status** | a TypeScript union, so "delivered" cannot be implied by leaving it out |

## Performance

Lighthouse 12.8 against the built page, then the live one:

| | performance | accessibility | best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| desktop, local build | **100** | 97 | 96 | 100 | 0.6 s | **0** |
| mobile, local build, three runs | 95 · 95 · 95 | 97 | 96 | 100 | 2.7 s | **0** |
| mobile, live site, three runs | 88 · 99 · 97 | 97 | 100 | 100 | 1.6–3.4 s | **0** |

Mobile figures use Lighthouse's simulated slow 4G and 4× CPU slowdown. The
stylesheet is inlined, fonts are self-hosted, images are AVIF with WebP and JPEG
fallbacks, and no video is fetched until its section is near.

## Verification

Motion is hard to check by eye, so Chrome-driven suites run **193 checks**
against the built site:

```bash
npm run build
npm run preview                    # then, in another shell:
node tools/verify-motion.mjs       # 49 — field, comparisons, video, touch, reduced motion
node tools/verify-rig.mjs          # 45 — travel, readout sync, compact stages
node tools/verify-seam.mjs         # 38 — alignment, drag, keyboard, layout shift
node tools/verify-page.mjs         # 37 — accessibility, contrast, overflow, SEO
node tools/verify-instruments.mjs  # 24 — the shared loop and its contract
```

They assert things that are otherwise invisible: that there is exactly **one**
frame loop, that a scroll under 2px writes **nothing** to the DOM, that the
seam's rows start and end level in both languages, and that nothing overflows
from 320 to 1920px. Each takes a URL, so the same checks run against the live
page.

`tools/verify-form.mjs` covers the enquiry form. It opens your mail app, so it is
separate — and `npm run verify` includes it.

## Three problems worth reading about

**The readout drifted 654px from the frame it described.** Interrupting the rig
mid-travel made the number jump to a target it never reached. The tween started
from the logical target instead of the value on screen, and CSS applies a
**reversing shortening factor**, so a reversed transition does not run its full
duration. Taking both the clock and the duration from the transition's own
`getAnimations()` entry brought the worst case to 0px.

**English showed through the Arabic.** Both layers of the seam stacked their
contents in one shared context, so a raised element in the lower layer painted
over the upper one. `isolation: isolate` on each layer gave each its own.

**The headline was unreadable.** Letters near the cursor originally scattered.
It looked clever and got in the way of the one sentence that matters, so they now
move by 5px at most and settle back exactly.

## Layout

```
src/
  components/            one file per section
  components/exhibits/   Seam, Rig, Wire and their demo sites
  scripts/               ticker.ts (the one loop), field.ts (the mesh), one file per instrument
  data/                  records.ts, seam.ts, reels.ts — copy lives in data, not markup
  styles/                tokens.css, global.css
functions/work/api/      Cloudflare Pages Function for the enquiry form
tools/                   image, font and video preparation; the suites; deployment sync
docs/HANDOFF.md          the original design specification
```

This is one route on an existing site, not a standalone deployment. It builds
with `base: '/work'` and syncs into the parent Cloudflare Pages project as one
more directory. `tools/sync-to-site.mjs` refuses to run unless it recognises the
target as the real site, and is a dry run by default.

## Running it

```bash
npm install
npm run dev
```

The page is served at `/work`, not `/`.

## Known limits

- The contact form opens a prefilled email rather than sending from the server.
  The Pages Function behind it is written but needs an API key;
  `config.contactMode` switches between the two.
- The smallest footnote grey measures 2.98:1 against a 3:1 target.
- With several videos playing at once, headless Chrome falls to about 30 frames a
  second on desktop.

## Licence

The **source code** is MIT licensed (see [`LICENSE`](LICENSE)). Everything else is
**not licensed for reuse**: the written copy, the WafiTo, Sahal and Rain Breeze
names, logos, designs and website text, the photographs, the screenshots and the
videos belong to their owners, and are here only so the project builds and reads
as what it is. Fonts carry their own licences.
