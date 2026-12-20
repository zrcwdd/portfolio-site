/**
 * The field — the survey grid behind the page, as a live elastic mesh.
 *
 * Every grid line runs through points held by springs. The pointer pushes them
 * aside, a press sends a ripple through them, scrolling drags them, and packets
 * run along the lines: the same packets Exhibit 03 asks you to follow.
 *
 * A section can set the mood: data-mood="#hex" tints the grid with that project's
 * own colour and data-swell makes it roll like water. data-field-pull draws the
 * packets towards an element.
 *
 * Plain 2D canvas. Lines are drawn in a few alpha buckets, so a frame costs a
 * handful of stroke() calls however many segments are on screen.
 */
import { handheld, onFrame, pointer, reducedMotion } from './ticker';

const CELL = 56;
const STEP = CELL / 2; // two springs per cell, so a line bends instead of kinking
const PAD = 4; // nodes kept beyond each edge

const SPRING = 0.05;
const DAMPING = 0.87;
const REACH = 210;
const PARALLAX = 0.12;

const BASE_ALPHA = 0.05;
const MAX_ALPHA = 0.42;
const BUCKETS = 8;

const RIPPLE_SPEED = 0.5; // px per ms
const RIPPLE_WIDTH = 80;
const RIPPLE_LIFE = 2200;
const IDLE_RIPPLE_MS = 6500;

interface Ripple { x: number; y: number; t: number; power: number }
interface Packet { path: [number, number][]; dir: [number, number]; p: number; speed: number }

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const css = (c: number[]) => `rgb(${c.map((v) => v | 0).join()})`;

const DIRS: [number, number][] = [[2, 0], [-2, 0], [0, 2], [0, -2]];

