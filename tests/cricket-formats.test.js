const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
require("../cricket/engine.js");

const source = ["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n");
function browser(path, seed = 0.5, saved = null) {
  const handlers = {};
  const store = new Map(saved ? Object.entries(saved) : []);
  const app = {
    innerHTML: "",
    slot: 1,
    querySelector() { return { value: this.slot }; },
    addEventListener(type, fn) {
      handlers[type] = fn;
    },
  };
  const math = Object.create(Math);
  math.random = () => seed;
  const context = {
    location: { pathname: path },
    document: { querySelector: () => app },
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: (key) => store.delete(key),
    },
    Math: math,
    console,
  };
  vm.runInNewContext(source, context);
  function click(selector, dataset = {}) {
    const target = {
      closest: (query) => (query === selector ? { dataset } : null),
    };
    handlers.click({ target });
  }
  function draft(openLive = true) {
    while (JSON.parse(store.get("cricket-" + (path.includes("/odi/")?"odi":path.includes("/tests/")?"tests":"t20") + "-save-v1")).picks.length < 11) {
      const key="cricket-"+(path.includes("/odi/")?"odi":path.includes("/tests/")?"tests":"t20")+"-save-v1", state=JSON.parse(store.get(key));
      const needKeeper=!state.picks.some(p=>p.role==="WK"), bowl=state.picks.filter(p=>["BWL","AR"].includes(p.role)).length;
      const pick=state.offers.find(p=>needKeeper?p.role==="WK":bowl<5?["BWL","AR"].includes(p.role):p.role==="BAT")||state.offers[0];
      app.slot=Array.from({length:11},(_,i)=>i+1).find(n=>!state.picks.some(p=>p.slot===n));
      click("[data-pick]",{pick:String(pick.id)});
    }
    click("[data-start]");
    if(openLive) click("[data-live]");
  }
  return { app, click, store, draft };
}

test("format starts one innings per side and keeps an intermediate final round", () => {
  const game = browser("/cricket/t20/");
  assert.match(game.app.innerHTML, /Pick your country/);
  game.click("[data-team]", { team: "South Africa" });
  assert.match(game.app.innerHTML, /Pick 1 of 11/);
  game.draft();
  assert.match(game.app.innerHTML, /Group fixture 1 of 3/);
  const state = JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.innings, 0);
  assert.notEqual(state.opp, "South Africa");
});

test("ODI shows 50 overs and clear 10/40 over phases", () => {
  const game = browser("/cricket/odi/");
  assert.match(game.app.innerHTML, /Pick your country/);
  game.click("[data-team]", { team: "India" });
  assert.match(game.app.innerHTML, /Pick 1 of 11/);
  game.draft();
  let state = JSON.parse(game.store.get("cricket-odi-save-v1"));
  state.innings = 0;
  state.balls = 10 * 6;
  state.overs[0] = 10;
  game.store.set("cricket-odi-save-v1", JSON.stringify(state));
  const middle = browser("/cricket/odi/", 0.5, Object.fromEntries(game.store));
  middle.click("[data-over]");
  assert.match(middle.app.innerHTML, /Middle overs/);
});

test("Test declaration starts the fourth innings with the aggregate chase target", () => {
  const saved = {
    "cricket-tests-save-v1": JSON.stringify({
      team: "South Africa",
      opp: "India",
      round: 0,
      stage: "Five-day fixture",
      done: false,
      champion: false,
      innings: 2,
      score: [100, 80, 20, 0],
      overs: [30, 25, 10, 0],
      wickets: [3, 4, 1, 0],
      balls: 60,
      day: 2,
      totalBalls: 360,
      logs: [],
      result: "",
      tactic: "balanced",
      seed: 12,
    }),
  };
  const game = browser("/cricket/tests/", 0.5, saved);
  game.click("[data-declare]");
  const state = JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.equal(state.innings, 3);
  assert.match(game.app.innerHTML, /target 41/);
});

