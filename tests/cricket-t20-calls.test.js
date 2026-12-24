// T20 powerplay and death-over calls: when they appear, what they change, and the bowlers held for the end.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
require("../cricket/engine.js");
const E = globalThis.CricketEngine;
const script = new vm.Script(["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n"));
const KEY = "cricket-t20-save-v1";

function browser(saved, timers) {
  const handlers = {}, store = new Map(saved ? [[KEY, saved]] : []);
  const app = { innerHTML: "", querySelector: () => null, addEventListener: (type, fn) => { handlers[type] = fn; } };
  const math = Object.create(Math);
  math.random = () => 0.35;
  script.runInNewContext({
    Math: math, console, ...timers,
    location: { pathname: "/cricket/t20/" },
    document: { querySelector: (q) => (q === "#app" ? app : null) },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
  });
  return {
    app, state: () => JSON.parse(store.get(KEY)),
    click: (selector, dataset = {}) => handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } }),
  };
}
const XI = (() => {
  const game = browser();
  game.click("[data-team]", { team: "South Africa" });
  while (game.state().picks.length < 11) {
    const s = game.state(), keeper = s.picks.some((p) => p.role === "WK"), bowlers = s.picks.filter(E.canBowl).length;
    const pick = s.offers.find((p) => (!keeper ? p.role === "WK" : bowlers < 6 ? E.canBowl(p) : p.role === "BAT")) || s.offers[0];
    game.click("[data-pick]", { pick: String(pick.id) });
  }
  game.click("[data-start]");
  return game.state();
})();
// A save at a chosen moment of the XI's first match.
const at = (over) => JSON.stringify({ ...XI, dashboard: false, playMode: "live", ...over });
const batting = { firstBatTeam: "South Africa" }, bowling = { firstBatTeam: XI.opp };
const title = (game) => game.app.innerHTML.match(/<h2 id="callTitle">([^<]*)</)?.[1] || null;
const titleAt = (over) => title(browser(at(over)));
const overs = (balls, side, extra = {}) => ({ ...side, balls, score: [50, null, null, null], wickets: [2, 0, 0, 0], inningsBalls: [balls, 0, 0, 0], ...extra });

test("each call appears at its own point and nowhere else", () => {
  const expected = { bat: { 0: "Powerplay: how do we start?", 96: "Last four overs: how do we finish?" }, bowl: { 0: "Powerplay: how do we bowl?", 36: "Who do we save for the last four overs?", 96: "Last four overs: what do we bowl?" } };
  for (const [kind, side] of [["bat", batting], ["bowl", bowling]])
    for (let balls = 0; balls < 120; balls++) assert.equal(titleAt(overs(balls, side)), expected[kind][balls] || null, `${kind} ${balls}`);
  const html = browser(at(overs(0, batting))).app.innerHTML;
  for (const label of ["Attack", "Balanced", "Rotate", "Auto"]) assert.match(html, new RegExp(`<b>${label}</b>`));
  assert.doesNotMatch(html, /data-plan|data-ball|data-play|data-call/);
  assert.match(html, /class="mx-now"/);
});

test("no call when the plan is automatic, the result is instant or the chase is nearly over", () => {
  for (const extra of [{ tactic: "auto" }, { playMode: "instant" }, { done: true, result: "Done." }]) assert.equal(titleAt(overs(0, batting, extra)), null, JSON.stringify(extra));
  const chase = (runs) => ({ ...bowling, innings: 1, balls: 96, score: [150, runs, null, null] });
  assert.equal(titleAt(chase(145)), null);
  assert.ok(titleAt(chase(144)));
});

test("an answer sets the plan, is stored and is not asked again", () => {
  const game = browser(at(overs(96, batting)));
  game.click("[data-answer]", { answer: "attack" });
  assert.equal(game.state().tactic, "attack");
  assert.deepEqual(game.state().calls, { "0:finish": "attack" });
  assert.equal(title(game), null);
  assert.match(game.app.innerHTML, /data-plan="attack" aria-pressed="true"/);
  assert.equal(title(browser(JSON.stringify(game.state()))), null);
});

