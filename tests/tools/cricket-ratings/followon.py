# The follow-on (leads of 200 or more, since 2015), and Super Overs in every T20 file.
import json,zipfile,glob,statistics as st
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
z=zipfile.ZipFile('tests_male.zip');L=[]
for n in z.namelist():
    if not n.endswith('.json'):continue
    g=json.loads(z.read(n));I=g['info'];q=g['innings']
    if I['dates'][0]<'2010' or not set(I['teams'])<=T or len(q)<3:continue
    r=[sum(d['runs']['total'] for o in x['overs'] for d in o['deliveries']) for x in q];b=sum(len(o['deliveries']) for o in q[1]['overs'])/6;a=sum(len(x['overs']) for x in q[:2])
    if r[0]-r[1]>=200:L.append((r[0]-r[1],round(b),a,q[1]['team']==q[2]['team'],I['outcome'].get('winner')==q[0]['team']))
for lo,hi in((200,250),(250,300),(300,400),(400,900)):
    v=[x for x in L if lo<=x[0]<hi];print(lo,hi,len(v),'enforced',sum(x[3] for x in v))
for lo,hi in((0,50),(50,70),(70,90),(90,300)):
    v=[x for x in L if lo<=x[1]<hi];print('second innings overs',lo,hi,len(v),'enforced',sum(x[3] for x in v))
so=[]
for f in ['t20s_male.zip']+glob.glob('l_*.zip'):
    z=zipfile.ZipFile(f)
    for n in z.namelist():
        if n.endswith('.json'):
            for x in json.loads(z.read(n)).get('innings',[]):
                if x.get('super_over'):so.append((sum(d['runs']['total'] for o in x['overs'] for d in o['deliveries']),sum(len(d.get('wickets',[])) for o in x['overs'] for d in o['deliveries'])))
print('super over innings',len(so),'first mean',st.mean(x[0] for x in so[::2]),'wkts',st.mean(x[1] for x in so[::2]))
