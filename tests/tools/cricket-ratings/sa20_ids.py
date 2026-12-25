# Matches the 232 SA20 players to the ball-by-ball records. Writes sa20_ids.pkl {pool id: record id}.
import json,re,csv,collections,pickle,glob,unicodedata,sys
G=sys.argv[1] if len(sys.argv)>1 else 'cricket/sa20/game.js'
t=open(G).read();pool=json.JSONDecoder().raw_decode(t[t.index('const pool=')+11:])[0]
norm=lambda s:re.sub(r'[^a-z ]','',unicodedata.normalize('NFD',s.lower().replace('-',' '))).strip()
full=collections.defaultdict(set)
for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace')):full[norm(r['player_name'])].add(r['player_object_id'])
n=collections.Counter();names=collections.defaultdict(set);sat=set()
for f in [x for x in glob.glob('l_*.pkl')]+['t20s_male.pkl']:
    for _,y,ps in pickle.load(open(f,'rb'))[0]:
        for i,p in ps.items():
            n[i]+=1;names[i].add(norm(p['n']))
            if f in('l_sat.pkl','l_ctc.pkl','l_msl.pkl'):sat.add(i)
last=collections.defaultdict(set)
for i,s in names.items():
    for x in s:last[' '.join(x.split()[1:])].add(i)
SPECIAL={'jimmy neesham':'jds neesham','jon jon smuts':'jt smuts','mitchell owen':'mj owen','rashid khan':'rashid khan'}
out={};odd=[]
for p in pool:
    k=norm(p['n']);c={i for i in full[k] if n[i]};how='full'
    if not c:
        how='initial';w=k.split();c=set()
        for a in range(1,len(w)):
            for i in last[' '.join(w[a:])]:
                if any(x[0]==w[0][0] for x in names[i]):c.add(i)
        if k in SPECIAL:c={i for i in names if SPECIAL[k] in names[i]}
    best=sorted(c,key=lambda i:(i not in sat,abs(n[i]-p['games'])))
    if best:out[p['id']]=best[0]
    if not best or how=='initial' or len(best)>1:odd.append((p['n'],p['games'],[(sorted(names[i])[0],n[i],i in sat) for i in best[:3]]))
pickle.dump((out,pool),open('sa20_ids.pkl','wb'))
if __name__=='__main__':
    print(len(out),'of',len(pool))
    for o in odd:print(o)
