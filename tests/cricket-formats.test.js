const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("cricket/play.js", "utf8");
function browser(path, seed = 0.5, saved = null) {
  const handlers = {};
  const store = new Map(saved ? Object.entries(saved) : []);
  const app = {
    innerHTML: "",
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
  return { app, click, store };
}

test("format starts one innings per side and keeps an intermediate final round", () => {
  const game = browser("/cricket/t20/");
  assert.match(game.app.innerHTML, /20 overs each/);
  game.click("[data-team]", { team: "South Africa" });
  assert.match(game.app.innerHTML, /Semi-final/);
  const state = JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.innings, 0);
  assert.equal(state.opp, "India");
});

test("ODI shows 50 overs and clear 10/40 over phases", () => {
  const game = browser("/cricket/odi/");
  assert.match(game.app.innerHTML, /50 overs each/);
  game.click("[data-team]", { team: "India" });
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
});

test("a semi-final winner can enter one distinct final and gets no false final prompt", () => {
  let completed = false;
  for (let n = 1; n <= 100 && !completed; n++) {
    const game = browser("/cricket/t20/", n / 101);
    game.click("[data-team]", { team: "South Africa" });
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
  game.click("[data-quick]");
  const state = JSON.parse(game.store.get("cricket-t20-save-v1"));
  assert.equal(state.done, true);
  assert.equal(state.score[2], null);
  assert.equal(state.score[3], null);
  assert.doesNotMatch(game.app.innerHTML, /Quick simulate match/);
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
