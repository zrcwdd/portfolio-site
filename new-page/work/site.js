{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches, wide = matchMedia('(min-width:960px)');
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t), out = (t) => 1 - Math.pow(1 - t, 4);

  /* ---------- one loop, asleep unless somebody asks for a frame ---------- */
  const jobs = new Set(); let looping = false, last = 0;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    for (const j of [...jobs]) if (j(dt, t) === false) jobs.delete(j);
    if (jobs.size) requestAnimationFrame(tick); else looping = false;
  };
  const wake = (j) => { jobs.add(j); if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(tick); } };
  // The browser's own curves, worked out here so nothing is handed to it to play.
  const curve = (a, b, c, d) => { const f = (p, q, t) => ((1 - 3 * q + 3 * p) * t + (3 * q - 6 * p)) * t * t + 3 * p * t; return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { const v = f(a, c, t); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return f(b, d, t); }; };
  const land = curve(0.22, 1, 0.36, 1), plain = curve(0.25, 0.1, 0.25, 1);
  // Numbers that go where they are told, on the one loop. A new order starts from wherever they are, and a turn back halfway takes only the time it had used.
  const same = (p, q) => p.every((v, i) => Math.abs(v - q[i]) < 1e-6);
  const mover = (start, sec, how, put) => {
    let v = [...start], a = v, b = v, home = v, t = 1, d = sec, lag = 0, part = 1;
    const run = (dt) => { if (lag > 0) { lag -= dt; return true; } if (t >= 1) return false; t = Math.min(1, t + dt / d); const k = how(t); v = b.map((g, i) => mix(a[i], g, k)); put(v); return t < 1; };
    return { at: () => v, to: (goal, s = sec, late = 0) => {
      if (same(goal, b)) return; const f = how(t);
      if (t < 1 && same(goal, home)) { part = Math.abs(f * part + 1 - part); home = b; } else { part = 1; home = v; }
      a = v; b = goal; d = Math.max(0.001, s * part); lag = late; t = 0; put(v); wake(run);
    } };
  };
  // A row that slides to a place. It keeps the speed the hand gave it and slows into place; the hand or the wheel takes it back at once.
  const rows = new Map(), roll = (tr, left, speed = 0) => {
    if (!rows.has(tr)) {
      const W = 10; let on = false, a = 0, b = 0, v = 0, t = 0; const end = () => { if (on) { on = tr.rolling = false; tr.drift = 0; tr.style.scrollSnapType = ''; tr.moved?.(); } };
      // Browsers keep a row on whole pixels. `drift` is the rest, for whoever draws what is in it.
      const put = (x) => { const w = tr.moved ? Math.round(x) : x; tr.drift = w - x; tr.scrollLeft = w; tr.moved?.(); };
      const run = (dt) => { if (!on) return false; t += dt; const x = b + (a + v * t) * Math.exp(-W * t); if (t > 0.25 && Math.abs(x - b) < 0.3) { put(b); end(); return false; } put(x); return true; };
      for (const n of ['wheel', 'pointerdown', 'touchstart']) tr.addEventListener(n, end, { capture: true, passive: true });
      rows.set(tr, (x, s) => { b = Math.round(clamp(x, 0, tr.scrollWidth - tr.clientWidth)); a = tr.scrollLeft - (tr.drift || 0) - b; t = 0; const top = Math.abs(a) * W; v = clamp(s, -top, top) + W * a; on = tr.rolling = true; tr.style.scrollSnapType = 'none'; if (Math.abs(a) < 0.5) end(); else wake(run); });
    }
    if (left !== undefined) rows.get(tr)(left, speed);
  };
  self.work = { $, $$, still, wide, clamp, mix, smooth, out, wake, curve, land, plain, mover, roll, hooks: {} };
  /* ---------- the MailTrace tile: a message goes up through four gates. The third stays shut until the frame finds it ---------- */
  self.work.mail = (tile) => {
    const box = $('.mg', tile), gates = $$('u', box), env = $('i', box), at = gates.map((_, k) => (12 + 24 * k) / 118), snag = 2; let y = 0, near = 0.12, t = 0, on = false, back = 0;
    // On the wide screen the halves of a gate and the white frame move on the loop too.
    const own = wide.matches && !still, halves = own && gates.map((g) => mover([0], 0.4, land, ([k]) => g.style.setProperty('--g', k.toFixed(4)))), ring = $('b', box), grow = own && mover([1.18], 0.5, land, ([k]) => { ring.style.transform = `scale(${k.toFixed(4)})`; });
    const frame = (v) => { box.classList.toggle('mgf', v); if (own) grow.to([v ? 1 : 1.18]); };
    const put = (v, auto) => { y = v; box.style.setProperty('--y', v.toFixed(4)); gates.forEach((g, k) => { const open = v > at[k] - near - 0.02 && !(auto && k === snag && t < 2.3); g.classList.toggle('mgo', open); if (own) halves[k].to([open ? 1 : 0]); }); };
    const look = () => { near = Math.min(0.17, (env.firstElementChild.getBoundingClientRect().height * 0.75 + 4) / ((box.clientHeight || 200) * 1.18)); };
    const ride = (dt) => { if (!on) return false; t += dt; const stop = at[snag] - near; put(t < 1.35 ? stop * smooth(t / 1.35) : t < 2.4 ? stop : mix(stop, 1, smooth(clamp((t - 2.4) / 0.62))), true); gates[snag].classList.toggle('mgs', t > 1.3 && t < 2.3); frame(t > 1.5 && t < 2.35); return t < 3.03; };
    const drop = () => { on = false; gates[snag].classList.remove('mgs'); frame(false); };
    return {
      run: () => { clearTimeout(back); look(); env.style.opacity = ''; t = 0; on = true; put(0, true); wake(ride); },
      to: (v) => { clearTimeout(back); if (on) drop(); look(); env.style.opacity = ''; put(clamp(v)); },
      rest: () => { drop(); if (y < 0.004) return; env.style.opacity = 0; clearTimeout(back); back = setTimeout(() => { put(0); env.style.opacity = ''; }, 340); },
      show: () => { look(); t = 0; put(at[snag] - near, true); gates[snag].classList.add('mgs'); frame(true); },
    };
  };
  const onView = (el, fn, opt) => new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting, e)), opt).observe(el);

  /* ---------- a video keeps its own picture on top until it is really playing: no black card while it loads ---------- */
  const hold = (v) => {
    const im = new Image(); im.className = 'hold'; im.alt = ''; im.decoding = 'async'; im.draggable = false; im.src = v.getAttribute('poster'); v.after(im);
    const sure = () => !v.paused && !v.seeking && v.readyState > 1; let from = null;
    const lift = () => { im.classList.add('gone'); v.removeEventListener('timeupdate', moved); };
    const frame = () => { if (sure()) lift(); else v.requestVideoFrameCallback(frame); };
    const moved = () => { if (!sure()) return; if (from === null) from = v.currentTime; else if (Math.abs(v.currentTime - from) > 0.03) lift(); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame); else v.addEventListener('timeupdate', moved);
  };
  $$('.reel video, .f-reel video').forEach(hold);

  /* ---------- pictures are fetched early and unpacked before they come into view, so none of them shows up late ---------- */
  const ready = (im) => { if (!im.getClientRects().length) return; im.loading = 'eager'; im.decoding = 'sync'; im.decode?.().catch(() => {}); };
  $$('.scr img').forEach(ready);
  const rest = () => $$('img').forEach(ready); if (document.readyState === 'complete') rest(); else addEventListener('load', rest);
  for (const el of $$('.scr, .film, .seam, .cmp, .yard, .reels')) new IntersectionObserver((es) => es.forEach((e) => { el.classList.toggle('close', e.isIntersecting); if (e.isIntersecting) $$('img', el).forEach(ready); }), { rootMargin: '150% 0px' }).observe(el);

  /* ---------- the headline: a border walks over it by itself, one word at a time, about two seconds each, and shows how it is drawn ---------- */
  {
    const asm = $('[data-asm]'), under = $('.s2', asm), w = $$('s', under), stops = [0, 1, 2, 3, 4, 5], lens = document.createElement('i');
    lens.className = 'lens sh'; lens.setAttribute('aria-hidden', 'true'); asm.append(lens);
    const box = { x: 0, y: 0, w: 0, t: 0 }, aim = { ...box }; let was = { ...box }, gone = 1, n = still ? 3 : 0, timer = 0, on = false, depth = 1, drop = false;
    // Where the letters of each word really are, in thousandths of their size, from the drawn outlines: left, right, top, bottom. The border keeps 0.05 of the size around them, and around the solid sides below and to the right.
    const INK = [[54, 4016, 279, 1021], [75, 1851, 290, 1017], [50, 896, 348, 1017], [55, 930, 290, 1005], [22, 1908, 461, 1155], [75, 2792, 295, 1017]];
    const put = () => { for (const k of ['x', 'y', 'w', 't']) asm.style.setProperty('--' + k, box[k].toFixed(1)); asm.style.setProperty('--dp', depth.toFixed(3)); };
    /* 0.85 s from word to word, slow at both ends; on the wide screen it goes left before it goes down, so it never passes over the buttons; the sides fold in as it leaves and grow back as it lands */
    const glide = (dt) => {
      gone = Math.min(1, gone + dt / 0.85); const f = gone < 0.5 ? 4 * gone ** 3 : 1 - (2 - 2 * gone) ** 3 / 2;
      for (const k of ['x', 'y', 'w', 't']) box[k] = was[k] + (aim[k] - was[k]) * (k === 'y' && drop ? f ** 3 : f);
      depth = gone < 0.4 ? 1 - gone / 0.4 : gone < 0.6 ? 0 : 1 - (1 - (gone - 0.6) / 0.4) ** 2; put(); return gone < 1;
    };
    const look = (jump) => {
      const a = under.getBoundingClientRect(), r = w[stops[n]].getBoundingClientRect(), [l, e, t, b] = INK[stops[n]].map((v) => v / 1000), z = parseFloat(getComputedStyle(under.firstElementChild).fontSize); if (r.right <= r.left || !z) return;
      asm.style.setProperty('--low', (z * 0.35).toFixed(1)); Object.assign(aim, { x: r.left - a.left + (l - 0.05) * z, y: r.top - a.top + (t - 0.05) * z, w: (e - l + 0.158) * z, t: (b - t + 0.178) * z });
      if (jump || still) { depth = gone = 1; Object.assign(box, aim); put(); } else { was = { ...box }; gone = 0; drop = wide.matches && aim.y - was.y > z * 0.3; wake(glide); }
    };
    const next = () => { clearTimeout(timer); if (!on || still) return; timer = setTimeout(() => { n = (n + 1) % stops.length; look(); next(); }, 2600); };
    look(true); document.fonts?.ready.then(() => look(true)); addEventListener('resize', () => look(true));
    onView(asm, (v) => { on = v; if (v) next(); else clearTimeout(timer); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else next(); });
  }

  /* ---------- the building tile: one slow crane, on a clock of its own. It stacks containers into a page, then rearranges it into the next one, and never starts over ---------- */
  const yard = (() => {
    const tile = $('.f-cells'), el = $('[data-yd]', tile), trolley = $('[data-yd-trolley]', el), rope = $('[data-yd-rope]', el), hook = $('[data-yd-hook]', el), TOP = 76;
    const plan = {"p":[["foot",6,17.56,104.4,8.0,116.8,142],["c1",2,16.9,33.5,16.5,6,116],["c2",2,16.9,33.5,16.5,41,116],["c3",2,16.9,33.5,16.5,76,116],["head",4,17.2,68.2,16.5,264.6,107],["pic",2,17,33.6,16.5,228.6,107],["bar",6,17.56,104.4,8.0,228,124.5]],"pages":[{"foot":[116.8,142],"c1":[116.8,124],"c2":[152.3,124],"c3":[187.8,124],"head":[116.8,106],"pic":[187.7,106],"bar":[116.8,96.5]},{"foot":[116.8,142],"c1":[116.8,124],"c2":[152.3,124],"c3":[187.8,124],"head":[153.1,106],"pic":[116.8,106],"bar":[116.8,96.5]},{"foot":[116.8,142],"c1":[116.8,106],"c2":[152.3,106],"c3":[187.8,106],"head":[116.8,124],"pic":[187.7,124],"bar":[116.8,96.5]}],"mango":[[157.4,90.69],[166.92,90.69],[176.44,90.69],[185.95,90.69],[157.4,95.42],[166.92,95.42],[176.44,95.42],[185.95,95.42],[147.89,100.15],[157.4,100.15],[166.92,100.15],[176.44,100.15],[185.95,100.15],[195.47,100.15],[147.89,104.88],[157.4,104.88],[166.92,104.88],[176.44,104.88],[185.95,104.88],[195.47,104.88],[147.89,109.61],[157.4,109.61],[166.92,109.61],[176.44,109.61],[185.95,109.61],[195.47,109.61],[147.89,114.34],[157.4,114.34],[166.92,114.34],[176.44,114.34],[185.95,114.34],[195.47,114.34],[147.89,119.07],[157.4,119.07],[166.92,119.07],[176.44,119.07],[185.95,119.07],[147.89,123.8],[157.4,123.8],[166.92,123.8],[176.44,123.8],[147.89,128.53],[157.4,128.53],[166.92,128.53],[176.44,128.53],[138.38,133.26],[147.89,133.26],[157.4,133.26],[166.92,133.26],[176.44,133.26],[138.38,137.99],[147.89,137.99],[157.4,137.99],[166.92,137.99],[138.38,142.72],[147.89,142.72],[157.4,142.72],[166.92,142.72],[147.89,147.45],[157.4,147.45]],"k":0.55}, units = $$('.yd-u', el).map((g) => { const [x, y] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number); return { g, x, y, s: 1 }; });
    const put = (u, x, y, s = 1) => { u.x = x; u.y = y; u.s = s; u.g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})` + (s === 1 ? '' : ` scale(${s.toFixed(3)})`)); };
    const part = {}; plan.p.forEach(([n, cols, gap, w, h, hx, hy]) => { part[n] = { n, cols, gap, w, h, hx, hy, x: plan.pages[0][n][0], y: plan.pages[0][n][1], u: units.filter((u) => u.g.dataset.ydIn === n), t: $(`[data-yd-t="${n}"]`, el) }; });
    const set = (p, x, y) => { p.x = x; p.y = y; p.u.forEach((u, i) => put(u, x + p.gap * (i % p.cols), y + 8.5 * Math.floor(i / p.cols))); p.t.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`); };
    let cx = 169, cy = TOP; const crane = (x, y) => { cx = x; cy = y; const v = (y - 2.2).toFixed(2); trolley.setAttribute('transform', `translate(${(x - 10.8).toFixed(2)} 0)`); hook.setAttribute('transform', `translate(0 ${v})`); rope.setAttribute('d', `M3.4 44V${v}M18.2 44V${v}`); };
    // From one page to the next: take off everything above the lowest row that changes, top first, then build up again, bottom first.
    const route = (from, to) => {
      const names = Object.keys(to), moved = names.filter((n) => Math.abs(part[n].x - to[n][0]) + Math.abs(part[n].y - to[n][1]) > 0.5), low = Math.max(...moved.map((n) => Math.max(from[n][1], to[n][1]))), lift = names.filter((n) => to[n][1] <= low && n !== 'foot');
      const off = lift.filter((n) => Math.abs(part[n].x - part[n].hx) + Math.abs(part[n].y - part[n].hy) > 0.5).sort((a, b) => from[a][1] - from[b][1]).map((n) => [n, part[n].hx, part[n].hy]);
      return off.concat(lift.sort((a, b) => to[b][1] - to[a][1] || to[a][0] - to[b][0]).map((n) => [n, ...to[n]]));
    };
    const GO = 1.2, CARRY = 1.9, STAND = 3.6;
    let page = 0, todo = [], move = null, rest = 0, live = false, held = 0, over = false, egg = null, eggs = 0;
    const work = (dt) => {
      if (rest > 0) { rest -= dt; return; }
      if (!move) {
        if (!todo.length) { const from = plan.pages[page]; page = (page + 1) % plan.pages.length; todo = route(from, plan.pages[page]); }
        const [n, x, y] = todo.shift(), p = part[n]; move = { p, x, y, x0: p.x, y0: p.y, cx, cy, t: 0 }; el.classList.remove('yd-done');
      }
      const m = move, p = m.p; m.t += dt;
      if (m.t < GO) { const f = m.t / GO; crane(mix(m.cx, m.x0 + p.w / 2, smooth(clamp((f - 0.12) / 0.7))), f < 0.45 ? mix(m.cy, TOP, smooth(f / 0.45)) : mix(TOP, m.y0, smooth((f - 0.45) / 0.55))); return; }
      const f = clamp((m.t - GO) / CARRY), y = f < 0.3 ? mix(m.y0, TOP, smooth(f / 0.3)) : f < 0.7 ? TOP : mix(TOP, m.y, smooth((f - 0.7) / 0.3)), x = mix(m.x0, m.x, smooth(clamp((f - 0.2) / 0.6)));
      set(p, x, y); crane(x + p.w / 2, y);
      if (f >= 1) { move = null; if (!todo.length) { el.classList.add('yd-done'); rest = STAND; } }
    };
    // Whoever stays on it long enough sees every container gather into the mango, and go back to where it was.
    const IN = 2.4, STAY = 3.2, OUT = 2.2;
    const hatch = () => {
      const by = (a, b) => a.x - b.x || a.y - b.y, spots = plan.mango.map(([x, y]) => ({ x, y })).sort(by), list = units.slice().sort(by);
      egg = { t: 0, list: list.map((u, i) => ({ u, x: u.x, y: u.y, to: spots[i], d: (i % 9) * 0.06 })), done: el.classList.contains('yd-done') }; el.classList.remove('yd-done'); el.classList.add('yd-egg'); eggs++;
    };
    const ripen = (dt) => {
      const e = egg; e.t += dt; const back = e.t > IN + STAY; el.classList.toggle('yd-ripe', e.t > IN - 0.1 && e.t < IN + STAY - 0.6);
      if (e.t < IN || back) for (const { u, x, y, to, d } of e.list) { const f = smooth(clamp(back ? 1 - (e.t - IN - STAY - d) / (OUT - 0.5) : (e.t - d) / (IN - 0.5))); put(u, mix(x, to.x, f), mix(y, to.y, f) - Math.sin(f * Math.PI) * 9, mix(1, plan.k, f)); }
      if (back) el.classList.remove('yd-egg');
      if (e.t > IN + STAY + OUT) { e.list.forEach(({ u, x, y }) => put(u, x, y)); if (e.done) el.classList.add('yd-done'); egg = null; held = 0; }
    };
    const step = (dt) => {
      if (!live) return false; if (egg) { ripen(dt); return true; } if (over) held += dt;
      // fifteen seconds and a finished page, or eighteen wherever the crane has got to
      if ((held >= 58 && !move && !todo.length) || (held >= 59 && !move)) { hatch(); return true; }
      work(dt); return true;
    };
    if (!still) {
      for (const n of ['bar', 'head', 'pic']) set(part[n], part[n].hx, part[n].hy);
      todo = ['head', 'pic', 'bar'].map((n) => [n, ...plan.pages[0][n]]); el.classList.remove('yd-done'); crane(cx, TOP);
      onView(tile, (v) => { live = v; if (v) wake(step); else { over = false; held = 0; } });
      // a mouse resting on it, or a finger kept on it. A long press is not a tap, so it never follows the link or opens the phone's menu.
      let finger = 0, long = false; const end = () => { over = false; if (!egg) held = 0; };
      tile.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') over = true; }); tile.addEventListener('pointerleave', () => { end(); finger = 0; });
      tile.addEventListener('pointerdown', (e) => { long = false; if (e.pointerType === 'touch') { over = true; held = 0; finger = performance.now(); } });
      tile.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') { long = finger > 0 && performance.now() - finger > 600; finger = 0; end(); } }); tile.addEventListener('pointercancel', () => { finger = 0; end(); });
      tile.addEventListener('contextmenu', (e) => { if (finger || e.pointerType === 'touch') e.preventDefault(); });
      tile.addEventListener('click', (e) => { if (long) { long = false; e.preventDefault(); e.stopPropagation(); } }, true);
    }
    return { part, units, state: () => ({ page, left: todo.length, held, egg: !!egg, eggs }) };
  })();
  self.work.yard = yard;

  /* ---------- the wire: a packet runs down it as you read, and what it reaches switches on ---------- */
  const trunk = $('[data-trunk]'), wire = $('i', trunk), packet = $('b', trunk), main = $('main'), heads = $$('.hd'), stops = [...heads, ...$$('[data-on]')];
  const run = { top: 0, len: 1, at: 0, goal: 0, y: [] };
  // Everything is switched on from the start: nothing waits in the dark until it is reached.
  stops.forEach((el) => el.classList.add('lit', 'on')); run.done = true;
  const survey = () => {
    const m = main.getBoundingClientRect().top, a = $('#work').getBoundingClientRect(), z = $('[data-submit]').getBoundingClientRect();
    run.top = a.top - m - 40; run.len = Math.max(1, z.bottom - m - run.top);
    trunk.style.top = run.top + 'px'; trunk.style.height = run.len + 'px';
    run.y = stops.map((el) => { const r = el.getBoundingClientRect(); return r.top - m - run.top + (el.classList.contains('hd') ? r.height / 2 : Math.min(r.height * 0.28, 160)); });
    run.main = m + scrollY; if (wide.matches) { spots(); self.work.hooks.survey?.(); }
  };
  const reach = () => { stops.forEach((el, i) => { if (run.y[i] <= run.at && !el.classList.contains('lit')) { el.classList.add('lit', 'on'); el.classList.remove('off'); el.dispatchEvent(new Event('live')); } }); };
  const flow = (dt) => {
    const d = run.goal - run.at; run.at += still ? d : d * (1 - Math.pow(0.0012, dt)); if (Math.abs(run.goal - run.at) < 0.4) run.at = run.goal;
    if (!wide.matches) wire.style.transform = `scaleY(${(run.at / run.len).toFixed(6)})`; if (!wide.matches) packet.style.transform = `translate3d(0,${run.at.toFixed(1)}px,0)`;
    reach(); if (wide.matches && run.y[run.y.length - 1] !== undefined && stops.every((el) => el.classList.contains('lit'))) run.done = true; return !run.done && run.at !== run.goal;
  };
  const lead = () => { if (run.done) return; const g = clamp(scrollY + innerHeight * 0.66 - run.main - run.top, 0, run.len); if (Math.abs(g - run.goal) > 0.3) { run.goal = g; wake(flow); } };

  /* ---------- seams: a finger or the arrow keys move the edge ---------- */
  for (const w of $$('[data-wipe]')) {
    const grip = $('.grip', w), pct = w.dataset.kind === 'seam' ? $('[data-pct]') : null, name = w.dataset.first; let p = 50, touched = false, told = -1;
    const over = $(':scope > .over', w), edge = wide.matches ? w.insertBefore(document.createElement('i'), grip) : null; if (edge) { edge.className = 'edge'; edge.setAttribute('aria-hidden', 'true'); }
    const set = (v) => { p = clamp(v, 0, 100); if (edge) { over.style.clipPath = `inset(0 0 0 ${p.toFixed(3)}%)`; edge.style.left = grip.style.left = p.toFixed(3) + '%'; } else w.style.setProperty('--p', p + '%'); const n = Math.round(p); if (n === told) return; told = n; grip.setAttribute('aria-valuenow', n); if (name) grip.setAttribute('aria-valuetext', `${n}% ${name}`); if (pct) pct.textContent = `seam ${n}%`; };
    let start = null, sx = 0, sy = 0;
    const move = (e) => { const r = w.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
    const calm = w.classList.contains('cmp') && !wide.matches;
    w.addEventListener('pointerdown', (e) => { if (calm && !e.target.closest('.grip')) return; touched = true; start = e.pointerId; sx = e.clientX; sy = e.clientY; if (e.pointerType === 'mouse' || e.target.closest('.grip')) { w.setPointerCapture(start); w.classList.add('held'); if (!e.target.closest('.grip')) move(e); } });
    w.addEventListener('pointermove', (e) => { if (start === e.pointerId) { if (!w.classList.contains('held')) { const dx = Math.abs(e.clientX - sx), dy = Math.abs(e.clientY - sy); if (dx < 7 || dx < dy) return; w.classList.add('held'); w.setPointerCapture(start); } move(e); } });
    const end = () => { start = null; w.classList.remove('held'); };
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end);
    grip.addEventListener('keydown', (e) => { const s = e.shiftKey ? 10 : 2, k = { ArrowLeft: -s, ArrowDown: -s, ArrowRight: s, ArrowUp: s, Home: -100, End: 100 }[e.key]; if (k) { touched = true; set(p + k); e.preventDefault(); } });
    // One slow pass on arrival shows both sides, then it rests in the middle.
    if (!still && !calm) { set(92); new IntersectionObserver((es, o) => { if (!es.some((e) => e.isIntersecting)) return; o.disconnect(); let t = 0; wake((dt) => { if (touched) return false; t += dt / 1.9; const q = clamp(t); set(92 - 74 * Math.sin(q * Math.PI * 0.5) ** 2 + 32 * clamp((q - 0.55) / 0.45) ** 2 * (3 - 2 * clamp((q - 0.55) / 0.45))); return q < 1; }); }, { threshold: wide.matches && w.classList.contains('cmp') ? 0.25 : 0.45 }).observe(w); }
  }
  /* both languages share row heights, so every line meets across the seam */
  const seam = $('.seam'), level = () => {
    for (const s of ['.s-h1', '.s-sub', '.s-cards']) { const a = $$(s, seam); a.forEach((x) => x.style.minHeight = ''); const h = Math.max(...a.map((x) => x.offsetHeight)); a.forEach((x) => x.style.minHeight = h + 'px'); }
  };
  let sw = 0; new ResizeObserver(() => { if (seam.clientWidth !== sw) { sw = seam.clientWidth; level(); } }).observe(seam);
  document.fonts?.ready.then(level);

  /* ---------- the Sahal line: each vehicle travels to its place, once ---------- */
  {
    const j = $('[data-journey]'), svg = $('svg', j), path = $('[data-jm-path]', j), clipL = $('[data-jm-line]', j), clipB = $('[data-jm-bar]', j), desc = $('[data-jm-desc]', j), rep = $('[data-replay]'), words = $$('.jm__word path', j);
    const V = [['plane', 364.77, 125.33, 0.8, 3.5], ['vessel', 204.5, 152.5, 1.6, 3.7], ['truck', 30, 143.5, 2.5, 3.9]].map(([n, x, y, a, b]) => ({ el: $(`[data-vehicle="${n}"]`, j), x, y, a, b }));
    let len = 0; try { len = path.getTotalLength(); } catch {}
    if (!still && len) {
      const P = (s) => { const c = path.getPointAtLength(clamp(s, 0, len)), a = path.getPointAtLength(clamp(s - 0.6, 0, len - 1.2)), b = path.getPointAtLength(clamp(s + 0.6, 1.2, len)), h = Math.atan2(b.y - a.y, b.x - a.x), past = s > len ? s - len : Math.min(0, s); return [c.x + Math.cos(h) * past, c.y + Math.sin(h) * past, h]; };
      for (const v of V) { let lo = 0, hi = len + 60; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (P(m)[0] < v.x) lo = m; else hi = m; } v.s = lo; v.r = P(lo); }
      const io = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, part = (t, a, b) => clamp((t - a) / (b - a));
      const open = (r, k) => { const x = +r.getAttribute('x'); if (k >= 1) r.removeAttribute('transform'); else r.setAttribute('transform', `translate(${x * (1 - k)} 0) scale(${Math.max(k, 1e-4)} 1)`); };
      const draw = (t) => {
        words.forEach((w, i) => { const k = 1 - Math.pow(1 - part(t, i * 0.09, i * 0.09 + 0.6), 3); if (k < 1) w.setAttribute('transform', `translate(0 ${(1 - k) * 18})`); else w.removeAttribute('transform'); w.style.opacity = k < 1 ? k : ''; });
        open(clipB, io(part(t, 0.45, 1.2))); open(clipL, io(part(t, 0.7, 2.6))); desc.style.opacity = part(t, 2.9, 3.6);
        for (const v of V) { const k = part(t, v.a, v.b); v.el.style.opacity = clamp(k / 0.1); if (k >= 1) { v.el.removeAttribute('transform'); continue; } const [x, y, h] = P(-34 + (v.s + 34) * io(k)); v.el.setAttribute('transform', `translate(${x - v.r[0]} ${y - v.r[1]}) rotate(${(h - v.r[2]) * 180 / Math.PI} ${v.x} ${v.y})`); }
      };
      let t = 0; const run = (dt) => { t += dt; draw(t); if (t >= 4) { rep.hidden = false; return false; } };
      // It starts from its first frame, so it never shows whole and then blinks out to begin.
      draw(0); new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); t = 0; wake(run); } }, { threshold: 0.15 }).observe(j);
      rep.addEventListener('click', () => { t = 0; wake(run); });
    }
  }

  /* ---------- MailTrace: a message meets four gates. One stays shut, the frame finds it, it opens, the message goes through ---------- */
  {
    const tr = $('[data-trace]'), gates = $$('.gate', tr), order = [2, 1, 3, 0], put = (k, v) => tr.style.setProperty(k, v); let live = false, busy = false, trip = 0;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clear = () => { gates.forEach((g) => g.classList.remove('gopen', 'gshut')); tr.classList.remove('found', 'got'); };
    const ride = async () => {
      if (busy) return; busy = true;
      while (live && !document.hidden) {
        const bad = order[trip++ % order.length]; tr.classList.add('fade'); await wait(420); clear(); put('--at', 0); put('--look', bad + 1); await wait(60); tr.classList.remove('fade'); await wait(900);
        for (let i = 0; i < 4; i++) {
          put('--at', i + 0.52); await wait(620);
          if (i === bad) { gates[i].classList.add('gshut'); await wait(900); tr.classList.add('found'); await wait(1900); gates[i].classList.remove('gshut'); }
          gates[i].classList.add('gopen'); await wait(i === bad ? 700 : 260); tr.classList.remove('found');
        }
        put('--at', 5); await wait(640); tr.classList.add('got'); await wait(3600);
      }
      busy = false;
    };
    if (still) { gates.forEach((g) => g.classList.add('gopen')); put('--at', 5); tr.classList.add('got'); }
    else if (!wide.matches) { onView(tr, (v) => { live = v; if (v) ride(); }, { threshold: 0.35 }); document.addEventListener('visibilitychange', () => { if (!document.hidden && live) ride(); }); }
  }

  /* ---------- the process strip ---------- */
  {
    const f = $('[data-film]'), tr = $('.track', f), figs = $$('figure', f), now = $('[data-now]'), prev = $('[data-prev]'), next = $('[data-next]'); let i = 0;
    const x = (n) => figs[n].offsetLeft - figs[0].offsetLeft;
    const sync = () => { const end = tr.scrollLeft >= tr.scrollWidth - tr.clientWidth - 4; i = end ? figs.length - 1 : figs.reduce((b, _, n) => Math.abs(x(n) - tr.scrollLeft) < Math.abs(x(b) - tr.scrollLeft) ? n : b, 0); now.textContent = '0' + (i + 1); prev.disabled = i === 0; next.disabled = i === figs.length - 1; };
    const go = (n) => { const left = x(clamp(n, 0, figs.length - 1)); if (wide.matches && !still) roll(tr, left); else tr.scrollTo({ left, behavior: still ? 'auto' : 'smooth' }); };
    prev.addEventListener('click', () => go(i - 1)); next.addEventListener('click', () => go(i + 1)); tr.addEventListener('scroll', sync, { passive: true });
    tr.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(i + (e.key === 'ArrowRight' ? 1 : -1)); } }); sync();
  }

  /* ---------- sahalgs.com: four still moments. The visitor moves through them, and the dial turns day into night ---------- */
  const scr = $('[data-scr]'), dial = $('#daynight'), views = $$('.view', scr);
  const dusk = (v) => { dial.value = v; views.forEach((w) => w.style.setProperty('--p', 100 - v + '%')); };
  dial.addEventListener('input', () => dusk(+dial.value)); dusk(40);
  {
    const tr = $('[data-mot]'), mos = $$('[data-mo]', tr), now = $('[data-monow]'), prev = $('[data-moprev]'), next = $('[data-monext]'); let i = 0, aim = 0, half = 0, gap = 1, mids = [];
    const gauge = () => { half = tr.clientWidth / 2; mids = mos.map((m) => m.offsetLeft + m.offsetWidth / 2 - tr.offsetLeft); gap = Math.max(1, mids[1] - mids[0]); };
    // Every screen is fully lit all the time. Only its size follows the swipe, frame by frame, from where the row stands.
    const pose = () => { const d = tr.drift || 0, c = tr.scrollLeft - d + half; mos.forEach((m, n) => { m.style.transform = `translateX(${d.toFixed(3)}px) scale(${mix(1, 0.93, smooth(clamp(Math.abs(mids[n] - c) / gap))).toFixed(5)})`; }); };
    let calm = 0, at = -1; const follow = () => { if (tr.rolling) return false; const x = tr.scrollLeft; calm = x === at ? calm + 1 : 0; at = x; pose(); return calm < 8; };
    const sync = () => { const c = tr.scrollLeft + half; i = mos.reduce((b, _, n) => Math.abs(mids[n] - c) < Math.abs(mids[b] - c) ? n : b, 0); now.textContent = '0' + (i + 1); prev.disabled = i === 0; next.disabled = i === mos.length - 1; mos.forEach((m, n) => m.classList.toggle('here', n === i)); };
    const go = (n, v = 0) => { aim = n = clamp(n, 0, mos.length - 1); const left = mids[n] - half; if (still) tr.scrollTo({ left, behavior: 'auto' }); else roll(tr, left, v); }, from = () => tr.rolling ? aim : i;
    const fit = () => { gauge(); sync(); if (!still) pose(); };
    prev.addEventListener('click', () => go(from() - 1)); next.addEventListener('click', () => go(from() + 1)); tr.addEventListener('scroll', () => { sync(); if (!still && !tr.rolling) { calm = 0; wake(follow); } }, { passive: true });
    tr.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(from() + (e.key === 'ArrowRight' ? 1 : -1)); } }); fit(); if (!still) { tr.moved = pose; roll(tr); } new ResizeObserver(fit).observe(tr);
    // A mouse can take hold of the picture and pull. It follows the hand exactly, and let go it carries on at the speed the hand had.
    let sx = null, sl = 0, si = 0, trail = []; tr.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { sx = e.clientX; sl = tr.scrollLeft; si = i; trail = [[e.timeStamp, sx]]; tr.setPointerCapture(e.pointerId); tr.style.scrollSnapType = 'none'; } });
    tr.addEventListener('pointermove', (e) => { if (sx === null) return; tr.scrollLeft = sl + sx - e.clientX; trail.push([e.timeStamp, e.clientX]); while (trail.length > 2 && e.timeStamp - trail[0][0] > 90) trail.shift(); });
    const drop = (e) => { if (sx === null) return; const d = sx - e.clientX, [t0, x0] = trail[0], age = e.timeStamp - t0, v = age > 0 && age < 200 ? (x0 - e.clientX) / age * 1000 : 0; sx = null; if (Math.abs(d) < 5) { const n = mos.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-mo]')); if (n > -1 && n !== i) return void go(n); }
      go(i !== si ? i : Math.abs(d) > 60 ? si + Math.sign(d) : si, v); if (still) tr.style.scrollSnapType = ''; };
    tr.addEventListener('pointerup', drop); tr.addEventListener('pointercancel', drop); addEventListener('dragstart', (e) => { if (e.target.closest?.('[data-mot]')) e.preventDefault(); });
  }

  /* ---------- reels: the one in front plays, silently, until you ask for sound ---------- */
  {
    const box = $('[data-reels]'), ts = $$('.reel', box).map((el) => ({ el, v: $('video', el), s: $('[data-snd]', el), b: $('.rb', el), k: 0 })); let loud = null, live = null, hover = null;
    const label = () => ts.forEach((t) => { const on = t === loud; t.el.setAttribute('aria-pressed', on); t.s.textContent = on ? 'Sound on' : matchMedia('(hover:none)').matches ? 'Tap for sound' : 'Sound off'; });
    const play = (t) => {
      if (live && live !== t) { live.v.pause(); live.v.muted = true; live.b.style.transform = ''; }
      live = t; if (!t) return;
      if (!t.v.src) { t.v.src = t.v.dataset.src; t.v.addEventListener('loadedmetadata', () => { if (t !== loud) t.v.currentTime = Math.min(+t.el.dataset.at, t.v.duration - 1); }, { once: true }); }
      t.v.muted = t !== loud; t.v.play().catch(() => {}); wake(bar);
    };
    const bar = () => { if (!live || live.v.paused && live.v.readyState > 2) return false; if (live.v.duration) live.b.style.transform = `scaleX(${live.v.currentTime / live.v.duration})`; };
    const pick = () => { if (box.matches('.shut,.dealing')) return; if (loud) return play(loud); if (still) return; const seen = ts.filter((t) => t.k > 0.7); if (!seen.length) return play(null); const c = innerWidth / 2; play(hover && seen.includes(hover) ? hover : seen.reduce((a, t) => { const d = (x) => { const r = x.el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - c); }; return d(t) < d(a) ? t : a; })); };
    const io = new IntersectionObserver((es) => { es.forEach((e) => { const t = ts.find((x) => x.el === e.target); t.k = e.intersectionRatio; if (t === loud && t.k < 0.3) { loud = null; label(); } }); pick(); }, { threshold: [0, 0.3, 0.72, 0.98] });
    ts.forEach((t) => { io.observe(t.el); t.el.addEventListener('click', () => { loud = loud === t ? null : t; if (loud && t.v.readyState) t.v.currentTime = 0; label(); pick(); }); t.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = t; pick(); } }); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) ts.forEach((t) => t.v.pause()); else pick(); }); box.addEventListener('dealt', pick); label();
  }

  /* ---------- a link inside the page: once the scroll has stopped, look whether it stands where it should, and finish the last bit if something moved ---------- */
  {
    let to = null, calm = 0, was = -1, tries = 0; const leave = () => { to = null; };
    const keep = () => {
      if (!to) return false; const y = scrollY; calm = Math.abs(y - was) < 0.5 ? calm + 1 : 0; was = y; if (calm < 12) return true;
      const off = to.getBoundingClientRect().top - 24, low = y + innerHeight >= root.scrollHeight - 2;
      if (Math.abs(off) > 3 && tries < 3 && !(low && off > 0)) { tries++; calm = 0; scrollTo({ top: y + off, behavior: still ? 'auto' : 'smooth' }); return true; }
      return calm < 90;
    };
    for (const n of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(n, leave, { capture: true, passive: true });
    document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return; to = document.getElementById(a.hash.slice(1)); calm = tries = 0; was = -1; if (to) wake(keep); });
  }

  /* ---------- the bar at the foot ---------- */
  const vp = $('[data-vp]'), ch = $$('[data-ch]').map((a) => ({ i: $('i', a), a, el: document.getElementById(a.dataset.ch) })), size = () => { vp.textContent = `${innerWidth} × ${innerHeight}`; };
  let queued = false, marks = null, foot = 0;
  function spots() { const y = scrollY; marks = ch.map((c) => c.el.getBoundingClientRect().top + y); foot = $('#contact').getBoundingClientRect().top + y; }
  const pass = () => {
    queued = false; const mid = innerHeight * 0.5, tops = marks ? marks.map((t) => t - scrollY) : ch.map((c) => c.el.getBoundingClientRect().top), end = marks ? foot - scrollY : $('#contact').getBoundingClientRect().top; let cur = -1;
    ch.forEach((c, n) => { const a = tops[n], b = n + 1 < tops.length ? tops[n + 1] : end, f = clamp((mid - a) / Math.max(1, b - a)); if (f > 0) cur = n; if (!marks && c.f !== (c.f = +f.toFixed(3))) c.i.style.setProperty('--f', c.f); });
    ch.forEach((c, n) => c.a.toggleAttribute('aria-current', n === cur && end > mid)); root.classList.toggle('atform', end <= mid);
    lead();
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(pass); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { size(); survey(); ask(); }); size(); survey(); pass();
  /* pictures and fonts arrive later and move things: measure again when the page changes height */
  let tall = 0; new ResizeObserver(() => { const h = main.offsetHeight; if (Math.abs(h - tall) > 1) { tall = h; survey(); ask(); } }).observe(main);

  /* ---------- the form: opens the visitor's own mail app, already filled in ---------- */
  {
    const f = $('[data-form]'), b = $('[data-submit]'), n = $('[data-fnote]'), to = 'contact@mywafito.com', need = ['name', 'email', 'message'], val = (k) => f.elements[k].value.trim();
    const feed = $('[data-feed]');
    f.addEventListener('input', () => { feed.style.transform = `scaleY(${0.04 + 0.96 * need.filter((k) => val(k) && f.elements[k].validity.valid).length / 3})`; });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (val('website')) return; if (!f.reportValidity()) return;
      const body = [`Name:     ${val('name')}`, `Email:    ${val('email')}`, `Business: ${val('organisation') || '—'}`, '', val('message')].join('\n');
      location.assign(`mailto:${to}?subject=${encodeURIComponent('Enquiry from ' + val('name'))}&body=${encodeURIComponent(body)}`);
      b.textContent = 'Message ready to send'; n.textContent = `If your mail client did not open, write to ${to} directly.`;
    });
  }
}
