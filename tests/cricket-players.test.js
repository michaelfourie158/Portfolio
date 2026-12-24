const test = require("node:test"), assert = require("node:assert/strict");
require("../cricket/players.js");
const FORMATS = ["t20", "odi", "tests"], find = (f, n) => CricketPlayers.build(f).find((p) => p.n === n);

test("nobody can be picked in a format they did not really play", () => {
  for (const f of FORMATS) for (const p of CricketPlayers.build(f)) {
    assert.ok(p.career.matches >= 5, `${p.n} ${f}`);
    assert.ok(p.career.internationals >= (f === "t20" ? 1 : 5), `${p.n} ${f}`);
    if (f === "t20") assert.ok(p.career.from >= 2005, p.n);
  }
  for (const n of ["Viv Richards", "Sourav Ganguly", "Shane Warne", "Brian Lara", "Imran Khan"]) { assert.equal(find("t20", n), undefined, n); assert.ok(find("odi", n) && find("tests", n), n); }
  assert.equal(find("odi", "Neil Wagner"), undefined);
});
test("careers match the published records, format by format", () => {
  // T20: 98 internationals with 1,617 runs, and 277 IPL matches with 5,439.
  assert.equal(find("t20", "MS Dhoni").career.internationals, 98);
  const facts = [["t20", "MS Dhoni", 375, "runs", 7056], ["odi", "MS Dhoni", 350, "runs", 10773], ["tests", "MS Dhoni", 90, "runs", 4876], ["odi", "Sachin Tendulkar", 463, "runs", 18426], ["tests", "Sachin Tendulkar", 200, "runs", 15921], ["tests", "Shane Warne", 145, "wickets", 708], ["odi", "Wasim Akram", 356, "wickets", 502], ["odi", "Viv Richards", 187, "runs", 6721]];
  for (const [f, n, matches, key, value] of facts) { const c = find(f, n).career; assert.deepEqual([c.matches, c[key]], [matches, value], `${n} ${f}`); }
});
test("every country can field a side in every format", () => {
  for (const f of FORMATS) for (const nation of CricketPlayers.nations) {
    const squad = CricketPlayers.build(f).filter((p) => p.country === nation), count = (r) => squad.filter((p) => p.role === r).length;
    assert.equal(squad.length, f === "t20" ? 24 : 20, nation); assert.ok(count("WK") >= 2 && count("BWL") + count("AR") >= 7, `${nation} ${f}`);
    assert.equal(new Set(squad.map((p) => p.id)).size, squad.length);
    for (const p of squad) { for (const k of ["ov", "bat", "power"]) assert.ok(p[k] >= 8 && p[k] <= 98, `${p.n} ${k}`); assert.equal(p.regular, p.bwl !== null && !!p.style, p.n); }
  }
});
test("a name is the same person in every format", () => {
  const ids = new Map();
  for (const f of FORMATS) for (const p of CricketPlayers.build(f)) { assert.equal(ids.get(p.n) ?? p.id, p.id, p.n); ids.set(p.n, p.id); }
});
test("match-ups follow the real records", () => {
  require("../cricket/engine.js");
  const E = CricketEngine, m = (f, bat, bowl) => E.matchup(f, find(f, bat), find(f, bowl));
  // Slow left-arm turns into a left-hander and away from a right-hander; off-spin is the other way round.
  assert.ok(m("t20", "David Warner", "Axar Patel").run > m("t20", "David Warner", "Ravichandran Ashwin").run + 0.1);
  assert.ok(m("t20", "Heinrich Klaasen", "Adil Rashid").run > 0 && m("t20", "Faf du Plessis", "Adil Rashid").run < 0);
  assert.ok(m("tests", "Rahul Dravid", "Shane Warne").run > m("tests", "Rahul Dravid", "Glenn McGrath").run);
  for (const f of FORMATS) for (const p of CricketPlayers.build(f)) {
    assert.match(p.hand, /^[RL]$/, p.n);
    if (p.vs) for (const v of p.vs) assert.ok(Math.abs(v) < 0.4, `${p.n} ${f}`);
  }
  // Nothing known: no effect. Seasons saved before match-ups have no hand or record.
  assert.deepEqual(E.matchup("t20", { bat: 80 }, find("t20", "Axar Patel")), { run: 0, out: 0 });
});
