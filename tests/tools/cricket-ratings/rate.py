import pickle,collections,math,json,statistics as st
TEAMS=['South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies']
master=pickle.load(open('master.pkl','rb'));car=pickle.load(open('career.pkl','rb'))
def grp(p):return 0 if p<=2 else 1 if p<=4 else 2 if p<=5 else 3
def rates(k):
    G,ph=master[k];W={'t20':1,'odi':2,'tests':3}[k]
    b=collections.defaultdict(lambda:[0,0,0,0,0]);w=collections.defaultdict(lambda:[0,0,0])
    for m,(y,R) in G.items():
        if sum(1 for t in {e['t'] for e in R.values()} if t in TEAMS)<1:continue
        for e in R.values():
            if e['t'] not in TEAMS:continue
            for r,bl,f4,s6,o,ps in e['bat']:
                if ps>7:continue
                for g in(grp(ps),'all'):
                    x=b[y,g];x[0]+=r;x[1]+=o
                    if bl is not None and(bl or not r):x[2]+=r;x[3]+=bl;x[4]+=s6 or 0
            for a,c,v in e['bowl']:x=w[y];x[0]+=a;x[1]+=c;x[2]+=v
    ys=sorted({y for y,g in b});
    def win(D,y,g=None):
        h=W
        while 1:
            q=[sum(D[(yy,g) if g is not None else yy][i] for yy in range(y-h,y+h+1) if ((yy,g) if g is not None else yy) in D) for i in range(5 if g is not None else 3)]
            if (q[1] if g is not None else q[2])>=150 and(g is None or q[3]>3000) or h>25:return q
            h+=1
    B={(y,g):win(b,y,g) for y in ys for g in(0,1,2,3,'all')};V={y:win(w,y) for y in ys}
    X={}
    for m,(y,R) in G.items():
        if y not in V:continue
        for p,e in R.items():
            x=X.setdefault(p,collections.Counter())
            for r,bl,f4,s6,o,ps in e['bat']:
                q=B[y,grp(min(ps,7))];a=B[y,'all']
                x['ea']+=o*(q[0]/q[1]+a[0]/a[1])/2;x['outs']+=o;x['r']+=r   # expected runs per dismissal
                if bl is not None and(bl or not r) and q[3]:x['es']+=bl*(q[2]/q[3]+a[2]/a[3])/2;x['kr']+=r;x['kb']+=bl;x['e6']+=bl*(q[4]/q[3]+a[4]/a[3])/2;x['s6']+=s6 or 0
            for a,c,v in e['bowl']:q=V[y];x['bb']+=a;x['c']+=c;x['w']+=v;x['ec']+=a*q[1]/q[0];x['ew']+=a*q[2]/q[0]
    return X
# Short careers are pulled towards an ordinary record: as if everyone also had this many dismissals / wickets at a par record.
PRI={'t20':(8,8),'odi':(12,12),'tests':(12,15)}
def index(k,x):
    po,pw=PRI[k];o={}
    if x['outs']+x['r']:
        ea=x['ea']/x['outs'] if x['outs'] else 30
        A=math.log((x['r']+po*ea*.85)/(x['outs']+po)/ea);es=x['es']/x['kb'] if x['kb'] else 1;pb=po*ea/es if es else 1
        S=math.log((x['kr']+pb*es*.95)/(x['es']+pb*es)) if x['kb'] else 0
        s6=math.log((x['s6']+3)/(x['e6']+3))
        o['A'],o['S'],o['X']=A,S,s6
    if x['bb']:
        ne=x['ec']/x['bb'];nw=x['ew']/x['bb'];pb=pw/nw
        o['E']=-math.log((x['c']+pb*ne*1.03)/(x['ec']+pb*ne));o['K']=math.log((x['w']+pw*.9)/(x['ew']+pw))
    return o
WT={'t20':(.55,1.6,1.5,.75),'odi':(.8,1.0,1.1,.9),'tests':(1,.08,1,1)}
if __name__=='__main__':
    out={}
    for k in('t20','odi','tests'):
        X=rates(k);a,s,e,q=WT[k];L=[]
        for p,x in X.items():
            d=car[k][p];t=d['team'].most_common(1)[0][0]
            if t not in TEAMS:continue
            o=index(k,x);o['bati']=a*o['A']+s*o['S'] if 'A' in o else None;o['bowi']=e*o['E']+q*o['K'] if 'E' in o else None;o.update(id=p,d=d,t=t);L.append(o)
        out[k]=L
        mn={'t20':12,'odi':25,'tests':12}[k]
        bt=sorted([o for o in L if o['d']['inn']>=mn],key=lambda o:-o['bati']);print(k,'BAT',[(o['d']['name'],round(o['bati'],2)) for o in bt[:40]])
        bw=sorted([o for o in L if o['d']['bi']>=mn and o['d']['bb']/o['d']['m']>8],key=lambda o:-o['bowi']);print(k,'BOWL',[(o['d']['name'],round(o['bowi'],2)) for o in bw[:40]])
        for n in('MS Dhoni','Virat Kohli','Viv Richards','Jacques Kallis','Chris Gayle','Michael Bevan','Shaun Pollock'):
            for o in L:
                if o['d']['name']==n:print('  ',n,{z:round(o[z],2) for z in('A','S','X','E','K','bati','bowi') if o.get(z) is not None})
    pickle.dump(out,open('idx.pkl','wb'))
