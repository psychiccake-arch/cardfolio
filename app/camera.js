// Live camera matching. Frames are looked at and thrown away: nothing is ever saved.
import * as cat from './catalog.js';
let worker, starting, waitLearn;
export const SURE = .7, TWIN = .05;
export const boot = () => starting ||= (async () => {
  const d = await cat.ready(); worker = new Worker('scanworker.js', { type: 'module' });
  worker.postMessage({ init: 1, P: d.P, codes: d.codes });
  worker.addEventListener('message', e => { if (e.data.learned) waitLearn?.(e.data); });
})().catch(e => { starting = null; throw e; });
export const learn = async urls => { await boot(); return new Promise(ok => { waitLearn = ok; worker.postMessage({ learn: urls }); }); };

export async function start(video, stage, guide, onMatch) {
  await boot();
  let stream = null, dead = false, busy = false, recent = [], raf = 0;
  const c = document.createElement('canvas'); c.width = 168; c.height = 224; const x = c.getContext('2d', { willReadFrequently: true });
  const open = async () => {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (dead) return stream.getTracks().forEach(t => t.stop());
    video.srcObject = stream; await video.play().catch(() => {});
    const t = stream.getVideoTracks()[0]; if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  };
  const got = e => {
    if (!e.data.top) return; busy = false; if (dead) return;
    recent.push(e.data.top); if (recent.length > 5) recent.shift();
    // A card has to win several looks in a row, so one odd frame never counts.
    const sum = new Map(); for (const t of recent) for (const [i, s] of t.slice(0, 8)) sum.set(i, (sum.get(i) || 0) + s);
    const rank = [...sum].map(([i, s]) => [i, s / recent.length]).sort((a, b) => b[1] - a[1]), [best] = rank;
    const now = e.data.top[0], sure = recent.length >= 3 && best && best[1] >= SURE && now[1] >= SURE - .04;
    if (!sure) return onMatch(null, now[1]);
    const card = cat.rows[best[0]], near = rank.slice(1, 7).filter(r => r[1] > .45).map(([i, s]) => ({ card: cat.rows[i], s })).filter(r => r.card);
    onMatch({ card, s: best[1], near: near.map(n => n.card), twin: near.some(n => best[1] - n.s < TWIN), steady: recent.length === 5 }, now[1]);
  };
  worker.addEventListener('message', got);
  const tick = () => {
    if (dead) return; raf = requestAnimationFrame(tick);
    if (busy || !video.videoWidth || document.hidden) return;
    const v = video.getBoundingClientRect(), g = guide.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
    const w = g.width * 1.4 / k, h = w * 4 / 3, cx = (g.left + g.width / 2 - v.left - v.width / 2) / k + video.videoWidth / 2, cy = (g.top + g.height / 2 - v.top - v.height / 2) / k + video.videoHeight / 2;
    x.fillStyle = '#777'; x.fillRect(0, 0, 168, 224); x.imageSmoothingQuality = 'high'; x.drawImage(video, cx - w / 2, cy - h / 2, w, h, 0, 0, 168, 224);
    const f = x.getImageData(0, 0, 168, 224); busy = true; worker.postMessage({ frame: { data: f.data, width: 168, height: 224 } }, [f.data.buffer]);
  };
  const wake = () => { if (!document.hidden && !dead && stream?.getVideoTracks()[0].readyState === 'ended') open().catch(() => {}); };
  const stop = () => { dead = true; cancelAnimationFrame(raf); worker.removeEventListener('message', got); document.removeEventListener('visibilitychange', wake); stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  document.addEventListener('visibilitychange', wake);
  try { await open(); } catch (e) { stop(); throw e; }
  tick();
  const track = () => stream.getVideoTracks()[0];
  return { stop, forget: () => recent = [], canLight: !!track()?.getCapabilities?.().torch, light: on => track().applyConstraints({ advanced: [{ torch: on }] }) };
}
