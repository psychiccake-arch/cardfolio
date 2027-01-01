"""Builds app/data/ja.* and zh.* with the projection that is already in app/data. Run it after every build_index.py.
  python tools/build_foreign.py <work folder>      (pictures from tools/fetch_foreign.py)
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
def build(lang, src):
    sets, jobs, rows = [], [], []
    for s in json.load(open(f'{W}/ja/sets_{src}.json', encoding='utf8')):
        l = []
        for c in s['cards']:
            f = f"{src}~{c['id']}.webp"; pic = int(bool(c.get('image')) and os.path.exists(W + '/img/' + f)); e = english(c['name'], lang); l.append([c['localId'], e, pic] + ([c['name']] if c['name'] != e else []))
            if pic: jobs.append([len(jobs), '/img/' + urllib.parse.quote(f)]); rows.append(e)
        sets.append([s['id'], s['name'], s['serie']['id'], s['serie']['name'], s['cardCount']['official'], s['cardCount']['total'], l])
    F = B.run(jobs, 'f')[:, 0].astype(np.float64); P = np.fromfile(B.OUT + '/proj.bin', np.float32).astype(np.float64); mean, M = P[:B.NF], P[B.NF:].reshape(B.ND, B.NF)
    promo = [p for p in json.load(open(HERE + '/promos.json', encoding='utf8')) if p['lang'] == lang]
    for p in promo:  # 2: known to the scanner, but there is no picture to show
        s = next((x for x in sets if x[0] == p['set']), None)
        if not s: s = [p['set'], p['setName'], 'promo', 'Promos', 0, 0, []]; sets.append(s)
        s[6].append([p['no'], p['n'], 2, p['native']]); F = np.vstack([F, np.frombuffer(base64.b64decode(p['fp']), np.int8) / 20]); rows.append(p['n'])
    Z = (F - mean) @ M.T; Z /= np.linalg.norm(Z, axis=1, keepdims=True); np.clip(np.round(Z * 300), -127, 127).astype(np.int8).tofile(f'{B.OUT}/{lang}.bin')
    json.dump({'v': json.load(open(B.OUT + '/cards.json', encoding='utf8'))['v'], 'sets': sets}, open(f'{B.OUT}/{lang}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(sets), 'sets', sum(len(s[6]) for s in sets), 'cards', len(rows), 'for the scanner', os.path.getsize(f'{B.OUT}/{lang}.json'), os.path.getsize(f'{B.OUT}/{lang}.bin'), flush=True); return jobs, rows
if __name__ == '__main__': build('ja', 'ja'); build('zh', 'zh-tw')
