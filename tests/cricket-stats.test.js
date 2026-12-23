// Analytics: the browser client, the two Pages Functions and their privacy rules.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { DatabaseSync } = require("node:sqlite");

const root = path.join(__dirname, "..");
const load = (file) => import(pathToFileURL(path.join(root, "functions/cricket/api", file)).href);
const api = Promise.all([load("events.js"), load("stats.js")]);
const KEY = "a-long-enough-test-key";

function fakeD1() {
  const db = new DatabaseSync(":memory:"), sql = [];
  const statement = (text, args = []) => ({
    bind: (...next) => statement(text, next),
    run: async () => { sql.push(text); db.prepare(text).run(...args); return {}; },
    first: async () => db.prepare(text).get(...args) || null,
    all: async () => ({ results: db.prepare(text).all(...args) }),
  });
  return { prepare: (text) => statement(text), raw: db, sql };
}
const visit = (n) => n.toString(16).padStart(32, "0");
const batch = (events, extra = {}) => ({ v: 1, visit: visit(1), seq: 1, game: "t20", device: "phone", returning: "new", installed: false, events, ...extra });
async function post(db, body, headers = {}) {
  const [{ onRequest }] = await api;
  const request = new Request("https://site.test/cricket/api/events", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { Origin: "https://site.test", "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9", "User-Agent": "SecretAgent/1.0", "CF-IPCountry": "ZA", ...headers } });
  return onRequest({ request, env: { SA20_DB: db } });
}
async function stats(env, key = KEY, days = 30) {
  const [, { onRequest }] = await api;
  const response = await onRequest({ request: new Request(`https://site.test/cricket/api/stats?days=${days}`, { headers: key === null ? {} : { Authorization: `Bearer ${key}` } }), env });
  return { status: response.status, cache: response.headers.get("Cache-Control"), body: await response.json() };
}
const rows = (db) => db.raw.prepare("SELECT * FROM cricket_events ORDER BY id").all();

test("only same-origin, small, well-formed batches are stored", async () => {
  const db = fakeD1();
  assert.equal((await post(db, batch([{ n: "menu" }]), { Origin: "https://elsewhere.test" })).status, 403);
  assert.equal((await post(db, batch([{ n: "menu" }]), { "Content-Type": "text/plain" })).status, 403);
  assert.equal((await post(db, "x".repeat(17000))).status, 413);
  assert.equal((await post(db, "{nope")).status, 400);
  assert.equal((await post(db, batch(Array(61).fill({ n: "menu" })))).status, 400);
  assert.equal((await post(db, batch([{ n: "menu" }], { device: "toaster" }))).status, 400);
  assert.equal((await post(db, batch([{ n: "menu" }], { visit: "me@example.com" }))).status, 400);
  const [{ onRequest }] = await api;
  assert.equal((await onRequest({ request: new Request("https://site.test/cricket/api/events"), env: {} })).status, 405);
  assert.equal((await post(undefined, batch([{ n: "menu" }]))).status, 204);
  assert.equal((await post(db, batch([{ n: "made_up" }, { n: "constructor" }]))).status, 204);
  assert.throws(() => rows(db), /no such table/);
  assert.equal((await post(db, batch([{ n: "pick", p: { player: "AB de Villiers", tier: "icon", pick: 1, slot: 4, email: "me@example.com" } }, { n: "pick", p: { player: "x".repeat(41), pick: 99 } }, { n: "nope" }], { extra: "no" }))).status, 204);
  assert.deepEqual(JSON.parse(rows(db)[0].events), [{ n: "pick", p: { player: "AB de Villiers", tier: "icon", pick: 1, slot: 4 } }, { n: "pick", p: {} }]);
});

test("one row per batch, repeats ignored, no IP address or user agent kept", async () => {
  const db = fakeD1();
  await post(db, batch([{ n: "menu" }, { n: "menu" }]));
  await post(db, batch([{ n: "menu" }]));
  assert.equal(rows(db).length, 1);
  assert.equal(db.sql.filter((s) => s.startsWith("CREATE")).length, 2);
  await post(db, batch([{ n: "menu" }], { seq: 2 }));
  assert.equal(db.sql.filter((s) => s.startsWith("CREATE")).length, 2);
  const stored = JSON.stringify(rows(db));
  assert.doesNotMatch(stored, /203\.0\.113|SecretAgent|"ZA"/);
  assert.match(rows(db)[0].hour, /^\d{4}-\d\d-\d\dT\d\d:00Z$/);
  const source = fs.readFileSync(path.join(root, "functions/cricket/api/events.js"), "utf8");
  assert.doesNotMatch(source, /console\.|CF-Connecting|User-Agent|request\.cf/);
});

