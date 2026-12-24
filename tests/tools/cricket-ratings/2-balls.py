# per-match per-player rows from cricsheet, for matches not in the scorecards, plus phase totals for all matches
import zipfile,json,sys,collections,csv,pickle
k=sys.argv[1];z=zipfile.ZipFile(k+'.zip');lim={'t20s_male':(6,16),'odis_male':(10,40),'tests_male':(0,0)}.get(k,(6,16))
ID={r['identifier']:(r['key_cricinfo'] or 'cs'+r['identifier']) for r in csv.DictReader(open('people.csv'))}
rows=[];ph={}
for f in z.namelist():
    if not f.endswith('.json'):continue
    g=json.loads(z.read(f));I=g['info'];reg=I['registry']['people'];y=int(I['dates'][0][:4]);mid=f[:-5]
    pid=lambda n:ID.get(reg.get(n,''),'cs'+reg.get(n,n))
    R={}
    for t,ps in I['players'].items():
        for p in ps:R[pid(p)]={'n':p,'t':t,'bat':[],'bowl':[],'st':0,'ct':0}
    for ni,inn in enumerate(g.get('innings',[])):
        if inn.get('super_over'):continue
        bat={};bw={}
        for o in inn.get('overs',[]):
            h=0 if o['over']<lim[0] else 1 if o['over']<lim[1] else 2
            for b in o['deliveries']:
                s,w,ns=pid(b['batter']),pid(b['bowler']),pid(b['non_striker']);e=b.get('extras',{});r=b['runs']['batter']
                for q in(s,ns):bat.setdefault(q,[0,0,0,0,False,len(bat)+1])
                lb='wides' not in e;lg=lb and 'noballs' not in e;c=r+e.get('wides',0)+e.get('noballs',0);nb=b['runs'].get('non_boundary')
                x=bat[s];x[0]+=r;x[1]+=lb;x[2]+=r==4 and not nb;x[3]+=r==6 and not nb
                a=bw.setdefault(w,[0,0,0]);a[0]+=lg;a[1]+=c
                P=ph.setdefault(s,[[0]*6 for _ in'123'])[h];P[0]+=r;P[1]+=lb
                Q=ph.setdefault(w,[[0]*6 for _ in'123'])[h];Q[3]+=c;Q[4]+=lg
                for v in b.get('wickets',[]):
                    q=pid(v['player_out']);kd=v['kind']
                    if kd in('retired hurt','retired not out'):continue
                    bat.setdefault(q,[0,0,0,0,False,len(bat)+1])[4]=True
                    ph.setdefault(q,[[0]*6 for _ in'123'])[h][2]+=1
                    if kd in('caught','bowled','lbw','stumped','hit wicket','caught and bowled'):a[2]+=1;Q[5]+=1
                    if kd=='stumped':
                        for fi in v.get('fielders',[]):
                            if 'name' in fi and pid(fi['name']) in R:R[pid(fi['name'])]['st']+=1
        for q,x in bat.items():
            if q in R:R[q]['bat'].append(x)
        for q,x in bw.items():
            if q in R:R[q]['bowl'].append(x)
    rows.append((mid,y,R))
pickle.dump((rows,ph),open(k+'.pkl','wb'))
