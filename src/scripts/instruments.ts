/**
 * The page's scroll instruments, on ONE shared requestAnimationFrame loop.
 *
 * HUD progress, the viewport readout, chapter tracking, and the wire fill with
 * its dots. The loop itself lives in ticker.ts, shared with the rest of the page.
 * A rAF loop per widget is the usual way this gets built and the usual reason
 * pages like this stutter.
 *
 * The contract, all of it enforced below:
 *   - one loop, no-op'd entirely while document.hidden
 *   - every subsystem gated by IntersectionObserver so off-screen work is free
 *   - a dirty check before EVERY DOM write (|dscroll| < 2px, |dwire| < 0.002)
 *   - document height re-read once every ~40 frames, not every frame
 *   - writes restricted to opacity, transform, width/height percentages
 *
 * Reveals are deliberately NOT on the loop: they are IntersectionObserver plus
 * CSS transitions, which is strictly cheaper than sampling scroll for them.
 */

import { onFrame } from './ticker';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Sections the HUD tracks, in document order. */
/* Must stay in step with the `chapters` array in Hud.astro, plus 'contact',
   which is tracked for the progress line but has no nav tick. Two lists, one
   order — if a section is renamed in one place and not the other, the HUD
   silently sticks on the previous chapter rather than erroring. */
const CHAPTERS = ['seam', 'morph', 'stack', 'work', 'more', 'who', 'contact'];

/** A section becomes "current" once its top passes 45% of the viewport. */
const CHAPTER_LINE = 0.45;

/** The wire fill is measured against a head 72% of the way down the viewport. */
const WIRE_LINE = 0.72;

/** Frames between document-height re-reads. */
const DOC_H_EVERY = 40;

export function initInstruments(): void {
  const progress = document.querySelector<HTMLElement>('[data-hud-progress]');
  const viewport = document.querySelector<HTMLElement>('[data-hud-viewport]');
  const nav = document.querySelector<HTMLElement>('[data-hud-nav]');
  const wireList = document.querySelector<HTMLElement>('[data-wire]');
  const wireFill = document.querySelector<HTMLElement>('[data-wire-fill]');

  const chapterLinks = nav ? Array.from(nav.querySelectorAll<HTMLElement>('[data-chapter]')) : [];
  const sections = new Map(CHAPTERS.map((id) => [id, document.getElementById(id)]));
  const nodes = wireList
    ? Array.from(wireList.querySelectorAll<HTMLElement>('[data-node]')).map((li) => ({
        li,
        dot: li.querySelector<HTMLElement>('[data-dot]'),
        on: null as boolean | null,
      }))
    : [];

  /* --- dirty-check state ------------------------------------------------ */
  let lastScroll = -1e9;
  let lastWire = -1;
  let lastViewport = '';
  let docHeight: number | null = null;
  let docTick = 0;
  let chapter = '';
  let nearWire = false;

  /* --- HUD --------------------------------------------------------------- */

  function hud(): void {
    const y = window.scrollY;
    // The dirty check comes FIRST, before any read: sub-2px scrolls are not
    // worth a layout read, let alone a write.
    if (Math.abs(y - lastScroll) < 2) return;
    lastScroll = y;

    // scrollHeight is a layout read. Opening a <details> changes it, so it
    // cannot be cached forever — but it does not need re-reading every frame.
    if (docHeight == null || (docTick = (docTick + 1) % DOC_H_EVERY) === 0) {
      docHeight = document.documentElement.scrollHeight;
    }

    const max = Math.max(1, docHeight - window.innerHeight);
    if (progress) progress.style.width = `${clamp01(y / max) * 100}%`;

    if (viewport) {
      const size = `${window.innerWidth} × ${window.innerHeight}`;
      if (size !== lastViewport) {
        lastViewport = size;
        viewport.textContent = size;
      }
    }

    if (!chapterLinks.length) return;

    // Last section whose top has crossed the line wins, so the current chapter
    // is the one you are actually reading rather than the one arriving.
    let current = '';
    for (const id of CHAPTERS) {
      const el = sections.get(id);
      if (el && el.getBoundingClientRect().top <= window.innerHeight * CHAPTER_LINE) current = id;
    }
    if (current === chapter) return;
    chapter = current;
    chapterLinks.forEach((a) => a.classList.toggle('is-on', a.dataset.chapter === current));
  }

  /* --- the wire ---------------------------------------------------------- */

  function wire(): void {
    if (!wireList || !wireFill) return;

    const r = wireList.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;

    const k = clamp01((window.innerHeight * WIRE_LINE - r.top) / Math.max(1, r.height));
    if (Math.abs(k - lastWire) < 0.002) return; // dirty check before any write
    lastWire = k;

    wireFill.style.height = `${(k * 100).toFixed(2)}%`;

    const headY = r.top + r.height * k;
    for (const n of nodes) {
      if (!n.dot) continue;
      const on = n.li.getBoundingClientRect().top + 12 <= headY;
      if (on === n.on) continue; // never write a state that is already set
      n.on = on;
      n.dot.classList.toggle('is-on', on);
    }
  }

  /* --- gates -------------------------------------------------------------- */

  if (wireList && 'IntersectionObserver' in window) {
    const wireGate = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.target === wireList) nearWire = e.isIntersecting;
      },
      // Generous margin: the fill should already be correct by the time the
      // list is on screen, not start moving once it arrives.
      { rootMargin: '60% 0px' }
    );
    wireGate.observe(wireList);
  } else {
    nearWire = true;
  }

  /* --- the shared loop ------------------------------------------------------ */

  onFrame(() => {
    if (nearWire) wire();
    hud();
  });

  // The HUD is persistent chrome: it has to read true at scrollY 0, before any
  // scrolling has happened.
  hud();

  /* --- resize -------------------------------------------------------------- */

  const onResize = () => {
    // Invalidate every cache so the next tick recomputes rather than trusting
    // measurements taken at the old size.
    lastScroll = -1e9;
    lastWire = -1;
    docHeight = null;
  };
  window.addEventListener('resize', onResize, { passive: true });
}