test("caps per visit and per day, and old rows are deleted", async () => {
  const db = fakeD1();
  await post(db, batch([{ n: "menu" }]));
  assert.equal((await post(db, batch([{ n: "menu" }], { seq: 101 }))).status, 204);
  assert.equal(rows(db).length, 1);
  const { day, hour } = rows(db)[0];
  db.raw.prepare("INSERT INTO cricket_events (id,day,hour,visit,seq,game,device,\"returning\",installed,events) VALUES (10000,?,?,'f',1,'t20','phone','new',0,'[]')").run(day, hour);
  assert.equal((await post(db, batch([{ n: "menu" }], { seq: 2 }))).status, 204);
  assert.equal(rows(db).length, 2);
  db.raw.exec("UPDATE cricket_events SET day = '2000-01-01'");
  await post(db, batch([{ n: "menu" }], { seq: 3 }));
  assert.equal(rows(db).length, 1);
});

test("the numbers need the right key, and nothing shows without one set up", async () => {
  const db = fakeD1();
  await post(db, batch([{ n: "menu" }]));
  for (const env of [{ SA20_DB: db }, { SA20_DB: db, STATS_KEY: "short" }, { STATS_KEY: KEY }]) {
    const r = await stats(env, "short");
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { error: "not_set_up" });
  }
  const env = { SA20_DB: db, STATS_KEY: KEY };
  for (const key of [null, "", "wrong", KEY + "x", KEY.slice(1)]) assert.equal((await stats(env, key)).status, 401);
  const ok = await stats(env);
  assert.equal(ok.status, 200);
  assert.equal(ok.cache, "no-store");
  assert.doesNotMatch(JSON.stringify(ok.body), new RegExp(visit(1)));
  assert.equal((await stats({ SA20_DB: fakeD1(), STATS_KEY: KEY })).body.totals.visits, 0);
});

test("totals add up on a hand-made set", async () => {
  const db = fakeD1(), base = { mode: "live", format: "t20", stage: "group" };
  const xi = ["Virat Kohli", "Kagiso Rabada"];
  await post(db, batch([{ n: "open", p: { from: "search" } }, { n: "draft_start" }, { n: "pick", p: { player: "Virat Kohli" } }, { n: "draft_complete" },
    { n: "match_start", p: { ...base, sound: "on", pictures: "cartoon" } }, { n: "tactic", p: { side: "bat", plan: "attack", count: 3, result: "won" } },
    { n: "match_complete", p: { ...base, result: "won", minutes: 4, live_balls: 100, skip_over: 2, speeds: "1,4", xi } }]));
  await post(db, batch([{ n: "open" }, { n: "draft_start" }, { n: "match_start", p: { ...base, mode: "instant" } }, { n: "match_left", p: base },
    { n: "error", p: { message: "boom", file: "play.js", line: 3 } }], { visit: visit(2), device: "desktop", returning: "this-week", installed: true }));
  await post(db, batch([{ n: "open" }], { visit: visit(3), game: "home" }));
  db.raw.prepare("INSERT INTO cricket_events (day,hour,visit,seq,game,device,\"returning\",installed,events) VALUES (?,'x','old',1,'t20','phone','new',0,'[]')")
    .run(new Date(Date.now() + 7200000 - 9 * 86400000).toISOString().slice(0, 10));
  const { body } = await stats({ SA20_DB: db, STATS_KEY: KEY }, KEY, 7);
  assert.deepEqual(body.totals, { visits: 3, newVisits: 2, matchesStarted: 2, matchesFinished: 1, drafts: 1, errors: 1 });
  assert.equal(body.previous.visits, 1);
  assert.equal(body.daily.length, 7);
  assert.deepEqual([body.daily[6].t20, body.daily[6].home], [2, 1]);
  assert.deepEqual(body.funnel.t20, [2, 2, 1, 2, 1, 0]);
  assert.deepEqual(body.modes, { live: 1, instant: 1 });
  assert.deepEqual(body.lengths, [{ mode: "live", matches: 1, median: 4, buckets: [0, 1, 0, 0, 0] }]);
  assert.deepEqual(body.matches.byGame.t20, { started: 2, finished: 1, left: 1 });
  assert.deepEqual([body.used["skip:any"], body.used["speed:4"], body.used["sound:on"]], [1, 1, 1]);
  assert.deepEqual(body.players[0], { player: "Virat Kohli", picks: 1, matches: 1, wins: 1 });
  assert.deepEqual(body.tactics, [{ side: "bat", plan: "attack", matches: 1, wins: 1 }]);
  assert.deepEqual(body.device, { phone: 2, desktop: 1 });
  assert.equal(body.installed, 1);
  assert.deepEqual(body.errors, [{ message: "boom", file: "play.js", line: 3, game: "t20", count: 1 }]);
});

