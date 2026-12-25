# Real SA20: how often each kind of ball happens by stage, how wickets fall, byes and extra runs. Every SA20 match; wicket kinds lean on all T20 leagues where SA20 has few.
import json,zipfile,collections,pickle,glob,csv,re,statistics as st
src=open('matchups.py').read();ns={};exec(src[src.index('ID={'):src.index('V=collections')],{'csv':csv,'re':re},ns);ID,ST=ns['ID'],ns['ST']
ids,pool=pickle.load(open('sa20_ids.pkl','rb'));C=pickle.load(open('career.pkl','rb'))['t20'];ST=dict(ST)
for p in pool:
    s=(p['style'] or '').lower()
    if s and p['id'] in ids:ST[ids[p['id']]]='off' if re.search('spin|break|orthodox',s) else 'r'
SPIN={'off','leg','orth','wrist'};K=['behind','caught','caught and bowled','bowled','lbw','stumped','run out']
def keeper(side):
    b=max(side,key=lambda p:C.get(p,{'st':0})['st'],default=None);return b if b and C.get(b,{'st':0})['st']>2 else None
def read(files):
    B=[collections.Counter() for _ in range(3)];H={(s,h):collections.Counter() for s in('spin','pace') for h in range(3)};R={s:collections.Counter() for s in('spin','pace')};W=collections.Counter();N=collections.Counter();I1=[];ch=nm=so=0;V=collections.defaultdict(list)
    for f in files:
        z=zipfile.ZipFile(f)
        for x in z.namelist():
            if not x.endswith('.json'):continue
            g=json.loads(z.read(x));I=g['info'];reg=I['registry']['people'];pid=lambda a:ID.get(reg.get(a,''),'cs'+reg.get(a,a));S={t:[pid(p) for p in ps] for t,ps in I['players'].items()};kp={t:keeper(ps) for t,ps in S.items()};tot=[];balls=[]
            for i in g.get('innings',[]):
                if i.get('super_over'):so+=1;continue
                opp=[t for t in S if t!=i['team']];tt=bb=0
                for o in i.get('overs',[]):
                    h=0 if o['over']<6 else 1 if o['over']<15 else 2
                    for d in o['deliveries']:
                        e=d.get('extras',{});t=ST.get(pid(d['bowler']));s=None if not t else 'spin' if t in SPIN else 'pace';tt+=d['runs']['total'];B[h]['all']+=1
                        if 'wides' in e:B[h]['wide']+=1;W[min(e['wides'],5)-1]+=1;continue
                        if 'noballs' in e:B[h]['nb']+=1;N[min(6,d['runs']['total']-1)]+=1;continue
                        bb+=1;B[h]['ball']+=1;ws=[w for w in d.get('wickets',[]) if w['kind'] in('caught','caught and bowled','bowled','lbw','stumped','run out','hit wicket')]
                        if ws:B[h]['W']+=1
                        else:
                            r=d['runs']['total'];B[h][f'r{r}']+=1
                            if s:
                                R[s][r]+=1
                                if 'byes' in e:R[s]['b',r]+=1
                                if 'legbyes' in e:R[s]['lb',r]+=1
                        for w in ws:
                            if s and w['kind'] in K:
                                who=[pid(v['name']) for v in w.get('fielders',[]) if 'name' in v]
                                H[s,h]['behind' if w['kind']=='caught' and who and who[0]==kp[opp[0]] else w['kind']]+=1
                tot.append(tt);balls.append(bb)
            if len(tot)>1 and (balls[0]>=114 or True) and 'method' not in I['outcome'] and I['outcome'].get('winner'):
                nm+=1;I1.append(tot[0]);ch+='wickets' in I['outcome'].get('by',{});V[I['venue']].append(tot[0])
    return B,H,R,W,N,I1,ch/nm,so,V
sa=read(['l_sat.zip']);al=read(sorted(glob.glob('l_*.zip')))
B,H,R,W,N,I1,ch,so,V=sa
stages=[{k:round(b[k]/b['ball'],5) for k in('r0','r1','r2','r3','r4','r6','W')}|{'wide':round(b['wide']/b['all'],4),'nb':round(b['nb']/b['all'],4)} for b in B]
how={}
for s in('spin','pace'):
    how[s]=[]
    for h in range(3):
        a=al[1][s,h];n=sum(a.values());c=H[s,h];k=150;m=sum(c.values());how[s].append([round((c[x]+k*a[x]/n)/(m+k),3) for x in K])
AR=al[2];bye={s:[[round(AR[s][b,r]/AR[s][r],4) for b in('b','lb')] for r in(1,2,3,4)] for s in('spin','pace')}
tw=sum(al[3].values());tn=sum(al[4].values())
out=dict(stages=stages,how=how,bye=bye,wide=[round(al[3][i]/tw,3) for i in range(5)],nb=[round(al[4][i]/tn,3) for i in range(7)],first=[st.mean(I1),st.stdev(I1),len(I1)],chase=ch)
allh=collections.Counter();[allh.update(c) for c in H.values()];t=sum(allh.values())
print(json.dumps(out));print('SA20 wickets',t,{k:round(100*v/t,1) for k,v in allh.most_common()},'bowler type known',t/max(1,sum(b['W'] for b in B)),'super overs',so);print({k:(round(st.mean(v)),len(v)) for k,v in V.items()})
json.dump(out,open('sa20_rates.json','w'))
