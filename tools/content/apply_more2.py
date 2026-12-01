import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from more2_kids import KSTORIES, KQUESTIONS, KVERSES
from more2_explore import CONN, TL
R = os.path.join(os.path.dirname(__file__), '..', '..')
L = {'es': 1, 'pt': 2}
kids = json.load(open(f'{R}/data/kids.json')); conn = json.load(open(f'{R}/data/connections.json')); tl = json.load(open(f'{R}/data/timeline.json'))
add = {l: {} for l in L}
def put(path, tri):
    for l, i in L.items(): add[l][path] = tri[i]
for sid, v in KSTORIES.items():
    kids['stories'][sid] = {'text': [x[0] for x in v['text']], 'ask': v['ask'][0], 'big': v['big'][0]}
    for j, x in enumerate(v['text']): put(f'kids|stories.{sid}.text.{j}', x)
    put(f'kids|stories.{sid}.ask', v['ask']); put(f'kids|stories.{sid}.big', v['big'])
for q, a, ref in KQUESTIONS:
    if any(x['q'] == q[0] for x in kids['questions']): continue
    i = len(kids['questions']); kids['questions'].append({'q': q[0], 'a': a[0], 'ref': ref})
    put(f'kids|questions.{i}.q', q); put(f'kids|questions.{i}.a', a)
for ref, s in KVERSES:
    if any(x['ref'] == ref for x in kids['verses']): continue
    i = len(kids['verses']); kids['verses'].append({'ref': ref, 'simple': s[0]}); put(f'kids|verses.{i}.simple', s)
for cat, ot, nt, title, summ in CONN:
    if any(x['title'] == title[0] for x in conn['items']): continue
    i = len(conn['items']); conn['items'].append({'cat': cat, 'title': title[0], 'ot': ot, 'nt': nt, 'summary': summ[0]})
    put(f'connections|items.{i}.title', title); put(f'connections|items.{i}.summary', summ)
for era, ord_, refs, story, when, title, text in TL:
    if any(x['title'] == title[0] for x in tl['events']): continue
    i = len(tl['events']); ev = {'era': era, 'ord': ord_, 'when': when[0], 'title': title[0], 'text': text[0], 'refs': refs}
    if story: ev['story'] = story
    tl['events'].append(ev)
    put(f'timeline|events.{i}.when', when); put(f'timeline|events.{i}.title', title); put(f'timeline|events.{i}.text', text)
for name, d in (('kids', kids), ('connections', conn), ('timeline', tl)):
    json.dump(d, open(f'{R}/data/{name}.json', 'w'), ensure_ascii=False, indent=1)
for l in L:
    p = f'{R}/tools/tx/{l}/add_more2.json'
    old = json.load(open(p)) if os.path.exists(p) else {}
    old.update(add[l]); json.dump(old, open(p, 'w'), ensure_ascii=False, indent=0)
print('kids', len(kids['stories']), len(kids['questions']), len(kids['verses']), 'conn', len(conn['items']), 'tl', len(tl['events']), 'added', len(add['es']))
