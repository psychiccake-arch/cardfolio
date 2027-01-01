// The rules that keep the collection right: pockets never shift, nothing is lost, everything can be undone.
const { run, ok, binder, add } = require('./lib.cjs');
run('collection', async s => {
  const p = await s.device(), b = await binder(p), A = ['base1-4', 'base1-2', 'base1-15', 'swsh3-136']; const ids = await add(p, A, b);
  const I = (f, a) => p.evaluate(`(async a => { const i = await import('./inv.js'); return (${f})(i, a); })(${JSON.stringify(a ?? null)})`);
  const slots = () => I('(i, a) => Object.fromEntries([...i.layout(a)].map(([s, c]) => [s, c.cid]))', b);
  ok(JSON.stringify(await slots()) === JSON.stringify({ 0: 'base1-4', 1: 'base1-2', 2: 'base1-15', 3: 'swsh3-136' }), 'cards fill pockets in order', await slots());
  await I("(i, a) => i.takeOut([a], 'Traded', { who: 'Sam' })", ids[1]);
  ok(JSON.stringify(Object.keys(await slots())) === '["0","2","3"]', 'taking one out leaves its pocket empty and nothing shifts', await slots());
  ok((await I('(i, a) => i.ghosts(a).get(1)?.out.who', b)) === 'Sam', 'the empty pocket remembers what was there and who got it');
  const [x] = await add(p, ['base1-58'], b); ok((await slots())[4] === 'base1-58', 'a new card goes after the others, not into the traded pocket', await slots());
  await I('(i, a) => i.putBack([a])', ids[1]); ok((await slots())[1] === 'base1-2', 'putting it back returns it to its own pocket');
  await I('(i, a) => i.move(a[0], a[1], 0)', [x, b]); let l = await slots(); ok(l[0] === 'base1-58' && l[4] === 'base1-4', 'moving onto a card swaps the two', l);
  await I("(i, a) => i.trade({ outIds: [a[0]], ins: [{ cid: 'base1-10', n: 'Mewtwo', v: 'Holo' }], who: 'Alex', bid: a[1] })", [ids[2], b]);
  ok(await I("(i, a) => i.owned('base1-10').length === 1 && i.cards.get(a).st === 'out'", ids[2]), 'a trade updates both sides together');
  await I('(i) => i.undo(i.history()[0].id)'); ok(await I("(i, a) => i.owned('base1-10').length === 0 && i.cards.get(a).st === 'in'", ids[2]) && (await slots())[2] === 'base1-15', 'undoing a trade restores both sides');
  await I('(i, a) => i.checked(a[1], [a[0]])', [ids[3], b]); ok(await I("(i, a) => i.cards.get(a).out.why === 'Missing'", ids[3]) && await I('(i, a) => !!i.binder(a).chk', b), 'checking a binder marks the missing card and the date');
  await I('(i) => i.undo(i.history().find(e => e.kind === "out" && e.why === "Missing").id)'); ok((await slots())[3] === 'swsh3-136', 'a missing card can come back');
  await I('(i, a) => i.move(a[0], a[1], 35)', [ids[0], b]); await I('(i, a) => i.saveBinder({ ...i.binder(a), pages: 1 })', b); l = await slots(); ok(Object.values(l).includes('base1-4') && Object.keys(l).every(k => k < 9), 'a smaller binder pulls cards from the lost pages forward', l);
  await I('(i, a) => i.dropBinder(a)', b); ok(await I('(i) => i.loose().length === 5 && i.alive().length === 5'), 'deleting a binder keeps its cards as loose'); await I('(i, a) => i.undropBinder(a)', b); ok(Object.keys(await slots()).length === 5, 'and undo puts them back');
  // Deleting: no trace, on other devices too, and undo brings back everything.
  const [t1, t2] = await add(p, ['base1-7', 'base1-8'], b), snap = () => I('(i) => JSON.stringify([i.alive().map(c => [c.id, c.b, c.s]).sort(), i.gone().length, i.history().map(e => [e.id, e.ids, e.undone])])'), was = await snap(); await I("(i, a) => i.takeOut([a], 'Traded')", t1); const old = await I('(i) => i.backup()');
  await p.click('nav >> text=Cards'); await p.click('text=Taken out'); await p.click('.grid .tile'); await p.click('.sheet >> text=Delete'); await p.click('.sheet >> text=/^Delete$/'); await p.waitForSelector('text=Deleted Hitmonchan'); ok(await I('(i, a) => i.gone().length === 0 && ![...i.ghosts(a[1]).values()].length && !JSON.stringify(i.history()).includes(a[0])', [t1, b]), 'a deleted card leaves no trace');
  await I('(i, a) => i.restore(a)', old); ok(await I('(i) => i.gone().length === 0'), 'and an older copy of the data does not bring it back');
  await p.click('.toast >> text=Undo'); await p.waitForTimeout(300); ok(await I('(i, a) => i.gone()[0]?.id === a && i.history()[0].ids[0] === a', t1), 'undo brings back the card and its history'); await I('(i) => i.undo(i.history()[0].id)');
  await p.click('text=All >> nth=0'); await p.click('text=Choose'); await p.click('.pickbar >> text=All'); ok(/^7 chosen/.test(await p.textContent('.pickbar')), 'all cards can be chosen at once', await p.textContent('.pickbar')); if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/del1.png' }); await p.click('.pickbar >> text=Delete'); if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/del2.png' }); await p.click('.sheet >> text=/^Delete$/'); await p.waitForTimeout(300); ok(await I('(i) => i.alive().length === 0 && i.binderList().length === 1'), 'and deleted, without touching the binders');
  await p.click('.toast >> text=Undo'); await p.waitForTimeout(300); ok(await I('(i) => i.alive().length === 7'), 'undo brings them all back'); await p.evaluate(async i => (await import('./sheets.js')).cardSheet(i), t1); await p.waitForTimeout(500); if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/del3.png' }); await p.click('.sheet >> [aria-label=Close]'); await I('(i, a) => i.erase(a)', [t1, t2]);
  const before = await I('(i) => i.backup()'); const q = await s.device(); const r = await q.evaluate(async t => { const i = await import('./inv.js'); await i.restore(t); return [i.alive().length, i.binderList().length]; }, before); ok(r[0] === 5 && r[1] === 1, 'a backup opens on another device', r);
  await p.reload(); await p.waitForSelector('body[data-ready]'); ok(await I('(i) => i.alive().length === 5'), 'everything is there after a restart');
  const f = await p.evaluate(async () => { const c = await import('./catalog.js'); await c.ready(); return [c.search('charizard 4 base set')[0]?.cid, c.search('furret darkness 136')[0]?.cid, c.search('flabebe').length > 0, c.list.length, c.sets.some(x => x.serie === 'tcgp')]; }); ok(f[0]?.startsWith('base') && f[1] === 'swsh3-136' && f[2] && f[3] > 20000 && !f[4], 'search finds cards by name, set and number', f);
});
