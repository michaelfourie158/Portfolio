import pickle,collections,math,json
from ground_list import G
R=pickle.load(open('grounds_raw.pkl','rb'));D=collections.defaultdict
out={}
for fmt in('t20','odi','tests'):
    X=[r for r in R if r[0]==fmt];cells=[]
    for i,(f,per,n,v,bat,bowl,q,rows) in enumerate(X):
        for (q,ph,pos,t),c in rows.items():cells.append((n,v,(q,ph,pos,t),per,(per,bat),(per,bowl),q,t,c))
    E={}
    for m in(1,2):
        F=[D(lambda:1.) for _ in range(5)];keys=lambda c:(c[2],c[3],c[4],c[5],c[1] or 'other')
        for it in range(12):
            for j in range(5):
                o=D(float);e=D(float)
                for c in cells:
                    k=keys(c);p=c[8][0]
                    for a in range(5):p*=F[a][k[a]]
                    o[k[j]]+=c[8][m];e[k[j]]+=p
                pr=0 if j<2 else 40*m if j<4 else 0  # small samples of one team stay near normal
                for k in o:F[j][k]*=(o[k]+(25 if m==2 else 200)*(j in(2,3)))/(e[k]+(25 if m==2 else 200)*(j in(2,3))) if e[k] else 1
        E[m]=lambda c,F=F:c[8][0]*F[0][c[2]]*F[1][c[3]]*F[2][c[4]]*F[3][c[5]]
    # per match and type: observed and expected without the ground
    M=D(lambda:[0,0,0,0]);I=D(lambda:[0,0,0,0])
    for c in cells:
        a=(c[8][1],E[1](c),c[8][2],E[2](c))
        for k in((c[1],c[0],c[7]),(c[1],c[0],'all')):
            for z in range(4):M[k][z]+=a[z]
        for z in range(4):I[c[0],c[6]][z]+=a[z]
    def rand(t,o,e):
        # ground effects with chance removed: match-to-match noise measured, not assumed
        g=D(list)
        for (v,n,tt),x in M.items():
            if tt==t and x[e]>0:g[v].append((x[o],x[e]))
        tot=sum(b for v in g for a,b in g[v]);r0=sum(a for v in g for a,b in g[v])/tot
        mu={v:sum(a for a,b in L)/sum(b for a,b in L)/r0 for v,L in g.items() if v}
        s2=sum((a/r0-mu[v]*b)**2/b for v in mu for a,b in g[v])/max(1,sum(len(g[v])-1 for v in mu))
        big=[v for v in mu if len(g[v])>=8];w={v:sum(b for a,b in g[v]) for v in mu}
        tau=max(0,sum((mu[v]-1)**2-s2/w[v] for v in big)/len(big))
        return {v:(math.log(1+(mu[v]-1)*tau/(tau+s2/w[v])),len(g[v]),mu[v]) for v in mu},math.sqrt(tau),s2
    sp,ts,_=rand('all',0,1);wk,tw,_=rand('all',2,3)
    # spin against pace at the same ground
    d={}
    for z,(o,e) in(('run',(0,1)),('out',(2,3))):
        s,a,s2=rand('s',o,e);p,b,p2=rand('p',o,e);A=rand('all',o,e)[0]
        L=[v for v in s if v in p and s[v][1]>=8];raw={v:s[v][2]-p[v][2] for v in s if v in p}
        ex=lambda v,t:sum(x[e] for (vv,n,tt),x in M.items() if vv==v and tt==t)
        nv={v:s2/max(1,ex(v,'s'))+p2/max(1,ex(v,'p')) for v in raw};m0=sum(raw[v] for v in L)/len(L)
        tau=max(0,sum((raw[v]-m0)**2-nv[v] for v in L)/len(L));d[z]={v:(raw[v]-m0)*tau/(tau+nv[v]) for v in raw};print(fmt,z,'spin-pace true spread %.3f'%math.sqrt(tau))
    share={v:sum(x[1] for (vv,n,tt),x in M.items() if vv==v and tt=='s')/sum(x[1] for (vv,n,tt),x in M.items() if vv==v and tt=='all') for v in sp}
    out[fmt]={v:dict(n=sp[v][1],run=sp[v][0],out=wk[v][0],rs=d['run'].get(v,0),os=d['out'].get(v,0),spin=share[v]) for v in sp}
    # conditions shared by both sides on the day, beyond the ground
    def day(a,b,z):
        L=[]
        for n in {k[0] for k in I}:
            x,y=I.get((n,a)),I.get((n,b));v=X0.get(n)
            if x and y and v and x[z+1]>(20 if z==0 else 2) and y[z+1]>(20 if z==0 else 2):
                g=math.exp(out[fmt][v]['run' if z==0 else 'out']);L.append((x[z]/x[z+1]/g-1,y[z]/y[z+1]/g-1))
        ma=sum(l[0] for l in L)/len(L);mb=sum(l[1] for l in L)/len(L);return sum((p-ma)*(q-mb) for p,q in L)/len(L),len(L)
    X0={r[2]:r[3] for r in X}
    print(fmt,'ground spread: speed %.3f wickets %.3f'%(ts,tw),'day covariance speed',day(0,1,0),'wickets',day(0,1,2), 'inns1-3 run',day(0,2,0) if fmt=='tests' else '')
    for v in sorted(out[fmt],key=lambda v:-out[fmt][v]['run']):
        o=out[fmt][v];print('  %-19s n %3d speed %+.3f out %+.3f | spin: speed %+.3f out %+.3f'%(v,o['n'],o['run'],o['out'],o['rs'],o['os']))
pickle.dump(out,open('grounds.pkl','wb'))
