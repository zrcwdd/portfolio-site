/**
 * Two screenshots of one page, with a divider between them.
 *
 * A mouse moves the divider by hovering. On a phone it crosses the picture as
 * the page scrolls, until a finger takes it. The grip is a real slider for the
 * keyboard.
 */
import { handheld, onFrame, onSlide, passage, reducedMotion, whenNear } from './ticker';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function initCompare(): void {
  document.querySelectorAll<HTMLElement>('[data-compare]').forEach((root) => whenNear(root, () => setUp(root)));
}

function setUp(root: HTMLElement): void {
  const reduced = reducedMotion();
  const byScroll = handheld();
  const over = root.querySelector<HTMLElement>('[data-compare-over]');
  const bar = root.querySelector<HTMLElement>('[data-compare-bar]');
  const grip = root.querySelector<HTMLElement>('[data-compare-grip]');
  if (!over || !bar || !grip) return;
  const name = root.dataset.first ?? '';

  let at = 0.5;
  let target = 0.5;
  let pace = 80; // ms; slower for the opening sweep
  let touched = false;
  let visible = false;

  const write = () => {
    const pct = `${(at * 100).toFixed(2)}%`;
    over.style.clipPath = `inset(0 0 0 ${pct})`;
    bar.style.left = pct;
    grip.style.left = pct;
    const whole = Math.round(at * 100);
    grip.setAttribute('aria-valuenow', String(whole));
    grip.setAttribute('aria-valuetext', `${whole}% ${name}`);
  };
  const go = (v: number, now = reduced) => {
    target = clamp01(v);
    if (now) {
      at = target;
      write();
    }
  };
  const fromX = (x: number) => {
    const r = root.getBoundingClientRect();
    return (x - r.left) / Math.max(1, r.width);
  };
  const take = () => {
    touched = true;
    pace = 80;
  };

  onSlide(root, (e) => {
    take();
    go(fromX(e.clientX));
  });
  // Ease back to the middle, so both halves are always on show at rest.
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pace = 260;
    go(0.5);
  });

  grip.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const next =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? target - step
      : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? target + step
      : e.key === 'Home' ? 0
      : e.key === 'End' ? 1
      : null;
    if (next === null) return;
    take();
    go(next, true);
    e.preventDefault();
  });

  if (reduced || !('IntersectionObserver' in window)) {
    write();
    return;
  }

  at = target = 0.94;
  write();
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (e.intersectionRatio >= 0.45 && !touched && !byScroll) {
        touched = true;
        pace = 420;
        go(0.5);
      }
    },
    { threshold: [0, 0.45] }
  ).observe(root);

  onFrame((_, dt) => {
    if (!visible) return;
    // Most of the first side on the way in, even in the middle, most of the second on the way out.
    if (byScroll && !touched) target = clamp01(0.5 + (0.5 - passage(root)) * 1.7);
    if (at === target) return;
    at += (target - at) * (1 - Math.exp(-dt / pace));
    if (Math.abs(target - at) < 0.0005) at = target;
    write();
  });
}
