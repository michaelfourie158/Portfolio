# Writes cricket/grounds-data for grounds.js: run after grounds.py and grounds_fit.py. Usage: python3 grounds_export.py > rows.txt
import json,zipfile,collections,pickle,glob,statistics as st
from ground_list import G,find
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
fit=pickle.load(open('grounds.pkl','rb'));toss=collections.defaultdict(lambda:[0,0]);first=collections.defaultdict(list)
for k,fs in(('t20',['t20s_male.zip']+[f for f in glob.glob('l_*.zip') if f[2:5]!='sma']),('odi',['odis_male.zip']),('tests',['tests_male.zip'])):
    for f in fs:
        z=zipfile.ZipFile(f)
        for n in z.namelist():
            if not n.endswith('.json'):continue
            g=json.loads(z.read(n));I=g['info'];v=find(I['venue'])
            if not v or I['dates'][0]<'2010' or(not f.startswith('l_') and not set(I['teams'])<=T):continue
            for c in((k,v),(k,None)):toss[c][0]+=I['toss']['decision']=='bat';toss[c][1]+=1
            if I['dates'][0]>='2015' and 'method' not in I['outcome'] and g['innings'] and not(k!='tests' and I['outcome'].get('result')=='no result'):
                first[k,v].append(sum(d['runs']['total'] for o in g['innings'][0]['overs'] for d in o['deliveries']))
NEED=dict(t20=10,odi=6,tests=4);r=lambda x:round(x*1000);cnt=collections.Counter()
for key,g in G.items():
    F={}
    for k in('t20','odi','tests'):
        o=fit[k].get(key)
        if not o or o['n']<NEED[k]:continue
        p=toss[k,None][0]/toss[k,None][1];b,n=toss[k,key];s=o['spin'];a=first[k,key]
        F[k]=[r(o['run']+o['rs']*(1-s)),r(o['out']+o['os']*(1-s)),r(o['run']-o['rs']*s),r(o['out']-o['os']*s),round(100*(b+10*p)/(n+10)),round(st.mean(a)) if len(a)>=5 else 0,o['n']];cnt[k,g['country']]+=1
    if F:print('    '+json.dumps([key,g['name'],g['city'],g['country'],int(g['big'])]+[F.get(k,0) for k in('t20','odi','tests')],separators=(',',':'),ensure_ascii=False)+',')
import sys
print({k[0]:{c:cnt[k[0],c] for c in sorted(T)} for k in cnt},file=sys.stderr);print({k:round(v[0]/v[1],2) for k,v in toss.items() if k[1] is None},file=sys.stderr)
