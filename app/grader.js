// The optional condition check: the camera looks at the back for worn corners and edges, then one question about the surface.
import { el, btn, sheet } from './ui.js';
import * as cam from './camera.js';
import { look, combine, condition, SURFACE, GW, GH } from './grade.js';
const NEED = 9;
export function grader(card, save, done = () => {}) {
  let c = null, looks = [], miss = 0, over = false; const video = el('video', { muted: true, playsInline: true, autoplay: true }), guide = el('div', { class: 'guide' }, el('i'), el('i'), el('i'), el('i')), tip = el('p', { class: 'tip', role: 'status' }, 'Starting the camera…'), bar = el('progress', { max: NEED, value: 0, 'aria-label': 'Progress' });
  const say = s => { if (tip.textContent !== s) tip.textContent = s; }, stage = el('div', { class: 'cam' }, video, guide, tip);
  const d = el('dialog', { class: 'scan' }, stage, el('header', {}, btn('Close condition check', () => d.close(), { icon: 'close', class: 'glass' }), el('b', { class: 'grow ttl' }, `Condition of ${card.n}`)), el('div', { class: 'under' }, el('p', {}, 'Show the ', el('b', {}, 'back'), ' of the card, out of its sleeve, on something that is not blue.'), bar));
  d.addEventListener('close', () => { over = true; c?.stop(); d.remove(); done(); }); document.body.append(d); d.showModal();
  const frame = pic => {
    if (over) return; const r = look(pic); if (!r) { if (++miss > 5) { looks = []; bar.value = 0; guide.classList.remove('on'); } return say(miss > 40 ? 'Keep the blue border in the frame, away from glare. If it is very worn, pick the condition yourself' : 'Fit the back of the card inside the frame'); }
    miss = 0; looks.push(r); bar.value = looks.length; guide.classList.add('on'); say('Keep it there and tilt it a little'); if (looks.length >= NEED) { over = true; const w = combine(looks); d.close(); ask(w); }
  };
  const ask = w => {
    let surface = 'Looks clean'; const seg = el('div', { class: 'menu' }), out = el('p', { class: 'price' }), cw = w.corners, words = [cw ? `${cw} worn ${cw === 1 ? 'corner' : 'corners'}` : 'Corners look sharp', w.edge < .02 ? 'edges look clean' : w.edge < .12 ? 'light edge wear' : 'clear edge wear'].join(', ');
    const fill = () => { seg.replaceChildren(...Object.keys(SURFACE).map(k => btn(k, () => { surface = k; fill(); }, { on: k === surface }))); out.textContent = condition(w, surface); }; fill();
    const s = sheet('Suggested condition', el('p', {}, `From the back: ${words}.`, w.hidden > .25 ? ' Glare hid part of the edge, so check that yourself.' : ''), el('h3', {}, 'Now look at the front. What do you see?'), seg, el('h3', {}, 'Suggestion'), out, el('p', { class: 'hint' }, 'An estimate to save you time, not an official grade. It cannot see fine scratches, so it never suggests Mint.'),
      el('footer', {}, btn('Check again', () => { s.close(); grader(card, save); }), btn('Use this', () => { s.close(); save(condition(w, surface)); }, { class: 'primary' })));
  };
  cam.start(video, stage, guide, () => {}, k => { if (k === 'stopped') { say('The camera stopped. Tap here to start it again'); tip.onclick = () => { tip.onclick = null; c?.restart(); }; } }, { w: GW, h: GH, frame }).then(x => { if (over) return x.stop(); c = x; say('Fit the back of the card inside the frame'); }).catch(e => say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for Cardfolio in your browser or phone settings.' : "The camera couldn't start. Close this and try again."));
}
