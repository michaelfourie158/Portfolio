// No single tactic should win nearly everything. Seeded, so results are repeatable.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = new vm.Script(["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n"));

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
    Math: math, console,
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
for (const [kind, matches] of [["t20", 200], ["odi", 120], ["tests", 40]])
  test(`${kind}: always Attack and Contain is not a winning formula`, () => {
    const rate = winRate(kind, matches, "attack", "contain");
    assert.ok(rate < 0.75, `won ${Math.round(rate * 100)}%`);
  });
// Opponents are always at full strength, so never choosing a plan should be hard work but not hopeless.
test("a sensible XI on Balanced has a fair chance", () => {
  const rate = winRate("t20", 200, "balanced", "balanced");
  assert.ok(rate > 0.28 && rate < 0.7, `won ${Math.round(rate * 100)}%`);
});

// T20 by phase. One page is kept per side and its match reset, which is many times faster than a new page each time.
const pages = [];
function t20Matches(matches, plan) {
  sides.t20 ||= Array.from({ length: SIDES }, (_, i) => draft("t20", (i + 0.5) / SIDES));
  let wins = 0, first = 0;
  for (let n = 0; n < matches; n++) {
    const side = sides.t20[n % SIDES];
    const page = (pages[n % SIDES] ||= browser("t20", 0.5, JSON.parse(side))), s = page.state();
    for (const key of Object.keys(s)) delete s[key];
    Object.assign(s, JSON.parse(side), { seed: n * 7919 + 1 });
    page.click("[data-start]");
    for (let overs = 0; !s.done && overs < 60; overs++) {
      plan(s, ((s.innings % 2 === 0) !== (s.innings > 1 && !!s.followOn)) === (s.firstBatTeam === s.team));
      page.click("[data-over]");
    }
    assert.equal(s.done, true);
    if (s.history[0].result.startsWith("South Africa win")) wins++;
    first += s.score[0];
  }
  return { rate: wins / matches, first: first / matches };
}
const fixed = (batting, bowling) => (s, usBatting) => { s.tactic = usBatting ? batting : bowling; };
// Reads the phase: hit out early and late, keep wickets in between, and hold two bowlers for the death.
const sensible = (save) => (s, usBatting) => {
  const phase = s.balls < 36 ? 0 : s.balls < 96 ? 1 : 2, i = s.innings, wickets = s.wickets[i];
  if (usBatting) {
    const batter = s.picks.slice().sort((a, b) => a.slot - b.slot)[s.battingPair[i][0]];
    const set = (s.batting[i].find((x) => x.id === batter?.id)?.balls || 0) >= 14;
    const need = i === 1 ? (s.score[0] + 1 - s.score[1]) * 6 / Math.max(1, 120 - s.balls) : null;
    s.tactic = phase === 0 ? (wickets < 2 ? "attack" : "balanced") : phase === 1 ? (wickets >= 5 ? "defend" : "balanced") : set || wickets < 5 ? "attack" : "balanced";
    if (need > 10.5) s.tactic = "attack"; else if (need !== null && need < 5.2) s.tactic = "defend";
    return;
  }
  s.tactic = ["pressure", "balanced", "contain"][phase];
  if (save && s.balls >= 36 && !s.calls?.[`${i}:save`]) {
    const worth = (p) => p.bwl + (p.phase?.[2]?.[1] || 0) * 90;
    const free = s.picks.filter((p) => (p.role === "BWL" || p.role === "AR") && (s.bowling[i].find((x) => x.id === p.id)?.balls || 0) <= 12).sort((a, b) => worth(b) - worth(a));
    (s.calls ||= {})[`${i}:save`] = (save === "good" ? free.slice(0, 2) : free.slice(-2)).map((p) => p.id);
  }
};
const percent = (r) => `${(r * 100).toFixed(1)}%`;

test("t20: no fixed pair of plans wins three matches in four", (t) => {
  for (const batting of ["balanced", "attack", "defend"])
    for (const bowling of ["balanced", "pressure", "contain"]) {
      const { rate } = t20Matches(400, fixed(batting, bowling));
      t.diagnostic(`${batting}/${bowling} ${percent(rate)}`);
      assert.ok(rate < 0.75, `${batting}/${bowling} won ${percent(rate)}`);
    }
});
test("t20: reading the phases beats always Balanced, without winning everything", (t) => {
  const flat = t20Matches(1500, fixed("balanced", "balanced")), good = t20Matches(1500, sensible("good")), weak = t20Matches(1500, sensible("weak"));
  t.diagnostic(`balanced ${percent(flat.rate)}, sensible ${percent(good.rate)}, saving weak bowlers ${percent(weak.rate)}, average first innings ${flat.first.toFixed(1)} and ${good.first.toFixed(1)}`);
  assert.ok(good.rate > flat.rate + 0.08, `sensible ${percent(good.rate)} v balanced ${percent(flat.rate)}`);
  assert.ok(good.rate < 0.75, `sensible won ${percent(good.rate)}`);
  assert.ok(good.rate > weak.rate + 0.02, `good ${percent(good.rate)} v weak ${percent(weak.rate)}`);
  for (const { first } of [flat, good]) assert.ok(first > 150 && first < 185, `average first innings ${first.toFixed(1)}`);
});
