// Card pictures and the windows for one card: look at it, take it out, find one by name, add by hand.
import { el, btn, sheet, toast } from './ui.js';
import * as inv from './inv.js';
import * as cat from './catalog.js';
import { askPhoto, shrink } from './studio.js';
import { grader } from './grader.js';
// How much these cards went up or down lately.
export const trend = cs => { const t = cat.trend(cs); return el('small', { class: 'trend' + (t?.by > 0 ? ' up' : t?.by < 0 ? ' down' : '') }, t?.text || ''); };
export const day = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
export const n = (k, one, many = one + 's') => `${k.toLocaleString()} ${k === 1 ? one : many}`;
export const WHY = ['Traded', 'Sold', 'Gave away', 'Lost', 'Missing', 'Removed'];
export const COND = ['', 'Mint', 'Near mint', 'Lightly played', 'Played', 'Damaged'];

export function cardPic(c, big) {
  const d = el('div', { class: 'card' + (/holo/i.test(c.v || '') ? ' holo' : '') });
  const blank = () => el('div', { class: 'nopic' }, el('b', {}, c.n), el('small', {}, [c.sn, c.no && '#' + c.no].filter(Boolean).join(' ')));
  const img = c.ph ? '' : cat.imgOf(c);
  const put = src => { const i = el('img', { alt: `${c.n}${c.sn ? ', ' + c.sn : ''}`, draggable: false, decoding: 'async' }); if (!c.ph) { i.crossOrigin = 'anonymous'; i.loading = big ? 'eager' : 'lazy'; } i.onerror = () => { if (big && !i.dataset.low && !c.ph) { i.dataset.low = 1; i.src = cat.src(img); } else i.replaceWith(blank()); }; i.src = src; d.prepend(i); };
  if (c.ph) inv.photo(c.ph).then(s => s ? put(s) : d.prepend(blank())); else if (img) put(cat.src(img, big)); else d.prepend(blank());
  return d;
}
// A foreign card no list has is saved as the US card with the same picture, and says so.
export const line = c => [c.lang && cat.LANGS[c.lang], (c.lang && !cat.isJp(c.cid) && c.cid ? 'like ' : '') + (c.sn || ''), c.no && '#' + c.no].filter(Boolean).join(' · ');
// Set and number, with the language in front when it isn't English.
export const tag = c => `${c.lang ? cat.LANGS[c.lang] + ', ' : ''}${c.sn} #${c.no}`;
// Which language the cards are in. Shared by the scanners and the search, and remembered.
export function langPick(then) {
  const s = el('select', { 'aria-label': 'Card language', onchange: async () => { s.disabled = true; try { await cat.use(s.value); } catch { toast('That list could not load. Check your internet and try again.'); s.value = 'en'; await cat.use('en'); } s.disabled = false; then?.(); } }, Object.entries({ auto: 'Any, tell me', ...cat.LANGS }).map(([k, l]) => el('option', { value: k, selected: k === cat.choice() }, l))); return s;
}

// Deleting is for mistakes and trying things out. Taking out is for cards that really left.
export function deleteSheet(ids, then) {
  const one = inv.cards.get(ids[0]), what = ids.length === 1 ? one.n : n(ids.length, 'card');
  const d = sheet(`Delete ${what}?`, el('p', {}, `${ids.length === 1 ? 'It disappears' : 'They disappear'} from the app and its history, as if never added. To remember a card you traded or lost, use Take out instead.`), el('footer', {}, btn('Keep', () => d.close()), btn('Delete', async () => {
    d.close(); const undo = await inv.erase(ids); toast(`Deleted ${what}`, 'Undo', undo, 10000); then?.();
  }, { class: 'danger' })));
}
export function takeOutSheet(ids, then) {
  let why = 'Traded'; const who = el('input', { type: 'text', placeholder: 'Who got it? (optional)', 'aria-label': 'Who got it' }), seg = el('div', { class: 'seg' }), fill = () => seg.replaceChildren(...WHY.slice(0, 4).map(w => btn(w, () => { why = w; fill(); }, { on: w === why }))); fill();
  const one = inv.cards.get(ids[0]);
  const d = sheet(ids.length === 1 ? `Take out ${one.n}?` : `Take out ${n(ids.length, 'card')}?`, seg, who, el('p', { class: 'hint' }, 'It stays in Taken out, with the pocket it came from, so you can always put it back.'), el('footer', {}, btn('Delete instead', () => { d.close(); deleteSheet(ids, then); }, { class: 'danger' }), btn('Take out', async () => {
    d.close(); await inv.takeOut(ids, why, who.value.trim() ? { who: who.value.trim() } : {}); const e = inv.history()[0];
    toast(ids.length === 1 ? `${one.n} taken out` : `${n(ids.length, 'card')} taken out`, 'Undo', () => inv.undo(e.id), 9000); then?.();
  }, { class: 'primary' })));
}