test("a Test finishing on the last ball of day five is a draw", () => {
  const saved = {
    "cricket-tests-save-v1": JSON.stringify({
      team: "South Africa",
      opp: "India",
      round: 0,
      stage: "Five-day fixture",
      done: false,
      champion: false,
      innings: 3,
      score: [100, 50, 100, 0],
      overs: [30, 20, 30, 0],
      wickets: [4, 5, 4, 0],
      balls: 539,
      day: 5,
      totalBalls: 2699,
      logs: [],
      result: "",
      tactic: "balanced",
      seed: 12,
    }),
  };
  const game = browser("/cricket/tests/", 0.5, saved);
  game.click("[data-ball]");
  const state = JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.equal(state.done, true);
  assert.match(state.result, /drawn as time runs out on day five/);
  assert.equal(state.series.draws, 1);
  assert.match(game.app.innerHTML,/Play Test 2 of 3/);
  game.click("[data-series-next]");
  const next=JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.equal(next.stage,"Test 2 of 3");
  assert.equal(next.totalBalls,0);
  assert.equal(next.day,1);
});

test("a wide adds a run without using a legal ball and appears in the live over", () => {
  let seed=1;
  while(CricketEngine.next(seed).value>=CricketEngine.FORMATS.tests.wide[1])seed++;
  const saved={"cricket-tests-save-v1":JSON.stringify({team:"South Africa",opp:"India",stage:"Test 1 of 3",round:0,innings:0,firstBatTeam:"South Africa",score:[0,null,null,null],overs:[0,0,0,0],wickets:[0,0,0,0],extras:[0,0,0,0],balls:5,inningsBalls:[5,0,0,0],totalBalls:5,day:1,seed,logs:[],result:"",tactic:"balanced",picks:[],oppXI:[],batting:[[],[],[],[]],bowling:[[],[],[],[]],battingPair:[[0,1],[0,1],[0,1],[0,1]],overEvents:[[],[],[],[]],overEventNo:[0,-1,-1,-1]})};
  const game=browser("/cricket/tests/",.5,saved);game.click("[data-ball]");
  const state=JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.ok(state.score[0]>=1&&state.score[0]<=5);assert.equal(state.extras[0],state.score[0]);assert.equal(state.balls,5);assert.equal(state.totalBalls,5);
  assert.deepEqual(state.overEvents[0],["Wd"]);
  assert.match(game.app.innerHTML,/Wd/);
});

test("a limited-overs group records fixtures and updates its table", () => {
  const teams=["South Africa","India","Australia","England"];
  const table=Object.fromEntries(teams.map(team=>[team,{team,p:0,w:0,d:0,l:0,pts:0}]));
  const saved={"cricket-t20-save-v1":JSON.stringify({team:teams[0],opp:teams[1],round:0,groupPlayed:0,groupOpps:teams.slice(1),table,points:0,stage:"Group fixture 1 of 3",done:false,champion:false,draftReady:true,picks:[],innings:0,score:[null,null,null,null],overs:[0,0,0,0],wickets:[0,0,0,0],balls:0,day:1,totalBalls:0,logs:[],result:"",tactic:"balanced",seed:41})};
  const game=browser("/cricket/t20/",.5,saved);
  assert.match(game.app.innerHTML,/Group table/);
  game.click("[data-quick]");
  let state=JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.groupPlayed,1);
  assert.equal(state.table[teams[0]].p,1);
  assert.ok(state.nextGroup);
});

test("top two group finishers advance to a distinct semi-final", () => {
  const table={"South Africa":{team:"South Africa",p:2,w:2,d:0,l:0,pts:4},India:{team:"India",p:2,w:1,d:0,l:1,pts:2},Australia:{team:"Australia",p:2,w:1,d:0,l:1,pts:2},England:{team:"England",p:2,w:0,d:0,l:2,pts:0}};
  const saved={"cricket-odi-save-v1":JSON.stringify({team:"South Africa",opp:"England",round:0,groupPlayed:2,groupOpps:["India","Australia","England"],table,points:4,qualified:false,stage:"Group fixture 3 of 3",done:false,champion:false,draftReady:true,picks:[],innings:0,score:[null,null,null,null],overs:[0,0,0,0],wickets:[0,0,0,0],balls:0,day:1,totalBalls:0,logs:[],result:"",tactic:"balanced",seed:73})};
  const game=browser("/cricket/odi/",.6,saved);
  game.click("[data-quick]");
  let state=JSON.parse(game.store.get("cricket-odi-save-v1"));
  assert.equal(state.groupPlayed,3);assert.equal(state.qualified,true);
  game.click("[data-semi-next]");
  state=JSON.parse(game.store.get("cricket-odi-save-v1"));
  assert.equal(state.stage,"Semi-final");
  assert.ok(!state.groupOpps.includes(state.opp));
});

