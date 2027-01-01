"""Builds app/data/ja.* and zh.* with the projection that is already in app/data. Run it after every build_index.py.
  python tools/build_foreign.py <work folder>      (pictures from tools/fetch_foreign.py and fetch_ja_more.py)
Names are turned into English where possible, so they can be searched. promos.json adds cards no list has:
it holds the scanner's numbers for them, not pictures."""
import sys, os, json, csv, re, base64, urllib.parse
sys.argv = sys.argv[:2] + ['none']
import numpy as np
import build_index as B
W = B.WORK; HERE = os.path.dirname(os.path.abspath(__file__))
WORDS = {'ja': [('ロケット団の', "Team Rocket's "), ('ひかる', 'Shining '), ('かがやく', 'Radiant '), ('わるい', 'Dark '), ('やさしい', 'Light '), ('アローラ', 'Alolan '), ('ガラル', 'Galarian '), ('ヒスイ', 'Hisuian '), ('パルデア', 'Paldean '), ('メガ', 'Mega '), ('ゲンシ', 'Primal '), ('（デルタ種）', ' δ'), ('基本', 'Basic '), ('エネルギー', ' Energy')],
         'zh': [('火箭隊的', "Team Rocket's "), ('光輝', 'Radiant '), ('阿羅拉', 'Alolan '), ('伽勒爾', 'Galarian '), ('洗翠', 'Hisuian '), ('帕底亞', 'Paldean '), ('超級', 'Mega '), ('基本', 'Basic '), ('能量', ' Energy')]}
def species():
    t = {}
    for r in csv.DictReader(open(W + '/ja/species.csv', encoding='utf8')): t.setdefault(r['local_language_id'], {})[r['pokemon_species_id']] = r['name']
    en = t['9']; f = lambda *k: sorted({(t[x][i], en[i]) for x in k for i in t.get(x, {}) if i in en}, key=lambda p: -len(p[0])); return {'ja': f('1', '11'), 'zh': f('4')}
SP = species()
def english(n, lang):
    s = n
    for a, b in SP[lang]:
        if a in s: s = s.replace(a, '\x01' + b + '\x02')
    found = re.findall('\x01(.*?)\x02', s)
    for a, b in WORDS[lang]: s = s.replace(a, b)
    s = re.sub(r'\s+', ' ', re.sub('\x02(?=(ex|EX|GX|V|VMAX|VSTAR|BREAK|LEGEND|LV))', '\x02 ', s).replace('\x01', '').replace('\x02', '').replace('＆', ' & ').replace('&', ' & ')).strip()
    if s.isascii() or re.fullmatch(r'[\x00-\x7fé♀♂δ’]+', s): return s
    return f"{' & '.join(found)} ({n})" if found else n
# Scrydex set -> set in the list, where the names differ. Sets in neither list get a name here, or their code.
SAME = {'base1': 'PMCG1', 'base2': 'PMCG2', 'base3': 'PMCG3', 'base4': 'PMCG4', 'gym1': 'PMCG5', 'gym2': 'PMCG6', 'mp': 'M-P', 'svp': 'SV-P', 'swsh8': 'S8', **{f'ecard{i}': f'E{i}' for i in range(1, 6)}}
NAMES = {'xy': 'The Best of XY', 'si': 'Southern Islands', 'base1': 'Expansion Pack', 'base2': 'Jungle', 'base3': 'Mystery of the Fossils', 'base4': 'Rocket Gang', 'gym1': "Leaders' Stadium", 'gym2': 'Challenge from the Darkness', 'bwp': 'BW promos', 'xyp': 'XY promos', 'smp': 'SM promos', 'dpp': 'DP promos', 'lp': 'L promos', 'pcgp': 'PCG promos', 'advp': 'ADV promos', 'cp6': '20th Anniversary'}
CHECKED = {'si'}  # every card compared by eye
INORDER = {'vs1', 'web1'}  # numbered like the list: compared the first 18 by eye, most have no US card
def us():  # the US cards, to name pictures by: same numbers, same card
    n = [c[1] for s in json.load(open(B.OUT + '/cards.json', encoding='utf8'))['sets'] for c in s[6] if c[2] for _ in range(1 + (c[3] if len(c) > 3 else 0))]; k = np.fromfile(B.OUT + '/codes.bin', np.int8).reshape(-1, B.ND).astype(np.float32); return n, k / np.linalg.norm(k, axis=1, keepdims=True)
