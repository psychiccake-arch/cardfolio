"""Japanese pictures TCGdex does not have, from Scrydex. Usage: python -I tools/fetch_ja_more.py <work folder>
Run after fetch_foreign.py. Writes ja/more.json: Scrydex set -> numbers that have a picture. build_foreign.py checks the numbering."""
import json, os, sys, hashlib, time, urllib.request, concurrent.futures as F
W = sys.argv[1]; B = 'https://images.scrydex.com/pokemon/'
SETS = '''adv1 adv2 adv3 adv4 adv5 advp base1 base2 base3 base4 bw1b bw1w bw2 bw3h bw3p bw4 bw5s bw6f bw7 bw8s bw9 bwp cp1 cp2 cp3 cp4 cp5 cp6 dp3 dp6 dpp ecard1 ecard2 ecard3 ecard4 ecard5 gym1 gym2 l2 l3 ll1 lp
m1l m1s m2 m2a m3 m4 m5 m6 m6a mbg mc mf mp neo1 neo2 neo3 neo4 pcg1 pcg2 pcg3 pcg4 pcg5 pcg6 pcg7 pcg8 pcg9 pcg10 pcgp pt1 pt2 pt3 pt4 si sm10 sm10a sm10b sm11 sm11a sm11b sm12 sm12a sm1m sm1p sm1s sm2k sm2l sm2p sm3h sm3n sm3p
sm4a sm4p sm4s sm5m sm5p sm5s sm6 sm6a sm6b sm7 sm7a sm7b sm8 sm8a sm8b sm9 sm9a sm9b smp sv10 sv11b sv11w sv5m sv8 svp swsh2 swsh3 swsh4 swsh8 vs1 wcs23 web1 xy xy2 xy3 xy4 xy5g xy6 xy7 xy8b xy8r xy9 xy10 xy11f xyp'''.split()
def get(i):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(B + i + '/small', headers={'User-Agent': 'card-index/1'}), timeout=30).read()
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return b''
            time.sleep(1 + k)
blank = hashlib.md5(get('zzz_ja-1')).digest()  # the card back it answers for cards it has no picture of
os.makedirs(W + '/img', exist_ok=True); P = W + '/ja/more.json'; have = json.load(open(P)) if os.path.exists(P) else {}
def one(s, n):
    f = f'{W}/img/jx~{s}-{n}.webp'
    if os.path.exists(f): return n
    b = get(f'{s}_ja-{n}')
    if not b or len(b) < 3000 or hashlib.md5(b).digest() == blank: return None
    open(f + '.t', 'wb').write(b); os.replace(f + '.t', f); return n
def whole(s, pool):
    got, n, step = [], 1, 24 if s != 'mc' else 48; empty = 0; gap = 72 if s.endswith('p') and s[:-1].isalpha() else 24
    while empty < gap and n < 1000: r = list(pool.map(lambda k: one(s, k), range(n, n + step))); got += [x for x in r if x]; empty = 0 if any(r) else empty + step; n += step
    return got
with F.ThreadPoolExecutor(12) as pics, F.ThreadPoolExecutor(3) as sets:
    todo = {sets.submit(whole, s, pics): s for s in SETS if s not in have}
    for f in F.as_completed(todo): have[todo[f]] = f.result(); json.dump(have, open(P + '.t', 'w')); os.replace(P + '.t', P); print(todo[f], len(f.result()), flush=True)
print('pictures', sum(map(len, have.values())), 'in', len(have), 'sets')
