#!/usr/bin/env python3
"""Extract every translatable English string from the content files, in a stable order.

  python3 tools/i18n_extract.py            -> writes tools/tx/en.json  { file: [strings...] }
  python3 tools/i18n_extract.py check es   -> validates tools/tx/es.json against English and builds data/i18n/es.json

A language pack (data/i18n/<lang>.json) maps "file|path" -> translated string. The app
overlays it on the English data at load time, so refs/ids never change.
"""
import json, os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..')
FILES = ['daily', 'stories', 'kids', 'trivia', 'connections', 'timeline', 'calendar', 'enoch', 'names', 'people', 'jesus', 'extra', 'maps', 'prayers', 'intros', 'topics', 'games', 'worship', 'advent', 'christmas']
# keys whose string values are translatable
TX = {'alt', 'who', 'when', 'title', 'subtitle', 'text', 'takeaway', 'q', 'a', 'why', 'context', 'meaning', 'reflect', 'summary', 'about', 'intro',
      'note', 'name', 'role', 'jesus', 'when', 'modern', 'season', 'label', 'simple', 'big', 'ask', 'tagline', 'who', 'k', 'v',
      'range', 'blurb', 'chapters_label', 'kind', 'sub', 'facts', 'lesson', 'prayer'}
SKIP_FILE_KEYS = {('calendar', 'name'), ('enoch', 'name')}   # Hebrew month names, angel names stay as-is

def walk(obj, path, fname, out):
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f'{path}.{k}' if path else k
            if isinstance(v, str):
                if k in TX and (fname, k) not in SKIP_FILE_KEYS and v.strip() and not k.endswith('id'):
                    out.append((p, v))
            elif isinstance(v, list) and k in TX and all(isinstance(x, str) for x in v):
                for i, x in enumerate(v): out.append((f'{p}.{i}', x))
            else:
                walk(v, p, fname, out)
    elif isinstance(obj, list):
        for i, v in enumerate(obj): walk(v, f'{path}.{i}', fname, out)

def extract():
    res = {}
    for f in FILES:
        data = json.load(open(os.path.join(ROOT, 'data', f + '.json'), encoding='utf-8'))
        out = []; walk(data, '', f, out)
        # feast names should be translated even in calendar
        if f == 'calendar':
            for i, fe in enumerate(data['feasts']): out.append((f'feasts.{i}.name', fe['name']))
        res[f] = out
    return res