export function initField(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-field]');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx || reducedMotion()) return;

  const touch = handheld();
  const home = hex(getComputedStyle(canvas).getPropertyValue('--a').trim() || '#9184d9');
  const tint = [...home];
  let tintTo = home;
  let swell = 0;
  let swellTo = 0;
  let accent = css(tint);
  let bright = accent;

  const mood = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const { mood: colour, swell: roll } = (e.target as HTMLElement).dataset;
        if (e.isIntersecting) {
          tintTo = hex(colour!);
          swellTo = Number(roll) || 0;
          // With no cursor to play with, arriving at a project is the event.
          if (touch) ripples.push({ x: innerWidth / 2, y: innerHeight * 0.45, t: performance.now(), power: 1 });
        } else if (tintTo.join() === hex(colour!).join()) {
          tintTo = home;
          swellTo = 0;
        }
      }
    },
    { rootMargin: '-45% 0px -45% 0px' } // whatever crosses the middle of the screen
  );
  document.querySelectorAll('[data-mood]').forEach((el) => mood.observe(el));

  const magnet = document.querySelector<HTMLElement>('[data-field-pull]');
  let magnetOn = false;
  if (magnet) new IntersectionObserver(([e]) => (magnetOn = e.isIntersecting)).observe(magnet);

  let W = 0;
  let H = 0;
  let cols = 0;
  let rows = 0;
  let dx = new Float32Array(0);
  let dy = dx;
  let vx = dx;
  let vy = dx;
  let sx = dx; // screen position of each node this frame
  let sy = dx;
  let alpha = dx;

  let lastScroll = scrollY;
  let shift = Math.floor((scrollY * PARALLAX) / CELL);
  let glow = 0; // eases the pointer in and out
  let px = 0;
  let py = 0;
  let ripples: Ripple[] = [];
  let nextIdle = 0;
  let packets: Packet[] = [];

  // If a device cannot keep up, draw every second frame rather than drop them.
  let cost = 0;
  let skip = false;

  const even = (n: number) => Math.floor(Math.random() * (n / 2)) * 2;

  const spawn = (): Packet => {
    const dir = DIRS[Math.floor(Math.random() * 4)];
    return { path: [[even(cols), even(rows)]], dir, p: 0, speed: 0.0018 + Math.random() * 0.0016 };
  };

  function resize(): void {
    const w = canvas!.clientWidth;
    const h = canvas!.clientHeight;
    if (w === W && h === H) return;
    W = w;
    H = h;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas!.width = Math.round(W * dpr);
    canvas!.height = Math.round(H * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / STEP) + PAD * 2 + 1;
    rows = Math.ceil(H / STEP) + PAD * 2 + 3;
    const n = cols * rows;
    [dx, dy, vx, vy, sx, sy, alpha] = Array.from({ length: 7 }, () => new Float32Array(n));
    packets = Array.from({ length: W < 700 ? 3 : 9 }, spawn);
  }

  /** The grid scrolled past a whole cell: move every node's state along with it. */
  function shiftRows(n: number): void {
    const by = n * 2 * cols;
    for (const a of [dx, dy, vx, vy]) {
      if (Math.abs(by) >= a.length) a.fill(0);
      else if (by > 0) {
        a.copyWithin(0, by);
        a.fill(0, a.length - by);
      } else {
        a.copyWithin(-by, 0);
        a.fill(0, 0, -by);
      }
    }
    for (const k of packets) for (const c of k.path) c[1] -= n * 2;
  }

  function simulate(t: number, dt: number, off: number, scrolled: number): void {
    const n = dt / 16.7;
    const damp = Math.pow(DAMPING, n);

    const blend = Math.min(1, 0.045 * n);
    for (let c = 0; c < 3; c++) tint[c] += (tintTo[c] - tint[c]) * blend;
    swell += (swellTo - swell) * blend;
    accent = css(tint);
    bright = css(tint.map((v) => v + (255 - v) * 0.5));

    glow += ((pointer.active ? 1 : 0) - glow) * Math.min(1, 0.08 * n);
    if (pointer.active && glow < 0.05) {
      px = pointer.x;
      py = pointer.y;
    }
    const mvx = pointer.active ? pointer.x - px : 0;
    const mvy = pointer.active ? pointer.y - py : 0;
    px += mvx * Math.min(1, 0.3 * n);
    py += mvy * Math.min(1, 0.3 * n);

    // Two drifting lights. Each axis is the SUM of two detuned sines: a product
    // passes through zero and parks the light dead centre looking frozen.
    const x1 = W * (0.5 + 0.3 * Math.sin(t * 0.00028) + 0.12 * Math.sin(t * 0.0008 + 0.6));
    const y1 = H * (0.46 + 0.28 * Math.cos(t * 0.00022) + 0.1 * Math.sin(t * 0.00055 + 1.1));
    const x2 = W * (0.5 + 0.34 * Math.cos(t * 0.00024 + 2.4) + 0.1 * Math.sin(t * 0.00066 + 3.1));
    const y2 = H * (0.5 - 0.3 * Math.sin(t * 0.0003 + 0.8) - 0.09 * Math.cos(t * 0.00075));

    if (t > nextIdle) {
      if (nextIdle) ripples.push({ x: x1, y: y1, t, power: 0.55 });
      nextIdle = t + IDLE_RIPPLE_MS;
    }
    ripples = ripples.filter((r) => t - r.t < RIPPLE_LIFE);

    for (let j = 0, k = 0; j < rows; j++) {
      const ry = (j - PAD) * STEP - off;
      const swayX = 4 * Math.sin(t * 0.0007 + j * 0.34);
      for (let i = 0; i < cols; i++, k++) {
        const rx = (i - PAD) * STEP;
        const nx = rx + dx[k];
        const ny = ry + dy[k];
        let fx = -SPRING * dx[k];
        let fy = -SPRING * dy[k] + scrolled * (touch ? 0.034 : 0.02) * (0.7 + 0.3 * Math.sin(i * 0.6));
        let a = BASE_ALPHA;

        const ox = nx - px;
        const oy = ny - py;
        const d = Math.hypot(ox, oy) || 1;
        if (glow > 0.01 && d < REACH * 1.5) {
          if (d < REACH) {
            // Fades to nothing at the centre, where "away" has no direction.
            const push = (1 - d / REACH) ** 2 * 3.1 * glow * (d / (d + 34));
            fx += (ox / d) * push + mvx * 0.012 * (1 - d / REACH);
            fy += (oy / d) * push + mvy * 0.012 * (1 - d / REACH);
          }
          a += 0.26 * glow * (1 - d / (REACH * 1.5)) ** 1.6;
        }

        for (const r of ripples) {
          const age = t - r.t;
          const qx = rx - r.x;
          const qy = ry - r.y;
          const q = Math.hypot(qx, qy) || 1;
          const band = 1 - Math.abs(q - age * RIPPLE_SPEED) / RIPPLE_WIDTH;
          if (band <= 0) continue;
          const force = band * r.power * Math.exp(-age / 900);
          fx += (qx / q) * force * 2.2;
          fy += (qy / q) * force * 2.2;
          a += force * 0.3;
        }

        const l1 = 1 - Math.hypot(nx - x1, ny - y1) / 300;
        const l2 = 1 - Math.hypot(nx - x2, ny - y2) / 250;
        if (l1 > 0) a += 0.24 * l1;
        if (l2 > 0) a += 0.2 * l2;

        vx[k] = (vx[k] + fx * n) * damp;
        vy[k] = (vy[k] + fy * n) * damp;
        dx[k] += vx[k] * n;
        dy[k] += vy[k] * n;
        sx[k] = rx + dx[k] + swayX;
        sy[k] = ry + dy[k] + 4 * Math.cos(t * 0.0006 + i * 0.3) + swell * Math.sin(t * 0.0013 + i * 0.26 + j * 0.45);
        alpha[k] = a < MAX_ALPHA ? a : MAX_ALPHA;
      }
    }
  }

  const bucketOf = (a: number, b: number) =>
    Math.min(BUCKETS - 1, Math.floor((((a + b) / 2 - BASE_ALPHA) / (MAX_ALPHA - BASE_ALPHA)) * BUCKETS));

  function drawMesh(): void {
    ctx!.strokeStyle = accent;
    ctx!.lineWidth = 1;
    for (let b = 0; b < BUCKETS; b++) {
      ctx!.globalAlpha = BASE_ALPHA + ((MAX_ALPHA - BASE_ALPHA) * b) / (BUCKETS - 1);
      ctx!.beginPath();
      const run = (from: number, stride: number, count: number) => {
        let open = false;
        for (let s = 0, k = from; s < count; s++, k += stride) {
          const m = k + stride;
          if (bucketOf(alpha[k], alpha[m]) !== b) {
            open = false;
            continue;
          }
          if (!open) ctx!.moveTo(sx[k], sy[k]);
          ctx!.lineTo(sx[m], sy[m]);
          open = true;
        }
      };
      for (let j = 0; j < rows; j += 2) run(j * cols, 1, cols - 1);
      for (let i = 0; i < cols; i += 2) run(i, cols, rows - 1);
      ctx!.stroke();
    }
  }

  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < cols && j < rows;

  /** At a crossing: never reverse, and lean towards the pointer if there is one. */
  function turn(k: Packet): void {
    const [i, j] = k.path[0];
    const m = magnetOn ? magnet!.getBoundingClientRect() : null;
    const options = DIRS.filter(([a, b]) => !(a === -k.dir[0] && b === -k.dir[1]));
    const weigh = ([a, b]: [number, number]) => {
      let w = a === k.dir[0] && b === k.dir[1] ? 2.4 : 1;
      if (glow > 0.3) {
        const node = j * cols + i;
        const dot = (px - sx[node]) * a + (py - sy[node]) * b;
        if (dot > 0) w += 1.6 * glow;
      }
      if (m) {
        const node = j * cols + i;
        const dot = (m.left + m.width / 2 - sx[node]) * a + (m.top + m.height / 2 - sy[node]) * b;
        if (dot > CELL) w += 5;
      }
      return w;
    };
    let pick = Math.random() * options.reduce((s, o) => s + weigh(o), 0);
    for (const o of options) {
      pick -= weigh(o);
      if (pick <= 0) {
        k.dir = o;
        return;
      }
    }
  }

  /** Screen position between two nodes, so a packet rides the bent line. */
  function between(i: number, j: number, i2: number, j2: number, p: number): [number, number] {
    const a = j * cols + i;
    const b = j2 * cols + i2;
    return [sx[a] + (sx[b] - sx[a]) * p, sy[a] + (sy[b] - sy[a]) * p];
  }

  const strength = touch ? 0.6 : 1; // a phone's text fills the width, so packets pass behind it

  function drawPackets(dt: number): void {
    ctx!.lineWidth = 1.5;
    for (let n = 0; n < packets.length; n++) {
      const k = packets[n];
      k.p += k.speed * dt;
      while (k.p >= 1) {
        k.p -= 1;
        const [i, j] = k.path[0];
        k.path.unshift([i + k.dir[0] / 2, j + k.dir[1] / 2]);
        if (k.path.length > 7) k.path.length = 7;
        const [ni, nj] = k.path[0];
        if (ni % 2 === 0 && nj % 2 === 0) turn(k);
      }
      const [i, j] = k.path[0];
      const ti = i + k.dir[0] / 2;
      const tj = j + k.dir[1] / 2;
      if (!inside(i, j) || !inside(ti, tj) || k.path.some(([a, b]) => !inside(a, b))) {
        packets[n] = spawn();
        continue;
      }
      const head = between(i, j, ti, tj, k.p);

      ctx!.strokeStyle = bright;
      let from = head;
      for (let s = 0; s < k.path.length; s++) {
        const [a, b] = k.path[s];
        const node = b * cols + a;
        ctx!.globalAlpha = 0.42 * strength * (1 - s / k.path.length);
        ctx!.beginPath();
        ctx!.moveTo(from[0], from[1]);
        ctx!.lineTo(sx[node], sy[node]);
        ctx!.stroke();
        from = [sx[node], sy[node]];
      }
      ctx!.fillStyle = bright;
      ctx!.globalAlpha = 0.12 * strength;
      ctx!.fillRect(head[0] - 6, head[1] - 6, 12, 12);
      ctx!.globalAlpha = 0.75 * strength;
      ctx!.fillRect(head[0] - 2, head[1] - 2, 4, 4);
    }
    ctx!.globalAlpha = 1;
  }

  resize();
  addEventListener('resize', resize, { passive: true });
  addEventListener(
    'pointerdown',
    (e) => ripples.push({ x: e.clientX, y: e.clientY, t: performance.now(), power: 1.5 }),
    { passive: true }
  );

  let held = 0;
  onFrame((t, dt) => {
    held += dt;
    if (cost > 7 && (skip = !skip)) return;

    const began = performance.now();
    const y = scrollY;
    const at = (y * PARALLAX) / CELL;
    const whole = Math.floor(at);
    if (whole !== shift) {
      shiftRows(whole - shift);
      shift = whole;
    }
    const scrolled = Math.max(-90, Math.min(90, y - lastScroll));
    lastScroll = y;

    simulate(t, Math.min(held, 40), (at - whole) * CELL, scrolled);
    ctx.clearRect(0, 0, W, H);
    drawMesh();
    drawPackets(held);
    held = 0;
    cost += (performance.now() - began - cost) * 0.05;
  });

  canvas.style.opacity = '1';
}
