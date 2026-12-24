# Match-ups: how a batter's hand and own record change things against each kind of bowling. Writes vs.pkl for 7-export.
import pickle,math,collections,csv,statistics as st
from matchup_files import F
HAND={r['player_object_id']:r['batting_style'][0] for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace')) if r['batting_style']}
# Missing from the player table.
for i,h in {'535353':'r','1070183':'l','1158538':'r','1123428':'r','1398125':'r'}.items():HAND.setdefault(i,h)
TY=('r','l','off','leg','orth','wrist');out={}
for k in F:
    V=collections.defaultdict(lambda:[0,0,0]);H=collections.defaultdict(lambda:[0,0,0])
    for f in F[k]:
        v,_,h=pickle.load(open('mu_'+f+'.pkl','rb'))
        for z,x in v.items():
            for i in range(3):V[z][i]+=x[i]
        for (b,t,_p),x in h.items():
            for i in range(3):H[b,t][i]+=x[i]
    # 1. Hand: right- against left-handers for each kind of bowling, after taking out how good each group is overall.
    T={b:[sum(H[b,t][i] for t in TY) for i in range(3)] for b in'rl'};hand={}
    for t in TY:
        d=[]
        for i,j in((0,1),(2,1)):
            rate=lambda b:math.log(H[b,t][i]/H[b,t][j]/(T[b][i]/T[b][j]));x=rate('r')-rate('l')
            # its random error, from the wickets (or about 1.4 squared per ball for runs)
            e=(1/H['r',t][2]+1/H['l',t][2]) if i==2 else 1.4**2*(1/H['r',t][1]+1/H['l',t][1])
            x*=max(0,1-e/x**2) if x else 0
            share=H['r',t][1]/(H['r',t][1]+H['l',t][1]);d.append((round(x*(1-share),3),round(-x*share,3)))
        hand[t]={'R':[d[0][0],d[1][0]],'L':[d[0][1],d[1][1]]}
    # 2. The batter's own record against spin and pace, against batters of the same hand at that stage and in those years.
    N=collections.defaultdict(lambda:[0,0,0])
    for (p,t,h,y),x in V.items():
        for i in range(3):N[HAND.get(p,'r'),t,h,y][i]+=x[i]
    def table(use):
        P=collections.defaultdict(lambda:[0]*5)
        for (p,t,h,y),x in V.items():
            if use(y):
                n=N[HAND.get(p,'r'),t,h,y];q=P[p,t]
                for i in range(3):q[i]+=x[i]
                if n[1]:q[3]+=x[1]*n[0]/n[1];q[4]+=x[1]*n[2]/n[1]
        R={}
        for p in {p for p,_ in P}:
            a,b=P[p,'s'],P[p,'p']
            if min(a[1],b[1])<60:continue
            f=lambda q:(math.log((q[0]+1)/(q[3]+1)),math.log((q[2]+4)/(q[4]+4)))
            A,B=f(a),f(b);R[p]=(A[0]-B[0],A[1]-B[1],1/a[1]+1/b[1],1/(a[4]+4)+1/(b[4]+4),a,b)
        return R
    A,B,D=table(lambda y:y%2==0),table(lambda y:y%2==1),table(lambda y:True);par=[]
    for i in(0,1):
        P=[p for p in A if p in B and all(1/z[p][2]>=100 for z in(A,B))]
        x=[A[p][i] for p in P];y=[B[p][i] for p in P];tau=max(0,st.covariance(x,y));mean=st.mean(x+y)
        c=sum((a-b)**2 for a,b in zip(x,y))/sum(A[p][2+i]+B[p][2+i] for p in P);par.append((tau,c,mean))
    own={}
    for p,(s,o,us,uo,a,b) in D.items():
        w=a[1]/(a[1]+b[1]);r=[]
        for v,u,(tau,c,m) in((s,us,par[0]),(o,uo,par[1])):
            e=(v-m)*tau/(tau+c*u) if tau else 0;r+=[round(e*(1-w),3),round(-e*w,3)]
        own[p]=dict(run=(r[0],r[1]),out=(r[2],r[3]),raw=a[:3]+b[:3])
    out[k]=dict(hand=hand,own=own);print(k,'real spread: speed',round(par[0][0]**.5,3),'outs',round(par[1][0]**.5,3));print('  hand',hand)
pickle.dump((out,HAND),open('vs.pkl','wb'))
sel=pickle.load(open('final.pkl','rb'))
for k,L in sel.items():
    W=out[k]['own'];X=[(o['show'],W.get(o['id'])) for o in L if o['role']!='BWL'];print(k,'batters with a record',sum(1 for _,w in X if w),'of',len(X),'no hand',[o['show'] for o in L if o['id'] not in HAND])
    X=sorted((w['run'][0]-w['run'][1],n,[round(100*w['raw'][0]/w['raw'][1]),round(100*w['raw'][3]/w['raw'][4])]) for n,w in X if w);print('  better v pace',X[:7],'\n  better v spin',X[-7:])
