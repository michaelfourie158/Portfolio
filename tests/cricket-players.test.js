const test = require("node:test"), assert = require("node:assert/strict");
require("../cricket/players.js");
const FORMATS = ["t20", "odi", "tests"], find = (f, n) => CricketPlayers.build(f).find((p) => p.n === n);

test("nobody can be picked in a format they did not really play", () => {
  for (const f of FORMATS) for (const p of CricketPlayers.build(f)) {
    assert.ok(p.career.matches >= 5, `${p.n} ${f}`);
    if (f === "t20") assert.ok(p.career.from >= 2005, p.n);
  }
  for (const n of ["Viv Richards", "Sachin Tendulkar", "Shane Warne", "Brian Lara"]) { assert.equal(find("t20", n), undefined, n); assert.ok(find("odi", n) && find("tests", n), n); }
  assert.equal(find("odi", "Neil Wagner"), undefined);
});
test("careers match the published records, format by format", () => {
  const facts = [["t20", "MS Dhoni", 98, "runs", 1617], ["odi", "MS Dhoni", 350, "runs", 10773], ["tests", "MS Dhoni", 90, "runs", 4876], ["odi", "Sachin Tendulkar", 463, "runs", 18426], ["tests", "Sachin Tendulkar", 200, "runs", 15921], ["tests", "Shane Warne", 145, "wickets", 708], ["odi", "Wasim Akram", 356, "wickets", 502], ["odi", "Viv Richards", 187, "runs", 6721]];
  for (const [f, n, matches, key, value] of facts) { const c = find(f, n).career; assert.deepEqual([c.matches, c[key]], [matches, value], `${n} ${f}`); }
});
test("every country can field a side in every format", () => {
  for (const f of FORMATS) for (const nation of CricketPlayers.nations) {
    const squad = CricketPlayers.build(f).filter((p) => p.country === nation), count = (r) => squad.filter((p) => p.role === r).length;
    assert.equal(squad.length, 20, nation); assert.ok(count("WK") >= 2 && count("BWL") + count("AR") >= 7, `${nation} ${f}`);
    assert.equal(new Set(squad.map((p) => p.id)).size, 20);
    for (const p of squad) { for (const k of ["ov", "bat", "power"]) assert.ok(p[k] >= 8 && p[k] <= 98, `${p.n} ${k}`); assert.equal(p.regular, p.bwl !== null && !!p.style, p.n); }
  }
});
