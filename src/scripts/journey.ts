/**
 * Runs the Sahal mark once when it scrolls into view, and again on Replay.
 *
 * Each vehicle is placed by distance along the real path, offset from its
 * resting spot, so the last frame is the approved lockup by construction: every
 * offset is zero and the transform attributes are removed.
 *
 * Once it has arrived, the line is a string. Pull it or run the cursor across it
 * and the wave travels under the truck, the ship and the plane. When it goes
 * still, the approved artwork is put back exactly.
 */
import { handheld, onFrame, reducedMotion } from './ticker';

const BEADS = 80;

const TOTAL = 4200;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const out = (k: number) => 1 - (1 - k) ** 3;

/** Resting distance along the line (the plane rests beyond its end), and timing. */
const TRIPS = [
  { name: 'plane', anchor: [364.77, 125.33], x: 364.77, from: 800, to: 3500 },
  { name: 'vessel', anchor: [204.5, 152.5], x: 204.5, from: 1650, to: 3700 },
  { name: 'truck', anchor: [30, 143.5], x: 30, from: 2600, to: 3900 },
] as const;

export function initJourney(): void {
  const root = document.querySelector<HTMLElement>('[data-journey]');
  if (!root || reducedMotion() || !('IntersectionObserver' in window)) return;

  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const path = $<SVGPathElement>('[data-jm-path]');
  const line = $<SVGRectElement>('[data-jm-line]');
  const bar = $<SVGRectElement>('[data-jm-bar]');
  const desc = $<SVGPathElement>('[data-jm-desc]');
  const replay = $<HTMLButtonElement>('[data-jm-replay]');
  const letters = Array.from(root.querySelectorAll<SVGPathElement>('.jm__word path'));
  const length = path.getTotalLength();
  const end = path.getPointAtLength(length);

  /** Point and heading at distance `s`, continuing straight past either end. */
  const at = (s: number): [number, number, number] => {
    const p = path.getPointAtLength(Math.max(0, Math.min(length, s)));
    const a = path.getPointAtLength(Math.max(0, Math.min(length - 1, s - 0.5)));
    const b = path.getPointAtLength(Math.max(1, Math.min(length, s + 0.5)));
    const h = Math.atan2(b.y - a.y, b.x - a.x);
    const past = s > length ? s - length : Math.min(0, s);
    return [p.x + Math.cos(h) * past, p.y + Math.sin(h) * past, h];
  };
  const distanceToX = (x: number) => {
    if (x > end.x) return length + (x - end.x) / Math.cos(at(length)[2]);
    let lo = 0;
    let hi = length;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (path.getPointAtLength(mid).x < x) lo = mid;
      else hi = mid;
    }
    return lo;
  };

  /* --- the string -------------------------------------------------------- */

  const svg = $<SVGSVGElement>('svg');
  const drawn = path.getAttribute('d')!;
  const beads = Array.from({ length: BEADS }, (_, i) => path.getPointAtLength((length * i) / (BEADS - 1)));
  const u = new Float32Array(BEADS);
  const v = new Float32Array(BEADS);
  let pull: { x: number; y: number } | null = null;
  let ringing: (() => void) | undefined;
  let debt = 0;

  const still = () => {
    u.fill(0);
    v.fill(0);
    path.setAttribute('d', drawn);
    for (const t of trips) t.el.removeAttribute('transform');
    ringing?.();
    ringing = undefined;
    root.dataset.state = 'rest';
  };

  const ring = () => {
    if (ringing) return;
    root.dataset.state = 'ringing';
    debt = 0;
    ringing = onFrame((_, dt) => {
      for (debt += dt; debt >= 8; debt -= 8) {
        if (pull) {
          for (let i = 1; i < BEADS; i++) {
            const w = Math.exp(-(((beads[i].x - pull.x) / 20) ** 2));
            v[i] += (Math.max(-26, Math.min(26, pull.y - beads[i].y)) - u[i]) * w * 0.09;
          }
        }
        for (let i = 1; i < BEADS; i++) {
          const right = i === BEADS - 1 ? u[i] : u[i + 1]; // the plane's end is free
          v[i] = (v[i] + 0.2 * (u[i - 1] - 2 * u[i] + right) - 0.0035 * u[i]) * 0.986;
        }
        for (let i = 1; i < BEADS; i++) u[i] += v[i];
      }
      let energy = 0;
      for (let i = 0; i < BEADS; i++) energy += Math.abs(u[i]) + Math.abs(v[i]) * 4;
      if (!pull && energy < 3) {
        still();
        return;
      }
      path.setAttribute('d', 'M' + beads.map((b, i) => `${b.x.toFixed(2)} ${(b.y + u[i]).toFixed(2)}`).join('L'));
      for (const t of trips) {
        const i = Math.max(2, Math.min(BEADS - 3, Math.round((t.s / length) * (BEADS - 1))));
        const tilt = (Math.atan2(u[i + 2] - u[i - 2], beads[i + 2].x - beads[i - 2].x) * 180) / Math.PI;
        t.el.setAttribute('transform', `translate(0 ${u[i].toFixed(2)}) rotate(${tilt.toFixed(2)} ${t.anchor[0]} ${t.anchor[1]})`);
      }
    });
  };

  const touch = (e: PointerEvent) => {
    if (root.dataset.state !== 'rest' && root.dataset.state !== 'ringing') return;
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const i = Math.max(0, Math.min(BEADS - 1, Math.round(((p.x - 2.5) / 325.5) * (BEADS - 1))));
    const near = p.x > 0 && p.x < 345 && Math.abs(p.y - beads[i].y - u[i]) < (e.pointerType !== 'mouse' ? 60 : pull ? 40 : 15);
    pull = near ? p : null;
    if (pull) ring();
  };
  // On a phone the page's own scroll rolls the line, like a swell under a ship.
  if (handheld()) {
    let last = scrollY;
    onFrame((t) => {
      const moved = Math.max(-34, Math.min(34, scrollY - last));
      last = scrollY;
      if (Math.abs(moved) < 3 || (root.dataset.state !== 'rest' && root.dataset.state !== 'ringing')) return;
      const r = root.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      for (let i = 1; i < BEADS; i++) v[i] += moved * 0.0065 * Math.sin(i * 0.15 - t * 0.005);
      ring();
    });
  }

  const letGo = () => {
    pull = null;
  };
  root.addEventListener('pointermove', touch);
  root.addEventListener('pointerdown', touch);
  root.addEventListener('pointerup', letGo);
  root.addEventListener('pointercancel', letGo);
  root.addEventListener('pointerleave', letGo);

  const trips = TRIPS.map((t) => {
    const s = distanceToX(t.x);
    return { ...t, el: $<SVGGElement>(`[data-vehicle="${t.name}"]`), s, rest: at(s) };
  });

  /** Scale a clip rect horizontally from its own left edge. */
  const open = (r: SVGRectElement, k: number) => {
    const x = r.x.baseVal.value;
    if (k >= 1) r.removeAttribute('transform');
    else r.setAttribute('transform', `translate(${x * (1 - k)} 0) scale(${Math.max(k, 0.0001)} 1)`);
  };

  function draw(ms: number): void {
    const part = (from: number, to: number) => clamp01((ms - from) / (to - from));
    letters.forEach((l, i) => {
      const k = out(part(i * 90, i * 90 + 620));
      l.style.opacity = k < 1 ? String(k) : '';
      if (k < 1) l.setAttribute('transform', `translate(0 ${(1 - k) * 16})`);
      else l.removeAttribute('transform');
    });
    open(bar, ease(part(450, 1200)));
    open(line, ease(part(700, 2600)));
    const d = part(2900, 3700);
    desc.style.opacity = d < 1 ? String(d) : '';

    for (const t of trips) {
      const k = part(t.from, t.to);
      t.el.style.opacity = k <= 0 ? '0' : k < 0.12 ? String(k / 0.12) : '';
      if (k >= 1) {
        t.el.removeAttribute('transform');
        continue;
      }
      const start = -34;
      const [x, y, h] = at(start + (t.s - start) * ease(k));
      const turn = ((h - t.rest[2]) * 180) / Math.PI;
      t.el.setAttribute(
        'transform',
        `translate(${x - t.rest[0]} ${y - t.rest[1]}) rotate(${turn} ${t.anchor[0]} ${t.anchor[1]})`
      );
    }
  }

  let stop: (() => void) | undefined;
  const play = () => {
    stop?.();
    if (ringing) still();
    pull = null;
    root.dataset.state = 'playing';
    path.setAttribute('clip-path', 'url(#jm-line)');
    let ms = 0;
    draw(0);
    stop = onFrame((_, dt) => {
      ms += dt;
      draw(ms);
      if (ms >= TOTAL) {
        stop?.();
        replay.hidden = false;
        path.removeAttribute('clip-path');
        root.dataset.state = 'rest';
        // One soft pluck, so it is obvious the line can be touched.
        for (let i = 1; i < BEADS; i++) v[i] = 1.5 * Math.exp(-(((i - 50) / 5) ** 2));
        ring();
      }
    });
  };

  draw(0);
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      play();
    },
    { threshold: 0.45 }
  );
  io.observe(root);
  replay.addEventListener('click', play);
}
