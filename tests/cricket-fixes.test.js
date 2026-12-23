const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("cricket/play.js", "utf8");
const script = new vm.Script(source);
const TEAMS = ["South Africa", "India", "Australia", "England", "New Zealand", "Pakistan", "Sri Lanka", "West Indies"];
const KINDS = ["t20", "odi", "tests"];
// The draft pool is private to the IIFE, so read the literal out of the source. ids are indexes.
const POOL = vm
  .runInNewContext(source.match(/const entries = (\[[\s\S]*?\n  \]);/)[1])
  .map(([n, role, country, rating], id) => ({ id, n, role, country, rating }));
const bowls = (p) => p.role === "BWL" || p.role === "AR";

// mulberry32: a small seeded PRNG so every run is identical.
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function browser(kind, seed = 1, saved = null) {
  const handlers = {};
  const key = `cricket-${kind}-save-v1`;
  const store = new Map(saved ? [[key, JSON.stringify(saved)]] : []);
  const app = {
    innerHTML: "",
    querySelector: () => null,
    addEventListener: (type, fn) => (handlers[type] = fn),
  };
  const math = Object.create(Math);
  math.random = prng(seed);
  script.runInNewContext({
    location: { pathname: `/cricket/${kind}/` },
    document: { querySelector: (q) => (q === "#app" ? app : null) },
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
    Math: math,
  });
  const click = (selector, dataset = {}) =>
    handlers.click({ target: { closest: (q) => (q === selector ? { dataset } : null) } });
  const state = () => JSON.parse(store.get(key));
  // Picks random offers until the XI is full; onHand sees every hand offered.
  function draft(random = prng(seed + 1000), onHand = () => {}) {
    for (let turn = 0; turn < 11; turn++) {
      const now = state();
      onHand(now);
      const offer = now.offers[Math.floor(random() * now.offers.length)];
      click("[data-pick]", { pick: String(offer.id) });
      assert.equal(state().picks.length, turn + 1, `pick ${turn + 1} was rejected`);
    }
  }
  return { app, click, state, draft };
}

function newDraft(kind, seed, team) {
  const game = browser(kind, seed);
  game.click("[data-team]", { team });
  return game;
}

function assertOppositionXI({ picks, oppXI, opp }, label) {
  assert.equal(oppXI.length, 11, `${label}: XI size`);
  assert.equal(new Set(oppXI.map((p) => p.id)).size, 11, `${label}: duplicate id`);
  assert.equal(new Set(oppXI.map((p) => p.n)).size, 11, `${label}: duplicate name`);
  assert.ok(oppXI.every((p) => p.country === opp), `${label}: player from another nation`);
  assert.ok(oppXI.some((p) => p.role === "WK"), `${label}: no keeper`);
  assert.ok(oppXI.filter(bowls).length >= 5, `${label}: fewer than 5 bowling options`);
  const ids = new Set(picks.map((p) => p.id));
  const names = new Set(picks.map((p) => p.n));
  assert.deepEqual(oppXI.filter((p) => ids.has(p.id) || names.has(p.n)).map((p) => p.n), [], `${label}: drafted player reused`);
  const roles = [...oppXI].sort((a, b) => a.slot - b.slot).map((p) => p.role);
  assert.ok(roles.lastIndexOf("BAT") < roles.indexOf("BWL"), `${label}: batting order ${roles}`);
}

test("opposition XI is balanced, unique and excludes drafted players", () => {
  for (let seed = 1; seed <= 48; seed++) {
    const kind = KINDS[seed % 3];
    const game = newDraft(kind, seed, TEAMS[seed % 8]);
    game.draft();
    game.click("[data-start]");
    assertOppositionXI(game.state(), `${kind} seed ${seed}`);
  }
});

test("opposition XI stays valid after the user drafts that nation's stars", () => {
  for (const nation of TEAMS) {
    for (const first of ["BAT", "AR", "BWL"]) {
      const team = TEAMS.find((t) => t !== nation);
      const base = newDraft("t20", 7, team).state();
      const local = POOL.filter((p) => p.country === nation).sort(
        (a, b) => (b.role === first) - (a.role === first) || b.rating - a.rating,
      );
      // One keeper, five bowling options, then as many more from the nation as fit.
      const picks = [local.find((p) => p.role === "WK"), ...local.filter(bowls).slice(0, 5)];
      for (const p of local) if (picks.length < 11 && p.role !== "WK" && !picks.includes(p)) picks.push(p);
      for (const p of POOL) if (picks.length < 11 && p.country !== nation && p.role === "BAT") picks.push(p);
      const game = browser("t20", 7, {
        ...base,
        picks: picks.map((p, i) => ({ ...p, slot: i + 1 })),
        offers: [],
        groupOpps: [nation, ...TEAMS.filter((t) => t !== nation && t !== team).slice(0, 2)],
      });
      game.click("[data-start]");
      assert.equal(game.state().opp, nation);
      assertOppositionXI(game.state(), `${nation}, ${first} first`);
    }
  }
});

