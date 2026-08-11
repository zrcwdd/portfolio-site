/**
 * Run an exhibit's setup off the critical path.
 *
 * Both exhibits do real measurement work on init — the seam lays out two full
 * demo sites at 1000px and equalises their rows; the rig fits a frame and sizes
 * a port. Done at module execution that lands before first paint, and on a
 * throttled mobile CPU it was measured at ~2.8s of LCP render delay.
 *
 * Nothing about it needs to happen before the page paints. The widgets reserve
 * their own height in CSS, so deferring costs no layout shift, and the work
 * still completes long before anyone can scroll to it:
 *
 *   - normally on the first idle slice after paint
 *   - at the latest, the moment the element comes within a viewport of being
 *     seen, or on the first scroll
 *
 * This is what `client:visible` buys in the framework version, kept honest for
 * a vanilla island.
 */
export function deferInit(el: Element | null, init: () => void): void {
  let done = false;
  let io: IntersectionObserver | undefined;
  let idleId = 0;
  let timerId = 0;

  const run = () => {
    if (done) return;
    done = true;
    io?.disconnect();
    if (idleId && 'cancelIdleCallback' in window) cancelIdleCallback(idleId);
    clearTimeout(timerId);
    removeEventListener('scroll', run);
    init();
  };

  // Preferred: the first moment the main thread is free after first paint.
  // typeof, not `in window` — the latter narrows window to never in the else.
  if (typeof requestIdleCallback === 'function') {
    idleId = requestIdleCallback(run, { timeout: 1500 });
  } else {
    timerId = window.setTimeout(run, 250);
  }

  // Backstops, so it can never be late: approaching the viewport, or any scroll
  // at all. Both are cheap and both disconnect on the first run.
  if (el && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) run();
      },
      { rootMargin: '150% 0px' }
    );
    io.observe(el);
  }
  addEventListener('scroll', run, { once: true, passive: true });
}
