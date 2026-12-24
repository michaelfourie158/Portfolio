const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
require("../cricket/players.js");
require("../cricket/engine.js");

const source = ["sa20/phase1-core.js", "players.js", "grounds.js", "engine.js", "play.js"].map((f) => fs.readFileSync("cricket/" + f, "utf8")).join("\n");
const script = new vm.Script(source);
const TEAMS = ["South Africa", "India", "Australia", "England", "New Zealand", "Pakistan", "Sri Lanka", "West Indies"];
const KINDS = ["t20", "odi", "tests"];
const POOL = CricketPlayers.build("t20");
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
  const dialogs = [];
  const app = {
    append: (node) => dialogs.push(node),
    innerHTML: "",
    querySelector: () => null,
    addEventListener: (type, fn) => (handlers[type] = fn),
  };
  const math = Object.create(Math);
  math.random = prng(seed);
  script.runInNewContext({
    location: { pathname: `/cricket/${kind}/` },
    document: { querySelector: (q) => (q === "#app" ? app : null), createElement: () => ({ addEventListener() {}, showModal() {}, remove() {} }) },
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
  return { app, click, state, draft, dialogs };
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
  assert.ok(!roles.includes("BWL") || roles.lastIndexOf("BAT") < roles.indexOf("BWL"), `${label}: batting order ${roles}`);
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

test("offers vary between drafts, are five unique players and always end in a legal XI", () => {
  const firstHands = [];
  for (let seed = 1; seed <= 40; seed++) {
    const game = newDraft("t20", seed, TEAMS[seed % 8]);
    firstHands.push(game.state().offers.map((p) => p.n));
    game.draft(prng(seed * 31), ({ offers, picks }) => {
      const label = `seed ${seed}, pick ${picks.length + 1}`;
      // Only the last picks may run short, when the side still needs one exact role.
      assert.ok(offers.length === 5 || (picks.length >= 9 && offers.length > 0), `${label}: ${offers.length} offers`);
      assert.equal(new Set(offers.map((p) => p.id)).size, offers.length, label);
      assert.ok(!offers.some((p) => picks.some((x) => x.id === p.id)), `${label}: offered a drafted player`);
    });
    const { picks, team } = game.state();
    assert.ok(picks.some((p) => p.role === "WK"), `seed ${seed}: no keeper`);
    assert.ok(picks.filter(bowls).length >= 5, `seed ${seed}: too few bowlers`);
    assert.ok(picks.filter((p) => p.country !== team).length <= 4, `seed ${seed}: too many guests`);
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
  // Find a match seed whose first roll is a wide in every format.
  let seed = 1;
  while (CricketEngine.next(seed).value >= CricketEngine.FORMATS.tests.wide[1]) seed++;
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

test("the draft menu restarts through the confirmation", () => {
  const play = require("node:fs").readFileSync("cricket/play.js", "utf8");
  assert.match(play, /openDialog\("draftMenu"[^\n]*data-restart>/);
});

test("draft, dashboard and mid-tournament result use data-restart", () => {
  for (const kind of KINDS) {
    const game = newDraft(kind, 9, "Australia");
    assert.match(game.app.innerHTML, /data-menu/, `${kind} draft`);
    game.draft();
    assert.match(game.app.innerHTML, /data-menu/, `${kind} full draft`);
    assert.doesNotMatch(game.app.innerHTML, /data-reset/, `${kind}: unconfirmed data-reset`);
    game.click("[data-start]");
    // The season screen restarts from its menu, which leads to the confirmation.
    assert.match(game.app.innerHTML, /data-menu/, `${kind} dashboard`);
    assert.doesNotMatch(game.app.innerHTML, /data-reset/, `${kind} dashboard: unconfirmed data-reset`);
    game.click("[data-menu]");
    assertRestartOnly(game.dialogs.at(-1).innerHTML, `${kind} season menu`);
    game.click("[data-restart]");
    assert.equal(game.dialogs.at(-1).id, "restartModal", `${kind}: no confirmation`);
    assert.match(game.dialogs.at(-1).innerHTML, /data-reset[\s\S]*data-restart-cancel/, `${kind} confirmation`);
    assert.ok(game.state().picks.length === 11, `${kind}: cleared before confirming`);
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

test("losing a semi-final ends the tournament instead of offering it again", () => {
  let losses = 0;
  const game = newDraft("t20", 2, "India");
  game.draft();
  game.click("[data-start]");
  for (let seed = 1; seed <= 12; seed++) {
    const saved = { ...game.state(), stage: "Semi-final", groupPlayed: 3, qualified: true, seed: seed * 7919 };
    const semi = browser("t20", 2, saved);
    semi.click("[data-quick]");
    if (semi.state().round === 1) continue;
    losses++;
    assert.doesNotMatch(semi.app.innerHTML, /data-semi-next/);
    assert.match(semi.app.innerHTML, /data-restart|data-reset/);
  }
  assert.ok(losses > 0, "at least one seed should lose the semi-final");
});

test("the season screen offers the toss choice only when it was won, and resumes a match under way", () => {
  const base = newDraft("t20", 4, "India");
  base.draft();
  base.click("[data-start]");
  const fresh = browser("t20", 4, { ...base.state(), tossWon: true });
  assert.match(fresh.app.innerHTML, /data-toss="bat"/);
  assert.match(fresh.app.innerHTML, /data-live>Play match</);
  assert.match(fresh.app.innerHTML, /data-dashboard-tab="Season" aria-pressed="true"/);
  const lost = browser("t20", 4, { ...base.state(), tossWon: false });
  assert.doesNotMatch(lost.app.innerHTML, /data-toss/);
  assert.match(lost.app.innerHTML, /won the toss and chose to/);
  const mid = browser("t20", 4, { ...base.state(), balls: 8, score: [12, null, null, null], wickets: [1, 0, 0, 0], inningsBalls: [8, 0, 0, 0] });
  assert.match(mid.app.innerHTML, /data-live>Continue match<small>[A-Z]+ 12\/1 \(1\.2 ov\)/);
  assert.doesNotMatch(mid.app.innerHTML, /data-toss/);
});

test("a finished run shows its outcome and only a confirmed restart", () => {
  const base = newDraft("t20", 6, "England");
  base.draft();
  base.click("[data-start]");
  const state = base.state();
  const run = (extra) => browser("t20", 6, { ...state, done: true, ...extra }).app.innerHTML;
  const champions = run({ champion: true, stage: "Final" });
  assert.match(champions, /Champions!/);
  assert.match(champions, /sx-trophy/);
  const out = run({ stage: "Group stage complete", qualified: false });
  assert.match(out, /Knocked out/);
  for (const html of [champions, out]) {
    assertRestartOnly(html, "finished run");
    assert.doesNotMatch(html, /data-live|data-moments|data-instant|data-toss/);
  }
});

test("stats and fixtures come from the saved matches", () => {
  const game = newDraft("t20", 8, "Pakistan");
  game.draft();
  game.click("[data-start]");
  game.click("[data-instant]");
  const { history, batting, picks } = game.state();
  game.click("[data-dashboard-open]");
  game.click("[data-dashboard-tab]", { dashboardTab: "Fixtures" });
  assert.match(game.app.innerHTML, new RegExp(`v ${history[0].opponent}</b><small>Group match 1<`));
  game.click("[data-dashboard-tab]", { dashboardTab: "Stats" });
  const ids = new Set(picks.map((p) => p.id));
  const top = batting.flat().filter((x) => ids.has(x.id)).sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  assert.match(game.app.innerHTML, new RegExp(`<b>${top.name}</b><strong>${top.runs}<small>${top.balls} balls`));
  assert.match(game.app.innerHTML, /<b>1<\/b><span>Played<\/span>/);
});
