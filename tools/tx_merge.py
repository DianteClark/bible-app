#!/usr/bin/env python3
"""Merge tools/tx/<lang>/*.json parts into tools/tx/<lang>.json, then validate & build data/i18n/<lang>.json."""
import json, os, sys, subprocess
ROOT = os.path.join(os.path.dirname(__file__), '..')
lang = sys.argv[1]
d = os.path.join(ROOT, 'tools', 'tx', lang)
out = {}
for f in sorted(os.listdir(d)):
    if f.endswith('.json'):
        part = json.load(open(os.path.join(d, f), encoding='utf-8'))
        key = f[:-5]
        base = key.split('_')[0]
        if base != key:
            out.setdefault(base, []).extend(part)
        else:
            out[key] = part
json.dump(out, open(os.path.join(ROOT, 'tools', 'tx', lang + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'i18n_extract.py'), 'check', lang])
