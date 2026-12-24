# When real captains declare: chance at the end of each over, by innings. Prints DECLARE for cricket/engine.js.
import json,zipfile,numpy as np
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
z=zipfile.ZipFile('tests_male.zip');X={1:[],2:[],3:[]};Y={1:[],2:[],3:[]}
AVG=83.5  # overs really played in an average day; turns overs bowled into time used
def feat(q,score,lead,left,w):
    return [1,score/100,left/100,w/10] if q==1 else [1,lead/100,left/100,w/10] if q==2 else [1,min(lead,600)/100,left/100,min(6,lead/max(left,15)),w/10]
for n in z.namelist():
    if not n.endswith('.json'):continue
    g=json.loads(z.read(n));I=g['info']
    if I['dates'][0]<'2010' or not set(I['teams'])<=T:continue
    b=0;tot={t:0 for t in I['teams']};bat=[x['team'] for x in g['innings']]
    if len(bat)>2 and bat[1]==bat[2]:continue
    for q,x in enumerate(g['innings'][:3],1):
        t=x['team'];o=[u for u in tot if u!=t][0];s=w=0
        for k,ov in enumerate(x['overs']):
            for d in ov['deliveries']:
                s+=d['runs']['total'];w+=len(d.get('wickets',[]));b+=not({'wides','noballs'}&set(d.get('extras',{})))
            last=k==len(x['overs'])-1
            if w>=10:break
            left=450-b/6*90/AVG
            if left<=0:break
            if q==3 and tot[t]+s-tot[o]<60:continue
            X[q].append(feat(q,s,tot[t]+s-tot[o],left,w));Y[q].append(bool(last and x.get('declared')))
        tot[t]+=s
out={}
for q in(1,2,3):
    A=np.array(X[q],float);y=np.array(Y[q],float);c=np.zeros(A.shape[1]);c[0]=-6
    for _ in range(60):
        p=1/(1+np.exp(-A@c));W=p*(1-p)+1e-9;R=np.eye(len(c))*.05;R[0,0]=0
        d=np.linalg.solve(A.T@(A*W[:,None])+R,A.T@(y-p)-R@c);c=c+d*min(1,1/np.abs(d).max())
    out[q]=[round(float(v),2) for v in c];print(q,len(y),int(y.sum()),out[q])
f=lambda q,*a:round(float(1/(1+np.exp(-np.dot(feat(q,*a),out[q])))),4)
print('inn3 lead/left',{(l,r):f(3,0,l,r,5) for l in(120,200,300,400,500) for r in(20,60,100,150,200,250)})
print('inn1 score',{(s,r):f(1,s,s,r,6) for s in(300,400,500,600) for r in(280,320,350)});print('inn2',{(l,r):f(2,0,l,r,6) for l in(-50,50,150,300) for r in(100,200,280)})
