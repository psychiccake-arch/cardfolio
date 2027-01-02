import { el, btn, icon, sheet, toast, swatches } from './ui.js';
import * as db from './store.js';
import * as inv from './inv.js';
import * as cat from './catalog.js';
import * as sync from './sync.js';
import * as net from './net.js';
import { learn } from './camera.js';
import { coverCanvas, FONTS } from './covers.js';
import { studio, COLORS } from './studio.js';
import { book } from './book.js';
import { scanner } from './scan.js';
import { pageScanner } from './pages.js';
import { enroll } from './own.js';
import { dexPage, arts, COUNT } from './dex.js';
import { cardPic, cardSheet, takeOutSheet, deleteSheet, finder, withVersion, line, day, n, WHY, trend } from './sheets.js';
const $ = s => document.querySelector(s), main = $('#main'), nav = $('#nav');
let tab = 'binders', openId = null, bk = null, moving = null, checking = null;
const GRIDS = { '3x3': '9 pockets (3 x 3)', '2x2': '4 pockets (2 x 2)', '4x3': '12 pockets (4 x 3)', '4x4': '16 pockets (4 x 4)', '1x1': '1 big pocket' };
const PAGES = ['#23262e', '#f4f1ea', '#1f3350', '#3b1f2b', '#20402f', '#cfd8e3', '#f7d9e3', '#d9ccf0'];

// ---------- tabs ----------
const TABS = [['binders', 'Binders', 'binder'], ['cards', 'Cards', 'cards'], ['scan', 'Scan', 'scan'], ['trades', 'Trades', 'swap'], ['more', 'More', 'gear']];
const drawNav = () => nav.replaceChildren(...TABS.map(([k, l, i]) => { const b = btn(l, () => k === 'scan' ? scan(openId && !inv.binder(openId)?.dex ? { bid: openId } : {}) : go(k), { icon: i, text: true, on: k === 'scan' ? null : k === tab, class: k === 'scan' ? 'scanbtn' : '' }); return b; }));
function go(k) { bk?.stop(); bk = null; openId = null; moving = checking = null; tab = k; document.body.dataset.tab = k; drawNav(); draw(); main.scrollTop = 0; }
const scan = o => { scanner(o); };
function draw() { if (openId) return; ({ binders: shelf, cards: cardsTab, trades: tradesTab, more: moreTab })[tab](); }
const syncBtn = () => { const b = el('button', { type: 'button', class: 'sync', onclick: () => net.off() ? offSheet() : syncSheet() }, icon('cloud'), el('b')); setTimeout(showSync); return b; };
const worth = l => { const v = cat.total(l); return n(l.length, 'card') + (v ? `, worth about ${cat.money(v)}` : ''); };
const head = (t, ...x) => el('header', { class: 'head' }, el('h1', {}, t), el('div', { class: 'grow' }), ...x);