def main():
    os.makedirs(os.path.join(ROOT, 'tools', 'tx'), exist_ok=True)
    ex = extract()
    if len(sys.argv) > 2 and sys.argv[1] == 'check':
        lang = sys.argv[2]
        src = json.load(open(os.path.join(ROOT, 'tools', 'tx', lang + '.json'), encoding='utf-8'))
        pack = {}
        ok = True
        for f, pairs in ex.items():
            if f not in src: print(f'{lang}: missing file {f}'); continue
            tr = src[f]
            if len(tr) != len(pairs):
                print(f'{lang}: {f} has {len(tr)} strings, expected {len(pairs)}'); ok = False; continue
            for (p, en), t in zip(pairs, tr):
                if not isinstance(t, str) or not t.strip(): print('empty', f, p); ok = False
                pack[f'{f}|{p}'] = t
        if 'books' in src: pack['books'] = src['books']
        if 'ui' in src: pack['ui'] = src['ui']
        os.makedirs(os.path.join(ROOT, 'data', 'i18n'), exist_ok=True)
        json.dump(pack, open(os.path.join(ROOT, 'data', 'i18n', lang + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(lang, 'ok' if ok else 'WITH ERRORS', len(pack), 'strings')
        return
    json.dump({f: [s for _, s in pairs] for f, pairs in ex.items()}, open(os.path.join(ROOT, 'tools', 'tx', 'en.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    tot = 0
    for f, pairs in ex.items():
        w = sum(len(s.split()) for _, s in pairs); tot += w
        print(f'{f:12} {len(pairs):5} strings {w:6} words')
    print('total words', tot)

if __name__ == '__main__':
    main()

# ---------------- UI strings ----------------
import re, glob
def extract_ui():
    ui = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'js', '**', '*.js'), recursive=True)):
        src = open(f, encoding='utf-8').read()
        for m in re.finditer(r"\b(?:t|tx)\('([\w.]+)',\s*(['\"])((?:\\.|(?!\2).)*)\2\)", src):
            ui.setdefault(m.group(1), m.group(3).replace("\\'", "'").replace('\\"', '"'))
    bj = open(os.path.join(ROOT, 'js', 'bible.js'), encoding='utf-8').read()
    sec = re.search(r"export const SECTIONS = \{(.*?)\};", bj, re.S).group(1)
    for k, _q, v in re.findall(r"(\w+): (['\"])(.*?)\2", sec): ui['sec.' + k] = v
    can = re.search(r"export const CANONS = \{(.*?)\n\};", bj, re.S).group(1)
    for k, name, note in re.findall(r"(\w+): \{ name: '([^']*)', count: \d+, note: '((?:\\'|[^'])*)' \}", can):
        ui['canon.' + k] = name; ui['canonNote.' + k] = note.replace("\\'", "'")
    for i, title in enumerate(re.findall(r"\['([^']+)', \[", bj)): ui[f'tanakh.{i}'] = title
    lib = open(os.path.join(ROOT, 'js', 'views', 'library.js'), encoding='utf-8').read()
    for k, v in re.findall(r"(\w+): '([^']+)'", re.search(r"const GROUPS = \{(.*?)\};", lib).group(1)): ui['trg.' + k] = v
    ex = open(os.path.join(ROOT, 'js', 'views', 'explore.js'), encoding='utf-8').read()
    for sid, _q1, title, _q2, sub in re.findall(r"\{ id: '(\w+)', icon: '[^']*', title: (['\"])(.*?)\2, sub: (['\"])(.*?)\4", ex):
        ui['x.' + sid] = title.replace("\\'", "'"); ui['x.' + sid + '.sub'] = sub.replace("\\'", "'")
    st = open(os.path.join(ROOT, 'js', 'store.js'), encoding='utf-8').read()
    for ttl in re.findall(r"'([A-Za-z]+)'", re.search(r"export const TITLES = \[(.*?)\];", st).group(1)): ui['lvl.' + ttl] = ttl
    for m in ('gold', 'silver', 'bronze'): ui['medal.' + m] = m.capitalize()
    for i, d in ((1, 'Easy'), (2, 'Medium'), (3, 'Hard')): ui[f'diff.{i}'] = d
    ach = open(os.path.join(ROOT, 'js', 'achievements.js'), encoding='utf-8').read()
    for aid, name, desc, cat in re.findall(r"\{ id: '(\w+)', icon: '[^']*', name: '((?:\\'|[^'])*)', desc: '((?:\\'|[^'])*)', cat: '(\w+)'", ach):
        ui['ach.' + aid] = name.replace("\\'", "'"); ui['achd.' + aid] = desc.replace("\\'", "'"); ui['achc.' + cat] = cat
    pl = open(os.path.join(ROOT, 'js', 'views', 'plans.js'), encoding='utf-8').read()
    for pid, _q1, title, _q2, sub in re.findall(r"\{ id: '(\w+)', icon: '[^']*', color: '[^']*',(?: season: '\w+',)? title: (['\"])(.*?)\2, sub: (['\"])(.*?)\4", pl):
        ui['plan.' + pid] = title.replace("\\'", "'"); ui['plan.' + pid + '.sub'] = sub.replace("\\'", "'")
    pr = open(os.path.join(ROOT, 'js', 'views', 'prayer.js'), encoding='utf-8').read()
    for cid, name in re.findall(r"\['(\w+)', '[^']*', '(\w+)'\]", pr): ui['pr.c.' + cid] = name
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    for en, k in re.findall(r'aria-label="([^"]+)" data-i18n-aria="([\w.]+)"', html): ui[k] = en
    for k, en in re.findall(r'data-i18n="([\w.]+)">([^<]+)<', html):
        if not k.startswith('tab.'): ui.setdefault(k, en)  # tab names live in the built-in dictionary
    tts = open(os.path.join(ROOT, 'js', 'tts.js'), encoding='utf-8').read()
    for k, name in re.findall(r"(\w+): \{ name: '([^']+)', icon:", tts): ui['vp.' + k] = name
    for k in ('bright', 'light', 'sepia', 'dark', 'auto', 'yellow', 'green', 'blue', 'pink', 'purple'): ui['th.' + k] = k.capitalize()
    ui['a.play'] = 'Play'
    return ui

if __name__ == '__main__' and len(sys.argv) == 1:
    ui = extract_ui()
    d = json.load(open(os.path.join(ROOT, 'tools', 'tx', 'en.json'), encoding='utf-8'))
    d['ui'] = ui
    bk = json.load(open(os.path.join(ROOT, 'data', 'books.json'), encoding='utf-8'))
    d['books'] = {b['id']: b['name'] for b in bk}
    json.dump(d, open(os.path.join(ROOT, 'tools', 'tx', 'en.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('ui keys', len(ui), 'ui words', sum(len(v.split()) for v in ui.values()))
