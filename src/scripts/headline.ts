/**
 * The hero headline, letter by letter.
 *
 * Letters give way a few pixels under the pointer, never enough to make a word
 * harder to read. The split happens here rather than in the markup, so the served
 * HTML keeps one clean heading and a screen reader hears one sentence.
 */
import { onFrame, pointer, reducedMotion } from './ticker';

const REACH = 150;
const GIVE = 5; // the most any letter moves, in px

interface Letter {
  el: HTMLElement;
  cx: number; // resting centre, in page coordinates
  cy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wrote: string;
}

export function initHeadline(): void {
  const h1 = document.querySelector<HTMLElement>('[data-headline]');
  if (!h1 || reducedMotion()) return;

  const lines = Array.from(h1.children) as HTMLElement[];
  h1.setAttribute('aria-label', lines.map((l) => l.textContent?.trim()).join(' '));

  const letters: Letter[] = [];
  for (const line of lines) {
    const words = (line.textContent ?? '').trim().split(/\s+/);
    line.textContent = '';
    line.setAttribute('aria-hidden', 'true');
    words.forEach((word, w) => {
      if (w) line.append(' ');
      const box = document.createElement('span');
      box.className = 'hl-word';
      for (const ch of word) {
        const el = document.createElement('span');
        el.className = 'hl-letter';
        el.textContent = ch;
        box.append(el);
        letters.push({ el, cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0, wrote: '' });
      }
      line.append(box);
    });
  }

  let bottom = 0;
  const measure = () => {
    for (const l of letters) l.el.style.transform = '';
    for (const l of letters) {
      const r = l.el.getBoundingClientRect();
      l.cx = r.left + r.width / 2 + scrollX;
      l.cy = r.top + r.height / 2 + scrollY;
      l.wrote = '';
    }
    bottom = h1.getBoundingClientRect().bottom + scrollY;
  };
  measure();
  document.fonts?.ready.then(measure).catch(() => {});
  // The lines are still rising when this first runs; take the resting places after.
  Promise.all(h1.getAnimations({ subtree: true }).map((a) => a.finished)).then(measure, () => {});
  addEventListener('resize', measure, { passive: true });

  onFrame((_, dt) => {
    const top = scrollY;
    if (top > bottom) return;
    const n = dt / 16.7;
    const damp = Math.pow(0.8, n);

    for (const l of letters) {
      let tx = 0;
      let ty = 0;
      if (pointer.active) {
        const ox = l.cx - (pointer.x + scrollX);
        const oy = l.cy - (pointer.y + top);
        const d = Math.hypot(ox, oy) || 1;
        if (d < REACH) {
          const push = (1 - d / REACH) * GIVE;
          tx = (ox / d) * push;
          ty = (oy / d) * push;
        }
      }
      l.vx = (l.vx + (tx - l.x) * 0.12 * n) * damp;
      l.vy = (l.vy + (ty - l.y) * 0.12 * n) * damp;
      l.x += l.vx * n;
      l.y += l.vy * n;

      const settled = Math.abs(l.x) < 0.05 && Math.abs(l.y) < 0.05;
      const next = settled
        ? ''
        : `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
      if (next === l.wrote) continue;
      l.wrote = next;
      l.el.style.transform = next;
    }
  });
}
