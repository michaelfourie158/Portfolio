import urllib.error;import pickle,json,re,urllib.request as u,urllib.parse as up,time
F=pickle.load(open('final.pkl','rb'));names=sorted({o['show'] for L in F.values() for o in L})
def get(ts):
    r=u.Request('https://en.wikipedia.org/w/api.php?'+up.urlencode(dict(action='query',prop='revisions',rvprop='content',rvslots='main',format='json',redirects=1,titles='|'.join(ts))),headers={'User-Agent':'generic-client'})
    for k in range(5):
        try:raw=u.urlopen(r,timeout=60).read();break
        except urllib.error.HTTPError as e:
            if e.code!=429:raise
            time.sleep(max(60,int(e.headers.get('Retry-After') or 0)))
    d=json.loads(raw)['query'];m={t:t for t in ts}
    for z in('normalized','redirects'):
        for x in d.get(z,[]):
            for a,b in m.items():
                if b==x['from']:m[a]=x['to']
    P={p['title']:p['revisions'][0]['slots']['main']['*'] for p in d['pages'].values() if 'revisions' in p}
    return {a:P.get(b,'') for a,b in m.items()}
txt={}
def run(todo,f):
    for i in range(0,len(todo),25):
        c=todo[i:i+25];R=get([f(n) for n in c])
        for n in c:
            t=R.get(f(n),'')
            if re.search(r'infobox cricketer',t,re.I) and re.search(r'column1',t):txt[n]=t
        time.sleep(20)
run(names,lambda n:n)
for suf in(' (cricketer)',):run([n for n in names if n not in txt],lambda n:n+suf)
X={'Umar Gul':'Umar Gul','Steve Smith':'Steve Smith (cricketer)'}
print('no page',[n for n in names if n not in txt])
W={}
def num(s):
    s=re.sub(r'<ref.*|\{\{.*?\}\}|<!--.*?-->','',s).replace(',','').strip();m=re.match(r'\d+(\.\d+)?',s);return float(m[0]) if m else None
for n,t in txt.items():
    for i in'12345':
        c=re.search(r'\|\s*column'+i+r'\s*=\s*(.*)',t)
        if not c:continue
        c=c[1];k='t20' if re.search('T20I|Twenty20 Int',c) else 'odi' if re.search('ODI|One Day Int',c,re.I) else 'tests' if 'Test' in c else None
        if not k:continue
        g=lambda f:(lambda m:num(m[1]) if m else None)(re.search(r'\|\s*'+f+i+r'[ \t]*=[ \t]*(.*)',t))
        W.setdefault(n,{})[k]={f:g(f) for f in('matches','runs','bat avg','deliveries','wickets','bowl avg')}
pickle.dump(W,open('wiki.pkl','wb'))
ok=bad=0;miss=0
for k,L in F.items():
    for o in L:
        w=W.get(o['show'],{}).get(k)
        if not w or w['matches'] is None:miss+=1;print('  no wiki',k,o['show']);continue
        d=o['d'];dif=[(f,d[a],w[f]) for f,a in(('matches','m'),('runs','runs'),('wickets','bw')) if w[f] is not None and abs(d[a]-w[f])>0]
        if dif:bad+=1;print(k,o['show'],d['y1'],dif)
        else:ok+=1
print('exact',ok,'different',bad,'unchecked',miss)
