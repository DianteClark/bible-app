"""Index of World English Bible audio (Winfred W. Henson, public domain) hosted at ebible.org.
Writes data/audio.json: { "BOOK": [url_ch1, url_ch2, ...] }"""
import re, json, subprocess, sys
from urllib.parse import unquote
BASE = 'https://ebible.org/eng-web/audio/'
ORDER = json.load(open('data/books.json'))
IDS = ['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL','MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV']
get = lambda u: subprocess.run(['curl', '-s', '-m', '40', u], capture_output=True, text=True).stdout
idx = get(BASE)
dirs = re.findall(r'href="(\d\d_[^"/]+/)"', idx)
out = {}
for d in dirs:
    n = int(d[:2]); bid = IDS[n - 1]
    page = get(BASE + d)
    files = sorted(set(re.findall(r'href="([^"]+\.mp3)"', page, re.I)))
    out[bid] = [BASE + d + f for f in files]
    print(bid, len(files), unquote(files[0]) if files else '-', file=sys.stderr)
json.dump(out, open('data/audio.json', 'w'), separators=(',', ':'))
