"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Grounds = require("../cricket/grounds.js"), Art = require("../cricket/ground-art.js");
require("../cricket/engine.js");
const E = globalThis.CricketEngine, FORMATS = ["t20", "odi", "tests"];
const NATIONS = ["Australia", "England", "India", "New Zealand", "Pakistan", "South Africa", "Sri Lanka", "West Indies"];

test("every country can host every format, on grounds with enough real matches", () => {
  for (const f of FORMATS) {
    assert.deepEqual(Grounds.hosts(f), NATIONS);
    for (const n of NATIONS) assert.ok(Grounds.all(f).filter((g) => g.country === n).length >= 4, f + n);
    for (const g of Grounds.all(f)) {
      assert.ok(g.matches >= { t20: 10, odi: 6, tests: 4 }[f] && g.batFirst > 0 && g.batFirst < 1, g.key);
      for (const x of [...g.by.spin, ...g.by.pace]) assert.ok(Math.abs(x) < 0.35, g.key);
      assert.ok(Grounds.describe(g).text);
    }
  }
});
test("a tournament moves around, and its final is at the biggest ground", () => {
  for (const f of ["t20", "odi"]) for (const n of NATIONS) for (const roll of [0, 0.5, 0.999]) {
    const used = [];
    for (let i = 0; i < 5; i++) used.push(Grounds.choose(f, n, used, i === 4, roll).key);
    assert.equal(Grounds.get(f, used[4]).big, true, n);
    for (let i = 1; i < 5; i++) assert.notEqual(used[i], used[i - 1]);
  }
});
test("grounds change the odds the way the records say", () => {
  const odds = (ground, style) => E.odds("tests", { batter: { bat: 82, power: 78 }, bowler: { bwl: 85, style }, phase: 1, faced: 40, pitch: ground && { by: Grounds.get("tests", ground).by, edge: 0, spin: 0, pace: 0 } }).risk;
  assert.ok(odds("galle", "Right-arm offbreak spin") > 1.1 * odds(null, "Right-arm offbreak spin"));
  assert.ok(odds("centurion", "Right-arm fast") > 1.1 * odds(null, "Right-arm fast"));
  assert.equal(Grounds.describe(Grounds.get("tests", "galle")).surface, "dry");
  assert.equal(Grounds.describe(Grounds.get("tests", "centurion")).surface, "green");
});
test("each drawn ground is a real ground in the list", () => {
  const known = new Set(FORMATS.flatMap((f) => Grounds.all(f).map((g) => g.key)));
  for (const key of Art.keys) assert.ok(known.has(key) || NATIONS.includes(key), key);
});
