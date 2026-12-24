import pickle,csv,re,sys
F=pickle.load(open('final.pkl','rb'));PL={r['player_object_id']:r for r in csv.DictReader(open('hf/test_players_info.csv',encoding='utf8',errors='replace'))}
CODE={'South Africa':'SA','India':'IND','Australia':'AUS','England':'ENG','New Zealand':'NZ','Pakistan':'PAK','Sri Lanka':'SL','West Indies':'WI'}
STY={};miss=[]
def style(o):
    if not o['bowls']:return '-'
    s=(PL.get(o['id'],{}).get('bowling_style') or '').split(',')[0].strip()
    if not s:s=MAN.get(o['show'],'');miss.append(o['show'])
    if re.search('break|orthodox|wrist|googly|chinaman|spin|slow',s) and 'spin' not in s:s+=' spin'
    return s[:1].upper()+s[1:]
MAN={'Ottneil Baartman':'Right-arm fast-medium','Abbas Afridi':'Right-arm medium-fast'}
VS,HAND=pickle.load(open('vs.pkl','rb'))
def vs(k,i):
    w=VS[k]['own'].get(i)
    return [','.join(str(round(v*1000)) for v in w['run']+w['out']),','.join(map(str,w['raw']))] if w else []
fmt=lambda v:'-' if v is None else str(v)
out=[]
low=[]
for k,L in F.items():
    rows=[]
    for c in CODE:
        for o in sorted([o for o in L if o['t']==c],key=lambda o:-o['ov']):
            d=o['d'];assert o['id'].isdigit(),(o['show'],o['id'])
            if d['runs'] and d['kr']/d['runs']<.95:low.append((k,o['show'],round(d['kr']/d['runs'],2)))
            ph=','.join(str(round(v*1000)) for a in o['phase'] for v in a)
            rows.append('|'.join([o['id'],o['show'],CODE[c],o['role'],str(o['slot']),style(o),*(str(d[x]) for x in('m','y0','y1','inn','no','runs','kr','kb','hs','f100','bb','br','bw','st')),*(fmt(o[x]) for x in('bat','bwl','power','eco','ov')),'' if ph=='0,0,0,0,0,0' else ph]+[str(sum(d['team'].values())) if k=='t20' else '',HAND[o['id']].upper()]+vs(k,o['id'])))
    out.append(f"    {k}: `"+'\n'.join(rows)+'`,')
print('partial balls',low);print('no style',miss);print(sorted({r.split('|')[5] for b in out for r in b.split('\n') if r.count('|')>5}))
open('data.txt','w').write('\n'.join(out))

import json
open('hands.txt','w').write('\n'.join(f"    {k}: "+json.dumps(VS[k]['hand'],separators=(', ',': ')).replace('"','')+',' for k in VS))
