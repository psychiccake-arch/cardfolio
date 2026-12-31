// The scanner keeps going after Undo, camera interruptions and errors, and messages never cover Add.
const { run, ok, binder, pic } = require('./lib.cjs');
run('recover', async s => {
  const p = await s.device(); await binder(p, 'S'); const hold = c => p.evaluate(u => window.hold(u), c && pic(c)), offered = n => p.waitForFunction(n => document.querySelector('.found .nm')?.textContent === n, n), tapAdd = () => p.click('.found .add');
  await p.click('.scanbtn'); await hold('base1-4'); await offered('Charizard'); await tapAdd(); await p.waitForSelector('.toast'); await hold('sv03.5-007'); await offered('Squirtle');
  const over = await p.evaluate(() => { const t = document.querySelector('.toast')?.getBoundingClientRect(), a = document.querySelector('.found .add').getBoundingClientRect(); return !t || t.bottom < a.top; }); ok(over, 'the message does not cover Add'); await tapAdd(); await p.waitForFunction(() => /Squirtle is in/.test(document.querySelector('.toast')?.textContent));
  await p.click('.toast button'); await offered('Squirtle'); ok(true, 'after Undo the same card is offered again'); await tapAdd(); await p.waitForSelector('text=Add one more'); await p.click('text=Add one more'); await p.waitForFunction(() => /3 cards added/.test(document.querySelector('.found').textContent)); ok(true, 'a second copy is one tap');
  await p.evaluate(() => document.querySelector('.cam video').srcObject.getTracks().forEach(t => t.stop())); await hold('swsh3-136'); await offered('Furret'); ok(true, 'the camera comes back after the phone stops it'); await tapAdd();
  await p.evaluate(() => document.querySelector('.cam video').pause()); await hold('base1-2'); await offered('Blastoise'); ok(true, 'and after the video pauses'); await tapAdd();
  await p.evaluate(() => { const f = Worker.prototype.postMessage; let n = 0; Worker.prototype.postMessage = function (m, t) { if (m.frame && n++ < 1) return; return f.call(this, m, t); }; }); await hold('sv03.5-025'); await offered('Pikachu'); ok(true, 'and after a frame gets no answer');
});
