/* What only the phone does. Everything here answers the visitor: arriving, scrolling, swiping, tapping, tilting. */
if (self.work && !work.wide.matches) {
  const { $, $$, still, clamp, mix, wake } = work;
  const seen = (el, fn, opt) => { const o = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting, e, o)), opt); o.observe(el); return o; };

  /* ---------- the opening board: five working pieces. They make room for whichever one is being looked at ---------- */
  const fit = $('[data-fit]'), tiles = $$('.ft', fit), by = (c) => $('.f-' + c, fit);
  tiles.forEach((t) => { t.draggable = false; });
  const order = [by('reel'), by('seam'), by('mail'), by('stack'), by('cells')], reel = $('video', by('reel')), mailT = by('mail'), mail = work.mail(mailT), seam = by('seam');
  // The reel takes its full shape: as tall as the board allows, never wider than about half of it. The yard takes what is left below, at least 92 tall.
  const shape = () => { const W = fit.clientWidth, H = fit.clientHeight, tall = Math.min(H - 8 - Math.max(96, W * 0.231 + 22), W * 0.46 * 16 / 9); if (tall > 0) { fit.style.setProperty('--rw', (tall * 9 / 16).toFixed(1)); fit.style.setProperty('--cy', (H - tall - 8).toFixed(1)); } };
  shape(); new ResizeObserver(shape).observe(fit);
  let on = false, held = 0, at = -1, timer = 0, q = 50, qTo = 50;
  const light = { x: 0.7, y: 0.2, gx: 0.7, gy: 0.2, tx: 0, ty: 0, gtx: 0, gty: 0 };
  const shine = (dt) => {
    const f = 1 - Math.pow(0.004, dt); let far = 0;
    for (const [a, b] of [['x', 'gx'], ['y', 'gy'], ['tx', 'gtx'], ['ty', 'gty']]) { light[a] += (light[b] - light[a]) * f; far += Math.abs(light[b] - light[a]); }
    fit.style.setProperty('--lx', light.x.toFixed(3)); fit.style.setProperty('--ly', light.y.toFixed(3)); fit.style.setProperty('--tx', light.tx.toFixed(3)); fit.style.setProperty('--ty', light.ty.toFixed(3));
    return on && far > 0.004;
  };
  const slide = (dt) => { q += (qTo - q) * (1 - Math.pow(0.12, dt)); seam.style.setProperty('--q', q.toFixed(2) + '%'); return on && Math.abs(qTo - q) > 0.2; };
  const rows = $$('.f-stack li', fit), later = [];
  const run = (list, gap) => { list.forEach((e) => e.classList.remove('lit')); list.forEach((e, i) => later.push(setTimeout(() => e.classList.add('lit'), 260 + i * gap))); };
  const act = (t) => {
    // whatever had its turn goes back to how it was, so its next turn starts clean
    later.splice(0).forEach(clearTimeout); rows.forEach((e) => e.classList.add('lit'));
    if (t !== mailT) mail.rest();
    if (t === seam) { qTo = q > 50 ? 8 : 92; wake(slide); }
    else if (t === mailT) mail.run();
    else if (t === by('stack')) run(rows, 330);
    if (t !== seam && qTo !== 50) { qTo = 50; wake(slide); }
  };
  const focus = (t, silent) => {
    if (t.classList.contains('now')) return; tiles.forEach((x) => x.classList.toggle('now', x === t)); $$('.fc', fit).forEach((c) => c.classList.toggle('now', c.contains(t)));
    at = order.indexOf(t); const a = fit.getBoundingClientRect(), b = t.getBoundingClientRect(); light.gx = clamp((b.left + b.width / 2 - a.left) / (a.width || 1)); light.gy = clamp((b.top + b.height / 2 - a.top) / (a.height || 1)); wake(shine); if (!silent) act(t);
  };
  // How long each piece's own movement takes. One that was chosen stays for all of it and 3 seconds more, then the turn moves on.
  const RUN = new Map([[by('reel'), 900], [by('cells'), 900], [seam, 1900], [mailT, 3050], [by('stack'), 2200]]), stay = (ms) => { held = performance.now() + ms; clearTimeout(timer); if (on && !still) timer = setTimeout(step, ms + 20); }, chosen = (t) => stay(RUN.get(t) + 3000);
  const step = () => { clearTimeout(timer); if (!on || still || document.hidden) return; const left = held - performance.now(); if (left > 0) { timer = setTimeout(step, left + 20); return; } focus(order[(at + 1) % order.length]); timer = setTimeout(step, 3200); };
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (!document.hidden && on) timer = setTimeout(step, 600); });
  if (still) { fit.classList.remove('pre'); focus(by('reel'), true); rows.forEach((r) => r.classList.add('lit')); mail.show(); }
  else requestAnimationFrame(() => requestAnimationFrame(() => fit.classList.remove('pre')));
  seen(fit, (v) => { on = v; if (v) { if (!still) { if (!reel.src) reel.src = reel.dataset.v; reel.play().catch(() => {}); timer = setTimeout(step, 1100); } } else { clearTimeout(timer); reel.pause(); mail.rest(); } }, { threshold: 0.25 });
  // One tap opens a piece, a tap on the open one goes to its section. What counts is the piece under the finger, and whether it was open, when the finger came down. A finger drawn across the board opens what it passes.
  by('reel').href = '#book'; let down = null, dragged = false, pick = null, ready = false, passed = null, owed = 0;
  fit.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; dragged = false; pick = e.target.closest('.ft'); ready = !!pick?.classList.contains('now'); passed = null; owed = held; stay(90000); });
  fit.addEventListener('pointermove', (e) => {
    if (!down) return; if (!dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) return; dragged = true;
    const r = fit.getBoundingClientRect(); light.gx = clamp((e.clientX - r.left) / r.width); light.gy = clamp((e.clientY - r.top) / r.height); wake(shine);
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.ft'); if (t) { passed = t; if (!t.classList.contains('now')) focus(t); }
    if (t === seam) { const b = seam.getBoundingClientRect(); qTo = q = clamp((e.clientX - b.left) / b.width) * 100; seam.style.setProperty('--q', q + '%'); }
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) fit.addEventListener(n, () => { if (!down) return; down = null; if (dragged && passed) chosen(passed); else stay(Math.max(1500, owed - performance.now())); });
  fit.addEventListener('click', (e) => { if (e.detail === 0) return; const hit = e.target.closest('.ft'), t = pick || hit; if (!t) return; if (dragged) { e.preventDefault(); return; } if (!pick) ready = t.classList.contains('now'); if (!ready) { e.preventDefault(); focus(t); chosen(t); } else if (t !== hit) { e.preventDefault(); t.click(); } });

  /* ---------- tilt: only on phones that share it without asking. Nobody is asked for it ---------- */
  let base = null; const leaning = new Set();
  const lean = (e) => {
    if (e.gamma == null || e.beta == null) return; if (!base) base = { g: e.gamma, b: e.beta };
    base.g += (e.gamma - base.g) * 0.012; base.b += (e.beta - base.b) * 0.012;
    const x = clamp((e.gamma - base.g) / 22, -1, 1), y = clamp((e.beta - base.b) / 22, -1, 1);
    if (on) { light.gtx = x; light.gty = y; if (Math.abs(x) + Math.abs(y) > 0.05) { light.gx = clamp(0.5 + x * 0.6); light.gy = clamp(0.5 + y * 0.6); } wake(shine); }
    leaning.forEach((f) => f(x, y));
  };
  if (!still && 'DeviceOrientationEvent' in self && matchMedia('(hover:none)').matches) {
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') addEventListener('deviceorientation', lean);
  }
  // Swiped things lean a little with the phone while they are on screen.
  const leans = (el, amount) => { if (el) { let now = 0, to = 0, live = false; const f = (dt) => { now += (to - now) * (1 - Math.pow(0.01, dt)); el.style.translate = `${(now * amount).toFixed(2)}px 0`; return live && Math.abs(to - now) > 0.005; }; const g = (x) => { to = x; wake(f); }; seen(el, (v) => { live = v; if (v) leaning.add(g); else leaning.delete(g); }); } };
  if (!still) { leans($('.mark svg'), 9); leans($('.hero-n b'), 8); }

  /* ---------- the book: reels first, then the numbers. Long facts take the whole width ---------- */
  const shelf = document.createElement('div'); shelf.className = 'wrap'; $('[data-reels]').after(shelf); shelf.append($('#r-03 .facts'));
  $$('.facts dl>div').forEach((d) => { if (d.querySelector('dd').textContent.length > 26) d.classList.add('w'); });

  /* ---------- the book: it leans, opens, turns a page, turns it back and closes, in 16 seconds, and starts again. Off screen it waits where it is ---------- */
  if (!still) {
    // The per cent of the round, then the pose: the same round as on the wide screen.
    const LEAN = [[0, 0, 24, 4], [5, 0, 19, 3], [11, 0, 24, 4], [23, -50, 0, 9], [85, -50, 0, 9], [95, 0, 24, 4], [100, 0, 24, 4]], COVER = [[0, 0], [11, 0], [24, 180], [84, 180], [96, 0], [100, 0]], PAGE = [[0, 0], [50, 0], [60, 177], [82, 177], [93, 0], [100, 0]];
    const leaf = work.curve(0.6, 0, 0.3, 1), at = (list, x) => { let i = 1; while (i < list.length - 1 && x > list[i][0]) i++; const a = list[i - 1], b = list[i], f = leaf((x - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, n) => mix(v, b[n + 1], f)); };
    const book = $('.cmp'), [base, coverIn, pageOn, pageBack, cover] = [0, 1, 2, 3, 4].map((n) => $('.fb' + n, book)); let was = '';
    const show = (x) => {
      const [l, y, z] = at(LEAN, x), [c] = at(COVER, x), [p] = at(PAGE, x), lean = `perspective(calc(1150*var(--px))) translateX(${l.toFixed(3)}%) rotateY(${y.toFixed(3)}deg) rotateX(${z.toFixed(3)}deg)`, turn = (d) => ` translateX(50%) rotateY(${d.toFixed(3)}deg) translateX(-50%)`;
      const key = lean + c.toFixed(3) + '/' + p.toFixed(3); if (key === was) return; was = key;
      base.style.transform = lean; cover.style.transform = lean + turn(c); coverIn.style.transform = lean + turn(c) + ' rotateY(180deg)'; pageOn.style.transform = lean + turn(p); pageBack.style.transform = lean + turn(p) + ' rotateY(180deg)';
    };
    let t = 0, on = false, begun = false; const read = (dt) => { if (!on) return false; t = (t + dt) % 16; show(t / 0.16); return true; };
    show(0); seen(book, (v, e) => { if (v && e.intersectionRatio >= 0.3) begun = true; const go = v && begun; if (go === on) return; on = go; if (go) wake(read); }, { threshold: [0, 0.3] });
  }

  /* ---------- 01: each line of the heading crosses from the left edge to the right one, slower than the page ---------- */
  const head = $('.go'), lines = $$('span', head); let headOn = false;
  const cross = () => { const r = head.getBoundingClientRect(), k = clamp((innerHeight * 0.92 - r.top) / (innerHeight * 0.78)); lines.forEach((l, i) => l.style.setProperty('--s', Math.max(0, (head.clientWidth - l.offsetWidth) * work.smooth(clamp(k * 1.35 - i * 0.17))).toFixed(1))); };
  if (still) cross(); else seen(head, (v) => { headOn = v; });

  /* ---------- the Sahal site: tap and night opens from that point; tap again and it is day ---------- */
  const dial = $('#daynight'), views = $$('.mp .view'), set = (v) => { dial.value = v; $$('.scr .view').forEach((w) => w.style.setProperty('--p', 100 - v + '%')); };
  let from = 0, to = 0, k = 1, touched = false; set(0);
  const turn = (dt) => { k = clamp(k + dt / 0.9); set(mix(from, to, work.smooth(k))); return k < 1; };
  const flip = (v) => { from = +dial.value; to = v; k = still ? 1 : 0; if (still) set(v); else wake(turn); };
  dial.addEventListener('input', () => { touched = true; k = 1; to = +dial.value; views.forEach((w) => { w.style.setProperty('--cx', '50%'); w.style.setProperty('--cy', '100%'); }); });
  views.forEach((w) => w.addEventListener('click', (e) => { touched = true; const r = w.getBoundingClientRect(); views.forEach((o) => { o.style.setProperty('--cx', (e.clientX - r.left) / r.width * 100 + '%'); o.style.setProperty('--cy', (e.clientY - r.top) / r.height * 100 + '%'); }); flip(+dial.value > 50 ? 0 : 100); }));
  if (!still) seen($('[data-mot]'), (v, e, o) => { if (!v) return; o.disconnect(); setTimeout(() => { if (!touched) flip(100); }, 900); }, { threshold: 0.6 });

  /* ---------- reels: the pack leans away from the one in the middle, exactly with the swipe ---------- */
  const pack = $('[data-reels]'), cards = $$('.reel', pack);
  const fan = () => { const c = pack.scrollLeft + pack.clientWidth / 2; cards.forEach((el) => { const d = clamp((el.offsetLeft - pack.offsetLeft + el.offsetWidth / 2 - c) / (el.offsetWidth || 1), -1.4, 1.4); el.style.setProperty('--k', (1 - Math.abs(d) * 0.1).toFixed(4)); el.style.setProperty('--d', d.toFixed(4)); }); };
  if (!still) { pack.addEventListener('scroll', fan, { passive: true }); fan(); } else cards.forEach((c) => c.style.setProperty('--k', 1));

  /* ---------- 1.6M+ counts itself up once ---------- */
  const big = $('.hero-n b'), full = big.textContent;
  if (!still) { seen(big, (v, e, o) => { if (!v) return; o.disconnect(); let t = 0; wake((dt) => { t = clamp(t + dt / 1.5); big.textContent = t >= 1 ? full : (1.6 * work.out(t)).toFixed(1) + 'M+'; return t < 1; }); }, { threshold: 0.6 }); }

  /* ---------- sixty-two cells: drawn under a finger, they answer ---------- */
  const cells = $('.cells'); const flick = (e) => { const c = document.elementFromPoint(e.clientX, e.clientY); if (c?.parentElement === cells) { c.style.transitionDelay = '0ms'; c.style.backgroundColor = '#c8c2ee'; setTimeout(() => { c.style.backgroundColor = ''; }, 420); } };
  cells.style.touchAction = 'pan-y'; cells.addEventListener('pointerdown', flick); cells.addEventListener('pointermove', flick);
  const board = $('.board'), pan = document.createElement('div'); pan.className = 'pan'; pan.tabIndex = 0; pan.setAttribute('role', 'group'); pan.setAttribute('aria-label', board.alt.split(':')[0]); board.replaceWith(pan); pan.append(board);

  /* ---------- the send button fills as the letter gets written ---------- */
  const form = $('[data-form]'), send = $('[data-submit]'), need = ['name', 'email', 'message'];
  form.addEventListener('input', () => send.style.setProperty('--done', need.filter((n) => form.elements[n].value.trim() && form.elements[n].validity.valid).length / 3));

  /* ---------- the pill: where you are, and every chapter one tap away ---------- */
  const isl = $('[data-isl]'), nav = $('[data-isln]'), open = $('[data-islo]'), label = $('[data-islt]'), bar = $('[data-islp]'), links = $$('.hud [data-ch]').map((a) => ({ id: a.dataset.ch, text: a.textContent.trim(), el: document.getElementById(a.dataset.ch) }));
  const list = document.createElement('div'); nav.append(list);
  links.forEach((l) => { l.a = document.createElement('a'); l.a.href = '#' + l.id; l.a.textContent = l.text; l.a.addEventListener('click', () => up(false)); list.append(l.a); });
  const up = (v) => { isl.classList.toggle('up', v); open.setAttribute('aria-expanded', v); };
  // The bar comes in when the opening's two buttons are 48px above the screen, and leaves when 50px of them is back. The gap between the two lines keeps a small scroll, or the phone's address bar, from flipping it back and forth.
  const dock = $('[data-dock]'), main = $('.hgo'); let docked = false, due = false;
  const look = () => { due = false; const y = main.getBoundingClientRect().bottom; if (!docked && y < -48) docked = true; else if (docked && y > 50) { docked = false; up(false); } else return; dock.classList.toggle('dn', !docked); };
  const peek = () => { if (!due) { due = true; requestAnimationFrame(look); } };
  addEventListener('scroll', peek, { passive: true }); addEventListener('resize', peek); addEventListener('pageshow', peek); peek();
  open.addEventListener('click', () => up(!isl.classList.contains('up'))); addEventListener('pointerdown', (e) => { if (!e.target.closest?.('[data-isl]')) up(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape') up(false); });
  const last = { text: 'Contact', el: $('#contact') }; // the letter at the end has its own name on the bar
  const where = () => { const m = innerHeight * 0.5; let c = null; links.forEach((l) => { if (l.el.getBoundingClientRect().top < m) c = l; }); if (last.el.getBoundingClientRect().top <= m) c = last; const t = c ? c.text : 'WafiTo'; if (label.textContent !== t) { label.textContent = t; links.forEach((l) => l.a.setAttribute('aria-current', l === c ? 'true' : 'false')); } bar.style.setProperty('--f', clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)); };

  let asked = false; const pass = () => { asked = false; where(); if (headOn) cross(); };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(pass); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { ask(); fan(); }); addEventListener('load', fan); where();
  // Turned on its side, or opened wider: the page for that width is a different one.
  work.wide.addEventListener('change', () => location.reload());
}
