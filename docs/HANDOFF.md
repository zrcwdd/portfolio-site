# Handoff: WafiTo — Exhibit Portfolio Site

## Overview
A single-page portfolio and enquiry site for **WafiTo** (Ibrahim Ismail, Salalah, Oman — web design & digital solutions studio). Its argument is "don't claim, demonstrate": three of the sections are working interactive exhibits rather than screenshots, and the case-study record is deliberately un-inflated (unknown numbers show as an em dash, never an estimate).

**Deployment target: `mywafito.com/work`** — a sub-page of the existing, already-live, Cloudflare-hosted mywafito.com. This is *not* a new site at a new domain. It is one route added to a running site, so the base path, asset URLs, internal anchors, header/footer integration and canonical URL all have to account for the `/work` prefix. Contact address `contact@mywafito.com` is already in use — do not touch mail DNS.

Before building, inspect the existing mywafito.com: how it is built, how it is deployed, whether it has a shared header/nav this page must join, and what its base styles are. If `/work` can be added as a route inside the existing project rather than as a separate deployment, **do that** — a second framework bolted onto one domain is a maintenance tax. Ask me before choosing.

## About the design files
The files in `design/` are **design references authored in HTML** — a working prototype of the intended look and behaviour. They are **not** production code to copy verbatim.

`design/WafiTo - Exhibit.dc.html` runs on a proprietary streaming-preview runtime (`support.js`) that will not exist in your codebase. It uses a custom template dialect: `<x-dc>`, `<helmet>`, `{{ }}` value holes, `<sc-for>`, `<sc-if>`, `ref="{{ x }}"`, `style-hover=` / `style-focus=`, and a `class Component extends DCLogic` logic class. **None of that syntax should survive into production.** Treat it as a spec, not a source.

Your job: **recreate this design in a real framework** (recommendation below), preserving pixel values, copy, and interaction behaviour exactly. Every measurement, colour, easing curve and string in this README is authoritative — the prototype is the reference implementation for anything not spelled out here.

To view the prototype: serve `design/` over a local HTTP server (`npx serve design`) and open `WafiTo - Exhibit.dc.html`. Opening it from `file://` will not work.

## Fidelity
**High-fidelity.** Final colours, typography, spacing, motion curves and copy. Recreate pixel-perfectly. There is no separate mobile mock — responsive rules are given per section below and in the prototype's media/container queries.

---

## Tech stack

### What the prototype uses
| Concern | Prototype | Notes |
|---|---|---|
| Markup | HTML5, semantic (`main`/`section`/`article`/`ol`/`dl`/`details`) | keep the semantics |
| Styling | **Inline `style` attributes + one small global `<style>` block. No CSS framework. No Tailwind. No CSS-in-JS library. No design tokens file.** | inline styles are an artefact of the prototype runtime — see below |
| Layout | CSS Grid, Flexbox with `gap`, **CSS container queries** (`container-type: inline-size`, `@container`), `clamp()` fluid type, CSS logical properties (`border-inline-start`, `padding-inline`) | container queries are load-bearing in Exhibits 01 and 02 — do not substitute media queries there |
| Logic | Vanilla JS in a React-class-shaped wrapper; direct DOM writes via refs, one `requestAnimationFrame` loop, `IntersectionObserver`, `ResizeObserver` | no state library, no animation library (no GSAP/Framer/Lenis) |
| Animation | CSS transitions + `@keyframes` + hand-written rAF tweens | compositor-only props (`opacity`, `transform`) |
| Fonts | Google Fonts | Bricolage Grotesque, IBM Plex Mono, IBM Plex Sans Arabic, Inter |
| Images | `<image-slot>` web component placeholders | **replace entirely** — these are the prototype's drag-and-drop stand-ins, not production markup |
| Data/back end | none | contact form posts to an optional endpoint, else falls back to `mailto:` |

### What to build it in (recommended)
No repository exists yet, so pick the stack. Recommended, in order:

1. **Astro 5 + vanilla TypeScript islands** — best fit. The page is one static route with self-contained interactive widgets; Astro ships zero JS by default and each exhibit becomes a `client:visible` island. Deploy to Cloudflare Pages.
2. **Next.js 15 (App Router), static export** — fine if you want React and expect more pages later.
3. Plain Vite + TypeScript — also fine; nothing here needs a framework.

