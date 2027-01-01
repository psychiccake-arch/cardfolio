// Live camera matching. Frames are looked at and thrown away: nothing is ever saved.
import * as cat from './catalog.js';
import { findLabel } from './label.js';
let worker, starting, waitLearn, core;
const hire = () => { worker?.terminate(); worker = new Worker('scanworker.js', { type: 'module' }); worker.addEventListener('message', e => { if (e.data.learned) waitLearn?.(e.data); }); tell(); };
// The worker gets a new copy whenever the list of cards changes. gen says which list an answer is about.
const tell = () => worker?.postMessage({ init: 1, P: core.P, codes: core.codes, gen: cat.gen }); cat.onRows(() => core && tell());
export const ready = async () => core ||= await cat.ready();
export const extend = (add, card) => cat.extend(add, card);
// A whole binder page: checks many pockets in one picture. Answers null if the worker had to be replaced.
let ask = 0;
export const pockets = (img, cells, old) => new Promise(ok => {
  const id = ++ask, w = worker, end = v => { clearTimeout(t); w.removeEventListener('message', on); ok(v); }, on = e => { if (e.data.page === id) end(e.data.gen === cat.gen ? e.data : null); }, t = setTimeout(() => { if (w === worker) hire(); end(null); }, 7000);
  w.addEventListener('message', on); w.postMessage({ page: id, img, cells, old }, [img.data.buffer]);
});
// SURE is enough alone. Real cards in sleeves or poor light score lower, so a card that stays far
// ahead of every other name for five looks counts from MAYBE. Measured by tools/build_index.py eval.
export const SURE = .7, MAYBE = .55, LEAD = .2, GUESS = .42, TWIN = .05, SAME = .12;
export const boot = () => starting ||= (async () => {
  core = await cat.ready(); hire(); await cat.use(cat.lang).catch(() => {});
})().catch(e => { starting = null; throw e; });
export const learn = async urls => { await boot(); return new Promise(ok => { waitLearn = ok; worker.postMessage({ learn: urls }); }); };

