// The live scanner. Modes: add (into a binder), out (taking cards out), look (just see what it is), pick (hands cards to a trade).
import { el, btn, toast } from './ui.js';
import * as inv from './inv.js';
import * as cat from './catalog.js';
import * as cam from './camera.js';
import { grader } from './grader.js';
import * as own from './own.js';
import * as psa from './label.js';
import { cardPic, line, n, finder, withVersion, takeOutSheet, COND, langPick, handSheet, tag } from './sheets.js';
export function scanner({ mode = 'add', bid, slot = null, pick, title, done, lesson } = {}) {
  let c = null, cur = null, ver = null, last = '', none = 0, lastCid = '', auto = false, holdOff = false, working = false, count = 0, nextSlot = slot, added = null, blind = 0, byHand = false, offered = '', offeredAt = 0, teaching = false, slab = null, labelAt = 0, reading = false, before = null, used = '', tries = 0, slabSince = 0;
  bid ??= localStorage.getItem('scanbinder') ?? inv.binderList()[0]?.id ?? ''; if (bid && !inv.binder(bid)) bid = '';
  const video = el('video', { muted: true, playsInline: true, autoplay: true }), guide = el('div', { class: 'guide' }, el('i'), el('i'), el('i'), el('i')), tip = el('p', { class: 'tip', role: 'status' }, 'Starting the camera…'), panel = el('div', { class: 'found' }), stage = el('div', { class: 'cam' }, video, guide, tip);
  const modes = el('div', { class: 'seg modes' }), lamp = btn('Light', () => { lamp.classList.toggle('lit'); c.light(lamp.classList.contains('lit')).catch(() => {}); }, { icon: 'light', class: 'glass' }); lamp.hidden = true;
  const where = el('select', { 'aria-label': 'Put cards in', onchange: e => { bid = e.target.value; nextSlot = null; if (mode === 'add') localStorage.setItem('scanbinder', bid); } });
  const cond = el('select', { 'aria-label': 'Condition for new cards' }, COND.map(q => el('option', { value: q }, q || 'Not set')));
  const speak = langPick(() => { lastCid = last = ''; cur = null; holdOff = false; c?.forget(); idle(); });
  const fillWhere = () => where.replaceChildren(...inv.binderList().map(b => el('option', { value: b.id, selected: b.id === bid }, b.n)), el('option', { value: '', selected: !bid }, 'Loose cards'));
  const buzz = () => { navigator.vibrate?.(40); guide.classList.remove('hit'); void guide.offsetWidth; guide.classList.add('hit'); };
  const say = s => { if (tip.textContent !== s) tip.textContent = s; };
  const idle = () => { cur = null; last = ''; panel.replaceChildren(count && added && mode === 'add' && !pick ? el('div', { class: 'row again' }, el('small', { class: 'grow' }, `Added ${added.n}`), added.cid && !cat.isOwn(added.cid) && !added.lang && btn('PSA estimate', () => { const id = added.id; c?.stop(); c = null; grader(added, (q, est) => { inv.edit(id, { q, est }); toast(`${added?.n || 'Card'}: about PSA ${est}`); }, () => { if (!d.dataset.gone) begin(); }); }), btn('Add one more', () => put(added)), added.teach && c && btn('Teach the scanner this card', () => teach(added))) : '', el('div', { class: 'row' }, el('p', { class: 'grow' }, count ? `${n(count, 'card')} ${mode === 'out' ? 'taken out' : 'added'} so far.` : mode === 'out' ? 'Show the card you are taking out.' : 'Hold one card inside the frame.'), btn('Type a name', byName))); };
  async function byName() { const x = await finder('Find a card', mode === 'add' ? { hand: async i => { await put(i); } } : {}); if (x) { holdOff = lastCid || true; show(x, [], false); byHand = true; } }
  // Not sure what it is: show the likeliest cards and let the person choose.
  const guess = l => {
    const k = l.map(x => x.cid).join(); if (k === offered || Date.now() - offeredAt < 1800) return; offered = k; offeredAt = Date.now(); cur = null; last = '';
    panel.replaceChildren(el('p', {}, el('b', {}, 'Is it one of these?')), el('div', { class: 'strip guesses' }, l.map(o => el('button', { type: 'button', class: 'tile', onclick: () => { holdOff = lastCid || true; last = ''; show(o, l.filter(x => x !== o), false); byHand = true; } }, cardPic(cat.info(o)), el('b', {}, o.n), el('small', {}, tag(o))))), btn('None of these, type a name', byName, { class: 'flat' }));
  };
  // ---- graded cards ----
  const key = l => l.cert || l.title.join() + l.g, gradeOf = l => ({ by: 'PSA', g: l.g, ...(l.cert ? { cert: l.cert } : {}) });
  const badge = l => l ? el('div', { class: 'slab' }, el('b', {}, `PSA ${l.g}`), el('small', {}, [l.cert && `Certificate ${l.cert}`, l.cert && inv.alive().some(c => c.gr?.cert === l.cert) && 'You already have this one'].filter(Boolean).join('. '))) : '';
  async function label(box) {
    if (teaching) return; if (!box) { if (Date.now() - labelAt > 1500) { used = ''; tries = 0; before = null; if (slab) { slab = null; c?.insist(''); if (!cur && !panel.querySelector('.strip')) idle(); } } return; }
    labelAt = Date.now(); if (reading || slab && Date.now() - slabSince < 2500) return; reading = true;
    if (!slab && !cur) say('PSA case found. Reading the label…');
    try {
      const l = await psa.read(c.paper(box)); if (d.dataset.gone) return; tries++;
      // Believe it when the word and the number agree, or when two looks in a row say the same.
      const good = l && !l.clash && (l.sure || before?.g === l.g && !before.clash); before = l; if (!good || key(l) === used) return; slabSince = Date.now(); if (slab && key(slab) === key(l)) return;
      slab = l; buzz(); const t = l.title.join(' '), want = /JAPANESE/.test(t) ? 'ja' : /CHINESE/.test(t) ? 'zh' : ''; if (cat.auto) { c?.insist(want); if (want) last = ''; } else if (want && !cat.lang) { speak.value = want; speak.dispatchEvent(new Event('change')); }
      if (cur) { const x = cur; last = ''; show(x.card, x.near, x.twin); } else setTimeout(() => { if (slab === l && !cur && !teaching && !d.dataset.gone) unknown(l); }, 1800);
    } catch { if (!tries++) toast('The label reader could not load. Check your internet, or set the grade on the card yourself.'); } finally { reading = false; }
  }
  // The label was read, but the card inside isn't one the scanner knows.
  const unknown = l => { const x = psa.naming(l); panel.replaceChildren(badge(l), el('p', {}, l.title.join(', ')), el('p', { class: 'hint' }, 'The scanner does not know this card yet.'), el('div', { class: 'row' }, btn('Type a name', byName), mode === 'add' && btn('Add it by hand', () => handSheet(put, x), { class: 'primary' }))); };
  // For cards no database has a picture of. Saves numbers, not a photo.
  function teach(x) {
    teaching = true; say('Line the card up with the white corners'); const end = () => { teaching = false; c?.looks(null); holdOff = true; none = 0; idle(); }, go = btn('Ready', () => {
      go.disabled = true; const l = []; say('Hold it there…'); c.looks(async f => { l.push(f); if (l.length !== 6) return; c.looks(null); try { if (!x.cid || cat.isOwn(x.cid)) await own.teach(x.id, l); else await cam.extend(await cat.teach(x.cid, l), cat.byId.get(x.cid)); buzz(); if (added) { added.teach = false; const m = inv.cards.get(added.id); if (m?.fp) Object.assign(added, { cid: m.cid, fp: m.fp }); } toast(`The scanner knows ${x.n} now`); } catch { toast("That didn't work. Try again."); } end(); });
    }, { class: 'primary' });
    panel.replaceChildren(el('p', {}, `Fit ${x.n} exactly to the white corners, flat and out of the glare.${!x.cid || cat.isOwn(x.cid) ? ' If it is in a case, line up the card, not the case.' : ''} Then tap Ready.`), el('div', { class: 'row' }, btn('Cancel', end), go));
  }
  const setMode = m => { mode = m; auto = false; nextSlot = null; drawModes(); if (cur) { const x = cur; last = ''; show(x.card, x.near, x.twin); } else idle(); };
  const drawModes = () => { modes.hidden = !!pick; modes.replaceChildren(...[['add', 'Add'], ['out', 'Take out'], ['look', 'Look up']].map(([k, l]) => btn(l, () => setMode(k), { on: mode === k }))); };

  async function put(info) {
    if (working) return; working = true;
    try {
      const g = slab || cur?.slab, { id: _, teach: _t, gr: _g, ...x } = await withVersion(info); if (g) { x.gr = gradeOf(g); used = key(g); slab = null; c?.insist(''); } else if (cond.value && !pick) x.q = cond.value;
      if (pick) { pick(x); toast(`${x.n} added to the trade`); }
      else { const [m] = await inv.add([x], bid, nextSlot), e = inv.history()[0], b = inv.binder(bid); nextSlot = null; added = { ...x, id: m.id, teach: byHand || !cat.known(x.cid) }; toast(`${x.n}${x.gr ? `, PSA ${x.gr.g},` : ''} is in ${inv.where(m)}${bid && !m.b ? (b.want ? `, because it has no pocket in ${b.n}` : `, because ${b.n} is full`) : ''}`, 'Undo', () => { inv.undo(e.id); count--; added = null; if (!auto) holdOff = false; c?.forget(); idle(); }, 4000); }
      count++; buzz(); c?.forget(); holdOff = lastCid || true; panel.classList.add('ok'); setTimeout(() => panel.classList.remove('ok'), 500); idle();
    } catch { toast("That didn't save. The device may be out of space."); } finally { working = false; }
  }
  function show(card, near, twin) {
    if (mode === 'out') { const have = [card, ...near].find(x => (x === card || x.n === card.n) && inv.owned(x.cid).length); if (have) { near = [card, ...near].filter(x => x !== have); card = have; } }
    if (last === card.cid + (card.as || '')) { if (cur) cur.twin = twin; return; } last = card.cid + (card.as || ''); cur = { card, near, twin, slab: slab || null }; ver = null; byHand = false; offered = '';
    const have = inv.owned(card.cid), info = cat.info(card), price = el('small', {}), vs = el('div', { class: 'seg small' });
    const value = () => { if (card.as) return; const p = cat.price({ cid: card.cid, lang: info.lang, v: ver || 'Normal' }); price.textContent = p == null ? '' : `About ${cat.money(p)}${slab ? ' ungraded' : ''}${cat.asking({ cid: card.cid, lang: info.lang, v: ver || 'Normal' }) ? ', asking price' : ''}`; };
    // Stamps and special borders can change the price a lot, and the camera cannot tell them apart.
    const sp = cat.specials(card.cid), special = mode === 'out' || card.as || !sp.length ? '' : el('select', { class: 'special', 'aria-label': 'Special print', onchange: e => { ver = e.target.value || null; auto = false; vers(cur.kinds); } }, el('option', { value: '' }, 'Regular print'), sp.map(([k, p]) => el('option', { value: k }, `${k}, about ${cat.money(Math.abs(p))}`)));
    const vers = l => { cur.kinds = l; ver = l.includes(ver) || sp.some(x => x[0] === ver) ? ver : l[0]; vs.replaceChildren(...(l.length > 1 || l[0] !== 'Normal' ? l : []).map(v => btn(v, () => { ver = v; auto = false; vers(l); }, { on: v === ver }))); value(); };
    if (card.as) price.textContent = card.as === 'xx' || cat.auto ? 'The text is not English. No list has this exact card, so this is the US card with the same picture.' : 'This exact card is not in any list. This is the US card with the same picture.';
    if (mode !== 'out') { vers(cat.kinds(card.cid)); cat.details(card.cid).then(d => { if (cur?.card === card && d) vers(cat.kinds(card.cid, d)); }); }
    // One tap when the language is wrong.
    const mine_ = card.lang || card.as || '', tongues = !cat.auto || cat.isOwn(card.cid) ? '' : el('div', { class: 'seg small tongues' }, ['', 'ja', 'zh'].map(l => { const o = l === mine_ ? card : cat.sibling(card.cid, l); return o && btn(cat.LANGS[l || 'en'], () => { if (l === mine_) return; holdOff = lastCid || true; last = ''; show(o, rest.filter(x => x !== o), false); }, { on: l === mine_ }); }).filter(Boolean));
    const others = near.filter(x => x.n === card.n).concat(near.filter(x => x.n !== card.n)).slice(0, 6), rest = [card, ...near];
    const act = mode === 'look' ? null : mode === 'out' ? el('div', { class: 'copies' }, have.length ? have.map(h => btn(`Take out: ${inv.where(h)}${h.v && h.v !== 'Normal' ? ` (${h.v})` : ''}`, () => pick ? (pick(h), count++, buzz(), c?.forget(), holdOff = lastCid || true, idle()) : takeOutSheet([h.id], () => { count++; buzz(); c?.forget(); holdOff = lastCid || true; idle(); }), { class: 'primary' })) : el('p', { class: 'hint' }, 'You have no copy of this one in your collection.')) : btn(pick ? 'Add to trade' : 'Add', () => put({ ...info, v: ver }), { class: 'primary add' });
    panel.replaceChildren(badge(slab), el('div', { class: 'row top' }, cardPic(info), el('div', { class: 'grow' }, el('b', { class: 'nm' }, card.n), el('small', {}, line(info)), price, have.length && mode !== 'out' ? el('small', { class: 'have' }, `You have ${have.length}: ${inv.where(have[0])}`) : mode === 'look' ? el('small', { class: 'have' }, "You don't have this one") : ''), mode !== 'out' && act), vs, special, mode !== 'out' && tongues.childElementCount > 1 ? tongues : '', mode === 'out' ? act : '',
      others.length ? el('details', { class: 'others', open: twin }, el('summary', {}, twin ? 'This picture is on more than one card. Check the number:' : 'Not the right card?'), el('div', { class: 'strip' }, others.map(o => el('button', { type: 'button', class: 'tile', onclick: () => { holdOff = lastCid || true; last = ''; show(o, rest.filter(x => x !== o), false); byHand = true; } }, cardPic(cat.info(o)), el('small', {}, tag(o)))), btn('Type a name', byName))) : el('div', { class: 'others' }, btn('Not right? Type a name', byName, { class: 'flat' })));
  }
  function seen(m, score, maybe) {
    if (working || teaching || document.querySelector('dialog.sheet[open]')) return;
    if (!m) { none ||= Date.now(); if (Date.now() - none > 700) { lastCid = ''; holdOff = false; guide.classList.remove('on'); if (maybe?.length && !cur && !auto && Date.now() - (blind || Date.now()) > 900) { blind ||= Date.now(); say('Not sure about this one. Tap it below'); return guess(maybe); } blind ||= Date.now(); say(score > .6 ? 'Almost. Hold still and tilt it away from the light' : Date.now() - blind > 6000 ? 'Fill the frame with one card, or tap Type a name' : cur ? 'Next card when you are ready' : 'Fit one card inside the frame'); } return; }
    none = blind = 0; lastCid = m.card.cid; guide.classList.add('on');
    if (holdOff) { if (m.card.cid === holdOff || holdOff === true) { holdOff = lastCid; return say('Got it. Show the next card'); } holdOff = false; }
    show(m.card, m.near, m.twin); say(m.card.n);
    if (auto && m.steady && mode === 'add' && !(Date.now() - labelAt < 1200 && !slab && tries < 6)) { if (m.twin) return say('Pick which printing it is'); put({ ...cat.info(m.card), v: ver }); }
  }
  const fast = el('label', { class: 'chk' }, el('input', { type: 'checkbox', onchange: e => auto = e.target.checked }), 'Add on its own');
  const d = el('dialog', { class: 'scan' }, stage, el('header', {}, btn('Close scanner', () => d.close(), { icon: 'close', class: 'glass' }), title ? el('b', { class: 'grow ttl' }, title) : modes, lamp), el('div', { class: 'under' }, el('div', { class: 'row dest' }, el('span', {}, 'Put in'), where, fast), el('div', { class: 'row opts' }, el('label', { class: 'dest' }, 'Condition', cond), el('label', {}, 'Card language', speak)), panel));
  const sync = () => { for (const x of d.querySelectorAll('.dest')) x.hidden = mode !== 'add' || !!pick; }; const mo = new MutationObserver(sync); mo.observe(modes, { childList: true });
  d.addEventListener('close', () => { mo.disconnect(); c?.stop(); d.dataset.gone = 1; d.remove(); done?.(count); });
  document.body.append(d); d.showModal(); fillWhere(); drawModes(); sync(); idle();
  const begin = () => cam.start(video, stage, guide, seen, k => { if (k === 'restarting') say('Starting the camera again…'); if (k === 'ok') say('Fit one card inside the frame'); if (k === 'stopped') { say('The camera stopped. Tap here to start it again'); tip.onclick = () => { tip.onclick = null; c?.restart(); }; } }).then(x => { if (d.dataset.gone) return x.stop(); c = x; x.labels(label); lamp.hidden = !x.canLight; say('Fit one card inside the frame'); if (!cur && !teaching && !lesson && !panel.querySelector('.strip')) idle(); if (lesson) { teach(lesson); lesson = null; } }).catch(e => {
    say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for Cardfolio in your browser or phone settings, then open the scanner again.' : e.name === 'NotFoundError' ? 'No camera found on this device. You can still type a name.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then open the scanner again.' : "The scanner couldn't start. Check your internet, then try again."); });
  begin(); return d;
}
