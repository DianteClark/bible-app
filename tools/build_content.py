#!/usr/bin/env python3
"""Build data/daily.json and data/trivia.json from the source lists, and validate every reference."""
import json, os, sys, collections
sys.path.insert(0, os.path.dirname(__file__))
from daily_src1 import D1
from daily_src2 import D2
from trivia_src import CATEGORIES, Q

ROOT = os.path.join(os.path.dirname(__file__), '..')
BIB = os.path.join(ROOT, 'data', 'bible')
_cache = {}
def exists(ref):
    parts = ref.split('.')
    b, c = parts[0], int(parts[1])
    for tr in ('BSB', 'KJV', 'DRC'):
        p = os.path.join(BIB, tr, b + '.json')
        if os.path.exists(p):
            data = _cache.setdefault(p, json.load(open(p)))
            if c > len(data): return False
            if len(parts) > 2:
                for v in parts[2].split('-'):
                    if int(v) > len(data[c - 1]) or not data[c - 1][int(v) - 1]: return False
            return True
    return False

def main():
    errors = []
    daily = D1 + D2
    dup = [k for k, v in collections.Counter(d[0] for d in daily).items() if v > 1]
    if dup: errors.append(f'duplicate daily refs: {dup}')
    for d in daily:
        if not exists(d[0]): errors.append('bad daily ref ' + d[0])
    # spread themes: interleave the two lists so similar books aren't clustered
    import random
    rnd = random.Random(7)
    order = daily[:]
    rnd.shuffle(order)
    # pin a few special days (day-of-year index, 0-based)
    pins = {0: 'GEN.1.1', 358: 'LUK.2.10-11', 359: 'JHN.1.14', 364: 'REV.22.20'}
    for idx, ref in pins.items():
        j = next(i for i, d in enumerate(order) if d[0] == ref)
        if idx < len(order): order[idx], order[j] = order[j], order[idx]
    order = order[:366]  # one per calendar day; extras rotate in when lists change
    out = [dict(ref=r, title=t, context=c, meaning=m, reflect=q) for r, t, c, m, q in order]
    json.dump({'verses': out}, open(os.path.join(ROOT, 'data', 'daily.json'), 'w'), ensure_ascii=False, indent=0)

    qs = []
    seen = set()
    for i, (cat, d, q, a, c, ref, why) in enumerate(Q):
        if q in seen: errors.append('dup question ' + q)
        seen.add(q)
        if ref and not exists(ref): errors.append('bad trivia ref ' + ref)
        if not (0 <= c < len(a)): errors.append('bad answer idx ' + q)
        qs.append(dict(id=f'q{i}', cat=cat, d=d, q=q, a=a, c=c, ref=ref, why=why))
    cats = [dict(id=i, name=n, icon=e) for i, n, e in CATEGORIES]
    json.dump({'categories': cats, 'questions': qs}, open(os.path.join(ROOT, 'data', 'trivia.json'), 'w'), ensure_ascii=False, indent=0)

    st = json.load(open(os.path.join(ROOT, 'data', 'stories.json')))
    for s in st['stories']:
        for r in s['refs'] + [s['keyverse']]:
            rr = r if r.count('.') else r
            if not exists(rr): errors.append(f'bad story ref {s["id"]} {r}')

    print('daily:', len(out), 'trivia:', len(qs), dict(collections.Counter(q['cat'] for q in qs)), 'hard:', sum(q['d'] == 3 for q in qs))
    print('stories:', len(st['stories']))
    if errors:
        print('\n'.join(errors)); sys.exit(1)

if __name__ == '__main__':
    main()
