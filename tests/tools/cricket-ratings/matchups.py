# Each batter against spin and pace, and by balls faced, from every ball-by-ball file. One file per run: python3 matchups.py ipl
import zipfile,json,sys,collections,csv,pickle,re
k=sys.argv[1];z=zipfile.ZipFile(k+'.zip')
lim=(10,40) if k=='odis_male' else (6,16)
ID={r['identifier']:(r['key_cricinfo'] or 'cs'+r['identifier']) for r in csv.DictReader(open('people.csv'))}
ST={};HAND={}
for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace')):
    s=(r['bowling_style'] or '').split(',')[0].lower()
    if r['batting_style']:HAND[r['player_object_id']]=r['batting_style'][0]
    if not s or s=='nan':continue
    # off: offbreak, leg: legbreak, orth: slow left-arm, wrist: left-arm wrist spin, r / l: right- and left-arm pace
    ST[r['player_object_id']]='orth' if 'orthodox' in s else 'wrist' if 'wrist' in s or 'chinaman' in s else 'leg' if 'leg' in s else 'off' if 'off' in s or 'slow' in s and 'medium' not in s else 'l' if s.startswith('left') else 'r'
V=collections.defaultdict(lambda:[0,0,0]);H=collections.defaultdict(lambda:[0,0,0]);SP={'off','leg','orth','wrist'};SET=collections.defaultdict(lambda:[0,0,0])
EDGE=[0,3,6,10,15,20,30,45,60,90,120,170];kn=tot=0;unk=collections.Counter()
for f in z.namelist():
    if not f.endswith('.json'):continue
    g=json.loads(z.read(f));I=g['info'];reg=I['registry']['people'];y=int(I['dates'][0][:4])
    pid=lambda n:ID.get(reg.get(n,''),'cs'+reg.get(n,n))
    for inn in g.get('innings',[]):
        if inn.get('super_over'):continue
        faced=collections.Counter();order=[]
        for o in inn.get('overs',[]):
            h=1 if k=='tests_male' else 0 if o['over']<lim[0] else 1 if o['over']<lim[1] else 2
            for b in o['deliveries']:
                s,w=pid(b['batter']),pid(b['bowler']);r=b['runs']['batter'];lb='wides' not in b.get('extras',{})
                for q in(s,pid(b['non_striker'])):
                    if q not in order:order.append(q)
                out=any(v['kind'] not in('run out','retired hurt','retired not out','retired out','obstructing the field') and pid(v['player_out'])==s for v in b.get('wickets',[]))
                t=ST.get(w);tot+=1
                if t:
                    kn+=1;x=V[s,'s' if t in SP else 'p',h,y//4];x[0]+=r;x[1]+=lb;x[2]+=out
                    if s in HAND and order.index(s)<7:x=H[HAND[s],t,h];x[0]+=r;x[1]+=lb;x[2]+=out
                else:unk[w,b['bowler']]+=1
                n=faced[s];pos=min(order.index(s)+1,11)
                x=SET[s if pos<=7 else 'tail',sum(n>=e for e in EDGE)-1,h];x[0]+=r;x[1]+=lb;x[2]+=out
                faced[s]+=lb
pickle.dump((dict(V),dict(SET),dict(H)),open('mu_'+k+'.pkl','wb'));print(k,'bowler type known for',round(100*kn/tot),'% of balls',unk.most_common(4))
