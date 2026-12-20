/**
 * Plays the episodes that are on screen, silently, and one with sound on request.
 * Nothing is downloaded until a tile is close to view.
 *
 * Known cost, measured in headless Chrome: once two or more videos play at the
 * same time, Chrome draws the whole page at their 30 fps until it is reloaded.
 * Pausing, unloading or removing them does not undo it. One at a time, as on a
 * phone, stays at 60.
 */
import { handheld, onFrame, pointer, reducedMotion, whenNear } from './ticker';

interface Tile {
  el: HTMLButtonElement;
  video: HTMLVideoElement;
  bar: HTMLElement;
  sound: HTMLElement;
  k: number; // position from the centre of the wall
  seen: boolean;
  lift: number;
  wrote: string;
}

export function initReels(): void {
  const stage = document.querySelector<HTMLElement>('[data-reels-stage]');
  if (!stage || !('IntersectionObserver' in window)) return;

  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const auto = !reducedMotion() && !saveData;
  const wide = matchMedia('(min-width: 901px)');

  const tiles: Tile[] = Array.from(stage.querySelectorAll<HTMLButtonElement>('[data-reel]')).map((el) => ({
    el,
    video: el.querySelector('video')!,
    bar: el.querySelector<HTMLElement>('[data-reel-bar]')!,
    sound: el.querySelector<HTMLElement>('[data-reel-sound]')!,
    k: Number(el.dataset.k),
    seen: false,
    lift: 0,
    wrote: '',
  }));
  whenNear(stage, () => tiles.forEach((t) => (t.video.poster = t.video.dataset.poster!)));

  let loud: Tile | null = null;
  let onStage = false;

  const load = (t: Tile) => {
    if (t.video.src) return;
    t.video.src = t.video.dataset.src!;
    const at = Number(t.el.dataset.at) || 0;
    t.video.addEventListener(
      'loadedmetadata',
      () => {
        if (t !== loud && at < t.video.duration) t.video.currentTime = at;
      },
      { once: true }
    );
  };

  /** The one place that decides what plays. */
  const sync = () => {
    stage.classList.toggle('has-sound', Boolean(loud));
    for (const t of tiles) {
      const on = t === loud;
      t.video.muted = !on;
      t.el.setAttribute('aria-pressed', String(on));
      t.sound.textContent = on ? 'Sound on' : handheld() ? 'Tap for sound' : 'Sound off';
      t.el.dataset.cursor = on ? 'Mute' : 'Listen';
      if (!on) t.bar.style.transform = '';
      if (on || (auto && t.seen && !loud)) {
        load(t);
        t.video.play().catch(() => {});
      } else t.video.pause();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const t = tiles.find((x) => x.el === e.target)!;
        // A phone shows one whole tile at a time and plays only that one.
        t.seen = e.intersectionRatio >= (wide.matches ? 0.2 : 0.75);
        if (!t.seen && t === loud) loud = null;
      }
      onStage = tiles.some((t) => t.seen);
      sync();
    },
    { threshold: [0, 0.2, 0.75] }
  );
  tiles.forEach((t) => {
    io.observe(t.el);
    t.el.addEventListener('click', () => {
      loud = loud === t ? null : t;
      if (loud) {
        load(t);
        t.video.currentTime = 0;
      }
      sync();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tiles.forEach((t) => t.video.pause());
    else sync();
  });

  let lean = 0;
  onFrame((_, dt) => {
    if (!onStage) return;
    const n = dt / 16.7;
    if (loud && loud.video.duration) {
      loud.bar.style.transform = `scaleX(${(loud.video.currentTime / loud.video.duration).toFixed(4)})`;
    }
    if (!auto) return;
    const aim = pointer.active ? pointer.x / innerWidth - 0.5 : 0;
    lean += (aim - lean) * Math.min(1, 0.07 * n);
    for (const t of tiles) {
      const up = t === loud || t.el.matches(':hover, :focus-visible') ? 1 : 0;
      t.lift += (up - t.lift) * Math.min(1, 0.14 * n);
      const next = wide.matches
        ? `translateY(${(Math.abs(t.k) * 12 - t.lift * 16).toFixed(1)}px) ` +
          `translateZ(${(t.lift * 70 - Math.abs(t.k) * 26).toFixed(1)}px) ` +
          `rotateY(${((-t.k * 8 + lean * 14) * (1 - t.lift)).toFixed(2)}deg)`
        : '';
      if (next === t.wrote) continue;
      t.wrote = next;
      t.el.style.transform = next;
    }
  });
}