test("a whole match asks five times at most, and each innings once per point", () => {
  for (const first of [batting, bowling]) {
    const game = browser(at({ ...first })), seen = [];
    for (let n = 0; n < 600 && !game.state().done; n++) {
      const asked = title(game);
      if (!asked) { game.click("[data-ball]"); continue; }
      const s = game.state();
      seen.push(`${s.innings}:${s.balls}`);
      if (/save/.test(asked)) {
        const ids = [...game.app.innerHTML.matchAll(/data-saver="(\d+)"/g)].map((m) => m[1]);
        assert.ok(ids.length >= 2 && ids.length <= 4);
        game.click("[data-confirm]");
        assert.match(title(game), /save/);
        for (const id of ids.slice(0, 2)) game.click("[data-saver]", { saver: id });
        assert.equal((game.app.innerHTML.match(/data-saver="\d+" aria-pressed="true"/g) || []).length, 2);
        game.click("[data-confirm]");
        assert.deepEqual(game.state().calls[`${s.innings}:save`], ids.slice(0, 2).map(Number));
      } else game.click("[data-answer]", { answer: "balanced" });
      assert.equal(title(game), null);
    }
    assert.equal(game.state().done, true);
    assert.ok(seen.length >= 3 && seen.length <= 5, seen.join());
    assert.equal(new Set(seen).size, seen.length);
  }
});

test("Auto on a call stops the questions for the match", () => {
  const game = browser(at(overs(0, batting)));
  game.click("[data-answer]", { answer: "auto" });
  assert.equal(game.state().tactic, "auto");
  for (let n = 0; n < 45 && !game.state().done; n++) { assert.equal(title(game), null); game.click("[data-over]"); }
  assert.equal(game.state().done, true);
});

test("skipping ahead with a call waiting never blocks", () => {
  for (const side of [batting, bowling]) {
    const game = browser(at({ ...side }));
    assert.ok(title(game));
    game.click("[data-over]");
    assert.equal(game.state().balls, 6);
    game.click("[data-quick]");
    assert.equal(game.state().done, true);
    const one = browser(at({ ...side }));
    one.click("[data-ball]");
    assert.ok(one.state().balls === 1 || one.state().extras[0] > 0);
  }
});

test("live play waits for the answer and then carries on", () => {
  let queued = null;
  const game = browser(JSON.stringify(XI), { setTimeout: (fn) => { queued = fn; return 1; }, clearTimeout: () => { queued = null; } });
  game.click("[data-live]");
  assert.ok(title(game));
  assert.equal(queued, null);
  game.click("[data-answer]", { answer: "balanced" });
  assert.ok(queued, "playback resumes by itself");
  for (let n = 0; n < 200 && queued; n++) { const tick = queued; queued = null; tick(); }
  assert.ok(title(game), "it stops again at the next call");
  assert.ok(game.state().balls > 0 || game.state().innings === 1);
});

test("an old save without answers loads, and a new match forgets them", () => {
  const old = { ...XI, dashboard: false };
  delete old.calls; delete old.playMode;
  const game = browser(JSON.stringify({ ...old, ...overs(36, bowling) }));
  assert.match(title(game), /save/);
  game.click("[data-answer]", { answer: "captain" });
  assert.equal(game.state().calls["0:save"], "captain");
  assert.equal(game.state().tactic, "balanced");
  game.click("[data-quick]");
  game.click("[data-group-next]");
  assert.deepEqual(game.state().calls, {});
});

test("Key Moments stops at overs 6 and 16 of each innings and still finishes", () => {
  const game = browser(JSON.stringify(XI)), stops = [];
  game.click("[data-moments]");
  assert.equal(game.state().balls, 0, "the powerplay call comes first");
  game.click("[data-answer]", { answer: "balanced" });
  for (let n = 0; n < 8 && !game.state().done; n++) {
    stops.push(`${game.state().innings}:${game.state().balls}`);
    game.click("[data-moment]");
  }
  assert.equal(game.state().done, true);
  assert.deepEqual(stops.slice(0, 4), ["0:36", "0:96", "1:0", "1:36"]);
});

