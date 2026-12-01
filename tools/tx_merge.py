#!/usr/bin/env python3
"""Build data/i18n/<lang>.json from tools/tx/<lang>/:
  base.pack.json      {"file|path": text}  (frozen earlier work)
  add_*.json          {"file|path": text}  (new strings)
  <file>[_N].json     [text, ...] in current extraction order (whole-file translations)
  ui.json, books.json
Writes tools/tx/<lang>.missing.json with English strings still untranslated."""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import importlib.util
spec = importlib.util.spec_from_file_location('ix', os.path.join(ROOT, 'tools', 'i18n_extract.py')); ix = importlib.util.module_from_spec(spec)
sys.argv_saved = sys.argv; sys.argv = ['x', '--lib']; spec.loader.exec_module(ix); sys.argv = sys.argv_saved
lang = sys.argv[1]
d = os.path.join(ROOT, 'tools', 'tx', lang)
ex = ix.extract()                      # {file: [(path, en), ...]}
pack, arrays = {}, {}
for f in sorted(os.listdir(d)):
    if not f.endswith('.json'): continue
    data = json.load(open(os.path.join(d, f), encoding='utf-8'))
    key = f[:-5]
    if key == 'base.pack' or key.startswith('add_'): pack.update(data)
    elif key in ('ui', 'books'): pack[key] = data
    else: arrays.setdefault(key.split('_')[0], []).extend(data)
bad = False
for f, arr in arrays.items():
    pairs = ex.get(f, [])
    if len(arr) != len(pairs): print(f'{lang}: {f} has {len(arr)} strings, expected {len(pairs)}'); bad = True; continue
    for (p, _), t in zip(pairs, arr): pack[f'{f}|{p}'] = t
missing = {}
for f, pairs in ex.items():
    for p, en in pairs:
        if f'{f}|{p}' not in pack: missing[f'{f}|{p}'] = en
os.makedirs(os.path.join(ROOT, 'data', 'i18n'), exist_ok=True)
json.dump(pack, open(os.path.join(ROOT, 'data', 'i18n', lang + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(missing, open(os.path.join(ROOT, 'tools', 'tx', lang + '.missing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
uiM = [k for k in json.load(open(os.path.join(ROOT, 'tools', 'tx', 'en.json')))['ui'] if k not in pack.get('ui', {})]
print(lang, 'WITH ERRORS' if bad else 'ok', len(pack), 'strings;', len(missing), 'content strings missing;', len(uiM), 'ui keys missing')
