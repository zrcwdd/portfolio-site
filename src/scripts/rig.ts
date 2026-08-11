/**
 * Exhibit 02 — the rig.
 *
 * The frame's width is a CSS transition and nothing else; JS never drives the
 * geometry frame by frame. What JS does is fit the frame to the stage, author
 * the numeric readout on the same curve, and swap the caption.
 */

/** Breathing room either side of the frame inside the stage. */
const PAD = 22;
/** Height of the fake browser bar. */
const CHROME_H = 22;
const WMIN = 390;
const WMAX = 1180;
const RIG_MS = 900;
/** Below this scale the desktop view stops being legible, so we pan instead. */
const MIN_SCALE = 0.7;

/**
 * Stages narrower than this get the compact rule in fit(): both ends scaled to
 * fit, phone end held narrower, nothing panning.
 *
 * The number is not arbitrary. Desktop only fails to fit at MIN_SCALE when the
 * stage is under about 732px (0.7 x 1024 + padding), so a threshold just above
 * that means every stage which WOULD have panned is handled by fitting instead.
 * That is the deliberate trade: on a small screen, seeing the whole
 * reconsidered layout at a glance beats reading a legible third of it and
 * having to scroll for the rest.
 */
const COMPACT_STAGE = 740;

/** How much of the stage the phone end occupies on a compact stage. */
const PHONE_SHARE = 0.68;

/**
 * How tall a viewport of a given width can plausibly be, as a multiple of that
 * width. A handset is roughly 2.2x its width; a desktop window is wider than it
 * is tall.
 *
 * Without this, a compact stage divides its height by a small scale and asks
 * for a port 1509px tall at 1024 wide — a portrait desktop window, which does
 * not exist, and which showed a third of the frame as blank paper below the
 * mini-site's own footer. Only bites when the stage is small; on a roomy stage
 * the stage height is the binding constraint and nothing changes.
 */
const MAX_PORT_ASPECT = { phone: 2.4, desktop: 0.85 } as const;
const COUNT_MS = 1100;

const NOTES = {
  phone:
    'One column. Navigation is a menu button, the hero image is gone, the type has stepped down — nothing is hidden, the layout is re-thought.',
  desktop:
    'Three columns, the widest measure the type will take, the band across four. Identical HTML throughout — only the space changed.',
} as const;

type Device = keyof typeof NOTES;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Solve cubic-bezier(.65,.02,.25,1) for y at a given x.
 *
 * The readout has to be AUTHORED on the same curve and duration as the CSS
 * width transition. Measuring the animating element back off the DOM races
 * re-render and settles on stale values — this cannot desync, because it is
 * running the same maths the compositor is.
 */
function rigCurve(x: number): number {
  const P1X = 0.65;
  const P1Y = 0.02;
  const P2X = 0.25;
  const P2Y = 1;

  const cx = 3 * P1X;
  const bx = 3 * (P2X - P1X) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * P1Y;
  const by = 3 * (P2Y - P1Y) - cy;
  const ay = 1 - cy - by;

  // Newton-Raphson from t = x. Six iterations is far more than a 900ms tween
  // can perceive, and the slope guard covers the flat ends of the curve.
  let t = x;
  for (let i = 0; i < 6; i++) {
    const slope = (3 * ax * t + 2 * bx) * t + cx;
    if (Math.abs(slope) < 1e-6) break;
    t -= (((ax * t + bx) * t + cx) * t - x) / slope;
  }
  t = clamp01(t);
  return ((ay * t + by) * t + cy) * t;
}

