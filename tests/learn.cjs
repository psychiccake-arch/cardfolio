// A new set comes out: the app learns it by itself and can scan it.
const { run, ok, pic } = require('./lib.cjs');
run('learn', async s => {
  const real = ['sv03.5-001', 'sv03.5-004', 'sv03.5-007'], cards = real.map((c, i) => ({ id: 'new1-' + i, localId: String(i + 1), name: 'Newmon ' + i, image: pic(c).replace('/low.webp', '') }));
  s.sets = [{ id: 'new1', name: 'Brand New' }, { id: 'A9', name: 'Phone only' }]; s.set = { id: 'new1', name: 'Brand New', serie: { id: 'sv', name: 'SV' }, cardCount: { official: 3, total: 3 }, cards };
  const p = await s.device(); for (let i = 0; i < 100 && !await p.evaluate(async () => (await import('./catalog.js')).sets.some(x => x.id === 'new1')); i++) await p.waitForTimeout(100); const n = await p.evaluate(async () => { const c = await import('./catalog.js'); return [c.search('newmon').length, c.rows.some(r => r.n === 'Newmon 2')]; }); ok(n[0] === 3 && n[1], 'a new set is added', n);
  await p.reload(); await p.waitForSelector('body[data-ready]'); const k = await p.evaluate(async () => { const c = await import('./catalog.js'), d = await c.ready(); return [c.rows.length * 128 === d.codes.byteLength, c.rows.some(r => r.n === 'Newmon 2')]; }); ok(k[0] && k[1], 'and remembered after a restart', k);
});
