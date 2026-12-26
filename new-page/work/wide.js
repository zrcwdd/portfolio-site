/* What only the wide screen does. It answers the mouse: pointing, pulling, passing over. */
if (self.work && work.wide.matches) {
  const { $, $$, still, clamp, mix, smooth, wake, curve, land, plain, mover, roll } = work;
  const seen = (el, fn, opt) => { const o = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting, e, o)), opt); o.observe(el); return o; };
  const mouse = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen';

  const measure = () => { $('.hgrid').style.setProperty('--hh', $('.obj').offsetHeight + 'px'); const f = $('[data-fit]'); $('.hgrid').style.setProperty('--rh', f.offsetHeight); const go = $('.hgo'), [a, b] = go.children; go.classList.toggle('two', a.offsetTop < b.offsetTop); };
  measure(); document.fonts?.ready.then(measure); addEventListener('resize', measure);

  /* ---------- five working pieces: the one under the mouse makes room for itself and follows the hand ---------- */
  const fit = $('[data-fit]'), tiles = $$('.ft', fit), by = (c) => $('.f-' + c, fit), seam = by('seam'), mailT = by('mail'), mail = work.mail(mailT), stack = by('stack'), cellsT = by('cells'), film = $('video', by('reel'));
  const rows = $$('li', stack);
  const val = { q: 50 }, to = { q: 50 }, msg = { y: 0, to: 0 }; let hand = false;
  const show = () => { seam.style.setProperty('--q', val.q.toFixed(2) + '%'); };
  let calm = false; const ease = (dt) => { const f = 1 - Math.pow(calm ? 0.12 : 0.0015, dt); val.q += (to.q - val.q) * f; if (hand) { msg.y += (msg.to - msg.y) * f; mail.to(msg.y); } const far = Math.abs(to.q - val.q) + (hand ? Math.abs(msg.to - msg.y) * 100 : 0); if (far < 0.1) Object.assign(val, to); show(); return far >= 0.1; };
  const upto = (list, n) => list.forEach((e, i) => e.classList.toggle('lit', i < n));
  let timers = []; const clear = () => { timers.forEach(clearTimeout); timers = []; };
  // The tiles share out the room, and the reel grows, on the loop. The style sheet says how much each one gets; these numbers go there.
  const reel = by('reel'), says = (n) => parseFloat(getComputedStyle(fit).getPropertyValue(n)), room = () => ['--a1', '--a2', '--a3', '--b1'].map(says);
  const share = mover(room(), 0.75, land, ([a, b, c, d]) => { fit.style.gridTemplateColumns = `minmax(0,${a.toFixed(4)}fr) minmax(0,${b.toFixed(4)}fr) minmax(0,${c.toFixed(4)}fr) calc(var(--reel)*.5625)`; fit.style.gridTemplateRows = `minmax(0,${d.toFixed(4)}fr) minmax(0,7fr)`; });
  let size = 1, rise = 34; const stand = () => { reel.style.transform = `translateY(${rise.toFixed(2)}px) scale(${size.toFixed(4)})`; };
  const grow = mover([1], 0.6, land, ([k]) => { size = k; stand(); }), ring = mover([0], 0.5, plain, ([k]) => { reel.style.boxShadow = k ? `0 0 0 ${(10 * k / size).toFixed(2)}px var(--bg),0 ${(-20 * k).toFixed(1)}px ${(80 * k).toFixed(1)}px rgba(0,0,0,${(0.733 * k).toFixed(3)})` : 'none'; });
  const shape = () => { if (still) return; const up = reel.classList.contains('tall'), next = room(); if (next.some(Number.isNaN)) return; share.to(next, fit.classList.contains('auto') ? 1.2 : 0.75); grow.to([up ? says('--big') : reel.classList.contains('now') ? 1.03 : 1]); ring.to([up ? 1 : 0]); };
  const now = (t) => { let new_one = false; tiles.forEach((x) => { if (x.classList.contains('now') !== (x === t)) new_one = true; x.classList.toggle('now', x === t); }); if (new_one) shape(); };
  // The reel is always whole, 9 by 16. Under the mouse it stands up taller than the row.
  const tall = (v) => { if (reel.classList.contains('tall') === v) return; reel.classList.toggle('tall', v); shape(); };
  const steps = (list, gap) => { upto(list, 0); list.forEach((e, i) => timers.push(setTimeout(() => e.classList.add('lit'), 160 + i * gap))); };
  const act = (t) => { if (t === seam) { to.q = 14; wake(ease); } else if (t === mailT) mail.run(); else if (t === stack) steps(rows, calm ? 330 : 120); };
  // Left on their own, the pieces take turns, the pile on the left first, then across to the reel, and start over, about three seconds each. The mouse or the keyboard takes over at once.
  const line = [seam, stack, cellsT, mailT, by('reel')]; let turn = -1, live = false, busy = false, wait = 0;
  const rest = () => { clear(); upto(rows, 6); to.q = 50; hand = false; msg.y = msg.to = 0; mail.rest(); };
  const play = () => { clearTimeout(wait); if (still || busy || !live || document.hidden) return; calm = true; fit.classList.add('auto'); rest(); tall(false); turn = (turn + 1) % line.length; now(line[turn]); act(line[turn]); wake(ease); wait = setTimeout(play, 3200); };
  const again = (ms) => { clearTimeout(wait); wait = setTimeout(play, ms); };
  // Left alone again, the last one chosen keeps its place until it has finished opening and 3 seconds more, then the turns go on from there.
  let since = 0; const linger = (run) => { busy = false; again(Math.max(0, since + run - performance.now()) + 3000); };
  const take = () => { if (!busy) rest(); busy = true; calm = false; clearTimeout(wait); fit.classList.remove('auto'); };
  if (still) { fit.classList.remove('pre'); upto(rows, 6); show(); mail.show(); }
  else {
    // They are set down one after another.
    const late = { 'f-stack': 0.08, 'f-cells': 0.16, 'f-mail': 0.24 };
    const drop = tiles.map((t) => mover([34], 0.9, land, ([y]) => { if (t === reel) { rise = y; stand(); } else t.style.transform = y ? `translateY(${y.toFixed(2)}px)` : ''; }));
    fit.classList.add('primed'); tiles.forEach((t) => { if (t !== reel) t.style.transform = 'translateY(34px)'; }); stand();
    requestAnimationFrame(() => requestAnimationFrame(() => { fit.classList.remove('pre'); tiles.forEach((t, i) => drop[i].to([0], 0.9, late[Object.keys(late).find((c) => t.classList.contains(c))] || 0)); }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(wait); else again(600); });
    seen(fit, (v) => {
      if (v) { if (!film.src) film.src = film.dataset.v; film.play().catch(() => {}); } else film.pause();
      if (v === live) return; live = v; if (v) again(900); else { clearTimeout(wait); rest(); }
    }, { threshold: 0.2 });
    fit.addEventListener('pointermove', (e) => {
      if (!mouse(e)) return; take(); clear(); const t = e.target.closest('.ft'); if (!t) return;
      if (t !== line[turn] || !t.classList.contains('now') || (t === by('reel') && !t.classList.contains('tall'))) { since = performance.now(); turn = line.indexOf(t); now(t); tall(t === by('reel')); if (t !== seam) to.q = 50; if (t !== mailT && hand) { hand = false; msg.y = msg.to = 0; mail.rest(); } }
      // Every place is read first, then written, so the browser measures the page once.
      const spots = tiles.map((x) => x.getBoundingClientRect()); tiles.forEach((x, i) => { const z = x === reel ? size : 1; x.style.setProperty('--mx', ((e.clientX - spots[i].left) / z).toFixed(0)); x.style.setProperty('--my', ((e.clientY - spots[i].top) / z).toFixed(0)); });
      const r = spots[tiles.indexOf(t)], x = clamp((e.clientX - r.left) / r.width);
      if (t === seam) to.q = x * 100; else if (t === mailT) { hand = true; msg.to = clamp((r.bottom - e.clientY) / r.height * 1.1 - 0.12); }
      else if (t === stack) { let best = 1e9, n = 5; rows.forEach((li, i) => { const b = li.getBoundingClientRect(), far = Math.hypot(b.left + b.width / 2 - e.clientX, (b.top + b.height / 2 - e.clientY) * 2); if (far < best) { best = far; n = i; } }); upto(rows, n + 1); }
      wake(ease);
    }, { passive: true });
    fit.addEventListener('pointerleave', () => { tiles.forEach((x) => { x.style.setProperty('--mx', -2000); x.style.setProperty('--my', -2000); }); linger(750); });
  }
  tiles.forEach((t) => { t.draggable = false; t.addEventListener('focus', () => { if (t.matches(':focus-visible')) { take(); clear(); since = performance.now(); turn = line.indexOf(t); now(t); tall(t === by('reel')); act(t); } }); t.addEventListener('blur', () => { if (still) { tall(false); now(null); } else if (busy && !fit.matches(':hover') && !tiles.some((x) => x !== t && x.matches(':focus-visible'))) linger(t === mailT ? 3050 : 1200); }); });

  // Cells near the mouse warm up and cool down again.
  function heat(list, e, reach) {
    const at = list.map((c) => c.getBoundingClientRect()); list.forEach((c, i) => { const r = at[i], d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < reach) { c.classList.add('hot', 'lit'); clearTimeout(c.cool); c.cool = setTimeout(() => c.classList.remove('hot'), 60 + d * 2); } });
  }

  /* ---------- 01: each line of the heading moves across, always slower than the page ---------- */
  const head = $('.go'), lines = $$(':scope > span', head); let headOn = false;
  const spot = { top: 0, h: 0, room: [], was: [] }, gauge = () => { const r = head.getBoundingClientRect(); spot.top = r.top + scrollY; spot.h = r.height; spot.room = lines.map((l) => head.clientWidth - l.offsetWidth - l.offsetLeft + head.offsetLeft); };
  const cross = () => { const k = clamp((innerHeight - spot.top + scrollY) / (innerHeight + spot.h * 0.4)); lines.forEach((l, i) => { const v = (Math.max(0, Math.min(spot.room[i], innerWidth * 0.24)) * smooth(clamp(k * 1.2 - i * 0.1))).toFixed(1); if (v !== spot.was[i]) l.style.setProperty('--s', spot.was[i] = v); }); };
  gauge();
  if (still) cross(); else seen(head, (v) => { headOn = v; if (v) cross(); });

  /* ---------- the drawings can be pulled along by hand ---------- */
  const strip = $('.film .track'); let hold = null; if (!still) roll(strip);
  strip.addEventListener('pointerdown', (e) => { if (!mouse(e) || e.button) return; hold = { x: e.clientX, l: strip.scrollLeft }; strip.setPointerCapture(e.pointerId); strip.style.scrollSnapType = 'none'; });
  strip.addEventListener('pointermove', (e) => { if (hold) strip.scrollLeft = hold.l + hold.x - e.clientX; });
  const let_go = () => { if (!hold) return; hold = null; const f = $$('figure', strip), x = strip.scrollLeft; const near = f.reduce((b, g) => Math.abs(g.offsetLeft - f[0].offsetLeft - x) < Math.abs(b.offsetLeft - f[0].offsetLeft - x) ? g : b, f[0]); const left = near.offsetLeft - f[0].offsetLeft; if (still) { strip.scrollTo({ left, behavior: 'auto' }); strip.style.scrollSnapType = ''; } else roll(strip, left); };
  strip.addEventListener('pointerup', let_go); strip.addEventListener('pointercancel', let_go);

  /* ---------- the book: the number leads its facts, and the reels open like a hand of cards ---------- */
  const big = $('.hero-n b'), full = big.textContent; big.closest('div').classList.add('top1');
  if (!still) seen(big, (v, e, o) => { if (!v) return; o.disconnect(); let t = 0; wake((dt) => { t = clamp(t + dt / 1.5); const s = t >= 1 ? full : (1.6 * work.out(t)).toFixed(1) + 'M+'; if (big.textContent !== s) big.textContent = s; return t < 1; }); }, { threshold: 0.6 });

  /* ---------- the reels, the book and MailTrace move on the page's one loop, like the tiles: every frame writes where each piece is ---------- */
  const slide = curve(0.5, 0, 0.3, 1), leaf = curve(0.6, 0, 0.3, 1);
  // One movement of so many seconds. The loop never counts a late frame as more than 0.05 s, so a slow moment slows it and never makes it jump.
  const over = (sec, how, f) => new Promise((done) => { let t = 0; wake((dt) => { t += dt; const k = clamp(t / sec); f(how(k)); if (k < 1) return true; done(); return false; }); });
  const idle = (ms) => new Promise((r) => setTimeout(r, ms));

  const pack = $('[data-reels]');
  if (!still) {
    // Two numbers say where a card stands: how far the hand is spread, and how far the mouse has lifted this one. Both can change at once.
    const cards = $$('.reel', pack), lift = cards.map(() => 0); let k = 0;
    const put = (i) => { const o = i - 2, h = lift[i], u = 1 - h; cards[i].style.transform = `translateY(calc(${(o * o * 1.15 * k * u).toFixed(4)}vw + ${(-14 * h).toFixed(3)}px)) rotate(${(o * 4.6 * k * u).toFixed(4)}deg) translateX(${(o * -94 * (1 - k) * u).toFixed(3)}%) scale(${(1 + 0.09 * h).toFixed(5)})`; };
    const lifts = cards.map((c, i) => mover([0], 0.7, land, ([h]) => { lift[i] = h; put(i); }));
    const look = () => cards.forEach((c, i) => lifts[i].to([!pack.classList.contains('shut') && c.matches(':hover,:focus-visible,[aria-pressed=true]') ? 1 : 0]));
    cards.forEach((c, i) => { put(i); for (const n of ['pointerenter', 'pointerleave', 'mouseenter', 'mouseleave', 'focus', 'blur']) c.addEventListener(n, look); new MutationObserver(look).observe(c, { attributes: true, attributeFilter: ['aria-pressed'] }); });
    pack.classList.add('shut');
    seen(pack, (v, e, o) => {
      if (!v) return; o.disconnect(); pack.classList.add('dealing'); pack.classList.remove('shut');
      // The mouse can already lift a card while the last of the spread settles. A reel starts once the hand is open.
      over(0.7, land, (x) => { k = x; cards.forEach((c, i) => put(i)); if (x > 0.96) pack.classList.add('ready'); }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { pack.classList.remove('dealing'); look(); pack.dispatchEvent(new Event('dealt')); })));
    }, { threshold: 0.35 });
    // Their layers are ready while they are still a screen away.
    for (const el of [pack, $('.cmp'), $('[data-trace]'), fit]) seen(el, (v) => { el.classList.toggle('primed', v); if (v && el === pack && pack.classList.contains('shut')) $$('img.hold', pack).forEach((im) => im.decode?.().catch(() => {})); }, { rootMargin: '90% 0px' });
  }

  if (!still) {
    // The book: it leans, opens, turns a page, turns it back and closes, in 16 seconds. Numbers are the per cent of that time, then the pose.
    const LEAN = [[0, 0, 24, 4], [5, 0, 19, 3], [11, 0, 24, 4], [23, -50, 0, 9], [85, -50, 0, 9], [95, 0, 24, 4], [100, 0, 24, 4]];
    const COVER = [[0, 3, 0], [11, 3, 0], [24, -3, 180], [84, -3, 180], [96, 3, 0], [100, 3, 0]], PAGE = [[0, 1.5, 0], [50, 1.5, 0], [60, 2, 177], [82, 2, 177], [93, 1.5, 0], [100, 1.5, 0]];
    const at = (list, x) => { let i = 1; while (i < list.length - 1 && x > list[i][0]) i++; const a = list[i - 1], b = list[i], k = leaf((x - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => mix(v, b[n + 1], k)); };
    const both = $$('.cmp .bp-b'), parts = [[both, LEAN, ([x, y, z]) => `translateX(${x.toFixed(3)}%) rotateY(${y.toFixed(3)}deg) rotateX(${z.toFixed(3)}deg)`], ...[['.bp-c', COVER], ['.bp-p', PAGE]].map(([s, l]) => [both.map((b) => $(s, b)), l, ([z, y]) => `translateZ(${z.toFixed(3)}px) rotateY(${y.toFixed(3)}deg)`])].map(([els, list, say]) => ({ els, list, say, was: '' }));
    const show = (x) => parts.forEach((p) => { const s = p.say(at(p.list, x)); if (s !== p.was) { p.was = s; p.els.forEach((el) => { el.style.transform = s; }); } });
    let t = 0, on = false; const read = (dt) => { if (!on) return false; t = (t + dt) % 16; show(t / 0.16); return true; };
    show(0); seen($('.cmp'), (v) => { if (v === on) return; on = v; if (v) wake(read); }, { threshold: 0.25 });
  }

  if (!still) {
    // MailTrace: the same steps and times as on the phone. One gate stays shut, the frame finds it, it opens, the message goes through.
    const tr = $('[data-trace]'), gates = $$('.gate', tr), halves = gates.map((g) => $('u', g)), mail = $('.tmail', tr), env = $('i', mail), lens = $('.tlens', tr), ring = $('i', lens), order = [2, 1, 3, 0], tick = $('.inbox .ok', tr), sign = mover([22], 0.5, land, ([d]) => { tick.style.strokeDashoffset = d.toFixed(3); }); let x = 0, live = false, busy = false, trip = 0;
    const stand = (v) => { x = v; mail.style.transform = `translateX(${(v * 100).toFixed(3)}%)`; }, go = (to) => { const a = x; return over(0.62, slide, (k) => stand(mix(a, to, k))); };
    const door = (i, v) => over(0.5, land, (k) => halves[i].style.setProperty('--g', (v ? k : 1 - k).toFixed(4)));
    const found = (v) => { over(0.4, plain, (k) => { ring.style.opacity = (v ? k : 1 - k).toFixed(3); }); return over(0.7, land, (k) => { ring.style.transform = `translateX(-50%) scale(${mix(1.3, 1, v ? k : 1 - k).toFixed(4)})`; }); };
    const ride = async () => {
      if (busy) return; busy = true;
      while (live && !document.hidden) {
        const bad = order[trip++ % order.length]; await over(0.35, plain, (k) => { mail.style.opacity = (1 - k).toFixed(3); }); await idle(70);
        gates.forEach((g, i) => { if (g.classList.contains('gopen')) { g.classList.remove('gopen'); door(i, false); } }); tr.classList.remove('got'); sign.to([22], 0.5, 0.15); env.style.transform = env.style.opacity = ''; stand(0); lens.style.transform = `translateX(${(bad + 1) * 100}%)`;
        await idle(60); over(0.35, plain, (k) => { mail.style.opacity = k.toFixed(3); }); await idle(900);
        for (let i = 0; i < 4; i++) {
          await go(i + 0.52);
          if (i === bad) { gates[i].classList.add('gshut'); await idle(900); found(true); await idle(1900); gates[i].classList.remove('gshut'); }
          gates[i].classList.add('gopen'); door(i, true); await idle(i === bad ? 700 : 260); if (i === bad) found(false);
        }
        await go(5); tr.classList.add('got'); sign.to([0], 0.5, 0.15); over(0.35, plain, (k) => { env.style.opacity = (1 - k).toFixed(3); }); over(0.45, land, (k) => { env.style.transform = `translate(-50%,${mix(-50, -20, k).toFixed(2)}%) scale(${mix(1, 0.5, k).toFixed(4)})`; }); await idle(3600);
      }
      busy = false;
    };
    stand(0); seen(tr, (v) => { live = v; if (v) ride(); }, { threshold: 0.35 }); document.addEventListener('visibilitychange', () => { if (!document.hidden && live) ride(); });
  }

  /* ---------- sixty-two cells, and the screen above them, answer the mouse ---------- */
  const cells = $('.cells'), all = $$('i', cells); cells.addEventListener('pointermove', (e) => { if (mouse(e) && !still) heat(all, e, innerWidth * 0.055); }, { passive: true });
  const board = $('.board'), tip = { x: 0, y: 0, gx: 0, gy: 0 }, tilt = (dt) => { const f = 1 - Math.pow(0.002, dt); tip.x += (tip.gx - tip.x) * f; tip.y += (tip.gy - tip.y) * f; const far = Math.abs(tip.gx - tip.x) + Math.abs(tip.gy - tip.y); if (far < 0.01) { tip.x = tip.gx; tip.y = tip.gy; } board.style.setProperty('--rx', tip.x.toFixed(3)); board.style.setProperty('--ry', tip.y.toFixed(3)); return far >= 0.01; };
  if (!still) { board.addEventListener('pointermove', (e) => { if (!mouse(e)) return; const r = board.getBoundingClientRect(); tip.gx = ((e.clientX - r.left) / r.width - 0.5) * 5; tip.gy = -((e.clientY - r.top) / r.height - 0.5) * 4; wake(tilt); }, { passive: true }); board.addEventListener('pointerleave', () => { tip.gx = tip.gy = 0; wake(tilt); }); }

  /* ---------- the send button fills as the letter gets written ---------- */
  const form = $('[data-form]'), send = $('[data-submit]'), need = ['name', 'email', 'message'];
  const fill = mover([0], 0.6, land, ([k]) => send.style.setProperty('--done', k.toFixed(4)));
  form.addEventListener('input', () => { const k = need.filter((n) => form.elements[n].value.trim() && form.elements[n].validity.valid).length / 3; if (still) send.style.setProperty('--done', k); else fill.to([k]); });

  /* ---------- the island: the mark sits on the chapter you are in, or on the one you point at ---------- */
  const nav = $('.hud nav'), links = $$('a', nav), place = ([x, w]) => { nav.style.setProperty('--nx', x.toFixed(2)); nav.style.setProperty('--nw', w.toFixed(2)); }, glide = mover([0, 0], 0.45, land, place); let point = null;
  const mark = () => { const a = point || links.find((l) => l.hasAttribute('aria-current')); if (a) { const goal = [a.offsetLeft, a.offsetWidth]; if (still) place(goal); else glide.to(goal); } nav.style.setProperty('--no', a ? 1 : 0); };
  links.forEach((a) => { a.addEventListener('pointerenter', () => { point = a; mark(); }); }); nav.addEventListener('pointerleave', () => { point = null; mark(); });
  new MutationObserver(mark).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] }); mark(); document.fonts?.ready.then(mark);

  if (!still) {
    // Its name folds away at the letter.
    const tag = $('.hw'), root = document.documentElement, fold = mover([root.classList.contains('atform') ? 0 : 1], 0.45, land, ([k]) => { const s = tag.style; s.maxWidth = (120 * k).toFixed(2) + 'px'; s.paddingInline = (10 * k).toFixed(2) + 'px'; s.marginRight = (-10 * (1 - k)).toFixed(2) + 'px'; });
    new MutationObserver(() => fold.to([root.classList.contains('atform') ? 0 : 1])).observe(root, { attributes: true, attributeFilter: ['class'] });
    // Buttons give a little under the finger.
    const soft = new Map(); let down = null; const press = (b) => { if (!soft.has(b)) soft.set(b, mover([1], 0.12, plain, ([k]) => { b.style.transform = k === 1 ? 'none' : `scale(${k.toFixed(4)})`; })); soft.get(b).to([0.98]); down = b; }, free = () => { if (down) soft.get(down).to([1]); down = null; };
    addEventListener('pointerdown', (e) => { const b = !e.button && e.target.closest?.('.btn'); if (b) press(b); }, { passive: true }); addEventListener('keydown', (e) => { const b = e.key === ' ' && !e.repeat && e.target.closest?.('button.btn'); if (b) press(b); });
    for (const n of ['pointerup', 'pointercancel', 'keyup', 'blur', 'dragend']) addEventListener(n, free);
  }

  // Measured when something changes size, never while scrolling.
  work.hooks.survey = () => { gauge(); }; work.hooks.survey(); document.fonts?.ready.then(work.hooks.survey);
  let asked = false; const pass = () => { asked = false; if (headOn) cross(); };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(pass); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { ask(); mark(); });
  // Made narrower than a small laptop: that width has a page of its own.
  work.wide.addEventListener('change', () => location.reload());
}
