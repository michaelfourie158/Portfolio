# What really happens on each ball, by stage of the innings: eight main countries, 2015 on. Writes real_scores.json.
import json,zipfile,statistics as st,sys,collections
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'};out={}
for k,f in(('t20','t20s_male'),('odi','odis_male'),('tests','tests_male')):
    z=zipfile.ZipFile(f+'.zip');C=[collections.Counter() for _ in'123'];inns=collections.defaultdict(list);res=collections.Counter()
    for n in z.namelist():
        if not n.endswith('.json'):continue
        g=json.loads(z.read(n));I=g['info']
        if I['dates'][0]<'2015' or not set(I['teams'])<=T or 'method' in I['outcome'] or(k!='tests' and 'winner' not in I['outcome']):continue
        i=[x for x in g['innings'] if not x.get('super_over')]
        o=I['outcome'];res['chased' if 'wickets' in o.get('by',{}) else 'defended' if 'by' in o else 'draw/tie']+=1
        for q,x in enumerate(i):
            runs=w=b=0
            for ov in x['overs']:
                h=1 if k=='tests' else (0 if ov['over']<6 else 1 if ov['over']<16 else 2) if k=='t20' else (0 if ov['over']<10 else 1 if ov['over']<40 else 2);c=C[h]
                for d in ov['deliveries']:
                    e=d.get('extras',{});c['all']+=1;runs+=d['runs']['total'];c['total']+=d['runs']['total'];W=len(d.get('wickets',[]));w+=W
                    if 'wides' in e:c['wide']+=1;continue
                    if 'noballs' in e:c['nb']+=1;continue
                    b+=1;c['ball']+=1;c['W']+=W
                    c['ro']+=sum(v['kind']=='run out' for v in d.get('wickets',[]))
                    r=d['runs']['total'];c[f'r{min(r,6) if r!=5 else 4}']+=1
            inns[q].append((runs,w,b,bool(x.get('declared'))))
    out[k]=dict(stages=[{x:c[x]/max(1,c['ball']) for x in('r1','r2','r3','r4','r6','W','ro')}|{'wide':c['wide']/max(1,c['all']),'nb':c['nb']/max(1,c['all']),'rpo':6*c['total']/max(1,c['ball'])} for c in C],innings={q:[round(st.mean(a),1) for a in list(zip(*v))[:3]]+[round(st.pstdev([a[0] for a in v]),1),round(sum(a[1]==10 for a in v)/len(v),2),len(v)] for q,v in inns.items()},results=dict(res))
    print(k,dict(res));[print('  stage',h,{a:round(b,4) for a,b in x.items()}) for h,x in enumerate(out[k]['stages']) if x['rpo']];[print('  innings',q+1,'runs, wkts, balls, spread, all out share, n',v) for q,v in out[k]['innings'].items()]
json.dump(out,open('real_scores.json','w'))