// ---------- binders ----------
function shelf() {
  const l = inv.shelfList(), all = inv.alive(), loose = inv.loose().length;
  main.replaceChildren(head('Cardfolio', syncBtn()), all.length ? el('p', { class: 'sum' }, el('span', {}, worth(all), trend(all)), loose ? btn(`${loose} loose`, () => { filter = 'loose'; go('cards'); }, { class: 'pill' }) : '') : el('p', { class: 'sum' }, l.length ? 'Scan a card to start filling your binders.' : 'Make your first binder, then scan cards into it.'),
    el('div', { class: 'shelf' }, l.map(b => { const d = b.dex && inv.dexCards(b.id), l = d ? [...new Set(d.values())] : inv.inBinder(b.id), v = cat.total(l); return el('article', {}, el('button', { type: 'button', class: 'cover', 'aria-label': `Open ${b.n}`, onclick: () => openBinder(b.id) }, coverCanvas(b)), el('div', { class: 'row' }, el('div', { class: 'grow' }, el('b', {}, b.n), el('small', {}, d ? `${d.size} of ${COUNT.toLocaleString()}` : b.want ? `${inv.layout(b.id).size} of ${b.want.length}` : n(l.length, 'card')), v ? el('small', { class: 'worth' }, cat.money(v)) : ''), btn(`Customize ${b.n}`, () => editBinder(b), { icon: 'edit', class: 'flat' }))); }),
      el('article', {}, el('button', { type: 'button', class: 'cover new', onclick: () => editBinder() }, icon('plus'), 'New binder'))));
}
function editBinder(old) {
  const b = old ? structuredClone(old) : { n: '', col: COLORS[Math.floor(Math.random() * 9)], col2: '#ffffff', pat: 'Rays', font: 'Nunito', grid: [3, 3], pages: 20, pg: PAGES[0], cv: { items: [] } };
  const name = el('input', { type: 'text', value: b.auto ? '' : b.n, maxLength: 40, placeholder: 'You can leave this empty', 'aria-label': 'Binder name', oninput: () => typed() }), preview = el('div', { class: 'preview' }); let t;
  const typed = () => { b.n = name.value; b.cv.noname = !b.n.trim(); shown.checked = !b.cv.noname; shown.disabled = !b.n.trim(); clearTimeout(t); t = setTimeout(art, 250); };
  const art = () => preview.replaceChildren(coverCanvas(name.value.trim() ? b : { ...b, n: '', cv: { ...b.cv, noname: true } }, 300));
  const shown = el('input', { type: 'checkbox', checked: !!name.value && !b.cv.noname, disabled: !name.value, onchange: () => { b.cv.noname = !shown.checked; art(); } });
  const grid = el('select', { 'aria-label': 'Pockets on a page', onchange: () => b.grid = grid.value.split('x').map(Number) }, Object.entries(GRIDS).map(([k, l]) => el('option', { value: k, selected: k === b.grid.join('x') }, l)));
  const pages = el('input', { type: 'number', inputMode: 'numeric', min: 1, max: 200, value: b.pages, 'aria-label': 'Number of pages' }), font = el('select', { 'aria-label': 'Name font', onchange: () => { b.font = font.value; art(); } }, FONTS.map(f => el('option', { value: f, selected: f === b.font, style: `font-family:"${f}"` }, f)));
  const pg = el('div', {}), paper = () => pg.replaceChildren(swatches(PAGES, b.pg, (c, more) => { b.pg = c; if (!more) paper(); }, true)); paper();
  const kind = el('select', { 'aria-label': 'Kind of binder', onchange: () => { setRow.hidden = kind.value !== 'set'; pagesRow.hidden = kind.value !== 'own'; b.dex = kind.value === 'dex' ? 1 : undefined; for (const r of paged) r.hidden = !!b.dex; pool.hidden = !b.dex; if (b.dex) { if (!touched) Object.assign(b, { col: '#d8322f', col2: '#d9d5cc', pat: 'Ball' }); if (!name.value || name.dataset.auto) { name.value = 'Pokédex'; name.dataset.auto = 1; typed(); } art(); } else if (name.dataset.auto && name.value === 'Pokédex') { name.value = ''; typed(); } } }, el('option', { value: 'own' }, 'My own order'), el('option', { value: 'set' }, 'Complete a set'), el('option', { value: 'dex' }, 'Pokédex, a place for every Pokémon'));
  const which = el('select', { 'aria-label': 'Set' }), setRow = el('label', { hidden: true }, 'Set', which), pagesRow = el('label', { hidden: !!old?.want }, 'Pages', pages);
  if (!old) cat.ready().then(() => { const g = new Map(); for (const s of [...cat.sets].reverse()) { if (!s.cards.length) continue; if (!g.has(s.era)) g.set(s.era, el('optgroup', { label: s.era })); g.get(s.era).append(el('option', { value: s.id }, `${s.name} (${s.cards.length})`)); } which.replaceChildren(...g.values()); which.onchange = () => { if (!name.value || name.dataset.auto) { b.n = name.value = cat.sets.find(s => s.id === which.value).name; name.dataset.auto = 1; typed(); } }; }).catch(() => {});
  const stack = el('input', { type: 'checkbox', checked: b.stack !== false }), paged = [el('label', { hidden: !!b.dex }, 'Page size', grid), el('div', { class: 'lab', hidden: !!b.dex }, 'Page color', pg), !old?.want && el('label', { class: 'chk', hidden: !!b.dex }, stack, 'Keep doubles in one pocket')].filter(Boolean); let touched = !!old; if (b.dex) pagesRow.hidden = true;
  // Which binders a Pokédex takes its cards from. Nothing chosen means all of them.
  const from = new Set(b.dex ? inv.dexFrom(b.id) : []), pool = el('div', { class: 'lab pool', hidden: !b.dex }), pools = () => { const box = (t, on, f) => el('label', { class: 'chk' }, el('input', { type: 'checkbox', checked: on, onchange: f }), t); pool.replaceChildren('Use cards from', box('All my cards', !from.size, e => { from.clear(); pools(); }), ...[...inv.binderList().map(x => [x.id, x.n]), ['', 'Loose cards']].map(([i, t]) => box(t, from.has(i), e => { e.target.checked ? from.add(i) : from.delete(i); pools(); }))); }; pools();
  const err = el('p', { class: 'err', role: 'alert' });
  const save = async () => {
    if (!b.dex) delete b.dex; else { b.pages = pages.value = 1; b.from = [...from]; }
    b.n = name.value.trim(); if (b.n) delete b.auto; else {
      // No name: nothing on the cover, and a plain number so the lists still have something to call it.
      b.n = old?.auto ? old.n : (() => { const used = new Set(inv.shelfList().map(x => x.n)); let i = 1; while (used.has(`Binder ${i}`)) i++; return `Binder ${i}`; })(); b.auto = 1; b.cv.noname = true; }
    if (!old && kind.value === 'set') { const s = cat.sets.find(x => x.id === which.value); if (!s) { err.textContent = 'The set list is still loading. Try again in a moment.'; return; } b.want = s.cards.map(c => [c.cid, c.n, c.no, c.img ? 1 : 0]); b.set = s.id; }
    b.pages = b.want ? Math.ceil(b.want.length / inv.pocketsOf(b)) : Math.max(1, Math.min(200, Math.round(+pages.value) || 20));
    if (old) { const fresh = inv.binder(old.id); b.u = fresh.u; b.chk = fresh.chk; const k = inv.pockets(old.id).size; if (b.pages * inv.pocketsOf(b) < k) { err.textContent = `This binder uses ${n(k, 'pocket')}. It needs at least ${n(Math.ceil(k / inv.pocketsOf(b)), 'page')}.`; return; } }
    const was = b.stack !== false; if (!old) b.stack = stack.checked; const id = await inv.saveBinder(b); if (old && !b.want && !b.dex && stack.checked !== was) await inv.gather(id, stack.checked); d.close(); if (!old) { if (!b.dex) localStorage.setItem('scanbinder', id); openBinder(id); } else if (openId) openBinder(id, bk?.at);
  };
  const d = sheet(old ? 'Customize binder' : 'New binder', el('div', { class: 'binderform' }, el('div', {}, preview, btn('Design the cover', () => studio({ ...b, n: name.value.trim(), cv: { ...b.cv, noname: b.cv.noname || !name.value.trim() } }, { pickCard: () => finder('Pick a card for the cover'), done: x => { touched = true; Object.assign(b, { col: x.col, col2: x.col2, pat: x.pat, cv: x.cv }); shown.checked = !!name.value && !b.cv.noname; art(); } }), { icon: 'paint', text: true, class: 'wide' })),
    el('div', { class: 'form2' }, el('label', {}, 'Name (optional)', name), el('label', { class: 'chk' }, shown, 'Show the name on the cover'), !old && el('label', {}, 'Kind', kind), !old && setRow, el('label', {}, 'Name font', font), pagesRow, pool, paged)), err,
    el('footer', {}, old && btn('Delete binder', async () => { d.close(); await inv.dropBinder(old.id); go('binders'); toast(old.dex ? `Deleted ${old.n}. Your cards stay where they are.` : `Deleted ${old.n}. Its cards are now loose.`, 'Undo', () => inv.undropBinder(old.id), 10000); }, { class: 'danger' }), old && !old.want && !old.dex && btn('Organize', () => { d.close(); organize(old.id); }), btn(old ? 'Save' : 'Create binder', save, { class: 'primary' })));
  art(); if (!old) name.focus();
}
const { BY } = inv, ORDER = { '': 'My own order', 'Name': 'A to Z', 'Set and number': 'Set and number', 'Value, highest first': 'Value, highest first', 'Oldest first': 'Oldest first' };
const organize = id => { const b = inv.binder(id), d = sheet('Organize this binder', el('p', {}, 'New cards go to the right place on their own. Your own order is remembered, so you can switch back any time.'), el('div', { class: 'menu' }, Object.entries(ORDER).map(([k, l]) => btn(l, async () => { d.close(); await inv.saveBinder({ ...inv.binder(id), order: k }); toast(k ? `Showing ${b.n}: ${l}` : `${b.n} is back in your own order`); }, { on: (b.order || '') === k })))); };
// Every copy of one card. Tap one to open it.
function stackSheet(ids, o = {}) {
  if (ids.length === 1) return cardSheet(ids[0], o);
  const l = ids.map(i => inv.cards.get(i)).filter(c => c?.st === 'in' && !c.d); if (l.length < 2) return l[0] && cardSheet(l[0].id, o); const v = cat.total(l);
  const d = sheet(`${l[0].n}, ${l.length} copies`, el('p', {}, line(l[0]), v ? `. Together about ${cat.money(v)}.` : '.'), el('div', { class: 'grid pick' }, l.map(c => el('button', { type: 'button', class: 'tile', onclick: () => { d.close(); cardSheet(c.id, o); } }, cardPic(c), el('b', {}, [c.gr ? `${c.gr.by} ${c.gr.g}` : c.v || 'Normal', c.q].filter(Boolean).join(', ')), el('small', {}, [cat.money(cat.price(c)), inv.where(c)].filter(Boolean).join(' · '))))), o.move && o.whole && el('footer', {}, btn('Move them all', () => { d.close(); o.move(l.map(c => c.id)); })));
}

