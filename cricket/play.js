(() => {
  const path = location.pathname,
    kind =
      path.includes("/tests/") || path.endsWith("/tests")
        ? "tests"
        : path.includes("/odi/") || path.endsWith("/odi")
          ? "odi"
          : "t20",
    limit = kind === "t20" ? 20 : kind === "odi" ? 50 : 0,
    fmt =
      kind === "tests"
        ? "Test series"
        : kind === "odi"
          ? "ODI World Cup"
          : "T20 World Cup",
    teams = [
      "South Africa",
      "India",
      "Australia",
      "England",
      "New Zealand",
      "Pakistan",
      "Sri Lanka",
      "West Indies",
    ],
    key = "cricket-" + kind + "-save-v1",
    app = document.querySelector("#app");
  let s = load();
  function load() {
    try {
      const old=JSON.parse(localStorage.getItem(key));
      if(old){
        if(!Object.prototype.hasOwnProperty.call(old,"draftReady")) old.draftReady=true;
        old.picks ||= []; old.oppXI ||= []; old.batting ||= [[],[],[],[]]; old.bowling ||= [[],[],[],[]]; old.extras ||= [0,0,0,0];
        old.battingPair ||= [[0,1],[0,1],[0,1],[0,1]];old.inningsBalls ||= [0,0,0,0];old.overEvents ||= [[],[],[],[]];old.overEventNo ||= [-1,-1,-1,-1];old.overBowlerNo ??= -1;
        old.series ||= {wins:0,losses:0,draws:0};old.history ||= [];
      }
      return old;
    } catch {
      return null;
    }
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {}
  }
  function esc(x) {
    return String(x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function nav() {
    return `<div class="subnav"><a href="/cricket/">Hub</a><a href="/cricket/sa20/">SA20 XI</a><a href="/cricket/t20/" ${kind === "t20" ? 'aria-current="page"' : ""}>T20 World Cup</a><a href="/cricket/odi/" ${kind === "odi" ? 'aria-current="page"' : ""}>ODI World Cup</a><a href="/cricket/tests/" ${kind === "tests" ? 'aria-current="page"' : ""}>Tests</a></div>`;
  }
  function newState(name) {
    s = {
      team: name,
      opp: teams.find((t) => t !== name),
      round: 0,
      stage: kind === "tests" ? "Test 1 of 3" : "Group fixture 1 of 3",
      groupPlayed: 0,
      points: 0,
      groupOpps: [],
      qualified: false,
      series: { wins: 0, losses: 0, draws: 0 },
      history: [],
      done: false,
      champion: false,
      innings: 0,
      score: [null, null, null, null],
      overs: [0, 0, 0, 0],
      wickets: [0, 0, 0, 0],
      extras: [0, 0, 0, 0],
      balls: 0,
      day: 1,
      totalBalls: 0,
      logs: [],
      result: "",
      tactic: "balanced",
      picks: [],
      captain: null,
      firstBatTeam: null,
      batting: [[],[],[],[]],
      bowling: [[],[],[],[]],
      inningsBalls: [0,0,0,0],
      battingPair: [[0,1],[0,1],[0,1],[0,1]],
      overBowlerId: null,
      overBowlerNo: -1,
      previousBowlerId: null,
      overEvents: [[],[],[],[]],
      overEventNo: [-1,-1,-1,-1],
      bowler: null,
      offers: [],
      rerolls: 2,
      draftReady: false,
      seed: Math.floor(Math.random() * 100000),
    };
    makeOffers();
    s.groupOpps=teams.filter(t=>t!==name).sort(()=>rnd()-.5).slice(0,3);
    s.table=Object.fromEntries([name,...s.groupOpps].map(t=>[t,{team:t,p:0,w:0,d:0,l:0,pts:0}]));
    for(let a=0;a<s.groupOpps.length;a++)for(let b=a+1;b<s.groupOpps.length;b++){const x=s.table[s.groupOpps[a]],y=s.table[s.groupOpps[b]],r=rnd();x.p++;y.p++;if(r<.45){x.w++;y.l++;x.pts+=2;}else if(r<.9){y.w++;x.l++;y.pts+=2;}else{x.d++;y.d++;x.pts++;y.pts++;}}
    save();
    render();
  }
  function rnd() {
    s.seed = (s.seed * 9301 + 49297) % 233280;
    return s.seed / 233280;
  }
  function beginMatch() {
    if (kind !== "tests" && s.stage !== "Final" && s.stage !== "Semi-final" && s.groupPlayed < 3) {
      s.opp=s.groupOpps[s.groupPlayed];
      s.stage=`Group fixture ${s.groupPlayed+1} of 3`;
    } else if(kind!=="tests" && s.groupPlayed>=3 && s.qualified && s.round===0){const outsiders=teams.filter(t=>t!==s.team&&!s.groupOpps.includes(t));s.opp=outsiders[Math.floor(rnd()*outsiders.length)];
    } else if (kind !== "tests" && s.round === 1) {
      const other = teams.filter((t) => t !== s.team && t !== s.opp);
      s.opp = other[Math.floor(rnd() * other.length)];
    }
    if(kind === "tests") s.stage=`Test ${s.round+1} of 3`;
    else if(s.round===0 && s.groupPlayed>=3 && s.qualified) s.stage="Semi-final";
    else if(s.round===1) s.stage="Final";
    s.firstBatTeam = rnd() < .5 ? s.team : s.opp;
    s.oppXI=nationalXI(s.opp);
    s.innings = 0;
    s.score = [null, null, null, null];
    s.overs = [0, 0, 0, 0];
    s.wickets = [0, 0, 0, 0];
    s.extras = [0, 0, 0, 0];
    s.batting=[[],[],[],[]];s.bowling=[[],[],[],[]];
    s.inningsBalls=[0,0,0,0];s.battingPair=[[0,1],[0,1],[0,1],[0,1]];s.overBowlerId=null;s.overBowlerNo=-1;s.previousBowlerId=null;
    s.overEvents=[[],[],[],[]];s.overEventNo=[-1,-1,-1,-1];
    s.balls = 0;
    s.day = 1;
    s.totalBalls = 0;
    s.logs = [];
    s.result = "";
    s.nextGroup = false;
    s.seriesNext = false;
    s.tactic="balanced";s.bowler=null;
    s.done = false;
    save();
    render();
  }
  // Historical/fantasy pool: these are recognizable international cricketers,
  // not a claim about current World Cup squads. Ratings are game values.
  const entries = [
    ["Virat Kohli","BAT","India",96],["Rohit Sharma","BAT","India",94],["MS Dhoni","WK","India",93],["Jasprit Bumrah","BWL","India",96],["Ravindra Jadeja","AR","India",92],["Sachin Tendulkar","BAT","India",98],["Yuvraj Singh","AR","India",93],["Rahul Dravid","BAT","India",94],["Zaheer Khan","BWL","India",92],["Harbhajan Singh","BWL","India",91],["Suresh Raina","BAT","India",90],["Anil Kumble","BWL","India",94],
    ["Adam Gilchrist","WK","Australia",95],["Ricky Ponting","BAT","Australia",96],["Shane Warne","BWL","Australia",96],["Glenn McGrath","BWL","Australia",95],["Steve Smith","BAT","Australia",94],["Pat Cummins","BWL","Australia",92],["Brett Lee","BWL","Australia",93],["Allan Border","BAT","Australia",93],["Mitchell Starc","BWL","Australia",93],["Matthew Hayden","BAT","Australia",94],["Glenn Maxwell","AR","Australia",91],
    ["AB de Villiers","BAT","South Africa",97],["Jacques Kallis","AR","South Africa",97],["Kagiso Rabada","BWL","South Africa",92],["Quinton de Kock","WK","South Africa",91],["Dale Steyn","BWL","South Africa",96],["Hashim Amla","BAT","South Africa",94],["Graeme Smith","BAT","South Africa",93],["Shaun Pollock","AR","South Africa",94],["Mark Boucher","WK","South Africa",92],["Faf du Plessis","BAT","South Africa",92],["Jonty Rhodes","BAT","South Africa",94],["Morne Morkel","BWL","South Africa",90],
    ["Ben Stokes","AR","England",94],["Joe Root","BAT","England",94],["James Anderson","BWL","England",94],["Jos Buttler","WK","England",92],["Andrew Flintoff","AR","England",94],["Kevin Pietersen","BAT","England",94],["Alastair Cook","BAT","England",93],["Stuart Broad","BWL","England",92],["Eoin Morgan","BAT","England",92],["Graham Gooch","BAT","England",93],["Ian Botham","AR","England",96],["Bob Willis","BWL","England",93],
    ["Kane Williamson","BAT","New Zealand",93],["Richard Hadlee","AR","New Zealand",95],["Trent Boult","BWL","New Zealand",91],["Brendon McCullum","WK","New Zealand",92],["Martin Crowe","BAT","New Zealand",94],["Daniel Vettori","AR","New Zealand",93],["Ross Taylor","BAT","New Zealand",93],["Chris Cairns","AR","New Zealand",94],["Stephen Fleming","BAT","New Zealand",92],["Tim Southee","BWL","New Zealand",91],["Shane Bond","BWL","New Zealand",89],
    ["Wasim Akram","BWL","Pakistan",97],["Babar Azam","BAT","Pakistan",93],["Shahid Afridi","AR","Pakistan",91],["Imran Khan","AR","Pakistan",96],["Inzamam-ul-Haq","BAT","Pakistan",94],["Shoaib Akhtar","BWL","Pakistan",93],["Younis Khan","BAT","Pakistan",92],["Saqlain Mushtaq","BWL","Pakistan",92],["Mohammad Rizwan","WK","Pakistan",91],["Waqar Younis","BWL","Pakistan",96],["Abdul Razzaq","AR","Pakistan",92],
    ["Kumar Sangakkara","WK","Sri Lanka",95],["Muttiah Muralitharan","BWL","Sri Lanka",98],["Mahela Jayawardene","BAT","Sri Lanka",95],["Lasith Malinga","BWL","Sri Lanka",94],["Sanath Jayasuriya","AR","Sri Lanka",95],["Tillakaratne Dilshan","AR","Sri Lanka",92],["Angelo Mathews","AR","Sri Lanka",91],["Chaminda Vaas","BWL","Sri Lanka",93],["Aravinda de Silva","BAT","Sri Lanka",94],["Rangana Herath","BWL","Sri Lanka",91],["Marvan Atapattu","BAT","Sri Lanka",90],
    ["Brian Lara","BAT","West Indies",97],["Viv Richards","BAT","West Indies",96],["Curtly Ambrose","BWL","West Indies",95],["Chris Gayle","BAT","West Indies",94],["Andre Russell","AR","West Indies",92],["Sunil Narine","BWL","West Indies",92],["Shivnarine Chanderpaul","BAT","West Indies",93],["Dwayne Bravo","AR","West Indies",91],["Desmond Haynes","BAT","West Indies",92],["Courtney Walsh","BWL","West Indies",94],["Gordon Greenidge","BAT","West Indies",94],["Jeffrey Dujon","WK","West Indies",93]
  ];
  function pool() { return entries.map(([n,role,country,rating],id)=>({id,n,role,country,rating})); }
  function nationalXI(country){const countryPool=pool().filter(p=>p.country===country),chosen=[];const add=p=>{if(p&&!chosen.some(x=>x.id===p.id))chosen.push(p)};add(countryPool.find(p=>p.role==="WK"));countryPool.filter(p=>["BWL","AR"].includes(p.role)).slice(0,5).forEach(add);countryPool.filter(p=>!chosen.some(x=>x.id===p.id)).forEach(add);return chosen.slice(0,11).map((p,slot)=>({...p,slot:slot+1}));}
  function makeOffers() {
    if (!s) return;
    const slot=Array.from({length:11},(_,i)=>i+1).find(n=>!s.picks.some(p=>p.slot===n));
    const available = pool().filter(p=>!s.picks.some(x=>x.id===p.id)&&validPick(p,slot));
    const wk=s.picks.some(p=>p.role==="WK"), bowl=s.picks.filter(p=>["BWL","AR"].includes(p.role)).length, slots=11-s.picks.length;
    s.offers=[];
    const required=[];
    if(!wk) required.push(available.find(p=>p.role==="WK"));
    if(bowl<5) required.push(available.find(p=>["BWL","AR"].includes(p.role)));
    for(const p of required) if(p&&!s.offers.some(x=>x.id===p.id)){s.offers.push(p);available.splice(available.indexOf(p),1);}
    while(s.offers.length<5 && available.length) s.offers.push(available.splice(Math.floor(rnd()*available.length),1)[0]);
  }
  function validPick(p, slot) {
    if (s.picks.some(x=>x.slot===slot)) return false;
    if (p.role === "WK" && s.picks.some(x=>x.role === "WK")) return false;
    if (p.role === "BWL" && s.picks.filter(x=>["BWL","AR"].includes(x.role)).length >= 7) return false;
    const newWK=s.picks.some(x=>x.role==="WK")||p.role==="WK", newBowl=s.picks.filter(x=>["BWL","AR"].includes(x.role)).length+(["BWL","AR"].includes(p.role)?1:0);
    const remaining=10-s.picks.length;
    if((!newWK?1:0)+Math.max(0,5-newBowl)>remaining)return false;
    return true;
  }
  function takePick(id, slot) {
    const p=s.offers.find(x=>x.id===Number(id));
    if (!p || !validPick(p,Number(slot))) return;
    s.picks.push({...p,slot:Number(slot)});
    if(s.picks.length<11) makeOffers(); else { s.offers=[]; }
    save(); render();
  }
  function redraw() { if (!s || s.rerolls<1 || s.draftReady)return; s.rerolls--; makeOffers(); save(); render(); }
  function draftHTML() {
    const picked=s.picks.slice().sort((a,b)=>a.slot-b.slot), wk=picked.filter(p=>p.role==="WK").length, bowl=picked.filter(p=>["BWL","AR"].includes(p.role)).length;
    const missing=Array.from({length:11},(_,i)=>i+1).filter(n=>!picked.some(p=>p.slot===n));
    const ready=picked.length===11 && wk===1 && bowl>=5;
    return `${nav()}<p class="eyebrow">${fmt} · squad draft</p><h1>Build your XI</h1><p class="lede">Choose one of five offers each round and assign the player to a real batting position. Draft 11, including a wicketkeeper and five bowling options.</p><section class="panel"><div class="draft-head"><b>Round ${Math.min(11,picked.length+1)} of 11</b><span>${s.rerolls} redraw${s.rerolls===1?'':'s'} available</span><button class="action" data-redraw ${s.rerolls<1?'disabled':''}>Redraw offers</button></div><div class="offer-grid">${s.offers.map(p=>`<article class="offer"><small>${esc(p.role)} · ${esc(p.country)} · ${p.rating} rating</small><h3>${esc(p.n)}</h3><label>Batting position <select data-slot="${p.id}">${missing.map(n=>`<option value="${n}">${n}${n===1?'st':n===2?'nd':n===3?'rd':'th'}</option>`).join('')}</select></label><button class="action" data-pick="${p.id}">Draft player</button></article>`).join('')}</div></section><section class="panel"><h2>Your XI · ${picked.length}/11</h2><div class="xi-list">${Array.from({length:11},(_,j)=>{const p=picked.find(x=>x.slot===j+1);return `<div class="xi-slot"><b>${j+1}</b><span>${p?`${esc(p.n)} · ${esc(p.role)}`:'Open batting position'}</span></div>`}).join('')}</div><p class="note">${wk?'✓ Keeper selected':'Keeper required'} · ${bowl>=5?'✓':'○'} ${bowl}/5 bowling options (all-rounders count).</p>${ready?`<label class="captain">Captain <select id="captain">${picked.map(p=>`<option value="${p.id}" ${Number(s.captain)===p.id?'selected':''}>${esc(p.n)}</option>`).join('')}</select></label> <button class="action" data-start>Start tournament</button>`:''}</section>`;
  }
  function add(t) {
    s.logs.unshift(t);
    s.logs = s.logs.slice(0, 8);
  }
  function teamAt(i) {
    const first=s.firstBatTeam||s.team;
    return i % 2 === 0 ? first : (first===s.team?s.opp:s.team);
  }
  function inningsMax() {
    return kind === "tests" ? null : limit * 6;
  }
  function finishInnings() {
    const i = s.innings;
    s.score[i] ??= 0;
    if (kind === "tests" && i === 2) {
      const own = (s.score[0] || 0) + (s.score[2] || 0);
      const first = s.score[1] || 0;
      if (own < first) {
        finishMatch(teamAt(1));
        return;
      }
    }
    if (kind === "tests") {
      if (i === 3) {
        finishMatch();
        return;
      }
    } else if (i === 1) {
      finishMatch();
      return;
    }
    s.innings++;
    s.balls = 0;
    s.inningsBalls[s.innings]=0;
    s.battingPair[s.innings]=[0,1];
    s.score[s.innings] = 0;
    add(`${teamAt(s.innings)} begin innings ${Math.floor(s.innings / 2) + 1}.`);
    if (kind !== "tests" && s.innings % 2 === 1)
      add(`Target: ${(s.score[s.innings - 1] || 0) + 1}.`);
    save();
    render();
  }
  function finishMatch(forcedWinner = null, timeDraw = false) {
    const wasFinal = s.stage === "Final";
    let win;
    if (forcedWinner) win=forcedWinner;
    else if (kind === "tests") {
      const a = (s.score[0] || 0) + (s.score[2] || 0),
        b = (s.score[1] || 0) + (s.score[3] || 0);
      win = a > b ? teamAt(0) : b > a ? teamAt(1) : "Draw";
    } else {
      const a = s.score[0] || 0,
        b = s.score[1] || 0;
      win = a > b ? teamAt(0) : a < b ? teamAt(1) : "Tie";
      if(win==="Tie"&&(wasFinal||s.stage==="Semi-final")){let home=0,away=0,attempt=0;while(home===away&&attempt++<12){home=0;away=0;for(let ball=0;ball<6;ball++){home+=Math.floor(rnd()*7);away+=Math.floor(rnd()*7);}}s.superOver=[home,away];if(home!==away)win=home>away?teamAt(0):teamAt(1);}
    }
    if (win === "Draw") s.result = timeDraw ? "The match is drawn as time runs out on day five." : "The match is drawn.";
    else if (win === "Tie") s.result = "The match is tied.";
    else if (kind === "tests" && (s.innings===2 || s.innings===3) && (s.score[0]||0)+(s.score[2]||0)<(s.score[1]||0)) s.result=`${teamAt(1)} win by an innings and ${(s.score[1]||0)-(s.score[0]||0)-(s.score[2]||0)} runs.`;
    else if(kind==="tests"&&s.innings===3)s.result=win===teamAt(0)?`${teamAt(0)} win by ${(s.score[0]||0)+(s.score[2]||0)-(s.score[1]||0)-(s.score[3]||0)} runs.`:`${teamAt(1)} win by ${10-s.wickets[3]} wickets.`;
    else if(kind!=="tests"&&s.superOver)s.result=`${win} win via the Super Over (${s.superOver[0]}–${s.superOver[1]}).`;
    else if(kind!=="tests")s.result=win===teamAt(0)?`${win} win by ${(s.score[0]||0)-(s.score[1]||0)} runs.`:`${win} win by ${10-s.wickets[1]} wickets.`;
    else s.result = `${win} win the match.`;
    if(kind==="tests"){
      if(win===s.team)s.series.wins++;else if(win===s.opp)s.series.losses++;else s.series.draws++;
      if(s.round<2){s.done=true;s.result+=` Series: ${s.series.wins} wins, ${s.series.losses} losses, ${s.series.draws} draws.`;s.seriesNext=true;}
      else {s.done=true;s.seriesNext=false;s.result+=` Series result: ${s.series.wins>s.series.losses?`${s.team} win the series.`:s.series.losses>s.series.wins?`${s.opp} win the series.`:"Series drawn."}`;}
    } else if(s.stage.startsWith("Group fixture")){
      const us=s.table[s.team],them=s.table[s.opp];us.p++;them.p++;
      if(win===s.team){s.points+=2;us.w++;us.pts+=2;them.l++;}
      else if(win==="Tie"){s.points++;us.d++;them.d++;us.pts++;them.pts++;}
      else{us.l++;them.w++;them.pts+=2;}
      s.groupPlayed++;
      s.done=true;
      if(s.groupPlayed<3){s.nextGroup=true;s.result+=` Group points: ${s.points}.`;}
      else{s.nextGroup=false;const rank=Object.values(s.table).sort((a,b)=>b.pts-a.pts||b.w-a.w).findIndex(x=>x.team===s.team)+1;s.qualified=rank<=2;s.stage="Group stage complete";s.result+=` Group points: ${s.points}/6. Place ${rank} of 4 · ${s.qualified?"Qualified for the semi-final.":"Eliminated after the group fixtures."}`;}
    } else {
      s.done = true;
      if (win === s.team && wasFinal) s.champion = true;
      if (win === s.team && s.round === 0) s.round = 1;
    }
    s.history||=[];s.history.push({stage:s.stage,opponent:s.opp,result:s.result,score:s.score.slice()});
    add(s.result);
    save();
    render();
  }
  function phase(over) {
    return kind === "odi"
      ? over < 10
        ? "Powerplay"
        : over < 40
          ? "Middle overs"
          : "Death overs"
      : kind === "t20"
        ? over < 6
          ? "Powerplay"
          : over < 16
            ? "Middle overs"
            : "Death overs"
        : "Session";
  }
  function ball(intent = s.tactic, paint = true) {
    if (!s || s.done) return;
    let i = s.innings;
    if (s.score[i] === null) s.score[i] = 0;
    const bats=teamAt(i),batUs=bats===s.team,p=phase(s.overs[i]),battingXI=batUs?s.picks:(s.oppXI||[]),pair=s.battingPair[i]||[0,1],batter=battingXI.slice().sort((a,b)=>a.slot-b.slot)[pair[0]],bowlingXI=batUs?(s.oppXI||[]):s.picks,bowlers=bowlingXI.filter(x=>["BWL","AR"].includes(x.role)).sort((a,b)=>a.slot-b.slot),overNo=Math.floor(s.balls/6);
    s.overEvents||=[[],[],[],[]];s.overEventNo||=[-1,-1,-1,-1];
    if(s.overEventNo[i]!==overNo){s.overEventNo[i]=overNo;s.overEvents[i]=[];}
    if(s.overBowlerNo!==overNo){const quota=kind==="t20"?24:kind==="odi"?60:Infinity,eligible=bowlers.filter(x=>(s.bowling[i]?.find(y=>y.id===x.id)?.balls||0)<quota),noRepeat=eligible.filter(x=>x.id!==s.previousBowlerId),choices=noRepeat.length?noRepeat:eligible,requested=batUs?null:Number(s.bowler),chosen=choices.find(x=>x.id===requested)||choices[overNo%Math.max(1,choices.length)];s.overBowlerId=chosen?.id??null;s.overBowlerNo=overNo;s.previousBowlerId=s.overBowlerId;}
    const bowler=bowlers.find(x=>x.id===s.overBowlerId),batSkill=(batter?.rating||88)+(batter?.role==="BAT"?5:batter?.role==="AR"?2:batter?.role==="WK"?0:-12),bowlSkill=(bowler?.rating||88)+(bowler?.role==="BWL"?5:bowler?.role==="AR"?3:-10),
      b=rnd(),bb=intent==="attack"&&batUs?0.16:intent==="defend"&&batUs?-0.1:0,pressure=intent==="pressure"&&!batUs,
      phaseShift=kind==="t20"?(p==="Powerplay"||p==="Death overs"?0.04:-0.01):kind==="odi"?(p==="Powerplay"||p==="Death overs"?0.02:-0.02):0,
      roll=b+bb+(pressure?0.1:intent==="contain"&&!batUs?-0.06:phaseShift)+(batSkill-bowlSkill)*.0025;
    const bands =
      kind === "tests"
        ? [0.58, 0.88, 0.95, 0.96, 0.995]
        : kind === "odi"
          ? [0.5, 0.83, 0.92, 0.93, 0.99]
          : [0.4, 0.67, 0.8, 0.82, 0.96];
    let run =
      roll < bands[0]
        ? 0
        : roll < bands[1]
          ? 1
          : roll < bands[2]
            ? 2
            : roll < bands[3]
              ? 3
              : roll < bands[4]
                ? 4
                : 6;
    const wicket =
      rnd() <
      (kind === "tests" ? 0.02 : kind === "odi" ? 0.025 : 0.035) +
        (bowlSkill-batSkill)*.0007 +
        (intent === "attack" && batUs ? 0.02 : 0) +
        (pressure ? 0.035 : 0) +
        (kind === "tests" && p === "Session" ? 0.005 : 0);
    const extra = rnd() < (kind === "tests" ? 0.025 : 0.04);
    let batterStat=null,batterIx=null;
    if(!extra){
      s.batting[i]||=[];batterIx=pair[0];
      if(batter){batterStat=s.batting[i].find(x=>x.id===batter.id);if(!batterStat){batterStat={id:batter.id,name:batter.n,runs:0,balls:0,fours:0,sixes:0,out:false};s.batting[i].push(batterStat);}batterStat.balls++;}
    }
    if (extra) {
      s.score[i]++;
      s.extras[i]=(s.extras[i]||0)+1;
      s.overEvents[i].push("Wd");
      add(`${p} · ${bats} concede a wide · 1 extra run (${s.score[i]}/${s.wickets[i]}).`);
    } else if (wicket) {
      s.overEvents[i].push("W");
      if(batterStat)batterStat.out=true;
      s.wickets[i]++;
      const pair=s.battingPair[i]||[0,1],incoming=Math.min(10,s.wickets[i]+1);pair[0]===batterIx?pair[0]=incoming:pair[1]=incoming;s.battingPair[i]=pair;
      add(`${p} · ${bats} lose a wicket (${s.score[i]}/${s.wickets[i]}).`);
    } else {
      s.overEvents[i].push(run===0?"·":String(run));
      s.score[i] += run;
      if(batterStat){batterStat.runs+=run;if(run===4)batterStat.fours++;if(run===6)batterStat.sixes++;if(run%2)s.battingPair[i].reverse();}
      add(
        `${p} · ${bats} ${run === 0 ? "dot ball" : run === 4 ? "four" : run === 6 ? "six" : `score ${run}`} (${s.score[i]}/${s.wickets[i]}).`,
      );
    }
    {
      s.bowling[i]||=[];
      if(bowler){let stat=s.bowling[i].find(x=>x.id===bowler.id);if(!stat){stat={id:bowler.id,name:bowler.n,balls:0,runs:0,wickets:0};s.bowling[i].push(stat);}if(!extra)stat.balls++;stat.runs+=extra?1:wicket?0:run;if(!extra&&wicket)stat.wickets++;}
    }
    if(!extra){s.balls++;s.totalBalls++;s.inningsBalls[i]=s.balls;if(s.balls%6===0)s.battingPair[i].reverse();}
    s.overs[i] = Math.floor(s.balls / 6);
    if (kind === "tests")
      s.day = Math.min(5, 1 + Math.floor(s.totalBalls / 540));
    const target =
        kind === "tests" && i === 3
          ? Math.max(
              0,
              (s.score[0] || 0) + (s.score[2] || 0) - (s.score[1] || 0),
            )
          : s.score[i - 1] || 0,
      chase = (kind === "tests" ? i === 3 : i === 1) && s.score[i] > target,
      allOut = s.wickets[i] >= 10,
      complete =
        kind === "tests"
          ? allOut || chase
          : allOut || s.balls >= inningsMax() || chase;
    const ownTotal = (s.score[0] || 0) + (s.score[2] || 0);
    const losesByInnings =
      kind === "tests" && i === 2 && allOut && ownTotal < (s.score[1] || 0);
    const decisiveFinish =
      kind === "tests" && ((i === 3 && (allOut || chase)) || losesByInnings);
    if (kind === "tests" && s.totalBalls >= 2700 && !decisiveFinish) {
      finishMatch("Draw",true);
    } else if (complete) finishInnings();
    else {
      save();
      if (paint) render();
    }
  }
  function over() {
    const innings = s.innings;
    const targetBall=s.balls+(6-(s.balls%6)); let attempts=0;
    while(s.balls<targetBall && !s.done && attempts++<24) {
      ball(s.tactic, false);
      if (s.innings !== innings) break;
    }
    render();
  }
  function moment() {
    const innings=s.innings;let attempts=0;
    while(!s.done&&s.innings===innings&&attempts++<36){ball(s.tactic,false);const line=s.logs[0]||"";if(/wicket|four|six/i.test(line))break;}
    render();
  }
  function session() {
    if (kind !== "tests") return;
    const before = s.day;
    while (!s.done && s.day === before && s.totalBalls < 2700)
      ball(s.tactic, false);
    if (!s.done && s.day === before && s.totalBalls < 2700)
      add(`Close of day ${s.day}.`);
    save();
    render();
  }
  function quickComplete() {
    let count = 0;
    while (!s.done && count++ < 6000 && (kind!=="tests"||s.totalBalls<2700)) ball(s.tactic, false);
    if (!s.done) {
      if(kind==="tests")finishMatch("Draw",true);
      else{ s.result="Simulation stopped at its safety limit.";s.done=true;add(s.result); }
    }
    save();
    render();
  }
  function declare() {
    if (kind !== "tests" || teamAt(s.innings) !== s.team) return;
    add(`${s.team} declare at ${s.score[s.innings]}/${s.wickets[s.innings]}.`);
    finishInnings();
  }
  function render() {
    const line =
      kind === "tests"
        ? "Three-Test series · two innings each · five-day clock · declaration and draw"
        : `${limit} overs each · three group fixtures, semi-final and final · powerplay and bowling quotas`;
    if (!s) {
      app.innerHTML = `${nav()}<p class="eyebrow">Cricket · ${kind === "tests" ? "red ball" : "white ball"}</p><h1>${fmt}</h1><p class="lede">${line}</p><section class="panel"><h2>Choose your national side</h2><p class="note">Historical fantasy player pool across eras. Game ratings are fictional; these are not current or official squads. Match and tournament saves stay in this browser.</p><div class="teams">${teams.map((t) => `<button data-team="${t}">${t}</button>`).join("")}</div></section>`;
      return;
    }
    if (!s.draftReady) { app.innerHTML = draftHTML(); return; }
    const i = s.innings,
      bat = teamAt(i),
      inningsToShow = kind === "tests" ? [0, 1, 2, 3] : [0, 1],
      isBatUs = teamAt(i) === s.team,
      target =
        kind === "tests" && i === 3
          ? Math.max(
              0,
              (s.score[0] || 0) + (s.score[2] || 0) - (s.score[1] || 0),
            ) + 1
          : kind !== "tests" && i === 1
            ? (s.score[0] || 0) + 1
            : null,
      remaining =
        kind === "tests"
          ? `Day ${s.day} of 5 · 90 overs/day · innings ${Math.floor(i / 2) + 1} of 2${target ? ` · target ${target}` : ""}`
          : `${Math.max(0, limit - s.overs[i])} overs left${target ? ` · target ${target}` : ""}`;
    const bowlingQuota=kind==="t20"?24:kind==="odi"?60:Infinity,currentOver=Math.floor(s.balls/6),excludedBowler=s.overBowlerNo===currentOver?s.overBowlerId:s.previousBowlerId,eligibleBowlers=!isBatUs?s.picks.filter(p=>["BWL","AR"].includes(p.role)&&p.id!==excludedBowler&&(s.bowling[i]?.find(x=>x.id===p.id)?.balls||0)<bowlingQuota):[];
    const scorecards=inningsToShow.filter(n=>s.score[n]!==null).map(n=>`<section class="panel"><h2>${esc(teamAt(n))} batting · innings ${Math.floor(n/2)+1}</h2>${s.batting?.[n]?.length?`<div class="table-wrap"><table class="scorecard"><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead><tbody>${s.batting[n].map(x=>`<tr><td>${esc(x.name)} ${x.out?'(out)':'*'}</td><td>${x.runs}</td><td>${x.balls}</td><td>${x.fours}</td><td>${x.sixes}</td></tr>`).join('')}</tbody></table></div>`:'<p class="note">No player has faced a ball yet.</p>'}${s.bowling?.[n]?.length?`<h3>Bowling</h3><div class="table-wrap"><table class="scorecard"><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>${s.bowling[n].map(x=>`<tr><td>${esc(x.name)}</td><td>${Math.floor(x.balls/6)}.${x.balls%6}</td><td>${x.runs}</td><td>${x.wickets}</td></tr>`).join('')}</tbody></table></div>`:''}</section>`).join('');
    const opponentCard=s.oppXI?.length?`<details class="panel"><summary>Opposition XI · ${esc(s.opp)}</summary><div class="opp-list">${s.oppXI.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<span><b>${p.slot}.</b> ${esc(p.n)} <small>${esc(p.role)}</small></span>`).join('')}</div></details>`:"";
    const groupTable=kind!=="tests"&&s.table&&s.groupPlayed<3?`<section class="panel"><h2>Group table</h2><div class="table-wrap"><table class="scorecard"><thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr></thead><tbody>${Object.values(s.table).sort((a,b)=>b.pts-a.pts||b.w-a.w).map(x=>`<tr><td>${esc(x.team)}${x.team===s.team?' · You':''}</td><td>${x.p}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${x.pts}</td></tr>`).join('')}</tbody></table></div><p class="note">Top two qualify · three fixtures each · 2 points for a win, 1 for a tie.</p></section>`:"";
    const playerScores=new Map();
    for(const innings of s.batting||[])for(const line of innings){const stat=playerScores.get(line.id)||{id:line.id,name:line.name,runs:0,wickets:0};stat.runs+=line.runs||0;playerScores.set(line.id,stat);}
    for(const innings of s.bowling||[])for(const line of innings){const stat=playerScores.get(line.id)||{id:line.id,name:line.name,runs:0,wickets:0};stat.wickets+=line.wickets||0;playerScores.set(line.id,stat);}
    const pom=[...playerScores.values()].sort((a,b)=>b.runs+b.wickets*20-(a.runs+a.wickets*20))[0];
    const liveXI=teamAt(i)===s.team?s.picks:(s.oppXI||[]),livePair=s.battingPair?.[i]||[0,1],liveBatters=livePair.map((ix,n)=>{const p=liveXI.slice().sort((a,b)=>a.slot-b.slot)[ix],stat=p&&s.batting?.[i]?.find(x=>x.id===p.id);return p?`<div class="live-batter ${n===0?'striker':''}"><b>${n===0?'●':'○'} ${esc(p.n)}</b><span>${stat?.runs||0} <small>(${stat?.balls||0})</small></span></div>`:''}).join(''),liveBowler=(s.picks||[]).find(p=>p.id===s.overBowlerId)|| (s.oppXI||[]).find(p=>p.id===s.overBowlerId),liveBowlStat=liveBowler&&s.bowling?.[i]?.find(x=>x.id===liveBowler.id),eventOver=Math.max(0,s.overEventNo?.[i]??Math.floor(s.balls/6)),required=target!==null&&kind!=="tests"?Math.max(0,target-(s.score[i]||0)):null,ballsLeft=kind!=="tests"?Math.max(0,limit*6-s.balls):null;
    const liveCard=`<section class="panel live-card"><div class="live-top"><h2>Live · ${esc(bat)} batting</h2>${required!==null?`<b class="chase">Need ${required} from ${ballsLeft} balls${ballsLeft?` · RRR ${(required*6/ballsLeft).toFixed(2)}`:''}</b>`:''}</div><div class="live-batters">${liveBatters}</div><div class="live-bowler"><span>Bowling · ${liveBowler?esc(liveBowler.n):'select a bowler'}</span><b>${liveBowlStat?`${Math.floor(liveBowlStat.balls/6)}.${liveBowlStat.balls%6}–${liveBowlStat.runs}–${liveBowlStat.wickets}`:'0.0–0–0'}</b></div><div class="over-strip"><span>Over ${eventOver+1}</span>${(s.overEvents?.[i]||[]).map(x=>`<b class="delivery ${x==='W'?'wicket':x==='Wd'?'extra':''}">${x}</b>`).join('')||'<small>Ball by ball</small>'}</div></section>`;
    const scorePanel=`<section class="panel"><div class="score"><div><div class="note">Innings ${i+1} · ${esc(bat)} batting</div><strong>${s.score[i]??0}/${s.wickets[i]??0}</strong><div>${Math.floor((s.inningsBalls?.[i]||0)/6)}.${(s.inningsBalls?.[i]||0)%6} overs · ${remaining}</div></div><div><b>${esc(s.team)}</b> v <b>${esc(s.opp)}</b><p class="note">${s.firstBatTeam===s.team?'You bat first':'Opponent bats first'}</p></div></div><div class="scoregrid">${inningsToShow.map(n=>`<div><span>${esc(teamAt(n))} · innings ${Math.floor(n/2)+1}</span><b>${s.score[n]===null?'—':`${s.score[n]}/${s.wickets[n]}`}</b><small>${Math.floor((s.inningsBalls?.[n]||0)/6)}.${(s.inningsBalls?.[n]||0)%6} overs · ${s.extras?.[n]||0} extras</small></div>`).join('')}</div></section>`;
    const resultCard=s.done?`<section class="panel winner"><h2>${s.champion?'🏆 '+esc(s.team)+' are champions!':esc(s.result)}</h2><p>${kind==='tests'?`Innings: ${s.score.slice(0,s.innings+1).map(x=>x??0).join(' · ')} · Series ${s.series.wins}–${s.series.losses} (${s.series.draws} drawn) · ${s.day} days played.`:`${esc(teamAt(0))} ${s.score[0]}/${s.wickets[0]} · ${esc(teamAt(1))} ${s.score[1]}/${s.wickets[1]}`}</p>${pom?`<p><b>Player of the match</b> · ${esc(pom.name)} · ${pom.runs||0} runs${pom.wickets?` · ${pom.wickets} wickets`:''}</p>`:''}${s.superOver?`<p>Super over · ${esc(teamAt(0))} ${s.superOver[0]} · ${esc(teamAt(1))} ${s.superOver[1]}</p>`:''}${kind==='tests'&&s.seriesNext?`<button class="action" data-series-next>Play Test ${s.round+2} of 3</button>`:''}${kind!=='tests'&&s.nextGroup?'<button class="action" data-group-next>Play next group fixture</button>':''}${kind!=='tests'&&s.groupPlayed===3&&s.qualified&&s.round===0?'<button class="action" data-semi-next>Play the Semi-final</button>':''}${kind!=='tests'&&s.stage==='Semi-final'&&s.round===1?'<button class="action" data-next>Play the Final</button>':''}<button class="action" data-reset>Start a new draft</button></section>`:'';
    const controls=s.done?'':`<section class="panel"><h2>Match decisions</h2><p class="note">${isBatUs?'Choose batting intent.':'Choose your bowler and bowling pressure.'}</p><div class="actions">${!isBatUs?`<label>Bowler for next over <select id="bowler"><option value="">Auto · eligible rotation</option>${eligibleBowlers.map(p=>`<option value="${p.id}" ${Number(s.bowler)===p.id?'selected':''}>${esc(p.n)}</option>`).join('')}</select></label>`:''}<select id="tactic" aria-label="Match tactic">${(isBatUs?["balanced","attack","defend"]:["balanced","pressure","contain"]).map(a=>`<option ${s.tactic===a?'selected':''} value="${a}">${a[0].toUpperCase()+a.slice(1)}</option>`).join('')}</select><button class="action" data-ball>Play next ball</button><button class="action" data-moment>Jump to key moment</button><button class="action" data-over>Simulate over</button>${kind==='tests'?'<button class="action" data-session>Advance to next day</button>':''}${kind==='tests'&&isBatUs?`<button class="action" data-declare ${s.balls===0?'disabled':''}>Declare innings</button>`:''}<button class="action" data-quick>Instant result</button></div></section>`;
    const moments=`<section class="panel"><h2>Key moments</h2><ul class="log">${s.logs.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Ready for the first ball.</li>'}</ul></section>`;
    const xiPanel=`<details class="panel"><summary>My XI · captain ${esc(s.picks.find(x=>x.id===Number(s.captain))?.n||'not set')}</summary><p class="note">Batting positions are ordered top to tail · choose a captain for the team card.</p><label class="captain">Captain <select id="captain">${s.picks.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<option value="${p.id}" ${Number(s.captain)===p.id?'selected':''}>${p.slot}. ${esc(p.n)} · ${esc(p.role)}</option>`).join('')}</select></label></details>`;
    const historyPanel=s.history?.length?`<details class="panel"><summary>Completed match record · ${s.history.length}</summary>${s.history.map(h=>`<p><b>${esc(h.stage)}</b> vs ${esc(h.opponent)} · ${esc(h.result)} · ${h.score.filter(x=>x!==null).join('–')}</p>`).join('')}</details>`:"";
    app.innerHTML=`${nav()}<p class="eyebrow">${fmt} · ${s.stage}</p><h1>${s.done?(s.champion?'🏆 Trophy lifted!':'Match report'):`${esc(s.team)} v ${esc(s.opp)}`}</h1>${s.done?resultCard:`${scorePanel}${liveCard}`}${controls}${moments}${xiPanel}${historyPanel}${groupTable}${opponentCard}<details class="panel"><summary>Full scorecards</summary>${scorecards}</details>`;
  }
  app.addEventListener("click", (e) => {
    const team = e.target.closest("[data-team]");
    if (team) {
      newState(team.dataset.team);
      return;
    }
    const pick=e.target.closest("[data-pick]");
    if(pick){const select=app.querySelector(`[data-slot="${pick.dataset.pick}"]`);takePick(pick.dataset.pick,select?.value||1);return;}
    if(e.target.closest("[data-redraw]")){redraw();return;}
    if(e.target.closest("[data-start]")){if(s.picks.length===11&&s.picks.some(p=>p.role==="WK")&&s.picks.filter(p=>["BWL","AR"].includes(p.role)).length>=5){s.draftReady=true;beginMatch();}return;}
    if (e.target.closest("[data-ball]")) ball(s.tactic);
    if (e.target.closest("[data-over]")) over();
    if (e.target.closest("[data-moment]")) moment();
    if (e.target.closest("[data-session]")) session();
    if (e.target.closest("[data-quick]")) quickComplete();
    if (e.target.closest("[data-declare]")) declare();
    if (e.target.closest("[data-next]")) {if(kind==="tests")s.round++;beginMatch();}
    if (e.target.closest("[data-series-next]")) {s.round++;beginMatch();}
    if (e.target.closest("[data-group-next]")) beginMatch();
    if (e.target.closest("[data-semi-next]")) beginMatch();
    if (e.target.closest("[data-reset]")) {
      s = null;
      try {
        localStorage.removeItem(key);
      } catch {}
      render();
    }
  });
  app.addEventListener("change", (e) => {
    if (e.target.id === "bowler") { s.bowler=Number(e.target.value); save(); }
    if (e.target.id === "tactic") {
      s.tactic = e.target.value;
      save();
    }
    if (e.target.id === "captain") {s.captain=Number(e.target.value);save();}
  });
  render();
})();
