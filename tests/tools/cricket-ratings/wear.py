# Tests: how batting changes from innings to innings, and for spin and pace.
import json,zipfile,collections,csv,math,re
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
src=open('matchups.py').read();exec(src[src.index('ID={'):src.index('V=coll')])
z=zipfile.ZipFile('tests_male.zip');C=collections.defaultdict(lambda:[0,0,0])
for n in z.namelist():
    if not n.endswith('.json'):continue
    g=json.loads(z.read(n));I=g['info']
    if I['dates'][0]<'2015' or not set(I['teams'])<=T:continue
    reg=I['registry']['people'];pid=lambda n:ID.get(reg.get(n,''),'cs'+reg.get(n,n))
    for q,x in enumerate(g['innings'][:4]):
        order=[]
        for ov in x['overs']:
            for d in ov['deliveries']:
                for b in(d['batter'],d['non_striker']):
                    if b not in order:order.append(b)
                if 'wides' in d.get('extras',{}):continue
                t=ST.get(pid(d['bowler']));t='spin' if t in('off','leg','orth','wrist') else 'pace' if t else None
                top=min(order.index(d['batter']),7)
                for k in('all',t):
                    c=C[q,k,top];c[0]+=1;c[1]+=d['runs']['total'];c[2]+=len(d.get('wickets',[]))
base={(k,p):[sum(C[q,k,p][i] for q in(0,1)) for i in range(3)] for k in('all','spin','pace') for p in range(8)}
for k in('all','spin','pace'):
    for q in range(4):
        a=[sum(C[q,k,p][i] for p in range(8)) for i in range(3)];er=sum(C[q,k,p][0]*base[k,p][1]/base[k,p][0] for p in range(8));ew=sum(C[q,k,p][0]*base[k,p][2]/base[k,p][0] for p in range(8))
        print(k,'innings',q+1,'balls',a[0],'speed x%.2f wickets x%.2f'%(a[1]/er,a[2]/ew),'log',round(math.log(a[1]/er),3),round(math.log(a[2]/ew),3),'wkts',a[2])