def more(sets, project):
    """Adds Scrydex pictures to sets. Yields (row name, numbers) in the order the cards are listed."""
    have = json.load(open(W + '/ja/more.json')); names, U = us(); known = json.load(open(W + '/tcg/names.json', encoding='utf8')) if os.path.exists(W + '/tcg/names.json') else {}; by = {s[0].lower(): s for s in sets}; key = lambda n: re.sub(r'[^a-z]', '', n.lower().split("'s ")[-1].split(' ex')[0].split(' gx')[0])[:6]; told = []
    jobs = [(s, n) for s, l in have.items() for n in l if os.path.getsize(f'{W}/img/jx~{s}-{n}.webp')]; F = B.run([[i, '/img/' + urllib.parse.quote(f'jx~{s}-{n}.webp')] for i, (s, n) in enumerate(jobs)], 'f')[:, 0].astype(np.float64); Z = project(F); sim = (Z.astype(np.float32) @ U.T); best = sim.argmax(1); top = sim.max(1); out = {}; ua = np.array(names)
    other = lambda i: sim[i][ua != names[best[i]]].max()  # the likeliest card with another name
    for s in have:
        ix = [i for i, j in enumerate(jobs) if j[0] == s]
        if not ix: continue
        t = by.get(SAME.get(s, s).lower()); num = {}
        if t:
            for c in t[6]:
                if c[0].lstrip('0').isdigit(): num[int(c[0])] = c
            sure = [i for i in ix if top[i] > .85 and jobs[i][1] in num and num[jobs[i][1]][1].isascii()]; good = sum(key(num[jobs[i][1]][1]) == key(names[best[i]]) for i in sure)
            told.append((s, len(ix), f'{good}/{len(sure)}'))
            for i in ix:  # some names in the list are garbled, and a US card with the same picture has the right one
                c = num.get(jobs[i][1])
                if c and not c[1].isascii() and (top[i] > .82 or top[i] > .74 and top[i] - other(i) > .12): c[3:] = [c[3] if len(c) > 3 else c[1]]; c[1] = names[best[i]]
            if len(sure) < 5 and len(ix) > 30 and s not in INORDER or s not in INORDER and good < len(sure) * .8: t = None; num = {}  # numbered differently, or can't tell
            else:
                for i in ix:
                    c = num.get(jobs[i][1])
                    if c and not c[2]: c[2] = f'x/{s}_ja-{jobs[i][1]}'; out[(t[0], c[0])] = Z[i]
                continue
        # Not in the list: only cards whose picture is known from a US card, or that the price list knows by number, because that gives the name.
        l = [(jobs[i][1], names[best[i]], i) for i in ix if s in CHECKED or top[i] > .82 or top[i] > .74 and top[i] - other(i) > .12]
        got = {x[0] for x in l}; l = sorted(l + [(jobs[i][1], known[s][f'+{jobs[i][1]}'], i) for i in ix if jobs[i][1] not in got and f'+{jobs[i][1]}' in known.get(s, {})])
        if l: sets.append([s, NAMES.get(s, s.upper()), 'x', 'More', 0, max(x[0] for x in l), [[str(n), e, f'x/{s}_ja-{n}'] for n, e, _ in l]]); out.update({(s, str(n)): Z[i] for n, _, i in l})
        told.append((s, len(ix), 'new', len(l)))
    # Every picture that clearly is a US card should carry that card's name.
    at = {f'x/{s}_ja-{n}': i for i, (s, n) in enumerate(jobs)}; pair = [(c[1], names[best[at[c[2]]]], c[2]) for s in sets for c in s[6] if isinstance(c[2], str) and top[at[c[2]]] > .88]; odd = [p for p in pair if p[0].isascii() and key(p[0]) != key(p[1])]
    print(told); print('names that disagree with the picture:', len(odd), 'of', len(pair), odd[::max(1, len(odd) // 40)]); return out
def build(lang, src):
    sets, jobs, rows = [], [], []
    for s in json.load(open(f'{W}/ja/sets_{src}.json', encoding='utf8')):
        l = []
        for c in s['cards']:
            f = f"{src}~{c['id']}.webp"; pic = int(bool(c.get('image')) and os.path.exists(W + '/img/' + f)); e = english(c['name'], lang); l.append([c['localId'], e, pic] + ([c['name']] if c['name'] != e else []))
            if pic: jobs.append([len(jobs), '/img/' + urllib.parse.quote(f)]); rows.append(e)
        sets.append([s['id'], s['name'], s['serie']['id'], s['serie']['name'], s['cardCount']['official'], s['cardCount']['total'], l])
    F = B.run(jobs, 'f')[:, 0].astype(np.float64); P = np.fromfile(B.OUT + '/proj.bin', np.float32).astype(np.float64); mean, M = P[:B.NF], P[B.NF:].reshape(B.ND, B.NF)
    def project(F): Z = (F - mean) @ M.T; return Z / np.linalg.norm(Z, axis=1, keepdims=True)
    at = iter(project(F)); row = {(s[0], c[0]): next(at) for s in sets for c in s[6] if c[2]}
    if lang == 'ja' and os.path.exists(W + '/ja/more.json'): row.update(more(sets, project))
    promo = [p for p in json.load(open(HERE + '/promos.json', encoding='utf8')) if p['lang'] == lang]
    for p in promo:  # 2: known to the scanner, but there is no picture to show
        s = next((x for x in sets if x[0] == p['set']), None)
        if not s: s = [p['set'], p['setName'], 'promo', 'Promos', 0, 0, []]; sets.append(s)
        s[6].append([p['no'], p['n'], 2, p['native']]); row[(p['set'], p['no'])] = project(np.frombuffer(base64.b64decode(p['fp']), np.int8)[None] / 20)[0]
    # Names the price list has in English (tools/prices.py writes them next to its downloads).
    if lang == 'ja' and os.path.exists(W + '/tcg/names.json'):
        better = json.load(open(W + '/tcg/names.json', encoding='utf8'))
        for s in sets:
            if (not s[1].isascii() or s[1] == s[0].upper()) and s[0] in better.get('*', {}): s[1] = better['*'][s[0]]
            for c in s[6]:
                n = better.get(s[0], {}).get(c[0])
                if n and not c[1].isascii(): c[3:] = [c[3] if len(c) > 3 else c[1]]; c[1] = n
    # One row of numbers per card with a picture, in the order of the list.
    keys = [(s[0], c[0]) for s in sets for c in s[6] if c[2]]; rows = [c[1] for s in sets for c in s[6] if c[2]]; Z = np.array([row[k] for k in keys]); np.clip(np.round(Z * 300), -127, 127).astype(np.int8).tofile(f'{B.OUT}/{lang}.bin')
    json.dump({'v': json.load(open(B.OUT + '/cards.json', encoding='utf8'))['v'], 'sets': sets}, open(f'{B.OUT}/{lang}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(sets), 'sets', sum(len(s[6]) for s in sets), 'cards', len(rows), 'for the scanner', os.path.getsize(f'{B.OUT}/{lang}.json'), os.path.getsize(f'{B.OUT}/{lang}.bin'), flush=True); return jobs, rows
if __name__ == '__main__': build('ja', 'ja'); build('zh', 'zh-tw')
