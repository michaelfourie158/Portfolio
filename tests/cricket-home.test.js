const test = require("node:test");
const assert = require("node:assert");
require("../cricket/home.js");
const { summary, trophies } = globalThis.CricketHome;

const store = data => key => key in data ? (typeof data[key] === "string" ? data[key] : JSON.stringify(data[key])) : null;
const save = extra => ({ team: "South Africa", opp: "India", stage: "Semi-final", draftReady: true, picks: [], done: false, champion: false, innings: 0, score: [null, null, null, null], wickets: [0, 0, 0, 0], balls: 0, firstBatTeam: "South Africa", at: 100, ...extra });
const t20 = extra => summary(store({ "cricket-t20-save-v1": save(extra) }));

test("no saves or bad data gives null", () => {
  assert.strictEqual(summary(store({})), null);
  assert.strictEqual(summary(store({ "cricket-t20-save-v1": "{bad", "mm.sa20.game.v4": "null", "cricket-odi-save-v1": "7", "cricket-tests-save-v1": {} })), null);
  assert.strictEqual(summary(() => { throw new Error("blocked"); }), null);
  assert.strictEqual(summary(store({ "mm.sa20.game.v4": { xi: Array(11).fill(null), game: null } })), null);
});

test("draft in progress", () => {
  const s = t20({ draftReady: false, picks: [1, 2, 3, 4] });
  assert.deepStrictEqual(s, { game: "t20", href: "/cricket/t20/", label: "T20 World Cup", title: "South Africa", detail: "Draft: 4 of 11 picked", button: "Continue" });
});

test("chase, using the other team for the second innings", () => {
  const s = t20({ innings: 1, firstBatTeam: "India", score: [160, 141, null, null], wickets: [5, 3, 0, 0], balls: 93 });
  assert.strictEqual(s.label, "T20 World Cup · Semi-final");
  assert.strictEqual(s.title, "SA v IND");
  assert.strictEqual(s.detail, "SA need 20 off 27, 7 wickets left");
  const odi = summary(store({ "cricket-odi-save-v1": save({ innings: 1, score: [250, 250, null, null], wickets: [5, 9, 0, 0], balls: 299 }) }));
  assert.strictEqual(odi.detail, "IND need 1 off 1, 1 wicket left");
});

test("first innings and Tests show the score", () => {
  assert.strictEqual(t20({ score: [148, null, null, null], wickets: [3, 0, 0, 0], balls: 93 }).detail, "SA 148/3 after 15.3 overs");
  const s = summary(store({ "cricket-tests-save-v1": save({ innings: 1, score: [300, 20, null, null], balls: 6 }) }));
  assert.strictEqual(s.detail, "IND 20/0 after 1 over");
});

test("between matches, champions and knocked out", () => {
  assert.strictEqual(t20({}).detail, "Next match ready");
  assert.strictEqual(t20({ done: true, nextGroup: true, stage: "Group fixture 1 of 3" }).detail, "Next match ready");
  assert.strictEqual(t20({ done: true, stage: "Group stage complete", qualified: true }).detail, "Next match ready");
  assert.strictEqual(t20({ done: true, round: 1 }).detail, "Next match ready");
  assert.strictEqual(t20({ done: true, stage: "Final", champion: true }).detail, "Champions! Start again when you're ready");
  assert.strictEqual(t20({ done: true, stage: "Group stage complete", qualified: false }).detail, "Tournament over");
  assert.strictEqual(t20({ done: true, round: 0 }).detail, "Tournament over");
});

test("most recent save wins; SA20 takes its time from cricket-last", () => {
  const data = {
    "cricket-t20-save-v1": save({ at: 100 }),
    "cricket-odi-save-v1": save({ at: 200 }),
    "mm.sa20.game.v4": { xi: [1, 2, null], game: null }
  };
  assert.strictEqual(summary(store(data)).game, "odi");
  data["cricket-last"] = { game: "sa20", at: 300 };
  assert.deepStrictEqual([summary(store(data)).game, summary(store(data)).detail], ["sa20", "Draft: 2 of 11 picked"]);
  data["cricket-last"] = { game: "t20", at: 900 };
  assert.strictEqual(summary(store(data)).game, "odi");
});

test("SA20 season states", () => {
  const season = cursor => summary(store({ "mm.sa20.game.v4": { xi: [1], game: { cursor } } })).detail;
  assert.strictEqual(season(0), "Season in progress");
  assert.strictEqual(season(46), "Season complete");
});

test("trophies are sanitised", () => {
  assert.deepStrictEqual(trophies(store({})), { sa20: 0, t20: 0, odi: 0, tests: 0 });
  assert.deepStrictEqual(trophies(store({ "cricket-trophies": { t20: 2.9, odi: -1, tests: "<b>" }, "mm.sa20.game.v4.best": { titles: "3" } })), { sa20: 3, t20: 2, odi: 0, tests: 0 });
  assert.deepStrictEqual(trophies(store({ "cricket-trophies": "nope", "mm.sa20.game.v4.best": "{" })), { sa20: 0, t20: 0, odi: 0, tests: 0 });
});