test("historical opposition XI and both teams populate player scorecards", () => {
  const game=browser("/cricket/t20/",.17);
  game.click("[data-team]",{team:"South Africa"});
  let state=JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.offers.length,5);
  game.draft();
  state=JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.picks.length,11);
  assert.ok(state.picks.some(p=>p.role==="WK"));
  assert.ok(state.picks.filter(p=>["BWL","AR"].includes(p.role)).length>=5);
  assert.equal(state.oppXI.length,11);
  game.click("[data-quick]");
  state=JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.ok(state.batting[0].length>0&&state.batting[1].length>0);
  assert.ok(state.bowling[0].length>0&&state.bowling[1].length>0);
  assert.equal(state.history.length,1);
});

test("three Test fixtures retain series results and reset each five-day clock", () => {
  const game=browser("/cricket/tests/",.31);
  game.click("[data-team]",{team:"India"});game.draft();
  for(let fixture=0;fixture<3;fixture++){
    game.click("[data-quick]");
    const state=JSON.parse(game.store.get("cricket-tests-save-v1"));
    assert.equal(state.round,fixture);
    assert.equal(state.seriesNext,fixture<2);
    if(fixture<2){game.click("[data-series-next]");const next=JSON.parse(game.store.get("cricket-tests-save-v1"));assert.equal(next.day,1);assert.equal(next.totalBalls,0);}
  }
  const final=JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.equal(final.history.length,3);
  assert.equal(final.series.wins+final.series.losses+final.series.draws,3);
});

test("a semi-final winner can enter one distinct final and gets no false final prompt", () => {
  let completed = false;
  for (let n = 1; n <= 12 && !completed; n++) {
    const save={"cricket-t20-save-v1":JSON.stringify({team:"South Africa",opp:"India",round:0,stage:"Semi-final",groupPlayed:3,points:4,qualified:true,done:false,champion:false,draftReady:true,picks:[],innings:0,score:[null,null,null,null],overs:[0,0,0,0],wickets:[0,0,0,0],balls:0,day:1,totalBalls:0,logs:[],result:"",tactic:"balanced",seed:n*31,table:{}})};
    const game = browser("/cricket/t20/", n / 13, save);
    game.click("[data-quick]");
    let state = JSON.parse(game.store.get("cricket-t20-save-v1"));
    if (state.round !== 1) continue;
    assert.match(game.app.innerHTML, /Play the Final/);
    const semiOpponent = state.opp;
    game.click("[data-next]");
    state = JSON.parse(game.store.get("cricket-t20-save-v1"));
    assert.equal(state.stage, "Final");
    assert.notEqual(state.opp, semiOpponent);
    game.click("[data-quick]");
    assert.doesNotMatch(game.app.innerHTML, /data-next/);
    if (state.champion) assert.match(game.app.innerHTML, /Trophy lifted/);
    completed = true;
  }
  assert.equal(
    completed,
    true,
    "at least one deterministic seed should win the semi-final",
  );
});

test("limited overs quick simulation stops after exactly two innings", () => {
  const game = browser("/cricket/t20/", 0.5);
  game.click("[data-team]", { team: "South Africa" });
  game.draft();
  game.click("[data-quick]");
  const state = JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.done, true);
  assert.equal(state.score[2], null);
  assert.equal(state.score[3], null);
  assert.doesNotMatch(game.app.innerHTML, /Instant result/);
});

test("a team trailing by an innings and runs loses when its second innings ends", () => {
  const saved = {
    "cricket-tests-save-v1": JSON.stringify({
      team: "South Africa",
      opp: "India",
      round: 0,
      stage: "Five-day fixture",
      done: false,
      champion: false,
      innings: 2,
      score: [100, 150, 10, 0],
      overs: [30, 40, 5, 0],
      wickets: [3, 5, 9, 0],
      balls: 30,
      day: 3,
      totalBalls: 900,
      logs: [],
      result: "",
      tactic: "balanced",
      seed: 12,
    }),
  };
  const game = browser("/cricket/tests/", 0.5, saved);
  game.click("[data-declare]");
  const state = JSON.parse(game.store.get("cricket-tests-save-v1"));
  assert.equal(state.done, true);
  assert.match(state.result, /India win by an innings and 40 runs/);
});

test("simulate over stops at the limited-overs innings boundary", () => {
  const saved = {
    "cricket-t20-save-v1": JSON.stringify({
      team: "South Africa",
      opp: "India",
      round: 0,
      stage: "Semi-final",
      done: false,
      champion: false,
      innings: 0,
      score: [100, null, null, null],
      overs: [19, 0, 0, 0],
      wickets: [2, 0, 0, 0],
      balls: 119,
      day: 1,
      totalBalls: 119,
      logs: [],
      result: "",
      tactic: "balanced",
      seed: 12,
    }),
  };
  const game = browser("/cricket/t20/", 0.5, saved);
  game.click("[data-over]");
  const state = JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.innings, 1);
  assert.equal(state.balls, 0);
  assert.equal(state.score[1], 0);
});

