import csv,pickle,collections,json,ast,glob
I=lambda v:0 if v in('','nan',None) else int(float(v))
PL={};
for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace')):PL[r['player_id']]=r
OB={r['player_object_id']:r for r in PL.values()}
out={}
for k,f,dn in(('t20','hf/t20_t20i','t20s_male'),('odi','hf/odi-_odi','odis_male'),('tests','hf/test_test','tests_male')):
    rows,ph=pickle.load(open(dn+'.pkl','rb'));csy={m:y for m,y,_ in rows};G={}
    M=list(csv.DictReader(open(f+'_Matches_Data.csv',encoding='utf8',errors='replace')));dk=[c for c in M[0] if 'Date' in c][0]
    oid=lambda i:PL[i.split('.')[0]]['player_object_id'] if i.split('.')[0] in PL else 'x'+i
    for m in M:
        i=m['Match ID'].split('.')[0];y=m[dk][:4];y=int(y) if y else csy.get(i,2005);R={}
        for a in'12':
            for p in ast.literal_eval(m[f'Team{a} Playing 11'] or '[]'):R[oid(str(p))]={'t':m[f'Team{a} Name'],'bat':[],'bowl':[],'st':0}
        G[i]=(y,R)
    pos=collections.Counter()
    for b in csv.DictReader(open(f+'_Batting_Card.csv')):
        i=b['Match ID'].split('.')[0];p=oid(b['batsman']);
        if i not in G:continue
        R=G[i][1];e=R.setdefault(p,{'t':b['team'],'bat':[],'bowl':[],'st':0});pos[i,b['innings']]+=1
        if b['wicketType']=='stumping' and b['fielders'].startswith('['):
            for q in ast.literal_eval(b['fielders']):
                if oid(str(q)) in R:R[oid(str(q))]['st']+=1
        if b['wicketType'] in('DNB',''):continue
        e['bat'].append([I(b['runs']),None if b['balls'] in('','nan') else I(b['balls']),None if b['fours'] in('','nan') else I(b['fours']),None if b['sixes'] in('','nan') else I(b['sixes']),b['isOut']=='True' and b['wicketType']!='retired not out',pos[i,b['innings']]])
    for b in csv.DictReader(open(f+'_Bowling_Card.csv')):
        i=b['Match ID'].split('.')[0]
        if i in G and I(b['balls'])+I(b['conceded']):G[i][1].setdefault(oid(b['bowler id']),{'t':b['team'],'bat':[],'bowl':[],'st':0})['bowl'].append([I(b['balls']),I(b['conceded']),I(b['wickets'])])
    add=0
    for m,y,R in rows:
        if m not in G:G[m]=(y,R);add+=1
    out[k]=(G,ph);print(k,len(G),'added from cricsheet',add)
# T20 ratings also use the main domestic leagues. Each match keeps its competition's name.
G,ph=out['t20'];comp={m:'int' for m in G}
for f in sorted(glob.glob('l_*.pkl')):
    c=f[2:-4];rows,p2=pickle.load(open(f,'rb'))
    for m,y,R in rows:
        assert m not in G,m
        G[m]=(y,R);comp[m]=c
    for p,H in p2.items():
        Q=ph.setdefault(p,[[0]*6 for _ in'123'])
        for h in range(3):
            for i in range(6):Q[h][i]+=H[h][i]
out['comp']=comp
pickle.dump(out,open('master.pkl','wb'))
T={}
for k in('t20','odi','tests'):
    G,ph=out[k]
    D=T[k]={}
    for m,(y,R) in G.items():
        for p,e in R.items():
            d=D.setdefault(p,dict(id=p,team=collections.Counter(),comp=collections.Counter(),m=0,y0=9999,y1=0,inn=0,no=0,runs=0,kr=0,kb=0,sixes=0,sb=0,hs=0,f50=0,f100=0,bi=0,bb=0,br=0,bw=0,best=0,st=0,pos=[]))
            c=comp[m] if k=='t20' else 'int';d['comp'][c]+=1;d['m']+=1
            if c=='int':d['team'][e['t']]+=1
            d['y0']=min(d['y0'],y);d['y1']=max(d['y1'],y);d['st']+=e['st']
            for r,b,f4,s6,o,ps in e['bat']:
                d['inn']+=1;d['no']+=not o;d['runs']+=r;d['hs']=max(d['hs'],r);d['f100']+=r>=100;d['f50']+=50<=r<100;d['pos'].append(ps)
                if b is not None and(b or not r):d['kr']+=r;d['kb']+=b
                if s6 is not None and b is not None:d['sixes']+=s6
            for b,c,w in e['bowl']:d['bi']+=1;d['bb']+=b;d['br']+=c;d['bw']+=w
    for p,d in D.items():d['name']=OB[p]['player_name'] if p in OB else p
pickle.dump(T,open('career.pkl','wb'))
for k in T:
    for n in('MS Dhoni','Sachin Tendulkar','Viv Richards','Virat Kohli','Shane Warne','Jacques Kallis','AB de Villiers','Wasim Akram'):
        for d in T[k].values():
            if d['name']==n:print(k,n,dict(d['team']),dict(d['comp']),*[f'{a}={d[a]}' for a in('m','y0','y1','inn','no','runs','kr','kb','hs','f100','bb','br','bw','st')])
