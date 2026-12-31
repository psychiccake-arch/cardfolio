// The binder you swipe through. Shows one page on a phone, two side by side on a wide screen.
// face(i) makes the page at i. Face 0 is the cover, 1 the inside cover, then the pocket pages.
import { el } from './ui.js';
export function book(host, { count, face, ratio, onTurn, start = 0 }) {
  let wide = false, view = 0, pw = 0, ph = 0, turn = null, raf = 0; const made = new Map();
  const at = () => wide ? Math.max(0, view * 2 - 1) : view, last = () => wide ? Math.ceil((count() - 1) / 2) : count() - 1;
  const stage = el('div', { class: 'book', tabIndex: 0, 'aria-label': 'Binder pages' }); host.replaceChildren(stage);
  const get = i => { if (i < 0 || i >= count()) return null; if (!made.has(i)) { const f = face(i); f.classList.add('face'); f.dataset.face = i; made.set(i, f); } return made.get(i); };
  const place = (n, side, z = 0) => { if (!n) return; n.classList.remove('l', 'r', 'turning'); n.classList.add(side); Object.assign(n.style, { width: pw + 'px', height: ph + 'px', zIndex: z }); stage.append(n); };
  function size() {
    const W = host.clientWidth - 16, H = host.clientHeight - 12, was = at(); if (W <= 0 || H <= 0) return;
    const one = Math.min(W, H / ratio()), two = Math.min(W / 2, H / ratio()); wide = two > one * .72 && W > 640; pw = Math.floor(wide ? two : one); ph = Math.floor(pw * ratio());
    view = wide ? Math.ceil(was / 2) : was; stage.classList.toggle('wide', wide); stage.style.cssText = `width:${wide ? pw * 2 : pw}px;height:${ph}px;--pw:${pw}px`; draw();
  }
  function draw() {
    cancelAnimationFrame(raf); turn = null; view = Math.max(0, Math.min(last(), view)); stage.replaceChildren();
    if (wide) { place(get(view * 2 - 1), 'l'); place(get(view * 2), 'r'); } else place(get(view), 'r');
    stage.classList.toggle('shut', wide && view === 0); for (const k of made.keys()) if (Math.abs(k - at()) > 6) made.delete(k);
    for (const d of wide ? [-3, -2, 2, 3] : [-1, 1]) get(at() + d); onTurn?.(at(), wide ? [view * 2 - 1, view * 2].filter(i => i >= 0 && i < count()) : [view]);
  }
  // A turn in progress: dir 1 is forward. t runs from 0 to 1.
  function begin(dir) {
    if (turn || view + dir < 0 || view + dir > last()) return false; stage.replaceChildren(); stage.classList.remove('shut'); const v = view;
    if (wide) { const a = dir > 0 ? v : v - 1; place(get(a * 2 - 1), 'l', 0); place(get(a * 2 + 2), 'r', 0); place(get(a * 2), 'r', 2); place(get(a * 2 + 1), 'l', 2); turn = { dir, front: get(a * 2), back: get(a * 2 + 1) }; }
    else { place(get(dir > 0 ? v + 1 : v), 'r', 0); place(get(dir > 0 ? v : v - 1), 'r', 2); turn = { dir, front: get(dir > 0 ? v : v - 1), under: get(dir > 0 ? v + 1 : v) }; }
    turn.front?.classList.add('turning'); turn.back?.classList.add('turning'); pose(0); return true;
  }
  function pose(t) {
    turn.t = t; const k = turn.dir > 0 ? t : 1 - t, a = k * 180, shade = Math.sin(k * Math.PI);
    if (wide) { if (turn.front) { turn.front.style.transform = `rotateY(${-a}deg)`; turn.front.style.visibility = a < 90 ? '' : 'hidden'; turn.front.style.setProperty('--sh', shade * .5); } if (turn.back) { turn.back.style.transform = `rotateY(${180 - a}deg)`; turn.back.style.visibility = a >= 90 ? '' : 'hidden'; turn.back.style.setProperty('--sh', shade * .5); } }
    else { turn.front.style.transform = `rotateY(${-k * 105}deg)`; turn.front.style.opacity = k > .85 ? (1 - k) / .15 : 1; turn.front.style.setProperty('--sh', k * .5); }
  }
  const clean = () => { for (const f of made.values()) { f.style.transform = f.style.opacity = f.style.visibility = ''; f.style.setProperty('--sh', 0); } };
  const settle = done => { const me = turn, from = me.t, to = done ? 1 : 0, t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 130 + 330 * Math.abs(to - from); const f = now => { if (turn !== me) return; const u = Math.min(1, (now - t0) / ms); pose(from + (to - from) * (1 - (1 - u) ** 3)); if (u < 1) return raf = requestAnimationFrame(f); if (done) view += me.dir; clean(); draw(); }; raf = requestAnimationFrame(f); };
  const flip = dir => { if (begin(dir)) settle(true); };
  let d = null, moved = false;
  stage.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; moved = false; if (!turn) d = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  stage.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy)) return; moved = true; d.on = begin(dx < 0 ? 1 : -1); if (!d.on) { d = null; return; } stage.setPointerCapture(d.id); d.x = e.clientX; }
    pose(Math.max(0, Math.min(1, -turn.dir * (e.clientX - d.x) / (wide ? pw * 1.7 : pw * .95)))); d.last = [e.clientX, e.timeStamp, d.last?.[0] ?? d.x, d.last?.[1] ?? d.t];
  });
  const end = e => { if (!d || e.pointerId !== d.id) return; if (d.on && turn) { const l = d.last, v = l && e.timeStamp - l[1] < 90 ? -turn.dir * (l[0] - l[2]) / Math.max(1, l[1] - l[3]) : 0; settle(e.type === 'pointerup' && (turn.t > .32 || (v > .35 && turn.t > .03)) && v > -.35); } d = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  stage.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true); stage.addEventListener('dragstart', e => e.preventDefault());
  stage.addEventListener('keydown', e => { if (e.target !== stage) return; if (e.key === 'ArrowRight') flip(1); if (e.key === 'ArrowLeft') flip(-1); });
  const ro = new ResizeObserver(() => size()); ro.observe(host); size(); view = wide ? Math.ceil(start / 2) : start; draw();
  const self = { next: () => flip(1), prev: () => flip(-1), go: i => { view = wide ? Math.ceil(i / 2) : i; clean(); draw(); }, refresh: () => { if (turn) return setTimeout(() => stage.isConnected && self.refresh(), 500); made.clear(); draw(); }, resize: () => { made.clear(); size(); }, stop: () => { ro.disconnect(); cancelAnimationFrame(raf); }, get at() { return at(); } };
  return self;
}
