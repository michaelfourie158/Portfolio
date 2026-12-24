const {execFile}=require('child_process'),fs=require('fs');const S=process.argv[2],kind=process.argv[3],n=+process.argv[4],iters=+process.argv[5],procs=+process.argv[6]||1;
const real=JSON.parse(fs.readFileSync(S+'/cs/real_scores.json'))[kind],src=fs.readFileSync('cricket/engine.js','utf8');
const file=`${S}/fit_${kind}.json`;let F=fs.existsSync(file)?JSON.parse(fs.readFileSync(file),(k,v)=>k==="quota"&&v===null?Infinity:v):eval('('+src.match(/const FORMATS = (\{[\s\S]*?\n  \});/)[1]+')');
const lit=F=>JSON.stringify(F,(k,v)=>v===Infinity?'INF':v).replace(/"INF"/g,'Infinity');
const sim=(plan,off)=>new Promise((ok,no)=>execFile('node',[S+'/sim.js',kind,n,plan,off],{env:{...process.env,F:lit(F)},maxBuffer:1e9},(e,o)=>e?no(e):ok(JSON.parse(o))));
const keys={r1:'single',r2:'two',r3:'three',r4:'four',r6:'six',W:'risk'};
(async()=>{let seed=Date.now()%100000;for(let it=0;it<iters;it++){const R=await Promise.all(Array.from({length:procs},(_,i)=>sim(i%2?'auto/auto':'balanced/balanced',seed+=n)));
const C=[0,1,2].map(h=>{const c={};for(const r of R)for(const k in r.C[h])c[k]=(c[k]||0)+r.C[h][k];return c}),err=[];
const mean=q=>{const v=R.flatMap(r=>r.I[q]);return v.length?[0,1,2].map(j=>+(v.reduce((a,x)=>a+x[j],0)/v.length).toFixed(1)):0};
console.log(kind,it,'inns',JSON.stringify([0,1,2,3].map(mean)),'win',R.map(r=>(r.R.win/n*100).toFixed(0)).join('/'),JSON.stringify(R[0].R));
for(let h=0;h<3;h++){const c=C[h];if(!c.ball)continue;const st=real.stages[h];for(const k in keys){const q=st[k]/(c[k]/c.ball);err.push(k+h+':'+(1/q).toFixed(2));if(it<iters-1){const v=+(F[kind][keys[k]][h]*q**.85).toPrecision(4);if(kind==='tests')F[kind][keys[k]].fill(v);else F[kind][keys[k]][h]=v}}F[kind].wide[h]=+st.wide.toPrecision(3);F[kind].noBall[h]=+st.nb.toPrecision(3)}
console.log('  game/real',err.join(' '))}
if(kind==='tests'){F.tests.wide.fill(F.tests.wide[1]);F.tests.noBall.fill(F.tests.noBall[1])}
for(const k in F)if(F[k].quota===null)F[k].quota=Infinity;fs.writeFileSync(file,JSON.stringify(F))})()