**Styling in production:** convert the inline styles to **CSS Modules or plain scoped CSS** (Astro `<style>` blocks are scoped by default). Do **not** port the inline-style approach — it exists only because the prototype runtime requires it. Tailwind is acceptable if the team prefers it, but the design is built on `clamp()` fluid scales and container queries that map badly onto utility classes; arbitrary-value soup will be worse than a stylesheet. **Do not introduce a component/UI library** (no MUI, shadcn, Bootstrap) — every element here is bespoke.

**Hard requirements regardless of stack:**
- Container-query support (`@container`) — no polyfill, no fallback to media queries in Exhibits 01/02.
- CSS logical properties throughout the bilingual demo, so RTL mirrors without duplicated rules.
- `prefers-reduced-motion` honoured (rules given below).
- No layout-thrashing scroll libraries. The scroll instruments must stay on one rAF loop with dirty checks, as in the prototype.

---

## Design tokens

### Colour
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0b0c14` | page background, HUD, inverted chips |
| `--bg-alt` | `#101220` | alternating section background (Exhibit 01, 03, Method, Contact) |
| `--fg` | `#e9e9ed` | primary text |
| `--fg-2` | `#cfd3e5` | dl values, emphasis in mono rows |
| `--fg-3` | `#b2b6ca` | body paragraphs |
| `--fg-4` | `#9397ab` | secondary body, links in mono rows |
| `--muted` | `#75798c` | mono labels, eyebrows |
| `--muted-2` | `#595d6c` | footnotes, inactive HUD |
| `--line-dim` | `#3f424d` | inactive dots/separators |
| `--accent` | `#9184d9` | THE accent — eyebrows, rules, active states, buttons |
| `--accent-hi` | `#c8c2ee` | link/button hover |
| `--live` | `oklch(0.74 0.13 158)` (dot), `oklch(0.78 0.11 158)` (label) | "Salalah / open for work" status |
| hairline | `rgba(233,233,237,0.14)` | every section divider and table rule |
| hairline-strong | `rgba(233,233,237,0.16)` | widget borders |
| selection | `rgba(145,132,217,0.34)` | `::selection` |
| accent stroke | `rgba(145,132,217,0.5)` | outlined numerals `01`–`04` |
| ghost stroke | `rgba(233,233,237,0.3)` | outlined record numerals |

Accent is a **prop** in the prototype (`accent`, default `#9184d9`, alternates `#d9a34e`, `#4ec9b0`, `#e9e9ed`) exposed as CSS custom property `--a` on the root. Keep it as a single CSS variable in production; every accent usage reads `var(--a, #9184d9)`.

Demo-site palette (the fictional client sites inside Exhibits 01 and 02 — a deliberately different, warm, light palette): paper `#f4f2ee`, card `#fffefb`, ink `#16161a`, rule `#e0ddd5`, body `#55534d`, secondary `#6b6961`, mono label `#8a877e`, art gradient `linear-gradient(148deg, #d9d4c6 0%, #b9b2a0 100%)`.

### Typography
| Family | Weights loaded | Role |
|---|---|---|
| **Bricolage Grotesque** (variable, `opsz,wght@12..96,200..800`) | 250 / 300 / 400 | display: hero, section H2s, card titles, big numerals |
| **IBM Plex Mono** | 400, 500 | all eyebrows, labels, HUD, metadata, footnotes |
| **IBM Plex Sans Arabic** | 400, 500, 600 | the Arabic (RTL) layer of Exhibit 01 |
| **Inter** | 300, 400, 500 | body copy and the Latin demo site |

