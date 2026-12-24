(() => {
  const E = CricketEngine, Grounds = CricketGrounds, D = SA20P1;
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
  // Anonymous counts (stats.js). Never allowed to affect the game.
  const stats = fn => { try { const S = typeof window !== "undefined" && window.CricketStats; if (S) fn(S); } catch {} };
  const track = (name, props) => stats(S => S.track(name, props));
  let poolCache = null, poolTeam = null;
  let s = load();
  // What is on show in the draft. Not saved: a reload starts at the first card.
  let view = { id: null, slot: null, flip: true };
  let touching = false;
  // The two bowlers ticked in an unanswered T20 call. Not saved.
  let savers = [];
  // When a call came up, so a tap meant for the button it replaced does not answer it.
  let callKey = "", callAtMs = 0;
  let playbackTimer = null, playbackSpeed = kind === "t20" ? 1 : 2, playing = false;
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
    if (s) s.at = Date.now();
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
    if (!playing || s.done || s.dashboard || document.hidden || typeof setTimeout !== "function" || dueCall()) return;
    playbackTimer = setTimeout(() => {
      playbackTimer = null;
      if (!playing || s.done || s.dashboard || document.hidden) return;
      // Redrawing between press and release would swallow the tap.
      if (touching) { schedulePlayback(); return; }
      ball(s.tactic, false, true);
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
      seed: Math.floor(Math.random() * 2147483647),
      v: 3,
      draftSeed: Math.floor(Math.random() * 2147483647),
      draft: freshDraft(),
    };
    makeOffers();
    track("country",{team:name}); track("draft_start");
    s.groupOpps=teams.filter(t=>t!==name).sort(()=>rnd()-.5).slice(0,3);
    s.table=Object.fromEntries([name,...s.groupOpps].map(t=>[t,{team:t,p:0,w:0,d:0,l:0,pts:0,rf:0,bf:0,ra:0,ba:0}]));
    s.others=[];
    save();
    render();
  }
  const quota = () => limit * 6;
  // Adds a finished limited-overs match to the group table. A side bowled out counts as using all its overs.
  function tally(a, b, win, [ra, wa, ba], [rb, wb, bb]) {
    const used = (w, n) => (w >= 10 ? quota() : n);
    for (const [me, them, r, n, r2, n2] of [[a, b, ra, used(wa, ba), rb, used(wb, bb)], [b, a, rb, used(wb, bb), ra, used(wa, ba)]]) {
      const x = s.table[me]; if (!x) continue;
      x.p++; if (win === me) { x.w++; x.pts += 2; } else if (win === "Tie") { x.d++; x.pts++; } else x.l++;
      if (x.bf !== undefined) { x.rf += r; x.bf += n; x.ra += r2; x.ba += n2; }
    }
  }
  const nrr = (x) => (x.bf && x.ba ? 6 * (x.rf / x.bf - x.ra / x.ba) : 0);
  const ranked = (table) => Object.values(table || {}).sort((a, b) => b.pts - a.pts || b.w - a.w || nrr(b) - nrr(a));
  // Repeats until somebody wins, as in real knock-outs. The side that batted second goes first.
  function superOver(first, second, pitch) {
    if (first.length < 3 || second.length < 3) return [1, 0];
    for (let n = 0; n < 8; n++) {
      const b = E.innings(kind, { bats: second, bowls: first, pitch, rnd, superOver: true }), a = E.innings(kind, { bats: first, bowls: second, pitch, rnd, superOver: true, target: b.runs + 1 });
      if (a.runs !== b.runs) return [a.runs, b.runs];
    }
    return [1, 0];
  }
  // Another match of the tournament, played ball by ball by the same rules at a real ground of the host.
  function otherMatch(a, b, stage) {
    const hosts = Grounds.hosts(kind);
    s.host ??= hosts[Math.floor(rnd() * hosts.length)];
    const place = Grounds.choose(kind, s.host, s.grounds || [], false, rnd()), pitch = { ...place, edge: 0, spin: 0, pace: 0 };
    const [x, y] = (rnd() < 0.5) === (rnd() < place.batFirst) ? [a, b] : [b, a], X = nationalXI(x), Y = nationalXI(y);
    const one = E.innings(kind, { bats: X, bowls: Y, pitch, rnd }), two = E.innings(kind, { bats: Y, bowls: X, pitch, rnd, target: one.runs + 1 });
    let win = one.runs > two.runs ? x : one.runs < two.runs ? y : "Tie", by = win === x ? `by ${one.runs - two.runs} runs` : `by ${10 - two.wickets} wickets`;
    if (win === "Tie" && (kind === "t20" || stage !== "group")) { const [p, q] = superOver(X, Y, pitch); win = p > q ? x : y; by = "in a Super Over"; }
    (s.others ||= []).push({ stage, text: win === "Tie" ? `${x} and ${y} tied.` : `${win} beat ${win === x ? y : x} ${by}.`.replace(/\b1 (run|wicket)s\b/, "1 $1") });
    return { x, y, win, one: [one.runs, one.wickets, one.balls], two: [two.runs, two.wickets, two.balls] };
  }
  // The other group plays its three rounds, and its best two meet the best two of yours.
  function semiOpponent(group) {
    const table = Object.fromEntries(group.map((t) => [t, { team: t, p: 0, w: 0, d: 0, l: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0 }])), mine = s.table, others = s.others;
    s.table = table;
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const m = otherMatch(group[a], group[b], "group"); tally(m.x, m.y, m.win, m.one, m.two); }
    s.table = mine; s.others = others || [];
    const theirs = ranked(table).map((x) => x.team), ours = ranked(mine).map((x) => x.team), top = ours[0] === s.team;
    s.otherSemi = [top ? ours[1] : ours[0], theirs[top ? 0 : 1]];
    return theirs[top ? 1 : 0];
  }
  function otherFinalist() {
    // A season saved before the other semi-final was played has no pair yet.
    const pair = s.otherSemi || teams.filter((t) => t !== s.team && t !== s.opp).sort(() => rnd() - 0.5).slice(0, 2);
    return otherMatch(pair[0], pair[1], "semi").win;
  }
  function rnd() {
    const step = E.next(s.seed || 0);
    s.seed = step.state;
    return step.value;
  }
  // Trophies outlive the save they were won in, so the home screen can show them.
  function bankTrophy() {
    if (!s || s.banked || !(s.champion || kind === "tests" && s.done && !s.seriesNext && s.series.wins > s.series.losses && s.series.wins + s.series.losses + s.series.draws === 3)) return;
    s.banked = true;
    try {
      const won = JSON.parse(localStorage.getItem("cricket-trophies")) || {};
      won[kind] = (Number(won[kind]) || 0) + 1;
      localStorage.setItem("cricket-trophies", JSON.stringify(won));
    } catch {}
  }
  function freshDraft() { return { seen: {}, cooldowns: {}, discarded: [], rerollIndex: 0, theme: null, event: null, heldId: null, info: null }; }
  // Saves from before the shared engine used other player records. Keep the team and
  // tournament, match players by name and replay only the match that was in progress.
  function migrate() {
    if (!s || s.v === 3) return;
    // Version 3 brought real career records. A season under way keeps its team; an unfinished draft starts again.
    if (s.v === 2) { s.v = 3; if (!s.draftReady) newState(s.team); return; }
    s.v = 3; s.draftSeed ??= s.seed || 1; s.draft ??= freshDraft();
    if (!s.picks.length) return;
    if (!s.draftReady) { newState(s.team); return; }
    const captain = s.picks.find(p => p.id === Number(s.captain))?.n;
    s.picks = s.picks.map(old => ({ ...(pool().find(p => p.n === old.n) || old), slot: old.slot }));
    s.captain = (s.picks.find(p => p.n === captain) || s.picks[0]).id;
    if (!s.done) beginMatch(); else save();
  }
  function beginMatch() {
    s.dashboard=true;s.dashboardTab="Season";
    if (kind !== "tests" && s.stage !== "Final" && s.stage !== "Semi-final" && s.groupPlayed < 3) {
      s.opp=s.groupOpps[s.groupPlayed];
      s.stage=`Group fixture ${s.groupPlayed+1} of 3`;
    } else if(kind!=="tests" && s.groupPlayed>=3 && s.qualified && s.round===0){const outsiders=teams.filter(t=>t!==s.team&&!s.groupOpps.includes(t));s.opp=semiOpponent(outsiders);
    } else if (kind !== "tests" && s.round === 1) {
      s.opp = otherFinalist();
    }
    if(kind === "tests") s.stage=`Test ${s.round+1} of 3`;
    else if(s.round===0 && s.groupPlayed>=3 && s.qualified) s.stage="Semi-final";
    else if(s.round===1) s.stage="Final";
    const final=kind!=="tests"&&s.stage==="Final",hosts=Grounds.hosts(kind);
    // One country hosts the whole tournament. A Test series is played in one of the two countries.
    s.host??=kind==="tests"?(rnd()<.5?s.team:s.opp):hosts[Math.floor(rnd()*hosts.length)];
    s.grounds??=[];
    const place=Grounds.choose(kind,s.host,s.grounds,final,rnd());
    s.ground=place.key;s.grounds.push(place.key);s.pitch=null;
    s.dayEnds=kind==="tests"?E.testDays(place.country,rnd):null;s.itch=[0,0,0];s.declared=[];s.news=null;
    s.tossWon = rnd() < .5;
    // Captains bat first as often as they really do at this ground.
    s.firstBatTeam = s.tossWon === (rnd() < place.batFirst) ? s.team : s.opp;
    s.order = [null, null, null, null]; s.nextIn = null; s.freeHit = false;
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
    s.tactic="balanced";s.bowler=null;s.momentStopCount=0;s.calls={};savers=[];
    s.done = false;s.superOver=null;s.followOn=false;s.askFollow=false;
    save();
    render();
  }
  // Players come from players.js. "Local" means from the user's nation; the draft
  // rules shared with SA20 then allow at most four guests from other countries.
  function pool() {
    if (!poolCache || poolTeam !== s?.team) {
      poolTeam = s?.team;
      poolCache = CricketPlayers.build(kind).map(p => ({ ...p, local: p.country === poolTeam }));
    }
    return poolCache;
  }
  // A match saved before real grounds came keeps the made-up pitch it started on.
  function groundOf() { return s?.ground ? Grounds.get(kind, s.ground) : null; }
  function pitchOf() {
    const g = groundOf();
    if (g) return { ...g, edge: 0, spin: 0, pace: 0, label: g.name, note: Grounds.describe(g).text + "." };
    return E.PITCHES.find(x => x.key === s.pitch) || E.PITCHES[1];
  }
  function lineup(i) {
    const xi = (teamAt(i) === s.team ? s.picks : s.oppXI || []).slice().sort((a, b) => a.slot - b.slot), order = s.order?.[i];
    return order ? order.map(id => xi.find(p => p.id === id)).filter(Boolean) : xi;
  }
  function targetFor(i) {
    if (kind === "tests") return i === 3 ? Math.max(0, (s.score[i] || 0) - leadOf(teamAt(i))) + 1 : null;
    return i === 1 ? (s.score[0] || 0) + 1 : null;
  }
  function portrait(p){const data=typeof window!=="undefined"?window.cricketPortraits:null,item=data?.international?.[p.n];return item?`<img class="localPhoto" src="${item.url}" alt="${esc(p.n)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
  const kits={"South Africa":["#0b6b45","#f2c230"],India:["#1769aa","#ffb066"],Australia:["#c99700","#0b3d2a"],England:["#173b74","#ff8a80"],"New Zealand":["#1c2226","#ffffff"],Pakistan:["#0f6b3c","#f4e9b0"],"Sri Lanka":["#1d4f9c","#f5c52b"],"West Indies":["#7a1f35","#f5c52b"]};
  // Opponents always pick their best side.
  function reserve(country,role,n){return {id:-n,n:`${country} reserve ${n}`,country,role,ov:58,rating:58,bat:role==="BWL"?25:64,bwl:role==="BWL"?66:null,power:55,eco:role==="BWL"?66:null,field:60,style:role==="BWL"?"Right arm fast":null,tags:"",phase:[[0,0],[0,0],[0,0]],local:false};}
  function nationalXI(country){
    const drafted=new Set((s?.picks||[]).map(p=>p.n));
    const squad=pool().filter(p=>p.country===country&&!drafted.has(p.n)).sort((a,b)=>b.ov-a.ov);
    const chosen=[],take=(roles,count)=>{for(const p of squad){if(count<1)break;if(roles.includes(p.role)&&!chosen.includes(p)){chosen.push(p);count--;}}};
    take(["WK"],1);take(["AR"],2);take(["BWL"],4);take(["BAT"],4);
    take(["BAT","AR","BWL"],11-chosen.length);
    take(["WK"],11-chosen.length);
    // Only reachable from old saves, where one nation could be drafted empty.
    let n=0;
    if(!chosen.some(p=>p.role==="WK")){if(chosen.length===11)chosen.splice(chosen.findLastIndex(p=>p.role==="BAT"),1);chosen.push(reserve(country,"WK",++n));}
    while(chosen.length<11)chosen.push(reserve(country,chosen.filter(E.canBowl).length<5?"BWL":"BAT",++n));
    while(chosen.filter(E.canBowl).length<5&&chosen.some(p=>p.role==="BAT"))chosen.splice(chosen.findLastIndex(p=>p.role==="BAT"),1,reserve(country,"BWL",++n));
    const order={BAT:0,WK:1,AR:2,BWL:3};
    return chosen.sort((a,b)=>order[a.role]-order[b.role]||b.bat-a.bat).map((p,slot)=>({...p,slot:slot+1}));
  }
  function makeOffers(heldId = null) {
    if (!s || s.picks.length >= 11) return;
    const d = s.draft ||= freshDraft(), players = pool(), picked = s.picks.map(p => p.id);
    const ask = (extra) => { try { return D.offer({ pool: players, seed: s.draftSeed, round: s.picks.length + 1, picked, mode: "practice", rules: {}, state: { seen: d.seen, cooldowns: d.cooldowns }, discarded: d.discarded, theme: d.theme || undefined, event: d.event || undefined, rerollIndex: d.rerollIndex, left: s.rerolls, ...extra }); } catch { return { error: true }; } };
    const usable = (o) => o && !o.error && o.cards?.length === 5 && o.cards.every(c => c.kind === "player");
    let o = ask(heldId === null ? {} : { held: { kind: "player", id: heldId } });
    if (o?.event?.key === "mystery") o = ask({ theme: "wildcard", event: "power" });
    if (!usable(o)) o = ask({ theme: "open", event: undefined, discarded: [], state: { seen: {}, cooldowns: {} } });
    if (usable(o)) {
      d.theme = o.theme; d.event = o.event?.key || null;
      d.info = roundInfo(o.themeInfo, o.event); d.hidden = !!o.hidden;
      s.offers = o.cards.map(c => players.find(p => p.id === c.id));
    } else {
      const legal = players.filter(p => D.completionPossible(players, [...s.picks, p], {}));
      d.theme = "open"; d.event = null; d.hidden = false; d.info = roundInfo(D.themeInfo("open"), null); s.offers = [];
      while (s.offers.length < 5 && legal.length) s.offers.push(legal.splice(Math.floor(rnd() * legal.length), 1)[0]);
    }
    for (const p of s.offers) d.seen[p.id] = 1;
    d.heldId = null;
  }
  function roundInfo(theme, event) {
    const own = {
      open: ["Open round", "A mixed hand. Weigh quality against what your side still needs."],
      local: ["Home heroes", `Only ${s.team} players this round.`],
      gems: ["Hidden gems", "Modest overall ratings, but each has one outstanding skill."],
      tough: ["Tough choices", "The best player here may not be the one you need."],
      specialists: ["Specialists", "Finishers, new-ball bowlers, spinners and anchors."],
      marquee: ["Marquee signing", "Five stars. Build your side around one of them."],
      final: ["Final signing", "One pick left to complete your side."],
    }[theme.key] || [theme.label, theme.short];
    const events = { local: ["Home showcase", `Every player is from ${s.team}.`], overseas: ["Guest showcase", "Every player is a guest from another country."], power: ["Power hitters", "Big hitters only."], hunters: ["Wicket hunters", "Strong bowlers only."], hidden: ["Blackout round", "Ratings are hidden. Trust your cricket knowledge."], noration: ["Premium round", "Star players or better, but no redraw this round."] };
    const wild = event && (events[event.key] || [event.label, event.rule]);
    return { key: theme.key, tone: event?.tone || theme.key, icon: theme.key === "local" ? "⌂" : theme.icon, label: wild ? wild[0] : own[0], text: wild ? wild[1] : own[1], wild: !!wild };
  }
  function roster() { return Array.from({ length: 11 }, (_, i) => s.picks.find(p => p.slot === i + 1) || null); }
  function validPick(p, slot) { return D.slotsFor(pool(), roster(), p, {}).includes(slot - 1); }
  function guests() { return s.picks.filter(p => p.country !== s.team).length; }
  // The places around where they usually batted. The tags are from saves made before the real records.
  function preferred(p) { if (p.usual) return [Math.max(1, p.usual - 1), Math.min(11, p.usual + 1)]; return p.role === "BWL" ? [8, 11] : /D/.test(p.tags || "") && !/O|A/.test(p.tags) ? [5, 7] : p.role === "AR" ? [5, 7] : /O/.test(p.tags || "") ? [1, 2] : [3, 5]; }
  function openSlots() { return roster().map((x, i) => x ? 0 : i + 1).filter(Boolean); }
  function shown() { return s.offers.find(p => p.id === view.id) || s.offers[0]; }
  function shownSlot(p) { return view.slot && openSlots().includes(view.slot) ? view.slot : bestSlot(p); }
  function bestSlot(p) {
    const open = openSlots(), [from, to] = preferred(p);
    const distance = (n) => n < from ? from - n : n > to ? n - to : 0;
    return open.sort((a, b) => distance(a) - distance(b) || a - b)[0];
  }
  function takePick(id, slot) {
    const p = s.offers.find(x => x.id === Number(id));
    if (!p || !validPick(p, Number(slot))) return;
    s.picks.push({ ...p, slot: Number(slot) });
    track("pick",{player:p.n,tier:D.tierOf(p).key,pick:s.picks.length,slot:Number(slot)});
    if (s.picks.length === 11) track("draft_complete");
    Object.assign(s.draft, { theme: null, event: null, discarded: [], rerollIndex: 0, heldId: null, hidden: false });
    if (s.picks.length < 11) makeOffers(); else { s.offers = []; s.captain ??= s.picks.slice().sort((a, b) => a.slot - b.slot)[0].id; }
    view = { id: null, slot: null, flip: true };
    save(); render(); toTop();
  }
  function redraw(hold = false) {
    const d = s?.draft, held = hold ? s.offers.find(p => p.id === d.heldId) : null, cost = held ? 2 : 1;
    if (!s || s.draftReady || s.picks.length >= 11 || s.rerolls < cost || hold && !held || d.event === "noration") return;
    for (const p of s.offers) if (p !== held) { if (!d.discarded.includes(p.id)) d.discarded.push(p.id); d.cooldowns[p.id] = s.picks.length + 1 + D.CONFIG.cooldownRounds; }
    s.rerolls -= cost; d.rerollIndex++;
    track("reroll",{hold:!!held,left:s.rerolls});
    makeOffers(held ? held.id : null); view = { id: null, slot: null, flip: true }; save(); render();
  }
  function moveSlot(slot, by) {
    if (s.score.some(x => x !== null)) return;
    const a = s.picks.find(p => p.slot === slot), b = s.picks.find(p => p.slot === slot + by);
    if (!a || !b) return;
    [a.slot, b.slot] = [b.slot, a.slot]; save(); render();
  }
  const roleName={WK:"Wicketkeeper",AR:"All-rounder",BWL:"Bowler",BAT:"Batter"};
  const art=typeof CricketAvatar!=="undefined"?CricketAvatar:null;
  function photoOf(p){return typeof window!=="undefined"?window.cricketPortraits?.international?.[p.n]||null:null}
  function picture(p,mood="still"){return art?art.picture(p,photoOf(p),{mood,whites:kind==="tests"}):""}
  function look(p){const t=s.showRatings===false||s.draft?.hidden?null:D.tierOf(p).key;return !t?["hidden","Mystery"]:t==="icon"?["legend","Legend"]:t==="elite"||t==="star"?["star","Star"]:["pro","Pro"]}
  function surname(p){return p.n.match(/ ((?:de|du) .+)$/i)?.[1]||p.n.split(" ").at(-1)}
  function pictureSwitch(){return art?`<div class="dx-switch" role="group" aria-label="Player pictures">${[["cartoon","Cartoon"],["photos","Photos"]].map(([k,t])=>`<button type="button" data-pictures="${k}" aria-pressed="${art.mode()===k}">${t}</button>`).join("")}</div>`:""}
  const whole=n=>Math.round(n).toLocaleString("en-US");
  // The player's real record in this format, in one line.
  function record(p){
    const c=p.career;if(!c)return "";
    const runs=`${whole(c.runs)} runs${c.average?` at ${c.average.toFixed(1)}`:""}`,wickets=`${c.wickets} ${p.role==="AR"?"wkts":"wickets"}${c.bowlingAverage?` at ${c.bowlingAverage.toFixed(1)}`:""}`;
    const parts=p.role==="AR"?[runs,wickets]:p.role==="BWL"?[wickets,`${c.economy.toFixed(1)} an over`]:[runs,kind==="tests"?`${c.hundreds} hundred${c.hundreds===1?"":"s"}`:`strike rate ${Math.round(c.strikeRate)}`];
    return parts.join(" · ");
  }
  function played(p){const c=p.career;if(!c)return "";if(kind==="t20"){const league=c.matches-(c.internationals||c.matches);return `${c.internationals||c.matches} T20I${c.internationals===1?"":"s"}${league?` + ${league} league`:""}`}return `${c.matches} ${kind==="odi"?"ODIs":"Tests"}, ${c.from===c.to?c.from:`${c.from}–${c.to}`}`}
  function bigCard(p){
    const [tier,label]=look(p),hidden=tier==="hidden",photo=art?.mode()==="photos"&&photoOf(p),traits=hidden?[]:D.traitsOf(p).map(t=>t.label).filter(t=>!/all-rounder/i.test(t)).slice(0,1);
    const stats=[["BAT",p.bat],...(p.bwl===null?[["PWR",p.power]]:[["BWL",p.bwl],["ECO",p.eco]])];
    return `<article class="dx-card${view.flip?" dx-flip":""}" data-tier="${tier}"><div class="dx-front"><div class="dx-art${photo?" dx-has-photo":""}">${picture(p,"idle")}<span class="dx-ov"><b>${hidden?"?":p.ov}</b>${teamCode(p.country)}</span><span class="dx-tier">${label}</span>${photo?.source?`<a class="dx-credit" href="${esc(photo.source)}" target="_blank" rel="noopener noreferrer">Photo credit</a>`:""}</div><div class="dx-info"><h2>${esc(p.n)}</h2><p class="dx-stats">${hidden?"Ratings hidden":stats.map(([k,v])=>`<span>${k} <b>${v}</b></span>`).join("")}</p><p class="dx-note">${esc([roleName[p.role],...(hidden?[]:[played(p)||traits[0]||""])].filter(Boolean).join(" · "))}</p>${hidden||!p.career?"":`<p class="dx-real">${esc(record(p))}</p>${p.role!=="BWL"&&p.career.spinRate?`<p class="dx-note dx-vs">Strike rate v spin ${Math.round(p.career.spinRate)} · v pace ${Math.round(p.career.paceRate)}</p>`:""}`}</div></div><div class="dx-back" aria-hidden="true"><i></i></div></article>`;
  }
  function draftHTML() {
    if(s.picks.length===11)return readyHTML();
    const p=shown(),slot=shownSlot(p),open=openSlots(),d=s.draft||{},info=d.info,locked=d.event==="noration",picked=s.picks,[tier]=look(p),bowl=picked.filter(E.canBowl).length,best=bestSlot(p);
    return `<section class="dx dx-draft" data-tier="${tier}"><div class="dx-rays" aria-hidden="true"></div><div class="dx-top"><h1>Pick ${picked.length+1} of 11</h1>${pictureSwitch()}<button type="button" class="dx-menu" data-menu aria-label="Menu"><i></i></button></div>
<div class="dx-stage">${info?`<p class="dx-round"><b>${esc(info.label)}</b> ${esc(info.text)}</p>`:""}${bigCard(p)}<div class="dx-hand" role="group" aria-label="Players in this round">${s.offers.map(x=>{const [t]=look(x);return `<button type="button" data-show="${x.id}" data-tier="${t}" aria-pressed="${x===p}" aria-label="${esc(x.n)}, ${esc(roleName[x.role])}${t==="hidden"?"":`, rated ${x.ov}`}"><b>${t==="hidden"?"?":x.ov}</b><span>${esc(surname(x))}</span><small>${x.role}</small></button>`}).join("")}</div></div>
<div class="dx-side"><div class="dx-xi"><div class="dx-counts"><b>${esc(s.team)}</b><span>Guests ${guests()}/4</span><span>Keeper ${picked.some(x=>x.role==="WK")?"✓":"0/1"}</span><span>Bowlers ${bowl}/5</span></div><ol>${roster().map((x,i)=>x?`<li class="on" title="${esc(x.n)}"><i>${i+1}</i><span class="dx-face">${picture(x)}</span><em>${esc(x.n)}</em><small>${x.role}</small></li>`:`<li class="${i+1===slot?"next":""}"><i>${i+1}</i><em>${i+1===slot?esc(p.n):"Open"}</em></li>`).join("")}</ol></div>
<div class="dx-tools"><div class="dx-slot"><button type="button" data-slot-by="-1" aria-label="Bat higher" ${open[0]===slot?"disabled":""}>−</button><span>Bats at <b>${slot}</b><small>${slot===best?"Best open spot":p.local?"":"Guest player"}</small></span><button type="button" data-slot-by="1" aria-label="Bat lower" ${open.at(-1)===slot?"disabled":""}>+</button></div><button type="button" class="dx-redraw" data-redraw-open ${s.rerolls<1||locked?"disabled":""}>Redraw<small>${locked?"Not this round":`${s.rerolls} left`}</small></button></div>
<button type="button" class="dx-go" data-pick="${p.id}">Add to my XI</button></div></section>`;
  }
  function readyHTML(){
    const picked=roster(),legal=picked.some(p=>p.role==="WK")&&picked.filter(E.canBowl).length>=5,a=D.teamAnalysis(picked),rated=s.showRatings!==false;
    return `<section class="dx dx-ready"><div class="dx-top"><h1>Your XI is ready</h1>${pictureSwitch()}<button type="button" class="dx-menu" data-menu aria-label="Menu"><i></i></button></div><div class="dx-verdict"><h2>${esc(a.identity)}</h2><p><b>Strengths:</b> ${esc(a.strengths.join(", ")||"An even side")}</p><p><b>Watch:</b> ${esc(a.concerns.join(", ")||"No clear weakness")}</p><label>Captain <select id="captain">${picked.map(p=>`<option value="${p.id}" ${Number(s.captain)===p.id?"selected":""}>${esc(p.n)}</option>`).join("")}</select></label></div>
<ol class="dx-list">${picked.map((p,j)=>`<li><i>${j+1}</i><span class="dx-face">${picture(p)}</span><span class="dx-who"><b>${esc(p.n)}</b><small>${esc(roleName[p.role])}${p.country===s.team?"":` · ${teamCode(p.country)} guest`}</small></span>${rated?`<strong>${p.ov}</strong>`:""}<button type="button" data-move="${j+1},-1" aria-label="Move ${esc(p.n)} up" ${j?"":"disabled"}>▲</button><button type="button" data-move="${j+1},1" aria-label="Move ${esc(p.n)} down" ${j<10?"":"disabled"}>▼</button></li>`).join("")}</ol>${legal?`<div class="dx-foot"><button type="button" class="dx-go" data-start>Start the ${kind==="tests"?"series":"tournament"}</button></div>`:""}</section>`;
  }
  function countryHTML(){
    const stars=CricketPlayers.build(kind);
    return `<section class="dx dx-country"><div class="dx-top"><a class="dx-back-link" href="/cricket/">‹ Games</a></div><h1>${esc(fmt)}</h1><p class="dx-lead">Pick your country, then draft your XI. ${kind==="tests"?"Win a series of three Tests.":"Three group matches, a semi-final and the final."}</p><div class="dx-nations">${teams.map(t=>`<button type="button" data-team="${t}" style="--kit:${kits[t][0]}"><span aria-hidden="true">${art?art.cartoon(stars.find(p=>p.country===t),{mood:"idle",whites:kind==="tests"}):""}</span><b>${t}</b></button>`).join("")}</div></section>`;
  }
  function openDialog(id,html){
    const dlg=document.createElement("dialog");dlg.id=id;dlg.className="dx-dialog";dlg.innerHTML=html;
    dlg.addEventListener("cancel",()=>dlg.remove());app.append(dlg);dlg.showModal();
  }
  function closeDialog(){document.querySelector(".dx-dialog")?.remove?.()}
  function menuDialog(){track("menu");const season=!!(s.draftReady&&s.dashboard);openDialog("draftMenu",`<h2>Menu</h2><button type="button" data-rating-toggle>${s.showRatings===false?"Show ratings":"Hide ratings"}</button><button type="button" data-restart>Start again</button><a href="/cricket/">All cricket games</a><button type="button" data-how-rated>How ratings work</button><a href="/cricket/privacy/">Privacy and counting</a><p class="dx-offline" data-offline role="status">${globalThis.CricketOffline?.text()||""}</p><button type="button" class="dx-close" data-close>Back to the ${season?"season":"draft"}</button>`)}
  function ratingsDialog(){closeDialog();const t20=kind==="t20",f=kind==="odi"?"one-day internationals":"Test matches";openDialog("ratingsInfo",`<h2>How ratings work</h2><p>${t20?"Every rating is worked out from real T20 records: internationals, plus the IPL and other main leagues. Only players who played a T20 international are here.":`Every rating is worked out from real career records in ${f}. A player needs at least five matches in the format to be in this game.`}</p><p><b>Batting</b> compares runs per dismissal${kind==="tests"?"":" and scoring speed"} with what was normal in those years${t20?" and that league":""}, for that place in the order.</p><p><b>Bowling</b> does the same with runs conceded and wickets.</p>${t20?"<p>Runs in an easier league count for less. How much less is measured from players who played in both.</p>":""}<p><b>Power</b> is scoring speed and sixes. <b>Economy</b> is runs conceded an over.</p><p><b>Match-ups</b> are real too: how fast each batter scores against spin and pace, and how each kind of bowling does against left- and right-handers.</p><p><b>Settling in:</b> new batters start slowly${kind==="tests"?" and get out more often":""}, as they really do. The bar under a batter fills up until they are set, after about ${E.SET_AFTER[kind]} balls.</p><p><b>Scores</b> are tuned to real matches between these eight countries since 2015${kind==="tests"?". The pitch wears too: in the last innings, spinners take wickets about 38% more often than at the start, and fast bowlers about 14% more":""}.</p><p><b>Grounds</b> play as they really do. Scoring speed, and the help for spin and pace, come from ball-by-ball records at each one${t20?", leagues included":""}, compared with what is normal for the teams and years. Grounds with only a few matches are left out.</p>${kind==="tests"?"<p><b>Rain and declarations</b> follow real Tests too: how often it rains in each country, and when captains really declare.</p>":""}<p>Short careers are pulled towards an ordinary record, because a few good games prove less. Keeping and captaincy don't count.</p><p>Records from Cricsheet and published scorecards, up to December 2026.${t20?" Some early league seasons are missing.":""} These are unofficial game ratings.</p><button type="button" class="dx-close" data-close>Close</button>`)}
  function redrawDialog(){const p=shown();openDialog("redrawMenu",`<h2>Redraw</h2><p>You have ${s.rerolls} left for the whole draft.</p><button type="button" data-redraw>All five cards<small>Uses 1</small></button><button type="button" data-hold-redraw ${s.rerolls<2?"disabled":""}>Keep ${esc(p.n)}<small>Redraws the other four. Uses 2</small></button><button type="button" class="dx-close" data-close>Cancel</button>`)}
  function teamSheet(canMove){
    return `<ol class="dx-list sx-xi">${roster().map((p,j)=>p?`<li><i>${j+1}</i><span class="dx-face">${picture(p)}</span><span class="dx-who"><b>${esc(p.n)}${Number(s.captain)===p.id?' <span class="sx-cap" title="Captain">C</span>':''}</b><small>${esc(roleName[p.role])}${p.country===s.team?'':` · ${teamCode(p.country)} guest`}</small></span>${s.showRatings!==false?`<strong>${p.ov}</strong>`:''}${canMove?`<button type="button" data-move="${j+1},-1" aria-label="Move ${esc(p.n)} up" ${j?'':'disabled'}>▲</button><button type="button" data-move="${j+1},1" aria-label="Move ${esc(p.n)} down" ${j<10?'':'disabled'}>▼</button>`:''}</li>`:'').join('')}</ol>${canMove?'<p class="sx-hint">Use the arrows to change your batting order before the match starts.</p>':''}`;
  }
  function add(t) {
    s.logs.unshift(t);
    s.logs = s.logs.slice(0, 8);
  }
  function teamAt(i) {
    const first=s.firstBatTeam||s.team;
    return (i % 2 === 0) !== (i > 1 && !!s.followOn) ? first : (first===s.team?s.opp:s.team);
  }
  const totalOf = (team) => s.score.reduce((n, runs, i) => n + (teamAt(i) === team ? runs || 0 : 0), 0);
  const leadOf = (team) => totalOf(team) - totalOf(team === s.team ? s.opp : s.team);
  function teamCode(name){return ({"South Africa":"SA",India:"IND",Australia:"AUS",England:"ENG","New Zealand":"NZ",Pakistan:"PAK","Sri Lanka":"SL","West Indies":"WI"})[name]||name.slice(0,2).toUpperCase()}
  function teamColor(name){return ({"South Africa":"#f2c230",India:"#1769aa",Australia:"#e1b629",England:"#173b74","New Zealand":"#202a32",Pakistan:"#16834c","Sri Lanka":"#1d5790","West Indies":"#7a263a"})[name]||"#0b3d2e"}
  function inningsMax() {
    return kind === "tests" ? null : limit * 6;
  }
  function finishInnings() {
    const i = s.innings;
    s.score[i] ??= 0;
    if (kind === "tests" && i === 2) {
      if (leadOf(teamAt(2)) < 0) {
        finishMatch(teamAt(3));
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
    // Two hundred ahead: the side batting first may make the others bat again.
    if (kind === "tests" && i === 1 && leadOf(teamAt(0)) >= 200) {
      if (teamAt(0) === s.team && !instant && s.playMode !== "instant" && s.tactic !== "auto") s.askFollow = true;
      else if (rnd() < E.enforces(leadOf(teamAt(0)))) { s.followOn = true; tell(`${teamAt(0)} enforce the follow-on. ${teamAt(1)} bat again.`); }
    }
    s.innings++;
    s.balls = 0;
    s.overBowlerNo = -1; s.previousBowlerId = null; s.freeHit = false; s.nextIn = null; s.bowler = null;
    if (s.tactic !== "auto") s.tactic = "balanced";
    s.inningsBalls[s.innings]=0;
    s.battingPair[s.innings]=[0,1];
    s.score[s.innings] = 0;
    add(`${teamAt(s.innings)} begin innings ${Math.floor(s.innings / 2) + 1}.`);
    if (kind !== "tests" && s.innings % 2 === 1)
      add(`Target: ${(s.score[s.innings - 1] || 0) + 1}.`);
    save();
    render();
  }
  // Tells other scripts on the page (match animations) what happened. Display only.
  function emit(name, detail) {
    if (typeof CustomEvent === "undefined" || typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(`cricket:${name}`, { detail }));
  }
  function finishMatch(forcedWinner = null, timeDraw = false) {
    const wasFinal = s.stage === "Final";
    playing = false;
    let win;
    if (forcedWinner) win=forcedWinner;
    else if (kind === "tests") {
      const lead = leadOf(teamAt(0));
      win = lead > 0 ? teamAt(0) : lead < 0 ? teamAt(1) : "Tie";
    } else {
      const a = s.score[0] || 0,
        b = s.score[1] || 0;
      win = a > b ? teamAt(0) : a < b ? teamAt(1) : "Tie";
      // T20 ties always go to a Super Over. One-day ties do in the knock-outs only.
      if(win==="Tie"&&(kind==="t20"||wasFinal||s.stage==="Semi-final")){s.superOver=superOver(lineup(0),lineup(1),pitchOf());win=s.superOver[0]>s.superOver[1]?teamAt(0):teamAt(1);}
    }
    if (win === "Draw") s.result = timeDraw ? "The match is drawn as time runs out on day five." : "The match is drawn.";
    else if (win === "Tie") s.result = "The match is tied.";
    else if (kind === "tests" && s.innings===2) s.result=`${win} win by an innings and ${leadOf(win)} runs.`;
    else if(kind==="tests"&&s.innings===3)s.result=win===teamAt(3)?`${win} win by ${10-s.wickets[3]} wickets.`:`${win} win by ${leadOf(win)} runs.`;
    else if(kind!=="tests"&&s.superOver)s.result=`${win} win via the Super Over (${s.superOver[0]}–${s.superOver[1]}).`;
    else if(kind!=="tests")s.result=win===teamAt(0)?`${win} win by ${(s.score[0]||0)-(s.score[1]||0)} runs.`:`${win} win by ${10-s.wickets[1]} wickets.`;
    else s.result = `${win} win the match.`;
    s.result=s.result.replace(/\b1 (run|wicket)s\b/,"1 $1");
    const headline=s.result;
    if(kind==="tests"){
      if(win===s.team)s.series.wins++;else if(win===s.opp)s.series.losses++;else s.series.draws++;
      if(s.round<2){s.done=true;s.result+=` Series: ${s.series.wins} wins, ${s.series.losses} losses, ${s.series.draws} draws.`;s.seriesNext=true;}
      else {s.done=true;s.seriesNext=false;s.result+=` Series result: ${s.series.wins>s.series.losses?`${s.team} win the series.`:s.series.losses>s.series.wins?`${s.opp} win the series.`:"Series drawn."}`;}
    } else if(s.stage.startsWith("Group fixture")){
      const line=i=>[s.score[i]||0,s.wickets[i],s.inningsBalls[i]||0];tally(teamAt(0),teamAt(1),win,line(0),line(1));
      if(win===s.team)s.points+=2;
      else if(win==="Tie")s.points++;
      s.groupPlayed++;
      // The other two sides play the same round. Seasons saved before this already have those results.
      if(s.others){const [a,b]=s.groupOpps.filter(t=>t!==s.opp),m=otherMatch(a,b,"group");tally(m.x,m.y,m.win,m.one,m.two);}
      s.done=true;
      if(s.groupPlayed<3){s.nextGroup=true;s.result+=` Group points: ${s.points}.`;}
      else{s.nextGroup=false;const rank=ranked(s.table).findIndex(x=>x.team===s.team)+1;s.qualified=rank<=2;s.stage="Group stage complete";s.result+=` Group points: ${s.points}/6. Place ${rank} of 4 · ${s.qualified?"Qualified for the semi-final.":"Eliminated after the group fixtures."}`;}
    } else {
      s.done = true;
      if (win === s.team && wasFinal) s.champion = true;
      if (win === s.team && s.round === 0) s.round = 1;
    }
    s.history||=[];s.history.push({stage:s.stage,opponent:s.opp,result:s.result,score:s.score.slice()});
    add(s.result);
    bankTrophy();
    statsEnd(win);
    emit("result",{format:kind,winner:win,won:win===s.team,text:headline,champion:!!s.champion});
    save();
    render();
  }
  function matchStage(){return kind==="tests"?"test":s.stage==="Final"?"final":s.stage==="Semi-final"?"semi":"group"}
  // Called before the first ball. Resuming the same match does nothing.
  function statsStart(mode){stats(S=>{if(!s||s.done)return;let sound="off";try{sound=localStorage.getItem("cricket-fx-sound")==="1"?"on":"off"}catch{}S.match.start(kind,`${s.draftSeed}-${(s.history||[]).length}`,{mode,format:kind,stage:matchStage(),sound,pictures:art?.mode()||"cartoon"},!s.score.some(x=>x!==null))})}
  function statsEnd(win){stats(S=>{
    S.match.end(kind,win===s.team?"won":win==="Draw"?"drawn":win==="Tie"?"tied":"lost",{xi:s.picks.map(p=>p.n)});
    if(!tournamentOver())return;
    const {wins,losses}=s.series;
    const result=kind==="tests"?(wins>losses?"series_won":losses>wins?"series_lost":"series_drawn"):s.champion?"champion":s.stage==="Final"?"runner_up":s.stage==="Semi-final"?"semi":"group";
    track("season_complete",{result,format:kind});
    if(result==="champion"||result==="series_won")track("title",{format:kind});
  })}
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
  function ball(intent = s.tactic, paint = true, live = paint) {
    if (!s || s.done) return;
    const i = s.innings;
    if (s.score[i] === null) s.score[i] = 0;
    s.batting ||= [[],[],[],[]]; s.bowling ||= [[],[],[],[]]; s.extras ||= [0,0,0,0];
    const bats=teamAt(i), batUs=bats===s.team, over=Math.floor(s.balls/6), p=phase(over), xi=lineup(i), pair=s.battingPair[i]||=[0,1], batterIx=pair[0], batter=xi[batterIx], fielders=batUs?(s.oppXI||[]):s.picks, bowlers=fielders.filter(E.canBowl);
    const target=targetFor(i), wickets=s.wickets[i], ballsOf=id=>s.bowling[i].find(x=>x.id===id)?.balls||0;
    if(s.overEventNo[i]!==over){s.overEventNo[i]=over;s.overEvents[i]=[];}
    if(s.overBowlerNo!==over){
      const legal=E.legalBowlers(kind,bowlers,ballsOf,s.previousBowlerId,over), wanted=batUs?null:legal.find(x=>x.id===s.bowler), chosen=wanted||E.chooseBowler(kind,legal,ballsOf,over,pitchOf(),rnd,batUs?null:savedFor(i),bowlers,pair.map(k=>xi[k]),i);
      s.overBowlerId=chosen?.id??null;s.overBowlerNo=over;s.previousBowlerId=s.overBowlerId;if(!batUs)s.bowler=null;
    }
    const bowler=bowlers.find(x=>x.id===s.overBowlerId);
    let batterStat=batter&&s.batting[i].find(x=>x.id===batter.id);
    const state={runs:s.score[i],wickets,balls:s.balls,target,ballsLeftInMatch:ballsLeft(),faced:batterStat?.balls||0,bowler};
    const plan=(ours,table,auto)=>ours&&intent in table?intent:ours&&intent!=="auto"?"balanced":auto(kind,state);
    const hit=E.deliver(kind,{batter,bowler,innings:i,phase:E.phaseOf(kind,over),batPlan:plan(batUs,E.PLANS[kind].bat,E.autoBatting),bowlPlan:plan(!batUs,E.PLANS[kind].bowl,E.autoBowling),faced:batterStat?.balls||0,pitch:pitchOf(),target:!!target,freeHit:!!s.freeHit,fielders},rnd);
    const extra=hit.type==="Wd"||hit.type==="Nb", run=hit.runs, who=batter?`${bowler?`${bowler.n} to `:''}${batter.n}`:bats;
    if(!extra&&batter){
      if(!batterStat){batterStat={id:batter.id,name:batter.n,runs:0,balls:0,fours:0,sixes:0,out:false};s.batting[i].push(batterStat);}
      batterStat.balls++;
    }
    s.score[i]+=run;
    const offBat=hit.bye?0:extra?hit.bat||0:run, byeWord=hit.bye==="b"?"bye":"leg bye";
    const score=()=>`(${s.score[i]}/${s.wickets[i]})`;
    if(extra){
      s.extras[i]=(s.extras[i]||0)+run-offBat;s.overEvents[i].push(hit.type);
      if(hit.type==="Nb"&&batter){if(!batterStat){batterStat={id:batter.id,name:batter.n,runs:0,balls:0,fours:0,sixes:0,out:false};s.batting[i].push(batterStat);}batterStat.balls++;batterStat.runs+=offBat;if(offBat===4)batterStat.fours++;if(offBat===6)batterStat.sixes++;}
      // Batters who ran an odd number change ends. A wide for five is four to the rope.
      if((hit.type==="Nb"?offBat:run===5?0:run-1)%2)pair.reverse();
      if(hit.type==="Nb"&&kind!=="tests")s.freeHit=true;
      add(`${p} · ${batUs?s.opp:s.team} concede a ${hit.type==="Wd"?"wide":"no-ball"} · ${run} run${run===1?"":"s"} ${score()}.${hit.type==="Nb"&&kind!=="tests"?" Free hit next.":""}`);
    } else if(hit.type==="W"){
      s.wickets[i]++;s.overEvents[i].push("W");
      const by=bowler?.n||"the bowler", how=hit.how==="caught"?(hit.fielder&&hit.fielder.id!==bowler?.id?`c ${hit.fielder.n} b ${by}`:`c and b ${by}`):hit.how==="bowled"?`b ${by}`:hit.how==="lbw"?`lbw b ${by}`:hit.how==="stumped"?`st ${hit.fielder?.n||"keeper"} b ${by}`:"run out";
      if(batterStat){batterStat.out=true;batterStat.how=how;}
      const incoming=Math.min(10,s.wickets[i]+1);
      if(batUs&&s.nextIn!==null&&s.nextIn!==undefined){
        const order=xi.map(x=>x.id),from=order.indexOf(s.nextIn);
        if(from>incoming){order.splice(incoming,0,order.splice(from,1)[0]);(s.order||=[null,null,null,null])[i]=order;}
        s.nextIn=null;
      }
      pair[0]=incoming;
      add(`${p} · WICKET! ${batter?`${batter.n} ${how}${batterStat?` for ${batterStat.runs} (${batterStat.balls})`:''}`:`${bats} lose a wicket`} ${score()}.`);
    } else {
      s.overEvents[i].push(run===0?"·":hit.bye?`${run}${hit.bye}`:String(run));
      if(hit.bye)s.extras[i]=(s.extras[i]||0)+run;
      if(batterStat){batterStat.runs+=offBat;if(offBat===4)batterStat.fours++;if(offBat===6)batterStat.sixes++;}
      if(run%2)pair.reverse();
      add(`${p} · ${who}: ${run===0?"dot ball":hit.bye?`${run} ${byeWord}${run===1?"":"s"}`:run===4?"FOUR":run===6?"SIX":`${run} run${run===1?"":"s"}`} ${score()}.`);
    }
    if(bowler){let stat=s.bowling[i].find(x=>x.id===bowler.id);if(!stat){stat={id:bowler.id,name:bowler.n,balls:0,runs:0,wickets:0};s.bowling[i].push(stat);}if(!hit.bye)stat.runs+=run;if(!extra){stat.balls++;if(hit.type==="W"&&hit.how!=="run out")stat.wickets++;}}
    stats(S=>S.match.ball(kind,live,playbackSpeed));
    emit("ball",{format:kind,innings:i,over,ball:s.balls%6+(extra?0:1),battingTeam:bats,bowlingTeam:batUs?s.opp:s.team,battingUs:batUs,
      batter:batter?{name:batter.n,runs:batterStat?.runs||0,balls:batterStat?.balls||0}:null,bowler:bowler?{name:bowler.n,spin:E.isSpin(bowler)}:null,
      type:hit.bye?"bye":hit.type,bye:hit.bye||null,runs:hit.type==="Nb"?offBat:run,behind:!!hit.keeper,how:hit.how||null,fielder:hit.fielder?.n||null,score:s.score[i],wickets:s.wickets[i],target,
      ballsLeft:kind==="tests"?null:E.FORMATS[kind].overs*6-s.balls-(extra?0:1),freeHit:!!s.freeHit,speed:playbackSpeed,live});
    if(!extra)s.freeHit=false;
    if(!extra){s.balls++;s.totalBalls++;s.inningsBalls[i]=s.balls;if(s.balls%6===0)s.battingPair[i].reverse();}
    s.overs[i] = Math.floor(s.balls / 6);
    if (kind === "tests")
      changeDay();
    const chase = target !== null && s.score[i] >= target,
      allOut = s.wickets[i] >= 10,
      complete =
        kind === "tests"
          ? allOut || chase
          : allOut || s.balls >= inningsMax() || chase;
    const losesByInnings =
      kind === "tests" && i === 2 && allOut && leadOf(teamAt(2)) < 0;
    const decisiveFinish =
      kind === "tests" && ((i === 3 && (allOut || chase)) || losesByInnings);
    if (kind === "tests" && s.totalBalls >= matchEnd() && !decisiveFinish) {
      finishMatch("Draw",true);
    } else if (complete) finishInnings();
    else if (!extra && s.balls % 6 === 0 && wantsToDeclare(batUs, intent)) declare(true);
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
    if(call>=3&&kind!=="t20"){s.momentStopCount=4;save();quickComplete();return;}
    const startInnings=s.innings,startDay=s.day;
    let targetBalls=null;
    if(kind==="tests")targetBalls=matchEnd();
    else if(kind==="t20")targetBalls=s.balls<36?36:s.balls<96?96:limit*6;
    else if(startInnings===0)targetBalls=([10,40,limit][Math.min(call,2)])*6;
    else targetBalls=([10,40][Math.min(Math.max(0,call-1),1)])*6;
    const budget=kind==="tests"?650:limit*6+20;let attempts=0;
    while(!s.done&&attempts++<budget){
      if(startInnings===s.innings&&kind!=="tests"&&s.balls>=targetBalls)break;
      if(kind==="tests"&&s.totalBalls>=targetBalls)break;
      ball(s.tactic,false);
      if(s.innings!==startInnings||s.day!==startDay||kind==="tests"&&dueCall())break;
    }
    s.momentStopCount=call+1;save();render();
  }
  function session() {
    if (kind !== "tests") return;
    const before = s.day;
    while (!s.done && s.day === before && !dueCall()) ball(s.tactic, false);
    save();
    render();
  }
  function quickComplete() {
    let count = 0;
    instant = true;
    if (kind === "tests" && followCall() && rnd() < E.enforces(leadOf(s.team))) { s.followOn = true; tell(`${s.team} enforce the follow-on. ${s.opp} bat again.`); }
    while (!s.done && count++ < 6000 && (kind!=="tests"||s.totalBalls<matchEnd())) ball(s.tactic, false);
    instant = false;
    if (!s.done) {
      if(kind==="tests")finishMatch("Draw",true);
      else{ s.result="Simulation stopped at its safety limit.";s.done=true;add(s.result); }
    }
    save();
    render();
  }
  // Saves from before weather came have full days of 90 overs.
  const dayEnds = () => s.dayEnds || [540, 1080, 1620, 2160, 2700], matchEnd = () => dayEnds()[4];
  // What anyone at the ground would expect is left: rain still to come is not known.
  function ballsLeft() { return 540 * (6 - s.day) - (s.totalBalls - (dayEnds()[s.day - 2] || 0)); }
  function tell(text) { s.news = { text: s.news?.at === s.totalBalls ? `${s.news.text} ${text}` : text, at: s.totalBalls }; add(text); }
  function changeDay() {
    const ends = dayEnds(), from = s.day;
    s.day = Math.min(5, 1 + ends.filter((e) => e <= s.totalBalls).length);
    if (s.day === from && s.totalBalls < ends[4]) return;
    const notes = [];
    for (let d = from; d < s.day || (d === 5 && s.totalBalls >= ends[4]); d++) {
      const lost = 90 - (ends[d - 1] - (ends[d - 2] || 0)) / 6;
      if (lost >= 90) notes.push(`Day ${d} washed out.`);
      else if (lost >= 12) notes.push(`Rain took ${lost} overs from day ${d}.`);
    }
    if (notes.length) tell(notes.join(" ")); else if (s.day > from) add(`Close of day ${from}.`);
  }
  // Called at the end of each over. The computer, Auto and Instant Result declare as often as real captains.
  // Otherwise you are asked once, when half of all real captains would have declared.
  let instant = false;
  function wantsToDeclare(ours, intent) {
    if (kind !== "tests" || s.innings > 2) return false;
    const i = s.innings;
    const chance = E.declares(i, { score: s.score[i], lead: leadOf(teamAt(i)), left: ballsLeft() / 6, wickets: s.wickets[i] });
    if (ours && !instant && intent !== "auto") { (s.itch ||= [0, 0, 0])[i] += chance; return false; }
    return rnd() < chance;
  }
  function declare(auto) {
    if (kind !== "tests" || (!auto && teamAt(s.innings) !== s.team)) return;
    (s.declared ||= [])[s.innings] = true;
    tell(`${teamAt(s.innings)} declared at ${s.score[s.innings]}/${s.wickets[s.innings]}.`);
    finishInnings();
  }
  function tournamentOver(){return !!s.done&&!s.nextGroup&&!s.seriesNext&&!(s.stage==="Group stage complete"&&s.qualified)&&!(s.stage==="Semi-final"&&s.round===1);}
  function confirmRestart(){
    stopPlayback();
    const dlg=document.createElement("dialog");dlg.id="restartModal";dlg.className="dx-dialog";
    dlg.innerHTML=`<h2>Start again?</h2><p>This clears your current ${fmt} team and results on this device.</p><button type="button" data-reset>Start again</button><button type="button" class="dx-close" data-restart-cancel autofocus>Keep playing</button>`;
    dlg.addEventListener("cancel",()=>dlg.remove());app.append(dlg);dlg.showModal();
  }
  // Season screens. Everything here is read from the save; nothing extra is tracked.
  const trophy='<svg class="sx-trophy" viewBox="0 0 80 84" aria-hidden="true"><path d="M20 14H10Q6 38 27 42M60 14h10q4 24-17 28" fill="none" stroke="#ffd23f" stroke-width="6"/><path d="M18 6H62V26Q62 50 40 54 18 50 18 26Z" fill="#ffd23f"/><path d="M48 6H62V26Q62 46 46 52Z" fill="#b98a00" opacity=".55"/><path d="M35 52H45V68H35ZM24 68H56V80H24Z" fill="#ffd23f"/></svg>';
  const outcomeWords={W:"Won",L:"Lost",T:"Tied",D:"Drawn"};
  function outcome(h){return h.result.startsWith(`${s.team} win`)?"W":h.result.startsWith(`${h.opponent} win`)?"L":/tied/.test(h.result)?"T":"D"}
  function chip(o){return `<span class="sx-chip" data-o="${o}" role="img" aria-label="${outcomeWords[o]}">${o}</span>`}
  function resultText(h){return h.result.split(/ (?=Group points|Series: |Series result)/)[0]}
  function matchName(n){return kind==="tests"?`Test ${n+1}`:n<3?`Group match ${n+1}`:n===3?"Semi-final":"Final"}
  function seriesScore(){const {wins,losses,draws}=s.series;return `${Math.max(wins,losses)}-${Math.min(wins,losses)}${draws?`, ${draws} drawn`:""}`}
  // The step that follows a finished match, or null while one is still to be played or the run is over.
  function nextStep(){
    if(!s.done)return null;
    if(s.nextGroup)return {hook:"data-group-next",label:"Next match",name:matchName(s.groupPlayed),opp:s.groupOpps[s.groupPlayed]};
    if(s.seriesNext)return {hook:"data-series-next",label:`Go to Test ${s.round+2}`,name:matchName(s.round+1),opp:s.opp};
    if(s.stage==="Group stage complete"&&s.qualified)return {hook:"data-semi-next",label:"Go to the semi-final",name:"Semi-final",opp:null};
    if(s.stage==="Semi-final"&&s.round===1)return {hook:"data-next",label:"Go to the final",name:"Final",opp:null};
    return null;
  }
  function starOf(team){
    const drafted=new Set(s.picks.map(p=>p.n));
    const list=team===s.team?s.picks:team===s.opp&&s.oppXI?.length?s.oppXI:pool().filter(p=>p.country===team&&!drafted.has(p.n));
    const best=list.slice().sort((a,b)=>b.ov-a.ov)[0];
    return best&&{...best,country:team};
  }
  function side(team,mood){
    const p=team&&starOf(team),photo=p&&art?.mode()==="photos"&&photoOf(p);
    return `<div class="sx-side" style="--kit:${team?kits[team][0]:"#172c24"}">${p?picture(p,mood):'<b class="sx-unknown" aria-hidden="true">?</b>'}${photo?.source?`<a class="sx-credit" href="${esc(photo.source)}" target="_blank" rel="noopener noreferrer">Photo credit</a>`:""}</div>`;
  }
  function versusHTML(opp,first){
    return `<div class="sx-vs">${side(s.team,"idle")}${side(opp,"idle")}</div><h2 class="sx-codes"><span>${teamCode(s.team)}</span> <small>v</small> <span>${opp?teamCode(opp):"?"}</span></h2><p class="sx-names">${first?`${esc(first)} bat first`:`${esc(s.team)} v ${opp?esc(opp):"to be decided"}`}</p>`;
  }
  function trackHTML(over){
    const played=s.history||[],steps=kind==="tests"?["Test 1","Test 2","Test 3"]:["Group 1","Group 2","Group 3","Semi","Final"];
    return `<ol class="sx-track" aria-label="${kind==="tests"?"Series":"Tournament"} progress">${steps.map((label,n)=>{const o=played[n]&&outcome(played[n]),now=!over&&n===played.length;return `<li class="${now?"sx-now":""}" data-o="${o||""}"${now?' aria-current="step"':""}><b>${o||(now?"▶":"")}</b><span>${label}</span></li>`}).join("")}</ol>`;
  }
  function overHTML(){
    const tests=kind==="tests",{wins,losses}=s.series,won=tests?wins>losses:s.champion,last=(s.history||[]).at(-1);
    let title,text;
    if(tests){title=won?"Series won":wins<losses?"Series lost":"Series drawn";text=wins===losses?`${s.team} and ${s.opp} drew the series ${seriesScore()}.`:`${won?s.team:s.opp} won the series ${seriesScore()}.`;}
    else if(won){title="Champions!";text=`${s.team} won the ${fmt}.`;}
    else if(s.stage==="Final"){title="Runners-up";text=`${s.team} lost the final to ${s.opp}.`;}
    else if(s.stage==="Semi-final"){title="Knocked out";text=`${s.team} lost the semi-final to ${s.opp}.`;}
    else if(s.stage==="Group stage complete"){title="Knocked out";text=`${s.team} finished outside the top two in the group.`;}
    else {title="Season over";text=last?resultText(last):s.result;}
    const p=starOf(s.team);
    return `${trackHTML(true)}<div class="sx-end${won?" sx-won":""}">${won?trophy:""}<h2>${title}</h2><p>${esc(text)}</p></div><div class="sx-vs sx-solo">${side(s.team,won?"cheer":wins===losses&&tests?"idle":"out")}</div><button type="button" class="dx-go" data-restart>Start again</button>`;
  }
  function heroHTML(){
    const step=nextStep(),played=s.history||[],last=played.at(-1);
    if(s.done&&!step)return overHTML();
    if(step){
      const o=last&&outcome(last);
      return `${trackHTML(false)}${last?`<div class="sx-verdict">${chip(o)}<p><b>You ${o==="D"?"drew":o==="T"?"tied":outcomeWords[o].toLowerCase()}.</b> ${esc(resultText(last))}${step.hook==="data-semi-next"?" You are through to the semi-final.":step.hook==="data-next"?" You are through to the final.":""}</p></div>`:""}<p class="sx-stage">Next: ${step.name}</p>${versusHTML(step.opp)}<button type="button" class="dx-go" ${step.hook}>${step.label}</button>`;
    }
    const going=!!s.balls||s.score.some(x=>x!==null);
    const scores=s.score.map((runs,i)=>runs===null?"":`${teamCode(teamAt(i))} ${runs}/${s.wickets[i]} (${Math.floor((s.inningsBalls?.[i]||0)/6)}.${(s.inningsBalls?.[i]||0)%6} ov)`).filter(Boolean);
    return `${trackHTML(false)}<p class="sx-stage">${esc(s.stage.replace("fixture","match"))}${going?" · In progress":""}</p>${versusHTML(s.opp,s.firstBatTeam||s.team)}${groundHTML()}${tossHTML()}<button type="button" class="dx-go" data-live>${going?`Continue match<small>${scores.slice(-2).join(" · ")}</small>`:"Play match"}</button><div class="phase2-modes" role="group" aria-label="Other ways to play"><button type="button" data-moments>Key Moments</button><button type="button" data-instant>Instant Result</button></div>`;
  }
  function tableHTML(){
    const tests=kind==="tests",{wins,losses,draws}=s.series;
    const rates=!tests&&Object.values(s.table||{}).every(x=>x.bf!==undefined),others=(s.others||[]).slice(-3);
    const rows=tests?[[s.team,wins,draws,losses],[s.opp,losses,draws,wins]]:ranked(s.table).map(x=>[x.team,x.p,x.w,x.d,x.l,...(rates?[nrr(x).toFixed(2).replace("-","−")]:[]),x.pts]);
    const heads=tests?["Won","Drawn","Lost"]:["P","W",rates?"T":"D","L",...(rates?["NRR"]:[]),"Pts"];
    return `<section class="sx-panel"><h2>${tests?"Series":"Group table"}</h2><table class="sx-table${tests?" sx-series":rates?" sx-rates":""}"><thead><tr><th scope="col">Team</th>${heads.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(([team,...cells])=>`<tr${team===s.team?' class="sx-you"':""}><th scope="row">${esc(team)}${team===s.team?"<small>You</small>":""}</th>${cells.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>${tests?"":'<p class="sx-hint">Top two reach the semi-final.'+(rates?' NRR is net run rate.':'')+'</p>'}${others.length?`<h2>Other results</h2><ul class="sx-others">${others.map(o=>`<li>${o.stage==="semi"?"<b>Semi-final:</b> ":""}${esc(o.text)}</li>`).join("")}</ul>`:""}</section>`;
  }
  function resultRow(h,n){return `<li>${chip(outcome(h))}<span><b>v ${esc(h.opponent)}</b><small>${matchName(n)}</small><span>${esc(resultText(h))}</span></span></li>`}
  function fixturesHTML(){
    const played=s.history||[],step=nextStep(),over=s.done&&!step,opp=step?step.opp:s.opp,going=!s.done&&s.score.some(x=>x!==null);
    return `<section class="sx-panel sx-narrow"><h2>Fixtures and results</h2><ol class="sx-results">${played.map(resultRow).join("")}${over?"":`<li class="sx-upcoming"><span class="sx-chip" aria-hidden="true">▶</span><span><b>v ${opp?esc(opp):"to be decided"}</b><small>${step?step.name:matchName(played.length)}</small><span>${going?"In progress":"Up next"}</span></span></li>`}</ol></section>`;
  }
  function statsHTML(){
    const played=s.history||[],tests=kind==="tests",count=o=>played.filter(h=>outcome(h)===o).length;
    const tiles=[["Played",played.length],["Won",count("W")],["Lost",count("L")],tests?["Drawn",count("D")]:["Points",s.points]];
    const best=pattern=>Math.max(0,...played.filter(h=>outcome(h)==="W").map(h=>Number(h.result.match(pattern)?.[1]||0)));
    const wins=[["by an innings and",best(/innings and (\d+) run/),"runs"],["by",best(/win by (\d+) run/),"runs"],["by",best(/win by (\d+) wicket/),"wickets"]].filter(x=>x[1]);
    const mine=new Set(s.picks.map(p=>p.id));
    const totals=(innings,keys)=>{const out=new Map();for(const line of (innings||[]).flat()){if(!mine.has(line.id))continue;const t=out.get(line.id)||{id:line.id,name:line.name};for(const k of keys)t[k]=(t[k]||0)+(line[k]||0);out.set(line.id,t);}return [...out.values()];};
    const bats=totals(s.batting,["runs","balls"]).sort((a,b)=>b.runs-a.runs||a.balls-b.balls).slice(0,3),bowls=totals(s.bowling,["wickets","runs","balls"]).filter(x=>x.balls).sort((a,b)=>b.wickets-a.wickets||a.runs-b.runs).slice(0,3);
    const list=(title,rows,figure)=>rows.length?`<section class="sx-panel"><h2>${title}</h2><ol class="sx-players">${rows.map(x=>`<li><span class="dx-face">${picture(s.picks.find(p=>p.id===x.id))}</span><b>${esc(x.name)}</b>${figure(x)}</li>`).join("")}</ol></section>`:"";
    const when=s.done?"last match":"this match";
    return `<div class="sx-stats"><ul class="sx-tiles">${tiles.map(([label,n])=>`<li><b>${n}</b><span>${label}</span></li>`).join("")}</ul>${wins.length?`<section class="sx-panel sx-wide"><h2>Biggest wins</h2><p>${wins.map(([a,n,unit])=>`<span>${a} <b>${n}</b> ${n===1?unit.slice(0,-1):unit}</span>`).join("")}</p></section>`:""}${list(`Your runs, ${when}`,bats,x=>`<strong>${x.runs}<small>${x.balls} balls</small></strong>`)}${list(`Your wickets, ${when}`,bowls,x=>`<strong>${x.wickets}/${x.runs}<small>${Math.floor(x.balls/6)}.${x.balls%6} ov</small></strong>`)}${bats.length||bowls.length?"":'<p class="sx-panel sx-wide">Runs and wickets for your XI show here during and after each match.</p>'}</div>`;
  }
  function dashboardHTML(){
    const tab=s.dashboardTab||"Season",played=s.history||[];
    const captain=s.picks.find(x=>s.captain!==null&&x.id===Number(s.captain))?.n||"not set";
    const content=tab==="Fixtures"?fixturesHTML():tab==="Stats"?statsHTML():tab==="My XI"?`<section class="sx-squad"><div class="sx-squad-head"><h2>My XI</h2><p>Captain: ${esc(captain)}</p></div>${teamSheet(!s.done&&!s.score.some(x=>x!==null))}</section>`:`<div class="sx-season"><div class="sx-hero">${heroHTML()}</div><div class="sx-aside">${tableHTML()}<section class="sx-panel"><h2>Last result</h2>${played.length?`<ol class="sx-results">${resultRow(played.at(-1),played.length-1)}</ol>`:"<p>No matches played yet.</p>"}</section></div></div>`;
    return `${nav()}<section class="dx sx"><div class="dx-top sx-top"><a class="dx-back-link" href="/cricket/">‹ Games</a><h1>${esc(fmt)}</h1>${pictureSwitch()}<button type="button" class="dx-menu" data-menu aria-label="Menu"><i></i></button></div><div class="sx-tabs" role="group" aria-label="Season screens">${["Season","Fixtures","Stats","My XI"].map(n=>`<button type="button" data-dashboard-tab="${n}" aria-pressed="${tab===n}">${n}</button>`).join("")}</div>${content}</section>`;
  }
  // T20 calls: where the match stops to ask, by balls bowled in the innings.
  const callAt={bat:{0:"start",96:"finish"},bowl:{0:"start",36:"save",96:"finish"}};
  // The question waiting for an answer, worked out from the state alone.
  function pendingCall(state,batUs,target){
    if(!state||state.done||state.playMode==="instant"||state.tactic==="auto")return null;
    const i=state.innings,type=callAt[batUs?"bat":"bowl"][state.balls],key=`${i}:${type}`;
    if(!type||state.calls?.[key]!==undefined||target!==null&&target-(state.score[i]||0)<=6)return null;
    if(type==="save"&&saveChoices(state,i).length<2)return null;
    return {type,key,bat:batUs};
  }
  function followCall(){
    return s.askFollow&&s.innings===2&&!s.balls&&!s.done&&!s.followOn&&s.playMode!=="instant"&&s.tactic!=="auto"&&s.calls?.follow===undefined?{type:"follow",key:"follow",bat:false}:null;
  }
  function declareCall(){
    const i=s.innings,key=`${i}:declare`;
    if(s.done||s.playMode==="instant"||s.tactic==="auto"||teamAt(i)!==s.team||(s.itch?.[i]||0)<.69||s.calls?.[key]!==undefined||s.balls%6)return null;
    return {type:"declare",key,bat:true};
  }
  function dueCall(){return kind==="tests"&&s?followCall()||declareCall():kind==="t20"&&s?pendingCall(s,teamAt(s.innings)===s.team,targetFor(s.innings)):null;}
  const bowled=(state,i,id)=>state.bowling?.[i]?.find(x=>x.id===id)?.balls||0;
  // Up to four of the best death bowlers who still have two overs to give.
  function saveChoices(state,i){
    const worth=p=>p.bwl+(p.phase?.[2]?.[1]||0)*90;
    return (state.picks||[]).filter(p=>E.canBowl(p)&&bowled(state,i,p.id)<=E.FORMATS.t20.quota-12).sort((a,b)=>worth(b)-worth(a)).slice(0,4);
  }
  function savedFor(i){const ids=s.calls?.[`${i}:save`];return Array.isArray(ids)?ids:null;}
  function tooSoon(){return typeof window!=="undefined"&&!!window.MatchFX&&Date.now()-callAtMs<400;}
  function answer(value){
    const due=dueCall();if(!due||tooSoon())return;
    (s.calls||={})[due.key]=value;savers=[];
    if(due.type==="follow"){if(value==="again"){s.followOn=true;s.logs.shift();tell(`${s.team} enforce the follow-on. ${s.opp} bat again.`);}if(s.playMode==="moments"){moment();return;}save();render();schedulePlayback();return;}
    if(due.type==="declare"){if(value==="declare")declare();if(s.playMode==="moments"){moment();return;}save();render();schedulePlayback();return;}
    if(typeof value==="string"&&value!=="captain"){s.tactic=value;stats(S=>S.match.plan(kind,due.bat?"bat":"bowl",s.tactic));}
    save();
    if(s.playMode==="moments"){moment();return;}
    render();schedulePlayback();
  }
  const option=(attr,label,hint,extra="")=>`<button type="button" class="mx-choice" ${attr}${extra}><b>${label}</b><span>${hint}</span></button>`;
  const ask=(title,body)=>`<section class="mx-ask" aria-labelledby="callTitle"><h2 id="callTitle">${title}</h2>${body}</section>`;
  function callHTML(due){
    const i=s.innings,plans=list=>`<div class="mx-options">${[...list,['auto','Auto','Game decides']].map(([key,label,hint])=>option(`data-answer="${key}"`,label,hint)).join('')}</div>`;
    if(due.type==="follow")return ask("Make them bat again?",`<p class="mx-saved">You lead by ${leadOf(s.team)} · ${Math.ceil(ballsLeft()/6)} overs left in the match</p><div class="mx-options">${option('data-answer="again"','Follow on','They bat again now')}${option('data-answer="bat"','We bat','Rest the bowlers')}</div>`);
    if(due.type==="declare"){
      const lead=leadOf(s.team),left=Math.ceil(ballsLeft()/6);
      return ask("Time to declare?",`<p class="mx-saved">${i?`${lead<0?`${-lead} behind`:`Lead ${lead}`}`:`${s.score[i]}/${s.wickets[i]}`} · ${left} overs left in the match</p><div class="mx-options">${option('data-answer="declare"','Declare','Go for the win')}${option('data-answer="bat"','Bat on','Safer, less time')}</div>`);
    }
    if(due.type==="save"){
      const choices=saveChoices(s,i);savers=savers.filter(id=>choices.some(p=>p.id===id));
      return ask("Who do we save for the last four overs?",`<div class="mx-options mx-savers" role="group" aria-label="Pick two bowlers">${choices.map(p=>option(`data-saver="${p.id}"`,esc(surname(p)),`${E.isSpin(p)?'Spin':'Pace'}${s.showRatings===false?'':` ${p.bwl}`} · ${Math.floor((E.FORMATS.t20.quota-bowled(s,i,p.id))/6)} overs left`,` aria-pressed="${savers.includes(p.id)}"`)).join('')}</div><div class="mx-act mx-confirm"><button type="button" class="mx-main" data-confirm ${savers.length===2?'':'disabled'}>Save two</button><button type="button" class="mx-choice" data-answer="captain">Captain picks</button></div>`);
    }
    if(due.bat){
      if(due.type==="start")return ask("Powerplay: how do we start?",plans([['attack','Attack','More fours, more risk'],['balanced','Balanced','A bit of both'],['defend','Rotate','Safe, fewer fours']]));
      const xi=lineup(i),set=(s.battingPair?.[i]||[0,1]).filter(ix=>(s.batting?.[i]?.find(x=>x.id===xi[ix]?.id)?.balls||0)>=E.FORMATS.t20.settle).length;
      return ask("Last four overs: how do we finish?",plans([['attack','Attack',['New batters, big risk','One is set, some risk','Both set, go big'][set]],['balanced','Balanced',set?'Pick your moments':'Let them settle in'],['defend','Rotate','Safer, fewer runs']]));
    }
    if(due.type==="start")return ask("Powerplay: how do we bowl?",plans([['pressure','Hunt','Wickets, but fours'],['balanced','Balanced','A bit of both'],['contain','Contain','Safer, fewer wickets']]));
    const names=(savedFor(i)||[]).map(id=>s.picks.find(p=>p.id===id)).filter(p=>p&&bowled(s,i,p.id)<E.FORMATS.t20.quota).map(p=>esc(surname(p)));
    return ask("Last four overs: what do we bowl?",`${names.length?`<p class="mx-saved">Saved to bowl: ${names.join(' and ')}</p>`:''}${plans([['contain','Yorkers','Needs a good bowler'],['balanced','Mix it up','A bit of both'],['pressure','Slower balls','Wickets, but sixes']])}`);
  }
  // Labels for the plan buttons. T20 hints follow the phase of the innings.
  function planList(isBatUs){
    const list=isBatUs?[['defend',kind==='tests'?'Defend':'Rotate','Safe singles'],['balanced','Balanced','Play each ball'],['attack','Attack','Go for it'],['auto','Auto','Reads it']]:[['contain','Contain','Fewer runs'],['balanced','Balanced','Steady'],['pressure','Hunt','Wickets'],['auto','Auto','Reads it']];
    if(kind!=='t20')return list;
    const at=E.phaseOf(kind,Math.floor(s.balls/6));
    if(isBatUs)list[2][2]=['Gaps open','Risky now','Finish it'][at];
    else if(at===2){list[0].splice(1,2,'Yorkers','Fewer fours');list[2].splice(1,2,'Slower','Slow balls');}
    return list;
  }
  function captainPanel(i,isBatUs){
    const plans=planList(isBatUs);
    const current=plans.some(x=>x[0]===s.tactic)?s.tactic:'balanced';
    let choice='',record='';
    if(isBatUs){
      const xi=lineup(i),next=Math.min(10,s.wickets[i]+1)+1,waiting=xi.slice(Math.max(2,next),11).slice(0,4);
      if(waiting.length>1)choice=`<label><select data-call="next" aria-label="Next batter in">${waiting.map((p,n)=>`<option value="${p.id}" ${s.nextIn===p.id||s.nextIn==null&&n===0?'selected':''}>Next in: ${esc(p.n)}</option>`).join('')}</select></label>`;
    } else {
      const over=Math.floor(s.balls/6),started=s.overBowlerNo===over,upcoming=started?over+1:over,last=started?s.overBowlerId:s.previousBowlerId,quota=E.FORMATS[kind].quota,ballsOf=id=>(s.bowling[i]?.find(x=>x.id===id)?.balls||0)+(started&&id===s.overBowlerId?6-s.balls%6:0);
      const crease=(s.battingPair[i]||[0,1]).map(k=>lineup(i)[k]).filter(Boolean),help=p=>{const w=E.wear(kind,p,i),g=E.terrain(pitchOf(),p);return w[1]-w[0]+g[1]-g[0]},pace=help({style:'pace'}),spin=help({style:'spin'}),fit=p=>{const gain=E.isSpin(p)?spin-pace:pace-spin,v=E.suits(kind,p,crease)+Math.max(0,gain);return gain>.045&&v>.045?` · ${kind==='tests'&&i>1&&E.isSpin(p)?'worn pitch':'ground'} helps`:v>.045?' · good match-up':v<-.045?' · poor match-up':''};
      const rates=crease.filter(p=>p.career?.spinRate);
      if(rates.length&&s.showRatings!==false)record=`<p class="mx-vs">SR v spin/pace: ${rates.map(p=>`${esc(surname(p))} <b>${Math.round(p.career.spinRate)}/${Math.round(p.career.paceRate)}</b>`).join(' · ')}</p>`;
      const legal=kind!=='tests'&&upcoming>=limit?[]:E.legalBowlers(kind,s.picks.filter(E.canBowl),ballsOf,last,upcoming).slice().sort((a,b)=>b.bwl-a.bwl);
      if(legal.length)choice=`<label><select data-call="bowler" aria-label="Bowler for over ${upcoming+1}"><option value="">Over ${upcoming+1}: best bowler</option>${legal.map(p=>{const x=s.bowling[i]?.find(y=>y.id===p.id);return `<option value="${p.id}" ${s.bowler===p.id?'selected':''}>${esc(p.n)} · ${E.isSpin(p)?'spin':'pace'} ${p.bwl} · ${x?`${x.wickets}/${x.runs}`:'0/0'}${quota===Infinity?'':` · ${Math.floor((quota-ballsOf(p.id))/6)} left`}${s.showRatings===false?'':fit(p)}</option>`}).join('')}</select></label>`;
    }
    const skip=`<details class="mx-skip"><summary>Skip ahead</summary><div class="mx-menu"><button type="button" data-over>Next over</button><button type="button" data-moment>Key moment</button>${kind==='tests'?'<button type="button" data-session>Next day / innings</button>':''}${kind==='tests'&&isBatUs?`<button type="button" data-declare ${s.balls===0?'disabled':''}>Declare innings</button>`:''}<button type="button" data-quick>Instant result</button></div></details>`;
    // Rain and declarations are shown for the next five overs.
    if(s.news&&s.totalBalls-s.news.at<30)record=`<p class="mx-vs mx-news" role="status">${esc(s.news.text)}</p>`;
    else if(kind==="tests"&&i===3&&!record)record=`<p class="mx-vs"><b>${Math.ceil(ballsLeft()/6)}</b> overs left to win it or bat out the draw</p>`;
    return `<div class="mx-plans" role="group" aria-label="${isBatUs?'Batting plan':'Bowling plan'}">${plans.map(([key,label,hint])=>`<button type="button" data-plan="${key}" aria-pressed="${current===key}"><b>${label}</b><span>${hint}</span></button>`).join('')}</div>${record}<div class="mx-act">${choice}${skip}</div>`;
  }
  function groundHTML(){
    const g=groundOf();if(!g)return '';
    return `<figure class="sx-ground"><canvas data-ground aria-hidden="true"></canvas><figcaption><b>${esc(g.name)}</b><span>${esc(g.country==="West Indies"?g.city:`${g.city}, ${g.country}`)}</span></figcaption><p>${esc(Grounds.describe(g).text)}${g.average?` · average first innings ${g.average}`:''}</p></figure>`;
  }
  function paintGround(){
    const c=app.querySelector?.("[data-ground]"),g=groundOf(),Art=typeof window!=="undefined"&&window.CricketGroundArt;
    if(!c||!g||!Art||!c.clientWidth)return;
    const w=c.clientWidth,h=c.clientHeight,r=Math.min(2,window.devicePixelRatio||1);c.width=w*r;c.height=h*r;
    const x=c.getContext("2d");x.scale(r,r);window.MatchFX?.backdrop?.(x,{w,h,format:kind,ground:placeOf()});
  }
  const placeOf=()=>{const g=groundOf();return g?{key:g.key,country:g.country,name:g.name,city:g.city,surface:Grounds.describe(g).surface}:null};
  function tossHTML(){
    const pitch=pitchOf(),fresh=!s.score.some(x=>x!==null),ours=s.firstBatTeam===s.team;
    if(!fresh)return '';
    return `<div class="sx-toss"><p>${pitch.by?'':`<b>${esc(pitch.label)}.</b> ${esc(pitch.note)} `}${s.tossWon?'You won the toss.':`${esc(s.opp)} won the toss and chose to ${ours?'bowl':'bat'}.`}</p>${s.tossWon?`<div class="sx-choice" role="group" aria-label="Toss decision"><button type="button" data-toss="bat" aria-pressed="${ours}">Bat first</button><button type="button" data-toss="field" aria-pressed="${!ours}">Bowl first</button></div>`:''}</div>`;
  }
  function face(p,size=""){const A=typeof window!=="undefined"?window.CricketAvatar:null;return `<span class="mx-face ${size}">${A&&p?A.picture(p,window.cricketPortraits?.international?.[p.n],{mood:"still",whites:kind==="tests"}):''}</span>`}
  function inPlay(name){return (s?.picks||[]).find(p=>p.n===name)||(s?.oppXI||[]).find(p=>p.n===name)||null}
  const oversOf=balls=>`${Math.floor((balls||0)/6)}.${(balls||0)%6}`;
  // The score bar: who is batting, the score, and the one number that matters now.
  function scoreBar(i,target){
    if(s.done)return [teamAt(0),teamAt(1)].map(t=>{const played=[0,1,2,3].filter(n=>s.score[n]!=null&&teamAt(n)===t);return `<div class="mx-final ${played.length>1?'many':''}"><b>${teamCode(t)}</b><strong>${played.map(n=>`${s.score[n]}/${s.wickets[n]}${s.declared?.[n]?'d':''}`).join(' & ')||'–'}</strong></div>`}).join('');
    const runs=s.score[i]??0,left=limit*6-s.balls,lead=kind==="tests"?leadOf(teamAt(i)):0;
    const [label,value]=target!==null?["Need",kind==="tests"?`${Math.max(0,target-runs)}`:`${Math.max(0,target-runs)} off ${left}`]:kind!=="tests"?["Run rate",s.balls?(6*runs/s.balls).toFixed(2):"0.00"]:i===0?["Day",`${s.day} of 5`]:[lead>=0?"Lead by":"Trail by",Math.abs(lead)];
    return `<div class="mx-team">${teamCode(teamAt(i))}</div><div class="mx-runs"><strong>${runs}/${s.wickets[i]??0}</strong><span>${oversOf(s.inningsBalls?.[i])} ov</span></div><div class="mx-need"><small>${label}</small><b>${value}</b></div>`;
  }
  function creaseHTML(i){
    const xi=lineup(i),stats=s.batting?.[i]||[],bowler=(s.picks||[]).concat(s.oppXI||[]).find(p=>p.id===s.overBowlerId),fig=bowler&&s.bowling?.[i]?.find(x=>x.id===bowler.id),events=s.overEvents?.[i]||[],short=n=>window.MatchFX?.surname(n)||n;
    const label=typeof window==="undefined"?n=>n:short, legal=events.filter(x=>x!=="Wd"&&x!=="Nb").length;
    return `<div class="mx-bats">${(s.battingPair?.[i]||[0,1]).map((ix,n)=>{const p=xi[ix],x=p&&stats.find(y=>y.id===p.id);return p?`<div class="mx-bat ${n===0?'on':''}" ${n===0?'aria-label="On strike"':''}>${face(p)}<span class="mx-name">${esc(label(p.n))}</span><span><b>${x?.runs||0}</b> (${x?.balls||0})</span><i class="mx-set ${(x?.balls||0)>=E.SET_AFTER[kind]?'full':''}" style="--set:${Math.min(1,(x?.balls||0)/E.SET_AFTER[kind])}" role="img" aria-label="${(x?.balls||0)>=E.SET_AFTER[kind]?'Set':'Still settling in'}"></i></div>`:''}).join('')}</div><div class="mx-over">${face(bowler)}<span class="mx-name">${bowler?`${esc(label(bowler.n))} ${fig?`${fig.wickets}/${fig.runs}`:'0/0'}`:'Bowler to come'}</span><span class="mx-balls" role="group" aria-label="This over">${events.map(x=>`<i class="${x==='W'?'W':x==='6'?'six':x==='4'?'four':x==='Wd'||x==='Nb'?'extra':''}">${x}</i>`).join('')}${'<i class="empty" aria-hidden="true"></i>'.repeat(Math.max(0,6-legal))}</span></div>`;
  }
  function render() {
    const fx=typeof window!=="undefined"?window.MatchFX:null;
    // The last ball finishes before full time is shown.
    if(s?.done&&!s.dashboard&&fx?.pending()){fx.after("done",render);return;}
    const expanded = [...(app.querySelectorAll?.(".mx-card details") || [])].map((node) => node.open);
    const active = document.activeElement;
    const focusKey=["answer","saver","play","speed","ball","over","moment","plan","bowler","nextIn","toss","move","show","slotBy","pictures","pick","dashboardTab"].find(k=>active?.dataset?.[k]!==undefined), attr=focusKey&&"data-"+focusKey.replace(/[A-Z]/g,c=>"-"+c.toLowerCase());
    const focusTarget = active?.id ? `#${active.id}` : focusKey ? (active.dataset[focusKey]===""||focusKey==="pick"?`[${attr}]`:`[${attr}="${active.dataset[focusKey]}"]`) : null;
    document.body?.classList?.toggle("drafting",!s||!s.draftReady);
    document.body?.classList?.toggle("match-active",!!s&&!!s.draftReady&&!s.dashboard);
    if(s?.dashboard&&document.body?.classList?.contains?.("season-dashboard")===false)toTop();
    if(!s||s.dashboard||!s.draftReady)document.body?.classList?.remove("card-open");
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
    if(hintNode)hintNode.textContent=!s?`${line} · Ratings come from real career records.`:!s.draftReady?`One keeper, five bowlers and at most four guests`:s.done?s.result:(kind==="tests"?`Day ${s.day} of 5 · two innings each · Rain can take time away.`:`${limit} overs · batting positions and bowling rotation matter`);
    if(progressNode)progressNode.innerHTML=!s?"":!s.draftReady?Array.from({length:11},(_,j)=>`<i class="${j<s.picks.length?'done':j===s.picks.length?'now':''}"></i>`).join(""):Array.from({length:kind==="tests"?3:5},(_,j)=>`<i class="${j<=s.round?'done':''}"></i>`).join("");
    const matchContext=document.querySelector("#matchContext");if(matchContext)matchContext.innerHTML=s?`${groundOf()?`<i class="mx-wide">${esc(s.stage)} · ${esc(groundOf().name)}, </i>${esc(groundOf().city.split(',')[0])}`:esc(s.stage)} · ${s.done?'FULL TIME':kind==='tests'?s.innings===3?`Day ${s.day} · ${Math.ceil(ballsLeft()/6)} overs left`:`Day ${s.day} of 5 · Innings ${s.innings+1}`:`Innings ${s.innings+1}`}`:"";
    if (!s || !s.draftReady) {
      app.innerHTML = s ? draftHTML() : countryHTML();
      view.flip = false;
      if (focusTarget) app.querySelector?.(focusTarget)?.focus?.({ preventScroll: true });
      return;
    }
    if(s.dashboard){app.innerHTML=dashboardHTML();paintGround();if(focusTarget)app.querySelector?.(focusTarget)?.focus?.({preventScroll:true});return;}
    const i = s.innings,
      bat = teamAt(i),
      inningsToShow = kind === "tests" ? [0, 1, 2, 3] : [0, 1],
      isBatUs = teamAt(i) === s.team,
      target = targetFor(i),
      remaining =
        kind === "tests"
          ? `Day ${s.day} of 5 · 90 overs/day · innings ${Math.floor(i / 2) + 1} of 2${i>1?" · worn pitch":""}${target ? ` · target ${target}` : ""}`
          : `${Math.max(0, limit - s.overs[i])} overs left${target ? ` · target ${target}` : ""}`;
    const scorecards=inningsToShow.filter(n=>s.score[n]!==null).map(n=>`<section class="panel"><h2>${esc(teamAt(n))} batting · innings ${Math.floor(n/2)+1}</h2>${s.batting?.[n]?.length?`<div class="table-wrap"><table class="scorecard"><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead><tbody>${s.batting[n].map(x=>`<tr><td>${esc(x.name)}${x.out?`<small class="how-out">${esc(x.how||'out')}</small>`:' *'}</td><td>${x.runs}</td><td>${x.balls}</td><td>${x.fours}</td><td>${x.sixes}</td></tr>`).join('')}</tbody></table></div>`:'<p class="note">No player has faced a ball yet.</p>'}${s.bowling?.[n]?.length?`<h3>Bowling</h3><div class="table-wrap"><table class="scorecard"><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>${s.bowling[n].map(x=>`<tr><td>${esc(x.name)}</td><td>${Math.floor(x.balls/6)}.${x.balls%6}</td><td>${x.runs}</td><td>${x.wickets}</td></tr>`).join('')}</tbody></table></div>`:''}</section>`).join('');
    const opponentCard=s.oppXI?.length?`<details class="panel"><summary>Opposition XI · ${esc(s.opp)}</summary><div class="opp-list">${s.oppXI.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<span><b>${p.slot}.</b> ${esc(p.n)} <small>${esc(p.role)}</small></span>`).join('')}</div></details>`:"";
    const groupTable=kind!=="tests"&&s.table&&s.groupPlayed<3?`<section class="panel"><h2>Group table</h2><div class="table-wrap"><table class="scorecard"><thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr></thead><tbody>${Object.values(s.table).sort((a,b)=>b.pts-a.pts||b.w-a.w).map(x=>`<tr><td>${esc(x.team)}${x.team===s.team?' · You':''}</td><td>${x.p}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${x.pts}</td></tr>`).join('')}</tbody></table></div><p class="note">Top two qualify · three fixtures each · 2 points for a win, 1 for a tie.</p></section>`:"";
    const playerScores=new Map();
    for(const innings of s.batting||[])for(const line of innings){const stat=playerScores.get(line.id)||{id:line.id,name:line.name,runs:0,wickets:0};stat.runs+=line.runs||0;playerScores.set(line.id,stat);}
    for(const innings of s.bowling||[])for(const line of innings){const stat=playerScores.get(line.id)||{id:line.id,name:line.name,runs:0,wickets:0};stat.wickets+=line.wickets||0;playerScores.set(line.id,stat);}
    const pom=[...playerScores.values()].sort((a,b)=>b.runs+b.wickets*20-(a.runs+a.wickets*20))[0];
    const star=pom&&inPlay(pom.name);
    const resultCard=s.done?`<section class="completed-result ${s.champion?'champion':s.result.includes('win')?'won':'loss'}"><div><small>${esc(s.stage)} · Full time</small><h2>${esc(s.champion?`${s.team} are champions!`:s.result.split(/ (?=Group points|Series: |Series result)/)[0])}</h2><p>${s.champion?`${esc(s.result)} `:''}${kind==='tests'?`Series ${s.series.wins}–${s.series.losses}–${s.series.draws} · ${s.day} days played.`:s.stage==='Group stage complete'?`${s.qualified?'Through to the semi-final':'Knocked out in the group stage'} · ${s.points} points`:s.nextGroup?`${s.points} group points`:''}</p></div>${pom?`<div class="mx-star">${face(star,'large')}<div><small>Player of the match</small><b>${esc(pom.name)}</b><small>${pom.runs||0} run${pom.runs===1?'':'s'}${pom.wickets?` · ${pom.wickets} wicket${pom.wickets===1?'':'s'}`:''}</small></div></div>`:''}<div class="mx-ends">${kind==='tests'&&s.seriesNext?`<button class="mx-main" data-series-next>Play Test ${s.round+2} of 3</button>`:''}${kind!=='tests'&&s.nextGroup?'<button class="mx-main" data-group-next>Play next group fixture</button>':''}${kind!=='tests'&&s.stage==="Group stage complete"&&s.qualified?'<button class="mx-main" data-semi-next>Play the semi-final</button>':''}${kind!=='tests'&&s.stage==='Semi-final'&&s.round===1?'<button class="mx-main" data-next>Play the Final</button>':''}<button class="mx-choice" data-dashboard-open>Season</button><button class="mx-choice" ${tournamentOver()?'data-reset':'data-restart'}>Start a new draft</button></div></section>`:'';
    const moments=`<section class="panel"><h2>Key moments</h2><ul class="log">${s.logs.map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Ready for the first ball.</li>'}</ul></section>`;
    const xiPanel=`<details class="panel"><summary>My XI · captain ${esc(s.picks.find(x=>s.captain!==null&&x.id===Number(s.captain))?.n||'not set')}</summary><p class="note">Batting positions are ordered top to tail · choose a captain for the team card.</p><label class="captain">Captain <select id="captain">${s.picks.slice().sort((a,b)=>a.slot-b.slot).map(p=>`<option value="${p.id}" ${s.captain!==null&&Number(s.captain)===p.id?'selected':''}>${p.slot}. ${esc(p.n)} · ${esc(p.role)}</option>`).join('')}</select></label></details>`;
    const historyPanel=s.history?.length?`<details class="panel"><summary>Completed match record · ${s.history.length}</summary>${s.history.map(h=>`<p><b>${esc(h.stage)}</b> vs ${esc(h.opponent)} · ${esc(h.result)} · ${h.score.filter(x=>x!==null).join('–')}</p>`).join('')}</details>`:"";
    const pictures=typeof window!=="undefined"&&window.CricketAvatar?`<button type="button" data-pictures>${window.CricketAvatar.mode()==="photos"?"Show cartoons":"Show photos"}</button>`:'';
    // A call waits until the last ball has landed.
    const due=s.done||fx?.waiting?.()?null:dueCall(), arrived=due&&callKey!==due.key;
    if(arrived)callAtMs=Date.now();
    callKey=due?due.key:"";
    const go=`<div class="mx-act mx-go">${playing?'<button type="button" class="mx-main" data-play aria-pressed="true">Pause</button>':'<button type="button" class="mx-main" data-ball>Play ball</button><button type="button" class="small" data-play aria-pressed="false">Auto</button>'}<button type="button" class="small" data-speed aria-label="Playback speed ${playbackSpeed}×">${playbackSpeed}×</button></div>`;
    const held=[".mx-score",".mx-now",".mx-tables"],node=q=>app.querySelector?.(q),before=held.map(q=>node(q)?.innerHTML),scrolled=node(".mx-card")?.scrollTop||0;
    if(document.body?.dataset)document.body.dataset.format=kind;
    fx?.setup({format:kind,ground:placeOf(),player:inPlay,squad:team=>(team===s.team?s.picks:team===s.opp?s.oppXI:[]).slice().sort((a,b)=>b.ov-a.ov)});
    app.innerHTML=`<div class="mx-score" role="group" aria-label="Score">${scoreBar(i,target)}</div><div class="mx-panel">${s.done?resultCard:`<div class="mx-now">${creaseHTML(i)}</div>${due?callHTML(due):captainPanel(i,isBatUs)+go}`}</div><aside class="mx-card" aria-label="Scorecard"><div class="mx-card-top"><h2>Scorecard</h2>${pictures}<button type="button" class="mx-close" data-card-close>Close</button></div><div class="mx-tables"><p class="mx-state">${esc(s.stage)} · ${groundOf()?`${esc(groundOf().name)}, ${esc(groundOf().city)} (${esc(Grounds.describe(groundOf()).text.toLowerCase())})`:esc(pitchOf().label)} · ${s.done?'Full time':`${esc(remaining)} · ${phase(Math.floor(s.balls/6))}`}</p>${scorecards}${moments}</div>${xiPanel}${historyPanel}${groupTable}${opponentCard}</aside>`;
    // Keep the old numbers on screen until the ball has landed, so the score never gives it away.
    if(fx&&!s.done&&before[0]!==undefined){
      const after=held.map(q=>node(q)?.innerHTML),swap=list=>held.forEach((q,n)=>{const el=node(q);if(el&&list[n]!==undefined)el.innerHTML=list[n];});
      if(fx.after("shown",()=>{if(s?.done||s?.dashboard)return;if(!due&&dueCall())render();else swap(after);}))swap(before);
    }
    const card=node(".mx-card");if(card)card.scrollTop=scrolled;
    [...(app.querySelectorAll?.(".mx-card details") || [])].forEach((node, index) => { node.open = !!expanded[index]; });
    const kept=focusTarget&&app.querySelector?.(focusTarget);
    if(kept)kept.focus?.({preventScroll:true});
    else if(due&&!document.body?.classList?.contains?.("card-open"))app.querySelector?.(".mx-ask .mx-choice")?.focus?.({preventScroll:true});
  }
  app.addEventListener("click", (e) => {
    const team = e.target.closest("[data-team]");
    if (team) {
      newState(team.dataset.team);
      return;
    }
    const pick=e.target.closest("[data-pick]");
    if(pick){const p=s.offers.find(x=>x.id===Number(pick.dataset.pick));if(p)takePick(p.id,p===shown()?shownSlot(p):bestSlot(p));return;}
    const show=e.target.closest("[data-show]");if(show){const id=Number(show.dataset.show);if(id!==shown().id){view={id,slot:null,flip:true};render();}return;}
    const step=e.target.closest("[data-slot-by]");if(step){const open=openSlots(),at=open.indexOf(shownSlot(shown()))+Number(step.dataset.slotBy);if(open[at]){view.slot=open[at];render();}return;}
    const pictures=e.target.closest("[data-pictures]");if(pictures){art?.setMode(pictures.dataset.pictures);if(pictures.dataset.pictures)track("pictures",{mode:pictures.dataset.pictures});render();return;}
    if(e.target.closest("[data-menu]")){menuDialog();return;}
    if(e.target.closest("[data-how-rated]")){ratingsDialog();return;}
    if(e.target.closest("[data-redraw-open]")){redrawDialog();return;}
    if(e.target.closest("[data-close]")){closeDialog();return;}
    if(e.target.closest("[data-redraw]")){redraw();return;}
    if(e.target.closest("[data-hold-redraw]")){s.draft.heldId=shown().id;redraw(true);return;}
    const move=e.target.closest("[data-move]");if(move){const [slot,by]=move.dataset.move.split(",").map(Number);moveSlot(slot,by);return;}
    const toss=e.target.closest("[data-toss]");if(toss){if(s.tossWon&&!s.score.some(x=>x!==null)){s.firstBatTeam=toss.dataset.toss==="bat"?s.team:s.opp;save();render();}return;}
    const reply=e.target.closest("[data-answer]");if(reply){answer(reply.dataset.answer);return;}
    const saver=e.target.closest("[data-saver]");if(saver){if(tooSoon())return;const id=Number(saver.dataset.saver);savers=savers.includes(id)?savers.filter(x=>x!==id):[...savers,id].slice(-2);render();return;}
    if(e.target.closest("[data-confirm]")){if(savers.length===2)answer(savers.slice());return;}
    const plan=e.target.closest("[data-plan]");if(plan){s.tactic=plan.dataset.plan;stats(S=>S.match.plan(kind,teamAt(s.innings)===s.team?"bat":"bowl",s.tactic));save();render();return;}
    const bowlerPick=e.target.closest("[data-bowler]");if(bowlerPick){s.bowler=bowlerPick.dataset.bowler===""?null:Number(bowlerPick.dataset.bowler);save();render();return;}
    const nextIn=e.target.closest("[data-next-in]");if(nextIn){s.nextIn=Number(nextIn.dataset.nextIn);save();render();return;}
    if(e.target.closest("[data-rating-toggle]")){s.showRatings=s.showRatings===false;save();render();return;}
    if(e.target.closest("[data-start]")){if(s.picks.length===11&&s.picks.some(p=>p.role==="WK")&&s.picks.filter(E.canBowl).length>=5){s.draftReady=true;track("season_start",{captain:s.picks.find(p=>p.id===Number(s.captain))?.n});beginMatch();toTop();}return;}
    if(e.target.closest("[data-live]")){s.dashboard=false;s.playMode="live";statsStart("live");playing=true;save();render();toTop();schedulePlayback();return;}
    if(e.target.closest("[data-moments]")){stopPlayback();s.dashboard=false;s.playMode="moments";statsStart("moments");save();if(dueCall())render();else moment();toTop();return;}
    if(e.target.closest("[data-instant]")){stopPlayback();s.dashboard=false;s.playMode="instant";statsStart("instant");if(!s.score.some(x=>x!==null))s.tactic="auto";quickComplete();toTop();return;}
    if(e.target.closest("[data-card-close]")){showCard(false);return;}
    if(e.target.closest("[data-pictures]")){const A=window.CricketAvatar;A.setMode(A.mode()==="photos"?"cartoon":"photos");render();return;}
    if(e.target.closest(".mx-skip summary")){stopPlayback();return;}
    if(e.target.closest("[data-play]")){playing=!playing;render();schedulePlayback();return;}
    if(e.target.closest("[data-speed]")){playbackSpeed=playbackSpeed===1?2:playbackSpeed===2?4:1;render();schedulePlayback();return;}
    if (e.target.closest("[data-ball]")) {stopPlayback();if(dueCall()&&typeof window!=="undefined"&&window.MatchFX?.waiting())return;ball(s.tactic);}
    for (const [hook, skip] of [["over","over"],["moment","moment"],["session","session"],["quick","instant"]]) if (e.target.closest(`[data-${hook}]`)) stats(S=>S.match.skip(kind,skip));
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
    const dashboardTab=e.target.closest("[data-dashboard-tab]");if(dashboardTab){stopPlayback();s.dashboardTab=dashboardTab.dataset.dashboardTab;track("tab",{tab:s.dashboardTab});save();render();return;}
    if(e.target.closest("[data-resume]")){stopPlayback();s.dashboard=false;save();render();return;}
    if(e.target.closest("[data-restart]")){closeDialog();confirmRestart();return;}
    if(e.target.closest("[data-restart-cancel]")){document.querySelector("#restartModal")?.remove();return;}
    if (e.target.closest("[data-reset]")) {
      stopPlayback();
      stats(S=>{const from=!s.draftReady?"draft":tournamentOver()?"over":!s.done&&s.score.some(x=>x!==null)?"match":"season";if(from==="match")S.match.leave(kind);S.match.drop(kind);track("restart",{from});});
      s = null;
      try {
        localStorage.removeItem(key);
      } catch {}
      render();
    }
  });
  app.addEventListener("change", (e) => {
    if (e.target.id === "captain") {s.captain=Number(e.target.value);save();track("captain",{player:s.picks.find(p=>p.id===s.captain)?.n});}
    const call=e.target.dataset?.call;
    if(call){s[call==="next"?"nextIn":"bowler"]=e.target.value===""?null:Number(e.target.value);save();}
  });
  function showCard(open){document.body.classList.toggle("card-open",open);(open?app.querySelector("[data-card-close]"):document.getElementById("matchCard"))?.focus();}
  document.getElementById?.("matchCard")?.addEventListener("click",()=>{stopPlayback();showCard(true);});
  document.addEventListener?.("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("card-open"))showCard(false);});
  // Choosing a player pauses the match, so the list is not redrawn while it is open.
  app.addEventListener("focusin",e=>{if(e.target.dataset?.call&&playing)stopPlayback();});
  if(typeof window!=="undefined")window.addEventListener?.("resize",()=>{if(s?.dashboard)paintGround();});
  document.getElementById?.("matchSeason")?.addEventListener("click",()=>{if(!s)return;stopPlayback();s.dashboard=true;s.dashboardTab="Season";save();render();});
  app.addEventListener("pointerdown", () => { touching = true; });
  if (typeof window !== "undefined") for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, () => { setTimeout(() => { touching = false; }, 0); });
  document.addEventListener?.("visibilitychange", () => { if (document.hidden) stopPlayback(); });
  if (typeof window !== "undefined") window.addEventListener("pagehide", stopPlayback);
  // The sound button belongs to match-fx.js, which has already updated it by the time the click gets here.
  document.addEventListener?.("click",e=>{const b=e.target.closest?.(".fx-sound");if(b)track("sound",{on:b.getAttribute("aria-pressed")==="true"?"on":"off"});});
  migrate();
  if (s?.done && !s.banked) { bankTrophy(); if (s.banked) save(); }
  render();
})();
