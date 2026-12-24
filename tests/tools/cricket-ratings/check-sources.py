import pickle,csv,collections
O=pickle.load(open('master.pkl','rb'));F=pickle.load(open('final.pkl','rb'))
for k,dn in(('t20','t20s_male'),('odi','odis_male'),('tests','tests_male')):
    G=O[k][0];rows,_=pickle.load(open(dn+'.pkl','rb'));ids={o['id']:o['show'] for o in F[k]};n=bad=0;ex=[]
    for m,y,R in rows:
        H=G[m][1]
        if H is R:continue
        for p,e in R.items():
            if p not in ids or p not in H:continue
            a=(sum(b[0] for b in e['bat']),sum(b[2] for b in e['bowl']),sum(b[1] for b in e['bowl']));h=H[p];b=(sum(x[0] for x in h['bat']),sum(x[2] for x in h['bowl']),sum(x[1] for x in h['bowl']))
            n+=1
            if a!=b:bad+=1;ex.append((ids[p],m,a,b))
    print(k,'player-matches in both sources',n,'disagree',bad,ex[:4])
D=collections.defaultdict(dict)
for r in csv.DictReader(open('career-table.csv')):
    for f,k in(('Test','tests'),('ODI','odi'),('T20','t20')):D[r['name'],k].setdefault(r['ROWHEADER'],r[f])
ok=0;dif=[]
for k,L in F.items():
    for o in L:
        q=D.get((o['show'],k)) or D.get((o['d']['name'],k))
        if not q:continue
        d=o['d'];m,r=int(float(q['Matches'] or 0)),int(float(q['Runs'] or 0))
        if not m:continue
        if (m,r)==(d['m'],d['runs']):ok+=1
        else:dif.append((k,o['show'],d['y1'],'theirs',m,r,'ours',d['m'],d['runs']))
print('career table: exact',ok,'different',len(dif));[print('  ',x) for x in dif if x[2]<=2022]
