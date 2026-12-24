// The parts that used to be made up: how batters get out, byes, other teams' results, Super Overs and the follow-on.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
for (const f of ["players.js", "grounds.js", "engine.js"]) vm.runInThisContext(fs.readFileSync("cricket/" + f, "utf8"));
const source = ["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n");
const E = CricketEngine;
const random = (seed) => () => { const x = E.next(seed); seed = x.state; return x.value; };
const xi = (format, country) => {
  const all = CricketPlayers.build(format).filter((p) => p.country === country).sort((a, b) => b.ov - a.ov), take = (role, n) => all.filter((p) => p.role === role).slice(0, n);
  return [...take("BAT", 4), ...take("WK", 1), ...take("AR", 2), ...take("BWL", 4)];
};
function browser(kind, saved) {
  const key = `cricket-${kind}-save-v1`, store = new Map(saved ? [[key, JSON.stringify(saved)]] : []), handlers = {};
  const app = { innerHTML: "", querySelector: () => null, addEventListener: (type, fn) => { handlers[type] = fn; } }, math = Object.create(Math);
  math.random = () => 0.4;
  vm.runInNewContext(source, { console, setTimeout, clearTimeout, Math: math, location: { pathname: `/cricket/${kind}/` }, document: { querySelector: (q) => (q === "#app" ? app : null), addEventListener() {} },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
  return { app, state: () => JSON.parse(store.get(key)), click: (selector, dataset = {}) => handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } }) };
}
function started(kind) {
  const game = browser(kind);
  game.click("[data-team]", { team: "South Africa" });
  for (let i = 0; i < 11; i++) game.click("[data-pick]", { pick: String(game.state().offers[0].id) });
  game.click("[data-start]");
  return game;
}

test("wickets fall the way they really do", () => {
  for (const [format, lbw] of [["t20", 0.066], ["odi", 0.096], ["tests", 0.155]]) {
    const rnd = random(9), side = xi(format, "Australia"), bat = xi(format, "India")[0], keeper = side.find((p) => p.role === "WK"), count = {};
    let n = 0;
    for (const bowler of side.filter(E.canBowl)) for (let i = 0; i < 60000; i++) {
      const hit = E.deliver(format, { batter: bat, bowler, phase: 1, batPlan: "balanced", bowlPlan: "balanced", faced: 30, fielders: side }, rnd);
      if (hit.type !== "W") continue;
      n++; count[hit.how] = (count[hit.how] || 0) + 1;
      if (hit.how === "stumped") assert.equal(hit.fielder.id, keeper.id);
      if (hit.how === "stumped" && !E.isSpin(bowler)) count.fast = (count.fast || 0) + 1;
    }
    assert.ok(Math.abs(count.lbw / n - lbw) < 0.035, `${format} lbw ${count.lbw / n}`);
    assert.ok(count.stumped > 0 && (count.fast || 0) < count.stumped * 0.1, "stumpings are for spinners");
    assert.ok(count.caught / n > 0.55 && count.caught / n < 0.75);
  }
});

test("good catchers take more of the catches", () => {
  const all = CricketPlayers.build("tests"), of = (name) => all.find((p) => p.n === name);
  assert.ok(of("Steve Smith").catches > 1.8 && of("Dale Steyn").catches < 0.7);
});

test("every run belongs to a batter or to the extras, and byes are not the bowler's", () => {
  for (const kind of ["t20", "odi", "tests"]) {
    const game = started(kind);
    game.click("[data-quick]");
    const s = game.state();
    s.score.forEach((runs, i) => {
      if (runs === null) return;
      assert.equal(s.batting[i].reduce((n, b) => n + b.runs, 0) + s.extras[i], runs, `${kind} innings ${i + 1}`);
      assert.ok(s.bowling[i].reduce((n, b) => n + b.runs, 0) <= runs);
    });
  }
});

test("other teams really play: the table adds up and the better side wins more", () => {
  const game = started("t20");
  for (let round = 1; round <= 3; round++) {
    game.click("[data-quick]");
    const s = game.state(), rows = Object.values(s.table);
    assert.equal(s.others.length, round);
    assert.ok(rows.every((x) => x.p === round), "everyone has played the same number");
    assert.equal(rows.reduce((n, x) => n + x.pts, 0), round * 4);
    assert.ok(Math.abs(rows.reduce((n, x) => n + x.rf - x.ra, 0)) < 1e-9);
    if (round < 3) game.click("[data-group-next]");
  }
  const rnd = random(3), a = xi("t20", "Australia"), b = xi("t20", "Sri Lanka");
  let wins = 0;
  for (let i = 0; i < 300; i++) { const x = E.innings("t20", { bats: a, bowls: b, rnd }), y = E.innings("t20", { bats: b, bowls: a, rnd, target: x.runs + 1 }); wins += x.runs > y.runs; }
  assert.ok(wins > 180, `Australia won ${wins} of 300`);
});

test("a Super Over is six balls and two wickets", () => {
  const rnd = random(4), a = xi("t20", "India"), b = xi("t20", "England");
  let runs = 0;
  for (let i = 0; i < 2000; i++) { const x = E.innings("t20", { bats: a, bowls: b, rnd, superOver: true }); assert.ok(x.balls <= 6 && x.wickets <= 2); runs += x.runs; }
  assert.ok(runs / 2000 > 8 && runs / 2000 < 14, `averaged ${runs / 2000}, real ones 11.3`);
});

function lead(first, second) {
  const s = started("tests").state();
  return { ...s, dashboard: false, playMode: "live", firstBatTeam: first === "us" ? s.team : s.opp, innings: 1, score: [500, second, null, null], wickets: [10, 9, 0, 0], balls: 300, inningsBalls: [700, 300, 0, 0], totalBalls: 1000, day: 2, tactic: "balanced", dayEnds: [540, 1080, 1620, 2160, 2700], overBowlerNo: -1 };
}
function untilNextInnings(game) { for (let i = 0; i < 400 && game.state().innings === 1; i++) game.click("[data-ball]"); return game.state(); }

test("two hundred ahead, you may enforce the follow-on", () => {
  const game = browser("tests", lead("us", 150));
  assert.equal(untilNextInnings(game).innings, 2);
  assert.match(game.app.innerHTML, /Make them bat again\?/);
  game.click("[data-answer]", { answer: "again" });
  let s = game.state();
  assert.equal(s.followOn, true);
  game.click("[data-ball]");
  s = game.state();
  assert.ok(s.oppXI.some((p) => p.id === s.batting[2][0]?.id) || !s.batting[2].length, "the other side bats third");
  game.click("[data-quick]");
  s = game.state();
  assert.equal(s.done, true);
  assert.match(s.result, /by an innings and \d+ runs?|by \d+ (runs?|wickets?)|drawn|tied/);
});

test("you can also bat yourself, and a small lead asks nothing", () => {
  const game = browser("tests", lead("us", 150));
  untilNextInnings(game);
  game.click("[data-answer]", { answer: "bat" });
  assert.equal(game.state().followOn, false);
  assert.doesNotMatch(game.app.innerHTML, /Make them bat again/);
  const small = browser("tests", lead("us", 450));
  untilNextInnings(small);
  assert.doesNotMatch(small.app.innerHTML, /Make them bat again/);
});
