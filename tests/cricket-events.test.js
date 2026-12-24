// The match animations (step 3) listen for these events, so their shape is a contract.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = ["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n");

test("every ball and result is announced, and skipped balls are marked not live", () => {
  const store = new Map(), handlers = {}, events = [];
  const app = { innerHTML: "", querySelector: () => null, addEventListener: (type, fn) => { handlers[type] = fn; } };
  vm.runInNewContext(source, {
    console, setTimeout, clearTimeout,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    window: { addEventListener() {}, dispatchEvent: (e) => events.push(e), scrollTo() {} },
    location: { pathname: "/cricket/t20/" },
    document: { querySelector: (q) => (q === "#app" ? app : null), addEventListener() {} },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  });
  const state = () => JSON.parse(store.get("cricket-t20-save-v1"));
  const click = (selector, dataset = {}) => handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } });
  click("[data-team]", { team: "South Africa" });
  while (state().picks.length < 11) click("[data-pick]", { pick: String(state().offers[0].id) });
  click("[data-start]");
  click("[data-live]");
  click("[data-ball]");
  const balls = () => events.filter((e) => e.type === "cricket:ball").map((e) => e.detail);
  assert.equal(balls().length, 1);
  const first = balls()[0];
  assert.equal(first.live, true);
  assert.deepEqual(Object.keys(first).sort(), ["ball", "ballsLeft", "batter", "bye", "behind", "battingTeam", "battingUs", "bowler", "bowlingTeam", "format", "freeHit", "how", "innings", "live", "over", "runs", "score", "speed", "target", "type", "wickets", "fielder"].sort());
  click("[data-quick]");
  assert.ok(balls().slice(1).every((b) => b.live === false));
  const last = balls().at(-1), result = events.filter((e) => e.type === "cricket:result");
  assert.equal(last.score, state().score[1]);
  assert.ok(last.ballsLeft >= 0);
  assert.equal(result.length, 1);
  assert.doesNotMatch(result[0].detail.text, /Group points/);
});