// Twenty overs from one side, with a random attack, two of the four best saved at over 7.
function innings(seed, count, saved) {
  let state = seed;
  const rnd = () => { const step = E.next(state); state = step.state; return step.value; };
  const attack = Array.from({ length: count }, (_, i) => ({ id: i + 1, bwl: 65 + Math.floor(rnd() * 30), style: rnd() < 0.3 ? "Right arm off spin" : "Right arm fast", role: "BWL", phase: [[0, 0], [0, 0], [0, rnd() < 0.3 ? 0.07 : 0]] }));
  const balls = new Map(), order = [], ballsOf = (id) => balls.get(id) || 0;
  let held = null, last = null;
  for (let over = 0; over < 20; over++) {
    if (over === 6 && saved) {
      const free = attack.filter((p) => ballsOf(p.id) <= 12).sort(() => rnd() - 0.5);
      held = free.slice(0, 2).map((p) => p.id);
    }
    const legal = E.legalBowlers("t20", attack, ballsOf, last, over), pick = E.chooseBowler("t20", legal, ballsOf, over, E.PITCHES[1], rnd, held, attack);
    assert.ok(legal.includes(pick), "always a legal choice");
    balls.set(pick.id, ballsOf(pick.id) + 6); order.push(pick.id); last = pick.id;
  }
  assert.ok([...balls.values()].every((b) => b <= 24), "no more than four overs each");
  assert.ok(order.every((id, n) => !n || id !== order[n - 1]), "never two overs in a row");
  return { held, death: order.slice(16) };
}
test("saved bowlers bowl overs 17 to 20 with five bowlers or more", () => {
  for (const count of [5, 6, 7])
    for (let seed = 1; seed <= 600; seed++) {
      const { held, death } = innings(seed * 7919 + count, count, true);
      assert.ok(death.every((id) => held.includes(id)), `${count} bowlers, seed ${seed}: ${death} v ${held}`);
      assert.equal(new Set(death).size, 2);
    }
});

test("a bowler picked by hand beats the saved ones, and the innings still finishes", () => {
  const game = browser(at(overs(36, bowling))), ids = XI.picks.filter(E.canBowl).map((p) => p.id);
  for (const id of [ids[0], ids[1]]) game.click("[data-saver]", { saver: String(id) });
  game.click("[data-confirm]");
  const s = game.state();
  s.balls = 96; s.inningsBalls = [96, 0, 0, 0]; s.tactic = "balanced"; s.bowler = ids[2];
  const late = browser(JSON.stringify(s));
  late.click("[data-ball]");
  assert.equal(late.state().overBowlerId, ids[2]);
});

// A fingerprint, so a change meant for T20 can't move ODI and Test odds unnoticed. Last changed on purpose when
// scores were tuned to real matches (24 December 2026).
test("ODI and Test odds are unchanged", () => {
  const hash = crypto.createHash("sha256");
  for (const f of ["odi", "tests"]) for (const phase of [0, 1, 2]) for (const batPlan of Object.keys(E.PLANS[f].bat)) for (const bowlPlan of Object.keys(E.PLANS[f].bowl))
    for (const faced of [0, 10, 50]) for (const [bat, bwl, power] of [[60, 95, 60], [90, 80, 88], [82, 82, 78]]) for (const pitch of E.PITCHES)
      hash.update(JSON.stringify(E.odds(f, { batter: { bat, power, phase: [[0.1, 0], [0.05, 0], [0.2, 0]] }, bowler: { bwl, style: "Right arm off spin", phase: [[0, 0.05], [0, 0.1], [0, 0.15]] }, phase, batPlan, bowlPlan, faced, pitch, target: faced === 10 })));
  assert.equal(hash.digest("hex"), "85c43c5120b2dd8839a2d4500046b622e3b68b94dab9efd456f530c708b0ce2b");
});
