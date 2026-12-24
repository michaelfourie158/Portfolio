# How much of each day of a Test is really played: fits a rainy-day model to match length, days used and result. No library needed.
import json,zipfile,random,math,collections
from ground_list import find,G
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
z=zipfile.ZipFile('tests_male.zip');M=[]
for n in z.namelist():
    if not n.endswith('.json'):continue
    g=json.loads(z.read(n));I=g['info']
    if I['dates'][0]<'2010' or not set(I['teams'])<=T:continue
    b=sum(1 for x in g['innings'] for o in x['overs'] for d in o['deliveries'] if not({'wides','noballs'}&set(d.get('extras',{}))))/6+2*(len(g['innings'])-1)
    N=len(I['dates']);v=find(I['venue'])
    if N>5:N=5
    M.append((N,b,I['outcome'].get('result')=='draw',G[v]['country'] if v else None))
rnd=random.Random(4)
def sim(p,m,sd,n=6000):
    # a dry day: about 90 less a little; a wet day loses a share of it, and p is the chance of a wet day
    out=[]
    for _ in range(n):
        c=[0]
        for d in range(5):
            x=min(92,rnd.gauss(m,sd))
            if rnd.random()<p:x*=1-rnd.random()**.8
            c.append(c[-1]+max(0,x))
        out.append(c)
    return out
def like(P,D):
    # draws: total is the sum of five days (smoothed); wins on day N: between the sums of N-1 and N days
    tot=[c[5] for c in P];L=0
    H=collections.Counter(int(t//10) for t in tot);n=len(P);U={}
    for N,b,dr,_ in D:
        if dr:q=(H[int(b//10)]+H[int(b//10)-1]*.5+H[int(b//10)+1]*.5)/2/n
        else:
            k=(N,int(b//4))
            if k not in U:U[k]=sum(c[N-1]<b<=c[N]+3 for c in P)/n
            q=U[k]
        L+=math.log(q+.0008)
    return L
best=max((like(sim(p,m,sd,2500),M),p,m,sd) for p in(.1,.15,.2,.25,.3,.35) for m in(84,86,88) for sd in(3,5));print('all',best,len(M))
_,p0,m,sd=best;grid=[.02,.05,.08,.12,.16,.2,.25,.3,.35,.4,.5];S={p:sim(p,m,sd,5000) for p in grid};res={}
for c in sorted(T):
    D=[x for x in M if x[3]==c]
    # weak pull towards the overall figure
    pri=lambda p:3*(math.log(p)*p0/.25+math.log(1-p)*(1-p0)/.25)/4
    W=[(math.exp(min(0,0)+like(S[p],D)+pri(p)-max(like(S[q],D)+pri(q) for q in grid)),p) for p in grid];res[c]=sum(w*p for w,p in W)/sum(w for w,p in W);print(c,len(D),sum(x[2] for x in D),round(res[c],3))
print('mean lost per match',{c:round(450-sum(x[5] for x in sim(p,m,sd,3000))/3000) for c,p in res.items()})
