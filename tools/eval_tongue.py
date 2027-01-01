"""Measures app/tongue.js: how often it names the right language of a badly photographed card.
Usage: python tools/eval_tongue.py <work folder> [how many]      (pictures from fetch.py and fetch_foreign.py)"""
import sys, os, json, threading, http.server, urllib.parse
N = int((sys.argv[2:] or ['240'])[0]); sys.argv = sys.argv[:2] + ['none']
import numpy as np, build_index as B
from playwright.sync_api import sync_playwright
def load(f, c, pre):
    ids = [(s[0] + '-' + x[0], x[1]) for s in json.load(open(f'{B.OUT}/{f}.json', encoding='utf8'))['sets'] for x in s[6] if x[2]]; k = np.fromfile(f'{B.OUT}/{c}.bin', np.int8).reshape(-1, 128).astype(np.float32); return [(f'/img/{urllib.parse.quote(pre + B.fname(i))}', n) for i, n in ids], k / np.linalg.norm(k, axis=1, keepdims=True), [os.path.exists(f'{B.WORK}/img/{pre}{B.fname(i)}') for i, _ in ids]
L = {'en': load('cards', 'codes', ''), 'ja': load('ja', 'ja', 'ja~'), 'zh': load('zh', 'zh', 'zh-tw~')}; rs = np.random.default_rng(3); jobs = []
for a, b in (('ja', 'en'), ('zh', 'en'), ('ja', 'zh')):
    s = L[a][1] @ L[b][1].T; j = s.argmax(1); ok = [i for i in np.where(s.max(1) > .85)[0] if L[a][2][i] and L[b][2][j[i]]]
    for i in rs.choice(ok, N // 3, replace=False): jobs.append([a, L[a][0][i][0], b, L[b][0][j[i]][0]])
third = []
SA, SB = L['en'][1] @ L['ja'][1].T, L['en'][1] @ L['zh'][1].T; ok = [i for i in np.where((SA.max(1) > .88) & (SB.max(1) > .88))[0] if L['en'][2][i] and L['ja'][2][SA[i].argmax()] and L['zh'][2][SB[i].argmax()]]
for i in rs.choice(ok, 40, replace=False):  # the card in hand is in the third language, which the two known pictures are not
    u = [L['en'][0][i][0], L['ja'][0][SA[i].argmax()][0], L['zh'][0][SB[i].argmax()][0]]; third += [[u[0], u[1], u[2]], [u[0], u[2], u[1]], [u[1], u[2], u[0]]]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), B.H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    g = p.chromium.launch(channel='chrome').new_page(); g.goto(f'http://127.0.0.1:{srv.server_port}/tools/blank.html')
    R = g.evaluate("""async ([jobs, third]) => { const T = await import('/app/tongue.js'), { rng } = await import('/tools/scene.js'), out = [], pic = async u => createImageBitmap(await (await fetch(u)).blob()), px = b => { const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
      // A phone view of a card, w pixels wide: blur, glare, dim warm light, noise, and not quite where we think it is.
      const shoot = (b, w, r) => { const S = k => (r() * 2 - 1) * k, c = new OffscreenCanvas(w * 1.4 | 0, w * 1.9 | 0), x = c.getContext('2d', { willReadFrequently: true }), h = w * 88 / 63; x.fillStyle = '#333'; x.fillRect(0, 0, c.width, c.height); x.filter = `blur(${r() * w / 300}px) brightness(${.5 + r() * .6}) contrast(${.6 + r() * .4}) saturate(${.5 + r() * .6})`; x.imageSmoothingQuality = 'high'; x.translate(c.width / 2 + S(.015) * w, c.height / 2 + S(.015) * w); x.transform(1, S(.012), S(.012), 1, 0, 0); x.scale(1 + S(.015), 1 + S(.015)); x.drawImage(b, -w / 2, -h / 2, w, h); x.filter = 'none'; const q = r() * w - w / 2, g = x.createLinearGradient(q - w * .5, -w * .3, q + w * .5, w * .3); g.addColorStop(.3, 'rgba(255,240,200,0)'); g.addColorStop(.5, `rgba(255,240,200,${r() * .8})`); g.addColorStop(.7, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i++) if (i % 4 < 3) d.data[i] += S(7); return [d, [w, 0, c.width / 2, 0, w, c.height / 2, 0, 0, 1]]; };
      for (const [n, [a, ua, b, ub]] of jobs.entries()) { const r = rng(n + 11), A = await pic(ua), B = await pic(ub), ka = T.known(px(A)), kb = T.known(px(B)), t0 = performance.now(), df = T.differ(ka, kb), t1 = performance.now(); for (const w of [150, 200, 260]) for (const [who, im] of [[a, A], [b, B]]) { const [img, m] = shoot(im, w, r), t = performance.now(), { v, e, own } = T.lean(T.lift(img, m), ka, kb, df); out.push({ own, pair: a + b, w, who, v: who === a ? v : -v, e, ms: performance.now() - t, d: t1 - t0, n }); } }
      for (const [n, [ua, ub, uc]] of third.entries()) { const r = rng(n + 5), ka = T.known(px(await pic(ua))), kb = T.known(px(await pic(ub))), C = await pic(uc), df = T.differ(ka, kb); for (const w of [200, 260]) { const [img, m] = shoot(C, w, r); out.push({ third: 1, ...T.lean(T.lift(img, m), ka, kb, df) }); } } return out; }""", [jobs, third])
srv.shutdown()
X = [x for x in R if x.get('third') and x['e'] > 1.5]; R = [x for x in R if not x.get('third')]; q = [x['own'] for x in R if x['w'] > 150 and x['e'] > 1.5]
print('text fit when the language is known: lowest 1, 5, 50%', np.percentile(q, [1, 5, 50]).round(2), '| when it is neither: 50, 95, 99%', np.percentile([x['own'] for x in X], [50, 95, 99]).round(2), '| lead when neither', np.percentile([abs(x['v']) for x in X], [50, 95, 99]).round(2))
for w in (150, 200, 260):
    for pair in ('jaen', 'zhen', 'jazh'):
        r = [x for x in R if x['w'] == w and x['pair'] == pair]; v = np.array([x['v'] for x in r]); e = np.array([x['e'] for x in r]); print(f'card {w} px {pair}: one look right {np.mean(v > 0):.3f}', ' | '.join(f'sure at {t}: {np.mean((abs(v) > t) & (e > 1.5)):.3f} wrong {np.mean((v < -t) & (e > 1.5)):.4f}' for t in (.04, .07, .1)))
print('ms to compare', round(np.mean([x['ms'] for x in R]), 1), 'to prepare a pair', round(np.mean([x['d'] for x in R]), 1)); bad = sorted((x for x in R if x['v'] < -.04), key=lambda x: x['v'])[:6]; print([(x['who'], x['w'], round(x['v'], 2), round(x['e'], 1), jobs[x['n']]) for x in bad])
