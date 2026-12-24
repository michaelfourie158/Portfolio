const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const fx = require("../cricket/match-fx.js");
const source = fs.readFileSync("cricket/match-fx.js", "utf8");

const ball = (o = {}) => ({
  format: "t20", innings: 0, over: 8, ball: 3, battingTeam: "South Africa", bowlingTeam: "India", battingUs: true,
  batter: { name: "AB de Villiers", runs: 20, balls: 14 }, bowler: { name: "Jasprit Bumrah", spin: false },
  type: "run", runs: 0, how: null, fielder: null, score: 80, wickets: 2, target: null, ballsLeft: null, freeHit: false, speed: 1, live: true, ...o,
});
const OUTCOMES = [
  ...[0, 1, 2, 3, 4, 6].map((runs) => ({ runs })), { type: "Wd", runs: 1 }, { type: "Nb" }, { type: "Nb", runs: 6 },
  ...["caught", "bowled", "lbw", "run out", null].map((how) => ({ type: "W", how, fielder: how === "caught" || how === "run out" ? "Virat Kohli" : null })),
  { type: "W", how: "caught", fielder: "Jasprit Bumrah" },
  { type: "W", how: "caught", fielder: "Rishabh Pant", behind: true }, { type: "W", how: "stumped", fielder: "Rishabh Pant" },
  ...["b", "lb"].flatMap((bye) => [1, 2, 4].map((runs) => ({ type: "bye", bye, runs }))),
];

test("the ball goes somewhere that matches the result", () => {
  const rnd = fx.prng(1);
  for (let i = 0; i < 1500; i++) for (const o of OUTCOMES) {
    const d = ball({ ...o, format: ["t20", "odi", "tests"][i % 3], over: i % 50, bowler: { name: "Jasprit Bumrah", spin: i % 2 === 0 } });
    const plan = fx.planBall(d, rnd), total = plan.segs.reduce((n, s) => n + s.dur, 0);
    assert.ok(total <= 1.0001 && plan.revealQ <= 1, "fits in the time");
    let top = 0;
    for (let p = plan.split[1]; p <= 1; p += 0.02) {
      const b = fx.ballAt(plan, p);
      assert.ok(Number.isFinite(b.x + b.y + b.z));
      top = Math.max(top, b.z);
    }
    const end = fx.ballAt(plan, 1), far = Math.hypot(end.x, end.y);
    if (plan.kind === "six") assert.ok(far > fx.R && top > 25, "six clears the rope in the air");
    else if (plan.kind === "four") assert.ok(far > fx.R && top < 4, "four runs along the ground");
    else if (plan.kind === "bye" && d.runs === 4) assert.ok(far > fx.R && top < 4, "four byes reach the rope");
    else assert.ok(far < fx.R, `${plan.kind} stays inside the rope`);
    if (d.how === "caught") assert.ok(plan.catchBy === (d.fielder === d.bowler.name ? "bowler" : plan.chaser));
  }
});

test("commentary never repeats itself, leaves no blanks and uses names", () => {
  const rnd = fx.prng(2), talk = fx.createCommentator(rnd), track = fx.createTracker();
  let last = "", named = 0, seen = new Set();
  for (let i = 0; i < 6000; i++) {
    const o = i % 3 ? { runs: 0 } : OUTCOMES[Math.floor(rnd() * OUTCOMES.length)];
    const d = ball({ ...o, bowler: { name: "Jasprit Bumrah", spin: i % 5 === 0 }, target: i % 2 ? 160 : null, ballsLeft: i % 2 ? 60 : null });
    const line = talk.line(d, fx.planBall(d, rnd), track(d));
    assert.notEqual(line, last);
    assert.doesNotMatch(line, /[{}]|undefined|null|NaN/);
    if (/de Villiers|Bumrah/i.test(line)) named++;
    seen.add(line); last = line;
  }
  assert.ok(named > 3500 && seen.size > 250, `${named} named, ${seen.size} different`);
});

test("a tight chase is described as one", () => {
  const talk = fx.createCommentator(fx.prng(3)), track = fx.createTracker();
  const say = (o) => { const d = ball({ innings: 1, target: 168, ...o }); return talk.line(d, fx.planBall(d, fx.prng(4)), track(d)); };
  assert.match(say({ score: 160, over: 19, ball: 2, ballsLeft: 4, runs: 1 }), /8.*4|4.*8/);
  assert.match(say({ score: 165, over: 19, ball: 5, ballsLeft: 1, runs: 1 }), /3 to win off the last ball/i);
  assert.match(say({ score: 169, over: 20, ball: 0, ballsLeft: 0, runs: 4 }), /wins it|winning|target reached/i);
  const last = ball({ innings: 1, target: 168, score: 163, ballsLeft: 0 });
  const line = fx.resultLine({ format: "t20", winner: "South Africa", won: true, text: "South Africa win by 4 runs.", champion: false }, last);
  assert.match(line, /finish|scenes/i); assert.match(line, /last over/i); assert.match(line, /by 4 runs/);
  assert.equal(fx.closeness({ format: "t20", winner: "India", text: "India win by 80 runs." }, { ...last, ballsLeft: 30 }), "easy");
});

