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
  let pendingPick = null;
  let playbackTimer = null, playbackSpeed = 2, playing = false;
  function load() {
    try {
      const old=JSON.parse(localStorage.getItem(key));
      if(old){
        if(!Object.prototype.hasOwnProperty.call(old,"draftReady")) old.draftReady=true;
        old.picks ||= []; old.oppXI ||= []; old.batting ||= [[],[],[],[]]; old.bowling ||= [[],[],[],[]]; old.extras ||= [0,0,0,0];old.showRatings??=true;
        old.battingPair ||= [[0,1],[0,1],[0,1],[0,1]];old.inningsBalls ||= [0,0,0,0];old.overEvents ||= [[],[],[],[]];old.overEventNo ||= [-1,-1,-1,-1];old.overBowlerNo ??= -1;
        if(old.captain==null&&old.picks.length===11)old.captain=old.picks.slice().sort((a,b)=>a.slot-b.slot)[0].id;old.series ||= {wins:0,losses:0,draws:0};old.history ||= [];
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
  function stopPlayback() {
    if (typeof clearTimeout === "function") clearTimeout(playbackTimer); playbackTimer = null;
    playing = false;
    const control = app.querySelector?.("[data-play]");
    if (control) { control.textContent = "Play"; control.setAttribute?.("aria-pressed", "false"); }
  }
  function schedulePlayback() {
    if (typeof clearTimeout === "function") clearTimeout(playbackTimer); playbackTimer = null;
    if (!playing || s.done || s.dashboard || document.hidden || typeof setTimeout !== "function") return;
    playbackTimer = setTimeout(() => {
      playbackTimer = null;
      if (!playing || s.done || s.dashboard || document.hidden) return;
      ball(s.tactic, false);
      render();
      schedulePlayback();
    }, 900 / playbackSpeed);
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
  function toTop(){if(typeof window!=="undefined")window.scrollTo?.(0,0);}
  function nav() {
    return "";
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
      showRatings: true,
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
    s.dashboard=true;s.dashboardTab="Season";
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
    s.tactic="balanced";s.bowler=null;s.momentStopCount=0;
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
  function portrait(p){const data=typeof window!=="undefined"?window.cricketPortraits:null,item=data?.international?.[p.n];return item?`<img class="localPhoto" src="${item.url}" alt="${esc(p.n)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
  function playerKit(p){return `<span class="kit" style="--c:#146246;--dark:#09271f"><svg viewBox="0 0 150 140" aria-hidden="true"><path d="M56 9Q75 20 94 9L126 23 147 61 122 74 113 61 116 139H34L37 61 28 74 3 61 24 23Z" fill="#17694b" stroke="#fff9"/><path d="M57 9Q75 21 93 9L87 20 75 27 62 20Z" fill="#10243c" stroke="#fff" stroke-width="3"/><text x="75" y="101" text-anchor="middle" font-size="44" font-weight="900" fill="#f2c230">${p.rating}</text></svg>${portrait(p)}<span class="ov">${p.rating}</span><span class="scope">INTL</span></span>`}
  // Squad players who complete an opposition XI when the user has drafted its stars.
  // They never appear in draft offers. Order: WK, BAT x3, AR, BWL x3.
  const reserveRoles=["WK","BAT","BAT","BAT","AR","BWL","BWL","BWL"];
  const reserves={
    "India":["Rishabh Pant","Virender Sehwag","Sourav Ganguly","Gautam Gambhir","Kapil Dev","Ravichandran Ashwin","Mohammed Shami","Javagal Srinath"],
    "Australia":["Ian Healy","David Warner","Mark Waugh","Michael Clarke","Shane Watson","Nathan Lyon","Josh Hazlewood","Jason Gillespie"],
    "South Africa":["Heinrich Klaasen","Gary Kirsten","Herschelle Gibbs","Aiden Markram","Lance Klusener","Allan Donald","Makhaya Ntini","Vernon Philander"],
    "England":["Alec Stewart","Marcus Trescothick","Andrew Strauss","Ian Bell","Moeen Ali","Graeme Swann","Jofra Archer","Darren Gough"],
    "New Zealand":["BJ Watling","Martin Guptill","Nathan Astle","Tom Latham","Jacob Oram","Kyle Jamieson","Neil Wagner","Chris Martin"],
    "Pakistan":["Moin Khan","Saeed Anwar","Javed Miandad","Misbah-ul-Haq","Shoaib Malik","Shaheen Afridi","Saeed Ajmal","Umar Gul"],
    "Sri Lanka":["Romesh Kaluwitharana","Arjuna Ranatunga","Dinesh Chandimal","Dimuth Karunaratne","Thisara Perera","Nuwan Kulasekara","Maheesh Theekshana","Dushmantha Chameera"],
    "West Indies":["Denesh Ramdin","Clive Lloyd","Richie Richardson","Ramnaresh Sarwan","Jason Holder","Malcolm Marshall","Joel Garner","Michael Holding"],
  };
  function reservePool(country){const base=1000+teams.indexOf(country)*100;return (reserves[country]||[]).map((n,i)=>({id:base+i,n,role:reserveRoles[i],country,rating:89}));}
  function nationalXI(country){
    const drafted=new Set((s?.picks||[]).map(p=>p.id));
    const squad=[...pool().filter(p=>p.country===country&&!drafted.has(p.id)).sort((a,b)=>b.rating-a.rating),...reservePool(country)];
    const chosen=[],take=(roles,count)=>{for(const p of squad){if(count<1)break;if(roles.includes(p.role)&&!chosen.includes(p)){chosen.push(p);count--;}}};
    take(["WK"],1);take(["AR"],2);take(["BWL"],4);take(["BAT"],4);
    take(["BAT","AR","BWL"],11-chosen.length);
    take(["WK"],11-chosen.length);
    for(let i=1;chosen.length<11;i++)chosen.push({id:1000+teams.indexOf(country)*100+50+i,n:`${country} reserve ${i}`,role:"BWL",country,rating:86});
    const order={BAT:0,WK:1,AR:2,BWL:3};
    return chosen.sort((a,b)=>order[a.role]-order[b.role]||b.rating-a.rating).map((p,slot)=>({...p,slot:slot+1}));
  }
  function makeOffers() {
    if (!s) return;
    const slot=Array.from({length:11},(_,i)=>i+1).find(n=>!s.picks.some(p=>p.slot===n));
    const available = pool().filter(p=>!s.picks.some(x=>x.id===p.id)&&validPick(p,slot));
    const wk=s.picks.some(p=>p.role==="WK"), bowl=s.picks.filter(p=>["BWL","AR"].includes(p.role)).length, slots=11-s.picks.length;
    s.offers=[];
    const required=[];
    const oneOf=roles=>{const options=available.filter(p=>roles.includes(p.role));return options[Math.floor(rnd()*options.length)];};
    if(!wk) required.push(oneOf(["WK"]));
    if(bowl<5) required.push(oneOf(["BWL","AR"]));
    for(const p of required) if(p&&!s.offers.some(x=>x.id===p.id)){s.offers.push(p);available.splice(available.indexOf(p),1);}
    while(s.offers.length<5 && available.length) s.offers.push(available.splice(Math.floor(rnd()*available.length),1)[0]);
    for(let i=s.offers.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[s.offers[i],s.offers[j]]=[s.offers[j],s.offers[i]];}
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
    if(s.picks.length<11) makeOffers(); else { s.offers=[]; s.captain??=s.picks.slice().sort((a,b)=>a.slot-b.slot)[0].id; }
    save(); render();
  }
  function redraw() { if (!s || s.rerolls<1 || s.draftReady)return; s.rerolls--; makeOffers(); save(); render(); }
  function draftHTML() {
    const picked=s.picks.slice().sort((a,b)=>a.slot-b.slot), wk=picked.filter(p=>p.role==="WK").length, bowl=picked.filter(p=>["BWL","AR"].includes(p.role)).length;
    const full=picked.length===11;
    const ready=full && wk===1 && bowl>=5;
    const shirt=(p)=>`<span class="kit" style="--c:#146246;--dark:#09271f"><svg viewBox="0 0 150 140" aria-hidden="true"><path d="M56 9Q75 20 94 9L126 23 147 61 122 74 113 61 116 139H34L37 61 28 74 3 61 24 23Z" fill="#17694b" stroke="#fff9"/><path d="M57 9Q75 21 93 9L87 20 75 27 62 20Z" fill="#10243c" stroke="#fff" stroke-width="3"/><text x="75" y="101" text-anchor="middle" font-size="44" font-weight="900" fill="#f2c230">${p.rating}</text></svg>${portrait(p)}${s.showRatings!==false?`<span class="ov">${p.rating}</span>`:''}<span class="scope">INTL</span></span>`;
    return `<div class="row draft-row"><h2>${full?'Your XI is ready':`Choose one · ${picked.length+1} of 11`}</h2><div class="controls"><button class="pill" data-restart>Restart</button>${full?'':`<button class="toggle" role="switch" aria-checked="${s.showRatings!==false}" data-rating-toggle>Ratings <i></i></button><button class="pill" data-redraw ${s.rerolls<1?'disabled':''}>⟳ Redraw all · ${s.rerolls}</button>`}</div></div>${full?'':`<div class="p1-theme" data-tone="open"><div><span class="p1-eyebrow">${fmt.toUpperCase()} · SQUAD DRAFT</span><h3>Build a balanced tournament XI</h3><p>Choose one of five offers each round for a complete batting order and flexible bowling attack.</p><p class="p1-small">One wicketkeeper and five bowling options are required before your first fixture.</p></div><div class="p1-pill"><small>Players</small><b>${picked.length}<span> / 11</span></b></div></div>`}<div class="cards offer-grid">${s.offers.map(p=>`<article class="card offer">${shirt(p)}<div class="info"><span class="role">${esc(p.role==='WK'?'Wicketkeeper':p.role==='AR'?'All-rounder':p.role==='BWL'?'Bowler':'Batter')} · ${esc(p.country)}</span><span class="name">${esc(p.n)}</span><span class="stats">${s.showRatings!==false?`<span>Overall <b>${p.rating}</b></span>`:'Historical player · batting order'}</span><button class="pick" data-pick="${p.id}">Pick<span> player</span> →</button></div></article>`).join('')}</div><section class="squad draft-squad"><div class="row"><div class="team"><div class="crest">${s.team.split(' ').map(x=>x[0]).join('').slice(0,2)}</div><div><small>Team sheet</small><h2>${esc(s.team)} XI</h2></div></div></div><div class="counts"><span>Players <b>${picked.length}/11</b></span><span>Keeper <b>${wk?'✓':'needed'}</b></span><span>Bowling options <b>${bowl} (min 5)</b></span></div><div class="slots">${Array.from({length:11},(_,j)=>{const p=picked.find(x=>x.slot===j+1);return `<div class="slot${p?'':' empty'}"><span class="num">${j+1}</span>${p?esc(p.n):'Open batting position'}${p?`<small>${esc(p.role)}</small>`:''}</div>`}).join('')}</div><p class="foot">${wk?'✓ Keeper selected':'Keeper required'} · ${bowl>=5?'✓':'○'} ${bowl}/5 bowling options (all-rounders count).</p>${ready?`<label class="captain">Captain <select id="captain">${picked.map(p=>`<option value="${p.id}" ${s.captain!==null&&Number(s.captain)===p.id?'selected':''}>${esc(p.n)}</option>`).join('')}</select></label><button class="primary" data-start>Start tournament →</button>`:''}</section>`;
  }
  function add(t) {
    s.logs.unshift(t);
    s.logs = s.logs.slice(0, 8);
  }
  function teamAt(i) {
    const first=s.firstBatTeam||s.team;
    return i % 2 === 0 ? first : (first===s.team?s.opp:s.team);
  }
  function teamCode(name){return ({"South Africa":"SA",India:"IND",Australia:"AUS",England:"ENG","New Zealand":"NZ",Pakistan:"PAK","Sri Lanka":"SL","West Indies":"WI"})[name]||name.slice(0,2).toUpperCase()}
  function teamColor(name){return ({"South Africa":"#f2c230",India:"#1769aa",Australia:"#e1b629",England:"#173b74","New Zealand":"#202a32",Pakistan:"#16834c","Sri Lanka":"#1d5790","West Indies":"#7a263a"})[name]||"#0b3d2e"}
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
    playing = false;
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
    s.result=s.result.replace(/\b1 (run|wicket)s\b/,"1 $1");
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
  // Each plan is [scoring shift, wicket multiplier]. No plan should be best in every
  // situation; tests/cricket-balance.test.js checks this over simulated matches.
  const TUNING={
    t20:{wicket:.040,skill:.0012,bat:{balanced:[0,1],attack:[.08,1.9],defend:[-.1,.5]},bowl:{balanced:[0,1],pressure:[.035,1.55],contain:[-.025,.6]}},
    odi:{wicket:.021,skill:.0008,bat:{balanced:[.03,1],attack:[.11,1.9],defend:[-.07,.5]},bowl:{balanced:[0,1],pressure:[.045,1.5],contain:[-.03,.6]}},
    tests:{wicket:.0145,skill:.0005,bat:{balanced:[0,1],attack:[.08,1.9],defend:[-.1,.5]},bowl:{balanced:[0,1],pressure:[.05,1.45],contain:[-.04,.6]}},
  };
  // The opposition reads the match: it chases the required rate and swings at the death.
  function autoBatting(i){
    const wickets=s.wickets[i]||0;
    if(kind==="tests"){
      if(i!==3)return "balanced";
      const need=(s.score[0]||0)+(s.score[2]||0)-(s.score[1]||0)-(s.score[3]||0)+1,left=Math.max(1,2700-s.totalBalls);
      return need*6/left>4.5||wickets>=7?"defend":"balanced";
    }
    const left=Math.max(1,limit*6-s.balls);
    if(i===1){
      const rate=((s.score[0]||0)+1-(s.score[1]||0))*6/left,par=kind==="t20"?8.6:5.4;
      return rate>par?"attack":rate<par*.6?"defend":"balanced";
    }
    return left<=(kind==="t20"?24:60)&&wickets<8?"attack":"balanced";
  }
  function ball(intent = s.tactic, paint = true) {
    if (!s || s.done) return;
    let i = s.innings;
    if (s.score[i] === null) s.score[i] = 0;
    const bats=teamAt(i),batUs=bats===s.team,p=phase(s.overs[i]),battingXI=batUs?s.picks:(s.oppXI||[]),pair=s.battingPair[i]||[0,1],batter=battingXI.slice().sort((a,b)=>a.slot-b.slot)[pair[0]],bowlingXI=batUs?(s.oppXI||[]):s.picks,bowlers=bowlingXI.filter(x=>["BWL","AR"].includes(x.role)).sort((a,b)=>a.slot-b.slot),overNo=Math.floor(s.balls/6);
    s.overEvents||=[[],[],[],[]];s.overEventNo||=[-1,-1,-1,-1];
    if(s.overEventNo[i]!==overNo){s.overEventNo[i]=overNo;s.overEvents[i]=[];}
    if(s.overBowlerNo!==overNo){const quota=kind==="t20"?24:kind==="odi"?60:Infinity,eligible=bowlers.filter(x=>(s.bowling[i]?.find(y=>y.id===x.id)?.balls||0)<quota),noRepeat=eligible.filter(x=>x.id!==s.previousBowlerId),choices=noRepeat.length?noRepeat:eligible,requested=batUs?null:Number(s.bowler),chosen=choices.find(x=>x.id===requested)||choices[overNo%Math.max(1,choices.length)];s.overBowlerId=chosen?.id??null;s.overBowlerNo=overNo;s.previousBowlerId=s.overBowlerId;}
    const bowler=bowlers.find(x=>x.id===s.overBowlerId),batSkill=(batter?.rating||88)+({BAT:3,WK:0,AR:-3}[batter?.role]??-28),bowlSkill=(bowler?.rating||88)+(bowler?.role==="BWL"?3:0),edge=batSkill-bowlSkill,
      tune=TUNING[kind],batPlan=tune.bat[batUs&&intent in tune.bat?intent:batUs?"balanced":autoBatting(i)],bowlPlan=tune.bowl[!batUs&&intent in tune.bowl?intent:"balanced"],
      phaseShift=kind==="t20"?(p==="Powerplay"||p==="Death overs"?0.04:-0.01):kind==="odi"?(p==="Powerplay"||p==="Death overs"?0.02:-0.02):0,
      roll=rnd()+batPlan[0]+bowlPlan[0]+phaseShift+edge*.0025;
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
      Math.max(tune.wicket*.35,tune.wicket-edge*tune.skill)*batPlan[1]*bowlPlan[1];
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
      add(`${p} · ${bats===s.team?s.opp:s.team} concede a wide · 1 extra run (${s.score[i]}/${s.wickets[i]}).`);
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
    const call=s.momentStopCount||0;
    if(call>=3){s.momentStopCount=4;save();quickComplete();return;}
    const startInnings=s.innings,startDay=s.day;
    let targetBalls=null;
    if(kind==="tests")targetBalls=Math.min(2700,(s.day+1)*540);
    else if(kind==="t20")targetBalls=(startInnings===0?(call===0?6:limit):6)*6;
    else if(startInnings===0)targetBalls=([10,40,limit][Math.min(call,2)])*6;
    else targetBalls=([10,40][Math.min(Math.max(0,call-1),1)])*6;
    const budget=kind==="tests"?650:limit*6+20;let attempts=0;
    while(!s.done&&attempts++<budget){
      if(startInnings===s.innings&&kind!=="tests"&&s.balls>=targetBalls)break;
      if(kind==="tests"&&s.totalBalls>=targetBalls)break;
      ball(s.tactic,false);
      if(s.innings!==startInnings||s.day!==startDay)break;
    }
    s.momentStopCount=call+1;save();render();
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
  function tournamentOver(){return !!s.done&&!s.nextGroup&&!s.seriesNext&&!(s.groupPlayed===3&&s.qualified&&s.round===0&&s.stage!=="Semi-final")&&!(s.stage==="Semi-final"&&s.round===1);}
  function confirmRestart(){
    stopPlayback();
    const dlg=document.createElement("dialog");dlg.id="restartModal";
    dlg.innerHTML=`<h2>Start again?</h2><p>This clears your current ${fmt} team and results on this device.</p><div class="actions"><button type="button" class="primary" data-reset>Start again</button><button type="button" class="edit" data-restart-cancel>Keep playing</button></div>`;
    dlg.addEventListener("cancel",()=>dlg.remove());app.append(dlg);dlg.showModal();
  }
  function dashboardHTML(){
    const tab=s.dashboardTab||"Season",played=s.history||[],rows=kind==="tests"?`<tr><td>${esc(s.team)}</td><td>${s.series.wins}</td><td>${s.series.draws}</td><td>${s.series.losses}</td></tr><tr><td>${esc(s.opp)}</td><td>${s.series.losses}</td><td>${s.series.draws}</td><td>${s.series.wins}</td></tr>`:Object.entries(s.table||{}).sort((a,b)=>b[1].pts-a[1].pts||b[1].w-a[1].w).map(([team,x])=>`<tr><td>${esc(team)}${team===s.team?' · You':''}</td><td>${x.p}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${x.pts}</td></tr>`).join("");
    const content=tab==="Fixtures"?`<section class="panel"><h2>Fixtures & results</h2>${played.map((x,i)=>`<div class="fixture"><small>${esc(x.stage)} · Completed</small><b>${esc(s.team)} v ${esc(x.opponent)}</b><span>${esc(x.result)}</span></div>`).join("")}${kind==="tests"?`<div class="fixture"><small>Upcoming</small><b>Test ${Math.min(3,s.round+1)} · ${esc(s.team)} v ${esc(s.opp)}</b><span>${s.seriesNext?'Ready to play':''}</span></div>`:""}</section>`:tab==="Stats"?`<section class="panel"><h2>Season stats</h2><div class="awards"><div><small>Matches played</small><h3>${played.length}</h3></div><div><small>${kind==="tests"?'Series record':'Tournament points'}</small><h3>${kind==="tests"?`${s.series.wins}–${s.series.losses}–${s.series.draws}`:`${s.points} pts`}</h3></div><div><small>Format</small><h3>${kind==="tests"?'Five-day Tests':`${limit}-over cricket`}</h3></div></div><p class="foot">Match totals and player scorecards are saved locally as you play.</p></section>`:tab==="My XI"?`<section class="squad"><div class="row"><h2>My XI</h2><span>Captain · ${esc(s.picks.find(x=>s.captain!==null&&x.id===Number(s.captain))?.n||'not set')}</span></div><div class="slots">${s.picks.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<div class="slot"><span class="num">${p.slot}</span>${esc(p.n)}<small>${esc(p.role)}</small></div>`).join("")}</div></section>`:`<div class="columns"><div><section class="panel next"><small>${esc(s.stage)} · ${s.done?'Completed':s.balls||s.score.some(value=>value!==null)?'In progress':'Upcoming fixture'}</small><h2>${s.done?`${esc(s.team)} · ${kind==='tests'?'Series':'Tournament'}`:s.balls||s.score.some(value=>value!==null)?'Match in progress':'Next fixture'}</h2><p>${kind==='tests'?`Series ${s.series.wins} wins · ${s.series.losses} losses · ${s.series.draws} draws. Three Tests, two innings each.`:`${s.points} points · ${s.groupPlayed} of 3 group fixtures played${s.qualified?' · Qualified for semi-final':''}.`}</p>${s.done?`${s.nextGroup?'<button class="primary" data-group-next>Prepare next fixture →</button>':''}${s.seriesNext?`<button class="primary" data-series-next>Prepare Test ${s.round+2} →</button>`:''}${s.groupPlayed===3&&s.qualified&&s.round===0?'<button class="primary" data-semi-next>Prepare semi-final →</button>':''}${s.stage==='Semi-final'&&s.round===1?'<button class="primary" data-next>Prepare final →</button>':''}`:`<div class="versus"><div><span class="crest badge" style="--team:${teamColor(s.team)}">${teamCode(s.team)}</span><b>${esc(s.team)}</b><small>${s.firstBatTeam===s.team?'Batting first':'Bowling first'}</small></div><i>v</i><div><span class="crest badge" style="--team:${teamColor(s.opp)}">${teamCode(s.opp)}</span><b>${esc(s.opp)}</b><small>${esc(s.stage)}</small></div></div><div class="phase2-modes" role="group" aria-label="Choose match experience"><button class="phase2-mode" data-live><b>Live Match</b><span>Every ball · control pace</span></button><button class="phase2-mode" data-moments><b>Key Moments</b><span>Quick tactical calls · resume any time</span></button><button class="phase2-mode" data-instant><b>Instant Result</b><span>Simulate to the valid match result</span></button></div>`}</section><section class="panel"><h2>Recent fixture</h2>${played.length?`<div class="fixture"><small>${esc(played.at(-1).stage)}</small><b>${esc(s.team)} v ${esc(played.at(-1).opponent)}</b><span>${esc(played.at(-1).result)}</span></div>`:'<p class="muted">Your first fixture is ready.</p>'}</section></div><div class="panel"><h2>${kind==='tests'?'Series table':'Group table'}</h2><div class="table-wrap"><table class="dashboard-table"><thead><tr><th>Team</th>${kind==='tests'?'<th>W</th><th>D</th><th>L</th>':'<th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th>'}</tr></thead><tbody>${rows}</tbody></table></div></div></div>`;
    return `${nav()}<div class="tabs">${['Season','Fixtures','Stats','My XI'].map(n=>`<button class="${tab===n?'on':''}" data-dashboard-tab="${n}">${n}</button>`).join('')}</div>${content}<div class="actions restart-row"><button class="edit" data-restart>Restart with a new team</button></div>`;
  }
  function render() {
    const expanded = [...(app.querySelectorAll?.("details") || [])].map((node) => node.open);
    const active = document.activeElement;
    const focusTarget = active?.id ? `#${active.id}` : active?.dataset?.play !== undefined ? "[data-play]" : active?.dataset?.speed !== undefined ? "[data-speed]" : active?.dataset?.ball !== undefined ? "[data-ball]" : active?.dataset?.over !== undefined ? "[data-over]" : active?.dataset?.moment !== undefined ? "[data-moment]" : null;
    document.body?.classList?.toggle("match-active",!!s&&!!s.draftReady&&!s.dashboard);
    document.body?.classList?.toggle("season-dashboard",!!s&&!!s.dashboard);
    const line =
      kind === "tests"
        ? "Three-Test series · two innings each · five-day clock · declaration and draw"
        : `${limit} overs each · three group fixtures, semi-final and final · powerplay and bowling quotas`;
    const heroTitle=!s?fmt:!s.draftReady?`Draft your <em>XI.</em>`:s.done?(s.champion?`Trophy <em>lifted.</em>`:`Match <em>report.</em>`):`${esc(s.team)} <em>v</em> ${esc(s.opp)}`;
    const heroRound=!s?"INTERNATIONAL CRICKET · SELECT A SIDE":!s.draftReady?`${fmt.toUpperCase()} · SQUAD DRAFT · ${s.picks.length}/11`: `${fmt.toUpperCase()} · ${s.stage.toUpperCase()}${s.innings>=0&&s.draftReady?` · INNINGS ${s.innings+1}`:''}`;
    const titleNode=document.querySelector("#title"),roundNode=document.querySelector("#round"),hintNode=document.querySelector("#hint"),progressNode=document.querySelector("#progress");
    if(titleNode)titleNode.innerHTML=heroTitle;
    if(roundNode)roundNode.textContent=heroRound;
    if(hintNode)hintNode.textContent=!s?`${line} · Historical fantasy squads; ratings are game values.`:!s.draftReady?`Pick 11 · one keeper · five bowling options · saved locally`:s.done?s.result:(kind==="tests"?`Day ${s.day} of 5 · two innings each · Declaration and draw remain in your hands.`:`${limit} overs · batting positions and bowling rotation matter`);
    if(progressNode)progressNode.innerHTML=!s?"":!s.draftReady?Array.from({length:11},(_,j)=>`<i class="${j<s.picks.length?'done':j===s.picks.length?'now':''}"></i>`).join(""):Array.from({length:kind==="tests"?3:5},(_,j)=>`<i class="${j<=s.round?'done':''}"></i>`).join("");
    const matchContext=document.querySelector("#matchContext");if(matchContext)matchContext.textContent=s?`${s.stage} · ${s.done?'FULL TIME':kind==='tests'?`Day ${s.day} of 5 · Innings ${s.innings+1}`:`Innings ${s.innings+1} · ${Math.floor(s.balls/6)} overs`}`:"";
    if (!s) {
      app.innerHTML = `${nav()}<section class="panel"><div class="row"><h2>Choose your national side</h2><span>${fmt}</span></div><p class="muted">Historical fantasy player pool across eras. Game ratings are fictional; these are not current or official squads. Match and tournament saves stay in this browser.</p><div class="cards teams">${teams.map((t,i) => `<button class="primary" data-team="${t}">${t} <span aria-hidden="true">→</span></button>`).join("")}</div></section>`;
      return;
    }
    if (!s.draftReady) { app.innerHTML = draftHTML(); return; }
    if(s.dashboard){app.innerHTML=dashboardHTML();return;}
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
    const liveXI=teamAt(i)===s.team?s.picks:(s.oppXI||[]),livePair=s.battingPair?.[i]||[0,1],liveBatters=livePair.map((ix,n)=>{const p=liveXI.slice().sort((a,b)=>a.slot-b.slot)[ix],stat=p&&s.batting?.[i]?.find(x=>x.id===p.id);return p?`<div class="player-row ${n===0?'striker':''}"><span class="player-face">${portrait(p)}<b>${teamCode(p.country)}</b></span><b>${esc(p.n)}</b><span>${stat?.runs||0} <small>(${stat?.balls||0})</small></span>${n===0?'<small>STRIKER</small>':''}</div>`:''}).join(''),liveBowler=(s.picks||[]).find(p=>p.id===s.overBowlerId)|| (s.oppXI||[]).find(p=>p.id===s.overBowlerId),liveBowlStat=liveBowler&&s.bowling?.[i]?.find(x=>x.id===liveBowler.id),eventOver=Math.max(0,s.overEventNo?.[i]??Math.floor(s.balls/6)),required=target!==null&&kind!=="tests"?Math.max(0,target-(s.score[i]||0)):null,ballsLeft=kind!=="tests"?Math.max(0,limit*6-s.balls):null;
    const liveCard=`<div class="live-details"><section class="panel liveinfo"><div class="section-title"><h2>At the crease</h2></div><div class="partnership"><span>Partnership</span><b>${livePair.reduce((sum,ix)=>{const p=liveXI.slice().sort((a,b)=>a.slot-b.slot)[ix],stat=p&&s.batting?.[i]?.find(x=>x.id===p.id);return sum+(stat?.runs||0)},0)} <small>(${livePair.reduce((sum,ix)=>{const p=liveXI.slice().sort((a,b)=>a.slot-b.slot)[ix],stat=p&&s.batting?.[i]?.find(x=>x.id===p.id);return sum+(stat?.balls||0)},0)})</small></b></div><div class="players">${liveBatters||'<p class="foot">The opening pair is ready.</p>'}</div><div class="bowling"><small>Bowling</small><div class="player-row"><span class="player-face">${liveBowler?portrait(liveBowler):''}<b>${liveBowler?teamCode(liveBowler.country):'BWL'}</b></span><b>${liveBowler?esc(liveBowler.n):'Bowler to be selected'}</b><span>${liveBowlStat?`${liveBowlStat.wickets}/${liveBowlStat.runs} (${Math.floor(liveBowlStat.balls/6)}.${liveBowlStat.balls%6})`:'0/0 (0.0)'}</span></div></div></section><div class="match-flow"><section class="panel over-panel"><div class="section-title"><h2>Latest delivery</h2><small>Over ${eventOver+1}</small></div><div class="balls" role="group" aria-label="Deliveries in over ${eventOver+1}">${(s.overEvents?.[i]||[]).map(x=>`<i class="delivery ${x==='W'?'W':x==='Wd'?'extra':''}">${x}</i>`).join('')}${Array.from({length:Math.max(0,6-(s.overEvents?.[i]||[]).length)},()=>'<i class="delivery delivery-empty" aria-hidden="true"></i>').join('')}</div><p class="live-commentary" aria-live="polite">${esc(s.logs?.[0]||'The innings is about to begin.')}</p></section></div></div>`;
    const scorePanel=`<section class="panel"><div class="score"><div><div class="note">Innings ${i+1} · ${esc(bat)} batting</div><strong>${s.score[i]??0}/${s.wickets[i]??0}</strong><div>${Math.floor((s.inningsBalls?.[i]||0)/6)}.${(s.inningsBalls?.[i]||0)%6} overs · ${remaining}</div></div><div><b>${esc(s.team)}</b> v <b>${esc(s.opp)}</b><p class="note">${s.firstBatTeam===s.team?'You bat first':'Opponent bats first'}</p></div></div><div class="scoregrid">${inningsToShow.map(n=>`<div><span>${esc(teamAt(n))} · innings ${Math.floor(n/2)+1}</span><b>${s.score[n]===null?'—':`${s.score[n]}/${s.wickets[n]}`}</b><small>${Math.floor((s.inningsBalls?.[n]||0)/6)}.${(s.inningsBalls?.[n]||0)%6} overs · ${s.extras?.[n]||0} extras</small></div>`).join('')}</div></section>`;
    const resultCard=s.done?`<section class="panel board completed-result ${s.champion?'champion':s.result.includes('win')?'won':'loss'}"><div class="result-heading"><div><small>${esc(s.stage)} · FULL TIME</small><h2>${esc(s.champion?`${s.team} are champions!`:s.result.split(/ (?=Group points|Series: |Series result)/)[0])}</h2>${kind!=='tests'&&s.stage==='Group stage complete'?`<p class="result-margin">${s.qualified?'Through to the semi-final':'Knocked out in the group stage'} · ${s.points} points</p>`:''}<p class="result-margin">${kind==='tests'?`Series ${s.series.wins}–${s.series.losses}–${s.series.draws} · ${s.day} days played.`:`${esc(teamAt(0))} ${s.score[0]}/${s.wickets[0]} · ${esc(teamAt(1))} ${s.score[1]}/${s.wickets[1]}`}</p></div></div><div class="final-scores">${inningsToShow.filter(n=>s.score[n]!==null).map(n=>`<div class="final-score-row"><span>${esc(teamAt(n))} · innings ${Math.floor(n/2)+1}</span><b>${s.score[n]}/${s.wickets[n]}</b><small>${Math.floor((s.inningsBalls?.[n]||0)/6)}.${(s.inningsBalls?.[n]||0)%6} ov</small></div>`).join('')}</div>${pom?`<div class="result-star"><small>PLAYER OF THE MATCH</small><b>${esc(pom.name)}</b><span>${pom.runs||0} run${pom.runs===1?'':'s'}${pom.wickets?` · ${pom.wickets} wicket${pom.wickets===1?'':'s'}`:''}</span></div>`:''}<div class="match-complete-actions">${kind==='tests'&&s.seriesNext?`<button class="primary" data-series-next>Play Test ${s.round+2} of 3</button>`:''}${kind!=='tests'&&s.nextGroup?'<button class="primary" data-group-next>Play next group fixture</button>':''}${kind!=='tests'&&s.groupPlayed===3&&s.qualified&&s.round===0?'<button class="primary" data-semi-next>Play the semi-final</button>':''}${kind!=='tests'&&s.stage==='Semi-final'&&s.round===1?'<button class="primary" data-next>Play the Final</button>':''}<button class="edit" data-dashboard-open>Season dashboard</button><button class="edit" ${tournamentOver()?'data-reset':'data-restart'}>Start a new draft</button></div></section>`:'';
    const controls=s.done?'':`<section class="panel tactical"><div class="row"><h2>Match decisions</h2></div><p class="note">${isBatUs?'Choose batting intent.':'Choose your bowler and bowling pressure.'} Live advances one ball; Key Moments uses at most four saved phase checkpoints (${Math.max(0,4-(s.momentStopCount||0))} remaining).</p><div class="actions">${!isBatUs?`<label>Bowler for next over <select id="bowler"><option value="">Auto · eligible rotation</option>${eligibleBowlers.map(p=>`<option value="${p.id}" ${Number(s.bowler)===p.id?'selected':''}>${esc(p.n)}</option>`).join('')}</select></label>`:''}<select id="tactic" aria-label="Match tactic">${(isBatUs?["balanced","attack","defend"]:["balanced","pressure","contain"]).map(a=>`<option ${s.tactic===a?'selected':''} value="${a}">${a[0].toUpperCase()+a.slice(1)}</option>`).join('')}</select>${kind==='tests'?'<button class="edit" data-session>Next day / innings</button>':''}${kind==='tests'&&isBatUs?`<button class="edit" data-declare ${s.balls===0?'disabled':''}>Declare innings</button>`:''}<button class="primary" data-quick>Instant result</button></div></section>`;
    const moments=`<section class="panel"><h2>Key moments</h2><ul class="log">${s.logs.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Ready for the first ball.</li>'}</ul></section>`;
    const xiPanel=`<details class="panel"><summary>My XI · captain ${esc(s.picks.find(x=>s.captain!==null&&x.id===Number(s.captain))?.n||'not set')}</summary><p class="note">Batting positions are ordered top to tail · choose a captain for the team card.</p><label class="captain">Captain <select id="captain">${s.picks.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<option value="${p.id}" ${s.captain!==null&&Number(s.captain)===p.id?'selected':''}>${p.slot}. ${esc(p.n)} · ${esc(p.role)}</option>`).join('')}</select></label></details>`;
    const historyPanel=s.history?.length?`<details class="panel"><summary>Completed match record · ${s.history.length}</summary>${s.history.map(h=>`<p><b>${esc(h.stage)}</b> vs ${esc(h.opponent)} · ${esc(h.result)} · ${h.score.filter(x=>x!==null).join('–')}</p>`).join('')}</details>`:"";
    const currentRunRate=s.balls?(6*(s.score[i]||0)/s.balls).toFixed(2):'0.00';
    const scoreboard=`<section class="panel board match-board"><div class="live-score"><div class="score-teams"><div><small>${s.firstBatTeam===bat?'Batting first':'Batting'}</small><b>${esc(bat)}</b>${bat===s.team?'<span class="your-franchise">Your XI</span>':''}</div><span class="score-versus" aria-hidden="true">v</span><div><small>${target!==null?'Target':'Opposition'}</small><b>${esc(bat===s.team?s.opp:s.team)}${target!==null?` · ${target-1}`:''}</b></div></div><div class="scoreline"><strong>${s.score[i]??0}/${s.wickets[i]??0}</strong><span>${Math.floor((s.inningsBalls?.[i]||0)/6)}.${(s.inningsBalls?.[i]||0)%6} ov</span></div><p class="score-rates">${required!==null?`Need ${required} from ${ballsLeft} balls · RRR ${ballsLeft?(required*6/ballsLeft).toFixed(2):'–'}`:`Current run rate · ${currentRunRate}`}</p><div class="score-status">${esc(s.stage)} · ${esc(remaining)} · ${phase(Math.floor(s.balls/6))}</div><div class="actions"><button class="primary" data-play aria-pressed="${playing}">${playing?"Pause":"Play"}</button><button class="edit" data-speed aria-label="Playback speed ${playbackSpeed}×">${playbackSpeed}×</button><button class="edit" data-ball>Next ball</button><button class="edit" data-over>Next over</button><button class="edit" data-moment>Key moment</button></div></div></section>`;
    app.innerHTML=`${s.done?resultCard:scoreboard+liveCard+controls}${moments}${xiPanel}${historyPanel}${groupTable}${opponentCard}<details class="panel"><summary>Full scorecards</summary>${scorecards}</details>`;
    [...(app.querySelectorAll?.("details") || [])].forEach((node, index) => { node.open = !!expanded[index]; });
    if (focusTarget) app.querySelector?.(focusTarget)?.focus?.({preventScroll:true});
  }
  app.addEventListener("click", (e) => {
    const team = e.target.closest("[data-team]");
    if (team) {
      newState(team.dataset.team);
      return;
    }
    const pick=e.target.closest("[data-pick]");
    if(pick){pendingPick=Number(pick.dataset.pick);const player=pool().find(p=>p.id===pendingPick),missing=Array.from({length:11},(_,i)=>i+1).filter(n=>!s.picks.some(p=>p.slot===n));if(typeof document.createElement!=="function"){takePick(pendingPick,missing[0]||1);return;}const data=typeof window!=="undefined"?window.cricketPortraits:null,item=data?.international?.[player.n],dlg=document.createElement("dialog");dlg.id="pickModal";dlg.innerHTML=`<div class="row"><h2>Choose batting position</h2><button type="button" class="close" data-pick-cancel aria-label="Close">×</button></div><div class="pick-profile">${playerKit(player)}<div><span class="role">${esc(player.role)} · ${esc(player.country)}</span><h3 class="name">${esc(player.n)}</h3><p class="muted">Overall rating <b>${player.rating}</b>${item?` · <a href="${item.source}" target="_blank" rel="noopener noreferrer">Photo source</a>`:""}</p></div></div><p class="muted">Tap an open batting position to confirm this player.</p><div class="slots" aria-label="Open batting positions">${missing.map(n=>`<button type="button" class="slot empty" data-slot-confirm="${n}"><span class="num">${n}</span>${n===1?'Opening batter':n===2?'Opening batter':`Batting position ${n}`}<span aria-hidden="true"> →</span></button>`).join("")}</div>`;dlg.addEventListener("cancel",()=>{pendingPick=null;dlg.remove()});app.append(dlg);dlg.showModal();return;}
    if(e.target.closest("[data-pick-cancel]")){document.querySelector("#pickModal")?.remove();pendingPick=null;return;}
    const slotPick=e.target.closest("[data-slot-confirm]");if(slotPick&&pendingPick!==null){const id=pendingPick,slot=slotPick.dataset.slotConfirm;document.querySelector("#pickModal")?.remove();pendingPick=null;takePick(id,slot);return;}
    if(e.target.closest("[data-redraw]")){redraw();return;}
    if(e.target.closest("[data-rating-toggle]")){s.showRatings=s.showRatings===false;save();render();return;}
    if(e.target.closest("[data-start]")){if(s.picks.length===11&&s.picks.some(p=>p.role==="WK")&&s.picks.filter(p=>["BWL","AR"].includes(p.role)).length>=5){s.draftReady=true;beginMatch();toTop();}return;}
    if(e.target.closest("[data-live]")){s.dashboard=false;s.playMode="live";playing=true;save();render();toTop();schedulePlayback();return;}
    if(e.target.closest("[data-moments]")){stopPlayback();s.dashboard=false;s.playMode="moments";save();moment();toTop();return;}
    if(e.target.closest("[data-instant]")){stopPlayback();s.dashboard=false;s.playMode="instant";quickComplete();toTop();return;}
    if(e.target.closest("[data-play]")){playing=!playing;render();schedulePlayback();return;}
    if(e.target.closest("[data-speed]")){playbackSpeed=playbackSpeed===1?2:playbackSpeed===2?4:1;render();schedulePlayback();return;}
    if (e.target.closest("[data-ball]")) {stopPlayback();ball(s.tactic);}
    if (e.target.closest("[data-over]")) {stopPlayback();over();}
    if (e.target.closest("[data-moment]")) {stopPlayback();moment();}
    if (e.target.closest("[data-session]")) session();
    if (e.target.closest("[data-quick]")) quickComplete();
    if (e.target.closest("[data-declare]")) declare();
    if (e.target.closest("[data-next]")) {if(kind==="tests")s.round++;beginMatch();}
    if (e.target.closest("[data-series-next]")) {s.round++;beginMatch();}
    if (e.target.closest("[data-group-next]")) beginMatch();
    if (e.target.closest("[data-semi-next]")) beginMatch();
    if(e.target.closest("[data-dashboard-open]")){stopPlayback();s.dashboard=true;s.dashboardTab="Season";save();render();return;}
    const dashboardTab=e.target.closest("[data-dashboard-tab]");if(dashboardTab){stopPlayback();s.dashboardTab=dashboardTab.dataset.dashboardTab;save();render();return;}
    if(e.target.closest("[data-resume]")){stopPlayback();s.dashboard=false;save();render();return;}
    if(e.target.closest("[data-restart]")){confirmRestart();return;}
    if(e.target.closest("[data-restart-cancel]")){document.querySelector("#restartModal")?.remove();return;}
    if (e.target.closest("[data-reset]")) {
      stopPlayback(); s = null;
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
  document.getElementById?.("matchSeason")?.addEventListener("click",()=>{if(!s)return;stopPlayback();s.dashboard=true;s.dashboardTab="Season";save();render();});
  app.addEventListener("focusin", (event) => {
    if (event.target?.matches?.("#tactic, #bowler")) stopPlayback();
  });
  document.addEventListener?.("visibilitychange", () => { if (document.hidden) stopPlayback(); });
  if (typeof window !== "undefined") window.addEventListener("pagehide", stopPlayback);
  render();
})();
