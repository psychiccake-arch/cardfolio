// The optional condition check: the camera looks at the back for worn corners and edges, then it guesses a PSA number.
import { el, btn, sheet } from './ui.js';
import * as cam from './camera.js';
import { look, combine, condition, psa, SURFACE, GW, GH } from './grade.js';
const NEED = 9;
export function grader(card, save, done = () => {}) {
  let c = null, looks = [], miss = 0, over = false; const video = el('video', { muted: true, playsInline: true, autoplay: true }), guide = el('div', { class: 'guide' }, el('i'), el('i'), el('i'), el('i')), tip = el('p', { class: 'tip', role: 'status' }, 'Starting the camera…'), bar = el('progress', { max: NEED, value: 0, 'aria-label': 'Progress' });
  const say = s => { if (tip.textContent !== s) tip.textContent = s; }, stage = el('div', { class: 'cam' }, video, guide, tip);
  const d = el('dialog', { class: 'scan' }, stage, el('header', {}, btn('Close condition check', () => d.close(), { icon: 'close', class: 'glass' }), el('b', { class: 'grow ttl' }, `PSA estimate: ${card.n}`)), el('div', { class: 'under' }, el('p', {}, 'Show the ', el('b', {}, 'back'), ' of the card, out of its sleeve, on something that is not blue.'), bar));
  d.addEventListener('close', () => { over = true; c?.stop(); d.remove(); done(); }); document.body.append(d); d.showModal();
  const frame = pic => {
    if (over) return; const r = look(pic); if (!r) { if (++miss > 5) { looks = []; bar.value = 0; guide.classList.remove('on'); } return say(miss > 40 ? 'Keep the blue border in the frame, away from glare. If it is very worn, pick the condition yourself' : 'Fit the back of the card inside the frame'); }
    miss = 0; looks.push(r); bar.value = looks.length; guide.classList.add('on'); say('Keep it there and tilt it a little'); if (looks.length >= NEED) { over = true; const w = combine(looks); d.close(); ask(w); }
  };
  const ask = w => {
    let surface = 'Looks clean'; const seg = el('div', { class: 'seg' }), big = el('p', { class: 'psa' }), range = el('p', { class: 'hint' }), cw = w.corners, words = [cw ? `${cw} worn ${cw === 1 ? 'corner' : 'corners'}` : 'Corners look sharp', w.edge < .012 ? 'edges look clean' : w.edge < .12 ? 'light edge wear' : 'clear edge wear'].join(', ');
    const fill = () => { const p = psa(w, surface); seg.replaceChildren(...Object.keys(SURFACE).map(k => btn(k, () => { surface = k; fill(); }, { on: k === surface }))); big.textContent = `PSA ${p.g}`; range.textContent = `Most likely between ${p.low} and ${p.high}.`; }; fill();
    const s = sheet('Estimated grade', big, range, el('p', {}, `${words}.`, w.hidden > .25 ? ' Glare hid part of the edge, so check that yourself.' : ''), el('h3', {}, 'Any marks on the front? This changes the number.'), seg, el('p', { class: 'hint' }, 'This is a guess from the back of the card, not a grade from PSA. They also judge front centering and tiny surface marks that a phone video cannot show, so do not buy, sell or pay for grading on this alone.'),
      el('footer', {}, btn('Check again', () => { s.close(); grader(card, save); }), btn('Save', () => { const { g } = psa(w, surface); s.close(); save(condition(g), g); }, { class: 'primary' })));
  };
  cam.start(video, stage, guide, () => {}, k => { if (k === 'stopped') { say('The camera stopped. Tap here to start it again'); tip.onclick = () => { tip.onclick = null; c?.restart(); }; } }, { w: GW, h: GH, frame }).then(x => { if (over) return x.stop(); c = x; say('Fit the back of the card inside the frame'); }).catch(e => say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for Cardfolio in your browser or phone settings.' : "The camera couldn't start. Close this and try again."));
}