test("big moments fire once, at the right ball", () => {
  const track = fx.createTracker(), bat = (runs, r, o = {}) => track(ball({ batter: { name: "A B", runs, balls: 30 }, runs: r, ...o })).moments;
  assert.deepEqual(bat(49, 1), []);
  assert.deepEqual(bat(53, 4), ["fifty", "four"]);
  assert.deepEqual(bat(54, 1), []);
  assert.deepEqual(bat(100, 6), ["hundred", "six"]);
  const out = (how, o = {}) => track(ball({ type: "W", how, ...o })).moments.includes("five");
  assert.deepEqual([out("bowled"), out("run out"), out("lbw"), out("caught", { live: false }), out("bowled")], [false, false, false, false, false]);
  assert.equal(out("bowled"), true, "run outs do not count towards five wickets");
  assert.equal(out("bowled", { innings: 1 }), false);
  const chase = (left, score) => track(ball({ innings: 1, over: 19, target: 100, score, ballsLeft: left })).moments;
  assert.deepEqual(chase(6, 90), ["lastover"]);
  assert.deepEqual(chase(5, 91), []);
});

test("every ball fits in the gap at each speed", () => {
  for (const s of [1, 2, 4]) assert.ok(fx.durationFor(s, 900 / s) < 900 / s);
});

// A tiny stand-in browser, to check timing without a screen.
function page() {
  let now = 0, frames = [], timers = [], calls = 0;
  const listeners = {}, byText = [];
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const node = (tag) => {
    const n = { tag, children: [], hidden: false, style: { setProperty() {} }, isConnected: true, clientWidth: 390, clientHeight: 312, attrs: {}, textContent: "", className: "",
      classList: { set: new Set(), add(c) { this.set.add(c); }, contains(c) { return this.set.has(c); }, toggle(c, on) { on ? this.set.add(c) : this.set.delete(c); } },
      setAttribute(k, v) { n.attrs[k] = v; }, append(...x) { n.children.push(...x); }, replaceChildren(...x) { n.children = x; }, remove() {}, addEventListener() {}, click() {}, getContext: () => ctx,
      get firstChild() { return n.children[0]; } };
    byText.push(n);
    return n;
  };
  const host = node("div"), body = node("body"); body.classList.add("match-active");
  const window = {
    document: { readyState: "complete", hidden: false, body, createElement: node, getElementById: (id) => (id === "matchFx" ? host : null), addEventListener() {} },
    addEventListener: (k, fn) => (listeners[k] = fn), performance: { now: () => now }, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, devicePixelRatio: 1,
    requestAnimationFrame: (fn) => { calls++; frames.push(fn); return calls; }, setTimeout: (fn, ms) => timers.push([now + ms, fn]), clearTimeout() {},
    MutationObserver: class { observe() {} },
  };
  const math = Object.create(Math); math.random = () => { throw new Error("must not use the game's random numbers"); };
  vm.runInNewContext(source, { window, Math: math, console });
  return {
    window, frames, host, send: (type, detail) => listeners[type]({ detail }), talk: () => byText.find((n) => n.className === "fx-talk").textContent,
    step(ms) { now += ms; const run = frames.splice(0); run.forEach((f) => f()); },
  };
}

test("a ball that arrives early finishes the old one and never queues", () => {
  const p = page();
  p.send("cricket:ball", ball({ runs: 6 })); p.step(16);
  assert.equal(p.window.MatchFX.state().active, true);
  const before = p.talk();
  p.send("cricket:ball", ball({ runs: 1 }));
  assert.notEqual(p.talk(), before, "the interrupted ball still gets its commentary");
  for (let i = 0; i < 50; i++) p.send("cricket:ball", ball({ runs: i % 2 ? 4 : 1, speed: 4 }));
  assert.ok(p.frames.length <= 1, "one frame loop only");
  p.step(16); p.step(250);
  assert.equal(p.window.MatchFX.state().active, false);
  for (let i = 0; i < 200; i++) p.step(50);
  assert.equal(p.frames.length, 0, "stops drawing when nothing moves");
});

test("the event is never changed, and skipped balls are not animated", () => {
  const p = page(), freeze = (o) => { Object.values(o).forEach((v) => v && typeof v === "object" && freeze(v)); return Object.freeze(o); };
  for (const o of OUTCOMES) p.send("cricket:ball", freeze(ball(o)));
  p.send("cricket:ball", freeze(ball({ live: false, runs: 6 })));
  assert.equal(p.window.MatchFX.state().active, false);
  assert.match(p.talk(), /80 for 2 after 8\.3 overs/);
  p.send("cricket:result", freeze({ format: "t20", winner: "Tie", won: false, text: "Match tied.", champion: false }));
  assert.match(p.talk(), /tie/i);
});

test("the score and result wait for the last ball to land", () => {
  const p = page(), fx = p.window.MatchFX, seen = [];
  p.send("cricket:ball", ball({ runs: 6, speed: 1 }));
  assert.equal(fx.after("shown", () => seen.push("score")), true);
  p.send("cricket:result", { format: "t20", winner: "South Africa", won: true, text: "South Africa win by 4 wickets.", champion: false });
  assert.equal(fx.pending(), true);
  assert.equal(fx.after("done", () => seen.push("result")), true);
  assert.deepEqual(seen, []);
  for (let i = 0; i < 60; i++) p.step(50);
  assert.deepEqual(seen, ["score", "result"]);
  assert.match(p.talk(), /win by 4 wickets/);
  assert.equal(fx.after("shown", () => seen.push("now")), false);
  assert.equal(seen.at(-1), "now");
});
