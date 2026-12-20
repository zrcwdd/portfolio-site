/**
 * The page's ONE requestAnimationFrame loop, and the one pointer listener.
 *
 * Anything that moves every frame registers here instead of starting a loop of
 * its own: the HUD, the wire, the field, the headline, the comparisons and the
 * Sahal journey line all share it. It does nothing while the tab is hidden, and
 * it survives a back/forward-cache restore.
 */
type Tick = (t: number, dt: number) => void;

const ticks = new Set<Tick>();
let frame = 0;
let last = 0;

const loop = (t: number) => {
  frame = requestAnimationFrame(loop);
  if (document.hidden) {
    last = 0;
    return;
  }
  // Clamped, so returning to the tab does not fling every spring on the page.
  const dt = last ? Math.min(t - last, 40) : 16.7;
  last = t;
  for (const fn of ticks) fn(t, dt);
};

const start = () => {
  if (!frame) frame = requestAnimationFrame(loop);
};

/** Run `fn` every frame. Returns the function that stops it. */
export function onFrame(fn: Tick): () => void {
  ticks.add(fn);
  start();
  return () => ticks.delete(fn);
}

addEventListener('pagehide', () => {
  cancelAnimationFrame(frame);
  frame = 0;
  last = 0;
});
addEventListener('pageshow', () => {
  if (ticks.size) start();
});

/** Viewport coordinates. `active` is false once the pointer has left. */
export const pointer = { x: 0, y: 0, active: false };

const track = (e: PointerEvent) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
};
const release = () => {
  pointer.active = false;
};

addEventListener('pointermove', track, { passive: true });
addEventListener('pointerdown', track, { passive: true });
// A lifted finger is not hovering anywhere; a mouse still is.
addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && release(), { passive: true });
addEventListener('pointercancel', release, { passive: true });
document.documentElement.addEventListener('pointerleave', release);

/** True where there is no mouse: scrolling drives what a cursor would. */
export const handheld = () => matchMedia('(hover: none)').matches;

/** 0 as `el` comes in at the bottom of the screen, 1 as it leaves at the top. */
export const passage = (el: Element): number => {
  const r = el.getBoundingClientRect();
  return Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height)));
};

/**
 * Sideways control of `el`: a mouse just points, a finger drags or taps. A
 * finger moving up or down is scrolling the page and is left alone.
 */
export function onSlide(el: HTMLElement, fn: (e: PointerEvent) => void): void {
  let from: number | null = null;
  let sliding = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      el.setPointerCapture(e.pointerId);
      fn(e);
    } else {
      from = e.clientX;
      sliding = false;
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') {
      if (from === null) return;
      sliding ||= Math.abs(e.clientX - from) > 6;
      if (!sliding) return;
    }
    fn(e);
  });
  el.addEventListener('pointerup', (e) => {
    if (from !== null && !sliding) fn(e); // a tap
    from = null;
  });
  el.addEventListener('pointercancel', () => (from = null));
}

/** Run `fn` once, shortly before `el` scrolls into view, so load stays light. */
export function whenNear(el: Element, fn: () => void): void {
  if (!('IntersectionObserver' in window)) {
    fn();
    return;
  }
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      fn();
    },
    { rootMargin: '900px 0px' }
  );
  io.observe(el);
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
