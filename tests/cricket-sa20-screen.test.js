const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const read = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const game = read("cricket/sa20/game.js"), page = read("cricket/sa20/index.html"), sw = read("cricket/sa20/sw.js");

// The leaderboard server replays Daily seasons, so a change here must be deliberate and matched on the server.
test("the SA20 match engine and ratings have not changed", () => {
  const pool = game.indexOf("const pool=");
  const engine = game.slice(pool, game.indexOf("\n", pool)) + game.slice(game.indexOf("function rng(seed)"), game.indexOf("function table(until)"));
  assert.equal(createHash("sha256").update(engine).digest("hex"), "78f4890f2565a7ceb7569d352cd953cb3b871d39e2b667a0622bd4f7e05685ae");
  assert.equal(read("cricket/sa20/phase1-core.js"), read("functions/_shared/sa20-phase1-core.js"));
});
test("everything the SA20 page loads is saved for offline play", () => {
  const loaded = [...page.matchAll(/(?:src|href)="(\/cricket\/[^"]+\.(?:js|css)[^"]*)"/g)].map((m) => m[1]);
  assert.ok(loaded.length >= 11);
  const assets = sw.slice(sw.indexOf("const ASSETS"), sw.indexOf("])"));
  for (const file of loaded) { assert.ok(assets.includes(`'${file}'`), `${file} is missing from sw.js`); assert.ok(fs.existsSync(file.slice(1).split("?")[0]), file); }
  const version = sw.match(/SHELL_VERSION='([^']+)'/)[1];
  for (const f of ["game.js", "game.css"]) assert.ok(read(`cricket/sa20/${f}`).startsWith(`/* SA20-PWA-RELEASE:${version} */`), f);
});
test("a live SA20 match only stops for the decisions that matter", () => {
  const source = game.match(/function decisionMatters\(pending\)\{[\s\S]*?\n\}/)[0];
  const state = { mode: "live", decisions: [] }, matters = new Function("g", `${source};return decisionMatters`)(() => ({ phase2: state }));
  const ask = (kind, over, extra = {}) => matters({ kind, ctx: { innings: 0, over, w: 2, ...extra } });
  assert.equal(ask("toss", 0), true);
  assert.deepEqual([...Array(20).keys()].filter((over) => ask("bowler", over)), [0, 6, 15]);
  assert.equal(ask("bowler", 3, { superOver: true }), true);
  assert.equal(ask("promotion", 4), false);
  assert.equal(ask("promotion", 12), true);
  state.decisions.push({ kind: "promotion", innings: 0 });
  assert.equal(ask("promotion", 13), false);
  state.askBowler = true;
  assert.equal(ask("bowler", 9), true);
  state.mode = "moments";
  assert.equal(ask("promotion", 13), true);
});
test("player photos are local, credited and freely licensed", () => {
  const window = {}; new Function("window", read("cricket/portraits.js"))(window);
  const credits = read("cricket/photos/index.html"), all = Object.entries(window.cricketPortraits.international);
  assert.ok(all.length > 100);
  for (const [name, p] of all) {
    assert.ok(fs.existsSync(p.url.slice(1)), name);
    assert.match(p.licence, /^(CC BY|CC0|Public domain|GODL)/, name);
    assert.ok(p.photographer && p.source.startsWith("https://commons.wikimedia.org/"), name);
    assert.ok(credits.includes(p.url), name);
  }
});
test("game pages are always fetched fresh", () => {
  const headers = read("_headers");
  for (const path of ["", "sa20/", "t20/", "odi/", "tests/"]) assert.ok(headers.includes(`\n/cricket/${path}\n  Cache-Control: no-cache, no-store, must-revalidate`), path);
});
