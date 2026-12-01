import json,re,os,collections
APP='/home/claude/bible-app'
U="GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split()
AB={'Gen':'GEN','Ge':'GEN','Ex':'EXO','Exod':'EXO','Lev':'LEV','Num':'NUM','Nu':'NUM','Deut':'DEU','Josh':'JOS','Judg':'JDG','Judge':'JDG','Ruth':'RUT','1 Sam':'1SA','2 Sam':'2SA','1 Kings':'1KI','2 Kings':'2KI','2 King':'2KI','1 Chr':'1CH','2 Chr':'2CH','1 Chron':'1CH','2 Chron':'2CH','1 Ch':'1CH','Ezra':'EZR','Neh':'NEH','Esther':'EST','Esth':'EST','Job':'JOB','Ps':'PSA','Prov':'PRO','Eccl':'ECC','Eccles':'ECC','Cant':'SNG','Song':'SNG','Isa':'ISA','Jer':'JER','Lam':'LAM','Ezek':'EZK','Exek':'EZK','Dan':'DAN','Daniel':'DAN','Hos':'HOS','Joel':'JOL','Amos':'AMO','Obad':'OBA','Jonah':'JON','Micah':'MIC','Mic':'MIC','Nah':'NAM','Nahum':'NAM','Hab':'HAB','Zeph':'ZEP','Hag':'HAG','Zech':'ZEC','Mal':'MAL','Matt':'MAT','Mat':'MAT','Mark':'MRK','Luke':'LUK','John':'JHN','Acts':'ACT','Act':'ACT','Rom':'ROM','Romans':'ROM','1 Cor':'1CO','2 Cor':'2CO','Gal':'GAL','Eph':'EPH','Phil':'PHP','Col':'COL','1 Thess':'1TH','2 Thess':'2TH','1 Thes':'1TH','1 Tim':'1TI','2 Tim':'2TI','Titus':'TIT','Philemon':'PHM','Philem':'PHM','Heb':'HEB','James':'JAS','1 Pet':'1PE','2 Pet':'2PE','1 Peter':'1PE','1 John':'1JN','2 John':'2JN','3 John':'3JN','Jude':'JUD','Rev':'REV'}
names='|'.join(sorted((re.escape(k) for k in AB),key=len,reverse=True))
RX=re.compile(r'\b('+names+r')\.? (\d+):(\d+)(?:[-–](\d+))?((?:; ?\d+:\d+(?:[-–]\d+)?)*)')
def link(m):
    b=AB[m.group(1)]; ch=m.group(2); out=f'[[{b}.{ch}.{m.group(3)}'+(f'-{m.group(4)}' if m.group(4) else '')+f'|{m.group(1)}. {ch}:{m.group(3)}'+(f'-{m.group(4)}' if m.group(4) else '')+']]'
    for x in re.finditer(r'(; ?)(\d+):(\d+)(?:[-–](\d+))?',m.group(5) or ''):
        out+=f'{x.group(1)}[[{b}.{x.group(2)}.{x.group(3)}'+(f'-{x.group(4)}' if x.group(4) else '')+f'|{x.group(2)}:{x.group(3)}'+(f'-{x.group(4)}' if x.group(4) else '')+']]'
    return out
BARE=re.compile(r'(?<![\w.:])(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?(?![\d:])')
def linkall(d):
    # full refs first; then bare "13:4" refs take the most recent book named before them
    out=[]; pos=0; last=None
    for m in RX.finditer(d):
        out.append(bare(d[pos:m.start()],last)); out.append(link(m)); last=AB[m.group(1)]; pos=m.end()
    out.append(bare(d[pos:],last)); return ''.join(out)
def bare(seg,b):
    if not b: return seg
    return BARE.sub(lambda m: f'[[{b}.{m.group(1)}.{m.group(2)}'+(f'-{m.group(3)}' if m.group(3) else '')+f'|{m.group(0)}]]',seg)
E={}
for l in open('/tmp/sb/easton.jsonl'):
    x=json.loads(l); t=x['term'].strip()
    defs=[linkall(d.strip()) for d in x['definitions'] if d.strip()]
    if t in E: E[t]+=defs
    else: E[t]=defs
# bible text
text={}
for b in U:
    text[b]=json.load(open(f'{APP}/data/bible/BSB/{b}.json'))
allt='\n'.join(' '.join(v for v in c if isinstance(v,str)) for b in U for c in text[b])
words=collections.Counter(re.findall(r"(?<![-A-Za-z])[A-Za-z]+(?![-A-Za-z])",allt))
STOP={'God','Lord','LORD','Spirit','Son','Father','King','Most','High','Word','Holy','Day','Amen','Sabbath','Hades','Sheol'}
keep=set(); ALIAS={}
for t0 in E:
    for t in dict.fromkeys([t0, t0.replace('-','')]):
        if ',' in t or not re.fullmatch(r"[A-Z][a-z]+(?:[ -][A-Z]?[a-z]+)?",t) or t in STOP: continue
        parts=re.split('[ -]',t)
        if any(words.get(p.lower(),0)>0 for p in parts if p[0].isupper()): continue
        if t in allt:
            if t in keep and ALIAS.get(t,t)!=t0 and t!=t0: continue
            keep.add(t); ALIAS[t]=t0
print('kept terms',len(keep))
first=collections.defaultdict(set)
for t in keep: first[re.split('[ -]',t)[0]].add(t)
os.makedirs(f'{APP}/data/dict',exist_ok=True)
used=set()
for b in U:
    out={}
    for ci,c in enumerate(text[b],1):
        s=' '.join(v for v in c if isinstance(v,str))
        found=[]
        for m in re.finditer(r"\b[A-Z][a-z]+",s):
            w=m.group(0)
            for t in first.get(w,()):
                if (t if ALIAS[t]==t else t+'='+ALIAS[t]) not in found and s.startswith(t,m.start()) and (len(s)==m.start()+len(t) or not (s[m.start()+len(t)].isalpha() or s[m.start()+len(t)]=='-')): found.append(t if ALIAS[t]==t else t+'='+ALIAS[t])
        # prefer multiword: drop single if covered? keep both
        if found: out[str(ci)]=found[:40]; used.update(found[:40])
    json.dump(out,open(f'{APP}/data/dict/ch_{b}.json','w'),ensure_ascii=False,separators=(',',':'))
# all entries (whole dictionary searchable), split by letter
byl=collections.defaultdict(dict)
for t,d in E.items(): byl[t[0].upper()][t]=d
tot=0
for k,v in byl.items():
    js=json.dumps(v,ensure_ascii=False,separators=(',',':')); tot+=len(js)
    open(f'{APP}/data/dict/{k}.json','w').write(js)
print('used',len(used),'letters',sorted(byl), 'MB',tot/1e6)
json.dump(sorted(E),open(f'{APP}/data/dict/terms.json','w'),ensure_ascii=False,separators=(',',':'))
