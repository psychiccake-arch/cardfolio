const { run, ok, binder, add, fakeDrive } = require('./lib.cjs');
run('sync', async s => {
  const key = 'k'.repeat(48); s.drive = fakeDrive(key); const conf = { url: s.url + '/exec', key };
  const a = await s.device(), b = await s.device(), join = p => p.evaluate(async c => { const y = await import('./sync.js'); await y.connect(c); await y.now(); }, conf), go = p => p.evaluate(async () => { const y = await import('./sync.js'); await y.now(); await y.now(); });
  const see = p => p.evaluate(async () => { const i = await import('./inv.js'); return { n: i.alive().length, out: i.gone().length, b: i.binderList().map(x => [x.n, [...i.layout(x.id)].map(([k, c]) => k + c.cid).sort().join()]), h: i.history().length, loose: i.loose().length }; });
  const id = await binder(a); const ids = await add(a, ['base1-4', 'base1-2', 'base1-15'], id); await join(a); await join(b); let v = await see(b); ok(v.n === 3 && v.b[0][1] === '0base1-4,1base1-2,2base1-15', 'the second device gets the binder and cards', v);
  // Both change things while apart.
  await a.evaluate(async i => (await import('./inv.js')).takeOut([i], 'Traded'), ids[0]); await add(b, ['base1-58'], id); await b.evaluate(async i => (await import('./inv.js')).edit(i, { note: 'hi' }), ids[1]);
  await go(a); await go(b); await go(a); const [x, y] = [await see(a), await see(b)]; ok(JSON.stringify(x) === JSON.stringify(y) && x.n === 3 && x.out === 1, 'changes from both devices are kept', [x, y]);
  // Both fill the same pocket.
  await add(a, ['swsh3-136'], id); await add(b, ['base1-10'], id); await go(a); await go(b); await go(a); const [c, d] = [await see(a), await see(b)]; ok(JSON.stringify(c) === JSON.stringify(d) && c.n === 5 && c.loose === 1, 'two cards sent to one pocket: neither is lost', [c, d]);
  const bad = await b.evaluate(async c => { const y = await import('./sync.js'); try { await y.connect({ ...c, key: 'wrong' }); return ''; } catch (e) { return e.message; } }, conf); ok(/different key/.test(bad), 'a wrong key is refused', bad);
  const r = await a.evaluate(async c => { const y = await import('./sync.js'), u = { url: 'https://script.google.com/macros/s/abc/exec', key: c.key }; return [JSON.stringify(y.parseCode(y.codeFor(u))) === JSON.stringify(u), y.parseCode('CF1.x'), y.goodUrl('https://evil.example/exec')]; }, conf); ok(r[0] && !r[1] && !r[2], 'connection codes work and bad ones are refused', r);
  const e = await s.device(); ok((await see(e)).n === 0, "someone else's device has its own empty collection");
});
