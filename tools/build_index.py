"""Builds app/data from a folder of card pictures. Usage:
  python tools/build_index.py <work folder> [feats|train|eval|codes|all]
codes: new cards only. Keeps the projection, so v stays and the foreign lists need no rebuild.
The work folder needs series.json, all.json and img/ (see tools/fetch.py).
The pictures themselves never go in the repo."""
import sys, os, json, base64, threading, time, http.server, functools, urllib.parse
import numpy as np
from playwright.sync_api import sync_playwright
WORK, STEP = sys.argv[1], (sys.argv[2:] or ['all'])[0]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + '/app/data'; NF, ND = 528, 128
EXTRA = json.load(open(WORK + '/extra.json')) if os.path.exists(WORK + '/extra.json') else {}  # pictures from fetch_more.py
LOOKS = {}  # other looks of a card, such as another foil, as numbers made by features()
for p in json.load(open(ROOT + '/tools/promos.json', encoding='utf8')):
    if p['lang'] == 'en': LOOKS.setdefault(p['id'], []).append(np.frombuffer(base64.b64decode(p['fp']), np.int8) / 20)
fname = lambda i: i.replace('%', '_').replace('?', '_').replace('!', '_x') + '.webp'

short = lambda u: 'x/' + u.split('/pokemon/')[1].removesuffix('/small') if 'scrydex' in u else 'p/' + u.split('.io/')[1].removesuffix('.png')

