# How batters change as they face more balls, each compared with themselves at the same stage of the innings.
import pickle,collections,math
from matchup_files import F
EDGE=[0,3,6,10,15,20,30,45,60,90,120,170];out={}
for k in F:
    S=collections.defaultdict(lambda:[0,0,0])
    for f in F[k]:
        for z,x in pickle.load(open('mu_'+f+'.pkl','rb'))[1].items():
            for i in range(3):S[z][i]+=x[i]
    S={z:x for z,x in S.items() if z[0]!='tail'};G=collections.defaultdict(lambda:[0,0,0]);P=collections.defaultdict(lambda:[0,0,0]);E=collections.defaultdict(lambda:[0,0])
    for (p,n,h),x in S.items():
        for i in range(3):G[h][i]+=x[i]
    for (p,n,h),x in S.items():
        g=G[h]
        for i in range(3):P[p][i]+=x[i]
        E[p][0]+=x[1]*g[0]/g[1];E[p][1]+=x[1]*g[2]/g[1]
    res=[]
    # the settling curve and each batter's level depend on each other, so go round a few times
    cur=[[1,1] for _ in EDGE]
    for _ in range(30):
        L=collections.defaultdict(lambda:[0,0])
        for (p,n,h),x in S.items():
            g=G[h];L[p][0]+=x[1]*g[0]/g[1]*cur[n][0];L[p][1]+=x[1]*g[2]/g[1]*cur[n][1]
        q=[[0,0,0,0,0] for _ in EDGE]
        for (p,n,h),x in S.items():
            if P[p][1]<300:continue
            g=G[h];a=q[n];a[0]+=x[0];a[1]+=x[1]*g[0]/g[1]*P[p][0]/L[p][0];a[2]+=x[2];a[3]+=x[1]*g[2]/g[1]*(P[p][2]+2)/(L[p][1]+2);a[4]+=x[1]
        cur=[[a[0]/a[1],a[2]/a[3]] if a[1] else [1,1] for a in q]
    W=sum(a[4] for a in q);m=[sum(c[i]*a[4] for c,a in zip(cur,q))/W for i in(0,1)]
    print(k)
    out[k]=[]
    for n,(c,a) in enumerate(zip(cur,q)):
        if a[4]<4000:continue
        mid=EDGE[n] if n==0 else (EDGE[n]+(EDGE[n+1] if n+1<len(EDGE) else EDGE[n]*1.3)-1)/2
        out[k].append([round(mid,1),round(math.log(c[0]/m[0]),3),round(math.log(c[1]/m[1]),3)]);print(f'  from {EDGE[n]} balls: speed x{c[0]/m[0]:.2f} wicket chance x{c[1]/m[1]:.2f} ({a[4]} balls, {a[2]} wickets)')
pickle.dump(out,open('settle.pkl','wb'));print(out)
