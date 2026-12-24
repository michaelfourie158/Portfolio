# How each ground plays, from every ball: scoring speed and chance of getting out, for spin and pace, against what is
# normal for the format, years, stage, batting place and the two teams. Writes grounds.pkl.
import json,zipfile,collections,csv,math,sys,glob,pickle
from multiprocessing import Pool
from ground_list import find
src=open('matchups.py').read();exec(src[src.index('ID={'):src.index('V=coll')])
T={'South Africa','India','Australia','England','New Zealand','Pakistan','Sri Lanka','West Indies'}
def read(a):
    fmt,f=a;z=zipfile.ZipFile(f);comp='int' if not f.startswith('l_') else f[2:5];out=[]
    for n in z.namelist():
        if not n.endswith('.json'):continue
        g=json.loads(z.read(n));I=g['info'];y=int(I['dates'][0][:4])
        if comp=='int' and not set(I['teams'])<=T:continue
        reg=I['registry']['people'];per=(comp,y//3);rows={}
        for q,x in enumerate([x for x in g['innings'] if not x.get('super_over')][:4]):
            order={};bat=x['team'];bowl=[t for t in I['teams'] if t!=bat][0]
            for ov in x['overs']:
                o=ov['over'];ph=0 if fmt=='tests' else (0 if o<6 else 1 if o<16 else 2) if fmt=='t20' else (0 if o<10 else 1 if o<40 else 2)
                for d in ov['deliveries']:
                    for b in(d['batter'],d['non_striker']):order.setdefault(b,len(order))
                    if 'wides' in d.get('extras',{}):continue
                    t=ST.get(ID.get(reg.get(d['bowler'],''),''));t='s' if t in('off','leg','orth','wrist') else 'p'
                    c=rows.setdefault((q,ph,min(order[d['batter']]//2,4),t),[0,0,0]);c[0]+=1;c[1]+=d['runs']['batter'];c[2]+=sum(w['kind']!='run out' for w in d.get('wickets',[]))
            out.append((fmt,per,n,find(I['venue']),bat,bowl,q,{k:v for k,v in rows.items() if k[0]==q}))
    return out
if __name__=='__main__':
    jobs=[('t20','t20s_male.zip'),('odi','odis_male.zip'),('tests','tests_male.zip')]+[('t20',f) for f in glob.glob('l_*.zip') if f[2:5]!='sma']
    with Pool(4) as p:R=[r for x in p.map(read,jobs,1) for r in x]
    pickle.dump(R,open('grounds_raw.pkl','wb'));print(len(R),'innings',sum(r[3] is not None for r in R),'at listed grounds')
