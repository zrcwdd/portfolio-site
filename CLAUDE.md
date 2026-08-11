# CLAUDE.md — WafiTo site

Project rules for any coding agent working in this repository. Read `docs/HANDOFF.md` first; it is the full design specification. This file is the short list of things that will be got wrong if not stated.

## What this is
A one-page portfolio and enquiry site for WafiTo — a Salalah, Oman web studio run by Ibrahim Ismail.

**It deploys as a sub-page of the existing, already-live, Cloudflare-hosted mywafito.com, at `mywafito.com/work`.** This is not a new domain and not a replacement for the current site. Treat it as one route added to a running property: base path `/work`, no absolute `/`-rooted asset URLs, anchors resolving under `/work`, canonical `https://mywafito.com/work`, and **no DNS or mail changes of any kind** (`contact@mywafito.com` is live).

Inspect the existing mywafito.com before scaffolding. If `/work` can be added as a route inside its codebase rather than as a second deployment, do that and tell me — one build and one shared header beats two frameworks on one domain. See `docs/HANDOFF.md` § Deployment for the three route strategies in order of preference.

`design/WafiTo - Exhibit.dc.html` is a **design reference**, not source. It runs on a proprietary preview runtime and uses a template dialect (`<x-dc>`, `<helmet>`, `{{ }}`, `<sc-for>`, `<sc-if>`, `ref=`, `style-hover=`, `class Component extends DCLogic`). **Reimplement, do not port.** Nothing named in `design/` other than the logo ships.

## Stack
- **Astro 5**, static output, TypeScript. Interactive widgets as `client:visible` islands (vanilla TS or lightweight React — no preference, but pick one and stay).
- **Styling: scoped CSS / CSS Modules. No Tailwind, no CSS-in-JS, no UI component library.** The design is built on `clamp()` fluid scales, CSS Grid, `gap`, container queries and logical properties. Utility classes will fight all of it.
- **No animation library.** CSS transitions, `@keyframes`, and hand-written `requestAnimationFrame` tweens only. No GSAP, Framer Motion, Lenis, AOS, ScrollMagic.
- **No state library.** Component-local state only.
- **No smooth-scroll hijacking of any kind.**
- Self-hosted fonts (Bricolage Grotesque, IBM Plex Mono, IBM Plex Sans Arabic, Inter).
- Deploy: Cloudflare Pages, mounted at `/work` on the existing mywafito.com. Set the framework base path (`base: '/work'`) so every emitted URL is prefixed.

## Non-negotiables
1. **Container queries are load-bearing.** Exhibits 01 and 02 resize a real site inside a resizing box; media queries read the *viewport* and would do nothing. Use `container-type: inline-size` + `@container`.
2. **Logical properties in the bilingual demo.** `padding-inline`, `border-inline-start`, `margin-inline`. The RTL layer must mirror without a duplicated ruleset — that is literally the point the exhibit is making.
3. **Border radius is 0. Everywhere.** No rounded cards, no pill buttons.
4. **Em dashes stay em dashes.** Any spec value showing `—` is an unconfirmed figure. Never fill one with an estimate, a placeholder number, or lorem. The site's stated promise is that it contains no invented statistics.
5. **No emoji, no icon set, no stock photography, no gradient backgrounds** beyond the two specified (`#d9d4c6 → #b9b2a0` demo art, and the mask radials).
6. **One accent colour**, exposed as a CSS custom property `--a`, default `#9184d9`. Every accent usage reads the variable.
7. **`Asia/Muscat`** is the correct IANA timezone for the Salalah clock. Do not "fix" it to a Salalah string — none exists.
8. **`prefers-reduced-motion: reduce` must be honoured** — reveals cleared to final state, lens drift off, live pulse off, counters jumped, transitions 1ms.
9. **16px minimum on form inputs** or iOS zooms on focus.
10. **Copy is final.** Do not rewrite headlines, captions or the Arabic strings. If something reads oddly, flag it — don't edit it.
11. **Don't break the parent site.** No changes to mywafito.com's DNS, mail records, existing routes, robots.txt or root-level config. Add to the sitemap, don't replace it. Scope any headers you add so they don't override the apex.

## Performance contract
Carry these over from the prototype; they are why it is smooth:
- **One** shared `requestAnimationFrame` loop drives every scroll-linked instrument. Not one per widget.
- Gate each subsystem with `IntersectionObserver`, and dirty-check before every DOM write (skip if `|Δscroll| < 2px`, `|Δwire| < 0.002`).
- No-op the loop when `document.hidden`.
- Re-read `scrollHeight` only every ~40 frames.
- Animate `opacity` and `transform` only. Set `will-change` before, clear it on `transitionend`.
- Tear down every observer, listener, interval and rAF on unmount.
- Reserve height for the seam widget and the rig before paint — CLS from either is a bug.

## Known traps (already solved once — don't re-break them)
- **Base path**: every asset, link and anchor must resolve under `/work`. A `/`-rooted URL will 404 or, worse, silently hit the parent site. Verify a cold load of `/work#method` before calling anything done.
- **Seam scaling**: `transform: scale()` goes on the inner child, never on the clipped layer. `clip-path` resolves in the layer's box, so scaling the layer drags the reveal edge off the grip at every zoom level.
- **RTL layer drift**: pin both layers with `margin-left: 0; margin-right: auto`, or the Arabic layer sits flush right and scales out of frame.
- **Row alignment**: measure and equalise the heights of the sub-headline and card row across both language layers, or the two sides step at different `y` and the exhibit's claim collapses.
- **Rig readout**: author the number on the same bezier and duration as the CSS width transition. Measuring the animating element back off the DOM races re-render and settles on stale values.
- **Rig at high zoom / narrow stages**: below `0.7` scale, stop shrinking and pan horizontally instead. Fitting to width made desktop illegible and only ~20px wider than mobile, so the travel looked like nothing happened.
- **Sticky column, Exhibit 03**: must become `position: static` below 900px, or it floats over the list and the following section.
- **Hairline grids**: put borders on the grid *items* (`border-bottom` + `border-inline-start` + `margin-inline-start: -1px`), never on the container background showing through gaps — an unfilled cell paints the divider colour and reads as a hole.
- **Reveal stagger**: compute the delay per intersection batch in document order (`min(i,5) × 70ms`), not from a rolling global counter — the global counter produced uneven, clunky timing.
- **Lens drift**: axes are the **sum** of two sines, not a product. A product passes through zero and parks the glow dead centre looking frozen.
- Always ship a safety timeout that clears reveal states (~2.6s) so a failed observer can never leave content invisible.

## Content sources
- Real copy, exact values, colours, easing curves and per-section layout: `docs/HANDOFF.md`.
- Anything unspecified in the handoff: read the corresponding markup in `design/WafiTo - Exhibit.dc.html`. The prototype is authoritative for details, the handoff for intent.
- Images: 13 empty slots + 1 portrait await real files from Ibrahim. Ship with slots empty rather than filled with stock. The logo needs an SVG — the bundled PNG renders at 13px in the HUD.

## Before you call it done
`docs/HANDOFF.md` has the full checklist. The short version: no prototype artefacts remain, both exhibits work on touch and with a keyboard, the reduced-motion path is verified, the contact form actually delivers mail with success **and** error states, and there is no horizontal scrollbar at 320 / 390 / 768 / 1024 / 1440 / 1920px.