test("international routes use SA20 presentation assets and shared verified portraits", () => {
  for (const route of ["t20", "odi", "tests"]) {
    const html = fs.readFileSync(`cricket/${route}/index.html`, "utf8");
    assert.match(html, /\/cricket\/sa20\/game\.css/);
    assert.match(html, /\/cricket\/portraits\.js/);
  }
  const portraits = fs.readFileSync("cricket/portraits.js", "utf8");
  assert.match(portraits, /"Jos Buttler"/);
  assert.match(portraits, /"Kagiso Rabada"/);
  assert.match(source, /data-dashboard-tab/);
  assert.match(source, /class="phase2-modes"/);
  assert.match(source, /data-ball>Play ball/);
  assert.match(source, /data-moment/);
  assert.match(source, /data-quick/);
  for (const route of ["t20", "odi", "tests"]) {
    const html = fs.readFileSync(`cricket/${route}/index.html`, "utf8");
    assert.ok(html.indexOf("/cricket/players.js") < html.indexOf("/cricket/avatars.js") && html.indexOf("/cricket/avatars.js") < html.indexOf("/cricket/play.js"), route);
    for (const css of ["look", "avatars", "draft"]) assert.match(html, new RegExp(`/cricket/${css}\\.css`), route);
  }
});

test("the draft shows the tapped card and adds it at the chosen spot", () => {
  const game = browser("/cricket/t20/"), state = () => JSON.parse(game.store.get("cricket-t20-save-v1"));
  game.click("[data-team]", { team: "South Africa" });
  const third = state().offers[2];
  game.click("[data-show]", { show: String(third.id) });
  assert.match(game.app.innerHTML, new RegExp(`<h2>${third.n}</h2>`));
  const spot = () => Number(game.app.innerHTML.match(/Bats at <b>(\d+)/)[1]);
  const best = spot(), by = best === 11 ? -1 : 1;
  game.click("[data-slot-by]", { slotBy: String(by) });
  assert.equal(spot(), best + by);
  game.click("[data-pick]", { pick: String(third.id) });
  assert.equal(state().picks[0].n, third.n);
  assert.equal(state().picks[0].slot, best + by);
});

test("keeping one card redraws the other four and uses both redraws", () => {
  const game = browser("/cricket/odi/"), state = () => JSON.parse(game.store.get("cricket-odi-save-v1"));
  game.click("[data-team]", { team: "India" });
  const before = state().offers.map((p) => p.id);
  game.click("[data-show]", { show: String(before[1]) });
  game.click("[data-hold-redraw]");
  assert.equal(state().rerolls, 0);
  assert.deepEqual(state().offers.map((p) => p.id).filter((id) => before.includes(id)), [before[1]]);
});

test("a series win adds one trophy, once", () => {
  const save = { team: "South Africa", opp: "India", round: 2, stage: "Test 3 of 3", done: false, champion: false, innings: 3, score: [100, 50, 100, 0], overs: [30, 20, 30, 0], wickets: [4, 5, 4, 0], balls: 539, day: 5, totalBalls: 2699, logs: [], result: "", tactic: "balanced", seed: 12, series: { wins: 1, losses: 0, draws: 1 } };
  const game = browser("/cricket/tests/", 0.5, { "cricket-tests-save-v1": JSON.stringify(save) });
  game.click("[data-ball]");
  assert.deepEqual(JSON.parse(game.store.get("cricket-trophies")), { tests: 1 });
  const again = browser("/cricket/tests/", 0.5, Object.fromEntries(game.store));
  assert.deepEqual(JSON.parse(again.store.get("cricket-trophies")), { tests: 1 });
  const lost = browser("/cricket/tests/", 0.5, { "cricket-tests-save-v1": JSON.stringify({ ...save, series: { wins: 0, losses: 1, draws: 1 } }) });
  lost.click("[data-ball]");
  assert.equal(lost.store.has("cricket-trophies"), false);
});

