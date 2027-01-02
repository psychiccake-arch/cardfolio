// The Pokédex: a binder with a place for every Pokémon. Cards in it stay in their own binder. The card only
// remembers which place it fills (dx: { binder id: [numbers] }), so a card that leaves the collection leaves here too.
import { el, btn, sheet, toast } from './ui.js';
import * as inv from './inv.js';
import * as cat from './catalog.js';
import NAMES from './dexnames.js';
import { cardPic, cardSheet, finder, withVersion, line, n, trend } from './sheets.js';
export const COUNT = NAMES.length;
const REGIONS = { Kanto: [1, 151], Johto: [152, 251], Hoenn: [252, 386], Sinnoh: [387, 493], Unova: [494, 649], Kalos: [650, 721], Alola: [722, 809], Galar: [810, 898], Hisui: [899, 905], Paldea: [906, 1025] };
const ART = 'raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/';
// Small copies, about 12 KB each. The full picture is the way out if that service is down.
export const art = i => `https://wsrv.nl/?url=${ART}${i}.png&w=240&output=webp&q=75`;
export const arts = () => NAMES.map((_, i) => art(i + 1));

// ---- which Pokémon is on a card ----
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/\s*([♀♂])/g, '$1 ').replace(/[^a-z0-9♀♂]+/g, ' ').trim();
const ID = new Map(NAMES.map((x, i) => [flat(x), i + 1])); for (const [k, i] of [['nidoran f', 29], ['nidoranf', 29], ['nidoran m', 32], ['nidoranm', 32], ['porygonz', 474], ['porygon 2', 233]]) ID.set(k, i);
const LONG = Math.max(...[...ID.keys()].map(k => k.split(' ').length)), known = new Map();
// Trainer cards that only have a Pokémon in their name.
const NOT = /\bspirit link\b|\bdoll\b|\brotom (dex|phone|bike)\b/;
export function species(name) {
  if (known.has(name)) return known.get(name); const t = flat(name || ''), w = t.split(' '), out = [];
  if (!NOT.test(t)) for (let i = 0; i < w.length; i++) for (let k = Math.min(LONG, w.length - i); k; k--) { const s = ID.get(w.slice(i, i + k).join(' ')); if (s) { if (!out.includes(s)) out.push(s); i += k - 1; break; } }
  known.set(name, out); return out;
}
const byWorth = (a, b) => (cat.price(b) || 0) - (cat.price(a) || 0) || a.at - b.at;
// Number -> your cards of that Pokémon, and number -> the card chosen for it.
export function state(bid) {
  const own = new Map(), got = inv.dexCards(bid); for (const c of inv.dexPool(bid)) for (const s of species(c.n)) own.has(s) ? own.get(s).push(c) : own.set(s, [c]); return { own, got };
}
// 'Illustrated and Loose cards', or '' when it takes all cards.
export const fromText = bid => inv.dexFrom(bid).map(i => i ? inv.binder(i).n : 'Loose cards').join(' and ');
const no = i => '#' + String(i).padStart(3, '0');