class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def translate_path(self, p):
        p = urllib.parse.unquote(p.split('?')[0]); return WORK + p if p.startswith('/img/') else ROOT + p
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
H.extensions_map = {**H.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp'}

def cards():
    ser = json.load(open(WORK + '/series.json', encoding='utf8')); sets = []; rows = []
    briefs = {}
    for c in json.load(open(WORK + '/all.json', encoding='utf8')): briefs.setdefault(c['id'][:-len(c['localId']) - 1], []).append(c)
    for s in ser:
        if s['id'] == 'tcgp': continue  # Pokemon TCG Pocket cards only exist on a phone
        for t in s['sets']:
            sets.append([t['id'], t['name'], s['id'], s['name'], t['cardCount']['official'], t['cardCount']['total']])
            for c in briefs.get(t['id'], []): rows.append((c['id'], len(sets) - 1, c['localId'], c['name'], bool(c.get('image') or c['id'] in EXTRA) and os.path.exists(f"{WORK}/img/{fname(c['id'])}")))
    return sets, rows

def run(jobs, mode, k=0, seed=1, hard=.5, extra=None, workers=max(2, min(8, (os.cpu_count() or 4) - 2))):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome'); g = b.new_page(); g.goto(f'http://127.0.0.1:{srv.server_port}/tools/blank.html')
        parts = [jobs[i:i + 100] for i in range(0, len(jobs), 100)]
        g.evaluate("""([n, x]) => { const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; window.ws = [...Array(n)].map(() => { const w = new Worker('/tools/worker.js', { type: 'module' }); if (x) w.first = { P: un(x[0]), codes: un(x[1]) }; return w; }); }""", [workers, extra])
        res = []
        for i in range(0, len(parts), workers * 4):
            res += g.evaluate("""async ([parts, o]) => { const out = []; let at = 0; await Promise.all(ws.map(async w => { while (at < parts.length) { const id = at++; const m = await new Promise((k, no) => { w.onmessage = e => k(e.data); w.onerror = e => no(new Error(e.message)); w.postMessage({ ...o, ...(w.first || {}), id, jobs: parts[id] }); w.first = null; }); if (m.err) throw Error(m.err); out[id] = m.buf ? await new Promise(k => { const f = new FileReader(); f.onload = () => k(f.result.split(',')[1]); f.readAsDataURL(new Blob([m.buf])); }) : m.out; } })); return out; }""", [parts[i:i + workers * 4], dict(mode=mode, k=k, seed=seed, hard=hard)])
        b.close()
    srv.shutdown()
    return res if mode == 'eval' else np.concatenate([np.frombuffer(base64.b64decode(r), np.float32).reshape(-1, 1 + k, NF) for r in res])

if __name__ == '__main__':
    sets, rows = cards(); pic = [r for r in rows if r[4]]; job = lambda i: [i, '/img/' + urllib.parse.quote(fname(pic[i][0]))]
    at = [i for i, r in enumerate(pic) for _ in range(1 + len(LOOKS.get(r[0], [])))]  # row of codes.bin -> card
    rs = np.random.default_rng(5); perm = rs.permutation(len(pic)); test, tr = perm[:1200], perm[1200:]
    print(len(sets), 'sets', len(rows), 'cards', len(pic), 'with pictures', flush=True)
    if STEP in ('feats', 'all'):
        t = time.time(); np.save(WORK + '/clean.npy', run([job(i) for i in range(len(pic))], 'f')[:, 0]); print('clean', round(time.time() - t), 's', flush=True)
        t = time.time(); np.save(WORK + '/aug.npy', run([job(int(i)) for i in tr[:7000]], 'f', k=5)); print('aug', round(time.time() - t), 's', flush=True)
    if STEP == 'codes': np.save(WORK + '/clean.npy', run([job(i) for i in range(len(pic))], 'f')[:, 0])
    if STEP in ('train', 'feats', 'codes', 'all'):
        X = np.load(WORK + '/clean.npy').astype(np.float64); X = np.array([f for r, x in zip(pic, X) for f in (x, *LOOKS.get(r[0], []))])
        if STEP == 'codes': P = np.fromfile(OUT + '/proj.bin', np.float32); Z = (X - P[:NF]) @ P[NF:].reshape(ND, NF).T.astype(np.float64); Z /= np.linalg.norm(Z, axis=1, keepdims=True)
        else:
            A = np.load(WORK + '/aug.npy').astype(np.float64)
            D = (A[:, 1:] - A[:, :1]).reshape(-1, NF); D = D - D.mean(0)
            Sw = D.T @ D / len(D); mean = X.mean(0); Xc = X - mean; Sb = Xc.T @ Xc / len(X)
            e, E = np.linalg.eigh(Sw + np.eye(NF) * np.trace(Sw) / NF * .15); Wh = E / np.sqrt(e)
            e2, E2 = np.linalg.eigh(Wh.T @ Sb @ Wh); W = (Wh @ E2[:, ::-1][:, :ND]).T
            P = np.concatenate([mean, W.ravel()]).astype(np.float32); Z = Xc @ W.T; Z /= np.linalg.norm(Z, axis=1, keepdims=True)
        codes = np.clip(np.round(Z * 300), -127, 127).astype(np.int8)
        os.makedirs(OUT, exist_ok=True); P.tofile(OUT + '/proj.bin'); codes.tofile(OUT + '/codes.bin')
        # Cards by set: [number, name, 1 if TCGdex has a picture, 0 if nobody has, or a code for the other two picture sites, see catalog.js, and how many more looks it has, if any]. codes.bin has one row per look of each card with a picture, in this order.
        lists = [[] for _ in sets]
        for r in rows: lists[r[1]].append([r[2], r[3], short(EXTRA[r[0]]) if r[4] and r[0] in EXTRA else int(r[4])] + ([len(LOOKS[r[0]])] if r[4] and r[0] in LOOKS else []))
        json.dump({'v': 2, 'sets': [s + [l] for s, l in zip(sets, lists)]}, open(OUT + '/cards.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        print({f: os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)}, flush=True)
    if STEP in ('eval', 'train', 'feats', 'codes', 'all'):
        ex = [base64.b64encode(open(OUT + f, 'rb').read()).decode() for f in ('/proj.bin', '/codes.bin')]
        for hard in (.4, 1, 2):
            r = [x for q in run([job(int(i)) for i in test[:500]], 'eval', hard=hard, extra=ex, seed=99) for x in q if not x.get('bad')]
            s1 = [x['top'][0][1] for x in r]; name = lambda i: pic[i][3]; [a.__setitem__(0, at[a[0]]) for x in r for l in ('top', 'junk') for a in x[l]]
            hit = [x['top'][0][0] == x['n'] for x in r]; nm = [name(x['top'][0][0]) == name(x['n']) for x in r]; t6 = [any(a[0] == x['n'] for a in x['top'][:6]) for x in r]
            print(f"hard {hard}: exact {np.mean(hit):.3f} right pokemon {np.mean(nm):.3f} exact in top 6 {np.mean(t6):.3f} ms {np.mean([x['ms'] for x in r]):.0f}")
            other = [max([s for a, s in x['top'] if name(a) != name(x['n'])] or [0]) for x in r]; print('  best other pokemon', np.percentile(other, [50, 95, 99, 100]).round(3), 'not a card', np.percentile([x['junk'][0][1] for x in r], [50, 95, 99, 100]).round(3), flush=True)
            lead = lambda t: t[0][1] - max([s for a, s in t if name(a) != name(t[0][0])] or [0])
            for lo, m in ((.7, 0), (.6, .1), (.6, .15), (.55, .15), (.55, .2)): good = lambda t: t[0][1] >= .7 or (t[0][1] >= lo and lead(t) >= m); print(f"  accept {lo} lead {m}: cards {np.mean([good(x['top']) for x in r]):.3f} wrong {np.mean([good(x['top']) and name(x['top'][0][0]) != name(x['n']) for x in r]):.4f} not a card {np.mean([good(x['junk']) for x in r]):.4f}")
            print('  score right', np.percentile([s for s, h in zip(s1, nm) if h], [1, 5, 25, 50]).round(3), 'score wrong', np.percentile([s for s, h in zip(s1, nm) if not h] or [0], [50, 95, 100]).round(3))
