// Looks at a whole binder page at once. Fills a binder from the real one, or finds what is different.
// Nothing changes until the person agrees to the list at the end.
import { el, btn, sheet, toast } from './ui.js';
import * as inv from './inv.js';
import * as cat from './catalog.js';
import * as cam from './camera.js';
import { compare, looked } from './compare.js';
import { cardPic, line, n, finder, withVersion, langPick, tag } from './sheets.js';
const HERE = .5, SURE = .7, FOUND = .62, GUESS = .42, PLAIN = 2.2, CW = 100, PAD = 1.5, SHARP = 2.2;
export function pageScanner(bid, { page = 0 } = {}) {
  const b = inv.binder(bid), [cols, rows] = b.grid, k = cols * rows, stacks = new Map(inv.stacks(bid)), fresh = !stacks.size, seen = new Map(), notes = new Map();
  const W = Math.round(cols * CW * 67 / 63), H = Math.round(rows * CW * 93 / 63), FW = Math.round(W * PAD), FH = Math.round(H * PAD);
  let c = null, p = Math.min(page, b.pages - 1), busy = 0, turn = 0, last = null, rowsOf = null, stale = 0;
  const video = el('video', { muted: true, playsInline: true, autoplay: true }), guide = el('div', { class: 'guide sheetguide', style: `--cols:${cols};--rows:${rows}` }), tip = el('p', { class: 'tip', role: 'status' }, 'Starting the camera…'), stage = el('div', { class: 'cam pagecam' }, video, guide, tip), panel = el('div', { class: 'found' });
  const lamp = btn('Light', () => { lamp.classList.toggle('lit'); c.light(lamp.classList.contains('lit')).catch(() => {}); }, { icon: 'light', class: 'glass' }); lamp.hidden = true;
  const say = s => { if (tip.textContent !== s) tip.textContent = s; };
  const cell = i => { if (!notes.has(p)) notes.set(p, [...Array(k)].map(() => ({ hits: 0, looks: 0, plain: 0, found: new Map() }))); return notes.get(p)[i]; };
  const want = i => stacks.get(p * k + i), rowList = cid => rowsOf?.get(cid) || [];
  // What we make of one pocket so far. A tap by the person always wins.
  function judge(q, w) {
    if (q.say === 'there') return { st: 'there' }; if (q.say === 'gone') return { st: 'empty' };
    if (q.hits >= 2) return { st: 'there' };
    const l = [...q.found.values()].sort((a, z) => z.sum - a.sum), t = l[0];
    // The card in the language its text is in.
    const say = c => { const f = c.row == null ? [] : cat.group(c.row); return q.votes?.is && f.length && !c.card.lang === !cat.rows[f[0]].lang ? cat.printed(f, q.votes.is.won) || c.card : c.card; };
    if (t && t.sure >= 3 && t.sure > (l[1]?.sure || 0) * 2) { const c = say(t), kin = t.row == null || !cat.auto ? [] : cat.family(t.row).map(i => cat.rows[i]), near = [...new Set([...kin, ...l.map(x => x.card).filter(x => x.n === t.card.n)])].filter(x => x !== c); return w && (w[0].cid === t.card.cid || w[0].cid === c.cid) ? { st: 'there' } : { st: 'other', card: c, near, row: t.row, same: l.slice(1).some(x => x.card.n === t.card.n) }; }
    if (q.looks >= 5 && q.plain >= q.looks * .8 && !t?.sure) return { st: 'empty' };
    return { st: 'unread', busy: q.looks >= 5 && q.plain < q.looks * .5, maybe: l.filter(x => x.n >= 3).slice(0, 4).map(x => x.card) };
  }
  const results = () => new Map([...notes].map(([pg, l]) => [pg, l.map((q, i) => judge(q, stacks.get(pg * k + i)))]));
  const done = q => q.st !== 'unread';
  function drawPage() {
    const l = [...Array(k)].map((_, i) => judge(cell(i), want(i)));
    if (guide.children.length !== k) guide.replaceChildren(...l.map((_, i) => el('button', { type: 'button', onclick: () => { const q = cell(i), now = judge(q, want(i)); if (!want(i)) return; q.say = now.st === 'there' ? 'gone' : 'there'; drawPage(); } })));
    l.forEach((q, i) => { const w = want(i), x = guide.children[i], st = q.st === 'other' ? w ? 'swap' : 'new' : q.st === 'empty' ? w ? 'miss' : 'none' : q.st, name = q.st === 'other' ? q.card.n + (cat.foreign(q.card) ? `, ${cat.LANGS[q.card.lang || q.card.as]}` : '') : w ? w[0].n : '';
      if (x.dataset.st !== st || x.dataset.n !== name) { x.dataset.st = st; x.dataset.n = name; const t = { there: 'here', new: 'new', swap: 'different', miss: 'not here', none: 'empty', unread: 'reading' }[st]; x.setAttribute('aria-label', `Pocket ${i + 1}: ${name ? name + ', ' : ''}${t}`); x.replaceChildren(...(st === 'none' || st === 'unread' && !w ? [] : [el('span', {}, st === 'there' ? '✓' : st === 'miss' ? `No ${name}?` : st === 'unread' ? '' : name)])); } });
    const sure = l.filter(done).length, some = [...results().values()].filter(looked).length;
    say(stale > 3 ? `Turn to page ${p + 1}` : sure === k ? (p + 1 < b.pages ? 'Page read. Tap Next page, then turn it' : 'Page read. Tap Finish') : sure ? `Read ${sure} of ${k}. Tilt it if there is glare` : 'Fit the page to the grid');
    const jump = elsewhere(l), key = [p, jump, sure === k, some].join();
    if (panel.dataset.key !== key) { panel.dataset.key = key; panel.replaceChildren(jump == null ? '' : el('div', { class: 'row' }, el('p', { class: 'grow' }, `This looks like page ${jump + 1}.`), btn(`Go to page ${jump + 1}`, () => { notes.delete(p); go(jump, true); })), el('div', { class: 'row' }, btn('Previous page', () => go(p - 1), { icon: 'back', disabled: !p }), el('p', { class: 'grow' }, el('b', {}, `Page ${p + 1} of ${b.pages}`)), btn('Next page', () => go(p + 1), { icon: 'next', text: true, class: sure === k ? 'primary' : '', disabled: p + 1 >= b.pages })), el('div', { class: 'row' }, el('p', { class: 'grow hint' }, some ? `${n(some, 'page')} read` : fresh ? 'Cards go in the same pockets as the real binder.' : 'Tap a pocket to change what it says.'), btn('Finish', review, { disabled: !some, class: p + 1 >= b.pages ? 'primary' : '' }))); }
  }
  // Two or more cards that belong in these same pockets on another page: probably the wrong page.
  function elsewhere(l) {
    const v = new Map(); l.forEach((q, i) => { if (q.st === 'other') for (const [s, x] of stacks) if (s % k === i && [q.card, ...q.near].some(c => c.cid === x[0].cid)) { const g = Math.floor(s / k); v.set(g, (v.get(g) || 0) + 1); } });
    const [t] = [...v].sort((a, z) => z[1] - a[1]); return t && t[1] >= 2 && t[1] > l.filter(q => q.st === 'there').length ? t[0] : null;
  }
  function go(to, same) {
    // Until the page really turns, the camera still shows the old one. Remember it, so it isn't read as the new one.
    last = same ? null : [...Array(k)].map((_, i) => { const q = judge(cell(i), want(i)); return q.st === 'other' ? q.card.cid : q.st === 'there' && want(i) ? want(i)[0].cid : ''; }); if (last && !last.some(Boolean)) last = null;
    p = to; busy = 0; turn++; stale = 0; where(null); panel.dataset.key = ''; drawPage();
  }
  // lostFor: pictures in a row without finding the page.
  let next = 0, fits = 0, lostFor = 0; const rowOf = card => cat.auto ? rowsOf?.get(card.cid)?.[0] : null;
  // Moves each box on screen to where its pocket really is.
  const where = l => [...guide.children].forEach((x, i) => { if (!l) return void (x.style.transform = ''); const g = guide.getBoundingClientRect(), z = g.width * PAD / FW, [cols_, rows_] = [i % cols, Math.floor(i / cols)], X = (cols_ + .5) / cols * g.width, Y = (rows_ + .5) / rows * g.height; x.style.transform = `translate(${((l[i][0] - FW / 2) * z + g.width / 2 - X).toFixed(1)}px,${((l[i][1] - FH / 2) * z + g.height / 2 - Y).toFixed(1)}px)`; });
  // The chosen language wins when a picture exists in several. A card that only exists in another one still counts.
  const pickCard = (top, row, s) => { const c = cat.rows[row]; if (!c) return null; if (cat.auto) return cat.rows[cat.head(row)]; if (c.lang && c.lang !== cat.lang) return top.some(([r, v]) => { const o = cat.rows[r]; return o && (!o.lang || o.lang === cat.lang) && v > s - cam.SAME; }) ? null : c; return !c.lang && cat.lang && top.some(([r, v]) => cat.rows[r]?.lang === cat.lang && v > s - cam.SAME) ? null : cat.as(c); };
  async function frame(img, F, grab) {
    if (busy && performance.now() - busy < 8000 || document.querySelector('dialog.sheet[open]') || !rowsOf) return; if (rowsOf.gen !== cat.gen) return tongues(); const id = busy = performance.now(), t = turn;
    const open = [...Array(k)].map((_, i) => ({ i, want: want(i) ? rowList(want(i)[0].cid) : [], now: judge(cell(i), want(i)) })), left = open.filter(q => !done(q.now)), todo = left.length ? left : open.filter(q => q.now.st === 'empty' && !cell(q.i).say);
    // Pockets whose picture exists in several languages: read the text, on a sharper picture of the same moment.
    const mute = cat.auto ? open.filter(q => q.now.st === 'other' && q.now.row != null && cat.group(q.now.row).length && !cell(q.i).votes?.is && !cell(q.i).votes?.lost && (cell(q.i).votes?.looks || 0) < 8) : [], big = mute.length ? grab(SHARP) : null; if (!todo.length && !mute.length) { busy = 0; return; }
    const settled = open.some(q => q.now.st === 'there' && !cell(q.i).say), old = last && !settled ? open.filter(q => last[q.i] && last[q.i] !== want(q.i)?.[0].cid).map(q => ({ i: q.i, want: rowList(last[q.i]) })).filter(q => q.want.length).slice(0, 4) : [];
    // A few finished pockets keep telling where the page is while the hand moves.
    const known = open.filter(q => done(q.now) && q.now.st !== 'empty' && !cell(q.i).say).map(q => ({ i: q.i, want: q.now.st === 'other' ? rowList(q.now.card.cid) : q.want })).filter(q => q.want.length); next++;
    const r = await cam.pockets({ data: img.data, width: img.width, height: img.height }, { turn: t, grid: { cols, rows, size: CW, F }, old, known: known.map((_, j) => known[(j + next) % known.length]), cells: todo.map((_, j) => todo[(j + next * 3) % todo.length]).map(q => ({ i: q.i, want: q.want, full: !q.want.length || cell(q.i).looks >= 1 || lostFor >= 2 })) });
    if (big && r?.locked && !r.same && id === busy) { const l = mute.map((_, j) => mute[(j + next) % mute.length]).slice(0, 3), a = await cam.tongues(big, l.map(q => ({ id: q.i, row: q.now.row, m: r.mats[q.i].map((v, j) => j < 6 ? v * SHARP : v) }))); if (t === turn && a) for (const q of l) (cell(q.i).votes ||= new cam.Votes()).add(a.get(q.i)); }
    if (id !== busy) return; busy = 0; if (t !== turn || d.dataset.gone || !r) return;
    if (r.same) { stale++; return drawPage(); } stale = 0;
    // Nothing counts until the page is found. A page without any card the scanner knows can still look empty.
    fits = r.fit >= .5 ? fits + 1 : 0; const sure = r.locked; lostFor = sure ? 0 : lostFor + 1; where(sure ? r.where : null);
    for (const x of r.cells) {
      const q = cell(x.i), plain = x.detail < PLAIN; if (!sure) { if (fits > 3 && plain) q.looks += .5, q.plain += .5; continue; }
      if (x.here >= SURE) q.hits += 2; else if (x.here >= FOUND || x.here >= HERE && x.checked) q.hits++;
      if (!x.top) { if (x.here != null) q.looks += .34, plain && (q.plain += .34); continue; }
      q.looks++; if (plain) q.plain++; const l = x.top.slice(0, 6).map(([row, s]) => [pickCard(x.top, row, s), s]).filter((c, j, all) => c[0] && all.findIndex(o => o[0]?.cid === c[0].cid) === j), best = l[0]?.[1]; // a card with printings in many languages still counts once
      for (const [card, s] of l) { if (s < GUESS) continue; const f = q.found.get(card.cid) || { card, row: rowOf(card), sum: 0, n: 0, sure: 0 }; f.sum += s; f.n++; if (s >= FOUND && s === best) f.sure += s >= .78 ? 3 : s >= .7 ? 2 : 1; q.found.set(card.cid, f); }
    }
    if (navigator.vibrate && left.length && open.every(q => done(judge(cell(q.i), want(q.i))))) navigator.vibrate(40);
    drawPage();
  }

  // Loads the lists for the chosen language and for foreign cards already in this binder.
  async function tongues() { rowsOf = null; await cat.use(cat.choice(), cat.PACKS); rowsOf = new Map(); cat.rows.forEach((r, i) => r && (rowsOf.has(r.cid) ? rowsOf.get(r.cid).push(i) : rowsOf.set(r.cid, [i]))); rowsOf.gen = cat.gen; }

  // ---------- the list at the end ----------
  function review() {
    const R = compare({ seen: results(), stacks, k, move: !b.want && !b.order }), spot = s => `Page ${Math.floor(s / k) + 1}, pocket ${s % k + 1}`, used = new Set(), jobs = [];
    const pages = [...results().values()].filter(looked).length, skipped = new Set([...stacks.keys()].map(s => Math.floor(s / k)).filter(g => !looked(results().get(g)))).size;
    // One row: a picture, words, and choices. The first choice that is given is what happens.
    const row = (card, text, opts, pick, tapPic) => { const seg = el('div', { class: 'seg small' }), j = { v: pick, card }, fill = () => seg.replaceChildren(...opts.map(([v, l]) => btn(l, () => { j.v = v; fill(); total(); }, { on: j.v === v }))); fill(); const pic = el('span', { class: 'rpic' }, card ? cardPic(card) : ''), body = el('div', { class: 'grow' }, el('b', {}, card?.n || 'A card I could not read'), el('small', {}, text), seg); j.redraw = () => { pic.replaceChildren(cardPic(j.card)); body.children[0].textContent = j.card.n; fill(); total(); }; return [j, el('div', { class: 'rrow' }, tapPic ? el('button', { type: 'button', class: 'rpic flat', 'aria-label': 'Choose a different card', onclick: () => tapPic(j) }, pic) : pic, body)]; };
    const missing = [], unread = [], moved = [], extra = [];
    for (const m of R.missing) { const [j, e] = row(m.l[0], `${spot(m.s)}${m.l.length > 1 ? `, ${m.l.length} copies` : ''}${m.instead ? `. ${m.instead.n} is there now` : ''}`, [['out', 'Not there'], ['', 'It is there']], 'out'); jobs.push(Object.assign(j, { kind: 'miss', l: m.l })); missing.push(e); }
    for (const m of R.unread) { const [j, e] = row(m.l[0], `${spot(m.s)}. Could not tell`, [['', 'It is there'], ['out', 'Not there']], ''); jobs.push(Object.assign(j, { kind: 'miss', l: m.l })); unread.push(e); }
    for (const m of R.moved) { const [j, e] = row(m.l[0], `Now in ${spot(m.s).toLowerCase()}. The app has it in ${spot(m.from).toLowerCase()}`, [['move', 'Move it'], ['', 'Leave it']], 'move'); jobs.push(Object.assign(j, { kind: 'move', l: m.l, s: m.s })); moved.push(e); }
    // Maybe the app already has this very card somewhere else. Then it moves, so it is never counted twice.
    const source = cid => { const f = x => x.cid === cid && !used.has(x.id), l = inv.loose().find(f), g = inv.gone().find(x => f(x) && x.out.why === 'Missing'), o = inv.alive().find(x => f(x) && x.b && x.b !== bid && inv.where(x) !== 'Loose cards'); const x = l || g || o; if (x) used.add(x.id); return x && { id: x.id, how: l ? 'From loose cards' : g ? 'Was missing' : `From ${inv.binder(x.b).n}`, auto: !!(l || g) }; };
    const add = (s, card, near = [], maybe, twin) => {
      const from = card && source(card.cid), opts = [...(from ? [['from', from.how]] : []), ['new', from ? 'New copy' : 'Add'], ['', 'Skip']];
      const [j, e] = row(card && cat.info(card), `${spot(s)}${twin ? '. Same picture on more than one card, so check the number' : ''}`, card ? opts : [['new', 'Add'], ['', 'Skip']], card ? from?.auto ? 'from' : 'new' : '', async j => { const x = await finder('Which card is it?'); if (x) { j.card = cat.info(x); j.from = null; opts.splice(0, opts.length, ['new', 'Add'], ['', 'Skip']); j.v = 'new'; j.redraw(); } });
      Object.assign(j, { kind: 'add', s, from }); jobs.push(j); extra.push(e); const few = [...(card ? [card, ...near] : maybe)]; if (few.length > (card ? 1 : 0)) e.append(el('div', { class: 'strip' }, few.map(o => el('button', { type: 'button', class: 'tile', onclick: () => { j.card = cat.info(o); if (o !== card) { j.from = null; opts.splice(0, opts.length, ['new', 'Add'], ['', 'Skip']); } j.v = j.from ? 'from' : 'new'; j.redraw(); } }, cardPic(cat.info(o)), el('small', {}, `${card ? '' : o.n + ', '}${tag(o)}`)))));
      else if (!card) e.append(el('p', { class: 'hint' }, 'Tap the empty picture to find it by name.'));
    };
    for (const x of R.extra) add(x.s, x.card, x.near, [], x.same); for (const x of R.blank) add(x.s, null, [], x.maybe);
    const part = (t, hint, l) => l.length ? [el('h3', {}, `${t} (${l.length})`), el('p', { class: 'hint' }, hint), ...l] : [], go = btn('', apply, { class: 'primary' }), count = f => jobs.filter(f).length;
    const total = () => { const a = count(j => j.kind === 'add' && j.v && j.card), o = jobs.filter(j => j.kind === 'miss' && j.v).reduce((s, j) => s + j.l.length, 0), m = count(j => j.kind === 'move' && j.v); go.textContent = [a && `Add ${a}`, o && `take out ${o}`, m && `move ${m}`].filter(Boolean).join(', ').replace(/^./, x => x.toUpperCase()) || 'Done'; };
    const same = !jobs.length, doubles = [...stacks].filter(([s, l]) => l.length > 1 && looked(results().get(Math.floor(s / k)))).length;
    const s = sheet(same ? 'Everything matches' : fresh ? 'Cards on these pages' : 'What is different', el('p', {}, `${n(pages, 'page')} read. ${fresh ? '' : `${n(R.there, 'card')} where the app says.`}`, skipped ? ` ${n(skipped, 'page')} with cards ${skipped === 1 ? 'was' : 'were'} not shown, so nothing there changes.` : ''),
      ...part(fresh ? 'Found' : 'In the binder but not in the app', 'Tap a picture if it is the wrong card.', extra), ...part('Not in the binder', 'These go to Taken out as Missing. You can put them back or change the reason there.', missing), ...part('In a different pocket', 'Moving swaps it with whatever the app has in that pocket.', moved), ...part('Could not tell', 'Glare, a blur, or a card the scanner does not know. These stay unless you say so.', unread),
      doubles ? el('p', { class: 'hint' }, `${n(doubles, 'pocket')} should hold more than one copy. The camera only sees the front one, so count those yourself.`) : '', el('footer', {}, btn('Keep scanning', () => s.close()), go)); s.classList.add('tall'); total();
    async function apply() {
      go.disabled = true;
      try {
        const out = jobs.filter(j => j.kind === 'miss' && j.v).flatMap(j => j.l.map(x => x.id)), adds = jobs.filter(j => j.kind === 'add' && j.v && j.card), moves = jobs.filter(j => j.kind === 'move' && j.v), info = await Promise.all(adds.map(j => j.v === 'new' ? withVersion(j.card) : null));
        await inv.matchBinder(bid, { out, moves: moves.map(j => [j.l.map(x => x.id), j.s]), have: adds.filter(j => j.v === 'from').map(j => [j.from.id, j.s]), made: adds.map((j, i) => [info[i], j.s]).filter(x => x[0]), full: !skipped });
        const left = [...adds.map(j => j.s)].length; s.close(); d.close(); toast(jobs.some(j => j.v) ? [left && `${n(left, 'card')} added`, out.length && `${out.length} taken out`, moves.length && `${moves.length} moved`].filter(Boolean).join(', ') : `${b.n} matches`);
      } catch (e) { go.disabled = false; toast("That didn't save. The device may be out of space."); }
    }
  }
  const d = el('dialog', { class: 'scan' }, stage, el('header', {}, btn('Close page scanner', () => { const some = [...results().values()].filter(looked).length; if (!some) return d.close(); const s = sheet('Stop scanning?', el('p', {}, `${n(some, 'page')} read. Nothing has been changed yet.`), el('footer', {}, btn('Stop without saving', () => { s.close(); d.close(); }), btn('See the list', () => { s.close(); review(); }, { class: 'primary' }))); }, { icon: 'close', class: 'glass' }), el('b', { class: 'grow ttl' }, b.n), lamp), el('div', { class: 'under' }, el('div', { class: 'row lang' }, el('span', {}, 'Card language'), langPick(tongues)), panel));
  d.addEventListener('cancel', e => { if (e.target === d && [...results().values()].some(looked)) { e.preventDefault(); d.querySelector('header button').click(); } });
  d.addEventListener('close', e => { if (e.target !== d) return; c?.stop(); d.dataset.gone = 1; d.remove(); });
  document.body.append(d); d.showModal(); drawPage(); say('Starting the camera…');
  cam.start(video, stage, guide, () => {}, s => { if (s === 'stopped') { say('The camera stopped. Tap here to start it again'); tip.onclick = () => { tip.onclick = null; c?.restart(); }; } }, { w: FW, h: FH, zoom: PAD, clear: true, frame }).then(x => { if (d.dataset.gone) return x.stop(); c = x; tongues().catch(() => {}); lamp.hidden = !x.canLight; drawPage(); }).catch(e => say(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for Cardfolio in your browser or phone settings, then try again.' : e.name === 'NotFoundError' ? 'No camera found on this device.' : "The scanner couldn't start. Check your internet, then try again."));
  return d;
}