test("a drafted XI reaches the season fixture and each match mode has a distinct action", () => {
  const game=browser("/cricket/t20/");
  game.click("[data-team]",{team:"South Africa"});
  game.draft(false);
  assert.match(game.app.innerHTML,/data-live>Play match</);
  assert.match(game.app.innerHTML,/data-moments>/);
  assert.match(game.app.innerHTML,/data-instant>/);
  assert.match(game.app.innerHTML,/Key Moments/);
  assert.match(game.app.innerHTML,/Instant Result/);
  game.click("[data-moments]");
  assert.match(game.app.innerHTML,/callTitle/);
  game.click("[data-answer]",{answer:"balanced"});
  assert.ok(JSON.parse(game.store.get("cricket-t20-save-v1")).balls>0);
  game.click("[data-instant]");
  assert.equal(JSON.parse(game.store.get("cricket-t20-save-v1")).done,true);
  assert.match(game.app.innerHTML,/completed-result/);
});

test("Key Moments uses a few resumable stops in limited and Test matches", () => {
  // T20 stops at overs 6 and 16 of each innings, where its calls are, and at each innings end.
  for(const [route,most] of [["t20",6],["tests",4]]){
    const game=browser(`/cricket/${route}/`,.4);
    game.click("[data-team]",{team:"India"});game.draft(false);game.click("[data-moments]");
    // T20 opens with the powerplay call, and the answer plays on to the next stop.
    if(route==="t20")game.click("[data-answer]",{answer:"balanced"});
    let state=JSON.parse(game.store.get(`cricket-${route}-save-v1`));
    assert.equal(state.momentStopCount,1);
    const resumed=browser(`/cricket/${route}/`,.6,Object.fromEntries(game.store));
    let stops=1;
    while(!JSON.parse(resumed.store.get(`cricket-${route}-save-v1`)).done&&stops<most){resumed.click("[data-moment]");stops++;}
    state=JSON.parse(resumed.store.get(`cricket-${route}-save-v1`));
    assert.equal(state.done,true,`${route} should reach a completed result by stop ${most}`);
    assert.ok(stops<=most);
  }
});
test("new batters start slowly and settle, in every format", () => {
  const E = CricketEngine;
  for (const format of ["t20", "odi", "tests"]) {
    const at = (faced) => E.settling(format, faced);
    assert.ok(at(0).run < -0.2 && at(E.SET_AFTER[format]).run > -0.02, format);
    assert.ok(at(1000).run > at(E.SET_AFTER[format]).run, format);
    for (let n = 0; n < 300; n++) assert.ok(Number.isFinite(at(n).run + at(n).out));
  }
  assert.ok(E.settling("tests", 0).out > E.settling("tests", 60).out, "in Tests a new batter is easier to get out");
});
test("a Test pitch wears, and helps spinners most", () => {
  const E = CricketEngine, risk = (style, innings, f = "tests") => E.odds(f, { batter: { bat: 82, power: 78 }, bowler: { bwl: 85, style }, phase: 1, innings, faced: 40 }).risk;
  const spin = risk("Right-arm offbreak spin", 3) / risk("Right-arm offbreak spin", 0), pace = risk("Right-arm fast", 3) / risk("Right-arm fast", 0);
  assert.ok(spin > 1.3 && pace > 1.1 && spin > pace);
  assert.equal(risk("Right-arm fast", 1, "odi"), risk("Right-arm fast", 0, "odi"));
});
test("rain takes time from Tests, more often in England than in India", () => {
  const E = CricketEngine; let state = 7; const rnd = () => { const x = E.next(state); state = x.state; return x.value; };
  const lost = (country) => { let sum = 0; for (let i = 0; i < 1500; i++) { const d = E.testDays(country, rnd); assert.equal(d.length, 5); d.forEach((x, k) => assert.ok(x % 6 === 0 && x > 0 && x - (d[k - 1] || 0) >= 0 && x - (d[k - 1] || 0) <= 540)); sum += 450 - d[4] / 6; } return sum / 1500; };
  const england = lost("England"), india = lost("India");
  assert.ok(england > india + 15 && india > 8 && england < 75, `${england} ${india}`);
});
test("captains declare with a big lead, and hardly ever with a small one", () => {
  const p = (lead, left, i = 2) => CricketEngine.declares(i, { score: 300, lead, left, wickets: 5 });
  assert.ok(p(500, 150) > 0.05 && p(200, 200) < 0.002 && p(400, 100) > p(400, 200) && p(-20, 100) === 0 || p(-20, 100) < 1e-6);
  assert.equal(p(500, 100, 3), 0, "never in the last innings");
});
