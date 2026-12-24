import pickle,json,csv,math,statistics as st,collections
from rate import TEAMS,PRI,WT
idxs=pickle.load(open('idx.pkl','rb'));master=pickle.load(open('master.pkl','rb'));old=json.load(open('legends.json'))
CS={r['key_cricinfo'] or 'cs'+r['identifier']:r['name'] for r in csv.DictReader(open('people.csv'))}
PL={r['player_object_id']:r for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace'))}
ALIAS={'Shaheen Afridi':'Shaheen Shah Afridi','Muttiah Muralitharan':'Muthiah Muralidaran','Jeffrey Dujon':'Jeff Dujon','Steve Smith':'Steven Smith'}
SHOW={v:k for k,v in ALIAS.items()}|{'OEG Baartman':'Ottneil Baartman'}
NEEDBALLS={'t20':7,'odi':21,'tests':55}   # balls bowled a match to count as a bowler
FILL={'t20':20,'odi':40,'tests':20};MIX=dict(WK=2,AR=3,BWL=6,BAT=7)
def role(k,o,oldrole=None):
    d=o['d'];bowls=d['bb']/d['m']>=NEEDBALLS[k] and d['bw']>=5
    pos=st.median(d['pos']) if d['pos'] else 11
    keeps=d['st']>=3 and d['st']/d['m']>=.05
    if oldrole=='WK' or(oldrole is None and keeps and not bowls):return 'WK'
    if bowls:
        ok=pos<=7 and o.get('bati') is not None and o['bati']>{'t20':-.45,'odi':-.45,'tests':-.42}[k]
        if oldrole in('AR','BWL'):return oldrole
        return 'AR' if ok else 'BWL'
    return 'BAT' if pos<=7 or oldrole in('BAT','AR') else 'BWL'
SIZE={'t20':24,'odi':20,'tests':20}
# Two players can share a name, so a legend is one player number: the one with the most matches for that country in all three formats.
WHO=collections.defaultdict(collections.Counter)
for L in idxs.values():
    for o in L:WHO[o['d']['name'],o['t']][o['id']]+=sum(o['d']['team'].values())
sel={}
for k,L in idxs.items():
    by=collections.defaultdict(list)
    for o in L:by[o['d']['name'],o['t']].append(o)
    sel[k]=[]
    def strength(o):
        b,w=o.get('bati'),o.get('bowi');r=o['role']
        z=lambda v,c:(v if v is not None else -1)-c
        return z(b,0) if r in('BAT','WK') else z(w,0) if r=='BWL' else .6*max(z(b,-.05),z(w,-.05))+.4*min(z(b,-.05),z(w,-.05))+.12
    for c in TEAMS:
        P=[]
        for n,r,cc in old:
            if cc!=c:continue
            q=max([o for o in by.get((ALIAS.get(n,n),c),[]) if o['id']==WHO[ALIAS.get(n,n),c].most_common(1)[0][0]],key=lambda o:o['d']['m'],default=None)
            if q and q['d']['m']>=5:q['role']=role(k,q,r);q['was']=r;q['show']=n;P.append(q)
        ids={o['id'] for o in P};R=[]
        for o in L:
            if o['t']==c and o['id'] not in ids and sum(o['d']['team'].values())>=FILL[k]:
                o['role']=role(k,o);n=o['d']['name'];n=n if not n.isdigit() else CS.get(o['id'],n);o['show']=SHOW.get(n,n)
                if o['role'] in('BAT','WK') and o['d']['inn']<15:continue
                R.append(o)
        R.sort(key=lambda o:-strength(o))
        cnt=collections.Counter(o['role'] for o in P);new=[]
        while len(P)+len(new)<SIZE[k]:
            need={r:MIX[r]-cnt[r] for r in MIX if MIX[r]>cnt[r]};room=SIZE[k]-len(P)-len(new)
            pick=next(o for o in R if (sum(need.values())<room or o['role'] in need));R.remove(pick);new.append(pick);cnt[pick['role']]+=1
        sel[k]+=P+new
        print(k,c,len(P),dict(cnt),'NEW:',', '.join(f"{o['show']} {o['role']} {o['d']['m']}" for o in new),'| ROLE',[(o['show'],o['was'],o['role']) for o in P if o['was']!=o['role']])
pickle.dump(sel,open('sel.pkl','wb'))
for k,L in sel.items():
    m=lambda a:f'{st.mean(a):.2f}±{st.pstdev(a):.2f} {min(a):.2f}..{max(a):.2f}'
    for r in MIX:print(k,r,'bat',m([o['bati'] for o in L if o['role']==r and o.get('bati') is not None]),'bowl',m([o['bowi'] for o in L if o['role']==r and o.get('bowi') is not None]))
names={o['show'] for L in sel.values() for o in L};print('unique',len(names),'new faces',len(names-{n for n,_,_ in old}))