export function initRig(): void {
  const section = document.getElementById('morph');
  const stage = document.querySelector<HTMLElement>('[data-rig-stage]');
  const frame = document.querySelector<HTMLElement>('[data-rig-frame]');
  const port = document.querySelector<HTMLElement>('[data-rig-port]');
  const read = document.querySelector<HTMLElement>('[data-rig-read]');
  if (!section || !stage || !frame || !port || !read) return;

  const chrome = document.querySelector<HTMLElement>('[data-rig-chrome]');
  const note = document.querySelector<HTMLElement>('[data-rig-note]');
  const fill = document.querySelector<HTMLElement>('[data-rig-fill]');
  const head = document.querySelector<HTMLElement>('[data-rig-head]');
  const tick = document.querySelector<HTMLElement>('[data-rig-tick]');
  const panNote = document.querySelector<HTMLElement>('[data-rig-pan]');
  const label1 = document.querySelector<HTMLElement>('[data-rig-l1]');
  const label2 = document.querySelector<HTMLElement>('[data-rig-l2]');
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-rig-btn]'));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let device: Device = 'phone';
  let currentW = WMIN;
  let trackId = 0;
  let noteTimer = 0;
  let counted = false;

  /** The widest the frame is allowed to go on this stage. */
  const desktopWidth = () => Math.round(Math.max(1024, Math.min(WMAX, stage.clientWidth - PAD)));

  /**
   * The width the frame is showing THIS INSTANT — the presentation value, not
   * the logical one.
   *
   * Read exactly once, when a new travel begins. That is not the trap this
   * exhibit is careful about: sampling the animating width every frame races
   * re-render, but reading it once to know where to start from is the only way
   * an interrupted travel can pick up where the frame actually is.
   */
  const liveWidth = () => Math.round(parseFloat(getComputedStyle(frame).width)) || WMIN;

  /* --- the readout, the chrome label and the rail ------------------------ */

  function readOut(w: number): void {
    read!.textContent = String(w);

    if (chrome) {
      const label = w < 720 ? 'Mobile' : w < 1024 ? 'Reflowing' : 'Desktop';
      if (chrome.textContent !== label) chrome.textContent = label;
    }

    const span = Math.max(1, desktopWidth() - WMIN);
    const pct = clamp01((w - WMIN) / span) * 100;
    if (fill) fill.style.width = `${pct.toFixed(2)}%`;
    if (head) head.style.left = `${pct.toFixed(2)}%`;
    // The 720px mark moves with the stage, so it is placed rather than fixed.
    if (tick) tick.style.left = `${(clamp01((720 - WMIN) / span) * 100).toFixed(2)}%`;
  }

  /* --- fitting the frame to the stage ------------------------------------ */

  function fit(instant?: boolean): void {
    const availW = stage!.clientWidth;
    const availH = stage!.clientHeight;
    const dw = desktopWidth();
    const w = device === 'phone' ? WMIN : dw;

    // A stage this narrow is a phone held in the hand, not a zoomed-out
    // desktop, and it needs its own rule.
    const compact = availW < COMPACT_STAGE;

    let panning: boolean;
    let scale: number;

    if (compact) {
      // BOTH ends fit inside the stage; nothing pans, nothing leaves frame.
      //
      // The phone end is deliberately rendered NARROWER than the stage. Two
      // things go wrong if it is not:
      //   - stretched to the full stage width its box came out at aspect 0.68
      //     against a real phone's 0.46 — it read as a square, not a phone
      //   - fitting BOTH ends to the same width is the documented failure where
      //     mobile and desktop land within ~20px of each other and the travel
      //     looks like nothing happened
      // Holding the phone at a fixed share of the stage fixes both at once: it
      // keeps a handset's proportions, and desktop is then visibly ~47% wider
      // with the whole reconsidered layout on screen.
      const inner = Math.max(1, availW - PAD);
      // Never scale the phone UP past its own 390px: on a roomier stage that
      // would stretch it back into the squat box this rule exists to avoid.
      const target =
        device === 'phone' ? Math.min(WMIN, inner * PHONE_SHARE) : inner;
      panning = false;
      scale = Math.min(1, target / w);
    } else {
      // A merely awkward stage — desktop at 200% zoom, a narrow window. Here
      // legibility still matters, so below the floor the rig stops shrinking
      // and PANS instead.
      //
      // The decision is made on the DESKTOP width, never the current one, so
      // the anchoring stays put across the toggle and only the width animates.
      panning = Math.min(1, availW / (dw + PAD)) < MIN_SCALE;
      const fitScale = Math.min(1, availW / (w + PAD));
      scale = panning ? Math.max(MIN_SCALE, fitScale) : fitScale;
    }

    stage!.style.overflow = panning ? 'auto hidden' : 'hidden';
    if (panNote) panNote.style.display = panning && device !== 'phone' ? 'inline' : 'none';

    frame!.style.left = panning ? '0px' : '50%';
    frame!.style.transformOrigin = panning ? 'top left' : 'top center';

    // Top-anchored on purpose: any vertical shortfall clips the FOOT of the
    // mini-site, never its header — which is exactly where the burger menu the
    // caption talks about lives.
    const fillsStage = Math.round(availH / scale - CHROME_H);
    port!.style.height = `${Math.max(240, Math.min(fillsStage, Math.round(w * MAX_PORT_ASPECT[device])))}px`;

    // The transition lives in the stylesheet, so clearing the inline value
    // restores it rather than destroying it.
    if (instant) frame!.style.transition = 'none';
    frame!.style.width = `${w}px`;
    frame!.style.transform =
      `${panning ? 'translateX(0)' : 'translateX(-50%)'} scale(${scale.toFixed(4)})`;
    if (instant) {
      void frame!.offsetWidth; // force the un-transitioned value to stick
      frame!.style.transition = '';
      readOut(w);
    }
  }

  /* --- the authored tween ------------------------------------------------ */

  function track(from: number, to: number): void {
    cancelAnimationFrame(trackId);
    if (from === to || reduced) {
      readOut(to);
      return;
    }

    // Drive the number off the TRANSITION'S OWN CLOCK.
    //
    // The trap this exhibit is famous for is measuring the animating element's
    // width back off the DOM — that races re-render and settles on stale
    // values. This is not that: getAnimations() hands back the CSSTransition
    // the browser is already running, and its currentTime is the same timeline
    // the compositor is interpolating on. We read time, never geometry, so the
    // readout is synchronised by definition rather than by a guess at when the
    // transition started. (Guessing costs real accuracy: a rAF or two of offset
    // lands ~40px out, and the transitionstart event's timeStamp — dispatched a
    // frame late — lands ~85px out, both at the steep middle of this curve.)
    const anim = frame!
      .getAnimations?.()
      .find((a) => (a as CSSTransition).transitionProperty === 'width');

    // Take the DURATION from the transition too, not just the clock.
    //
    // A reversed transition does not run the full 900ms: CSS applies a
    // "reversing shortening factor" so an interrupted travel returns in
    // proportion to how far it actually got. Assuming RIG_MS on a reversal left
    // the number trailing the frame by 158px. Asking the animation how long it
    // is cannot get this wrong.
    const timed = anim?.effect?.getComputedTiming?.();
    const duration = Number(timed?.activeDuration) || RIG_MS;

    const t0 = performance.now();
    const step = (t: number) => {
      const elapsed = anim?.currentTime != null ? Number(anim.currentTime) : t - t0;
      const k = clamp01(elapsed / duration);
      readOut(Math.round(from + (to - from) * rigCurve(k)));
      if (k < 1) trackId = requestAnimationFrame(step);
      else readOut(to);
    };
    trackId = requestAnimationFrame(step);
  }

  /* --- the toggle -------------------------------------------------------- */

  function setDevice(next: Device, silent?: boolean): void {
    device = next;

    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rigBtn === next)));
    label1?.classList.toggle('is-on', next === 'phone');
    label2?.classList.toggle('is-on', next === 'desktop');

    if (note) {
      if (silent || reduced) {
        note.textContent = NOTES[next];
        note.style.opacity = '1';
      } else {
        // Cross-fade rather than a cut, and min-height on the element stops
        // the swap reflowing anything below it.
        note.style.opacity = '0';
        clearTimeout(noteTimer);
        noteTimer = window.setTimeout(() => {
          note.textContent = NOTES[next];
          note.style.opacity = '1';
        }, 240);
      }
    }

    // Start from where the frame IS, not from where the last travel was headed.
    // Reverse a travel mid-flight and currentW is a target that was never
    // reached — measured at 531px of instant discontinuity, opening to 654px as
    // the number ran away from the frame it is supposed to be describing.
    const from = silent ? currentW : liveWidth();
    const to = next === 'phone' ? WMIN : desktopWidth();
    currentW = to;

    if (!silent && from !== to) {
      frame!.style.willChange = 'width, transform';
      frame!.addEventListener(
        'transitionend',
        () => {
          frame!.style.willChange = 'auto';
        },
        { once: true }
      );
    }

    fit(silent);

    if (silent) {
      readOut(to);
      return;
    }

    // Called synchronously, so the transition fit() just started is live and
    // track() can pick up its clock. Measured, not assumed — verify-rig.mjs
    // asserts the number stays locked to the frame across the whole travel.
    track(from, to);
  }

  buttons.forEach((b) =>
    b.addEventListener('click', () => setDevice(b.dataset.rigBtn === 'desktop' ? 'desktop' : 'phone'))
  );

  /* --- the stat band ----------------------------------------------------- */

  function countUp(): void {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'));
    if (!els.length) return;

    const target = (el: HTMLElement) => Number(el.dataset.count ?? 0) || 0;
    const suffix = (el: HTMLElement) => el.dataset.suffix ?? '';

    if (reduced) {
      els.forEach((el) => {
        el.textContent = target(el).toLocaleString() + suffix(el);
      });
      return;
    }

    const t0 = performance.now();
    const step = (t: number) => {
      const k = easeOutCubic(clamp01((t - t0) / COUNT_MS));
      els.forEach((el) => {
        el.textContent = Math.round(target(el) * k).toLocaleString() + suffix(el);
      });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !counted) {
          counted = true;
          io.disconnect();
          countUp();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(section);
  } else {
    counted = true;
    countUp();
  }

  /* --- refit ------------------------------------------------------------- */

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      // The desktop width is a function of the stage, so it moves on resize.
      currentW = device === 'phone' ? WMIN : desktopWidth();
      fit(true);
    });
    ro.observe(stage);
  }

  /* --- first paint ------------------------------------------------------- */

  setDevice('phone', true);
}
