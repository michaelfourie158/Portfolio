import pickle,json,csv,math,statistics as st,collections
import rate;from rate import TEAMS,PRI,WT
sel=pickle.load(open('sel.pkl','rb'));master=pickle.load(open('master.pkl','rb'))
PL={r['player_object_id']:r for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace'))}
TARGET={'t20':dict(bat=(82,6.5),bwl=(85.4,4.8)),'odi':dict(bat=(83.7,6),bwl=(86.8,4.6)),'tests':dict(bat=(85.6,6.6),bwl=(89,4.8))}
TAIL={'t20':32,'odi':32,'tests':32}
cl=lambda v,a,b:max(a,min(b,v))
def line(v,t):m,s=st.mean(v),st.pstdev(v);return lambda x:t[0]+(x-m)/s*t[1]
out={}
for k,L in sel.items():
    X=rate.rates(k);a,s,e,q=WT[k];G,ph=master[k]
    for o in L:
        x=X[o['id']]
        if o['role']=='BWL':   # tail-enders start from a tail-ender's record, not a batter's
            po=PRI[k][0];ea=x['ea']/x['outs'] if x['outs'] else 25;es=x['es']/x['kb'] if x['kb'] else 1
            if not x['r']+x['outs']:o['bati']=None
            else:
                pb=po*ea*.35/(es*.75);A=math.log((x['r']+po*ea*.35)/(x['outs']+po)/ea);S=math.log((x['kr']+pb*es*.75)/(x['es']+pb*es)) if x['kb'] else -.3
                o['bati']=a*A+s*S;o['S']=S;o['X']=math.log((x['s6']+1)/(x['e6']+3))
        o['pw']=(o.get('S',-.3))+.22*o.get('X',-1)
        ps=o['d']['pos'];o['slot']=round(st.median(ps)) if ps else 11
    fb=line([o['bati'] for o in L if o['role'] in('BAT','WK')],TARGET[k]['bat']);lo=-.18
    tail=st.mean([o['bati'] for o in L if o['role']=='BWL' and o['bati'] is not None]);slope=(fb(lo)-TAIL[k])/(lo-tail)
    fw=line([o['bowi'] for o in L if o['role']=='BWL'],TARGET[k]['bwl']);fp=line([o['pw'] for o in L if o['role']!='BWL'],(77.9,12.5));fe=line([o['E'] for o in L if o['role'] in('BWL','AR')],(79,6.9))
    # league rates by stage of the innings, from ball-by-ball data
    T=[[sum(ph[p][h][i] for p in ph) for i in range(6)] for h in range(3)]
    for o in L:
        b=o['bati'];o['bat']=round(cl(fb(b) if b>=lo else fb(lo)+(b-lo)*slope,8,97)) if b is not None else 10
        o['bowls']=o['role'] in('AR','BWL');o['bwl']=round(cl(fw(o['bowi']),50,97)) if o['bowls'] else None
        o['power']=round(cl(fp(o['pw']),20,98));o['eco']=round(cl(fe(o['E']),50,97)) if o['bowls'] else None
        sk=o['bwl'] if o['role']=='BWL' else max(o['bat'],o['bwl'])*.6+min(o['bat'],o['bwl'])*.4+5 if o['role']=='AR' else o['bat']
        o['ov']=min(97,round(1.3*sk-30));o['phase']=[[0,0],[0,0],[0,0]]
        H=ph.get(o['id'])
        if k!='tests' and H:
            for side in(0,1):
                if side and not o['bowls'] or not side and o['role']=='BWL':continue
                r,bl,w=(0,1,2) if not side else (3,4,5);I=[];N=[]
                for h in range(3):
                    n=H[h][bl];t=T[h]
                    if not side:v=a*math.log((H[h][r]+8*t[r]/t[w])/(H[h][w]+8)/(t[r]/t[w]))+s*math.log((H[h][r]+100*t[r]/t[bl])/(n+100)/(t[r]/t[bl]))
                    else:v=-e*math.log((H[h][r]+100*t[r]/t[bl])/(n+100)/(t[r]/t[bl]))+q*math.log((H[h][w]+100*t[w]/t[bl])/(n+100)/(t[w]/t[bl]))
                    I.append(v);N.append(n)
                if sum(N)<200:continue
                m=sum(i*n for i,n in zip(I,N))/sum(N);u=(TARGET[k]['bat'][1]/.18 if not side else TARGET[k]['bwl'][1]/.16)*.007
                for h in range(3):o['phase'][h][side]=round(cl((I[h]-m)*u*N[h]/(N[h]+250),-.09,.09),3)
    out[k]=L
    m=lambda v:f'{st.mean(v):.1f}±{st.pstdev(v):.1f} {min(v)}-{max(v)}'
    print('==',k);
    for r in('BAT','WK','AR','BWL'):
        Q=[o for o in L if o['role']==r];print(r,'bat',m([o['bat'] for o in Q]),'bwl',m([o['bwl'] for o in Q]) if r in('AR','BWL') else '','pow',m([o['power'] for o in Q]),'ov',m([o['ov'] for o in Q]))
    print(' top',[(o['show'],o['role'],o['ov']) for o in sorted(L,key=lambda o:-o['ov'])[:45]]);print(' low',[(o['show'],o['role'],o['ov']) for o in sorted(L,key=lambda o:o['ov'])[:22]])
    print(' phase',[(h,s,round(st.mean(o['phase'][h][s] for o in L),3)) for h in range(3) for s in(0,1)],[(o['show'],o['bat'],o['power'],o['bwl'],o['phase'],o['slot']) for o in L if o['show'] in('MS Dhoni','Jasprit Bumrah','Chris Gayle','Virat Kohli','Lasith Malinga','AB de Villiers')])
pickle.dump(out,open('final.pkl','wb'))