export function cardSheet(id, { move, scan } = {}) {
  let c = inv.cards.get(id); if (!c) return; const pic = cardPic(c, true), price = el('b', { class: 'price' }), went = el('div'), facts = el('p', { class: 'hint' });
  pic.classList.add('big'); pic.onpointermove = e => { const r = pic.getBoundingClientRect(); pic.style.setProperty('--mx', (e.clientX - r.left) / r.width); pic.style.setProperty('--my', (e.clientY - r.top) / r.height); };
  const val = () => { const p = cat.price(c); price.textContent = p == null ? '' : `About ${cat.money(p)}${c.gr && c.val == null ? ' ungraded' : ''}${cat.asking(c) ? ', asking price' : ''}`; went.replaceChildren(trend([c])); facts.textContent = [c.gr && `${c.gr.by} ${c.gr.g}${c.gr.cert ? `, certificate ${c.gr.cert}` : ''}`, !c.gr && c.est && `Estimated PSA ${c.est}`, cat.rarity(c.cid), 'Added ' + day(c.at), c.from?.who && 'From ' + c.from.who].filter(Boolean).join(' · '); }; val();
  const v = el('select', { 'aria-label': 'Version', onchange: async e => { await inv.edit(id, { v: e.target.value }); c = inv.cards.get(id); val(); } }), vers = l => v.replaceChildren(...[...new Set([...l, ...cat.specials(c.cid).map(x => x[0]), c.v].filter(Boolean))].map(x => el('option', { selected: x === c.v }, x))); vers(cat.VERSIONS);
  if (c.cid) cat.details(c.cid).then(d => { if (d) { if (d.v.length) vers(d.v); val(); } });
  const q = el('select', { 'aria-label': 'Condition', onchange: e => inv.edit(id, { q: e.target.value }) }, COND.map(x => el('option', { value: x, selected: x === (c.q || '') }, x || 'Not set')));
  // Wrong language? The real card is used if a list has it, otherwise the US card with the same picture.
  const tongue = el('select', { 'aria-label': 'Language', onchange: async e => {
    const l = e.target.value === 'en' ? '' : e.target.value; try { await cat.use(cat.choice(), cat.PACKS); } catch { /* offline: the US card will do */ }
    const x = cat.sibling(c.cid, l); if (!x) { e.target.value = c.lang || 'en'; return toast('The app does not know this card in that language.'); }
    await inv.edit(id, { lang: '', ...cat.info(x) }); const m = inv.cards.get(id); if (m.b && inv.where(m) === 'Loose cards') await inv.moveIn([id], m.b); d.close(); cardSheet(id, { move });
  } }, Object.entries(cat.LANGS).map(([k, l]) => el('option', { value: k, selected: k === (c.lang || 'en') }, l)));
  const note = el('input', { type: 'text', value: c.note || '', placeholder: 'Add a note', 'aria-label': 'Note', onchange: e => inv.edit(id, { note: e.target.value.trim() }) });
  const own = el('input', { type: 'number', inputMode: 'decimal', min: 0, step: '0.01', value: c.val ?? '', placeholder: 'Automatic', 'aria-label': 'Your own value in dollars', onchange: async e => { await inv.edit(id, { val: e.target.value === '' ? null : +e.target.value }); c = inv.cards.get(id); val(); } });
  // A slab from a grading company.
  const slab = () => { const by = byS.value, g = by ? gS.value : ''; gS.hidden = !by; inv.edit(id, { gr: by ? { ...(by === c.gr?.by ? c.gr : {}), by, g } : null }).then(() => { c = inv.cards.get(id); val(); }); }, byS = el('select', { 'aria-label': 'Graded by', onchange: slab }, ['', 'PSA', 'BGS', 'CGC', 'SGC', 'TAG', 'Other'].map(x => el('option', { value: x, selected: x === (c.gr?.by || '') }, x || 'Not graded'))), gS = el('select', { 'aria-label': 'Grade', hidden: !c.gr, onchange: slab }, [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1].map(x => el('option', { value: String(x), selected: String(x) === c.gr?.g }, String(x))));
  const own_ = !c.cid || cat.isOwn(c.cid), learn = own_ && btn(c.fp ? 'Teach the scanner again' : 'Teach the scanner this card', async () => { d.close(); (await import('./scan.js')).scanner({ mode: 'look', lesson: inv.cards.get(id) }); }, { icon: 'scan', text: true });
  const check = !own_ && !c.lang && btn('Estimate the PSA grade', () => { d.close(); grader(c, async (v, est) => { await inv.edit(id, { q: v, est }); toast(`${c.n}: about PSA ${est}`); cardSheet(id, { move }); }); }, { icon: 'scan', text: true });
  const out = c.st === 'out';
  const d = sheet(c.n, el('div', { class: 'cardview' }, pic, el('div', { class: 'facts' }, el('p', {}, el('b', {}, line(c))), price, went, facts, el('p', {}, out ? `${c.out.why}${c.out.who ? ' to ' + c.out.who : ''} on ${day(c.out.at)}` : [inv.where(c), ...inv.shelfList().filter(b => b.dex && [...inv.dexCards(b.id).values()].some(x => x.id === id)).map(b => b.n)].join(' · ')),
    !out && el('div', { class: 'form2' }, !own_ && el('label', {}, 'Language', tongue), !own_ && el('label', {}, 'Version', v), el('label', {}, 'Condition', q), check, learn, el('label', {}, 'Professional grade', byS, gS), el('label', {}, 'Your own value', own), el('label', {}, 'Note', note)))),
    el('footer', {}, btn('Delete', () => { d.close(); deleteSheet([id]); }, { class: 'danger' }), out ? btn('Put it back', async () => { d.close(); await inv.putBack([id]); toast(`Back in ${inv.where(inv.cards.get(id))}`); }, { class: 'primary' }) : [
      (!cat.imgOf(c) || c.lang && !cat.isJp(c.cid)) && btn(c.ph ? 'Change photo' : 'Add a photo', async () => { const f = await askPhoto(); if (!f) return; try { const s = await shrink(f, 700); await inv.edit(id, { ph: await inv.savePhoto(s.data) }); d.close(); cardSheet(id, { move }); } catch (e) { toast(e.message); } }),
      btn('Add another', async () => { const { id: i, at, u, st, s, b, dx, from, note: nn, q: qq, gr, est, val: vv, out: oo, ...r } = c; const [m] = await inv.add([r], c.b, null); toast(`Added another ${c.n} to ${inv.where(m)}`); }),
      move && btn('Move', () => { d.close(); move(id); }), btn('Take out', () => { d.close(); takeOutSheet([id]); }, { class: 'primary' })])); return d;
}

