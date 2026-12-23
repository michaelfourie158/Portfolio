// No single tactic should win nearly everything. Seeded, so results are repeatable.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = new vm.Script(fs.readFileSync("cricket/play.js", "utf8"));

function play(kind, seed, batting, bowling) {
  const store = new Map(), handlers = {}, key = `cricket-${kind}-save-v1`;
  const app = { innerHTML: "", addEventListener: (type, fn) => { handlers[type] = fn; } };
  const math = Object.create(Math);
  math.random = () => seed;
  script.runInNewContext({
    // Keep the state as an object: serialising it every ball makes this test slow.
    JSON: { stringify: (x) => x, parse: (x) => x },
    Math: math, console,
    location: { pathname: `/cricket/${kind}/` },
    document: { querySelector: (q) => (q === "#app" ? app : null) },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  });
  const state = () => store.get(key);
  const click = (selector, dataset = {}) => handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } });
  click("[data-team]", { team: "South Africa" });
  while (state().picks.length < 11) {
    const count = state().picks.length, wanted = count < 6 ? ["BAT", "WK", "AR", "BWL"] : ["BWL", "AR", "WK", "BAT"];
    for (const p of [...state().offers].sort((a, b) => wanted.indexOf(a.role) - wanted.indexOf(b.role) || b.rating - a.rating)) {
      click("[data-pick]", { pick: String(p.id) });
      if (state().picks.length > count) break;
    }
    assert.ok(state().picks.length > count, "the draft must never get stuck");
  }
  click("[data-start]");
  for (let overs = 0; !state().done && overs < 700; overs++) {
    const s = state(), usBatting = (s.innings % 2 === 0) === (s.firstBatTeam === s.team);
    s.tactic = usBatting ? batting : bowling;
    click("[data-over]");
  }
  assert.equal(state().done, true);
  return state();
}
function winRate(kind, matches, batting, bowling) {
  let wins = 0;
  for (let i = 0; i < matches; i++) if (play(kind, (i + 0.5) / matches, batting, bowling).history[0].result.startsWith("South Africa win")) wins++;
  return wins / matches;
}
for (const [kind, matches] of [["t20", 200], ["odi", 120], ["tests", 40]])
  test(`${kind}: always Attack and Contain is not a winning formula`, () => {
    const rate = winRate(kind, matches, "attack", "contain");
    assert.ok(rate < 0.75, `won ${Math.round(rate * 100)}%`);
  });
test("a sensible XI on Balanced has a fair chance", () => {
  const rate = winRate("t20", 200, "balanced", "balanced");
  assert.ok(rate > 0.35 && rate < 0.7, `won ${Math.round(rate * 100)}%`);
});