Load: `https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,200..800&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Inter:wght@300;400;500&display=swap` with `preconnect` to `fonts.googleapis.com` and `fonts.gstatic.com`. **Self-host these in production** (`next/font`, `@fontsource`, or Astro's font tooling) to remove the third-party round trip and the FOUT; the layout code already re-measures on `document.fonts.ready`.

Scale (all fluid; copy `clamp()` values verbatim):
| Element | Size | Weight / line-height / tracking |
|---|---|---|
| Hero H1 | `clamp(46px, 11.5vw, 168px)` | 250 (last line 600) / 0.86 / `-0.045em` |
| Section H2 | `clamp(30px, 4.6vw, 62px)` | 300 / 0.98 / `-0.035em` |
| Contact H2 | `clamp(38px, 8.5vw, 124px)` | 250 / 0.88 / `-0.045em` |
| Record H3 (client name) | `clamp(28px, 4vw, 54px)` | 400 / 0.98 / `-0.04em` |
| Exhibit numerals 01–03 | `clamp(64px, 9vw, 132px)` | 250 / 0.82 / `-0.05em`, transparent fill + `1px` accent `-webkit-text-stroke` |
| Record numerals 01–04 | `clamp(72px, 11vw, 168px)` | 250 / 0.8 / `-0.055em`, transparent + `1px rgba(233,233,237,0.3)` stroke |
| Lead paragraph | `clamp(14.5px, 1.35vw, 17px)` | 1.65, `#b2b6ca`, `max-width: 58–62ch`, `text-wrap: pretty` |
| Body | `14–14.5px` | 1.6–1.68 |
| Mono eyebrow | `10.5px` | `letter-spacing: 0.2em`, uppercase, accent or `#75798c` |
| Mono micro | `9.5–10px` | `letter-spacing: 0.14–0.2em`, uppercase |
| Method / wire card title | `19–20px` / `clamp(19px, 2vw, 25px)` | 400, `-0.025em` |

### Spacing & layout
- Content column: `max-width: 1240px`, `margin: 0 auto`.
- Section padding: `clamp(52px, 9vh, 104px)` block, `clamp(20px, 5vw, 64px)` inline. Hero: `clamp(90px, 14vh, 150px)` top.
- The recurring two-column split: `grid-template-columns: minmax(0, 0.42fr) minmax(0, 1fr)`, `gap: clamp(24px, 5vw, 64px)`. Collapses to `1fr` at `max-width: 900px`.
- Body has `padding-bottom: 38px` to clear the fixed HUD.
- Hairline grid pattern (`.h-grid`): borders on the **items** (`border-bottom` + `border-inline-start` with `margin-inline-start: -1px`), never a gap-background trick — an unfilled cell must not paint a divider.
- Border radius: **0 everywhere.** Nothing on this site is rounded. No box-shadows except the rig frame (`0 0 0 1px rgba(233,233,237,0.2), 0 40px 90px rgba(0,0,0,0.65)`) and accent glows (`0 0 22px rgba(145,132,217,0.7)` on the seam bar, `0 0 14px rgba(145,132,217,0.8)` on the wire fill).

### Motion
| Purpose | Duration | Easing |
|---|---|---|
| Reveal on scroll (`data-rise`) | 700ms | `cubic-bezier(.22,1,.36,1)` |
| Reveal, large blocks (`data-wipe`) | 900ms | `cubic-bezier(.22,1,.36,1)` |
| Reveal stagger | `min(index, 5) × 70ms`, **computed per intersection batch in document order** | — |
| Rig frame width travel | 900ms | `cubic-bezier(.65,.02,.25,1)` |
| Seam auto-hint (0.94 → 0.50) | 1000ms | ease-out cubic |
| Counter count-up | 1100ms | ease-out cubic |
| Toggle button state | 260ms | `cubic-bezier(.4,0,.2,1)` |
| FAQ open | 420ms | `cubic-bezier(.22,1,.36,1)` |
| Live dot pulse | 2.4s infinite | `cubic-bezier(.45,0,.55,1)`, opacity 1 → 0.28 |
| Lens fade-in | 500ms linear | — |

---

## Screens / sections

One page, one scroll. Anchors: `#top`, `#seam`, `#morph`, `#stack`, `#work`, `#method`, `#who`, `#contact`.

### 0. Ambient lens (fixed background layer)
Fixed full-viewport `div`, `z-index: 0`, `pointer-events: none`. A 56×56px accent grid (`linear-gradient` 1px lines both axes) revealed only through a **two-blob radial mask**: `radial-gradient(260px 260px at var(--mx) var(--my), rgba(0,0,0,0.5), transparent 72%)` plus `radial-gradient(210px 210px at var(--mx2) var(--my2), rgba(0,0,0,0.42), transparent 72%)` (set both `mask-image` and `-webkit-mask-image`).

Both blobs move autonomously — there is no pointer tracking. Each axis is the **sum of two detuned sines** (not a product, which would park the blob dead centre):
```
x  = 0.5  + 0.30·sin(t·0.00056)      + 0.10·sin(t·0.00160 + 0.6)
y  = 0.46 + 0.28·cos(t·0.00043)      + 0.09·sin(t·0.00110 + 1.1)
x2 = 0.5  + 0.31·cos(t·0.00047 + 2.4)+ 0.09·sin(t·0.00131 + 3.1)
y2 = 0.5  - 0.29·sin(t·0.00061 + 0.8)- 0.08·cos(t·0.00149)
```
`t` = `requestAnimationFrame` timestamp; multiply by viewport width/height. Amplitudes total 0.40/0.37 so the blobs never touch the edges, and the frequency ratios are near-prime so the two never fall into step. Disabled entirely under `prefers-reduced-motion`. Toggleable via the `showLens` prop — keep that as a config flag.

### 1. Hero (`#top`)
`min-height: 100svh`, grid, `align-content: center`.
- **Meta row** (mono 10.5px, `0.2em`, uppercase, `#75798c`, `margin-bottom: clamp(30px, 6vh, 60px)`): 17×17px logo · "WafiTo" (`#b2b6ca`) · 40×1px rule · "Exhibit hall" · `/` · "Salalah, Oman" · `/` · "EN · AR".
- **H1**, three block lines, each `data-wipe`: "Solutions built" / "to fit" / "your needs." — third line weight 600 in accent.
- **Status block** (mono 11px, `0.16em`): pulsing 6×6px green square, "Salalah" in green, then a **live clock** — `toLocaleTimeString("en-GB", { timeZone: "Asia/Muscat", hour12: false })`, tabular-nums, ticking every 1000ms. Second line "Open for work". *(`Asia/Muscat` is the correct IANA zone for Salalah — do not change it.)*
- **Foot rule** (`margin-top: clamp(44px, 9vh, 96px)`, 1px hairline, 16px pad): link "↓ Exhibit 01 — Arabic is not a translation" and, hidden below 820px, "Three exhibits · four engagements · one person answering".

### 2. Exhibit 01 — The seam (`#seam`, bg `#101220`)
Eyebrow "Exhibit 01 · The seam", outlined `01`, H2 **"Arabic is not a translation."**, lead paragraph ending with "**Drag the seam.**" in `#e9e9ed`.

**The widget** — a draggable EN/AR comparison, `cursor: ew-resize`, `touch-action: pan-y`, `user-select: none`, 1px hairline border, background `#f4f2ee`.

Two absolutely-positioned layers render the **same** container-queried demo site (fictional client "Athar Clinics" / "عيادات أثر") at the **same width**: layer 1 `dir="ltr"` in Inter, layer 2 `dir="rtl"` in IBM Plex Sans Arabic, revealed by `clip-path: inset(0 0 0 <seam>%)`.

Critical implementation notes (these were hard-won — preserve them):
- The design width is `min(containerWidth, 1000px)`; above 1000px the inner layer is **scaled up**, never down, so type is never shrunken. `transform: scale()` lives on the **inner child**, never on the layer — `clip-path` resolves in the layer's box, so scaling the layer would drag the reveal edge away from the grip.
- Pin both layers with `margin-left: 0; margin-right: auto`, or the RTL layer sits flush right and scales out of frame.
- Equalise the heights of `.s-sub` and `.s-cards` across the two layers (measure `scrollHeight`, apply the max) so rows step at identical `y` on both sides of the seam — that row-for-row alignment is the entire claim of the exhibit.
- Re-run the layout on `ResizeObserver` (guarded against the height write feeding back) and on `document.fonts.ready`.
- Seam state: opens at **0.94**, and on first intersection (threshold 0.35) auto-animates to **0.50** over 1000ms ease-out as a hint — cancelled the moment the user touches it. Reduced motion: start at 0.50, no hint.
- Drag on `pointerdown` + window `pointermove`/`pointerup`/`pointercancel`. Grip is a real `<button role="slider">`, 46×46px, accent border on `#0b0c14`, glyph `⟷`, with `aria-valuemin/max/now`; `ArrowLeft`/`ArrowRight` move 2%, with Shift 10%.
- Corner tags: "EN · LTR" top-left, "AR · RTL" top-right; 1px accent bar with `0 0 22px` glow at the seam position.
- Caption below: "Identical components · seam NN%" (live) and "Live layout — not two screenshots".

Demo site inside (`.s-*` classes, container `max-width: 640px` breakpoint): top bar (brand + mark, nav, bordered CTA, burger shown only when narrow), hero (`1.1fr 0.9fr` → `1fr`, art hidden narrow), three cards (`repeat(3,1fr)` → `1fr`, `border-inline-end` → `border-bottom`). Copy for both languages is in the prototype's `SEAM` object — carry it over verbatim, including the Arabic.

Below the widget, a three-cell `.h-grid`: "Mirrored, not flipped" / "Typeset in Arabic" / "Persuasion re-ordered".

### 3. Exhibit 02 — The rig (`#morph`)
Intro section (eyebrow "Exhibit 02 · The rig", outlined `02`, H2 "Everyone says responsive. Watch one happen.") then the rig itself.

Layout: `grid-template-rows: auto clamp(320px, 58vh, 520px) auto`, `gap: clamp(14px, 2.4vh, 26px)`.
- **Controls**: two mono buttons, `Mobile` / `Desktop`, 12×22px padding, joined by a 1px hairline gap. Active = accent background, `#0b0c14` text, `aria-pressed="true"`.
- **Readout**: the live pixel width in Bricolage `clamp(30px, 4.4vw, 58px)` accent tabular-nums + "px wide", plus a "· scroll to pan" note that appears only when panning is active.
- **Stage**: a browser-chrome frame (22px bar: label `Phone`/`Reflowing`/`Desktop` at <720 / <1024 / ≥1024, and "meridian-trading.om") containing a second fictional site, **Meridian Trading** — industrial supply, Oman. Its layout is driven purely by `@container` queries (`max-width: 1023px` → 2 cards; `max-width: 719px` → burger nav, single-column hero, art hidden, 2-up stat band, stacked CTA).
- **Travel**: `width` transitions between `390px` and `clamp(1024, min(1180, stageWidth − 22))` over 900ms on `cubic-bezier(.65,.02,.25,1)`. **No scroll hijack, no sticky pin** — the browser interpolates and the container queries reflow the site for real.
- The numeric readout is **authored on the same curve** (a hand-written cubic-bezier solver, Newton iterations) rather than measured off the DOM — measuring races re-render and settles on stale values.
- **Fit/pan rule**: if fitting the desktop width would force scale below `0.7`, stop shrinking, anchor the frame left (`transform-origin: top left`, `left: 0`) and let the stage scroll horizontally (`overflow: auto hidden`) instead. Otherwise centre it (`left: 50%`, `translateX(-50%)`).
- The frame is **top-anchored**; vertical shortfall clips the foot of the mini-site, never its header (that's where the burger the caption references lives). Port height = `max(240, availH / scale − 22)`.
- **Rail** under the stage: 1px track, accent fill tracking the width, a tick at the 720px position, a 2×11px accent head. Labels "390 · mobile" / "desktop", active one in accent.
- **Caption** swaps on toggle with a 240ms opacity cross-fade, `min-height: 3.2em` to prevent reflow. Mobile: "One column. Navigation is a menu button, the hero image is gone, the type has stepped down — nothing is hidden, the layout is re-thought." Desktop: "Three columns, the widest measure the type will take, the band across four. Identical HTML throughout — only the space changed."
- **Stat band** (`24` years, `6` countries, `1400` shipments, `98%` on schedule) counts up once, 1100ms ease-out, on first 25% intersection of the section.

### 4. Exhibit 03 — The invisible half (`#stack`, bg `#101220`)
Left column is `position: sticky; top: clamp(24px, 6vh, 60px)` — eyebrow, outlined `03`, H2 "The half nobody shows you.", lead paragraph. **Sticky must be disabled below 900px** (`position: static`), or it floats over the list and the next section.

Right column: an `<ol>` of six steps, each with a 15×15px square dot at `left: 0` and 38px inset text. A 1px vertical track runs `top: 10px` to `bottom: 10px` at `left: 7px`, with an accent fill (`0 0 14px` glow) whose height = `clamp01((viewportHeight × 0.72 − listTop) / listHeight)`. Dots flip to filled accent as the fill head passes them (`li.top + 12 <= headY`).

Steps: 01 Domain "Registered in your name" · 02 DNS "Records that resolve everywhere" · 03 SSL "Issued, forced, auto-renewing" · 04 Business email "you@yourcompany" · 05 Edge & performance "Fast on a phone, on a real network" · 06 Hosting & care "Deployed by us, watched after". Body copy in the prototype.

### 5. The record (`#work`)
Header: "Four engagements. No inflation." + the dash rule paragraph.

Four `<article data-rec>` blocks, each `0.42fr / 1fr`, separated by top hairlines. Left: outlined numeral, category eyebrow, and a `<dl>` spec table (`110px / 1fr`, mono 11px, hairline rows; **unconfirmed values render as `—` in `#595d6c`**). Right: H3 client name, mono subtitle, image block, Situation / What we did two-up, tech chips (1px hairline boxes, mono 9.5px, `0.14em`, uppercase), optional footnote.

1. **Rain Breezes** — Construction & trading, WordPress, 8 pages, 3 breakpoints, Duration `—`, Infra "Configured by us", Status "Production · maintained". Chips: WordPress, PHP, CSS, JavaScript, DNS, SSL, Business email. Footnote: "Public launch pending — link added here the day it goes live".
2. **Khutwa** — Landing page & funnel, Arabic RTL-first, Conversion, Iterations `—`, 3 breakpoints. Chips: HTML, CSS, JavaScript, RTL layout, CRO.
3. **WafiTo** — "We are the client", Arabic & English, scope "Brand · UX · CRO · legal · delivery · security", Iterations `—`, Policy pages `—`. Chips: Bilingual UX, CRO, Trust systems, Delivery, Security.
4. **Freight platform** — Internal prototype, anonymised. Customer/driver/dispatch, Screens `—`, 3 breakpoints. Chips: JavaScript, Responsive dashboard, Maps, Logistics UI.

**Images**: each record has one 16:9 hero slot and two 16:10 slots in a 1px-gap 2-up grid. In the prototype these are `<image-slot>` placeholders — replace with real `<img>` / `<picture>` (AVIF+WebP, `loading="lazy"`, `decoding="async"`, explicit `width`/`height`). **Ibrahim must supply the real screenshots**; ship with the slots empty rather than with stock imagery. Placeholder captions describe what each slot expects — keep them as `alt` seeds.

### 6. The method (`#method`, bg `#101220`)
"Clients don't buy websites. They buy a process." Eight-cell `.h-grid` (`repeat(auto-fit, minmax(238px, 1fr))`): Discovery, Requirements, Proposal, Design, Development, Review, Launch, Ongoing care.

Then FAQ: four `<details>` with hairline rules, `19px` Bricolage summaries, and a `+` in accent mono that **rotates 45° when open** (320ms `cubic-bezier(.22,1,.36,1)`). Content fades/slides in via a 420ms `faq-in` keyframe. Strip the default marker (`list-style: none` + `::-webkit-details-marker { display: none }`).

### 7. Who you are dealing with (`#who`)
Left: 4:5 portrait slot (max 340px) + mono caption "Salalah, Oman · English & Arabic · every enquiry read personally". Right: eyebrow, a `clamp(24px, 3.1vw, 40px)` Bricolage 300 statement, two body paragraphs, a blockquote with a 1px accent left rule attributed to **Ibrahim Ismail · Founder & digital solutions engineer**, and an optional "engineering underneath" table (MailTrace with external link, Parking detection, Video platform study) gated behind a `showEngineering` flag.

### 8. Contact (`#contact`, bg `#101220`)
H2 "Tell us what your business needs to do online." Left: reply-time paragraph and a mono `92px / 1fr` table — Email `contact@mywafito.com`, WhatsApp `+968 9092 8132` (`https://wa.me/96890928132`), Reply "1–2 business days · by Ibrahim".

Right: the form. Underline-only fields (transparent background, no border except a 1px hairline bottom), mono 9.5px uppercase labels, `clamp(16px, 1.6vw, 20px)` input text (**16px minimum — prevents iOS zoom on focus**), accent bottom-border on focus. Fields: name (required), email (required), business (optional), message (textarea, 4 rows, required). Submit is an accent block button, mono 11px `0.2em` uppercase, `padding: 14px 26px`, hover `#c8c2ee`.

**Behaviour**: if a `formEndpoint` is configured, `POST` JSON `{name, email, organisation, message}`; otherwise fall back to opening a prefilled `mailto:contact@mywafito.com`. On submit the button becomes "Message ready to send" and the note becomes "If your mail client did not open, write to contact@mywafito.com directly."

**Production upgrade — do this:** replace the mailto fallback with a real endpoint (Cloudflare Pages Function / Next route handler / Formspree) that sends via a transactional provider (Resend/Postmark), plus a honeypot field and rate limiting. Return proper success and error states — the prototype has no error state, so design one in the same visual language (mono note text turning `#e9e9ed`, no colour-only signalling).

### 9. Fixed HUD (bottom bar)
38px tall, `position: fixed` bottom, `z-index: 90`, `rgba(11,12,20,0.88)` + `backdrop-filter: blur(14px)`, 1px top hairline, mono 9.5px `0.2em` uppercase. Contains: a 1px accent scroll-progress bar pinned to its top edge; logo + "WafiTo" home link; chapter nav (01 Seam, 02 Rig, 03 Stack, Record, Method) whose 5×5px ticks and label colour go active when the section top passes 45% of viewport height; a live `width × height` viewport readout; and "Write →" in accent.

Below 820px all `data-hud-labels` elements hide, leaving ticks and the CTA.

---

## Interactions & behaviour — summary
| Trigger | Result |
|---|---|
| Page load | Lens fades in; seam opens at 94% then eases to 50%; rig sets to 390px silently; reveals arm |
| Scroll | HUD progress + chapter tracking; wire fill and dot activation; reveals fire at `rootMargin: 0px 0px -10% 0px`, `threshold: 0.06` |
| Drag / arrow keys on seam grip | Seam position 0–100%, live percentage readout |
| Mobile/Desktop buttons | 900ms width travel, live readout, rail, chrome label and caption swap |
| Section 02 enters view (25%) | Stat counters run once |
| `<details>` toggle | 320ms `+` rotation, 420ms content entrance |
| Form submit | Endpoint POST or mailto; button + note change |
| Resize | Seam relayout, rig refit, doc-height recalc |
| `prefers-reduced-motion: reduce` | Reveals cleared to final state, live pulse off, lens drift off, all transitions `1ms`, seam starts at 50%, counters jump to final |

**Performance contract** (carry it over — it's why the page is smooth): one shared `requestAnimationFrame` loop for all scroll instruments; every subsystem gated by `IntersectionObserver` and dirty-checked before any DOM write (`|Δscroll| < 2px` and `|Δwire| < 0.002` short-circuit); the loop no-ops on `document.hidden`; document height re-read only every 40 frames; animations restricted to `opacity` and `transform`; `will-change` set before and cleared on `transitionend`; every observer, listener, interval and rAF torn down on unmount.

## State
Component-local only, no store, no persistence, no cookies:
`reduced` (boolean), `sent` (boolean), plus imperative refs for `seamP` (0–1), `device` (`"phone" | "desktop"`), `chapter` (string id), `counted` (boolean).

Configurable props to expose as site config: `accent` (colour, default `#9184d9`), `showLens` (boolean, default true), `showEngineering` (boolean, default true), `formEndpoint` (string, default empty).

## Accessibility
- Seam grip: real `<button role="slider">` with `aria-valuemin/max/now` and arrow-key control. Device toggles use `aria-pressed`. Rig section has `aria-label="Responsive demonstration"`.
- `:focus-visible { outline: 1px solid #9184d9; outline-offset: 4px; }` — do not remove.
- Lens and decorative layers are `aria-hidden="true"` and `pointer-events: none`.
- Check contrast when implementing: `#75798c` on `#0b0c14` passes AA for the large-tracked mono labels but is borderline at 9.5px — do not shrink it further.
- The Arabic layer must carry `dir="rtl"` and `lang="ar"` (add `lang` — the prototype sets only `dir`).

## Assets
| Asset | Path | Notes |
|---|---|---|
| WafiTo logo mark | `design/uploads/logo-1786034197449.png` | used at 17px (hero), 15px (footer), 13px (HUD) — **request an SVG from Ibrahim**, a PNG at 13px will look soft |
| Case-study screenshots | none yet | 13 slots; Ibrahim to supply |
| Portrait | none yet | 4:5, dark background |
| Fonts | Google Fonts | self-host in production |

No icons, no illustration, no stock photography. Everything else is drawn in CSS.

## Deployment — mywafito.com/work
The domain is already live on Cloudflare. This page is an **addition to it**, at the `/work` path. Nothing about the apex domain, its DNS, or its mail should change.

**Route strategy — pick one, in this order of preference:**
1. **Add `/work` as a route inside the existing site's codebase.** Best outcome: one build, one deploy, one shared header/footer, no path juggling. Requires the existing project to be a framework that can host this page's islands.
2. **Separate Cloudflare Pages project mounted at `/work`** via a Cloudflare Worker route or Pages `_routes.json` / rewrite rule on the apex. Set the framework's base path to `/work` (`base: '/work'` in `astro.config.mjs`) so every emitted asset URL, link and anchor is prefixed correctly.
3. A subdomain (`work.mywafito.com`) — only if 1 and 2 are both blocked. Tell me before going this way; it splits the brand across two hostnames.

**Path checklist, whichever route you take:**
- No absolute `/`-rooted asset URLs. Every font, image and script resolves under `/work/`.
- Internal anchors (`#seam`, `#morph`, …) resolve against `/work`, not `/`.
- The HUD home link and footer links point at the real site's pages, not `#top` alone — reconcile with the existing nav.
- Trailing-slash behaviour must match the existing site (`/work` vs `/work/`); pick one and 301 the other.
- Canonical URL is `https://mywafito.com/work`.
- If the existing site has a header/nav, this page joins it. The fixed 38px HUD at the bottom stays — it is this page's own instrument, not site chrome — but check it does not collide with anything the parent site pins to the viewport.

**Then:**
1. Push to Git; build per your framework, output `dist/` (Astro).
2. Verify the `/work` route serves and that a hard refresh on a deep anchor (`/work#method`) works.
3. DNS: **no changes.** Keep existing `A`/`CNAME`, and keep `MX`, `SPF`, `DKIM` and `DMARC` intact — `contact@mywafito.com` is live mail; breaking it breaks the enquiry path.
4. SSL: Full (strict), HSTS on, HTTP → HTTPS forced — should already be in place; confirm, don't re-configure.
5. Headers (scoped so they don't override the parent site's): `Content-Security-Policy` (allow self, `fonts.googleapis.com`/`fonts.gstatic.com` only if fonts are not self-hosted, and the form endpoint), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera/mic/geolocation.
6. Caching: immutable hashed assets `max-age=31536000`, HTML `no-cache`.
7. SEO: `<title>`, meta description, canonical `https://mywafito.com/work`, OG/Twitter card image, `lang="en"` on `<html>`, JSON-LD `ProfessionalService` with name WafiTo, `areaServed` Oman, address Salalah, email and WhatsApp. Add `/work` to the **existing** `sitemap.xml` rather than emitting a competing one; leave the existing `robots.txt` alone.
8. Analytics: privacy-first only (Cloudflare Web Analytics or Plausible). No third-party tag manager, no ad pixels — the page's entire premise is trustworthiness.
9. Targets to hold: LCP < 2.0s on 4G, CLS < 0.05, no CLS from the rig or seam (both reserve their height before paint), Lighthouse ≥ 95 across the board.

## Definition of done
- [ ] No prototype runtime artefacts remain (`x-dc`, `helmet`, `{{ }}`, `sc-for`, `sc-if`, `image-slot`, `support.js`, `_ds/`).
- [ ] Seam drags smoothly on touch and mouse, rows align across both directions at every viewport, arrow keys work.
- [ ] Rig travels 390 ↔ desktop with the readout locked to the frame, and pans instead of shrinking below 0.7 scale.
- [ ] Wire fill and dots track scroll; sticky column is disabled below 900px.
- [ ] All `—` placeholders preserved as em dashes — **never fill them with estimates**.
- [ ] Reduced-motion path verified.
- [ ] Contact form delivers a real email and shows success and error states.
- [ ] No console errors; no horizontal scrollbar at 320px, 390px, 768px, 1024px, 1440px, 1920px.
- [ ] Served at `mywafito.com/work` with every asset, anchor and link resolving under that base path; deep-linking to `/work#method` works on a cold load; the rest of mywafito.com is unaffected.

## Files in this bundle
```
design/
  WafiTo - Exhibit.dc.html   ← the design reference (prototype runtime — read, don't copy)
  support.js                 ← prototype runtime, for local viewing only. DO NOT SHIP.
  image-slot.js              ← placeholder web component, for local viewing only. DO NOT SHIP.
  uploads/logo-...png        ← the one real asset
  _ds/nocturne-.../          ← preview-environment stylesheet. DO NOT SHIP.
CLAUDE.md                    ← working rules for the coding agent
README.md                    ← this file
```