/**
 * Reveal-on-scroll.
 *
 * The hidden start state lives in CSS gated on `html.js`, not in inline styles
 * written by this function: a deferred module can run after first paint, so
 * hiding elements from script means the visitor sees content appear, vanish and
 * animate back. The head script that adds `.js` also schedules the safety
 * timeout, so a failure in THIS module can never leave the page blank.
 */
export function initReveal(): void {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-rise],[data-wipe]'));
  if (!nodes.length) return;

  /** Longest reveal (900ms) + the largest stagger (350ms) + slack. */
  const RELEASE_MS = 1400;

  const show = (el: HTMLElement) => {
    if (el.classList.contains('is-in')) return;

    // Promise the compositor a layer only for the element that is about to
    // move. Declaring will-change in the stylesheet instead would hint every
    // reveal node on the page from first paint, which is the opposite of the
    // optimisation.
    el.style.willChange = 'opacity, transform';
    el.classList.add('is-in');

    // Release on transitionend, but never depend on it: an element revealed
    // while already at its final opacity fires no transition at all, and the
    // hint would then be held for the life of the page.
    let timer = 0;
    const release = () => {
      el.style.willChange = 'auto';
      clearTimeout(timer);
      el.removeEventListener('transitionend', release);
    };
    timer = window.setTimeout(release, RELEASE_MS);
    el.addEventListener('transitionend', release);
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    nodes.forEach((n) => n.classList.add('is-in'));
    return;
  }

  // Tell the head script's safety timer that the observer is alive, so it does
  // not blanket-reveal the document out from under the scroll reveals.
  document.documentElement.classList.add('reveal-armed');

  const io = new IntersectionObserver(
    (entries) => {
      // The stagger is computed PER BATCH in document order. A rolling global
      // counter — the obvious implementation — produces uneven, clunky timing,
      // because it keeps counting across groups that entered separately.
      const hits = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target as HTMLElement)
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

      hits.forEach((el, i) => {
        el.style.transitionDelay = `${Math.min(i, 5) * 70}ms`;
        show(el);
        // will-change is a promise to the compositor, not a decoration: let it
        // go the moment the transition is done.
        el.addEventListener(
          'transitionend',
          () => {
            el.style.willChange = 'auto';
          },
          { once: true }
        );
        io.unobserve(el);
      });
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.06 }
  );

  nodes.forEach((el) => io.observe(el));

  // The other failure mode: an observer that is armed but silently never
  // delivers. 2.6s in, reveal anything that is ALREADY in the viewport and
  // still hidden — and nothing else, so the rest of the page keeps its scroll
  // reveals. This cannot leave visible content invisible, which is the whole
  // point of the safety timeout.
  const sweep = window.setTimeout(() => {
    for (const el of nodes) {
      if (el.classList.contains('is-in')) continue;
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) show(el);
    }
  }, 2600);

  window.addEventListener(
    'pagehide',
    () => {
      io.disconnect();
      clearTimeout(sweep);
    },
    { once: true }
  );
}
