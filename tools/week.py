"""Adds last week's prices to today's list, so the app can show how much the cards went up or down.
Usage: python -I tools/week.py <prices.json> <history folder>
The folder keeps one list for each of the last 7 days. The app gets only the prices that changed, as
w: { at, p, x }, in the same shape as the list itself. A card that is not in w kept its price, or is new."""
import datetime, json, os, re, sys
DAY = 864e5; f, H = sys.argv[1:3]; os.makedirs(H, exist_ok=True); new = json.load(open(f, encoding='utf8')); new.pop('w', None)
save = lambda j, to: json.dump(j, open(to, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
# Named after the day the prices are from: the source updates around 20:00 UTC.
save(new, os.path.join(H, datetime.datetime.fromtimestamp(new['at'] / 1000 - 20 * 3600, datetime.timezone.utc).strftime('%Y-%m-%d') + '.json'))
old = None
for n in sorted(x for x in os.listdir(H) if re.fullmatch(r'\d{4}-\d\d-\d\d\.json', x)):
    j = json.load(open(os.path.join(H, n), encoding='utf8')); age = (new['at'] - j['at']) / DAY
    if age > 7.6: os.remove(os.path.join(H, n))
    elif age > .6 and not old: old = j
if old:
    w = {k: {s: d for s, c in old[k].items() if (d := {n: v for n, v in c.items() if n in new[k].get(s, {}) and v != new[k][s][n]})} for k in 'px'}
    new['w'] = {'at': old['at'], **w}; print('compared with', round((new['at'] - old['at']) / DAY, 1), 'days ago,', sum(len(c) for c in w['p'].values()), 'cards changed')
else: print('nothing to compare with yet')
save(new, f); print(os.path.getsize(f), 'bytes,', len(os.listdir(H)), 'days kept')
