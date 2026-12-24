// Checks offline play in a real browser at phone size: every game drafted, played, closed and reopened with no connection,
// then an update, a failed save, a weak signal, and SA20 next to the other games. It serves the repo itself.
// node tests/tools/cricket-offline-check.js [screenshot folder] [site address, for the first part only]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../.."), out = process.argv[2] || require("os").tmpdir(), site = process.argv[3];
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", webmanifest: "application/json", png: "image/png", webp: "image/webp" };
let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", what); };
// Each scenario gets its own server, so it can be slowed down, broken or updated on its own.
const serve = () => new Promise((done) => {
  const o = { delay: 0, gone: "", swap: (f, b) => b };
  o.server = http.createServer((q, r) => setTimeout(() => {
    const url = q.url.split("?")[0]; let file = path.join(root, decodeURIComponent(url));
    try { if (o.gone && url.endsWith(o.gone)) throw 0; if (fs.statSync(file).isDirectory()) file += "/index.html"; const body = o.swap(url, fs.readFileSync(file)); r.setHeader("content-type", types[file.split(".").pop()] || "application/octet-stream"); r.setHeader("cache-control", "no-cache"); r.end(body); }
    catch { r.statusCode = 404; r.end("{}"); }
  }, o.delay)).listen(0, () => { o.base = "http://localhost:" + o.server.address().port; done(o); });
});
(async () => {
  const browser = await chromium.launch(), phone = () => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const open = async (c, url) => { const p = await c.newPage(); p.setDefaultTimeout(9000); p.on("pageerror", (e) => p.mayBreak || check(false, "page error " + e.message)); await p.goto(url); return p; };
  const text = async (p, want) => { for (let i = 0; i < 40; i++) { if (await p.evaluate(() => window.CricketOffline?.text()) === want) return true; await p.waitForTimeout(500); } return false; };
  const READY = "Ready to play offline";
  const run = async (name, fn) => { const o = site ? { base: site } : await serve(), c = await phone(); try { await fn(o, c); } catch (e) { check(false, name + ": " + e.message.slice(0, 300)); } await c.close(); o.server?.closeAllConnections(); o.server?.close(); };
  const jobs = ["t20", "odi", "tests"].map((k) => run(k, async (o, c) => {
    // Only the home page is opened with a connection: that alone must save every game.
    let p = await open(c, o.base + "/cricket/"); check(await text(p, READY), k + " saved from the home page"); await p.close();
    await c.setOffline(true);
    p = await open(c, `${o.base}/cricket/${k}/`);
    await p.click('[data-team="South Africa"]'); await p.click("[data-menu]"); await p.waitForTimeout(500);
    check(await p.locator("#draftMenu [data-offline]").innerText() === READY, k + " menu says ready"); await p.screenshot({ path: `${out}/offline-${k}-menu.png` }); await p.click("#draftMenu [data-close]");
    for (let i = 0; i < 11; i++) await p.click("[data-pick]"); await p.click("[data-start]");
    await p.click(".sx [data-live]"); await p.waitForSelector("body.match-active"); await p.waitForTimeout(4000);
    check(await p.evaluate(() => document.fonts.check("700 16px Barlow") && [...document.styleSheets].length >= 8), k + " fonts and styles"); await p.screenshot({ path: `${out}/offline-${k}-live.png` });
    await p.close(); p = await open(c, `${o.base}/cricket/${k}/`); await p.waitForTimeout(500); check(await p.locator("body.match-active").count() === 1, k + " reopens offline in the same match"); await p.click("#matchSeason");
    await p.click("[data-pictures=photos]"); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/offline-${k}-photos.png` });
    await p.goto(o.base + "/cricket/"); check(await p.locator(`a[href="/cricket/${k}/"]`).count() > 0, k + " home page offline");
    await p.goto(o.base + "/cricket/sa20/"); check(/No connection/.test(await p.innerText("h1")), "SA20 never opened: friendly page"); await p.screenshot({ path: `${out}/offline-sorry.png` });
  }));
  if (!site) jobs.push(
    run("update", async (o, c) => {
      let p = await open(c, o.base + "/cricket/t20/"); check(await text(p, READY), "update: first save");
      o.swap = (f, b) => /^\/cricket\/(t20|odi|tests)\/$/.test(f) ? b.toString().replace(/play\.js\?v=[\w-]+/, "play.js?v=next") : f === "/cricket/play.js" ? b + "\nwindow.NEW=1" : b;
      await p.reload(); check(await p.evaluate(() => window.NEW === 1), "update: new version shows on the very next visit");
      await p.waitForTimeout(2500); const keys = await p.evaluate(async () => (await (await caches.open("cricket-games-v1")).keys()).map((r) => r.url).filter((u) => u.includes("/play.js"))); check(keys.length === 1 && keys[0].endsWith("=next"), "update: old file cleared, new one saved");
      await c.setOffline(true); await p.reload(); check(await p.evaluate(() => window.NEW === 1), "update: new version offline");
      await c.setOffline(false); o.gone = "engine.js"; p.mayBreak = true; o.swap = (f, b) => f === "/cricket/t20/" ? b.toString().replace(/engine\.js\?v=[\w-]+/, "engine.js?v=broken") : b;
      await p.goto(o.base + "/cricket/t20/").catch(() => {}); await p.waitForTimeout(2000); await c.setOffline(true); const q = await open(c, o.base + "/cricket/t20/"); check(await q.locator("[data-team]").count() > 0, "a half-finished update leaves the old game playable offline");
    }),
    run("live-like", async (o, c) => {
      // Big files, and Cloudflare adds a different script to every page view.
      let views = 0; const saves = []; o.swap = (f, b) => { if (f === "/cricket/players.js") saves.push(f); return f.endsWith("/") ? b.toString().replace("</body>", `<script>window.CF="/cdn-cgi/x?${++views}"</script></body>`) : f.endsWith(".js") ? b + "\n/*" + "x".repeat(6e6) + "*/" : b; };
      const p = await open(c, o.base + "/cricket/"); check(await text(p, READY), "big files are saved");
      const before = saves.length; await p.reload(); await p.reload(); await p.waitForTimeout(1500); check(saves.length === before, "an unchanged page is not saved again");
      await c.setOffline(true); await p.goto(o.base + "/cricket/t20/"); check(await p.evaluate(() => !window.CF), "Cloudflare's script is left out of the saved copy");
    }),
    run("failed", async (o, c) => { o.gone = "players.js"; const p = await c.newPage(); await p.goto(o.base + "/cricket/"); check(await text(p, "Not saved for offline play yet. Open this again with a connection."), "a missing file is reported, not called ready"); o.gone = ""; await p.reload(); check(await text(p, READY), "and it recovers on the next visit"); }),
    run("weak signal", async (o, c) => { let p = await open(c, o.base + "/cricket/t20/"); check(await text(p, READY), "weak signal: saved"); await p.close(); o.delay = 30000; const t = Date.now(); p = await c.newPage(); await p.goto(o.base + "/cricket/t20/", { waitUntil: "domcontentloaded" }); await p.waitForSelector("[data-team]"); const ms = Date.now() - t; check(ms < 7000, `weak signal: opened from the saved copy after ${ms} ms`); }),
    run("sa20", async (o, c) => {
      let p = await open(c, o.base + "/cricket/"); await text(p, READY); await p.goto(o.base + "/cricket/sa20/"); const t = Date.now();
      await p.waitForFunction(() => /is ready/.test(document.querySelector("#offlineStatusTitle").textContent)); check(true, `SA20 says ready ${Date.now() - t} ms after coming from the home page`);
      const names = await p.evaluate(() => caches.keys()); check(names.length === 2, "both saved copies exist: " + names);
      await c.setOffline(true); for (const [g, s] of [["sa20", "[data-click=addPick]"], ["t20", "[data-team]"]]) { await p.goto(`${o.base}/cricket/${g}/`); await p.waitForTimeout(500); check(await p.locator(s).count() > 0, g + " opens offline next to the other"); }
    }));
  await Promise.all(jobs); await browser.close(); console.log(bad ? bad + " problems" : "all good"); process.exit(bad ? 1 : 0);
})();
