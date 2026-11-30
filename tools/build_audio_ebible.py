"""Index chapter MP3s hosted on ebible.org/<id>/mp3/ into data/audio/<id>.json {BOOK:[url per chapter or null]}"""
import re, json, subprocess, sys, os
from urllib.parse import unquote
IDS = json.load(open('data/books.json'))
VALID = {b['id'] for b in IDS} | {'PS2', 'DAG', 'ESG', 'S3Y', 'SUS', 'BEL', 'LJE', '4MA', 'LAO'}
SFB = {'1Mos':'GEN','2Mos':'EXO','3Mos':'LEV','4Mos':'NUM','5Mos':'DEU','Jos':'JOS','Dom':'JDG','Rut':'RUT','1Sam':'1SA','2Sam':'2SA','1Kung':'1KI','2Kung':'2KI','1Krön':'1CH','2Krön':'2CH','Esra':'EZR','Neh':'NEH','Est':'EST','Job':'JOB','Ps':'PSA','Ord':'PRO','Pred':'ECC','Höga':'SNG','Jes':'ISA','Jer':'JER','Klag':'LAM','Hes':'EZK','Dan':'DAN','Hos':'HOS','Joel':'JOL','Amos':'AMO','Ob':'OBA','Jona':'JON','Mika':'MIC','Nah':'NAM','Hab':'HAB','Sef':'ZEP','Hagg':'HAG','Sak':'ZEC','Mal':'MAL','Matt':'MAT','Mark':'MRK','Luk':'LUK','Joh':'JHN','Apg':'ACT','Rom':'ROM','1Kor':'1CO','2Kor':'2CO','Gal':'GAL','Ef':'EPH','Fil':'PHP','Kol':'COL','1Tess':'1TH','2Tess':'2TH','1Tim':'1TI','2Tim':'2TI','Tit':'TIT','Filem':'PHM','Hebr':'HEB','Jak':'JAS','1Pet':'1PE','2Pet':'2PE','1Joh':'1JN','2Joh':'2JN','3Joh':'3JN','Jud':'JUD','Upp':'REV'}
def get(u): return subprocess.run(['curl', '-s', '-m', '60', u], capture_output=True, text=True).stdout
NT_MODE = False
def index(base):
    page = get(base)
    hrefs = re.findall(r'href="([^"]+\.mp3)"', page, re.I)
    out = {}
    for h in hrefs:
        name = unquote(h.rsplit('/', 1)[-1])
        m = re.search(r'([1-4]?[A-Z][A-Z0-9]{1,2})[_\-]?0*(\d{1,3})\.mp3$', name)
        b = c = None
        if m and m.group(1) in VALID: b, c = m.group(1), int(m.group(2))
        else:
            m = re.search(r'SFB\d+-([1-5]?[A-Za-zÅÄÖåäö]+)0*(\d+)\.mp3$', name)
            if m and m.group(1) in SFB: b, c = SFB[m.group(1)], int(m.group(2))
        if not b:
            m = re.match(r'^(\d\d)_(\d\d)_[A-Za-z0-9_]+\.mp3$', name)  # FCBH style: NT book number, chapter
            NT = ['MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV']
            if m and NT_MODE and 1 <= int(m.group(1)) <= 27: b, c = NT[int(m.group(1)) - 1], int(m.group(2))
        if not b or c == 0: continue
        url = h if h.startswith('http') else base + h
        out.setdefault(b, {})[c] = url
    return {b: [chs.get(i) for i in range(1, max(chs) + 1)] for b, chs in out.items()}
if __name__ == '__main__':
    os.makedirs('data/audio', exist_ok=True)
    for spec in sys.argv[1:]:
        key, base = spec.split('=', 1)
        globals()['NT_MODE'] = key.endswith('nt')
        d = index(base)
        n = sum(sum(1 for u in v if u) for v in d.values())
        json.dump(d, open(f'data/audio/{key}.json', 'w'), separators=(',', ':'))
        print(key, len(d), 'books', n, 'chapters')
