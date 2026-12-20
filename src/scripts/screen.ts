/** Scrolls and re-themes the Sahal captures. Writes transform and clip-path only. */
import { handheld, onFrame, onSlide, passage, reducedMotion } from './ticker';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const DAY = 0.6; // resting split: mostly day, enough night to notice

export function initScreen(): void {
  const root = document.querySelector<HTMLElement>('[data-screen]');
  const grip = root?.querySelector<HTMLElement>('[data-screen-grip]');
  const bar = root?.querySelector<HTMLElement>('[data-screen-bar]');
  if (!root || !grip || !bar) return;

  const pages = Array.from(root.querySelectorAll<HTMLElement>('[data-screen-page]')).map((el) => ({
    el,
    view: el.closest<HTMLElement>('.scr__view')!,
  }));
  const night = Array.from(root.querySelectorAll<HTMLElement>('[data-screen-layer="dark"]'));
  const reduced = reducedMotion();

  let read = 0; // 0 top of the page, 1 bottom
  let day = DAY;
  let readTo = 0;
  let dayTo = DAY;
  let held = false;
  let visible = false;
  let chosen = false; // a finger or a key has set the theme
  const byScroll = handheld();

  const write = () => {
    for (const p of pages) {
      // Percent of the image's own height, so no size is ever measured here.
      const room = p.el.offsetHeight ? 1 - p.view.clientHeight / p.el.offsetHeight : 0;
      p.el.style.transform = `translate3d(0, ${(-read * Math.max(0, room) * 100).toFixed(3)}%, 0)`;
    }
    const pct = `${(day * 100).toFixed(2)}%`;
    for (const l of night) l.style.clipPath = `inset(0 0 0 ${pct})`;
    bar.style.left = pct;
    const whole = Math.round(day * 100);
    grip.setAttribute('aria-valuenow', String(whole));
    grip.setAttribute('aria-valuetext', `${whole}% light`);
  };

  const aim = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    dayTo = clamp01((e.clientX - r.left) / r.width / 0.9);
    // A finger only turns the theme; the page's own scroll does the reading.
    if (e.pointerType === 'mouse') readTo = clamp01(((e.clientY - r.top) / r.height - 0.1) / 0.75);
    if (reduced) {
      read = readTo;
      day = dayTo;
      write();
    }
  };
  onSlide(root, (e) => {
    held = e.pointerType === 'mouse';
    chosen = !held;
    aim(e);
  });
  root.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    held = false;
    dayTo = DAY;
  });
  grip.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.2 : 0.05;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') dayTo -= step;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') dayTo += step;
    else if (e.key === 'Home') dayTo = 0;
    else if (e.key === 'End') dayTo = 1;
    else return;
    dayTo = day = clamp01(dayTo);
    chosen = true;
    write();
    e.preventDefault();
  });

  write();
  if (reduced || !('IntersectionObserver' in window)) return;

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  }).observe(root);

  onFrame((_, dt) => {
    if (!visible) return;
    if (!held) {
      const r = root.getBoundingClientRect();
      readTo = clamp01((innerHeight * 0.75 - r.top) / (innerHeight * 0.75 + r.height * 0.6));
      // Scrolling past on a phone, the day ends.
      if (byScroll && !chosen) dayTo = clamp01(0.5 + (0.5 - passage(root)) * 2.1);
    }
    const k = 1 - Math.exp(-dt / 170);
    const dr = readTo - read;
    const dd = dayTo - day;
    if (Math.abs(dr) < 0.0003 && Math.abs(dd) < 0.0005) return;
    read += dr * k;
    day += dd * k;
    write();
  });
}