// ---- the page ----
export function dexPage(main, bid, { back, edit, scan }) {
  let region = 'All', only = 'All', q = ''; const B = () => inv.binder(bid), cells = new Map();
  const sum = el('b', { class: 'price' }), count = el('span', { class: 'grow' }), pct = el('span'), bar = el('progress', { max: 1, 'aria-label': 'Pokédex progress' }), went = el('div', { class: 'dexworth' }), from = btn('', edit, { class: 'pill from' }), every = el('div'), grid = el('div', { class: 'dexgrid' }), none = el('p', { class: 'hint empty', hidden: true }, 'No Pokémon match that.');
  const input = el('input', { type: 'search', placeholder: 'Search by name or number', 'aria-label': 'Search Pokémon', oninput: () => { q = input.value; fill(); } });
  const show = el('select', { 'aria-label': 'Show', onchange: () => { only = show.value; fill(); } }, ['All', 'In the Pokédex', 'Ready to add', 'Missing'].map(x => el('option', {}, x)));
  const seg = el('div', { class: 'seg regions' }), segs = () => seg.replaceChildren(...['All', ...Object.keys(REGIONS)].map(r => btn(r, () => { region = r; for (const b of seg.children) b.setAttribute('aria-pressed', String(b.textContent === r)); fill(); }, { on: r === region })));
  function cell(i, c, can) {
    const key = c ? c.id + c.u : can ? 'can' : 'none', old = cells.get(i); if (old?.key === key) return old.node;
    const name = NAMES[i - 1], pic = () => { const m = el('img', { alt: '', crossOrigin: 'anonymous', loading: 'lazy', decoding: 'async', draggable: false }); m.onerror = () => { m.onerror = () => m.remove(); m.src = 'https://' + ART + i + '.png'; }; m.src = art(i); return m; };
    const node = el('button', { type: 'button', class: 'mon' + (c ? ' got' : can ? ' can' : ''), 'aria-label': `${name}, ${c ? 'in the Pokédex' : can ? 'add card' : 'missing'}`, onclick: () => tap(i) }, el('span', { class: 'monpic' }, c ? cardPic(c) : pic(), !c && el('span', { class: 'tagged' }, can ? 'Add card' : 'Missing')), el('b', {}, name), el('small', {}, no(i)));
    cells.set(i, { key, node }); return node;
  }
  function fill() {
    const { own, got } = state(bid), [a, z] = REGIONS[region] || [1, COUNT], w = flat(q), num = /^#?\d+$/.test(q.trim()) ? +q.trim().replace('#', '') : 0, list = [], ready = []; let have = 0;
    for (let i = a; i <= z; i++) { const c = got.get(i), can = !c && own.has(i); if (c) have++; if (can) ready.push(i); if (num ? i !== num : w && !flat(NAMES[i - 1]).includes(w)) continue; if (only !== 'All' && only !== (c ? 'In the Pokédex' : can ? 'Ready to add' : 'Missing')) continue; list.push(cell(i, c, can)); }
    const of = z - a + 1, l = [...new Set([...got].filter(([i]) => i >= a && i <= z).map(([, c]) => c))]; sum.textContent = cat.money(cat.total(l)); went.replaceChildren(trend(l)); from.textContent = `Cards from: ${fromText(bid) || 'all my cards'}`; count.textContent = `${have} of ${of.toLocaleString()}`; pct.textContent = `${have && have < of ? Math.min(99, Math.max(1, Math.round(have / of * 100))) : have / of * 100}% complete`; bar.value = have / of;
    every.replaceChildren(ready.length ? btn(`Add all ${ready.length} you already own`, async () => { const undo = await inv.setDex(bid, ready.map(i => [i, own.get(i).sort(byWorth)[0].id])); toast(`${ready.length} Pokémon added`, 'Undo', undo, 9000); }, { class: 'primary wide' }) : ''); grid.replaceChildren(...list); none.hidden = !!list.length;
  }
  const put = async (i, c) => { const undo = await inv.setDex(bid, [[i, c.id]]); toast(`${c.n} is in your ${B().n}. It stays in ${inv.where(c).toLowerCase() === 'loose cards' ? 'your loose cards' : inv.where(c)}.`, 'Undo', undo, 7000); };
  function tap(i) {
    const { own, got } = state(bid), c = got.get(i), l = (own.get(i) || []).sort(byWorth), name = NAMES[i - 1];
    if (!l.length && !c) return missing(i, name); if (!c && l.length === 1) return put(i, l[0]); if (c && !l.includes(c)) l.unshift(c);
    const d = sheet(`${no(i)} ${name}`, el('p', {}, c ? l.length > 1 ? 'Tap another card to show that one instead.' : 'This card is in your Pokédex.' : `You have ${n(l.length, 'card')}. Which one goes in the Pokédex?`), el('div', { class: 'grid pick' }, l.map(x => el('button', { type: 'button', class: 'tile' + (x === c ? ' on' : ''), 'aria-pressed': c ? String(x === c) : null, onclick: () => { d.close(); x === c ? cardSheet(c.id) : put(i, x); } }, cardPic(x), el('b', {}, x.n), el('small', {}, [line(x), cat.money(cat.price(x)), inv.where(x)].filter(Boolean).join(' · '))))),
      c && el('footer', {}, btn('Take out of the Pokédex', async () => { d.close(); const undo = await inv.setDex(bid, [[i, null]]); toast(`${name} taken out of the Pokédex. You still have the card.`, 'Undo', undo, 7000); }), btn('Open the card', () => { d.close(); cardSheet(c.id); }, { class: 'primary' })));
  }
  function missing(i, name) {
    const to = inv.dexFrom(bid)[0] || '', else_ = inv.alive().filter(c => species(c.n).includes(i)).sort(byWorth)[0];
    const add = async x => { const fits = species(x.n).includes(i), [m] = await inv.add([{ ...await withVersion(x), ...(fits ? { dx: { [bid]: [i] } } : {}) }], to), at = inv.binder(m.b)?.n || 'your loose cards', shown = fits && inv.dexCards(bid).get(i)?.id === m.id; toast(shown ? `${m.n} is in ${B().n} and in ${at}` : fits ? `${m.n} is in ${at}. Move it to ${fromText(bid)} to show it here.` : `${m.n} is in ${at}. It is not a ${name}, so the Pokédex did not change.`); };
    const d = sheet(`${no(i)} ${name}`, el('p', {}, else_ ? `You have a ${name} in ${inv.where(else_) === 'Loose cards' ? 'your loose cards' : inv.where(else_)}, but this Pokédex only takes cards from ${fromText(bid)}.` : `You don't have a ${name} card yet. Got one? Add it here.`), el('div', { class: 'menu' }, btn('Scan a card', () => { d.close(); scan(to); }, { icon: 'scan', text: true }), btn('Find it by name', async () => { d.close(); const x = await finder(`Find a ${name}`, { hand: add, start: name }); if (x) add(cat.info(x)); }, { icon: 'find', text: true })), el('p', { class: 'hint' }, `After scanning, ${name} says "Add card" here.`));
  }
  main.replaceChildren(el('header', { class: 'head slim' }, btn('All binders', back, { icon: 'back', class: 'flat' }), el('div', { class: 'grow' }, el('h2', {}, B().n)), btn('Customize', edit, { icon: 'edit', class: 'flat' })), el('div', { class: 'row tools' }, input, show), seg, el('div', { class: 'row dexsum' }, count, pct), bar, el('p', { class: 'dexworth' }, 'Worth about ', sum), went, from, every, grid, none);
  segs(); fill(); return { stop() {}, redraw: () => inv.binder(bid) ? fill() : back(), at: 0 };
}
