# How wickets really fall against spin and pace, who takes the catches, and byes, leg byes and extra runs off wides and no-balls.
# Balls: matches between the eight countries since 2015. Catches: every match in the records. Writes wickets.json and catches.pkl.
import json,zipfile,collections,pickle,csv,ast,glob
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
src=open('matchups.py').read();ns={'__name__':'x'};exec(src[src.index('ID={'):src.index('V=collections')],{'csv':csv,'re':__import__('re')},ns);ID,ST=ns['ID'],ns['ST'];SPIN={'off','leg','orth','wrist'}
C=pickle.load(open('career.pkl','rb'));out={};catch={}
F={'t20':'t20s_male','odi':'odis_male','tests':'tests_male'};HF={'t20':'t20_t20i','odi':'odi-_odi','tests':'test_test'}
OB={r['player_id']:r['player_object_id'] for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace'))}
def keeper(k,side):
    best=max(side,key=lambda p:C[k].get(p,{'st':0})['st'],default=None);return best if best and C[k].get(best,{'st':0})['st']>2 else None
for k,f in F.items():
    K={(s,h):collections.Counter() for s in('spin','pace') for h in(0,1,2)};R={s:collections.Counter() for s in('spin','pace')};W=collections.Counter();N=collections.Counter();n=collections.Counter();c=collections.Counter();done=set()
    for q in [f]+([x[:-4] for x in glob.glob('l_*.zip')] if k=='t20' else []):
        z=zipfile.ZipFile(q+'.zip')
        for x in z.namelist():
            if not x.endswith('.json'):continue
            g=json.loads(z.read(x));I=g['info'];reg=I['registry']['people'];pid=lambda a:ID.get(reg.get(a,''),'cs'+reg.get(a,a));done.add(x[:-5])
            main=q==f and I['dates'][0]>='2015' and set(I['teams'])<=T;S={t:[pid(p) for p in ps] for t,ps in I['players'].items()};kp={t:keeper(k,ps) for t,ps in S.items()}
            for t,ps in S.items():
                for p in ps:
                    if p!=kp[t]:n[p]+=1
            for i in g.get('innings',[]):
                if i.get('super_over'):continue
                opp=[t for t in S if t!=i['team']][0]
                for o in i.get('overs',[]):
                    h=1 if k=='tests' else (0 if o['over']<(6 if k=='t20' else 10) else 1 if o['over']<(16 if k=='t20' else 40) else 2)
                    for d in o['deliveries']:
                        e=d.get('extras',{});t=ST.get(pid(d['bowler']));s=None if not t else 'spin' if t in SPIN else 'pace'
                        if main:
                            if 'wides' in e:W[min(e['wides'],5)-1]+=1
                            elif 'noballs' in e:N[min(6,d['runs']['total']-1)]+=1
                            elif s:
                                r=d['runs']['total'];R[s][r]+=1
                                if 'byes' in e:R[s]['b',r]+=1
                                if 'legbyes' in e:R[s]['lb',r]+=1
                        for w in d.get('wickets',[]):
                            who=[pid(v['name']) for v in w.get('fielders',[]) if 'name' in v and not v.get('substitute')]
                            if w['kind']=='caught' and who and who[0]!=kp[opp]:c[who[0]]+=1
                            if main and s and w['kind'] in('caught','caught and bowled','bowled','lbw','stumped','run out'):
                                K[s,h]['behind' if w['kind']=='caught' and who and who[0]==kp[opp] else w['kind']]+=1
    # older matches, from scorecards
    P={}
    M=list(csv.DictReader(open(f'hf/{HF[k]}_Matches_Data.csv',encoding='utf8',errors='replace')))
    for m in M:
        i=m['Match ID'].split('.')[0]
        if i in done:continue
        P[i]={m[f'Team{a} Name']:[OB.get(str(p).split('.')[0]) for p in ast.literal_eval(m[f'Team{a} Playing 11'] or '[]')] for a in'12'}
        for ps in P[i].values():
            kk=keeper(k,ps)
            for p in ps:
                if p!=kk:n[p]+=1
    for b in csv.DictReader(open(f'hf/{HF[k]}_Batting_Card.csv')):
        i=b['Match ID'].split('.')[0]
        if i in P and b['wicketType']=='caught' and b['fielders'].startswith('['):
            w=[OB.get(str(p)) for p in ast.literal_eval(b['fielders'])]
            if not w or w[0]==OB.get(b['bowler'].split('.')[0]):continue
            for ps in P[i].values():
                if w[0] in ps and w[0]!=keeper(k,ps):c[w[0]]+=1
    catch[k]=(n,c)
    out[k]={'how':{s:[{a:round(v/sum(K[s,h].values()),4) for a,v in K[s,h].most_common()} for h in((1,) if k=='tests' else (0,1,2))] for s in('spin','pace')},
      'bye':{s:{r:[round(R[s]['b',r]/max(1,R[s][r]),4),round(R[s]['lb',r]/max(1,R[s][r]),4)] for r in(1,2,3,4)} for s in('spin','pace')},
      'wide':[round(W[i]/sum(W.values()),4) for i in range(5)],'nb':[round(N[i]/sum(N.values()),4) for i in range(7)]}
    a=sum(c.values())/sum(n.values());print(k,json.dumps(out[k]));print('  catches a match, outfield',round(a,3),'best',[(C[k][p]['name'],n[p],round(c[p]/n[p],2)) for p in sorted((p for p in n if n[p]>=(60 if k!='t20' else 100) and p in C[k]),key=lambda p:-c[p]/n[p])[:8]])
json.dump(out,open('wickets.json','w'));pickle.dump(catch,open('catches.pkl','wb'))