// Finds a card by name, set or number. Resolves with a catalogue card, or null.
export const finder = (title = 'Find a card', { hand, start = '' } = {}) => new Promise(ok => {
  let got = null; const res = el('div', { class: 'grid pick' }), input = el('input', { type: 'text', value: start, placeholder: 'Try "charizard 151" or "pikachu 58/102"', 'aria-label': 'Search cards', autocomplete: 'off', enterKeyHint: 'search' });
  const go = () => { const l = cat.search(input.value, 60, cat.lang); res.replaceChildren(...l.map(c => el('button', { type: 'button', class: 'tile', onclick: () => { got = c; d.close(); } }, cardPic(cat.info(c)), el('b', {}, c.n), el('small', {}, c.as ? `US card: ${c.sn} #${c.no}` : tag(c))))); if (!l.length && input.value.trim()) res.append(el('p', { class: 'hint' }, 'No card matches that. Try fewer words.')); };
  let t; input.oninput = () => { clearTimeout(t); t = setTimeout(go, 180); };
  const d = sheet(title, el('div', { class: 'row lang' }, el('span', {}, 'Card language'), langPick(go)), input, hand && btn("It isn't in the list, add it by hand", () => { d.close(); handSheet(hand); }, { class: 'flat' }), res); d.classList.add('tall'); d.addEventListener('close', () => ok(got)); input.focus();
  cat.ready().then(() => cat.use(cat.choice())).then(() => input.value && go()).catch(() => toast('The card list could not load. Check your internet and try again.'));
});

// Any other trading card: sports, Magic, Yu-Gi-Oh, homemade.
export function handSheet(add, fill = {}) {
  let ph = null; const f = (p, l) => el('input', { type: 'text', placeholder: p, 'aria-label': l }), name = f('Name on the card', 'Name'), set = f('Game or set', 'Game or set'), no = f('Number (optional)', 'Number'), show = el('div', { class: 'handpic' }), err = el('p', { class: 'err', role: 'alert' });
  name.value = fill.n || ''; set.value = fill.sn || ''; no.value = fill.no || '';
  const d = sheet('Add a card by hand', el('p', { class: 'hint' }, 'For sports cards, other games, or anything the scanner does not know.'), name, set, no, show, btn('Take or choose a photo', async () => { const file = await askPhoto(); if (!file) return; try { ph = await shrink(file, 700); show.replaceChildren(el('img', { src: ph.data, alt: 'Card photo' })); } catch (e) { toast(e.message); } }), err,
    el('footer', {}, btn('Add card', async () => { if (!name.value.trim()) return err.textContent = 'Give the card a name first.'; const x = { cid: '', n: name.value.trim(), sn: set.value.trim(), no: no.value.trim(), img: '', v: 'Normal' }; if (ph) x.ph = await inv.savePhoto(ph.data);
      const key = c => `${c.n}|${c.sn}|${c.no}`.toLowerCase(), old = [...inv.cards.values()].find(c => !c.d && cat.isOwn(c.cid) && key(c) === key(x)); if (old) Object.assign(x, { cid: old.cid, fp: old.fp, ph: x.ph || old.ph }); d.close(); add(x); }, { class: 'primary' }))); name.focus();
}
// The usual version of a card, so adding is one tap.
export async function withVersion(x) { const d = x.cid ? await Promise.race([cat.details(x.cid), new Promise(k => setTimeout(k, 2500))]) : null; return { ...x, v: x.v || cat.kinds(x.cid, d)[0] }; }
