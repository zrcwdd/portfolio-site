/**
 * Exhibit 01 — the seam.
 *
 * Layout maths, drag, keyboard control and the opening hint. Everything here
 * writes to `transform`, `clip-path` and `left` only; nothing triggers layout
 * on the page outside the widget.
 */

const DESIGN_MAX = 1000;
const HINT_MS = 1000;
const HINT_FROM = 0.94;
const HINT_TO = 0.5;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function initSeam(): void {
  const wrap = document.querySelector<HTMLElement>('[data-seam]');
  if (!wrap) return;

  const bar = wrap.querySelector<HTMLElement>('[data-seam-bar]');
  const grip = wrap.querySelector<HTMLButtonElement>('[data-seam-grip]');
  const readout = document.querySelector<HTMLElement>('[data-seam-read]');
  const layers = Array.from(wrap.querySelectorAll<HTMLElement>('[data-layer]'));
  const arLayer = wrap.querySelector<HTMLElement>('[data-layer="ar"]');
  if (!bar || !grip || !arLayer || layers.length < 2) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** 0 = all English, 1 = all Arabic. */
  let seam = reduced ? HINT_TO : HINT_FROM;
  /** Set the instant the visitor interacts — cancels the opening hint forever. */
  let touched = false;
  let dragging = false;
  /** Guards the ResizeObserver against the height write feeding itself back. */
  let measuredWidth = -1;
  let hintFrame = 0;

  /* --------------------------------------------------------------------- */

  function layout(): void {
    const W = wrap!.clientWidth;
    if (!W) return;
    measuredWidth = W;

    // Scale UP above 1000px, never down: the demo should never be shrunken
    // type. Below that the container queries do the reflowing for real.
    const designW = Math.min(W, DESIGN_MAX);
    const scale = W / designW;

    const inners = layers.map((l) => l.firstElementChild as HTMLElement | null);

    // TRAP 1: the layer itself is never transformed. clip-path resolves in the
    // layer's box, so a scale here would drag the reveal edge off the grip.
    layers.forEach((l) => {
      l.style.transform = 'none';
    });

    inners.forEach((inner) => {
      if (!inner) return;
      inner.style.width = `${designW}px`;
      inner.style.height = 'auto';
      // TRAP 2: physical margins, deliberately. Under dir="rtl" a logical
      // margin would resolve the other way and the Arabic layer would sit
      // flush right, then scale out of frame from its top-left origin.
      inner.style.marginLeft = '0px';
      inner.style.marginRight = 'auto';
      inner.style.transform = scale === 1 ? 'none' : `scale(${scale.toFixed(4)})`;
      inner.style.transformOrigin = 'top left';
    });

    // TRAP 3: row-for-row alignment IS the claim under this widget. The two
    // scripts set these blocks at different heights, so give each pair one
    // shared height and the directions step at identical y across the seam.
    const equalise = (selector: string) => {
      const els = inners
        .map((i) => i?.querySelector<HTMLElement>(selector))
        .filter((e): e is HTMLElement => Boolean(e));
      els.forEach((e) => {
        e.style.height = 'auto';
      });
      const tallest = els.reduce((m, e) => Math.max(m, e.scrollHeight), 0);
      els.forEach((e) => {
        e.style.height = `${tallest}px`;
      });
    };
    equalise('.s-h1');
    equalise('.s-sub');
    equalise('.s-cards');

    let h = 0;
    inners.forEach((i) => {
      if (i) h = Math.max(h, i.scrollHeight);
    });
    inners.forEach((i) => {
      if (i) i.style.height = `${h}px`;
    });
    // The layer clips, and its child is the part that is scaled: at the child's
    // unscaled height it would cut the foot off the page on wide screens.
    layers.forEach((l) => {
      l.style.height = `${Math.ceil(h * scale)}px`;
    });
    // The wrap is the scaled box, so it takes the scaled height.
    wrap!.style.height = `${Math.round(h * scale)}px`;
  }

  function setSeam(next: number): void {
    seam = clamp01(next);
    const pct = `${(seam * 100).toFixed(2)}%`;
    const whole = Math.round(seam * 100);

    arLayer!.style.clipPath = `inset(0 0 0 ${pct})`;
    bar!.style.left = pct;
    grip!.style.left = pct;
    grip!.setAttribute('aria-valuenow', String(whole));
    if (readout) readout.textContent = `seam ${whole}%`;
  }

  /** Opens at 94% and eases to 50% once, as a hint that the thing is draggable. */
  function hint(): void {
    const t0 = performance.now();
    const from = seam;
    const step = (t: number) => {
      if (touched) return;
      const k = clamp01((t - t0) / HINT_MS);
      setSeam(from + (HINT_TO - from) * easeOutCubic(k));
      if (k < 1) hintFrame = requestAnimationFrame(step);
    };
    hintFrame = requestAnimationFrame(step);
  }

  const seamFromX = (clientX: number): number => {
    const b = wrap!.getBoundingClientRect();
    return clamp01((clientX - b.left) / Math.max(1, b.width));
  };

  /* --- drag ------------------------------------------------------------- */
  // Pointer capture rather than window listeners: the pointer keeps reporting
  // to this element even when it leaves the widget, and there is nothing left
  // bound to window to tear down afterwards.

  /** Distance between where the finger landed and where the seam already was. */
  let grabOffset = 0;

  wrap.addEventListener('pointerdown', (e: PointerEvent) => {
    touched = true;
    dragging = true;
    cancelAnimationFrame(hintFrame);
    wrap.setPointerCapture(e.pointerId);

    // Grabbing the GRIP keeps the offset between finger and seam, so the handle
    // stays exactly where it was picked up instead of teleporting under the
    // finger — the difference between holding an object and having it snap to
    // you. Pressing anywhere else on the widget is a deliberate "put the seam
    // here" and should jump.
    const onGrip = e.target instanceof Node && grip.contains(e.target);
    grabOffset = onGrip ? seam - seamFromX(e.clientX) : 0;
    if (!onGrip) setSeam(seamFromX(e.clientX));
  });

  wrap.addEventListener('pointermove', (e: PointerEvent) => {
    if (dragging) setSeam(seamFromX(e.clientX) + grabOffset);
  });

  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (wrap.hasPointerCapture(e.pointerId)) wrap.releasePointerCapture(e.pointerId);
  };
  wrap.addEventListener('pointerup', endDrag);
  wrap.addEventListener('pointercancel', endDrag);

  /* --- keyboard --------------------------------------------------------- */

  grip.addEventListener('keydown', (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    let next: number | null = null;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = seam - step;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = seam + step;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 1;

    if (next === null) return;
    touched = true;
    cancelAnimationFrame(hintFrame);
    setSeam(next);
    e.preventDefault();
  });

  /* --- relayout triggers ------------------------------------------------- */

  // Guarded on width: layout() writes heights, and an unguarded observer would
  // see its own write and loop.
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => {
      if (wrap.clientWidth !== measuredWidth) {
        layout();
        setSeam(seam);
      }
    });
    ro.observe(wrap);
  }

  // The Arabic and Latin faces change every measurement in here when they swap
  // in, so measure again once they have.
  const remeasure = () => {
    layout();
    setSeam(seam);
  };
  document.fonts?.ready.then(remeasure).catch(() => {});
  document.fonts?.addEventListener('loadingdone', remeasure); // the Arabic ones come later

  /* --- first paint ------------------------------------------------------- */

  layout();
  setSeam(seam);

  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !touched) {
          io.disconnect();
          hint();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(wrap);
  }
}