export async function start(video, stage, guide, onMatch, onState = () => {}, view = null) { // view: { w, h, frame, zoom } gets the picture itself, for the condition check and whole pages
  await boot();
  let stream = null, dead = false, busy = false, recent = [], raf = 0, asked = 0, moved = 0, clock = -1, opening = false, tries = 0, rest = 0, onLook = null, onLabel = null, label = null, labelAt = 0, sought = 0;
  const small = document.createElement('canvas'), sx = small.getContext('2d', { willReadFrequently: true });
  const c = document.createElement('canvas'); c.width = view?.w || 168; c.height = view?.h || 224; const x = c.getContext('2d', { willReadFrequently: true });
  const open = async () => {
    stream?.getTracks().forEach(t => t.stop()); stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (dead) return stream.getTracks().forEach(t => t.stop());
    video.srcObject = stream; await video.play().catch(() => {});
    const t = stream.getVideoTracks()[0]; if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  };
  const got = e => {
    if (e.data.look) { busy = false; if (dead) return; onLook?.(e.data.look); return; }
    if (!e.data.top) return; busy = false; if (dead) return; if (e.data.gen !== cat.gen) { recent = []; return; } if (!e.data.top.length) { recent = []; return onMatch(null, 0); }
    recent.push(e.data.top); if (recent.length > 5) recent.shift();
    // A card has to win several looks in a row, so one odd frame never counts.
    const sum = new Map(); for (const t of recent) for (const [i, s] of t.slice(0, 8)) sum.set(i, (sum.get(i) || 0) + s);
    const rank = [...sum].map(([i, s]) => [i, s / recent.length]).sort((a, b) => b[1] - a[1]);
    // Scanning foreign cards: the real one beats the US card with the same picture.
    if (cat.lang && rank[0] && !cat.rows[rank[0][0]].lang) { const j = rank.findIndex(q => cat.rows[q[0]].lang === cat.lang && rank[0][1] - q[1] < SAME); if (j > 0) rank.unshift(...rank.splice(j, 1)); }
    const [best] = rank, kind = i => !!cat.rows[i]?.lang;
    const now = e.data.top[0], nm = i => cat.rows[i]?.n, rival = best && rank.find(q => nm(q[0]) !== nm(best[0]) && kind(q[0]) === kind(best[0]))?.[1] || 0,
      sure = best && (recent.length >= 3 && best[1] >= SURE && now[1] >= SURE - .04 || recent.length === 5 && best[1] >= MAYBE && best[1] - rival >= LEAD && recent.every(t => t.slice(0, 4).some(q => q[0] === best[0] || nm(q[0]) === nm(best[0]) && t[0] === q)));
    if (!sure) {
      // Not sure: offer the likeliest few, if the same ones keep coming up.
      const often = i => recent.filter(t => t.some(q => q[0] === i)).length, names = new Set(), maybe = recent.length < 5 || best[1] < GUESS ? [] : rank.filter(q => often(q[0]) >= 4 && cat.rows[q[0]] && !names.has(nm(q[0])) && names.add(nm(q[0]))).slice(0, 4).map(q => cat.as(cat.rows[q[0]]));
      return onMatch(null, now[1], maybe);
    }
    const card = cat.as(cat.rows[best[0]]), near = rank.slice(1, 7).filter(r => r[1] > .45).map(([i, s]) => ({ card: cat.as(cat.rows[i]), s })).filter((r, i, a) => r.card && r.card !== card && a.findIndex(q => q.card === r.card) === i);
    onMatch({ card, s: best[1], near: near.map(n => n.card), twin: near.some(n => best[1] - n.s < TWIN), steady: recent.length === 5 }, now[1]);
  };
  worker.addEventListener('message', got);
  // Phones stop the camera for calls, other apps, or to save power. Notice, and start it again.
  const reopen = async () => {
    if (opening || dead) return; opening = true; onState('restarting');
    try { await open(); tries = 0; onState('ok'); } catch { if (++tries >= 3) onState('stopped'); } finally { opening = false; moved = performance.now(); rest = moved + 800 + tries * 1500; }
  };
  const watch = () => {
    const t = performance.now(); if (document.hidden || opening) { moved = asked = t; return; }
    if (busy && t - asked > 5000) { worker.removeEventListener('message', got); hire(); worker.addEventListener('message', got); busy = false; recent = []; }
    if (video.currentTime !== clock) { clock = video.currentTime; moved = t; } else if (video.paused && t - moved < 1200) video.play().catch(() => {});
    if ((stream?.getVideoTracks()[0]?.readyState === 'ended' || t - moved > 2500) && t > rest && tries < 3) reopen();
  };
  const tick = () => {
    if (dead) return; raf = requestAnimationFrame(tick); watch();
    if (busy || opening || !video.videoWidth || document.hidden || view && performance.now() - asked < 160) return;
    const v = video.getBoundingClientRect(), g = guide.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
    // A graded card: the label says exactly where the card is, wherever the case is held.
    if (onLabel && performance.now() - sought > 250) { sought = performance.now(); small.width = 240; small.height = Math.round(240 * video.videoHeight / video.videoWidth); sx.drawImage(video, 0, 0, small.width, small.height); const b = findLabel(sx.getImageData(0, 0, small.width, small.height)); if (b) { label = b; labelAt = sought; } else if (sought - labelAt > 900) label = null; onLabel(label && labelAt === sought ? label : null); }
    const in_ = label && !onLook && { w: label.w * video.videoWidth * .98, x: (label.x + label.w / 2) * video.videoWidth, y: label.y * video.videoHeight + label.w * video.videoWidth * 1.1 };
    const w = in_ ? in_.w * 1.4 : g.width * (view?.zoom || 1.4) / k, h = w * c.height / c.width, cx = in_ ? in_.x : (g.left + g.width / 2 - v.left - v.width / 2) / k + video.videoWidth / 2, cy = in_ ? in_.y : (g.top + g.height / 2 - v.top - v.height / 2) / k + video.videoHeight / 2;
    x.fillStyle = '#777'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(video, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height);
    if (view) { asked = performance.now(); return view.frame(x.getImageData(0, 0, c.width, c.height)); }
    const f = x.getImageData(0, 0, 168, 224); busy = true; asked = performance.now(); worker.postMessage({ [onLook ? 'teach' : 'frame']: { data: f.data, width: 168, height: 224 } }, [f.data.buffer]);
  };
  const wake = () => { if (document.hidden) return; tries = 0; clock = -1; moved = performance.now(); };
  const stop = () => { dead = true; cancelAnimationFrame(raf); worker.removeEventListener('message', got); document.removeEventListener('visibilitychange', wake); stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  document.addEventListener('visibilitychange', wake);
  try { await open(); } catch (e) { stop(); throw e; }
  moved = performance.now(); tick();
  const track = () => stream.getVideoTracks()[0];
  // The label, straightened and large enough to read.
  const paper = b => { const q = document.createElement('canvas'), W = video.videoWidth, H = video.videoHeight, w = b.w * W * 1.03, h = b.h * H * 1.06, z = 1000 / w; q.width = 1000; q.height = h * z; const y = q.getContext('2d'); y.imageSmoothingQuality = 'high'; y.translate(500, q.height / 2); y.scale(z, z); y.rotate(-b.a); y.drawImage(video, -(b.x + b.w / 2) * W, -(b.y + b.h / 2) * H); return q; };
  return { stop, paper, labels: f => { onLabel = f; }, forget: () => recent = [], looks: f => { onLook = f; recent = []; }, restart: () => { tries = 0; return reopen(); }, canLight: !!track()?.getCapabilities?.().torch, light: on => track().applyConstraints({ advanced: [{ torch: on }] }) };
}