test("offers vary between drafts, are five unique players and include a needed keeper", () => {
  const firstHands = [];
  for (let seed = 1; seed <= 40; seed++) {
    const game = newDraft("t20", seed, TEAMS[seed % 8]);
    firstHands.push(game.state().offers.map((p) => p.n));
    game.draft(prng(seed * 31), ({ offers, picks }) => {
      const label = `seed ${seed}, pick ${picks.length + 1}`;
      assert.equal(offers.length, 5, label);
      assert.equal(new Set(offers.map((p) => p.id)).size, 5, label);
      assert.ok(!offers.some((p) => picks.some((x) => x.id === p.id)), `${label}: offered a drafted player`);
      if (!picks.some((p) => p.role === "WK")) assert.ok(offers.some((p) => p.role === "WK"), `${label}: no keeper`);
    });
  }
  for (const star of ["MS Dhoni", "Jasprit Bumrah"])
    assert.ok(firstHands.some((hand) => !hand.includes(star)), `every first hand had ${star}`);
  assert.ok(new Set(firstHands.map((h) => [...h].sort().join())).size > 1);
});

test("a full XI never shows 12 of 11 or a redraw button", () => {
  for (const kind of KINDS) {
    const game = newDraft(kind, 3, "India");
    assert.match(game.app.innerHTML, /data-redraw/);
    game.draft();
    assert.match(game.app.innerHTML, /Your XI is ready/);
    assert.doesNotMatch(game.app.innerHTML, /12 of 11/);
    assert.doesNotMatch(game.app.innerHTML, /data-redraw/);
  }
});

test("a captain is set automatically at 11 picks", () => {
  for (const kind of KINDS) {
    const game = newDraft(kind, 5, "England");
    game.draft();
    const { captain, picks } = game.state();
    assert.ok(picks.some((p) => p.id === captain), `${kind}: captain ${captain}`);
    assert.match(game.app.innerHTML, new RegExp(`<option value="${captain}" selected>`));
  }
});

test("a wide's log line names the bowling side", () => {
  // Find a match seed whose third roll (the extra roll) is a wide.
  let seed = 1;
  for (; ; seed++) {
    let n = seed;
    for (let i = 0; i < 3; i++) n = (n * 9301 + 49297) % 233280;
    if (n / 233280 < 0.02) break;
  }
  for (const kind of KINDS) {
    for (const [batting, bowling] of [["South Africa", "India"], ["India", "South Africa"]]) {
      const game = browser(kind, 1, {
        team: "South Africa", opp: "India", firstBatTeam: batting, stage: "Semi-final", round: 0,
        innings: 0, score: [0, null, null, null], overs: [0, 0, 0, 0], wickets: [0, 0, 0, 0],
        balls: 0, totalBalls: 0, day: 1, seed, logs: [], result: "", tactic: "balanced", done: false,
      });
      game.click("[data-ball]");
      const line = game.state().logs[0];
      assert.match(line, new RegExp(`· ${bowling} concede a wide`), `${kind}: ${line}`);
      assert.ok(!line.includes(batting), `${kind}: ${line}`);
    }
  }
});

function assertRestartOnly(html, label) {
  assert.match(html, /data-restart(?![-\w])/, `${label}: no data-restart`);
  assert.doesNotMatch(html, /data-reset/, `${label}: unconfirmed data-reset`);
}

test("draft, dashboard and mid-tournament result use data-restart", () => {
  for (const kind of KINDS) {
    const game = newDraft(kind, 9, "Australia");
    assertRestartOnly(game.app.innerHTML, `${kind} draft`);
    game.draft();
    assertRestartOnly(game.app.innerHTML, `${kind} full draft`);
    game.click("[data-start]");
    assertRestartOnly(game.app.innerHTML, `${kind} dashboard`);
    game.click("[data-instant]");
    const state = game.state();
    assert.ok(state.done && (state.nextGroup || state.seriesNext), `${kind}: not mid-tournament`);
    assert.match(game.app.innerHTML, /completed-result/);
    assertRestartOnly(game.app.innerHTML, `${kind} result card`);
  }
});

test("result headline does not contain Group points", () => {
  for (const kind of ["t20", "odi"]) {
    for (let seed = 1; seed <= 4; seed++) {
      const game = newDraft(kind, seed, TEAMS[seed]);
      game.draft();
      game.click("[data-start]");
      for (let fixture = 1; fixture <= 3; fixture++) {
        if (fixture > 1) game.click("[data-group-next]");
        game.click("[data-instant]");
        assert.equal(game.state().groupPlayed, fixture);
        const headline = game.app.innerHTML.match(/completed-result[\s\S]*?<h2>([\s\S]*?)<\/h2>/);
        assert.ok(headline, `${kind} seed ${seed}: no result headline`);
        assert.doesNotMatch(headline[1], /Group points/);
      }
    }
  }
});