// ---------- inside a binder ----------
function openBinder(id, start) {
  bk?.stop(); openId = id; tab = 'binders'; document.body.dataset.tab = 'book'; drawNav();
  const b = inv.binder(id); if (!b) return go('binders');
  if (b.dex) { document.body.dataset.tab = 'dex'; main.scrollTop = 0; bk = dexPage(main, id, { back: () => go('binders'), edit: () => editBinder(inv.binder(id)), scan: to => scan(to ? { bid: to } : {}) }); return; }
  const sum = el('small', { class: 'worth' }), host = el('div', { class: 'bookhost' }), num = el('button', { type: 'button', class: 'pagenum flat', onclick: jump }), bar = el('div', { class: 'bookbar' }), B = () => inv.binder(id);
  main.replaceChildren(el('div', { class: 'reader' }, el('header', { class: 'head slim' }, btn('All binders', () => go('binders'), { icon: 'back', class: 'flat' }), el('div', { class: 'grow' }, el('h2', {}, b.n), sum), !b.want && btn('Organize', () => organize(id), { icon: 'sort', class: 'flat' }), btn('Customize', () => editBinder(B()), { icon: 'edit', class: 'flat' })), host, bar));
  const drawBar = () => {
    const l = inv.inBinder(id), v = cat.total(l); sum.textContent = [n(l.length, 'card'), v && `about ${cat.money(v)}`, B()?.order && ORDER[B().order]].filter(Boolean).join(' · ');
    if (moving) return bar.replaceChildren(el('p', { class: 'grow' }, `Tap a pocket for ${inv.cards.get(moving[0]).n}${moving.length > 1 ? ` (${moving.length} copies)` : ''}`), btn('Make it loose', async () => { const m = moving; moving = null; await inv.move(m, '', null); }), btn('Cancel', () => { moving = null; refresh(); }));
    if (checking) return bar.replaceChildren(btn('Stop', () => { checking = null; refresh(); }), el('p', { class: 'grow' }, checking.size ? `${n(checking.size, 'card')} not there` : 'Tap every card that is not in the real binder'), btn('Finish', finish, { class: 'primary' }));
    bar.replaceChildren(btn('Previous page', () => bk.prev(), { icon: 'back' }), num, btn('Next page', () => bk.next(), { icon: 'next' }), el('div', { class: 'grow' }), btn('Scan into this binder', scanHow, { icon: 'scan', text: true, class: 'primary' }));
  };
  const refresh = () => { drawBar(); bk.refresh(); };
  const scanHow = () => { const d = sheet('Scan into this binder', el('div', { class: 'menu' }, btn('One card at a time', () => { d.close(); scan({ bid: id }); }, { icon: 'cards', text: true }), btn('Whole pages at once', () => { d.close(); pageScanner(id, { page: Math.max(0, (bk?.at || 0) - 2) }); }, { icon: 'binder', text: true })), el('p', { class: 'hint' }, 'Whole pages works for a binder that is already full of cards. It also shows what is missing or new.')); };
  const pocketCount = () => inv.pocketsOf(B());
  function jump() { const p = el('input', { type: 'number', inputMode: 'numeric', min: 1, max: B().pages, 'aria-label': 'Page number' }), d = sheet('Go to a page', p, el('footer', {}, btn('Cover', () => { d.close(); bk.go(0); }), btn('Go', () => { d.close(); if (+p.value) bk.go(Math.max(1, Math.min(B().pages, +p.value)) + 1); }, { class: 'primary' }))); }
  async function finish() {
    const l = [...checking]; if (!l.length) { checking = null; await inv.checked(id, []); return toast(`${B().n} matches. Checked today.`); }
    const d = sheet(`${n(l.length, 'card')} missing`, el('p', {}, 'These move to Taken out as Missing. If you remember where one went, change it there, or put it back when it turns up.'), el('div', { class: 'grid' }, l.map(i => el('div', { class: 'tile' }, cardPic(inv.cards.get(i)), el('b', {}, inv.cards.get(i).n)))), el('footer', {}, btn('Keep checking', () => d.close()), btn('Update the binder', async () => { d.close(); checking = null; await inv.checked(id, l); toast(`${B().n} now matches the real one`); }, { class: 'primary' })));
  }
  function inside() {
    const b = B(), l = inv.inBinder(id), v = cat.total(l), top = [...l].sort(BY['Value, highest first'])[0], g = inv.gone().filter(c => c.b === id);
    return el('div', { class: 'inside', style: `--page:${b.pg}` }, el('div', { class: 'label' }, el('h3', {}, b.n), el('dl', {}, ...[el('dt', {}, 'Cards'), el('dd', {}, b.want ? `${inv.layout(id).size} of ${b.want.length}` : String(l.length)), v ? [el('dt', {}, 'Worth about'), el('dd', {}, cat.money(v), trend(l))] : '', top && cat.price(top) ? [el('dt', {}, 'Best card'), el('dd', {}, `${top.n}, ${cat.money(cat.price(top))}`)] : '', el('dt', {}, 'Taken out'), el('dd', {}, String(g.length)), el('dt', {}, 'Last checked'), el('dd', {}, b.chk ? day(b.chk) : 'Never')].flat()),
      btn(l.length ? 'Compare with the real binder' : 'Fill from the real binder', () => pageScanner(id), { icon: 'scan', text: true, class: 'primary' }), btn('Check it by hand', () => { checking = new Set(); drawBar(); bk.go(2); toast('Go page by page with the real binder. Tap any card that is not there.'); }, { icon: 'check', text: true, disabled: !l.length })));
  }
  function page(p) {
    const b = B(), [cols, rows] = b.grid, k = cols * rows, l = inv.stacks(id), g = inv.ghosts(id);
    return el('div', { class: 'page', style: `--page:${b.pg};--cols:${cols};--rows:${rows}` }, el('div', { class: 'pockets' }, [...Array(k)].map((_, i) => {
      const s = p * k + i, all = l.get(s) || [], c = all[0], off = all.filter(x => checking?.has(x.id)).length, w = b.want?.[s], old = g.get(s); if (b.want && !w && !c) return el('div', { class: 'pocket none' });
      const inner = c ? cardPic(c) : w ? el('div', { class: 'ghost' }, cardPic({ n: w[1], no: w[2], img: w[3] ? cat.byId.get(w[0])?.img || '' : '' }), el('small', {}, `#${w[2]}`)) : old ? el('div', { class: 'ghost' }, cardPic(old), el('small', {}, old.out.why)) : icon('plus');
      const q = el('button', { type: 'button', class: 'pocket' + (c ? ' full' : '') + (off ? ' miss' : '') + (off && off < all.length ? ' some' : '') + (moving && all.some(x => moving.includes(x.id)) ? ' lift' : ''), 'data-off': off && all.length > 1 ? `${off} of ${all.length} not here` : null, 'aria-label': c ? c.n + (all.length > 1 ? `, ${all.length} copies` : '') : w ? `Empty pocket for ${w[1]}` : old ? `Empty pocket, ${old.n} was ${old.out.why.toLowerCase()}` : 'Empty pocket', onclick: () => tap(s) }, inner, all.length > 1 ? el('span', { class: 'count' }, `×${all.length}`) : '');
      if (c && !checking) { let t; q.addEventListener('pointerdown', e => { const x = e.clientX; clearTimeout(t); t = setTimeout(() => { if (!moving) { lift(all.map(x => x.id)); q.dataset.held = 1; navigator.vibrate?.(20); } }, 550); q.onpointermove = m => Math.abs(m.clientX - x) > 8 && clearTimeout(t); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(n, () => clearTimeout(t)); q.oncontextmenu = e => e.preventDefault(); }
      return q;
    })), el('span', { class: 'no' }, String(p + 1)));
  }
  let held = 0; const lift = m => { if (B().order) return toast('This binder sorts itself. Switch to your own order to move cards.', 'Organize', () => organize(id)); moving = [m].flat(); held = Date.now(); refresh(); };
  async function tap(s) {
    const all = inv.stacks(id).get(s) || [], c = all[0];
    // Each tap marks one more copy as missing, then starts over.
    if (checking) { if (!c) return; const next = all.find(x => !checking.has(x.id)); next ? checking.add(next.id) : all.forEach(x => checking.delete(x.id)); return refresh(); }
    if (moving) { if (Date.now() - held < 700 && c && moving.includes(c.id)) return; const m = moving; moving = null; if (all.length && all.every(x => m.includes(x.id))) return refresh(); if (!await inv.move(m, id, s)) { refresh(); toast('A different card is in that pocket. Choose an empty one.'); } return; }
    if (c) return stackSheet(all.map(x => x.id), { move: lift, whole: true });
    const w = B().want?.[s], old = inv.ghosts(id).get(s), put = async x => { const [m] = await inv.add([await withVersion(x)], id, B().order ? null : s); toast(`${m.n} added`); };
    const d = sheet(w ? `${w[1]} #${w[2]}` : 'Empty pocket', old && el('p', {}, `${old.n} was here. ${old.out.why}${old.out.who ? ' to ' + old.out.who : ''} on ${day(old.out.at)}.`), el('div', { class: 'menu' },
      w && btn('I have this card', () => { d.close(); const x = cat.byId.get(w[0]); put(x ? cat.info(x) : { cid: w[0], n: w[1], no: w[2], sn: B().n, img: '' }); }, { class: 'primary' }), old && btn(`Put ${old.n} back`, () => { d.close(); inv.putBack([old.id]); }), old && btn('Forget what was here', () => { d.close(); inv.hideGhost(old.id); }),
      !w && btn('Scan a card into it', () => { d.close(); scan({ bid: id, slot: B().order ? null : s }); }, { icon: 'scan', text: true }), !w && btn('Find a card by name', async () => { d.close(); const x = await finder('Find a card', { hand: put }); if (x) put(cat.info(x)); }, { icon: 'find', text: true }), inv.loose().length && btn('Choose from loose cards', () => { d.close(); choose('Loose cards', inv.loose(), c => B().order ? inv.moveIn([c.id], id) : inv.move(c.id, id, s)); }, { icon: 'cards', text: true })));
  }
  let ready = false;
  bk = book(host, { count: () => B().pages + 2, start: Math.min(start ?? +(localStorage.getItem('at_' + id) || 0), b.pages + 1), ratio: () => { const [c, r] = B().grid; return (r * 93 + 12) / (c * 67 + 10); },
    face: i => i === 0 ? el('div', { class: 'front', style: `background:${B().col}` }, coverCanvas(B(), 600)) : i === 1 ? inside() : page(i - 2),
    onTurn: (i, seen) => { if (ready) localStorage.setItem('at_' + id, i); const p = seen.filter(x => x > 1).map(x => x - 1); num.textContent = p.length ? `Page ${p.join(' and ')} of ${B().pages}` : seen.includes(0) ? 'Cover' : 'Inside cover'; } }); ready = true; drawBar();
  bk.redraw = () => { if (!inv.binder(id)) return go('binders'); if (moving?.some(i => inv.cards.get(i)?.st !== 'in')) moving = null; refresh(); };
  for (const c of inv.inBinder(id)) if (c.cid) cat.details(c.cid);
  // Binders from before doubles could share a pocket: offer once.
  const twins = b.want || b.stack != null || localStorage.getItem('twins_' + id) ? 0 : inv.apart(id).length; if (twins) { localStorage.setItem('twins_' + id, 1); toast(`${n(twins, 'card')} ${twins === 1 ? 'has' : 'have'} doubles in separate pockets.`, 'Put together', async () => { const undo = await inv.gather(id, true); toast('Doubles now share a pocket', 'Undo', undo, 9000); }, 12000); }
}
const choose = (title, l, pick) => { const d = sheet(title, el('div', { class: 'grid pick' }, l.slice(0, 300).map(c => el('button', { type: 'button', class: 'tile', onclick: () => { d.close(); pick(c); } }, cardPic(c), el('b', {}, c.n), el('small', {}, line(c)))))); d.classList.add('tall'); };

// ---------- all cards ----------
let filter = 'all', q = '', order = 'Newest first', picked = null, shown = 120;
const SORT = { 'Newest first': (a, b) => (b.out?.at || b.at) - (a.out?.at || a.at), ...BY };
function cardsTab() {
  const input = el('input', { type: 'search', value: q, placeholder: 'Search your cards', 'aria-label': 'Search your cards', oninput: () => { q = input.value; shown = 120; fill(); } }), grid = el('div', { class: 'grid' }), info = el('p', { class: 'sum' }), bar = el('div', { class: 'pickbar' });
  const F = { all: ['All', () => inv.alive()], loose: ['Loose', () => inv.loose()], dup: ['Doubles', () => { const m = new Map(); const l = inv.alive(); for (const c of l) if (c.cid) m.set(c.cid, (m.get(c.cid) || 0) + 1); return l.filter(c => m.get(c.cid) > 1); }], gone: ['Taken out', () => inv.gone()] };
  const seg = el('div', { class: 'seg' }), segs = () => seg.replaceChildren(...Object.entries(F).map(([k, [l]]) => btn(l, () => { filter = k; picked = null; shown = 120; segs(); fill(); }, { on: k === filter })));
  function fill() {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean), l = F[filter][1]().filter(c => { const s = `${c.n} ${c.sn} ${c.no} ${c.v} ${c.note || ''} ${c.out?.who || ''} ${c.out?.why || ''}`.toLowerCase(); return w.every(x => s.includes(x)); }).sort(filter === 'dup' && order === 'Newest first' ? BY.Name : SORT[order]);
    info.textContent = l.length ? worth(l) : '';
    const groups = new Map(); for (const c of l) { const k = picked || filter === 'gone' ? c.id : inv.sameKey(c); groups.has(k) ? groups.get(k).push(c) : groups.set(k, [c]); } const G = [...groups.values()];
    grid.replaceChildren(...G.slice(0, shown).map(g => [g[0], g]).map(([c, g]) => el('button', { type: 'button', class: 'tile' + (picked?.has(c.id) ? ' on' : ''), 'aria-pressed': picked ? String(picked.has(c.id)) : null, onclick: () => { if (picked) { picked.has(c.id) ? picked.delete(c.id) : picked.add(c.id); return fill(); } stackSheet(g.map(x => x.id), { move: moveTo }); } }, el('span', { class: 'pic' }, cardPic(c), g.length > 1 ? el('span', { class: 'count' }, `×${g.length}`) : ''), el('b', {}, c.n), el('small', {}, c.st === 'out' ? `${c.out.why}${c.out.who ? ' to ' + c.out.who : ''}, ${day(c.out.at)}` : [line(c), cat.money(cat.total(g) || null)].filter(Boolean).join(' · ')))));
    if (G.length > shown) grid.append(btn(`Show ${Math.min(120, G.length - shown)} more`, () => { shown += 120; fill(); }, { class: 'wide' }));
    if (!l.length) grid.append(el('p', { class: 'hint empty' }, q ? 'No cards match that.' : { all: 'No cards yet. Tap Scan to add your first one.', loose: 'No loose cards. Everything is in a binder.', dup: 'No doubles yet.', gone: 'Nothing has been taken out. Cards you trade or remove show up here.' }[filter]));
    const k = picked?.size || 0; bar.replaceChildren(...(picked ? [el('p', { class: 'grow' }, k ? `${k} chosen` : 'Tap cards to choose them'), btn(k && k === l.length ? 'None' : 'All', () => { picked = new Set(k === l.length ? [] : l.map(c => c.id)); fill(); }, { disabled: !l.length }), btn('Delete', () => deleteSheet([...picked], () => { picked = null; cardsTab(); }), { disabled: !k, class: 'danger' }), ...(filter === 'gone' ? [btn('Put back', async () => { const i = [...picked]; picked = null; await inv.putBack(i); toast(`${n(i.length, 'card')} put back`); }, { disabled: !k, class: 'primary' })] : [btn('Move', () => moveMany([...picked]), { disabled: !k }), btn('Take out', () => takeOutSheet([...picked], () => { picked = null; cardsTab(); }), { disabled: !k, class: 'primary' })]), btn('Cancel', () => { picked = null; fill(); })] : [])); bar.hidden = !picked;
  }
  main.replaceChildren(head('Cards', btn('Add by name', async () => { const put = async x => { const [m] = await inv.add([await withVersion(x)], ''); toast(`${m.n} is in your loose cards`); }; const x = await finder('Add a card', { hand: put }); if (x) put(cat.info(x)); }, { icon: 'plus', text: true }), btn('Choose', () => { picked = picked ? null : new Set(); fill(); })), el('div', { class: 'row tools' }, input, el('select', { 'aria-label': 'Sort', onchange: e => { order = e.target.value; fill(); } }, Object.keys(SORT).map(k => el('option', { selected: k === order }, k)))), seg, info, grid, bar); segs(); fill();
}
const binderMenu = (title, pick) => { const d = sheet(title, el('div', { class: 'menu' }, inv.binderList().map(b => btn(b.n, () => { d.close(); pick(b.id); })), btn('Loose cards', () => { d.close(); pick(''); }))); };
const moveTo = id => binderMenu('Move to', async bid => { if (!bid) return inv.move(id, '', null); if (inv.binder(bid).order) { const stuck = await inv.moveIn([id].flat(), bid); return toast(stuck.length ? 'That binder is full.' : `Moved to ${inv.binder(bid).n}`); } openBinder(bid); moving = [id].flat(); bk.redraw(); if (bk.at < 2) bk.go(2); });
const moveMany = ids => binderMenu(`Move ${n(ids.length, 'card')} to`, async bid => { const stuck = bid ? (await inv.moveIn(ids, bid)).length : (await inv.move(ids, '', null), 0); picked = null; cardsTab(); toast(stuck ? `${n(stuck, 'card')} had no free pocket there, so nothing changed for ${stuck === 1 ? 'it' : 'them'}.` : `${n(ids.length, 'card')} moved`); });

// ---------- trades and history ----------
let deal = null; const blank = () => ({ out: [], ins: [], who: '', bid: '' });
const saveDeal = () => db.kvSet('trade', deal);
const KIND = { add: 'Added', out: 'Taken out', back: 'Put back', trade: 'Trade', check: 'Checked' };
function tradesTab() {
  deal.out = deal.out.filter(i => inv.cards.get(i)?.st === 'in' && !inv.cards.get(i).d);
  const outs = deal.out.map(i => inv.cards.get(i)), redraw = () => { saveDeal(); if (tab === 'trades' && !openId) tradesTab(); }, vo = cat.total(outs), vi = cat.total(deal.ins), diff = vi - vo;
  const side = (title, l, drop, ...b) => el('section', { class: 'side' }, el('h3', {}, title), el('div', { class: 'grid small' }, l.map((c, i) => el('button', { type: 'button', class: 'tile', 'aria-label': `Remove ${c.n} from the trade`, onclick: () => { drop(i); redraw(); } }, cardPic(c), el('small', {}, [c.n, cat.money(cat.price(c))].filter(Boolean).join(' '))))), l.length ? el('p', { class: 'hint' }, `About ${cat.money(cat.total(l))}. Tap a card to remove it.`) : '', el('div', { class: 'row' }, b));
  const addOut = c => { if (!deal.out.includes(c.id)) deal.out.push(c.id); redraw(); }, addIn = x => { deal.ins.push(x); if (x.cid) cat.details(x.cid).then(redraw); redraw(); };
  const who = el('input', { type: 'text', value: deal.who, placeholder: 'Trading with (optional)', 'aria-label': 'Trading with', oninput: () => { deal.who = who.value; saveDeal(); } }), dest = el('select', { 'aria-label': 'Put new cards in', onchange: () => { deal.bid = dest.value; saveDeal(); } }, el('option', { value: '' }, 'Loose cards'), inv.binderList().map(b => el('option', { value: b.id, selected: b.id === deal.bid }, b.n)));
  const any = outs.length + deal.ins.length, h = inv.history();
  main.replaceChildren(head('Trades'), el('p', { class: 'sum' }, any ? 'This trade is saved until you finish it.' : 'Scan what you give and what you get, then finish. Both sides update together, so nothing is forgotten.'),
    el('div', { class: 'deal' }, side('You give', outs, i => deal.out.splice(i, 1), btn('Scan', () => scan({ mode: 'out', pick: addOut, title: 'Cards you give' }), { icon: 'scan', text: true }), btn('Choose', () => choose('Which card are you giving?', inv.alive().filter(c => !deal.out.includes(c.id)).sort(BY.Name), addOut))),
      side('You get', deal.ins, i => deal.ins.splice(i, 1), btn('Scan', () => scan({ mode: 'add', pick: addIn, title: 'Cards you get' }), { icon: 'scan', text: true }), btn('By name', async () => { const put = async x => addIn(await withVersion(x)), x = await finder('What are you getting?', { hand: put }); if (x) put(cat.info(x)); }))),
    any ? el('div', { class: 'close' }, vo && vi ? el('p', {}, Math.abs(diff) < .5 ? 'The two sides are about even.' : `You ${diff > 0 ? 'gain' : 'lose'} about ${cat.money(Math.abs(diff))}.`) : '', who, el('label', {}, 'New cards go in', dest), el('div', { class: 'row' }, btn('Clear', () => { const was = deal; deal = blank(); redraw(); toast('Trade cleared', 'Undo', () => { deal = was; redraw(); }); }), btn('Finish trade', async () => { const x = deal; deal = blank(); await saveDeal(); await inv.trade({ outIds: x.out, ins: x.ins, who: x.who.trim(), bid: x.bid }); const e = inv.history()[0]; toast('Trade finished. Your collection is up to date.', 'Undo', () => inv.undo(e.id), 9000); }, { class: 'primary' }))) : '',
    el('h2', {}, 'History'), h.length ? el('div', { class: 'log' }, h.slice(0, logs).map(entry), h.length > logs ? btn('Show more', () => { logs += 50; tradesTab(); }) : '') : el('p', { class: 'hint' }, 'Everything you add, take out or trade is listed here.'));
}
let logs = 40; const nameList = ids => { const l = ids.map(i => inv.cards.get(i)?.n).filter(Boolean); return l.slice(0, 4).join(', ') + (l.length > 4 ? ` and ${l.length - 4} more` : ''); };
function entry(e) {
  const t = e.kind === 'trade' ? `Gave ${nameList(e.ids) || 'nothing'}. Got ${nameList(e.got) || 'nothing'}.` : e.kind === 'check' ? `${inv.binders.get(e.b)?.n || 'A binder'}: ${e.ids.length ? n(e.ids.length, 'card') + ' missing' : 'everything there'}` : nameList(e.ids);
  return el('article', { class: 'entry' + (e.undone ? ' undone' : '') }, icon({ add: 'plus', out: 'up', back: 'undo', trade: 'swap', check: 'check' }[e.kind] || 'clock'), el('div', { class: 'grow' }, el('b', {}, e.kind === 'trade' && e.who ? `Trade with ${e.who}` : e.kind === 'out' && WHY.includes(e.why) ? e.why + (e.who ? ` to ${e.who}` : '') : KIND[e.kind]), el('p', {}, t), el('small', {}, new Date(e.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + (e.undone ? ' · Undone' : ''))), inv.canUndo(e) ? btn('Undo', async () => { await inv.undo(e.id); toast('Undone'); }) : '');
}

// ---------- more ----------
function moreTab() {
  const it = (t, s, i, f) => el('button', { type: 'button', class: 'item', onclick: f }, icon(i), el('span', {}, el('b', {}, t), el('small', {}, s)));
  main.replaceChildren(head('More', syncBtn()), el('div', { class: 'items' },
    it('Google Drive sync', 'Save to your own Google account and use every device', 'cloud', syncSheet), it('Offline mode', net.off() ? 'On. Nothing uses the internet' : 'For card shows and places with bad internet', 'lock', offSheet), it('How to use Cardfolio', 'Scanning, binders, trades and checking', 'find', help),
    it('Save a backup file', 'One file with every card, binder and photo', 'up', async () => { const f = new File([await inv.backup()], `Cardfolio ${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }); saveFile(f); }),
    it('Bring back a backup', 'Adds what is in the file to what is here', 'undo', () => { const i = el('input', { type: 'file', accept: '.json,application/json' }); i.onchange = async () => { try { await inv.restore(await i.files[0].text()); toast('Backup restored'); } catch (e) { toast(e instanceof SyntaxError ? 'That is not a Cardfolio backup.' : e.message); } }; i.click(); }),
    it('Save a card list', 'A spreadsheet of what you own', 'cards', () => { const q = s => { s = String(s ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, rows = [['Name', 'Set', 'Number', 'Version', 'Condition', 'Grade', 'Value', 'Where', 'Added', 'Note'], ...inv.alive().sort(BY.Name).map(c => [c.n, c.sn, c.no, c.v, c.q, c.gr ? `${c.gr.by} ${c.gr.g}` : '', cat.price(c) ?? '', inv.where(c), day(c.at), c.note])]; saveFile(new File(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], 'Cardfolio cards.csv', { type: 'text/csv' })); })),
    el('p', { class: 'hint' }, 'Card names and pictures come from TCGdex, Pokémon TCG API and Scrydex, and Pokédex pictures from PokeAPI. Prices are TCGplayer prices by way of TCGCSV, updated once a day, and only a guide. For a graded card, set your own value. Cardfolio is a family project and is not connected with Nintendo, The Pokémon Company or any card maker.'));
}
const saveFile = f => { const u = URL.createObjectURL(f), a = el('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
const help = () => sheet('How to use Cardfolio', ...[['Scan cards in', 'Tap Scan and hold one card inside the frame. When the right card shows, tap Add. Turn on "Add on its own" to go through a stack without tapping. No picture is taken.'], ['Traded a card?', 'Use Trades and scan both sides, or tap Scan, then Take out. The pocket stays empty and remembers what was there, so no other card shifts.'], ['Added one by mistake?', 'Tap the card, then Delete. For many at once, open Cards, tap Choose, pick them or tap All, then Delete. Deleted cards leave no trace, so use Take out for cards you traded or lost.'], ['Forgot to take one out?', 'Open the binder, turn to the inside cover and tap "Compare with the real binder". Go through it beside the real one and tap whatever is not there.'], ['Doubles', 'Copies of a card share one pocket with a number on it. Tap it to see each one. You can turn this off for a binder when you customize it.'], ['Pokédex', 'Tap New binder and choose the kind "Pokédex". Every Pokémon has a place. "Add card" means you already own one: tap it to show that card there. The card stays in its own binder, so it is never counted twice. If you trade it away, its place opens up again. You can make more than one, and choose which binders each one takes cards from: tap "Cards from" in the Pokédex.'], ['Up or down this week', 'Under a total you see how much the prices of those cards went up or down in the last 7 days. It is about the cards you have now, so adding or trading a card does not count as going up or down. Cards with your own value, and asking prices, are left out.'], ['Organize a binder', 'Tap the lines at the top of a binder to show it A to Z, by set, by value or by age. Switching back to your own order puts every card where it was.'], ['Move cards', 'Hold a card in the binder until it lifts, turn pages if you need to, then tap a pocket. A card already there swaps places.'], ['Estimate a PSA grade', 'Tap a card, then "Estimate the PSA grade", and show the back of the card out of its sleeve. It looks for worn corners and edges and guesses the number. It is only a guess: PSA also checks things a phone cannot see.'], ['Japanese, Chinese and other cards', 'The scanner reads the text on the card and picks the language itself. If it gets one wrong, choose the card language in the scanner. If no list has the card, it shows the US card with the same picture and says so.'], ['Cards in a PSA case', 'Hold the case so the label shows. The grade is read from the label and saved with the card.'], ['Scan whole pages', 'Open a binder, tap Scan, then "Whole pages at once". Hold the phone over the page so it fits the grid, then tap Next page and turn it. At the end you get a list: what is new, what is gone and what moved. Nothing changes until you agree.'], ['The scanner is not sure', 'When it shows "Is it one of these?", tap the right card. After adding a card it did not know, tap "Teach the scanner this card" and it will know it next time. Cards you added by hand, like Topps or sports cards, can be taught too: open the card and tap the same button.'], ['Make it yours', 'Tap the pencil on a binder, then "Design the cover" to draw, or add words, stickers, photos and card art.'], ['Reprints and shiny versions', 'Some pictures are printed on several cards, and the camera cannot tell a reverse holo. Check the small number and choose the version.']].flatMap(([t, p]) => [el('h3', {}, t), el('p', {}, p)]));

// ---------- offline ----------
async function offSheet() {
  const list = el('ul', { class: 'ready' }), bar = el('p', { class: 'hint', role: 'status' }), foot = el('footer', {}), d = sheet('Offline mode', el('p', {}, 'Scan, check prices, add and trade without internet. Everything is saved on this device and goes to Google Drive when you turn offline mode off again.'), list, bar, foot);
  const pics = () => inv.alive().filter(c => !c.ph && cat.imgOf(c)).map(c => cat.src(cat.imgOf(c)));
  const draw = async () => {
    await cat.ready(); await cat.prices(); const x = await net.need(pics()), dex = inv.shelfList().some(b => b.dex) ? (await net.need(arts())).pics : null, total = new Set(pics()).size, at = cat.bookDate(), li = (ok, t) => el('li', { class: ok ? 'ok' : '' }, icon(ok ? 'check' : 'clock'), el('span', {}, t));
    list.replaceChildren(li(true, 'The scanner and all card lists'), li(at, at ? `Prices from ${day(at)}` : 'Prices'), li(!x.reader.length, 'Reading PSA labels'), li(!x.pics.length, `Pictures of your cards: ${total - x.pics.length} of ${total}`), ...(dex ? [li(!dex.length, `Pokédex pictures: ${COUNT - dex.length} of ${COUNT}`)] : [])); if (dex) x.pics.push(...dex);
    const left = x.reader.length + x.pics.length + !at, get = async () => { foot.replaceChildren(); bar.textContent = 'Downloading…'; await cat.prices(true); const bad = await net.fetchAll(x, (a, b) => bar.textContent = `Downloading ${a} of ${b}`); bar.textContent = bad ? `${n(bad, 'file')} did not download. Try again on better internet.` : 'Ready. You can go offline now.'; };
    foot.replaceChildren(...(net.off() ? [btn('Turn offline mode off', () => { net.setOff(false); d.close(); redraw(); toast('Online again'); }, { class: 'primary' })] : [left && navigator.onLine ? btn('Only download', async () => { await get(); draw(); }) : '', btn(left && navigator.onLine ? 'Download and turn on' : 'Turn on', async () => { if (left && navigator.onLine) await get(); net.setOff(true); d.close(); redraw(); toast('Offline mode is on'); }, { class: 'primary' })]).filter(Boolean));
  }; const redraw = () => { if (!openId) go(tab); showSync(); }; draw();
}

// ---------- sync ----------
const LABEL = { off: 'Set up sync', wait: 'Syncing', busy: 'Syncing', ok: 'Synced', offline: 'Offline, saved here', error: 'Sync problem' };
const showSync = () => document.querySelectorAll('.sync').forEach(b => { b.dataset.s = sync.state.status; b.querySelector('b').textContent = net.off() ? 'Offline mode' : LABEL[sync.state.status]; });
db.bus.addEventListener('sync', showSync); db.bus.addEventListener('net', () => { showSync(); if (net.on()) cat.ready().then(prices).catch(() => {}); });
const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg); } catch { sheet('Copy this', el('textarea', { class: 'raw', value: t, readOnly: true, onfocus: e => e.target.select() })); } };
let scriptText = '', key = '';
async function syncSheet() {
  const c = sync.config();
  if (c) { const d = sheet('Google Drive sync', el('p', {}, sync.state.status === 'error' ? sync.state.error : sync.state.at ? `Last synced at ${new Date(sync.state.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Your cards are in the Cardfolio folder in your Google Drive.` : LABEL[sync.state.status]), el('p', { class: 'hint' }, 'To add your other phone or tablet, copy the connection code and paste it there. Treat it like a password: anyone with it can open and change this collection.'),
    el('footer', {}, btn('Disconnect this device', async () => { d.close(); await sync.disconnect(); toast('Disconnected. Your cards are still on this device and in Drive.'); }, { class: 'danger' }), btn('Sync now', () => { d.close(); sync.now(); }), btn('Copy connection code', () => copy(sync.codeFor(c), 'Connection code copied'), { class: 'primary' }))); return; }
  try { scriptText ||= await (await fetch('Code.gs.txt')).text(); } catch { return toast('Connect to the internet to set up sync.'); }
  key ||= [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
  const err = el('p', { class: 'err', role: 'alert' }), join = async (conf, b) => { err.textContent = ''; b.disabled = true; try { await sync.connect(conf); d.close(); toast('Connected to Google Drive'); } catch (e) { err.textContent = e instanceof TypeError || e instanceof SyntaxError || e.name === 'AbortError' ? 'No answer from that address. Check that "Who has access" is set to Anyone, then try again.' : e.message; err.scrollIntoView({ block: 'nearest' }); } b.disabled = false; };
  const code = el('input', { type: 'text', placeholder: 'CF1…', 'aria-label': 'Connection code', autocapitalize: 'off', autocomplete: 'off' }), url = el('input', { type: 'text', inputMode: 'url', placeholder: 'https://script.google.com/macros/s/…/exec', 'aria-label': 'Web app URL', autocapitalize: 'off' });
  const b1 = btn('Connect', () => { const v = sync.parseCode(code.value); v ? join(v, b1) : err.textContent = 'That code is incomplete. Copy it again from the other device.'; }, { class: 'primary' }), b2 = btn('Connect', () => { const u = url.value.trim(); sync.goodUrl(u) ? join({ url: u, key }, b2) : err.textContent = 'The address should start with https://script.google.com/macros/s/ and end with /exec.'; }, { class: 'primary' });
  const d = sheet('Google Drive sync', el('p', {}, 'Each person connects their own Google account, so everyone keeps a separate collection.'), err, el('h3', {}, 'Already set up on your other device?'), el('p', {}, 'Paste your connection code from that device.'), el('div', { class: 'row' }, code, b1), el('h3', {}, 'First time (easiest on a computer)'),
    el('ol', {}, el('li', {}, btn('Copy the script', () => copy(scriptText.replace('__KEY__', key), 'Script copied'))), el('li', {}, 'Open ', el('a', { href: 'https://script.google.com/home/projects/create', target: '_blank', rel: 'noopener' }, 'a new Google script'), ', signed in as the person whose cards these are. Delete what is there, paste, and save.'), el('li', {}, 'Choose Deploy, New deployment, then the gear and Web app.'), el('li', {}, 'Set "Execute as" to Me and "Who has access" to Anyone, then Deploy.'), el('li', {}, 'Choose Authorize access and pick the account. Google warns that the app is unverified, because it is your own script. Choose Advanced, then Go to it, then Allow.'), el('li', {}, 'Copy the Web app URL and paste it here.')), el('div', { class: 'row' }, url, b2));
}

// ---------- start ----------
const refreshSoon = () => { clearTimeout(rt); rt = setTimeout(() => { if (openId) bk?.redraw?.(); else if (!main.contains(document.activeElement) || !/INPUT|SELECT/.test(document.activeElement.tagName)) draw(); }, 30); };
let rt; const prices = () => { cat.prices(); for (const i of new Set(inv.alive().map(c => c.cid).filter(Boolean))) cat.details(i); }; let pt;
inv.bus.addEventListener('change', () => { refreshSoon(); clearTimeout(pt); pt = setTimeout(() => cat.ready().then(prices).then(enroll).catch(() => {}), 400); }); db.bus.addEventListener('prices', () => { if (!picked && !moving && !checking && !document.querySelector('dialog[open]')) refreshSoon(); });
await Promise.all([inv.init(), cat.loadPrices()]); deal = { ...blank(), ...await db.kvGet('trade') };
go('binders'); sync.init(); navigator.storage?.persist?.(); document.body.dataset.ready = 1;
cat.ready().then(async () => {
  await enroll().catch(() => {});
  if (openId) bk.redraw(); else refreshSoon(); prices();
  const k = await cat.news(learn, s => toast(s)); if (k) toast(`Learned ${n(k, 'new set')}. You can scan those cards now.`);
}).catch(() => {});
if ('serviceWorker' in navigator && !/^(localhost|127)/.test(location.hostname) || new URLSearchParams(location.search).has('sw')) {
  const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register('sw.js').catch(() => null);
  const offer = w => toast('A new version of Cardfolio is ready', 'Update', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload()); w.postMessage('go'); }, 60000);
  if (reg?.waiting && had) offer(reg.waiting);
  reg?.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) offer(w); }); });
  let looked = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden || !reg) return; if (reg.waiting) offer(reg.waiting); else if (Date.now() - looked > 6e4) { looked = Date.now(); reg.update().catch(() => {}); } });
}