// The browser client in a pretend page.
function client({ host = "michaelfourie.co.za", navigator = {}, local = {}, session = {} } = {}) {
  const sent = [], handlers = {}, timers = [];
  const storage = (map) => ({ getItem: (k) => map[k] ?? null, setItem: (k, v) => { map[k] = String(v); }, removeItem: (k) => { delete map[k]; } });
  const window = {
    location: { hostname: host, protocol: "https:", pathname: "/cricket/t20/", origin: `https://${host}` },
    navigator: { sendBeacon: (url, blob) => { sent.push({ url, blob }); return true; }, ...navigator },
    localStorage: storage(local), sessionStorage: storage(session), crypto, Blob, screen: { width: 390, height: 844 },
    matchMedia: () => ({ matches: false }), setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout() {},
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    document: { referrer: "https://www.google.com/search?q=secret", addEventListener() {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, "cricket/stats.js"), "utf8"), { window, URL, TextEncoder, Date });
  const fire = (type, event = {}) => (handlers[type] || []).forEach((fn) => fn(event));
  const batches = async () => Promise.all(sent.map(async (s) => JSON.parse(await s.blob.text())));
  return { window, S: window.CricketStats, sent, timers, fire, batches, local, session };
}

test("nothing is sent with GPC, Do Not Track, opting out, on localhost or to robots", () => {
  for (const options of [{ navigator: { globalPrivacyControl: true } }, { navigator: { doNotTrack: "1" } }, { local: { "cricket-stats-off": "1" } },
    { host: "localhost" }, { navigator: { webdriver: true } }, { host: "localhost", local: { "cricket-stats-test": "1" }, navigator: { globalPrivacyControl: true } }]) {
    const c = client(options);
    c.S.track("menu"); c.S.match.start("t20", "a", { mode: "live" }); c.fire("pagehide");
    assert.equal(c.sent.length, 0, JSON.stringify(options));
    assert.equal(c.session["cricket-stats-visit"], undefined);
    assert.equal(c.local["cricket-stats-last"], undefined);
  }
  const test_ = client({ host: "localhost", local: { "cricket-stats-test": "1" } });
  test_.fire("pagehide");
  assert.equal(test_.sent.length, 1);
});

test("batches carry labels only, are bounded, and the switch works", async () => {
  const c = client({ local: { "cricket-stats-last": "2020-01-01" } });
  for (let i = 0; i < 500; i++) c.S.track("menu");
  assert.equal(c.sent.length, 0);
  assert.equal(c.timers[0].ms, 20000);
  c.fire("pagehide");
  const sent = await c.batches();
  assert.equal(sent.reduce((n, b) => n + b.events.length, 0), 200);
  assert.ok(sent.every((b) => b.events.length <= 60));
  assert.deepEqual(sent.map((b) => b.seq), [1, 2, 3, 4]);
  assert.equal(sent[0].returning, "later");
  assert.deepEqual(sent[0].events[0], { n: "open", p: { from: "search" } });
  assert.doesNotMatch(JSON.stringify(sent), /2020-01-01|google|secret/);
  c.S.setOn(false);
  assert.equal(c.session["cricket-stats-visit"], undefined);
  assert.equal(c.local["cricket-stats-last"], undefined);
  c.S.track("menu"); c.fire("pagehide");
  assert.equal(c.sent.length, 4);
});

test("a match is tallied and reported once, and errors are cleaned", async () => {
  const c = client();
  c.S.match.start("t20", "1", { mode: "live", format: "t20", stage: "group", sound: "off", pictures: "cartoon" });
  c.S.match.plan("t20", "bat", "attack"); c.S.match.plan("t20", "bat", "attack"); c.S.match.ball("t20", true, 4); c.S.match.ball("t20", false, 2); c.S.match.skip("t20", "over");
  c.S.match.start("t20", "1", { mode: "moments" });
  c.fire("pagehide"); c.fire("pagehide");
  c.S.match.end("t20", "won", { xi: ["A B"] });
  c.fire("error", { message: 'Bad 123 at https://x.test/a?b=1 "typed text"', filename: "https://michaelfourie.co.za/cricket/play.js?v=2", lineno: 7 });
  c.fire("error", { message: "Script error.", filename: "" });
  c.fire("error", { message: "theirs", filename: "chrome-extension://abc/x.js" });
  for (let i = 0; i < 9; i++) c.fire("error", { message: "again" });
  c.fire("pagehide");
  const events = (await c.batches()).flatMap((b) => b.events);
  const of = (n) => events.filter((e) => e.n === n);
  assert.equal(of("match_start").length, 1);
  assert.equal(of("match_left").length, 1);
  assert.deepEqual(of("tactic")[0].p, { mode: "live", format: "t20", stage: "group", side: "bat", plan: "attack", count: 2, result: "won" });
  const done = of("match_complete")[0].p;
  assert.deepEqual([done.live_balls, done.speeds, done.skip_over, done.result, done.mode], [1, "4", 1, "won", "live"]);
  assert.equal(of("error").length, 5);
  assert.deepEqual(of("error")[0].p, { message: 'Bad  at  "…"', file: "play.js", line: 7 });
  assert.equal(c.local["cricket-stats-match-t20"], undefined);
});
