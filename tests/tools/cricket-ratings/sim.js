const C=[{},{},{}],COUNT=(s,k,o)=>{const c=C[s.phase]||C[1];c.all=(c.all||0)+1;c[k]=(c[k]||0)+1;if(o){const r=s.freeHit?o.risk*.08:o.risk;c.W=(c.W||0)+r;for(const [a,b] of [['r1','single'],['r2','two'],['r3','three'],['r4','four'],['r6','six']])c[a]=(c[a]||0)+(1-r)*o[b]}};
// No single tactic should win nearly everything. Seeded, so results are repeatable.
const test = (()=>{});
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = new vm.Script(["sa20/phase1-core.js", "players.js", "grounds.js","engine.js", "play.js"].map((f) => fs.readFileSync((process.env.R||"")+"cricket/"+f, "utf8")).join("\n").replace("if (extra < wide) return","if (extra < wide) COUNT(situation,'wide'); if (extra < wide) return").replace("{ const bat =","{ COUNT(situation,'nb'); const bat =").replace("const o = odds(format, situation),","COUNT(situation,'ball',odds(format, situation));const o = odds(format, situation),").replace(/const FORMATS = \{[\s\S]*?\n  \};/,m=>process.env.F?"const FORMATS = "+process.env.F+";":m).replace(/(const FORMATS = )/,"$1"));

// Drafting is the slow part, so each format drafts a few sides once and replays matches with them.
const SIDES = 10, sides = {};
function browser(kind, seed, saved) {
  const handlers = {}, key = `cricket-${kind}-save-v1`, store = new Map(saved ? [[key, saved]] : []);
  const app = { innerHTML: "", addEventListener: (type, fn) => { handlers[type] = fn; } };
  const math = Object.create(Math);
  math.random = () => seed;
  script.runInNewContext({
    // Keep the state as an object: serialising it every ball makes this test slow.
    JSON: { stringify: (x) => x, parse: (x) => x },
    Math: math, console, COUNT, Infinity,
    location: { pathname: `/cricket/${kind}/` },
    document: { querySelector: (q) => (q === "#app" ? app : null) },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  });
  return { state: () => store.get(key), click: (selector, dataset = {}) => handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } }) };
}
function draft(kind, seed) {
  const { state, click } = browser(kind, seed);
  click("[data-team]", { team: "South Africa" });
  while (state().picks.length < 11) {
    const count = state().picks.length, wanted = count < 6 ? ["BAT", "WK", "AR", "BWL"] : ["BWL", "AR", "WK", "BAT"];
    for (const p of [...state().offers].sort((a, b) => wanted.indexOf(a.role) - wanted.indexOf(b.role) || b.ov - a.ov)) {
      click("[data-pick]", { pick: String(p.id) });
      if (state().picks.length > count) break;
    }
    assert.ok(state().picks.length > count, "the draft must never get stuck");
  }
  return JSON.stringify(state());
}
function play(kind, n, batting, bowling) {
  sides[kind] ||= Array.from({ length: SIDES }, (_, i) => draft(kind, (i + 0.5) / SIDES));
  const saved = JSON.parse(sides[kind][n % SIDES]);
  saved.seed = n * 7919 + 1;
  const { state, click } = browser(kind, 0.5, saved);
  click("[data-start]");
  for (let overs = 0; !state().done && overs < 700; overs++) {
    const s = state(), usBatting = ((s.innings % 2 === 0) !== (s.innings > 1 && !!s.followOn)) === (s.firstBatTeam === s.team);
    s.tactic = usBatting ? batting : bowling;
    click("[data-over]");
  }
  assert.equal(state().done, true);
  return state();
}
function winRate(kind, matches, batting, bowling) {
  let wins = 0;
  for (let i = 0; i < matches; i++) if (play(kind, i, batting, bowling).history[0].result.startsWith("South Africa win")) wins++;
  return wins / matches;
}


const [,,kind,n,plan="auto/auto",off="0"]=process.argv,[a,b]=plan.split("/"),I=[[],[],[],[]],R={win:0,ch:0,de:0,dr:0};
for(let i=0;i<+n;i++){const s=play(kind,i+ +off,a,b);s.score.forEach((x,q)=>x!=null&&I[q].push([x,s.wickets[q],s.inningsBalls[q]]));const t=s.history[0].result;R.win+=t.startsWith("South Africa win");/wicket/.test(t)?R.ch++:/ run|innings/.test(t)?R.de++:R.dr++}
console.log(JSON.stringify({kind,C,I,R}))