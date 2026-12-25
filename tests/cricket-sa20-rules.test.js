// SA20 match rules 5 (real records). The server replays Daily seasons, so it must get exactly what the browser gets.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), { createHash } = require("node:crypto");
const load = require("./tools/cricket-ratings/sa20_sides.js");
const client = load("client"), server = load("server");
const plain = (m) => JSON.stringify([m.ground, m.toss, m.field, m.win, m.bonus, m.result, m.innings.map((x) => [x.t, x.r, x.w, x.b, x.ex, x.fow, x.bats.map((u) => [u.id, u.r, u.b, u.f, u.s, u.out]), x.bowl])]);
// The server has no player names, so only the figures are compared.
const figures = (m) => JSON.stringify([m.ground, m.toss, m.field, m.win, m.bonus, m.result, m.innings.map((x) => [x.t, x.r, x.w, x.b, x.ex, x.bats.map((u) => [u.id, u.r, u.b, u.f, u.s, !!u.out]), x.bowl])]);
const seasons = (api, rules, count, plain) => Array.from({ length: count }, (_, q) => { const g = api.season(client.xi(q), 900 + q * 77, q % 7, rules); return g.games.map((f, i) => plain(api.play(f, (g.seed + Math.imul(i + 1, 7919)) >>> 0))).join("\n"); }).join("\n");
const hash = (t) => createHash("sha256").update(t).digest("hex");

test("the browser and the server run the same file and get the same matches", () => {
  assert.equal(fs.readFileSync("cricket/sa20/match5-core.js", "utf8"), fs.readFileSync("functions/_shared/sa20-match5-core.js", "utf8"));
  for (const rules of [4, 5]) assert.equal(hash(seasons(client, rules, 14, figures)), hash(seasons(server, rules, 14, figures)), `rules ${rules}`);
});
test("seasons under the old rules never change", () => assert.equal(hash([2, 3, 4].map((r) => seasons(client, r, 5, plain)).join()), "b61e700ecb8241ca38aa90b25f069559cebae504a50ca6a364569c347d6c7373"));
test("rules 5 gives real SA20 scores and wickets", () => {
  const first = [], venue = {}, out = {}; let n = 0, chase = 0, matches = 0;
  for (let q = 0; q < 20; q++) {
    const g = client.season(client.xi(q), 40 + q, q % 7, 5);
    g.games.forEach((f, i) => { const m = client.play(f, 1000 * q + i); matches++; first.push(m.innings[0].r); chase += m.win === m.innings[1].t; (venue[m.ground] ??= []).push(m.innings[0].r);
      for (const x of m.innings) {
        assert.equal(x.bats.reduce((a, u) => a + u.r, 0) + x.ex, x.r, "every run belongs to somebody");
        for (const u of x.bats) if (u.out) { n++; const k = u.out.startsWith("c & b") ? "cb" : u.out.split(" ")[0]; out[k] = (out[k] || 0) + 1; }
      } });
  }
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  assert.ok(Math.abs(mean(first) - 166) < 6, `first innings ${mean(first)}`);
  assert.ok(mean(venue[3]) > mean(venue[4]) + 10, "Centurion scores faster than Paarl");
  assert.ok(chase / matches > 0.4 && chase / matches < 0.54);
  assert.ok(out.run / n < 0.075 && out.st / n > 0.01 && out.cb / n > 0.015);
});
test("a Daily switches rules on one date, for player and server alike", () => {
  const server = fs.readFileSync("functions/cricket/sa20/api/board.js", "utf8");
  assert.ok(server.includes("date>=globalThis.SA20M5.DAILY_FROM?5:"));
  const box = {}; new Function("globalThis", fs.readFileSync("cricket/sa20/match5-core.js", "utf8"))(box);
  assert.equal(box.SA20M5.rulesFor(box.SA20M5.DAILY_FROM), 5); assert.equal(box.SA20M5.rulesFor("2026-12-26"), 4);
});
test("a Daily with a rating limit always deals a hand", () => {
  // Every Tuesday draft used to stop around the seventh pick with nothing to choose.
  const vm = require("node:vm"), box = vm.createContext({ console }); vm.runInContext(fs.readFileSync("cricket/sa20/phase1-core.js", "utf8"), box);
  const P1 = box.SA20P1, pool = client.pool, byId = new Map(pool.map((p) => [p.id, p]));
  for (const [date, order] of [["2026-12-29", (a, b) => b.ov - a.ov], ["2027-01-05", (a, b) => a.ov - b.ov], ["2027-01-12", () => 0]]) {
    const daily = P1.dailyChallenge(date), xi = [], seen = {}; assert.ok(daily.rules.ratingCap);
    while (xi.length < 11) {
      const o = P1.offer({ pool, seed: Number(date.replace(/-/g, "")), round: xi.length + 1, picked: xi.slice(), mode: "daily", rules: daily.rules, state: { seen: { ...seen }, cooldowns: {} }, discarded: [], theme: daily.draftTheme || undefined, rerollIndex: 0, left: 2 });
      assert.ok(!o.error && o.cards.length, `${date} pick ${xi.length + 1}: ${o.error}`);
      for (const c of o.cards) { seen[c.id] = 1; assert.ok(P1.completionPossible(pool, [...xi, c.id], daily.rules), "every card leaves a legal side"); }
      xi.push(o.cards.map((c) => byId.get(c.id)).sort(order)[0].id);
    }
    assert.ok(xi.reduce((a, id) => a + byId.get(id).ov, 0) <= daily.rules.ratingCap);
  }
});
