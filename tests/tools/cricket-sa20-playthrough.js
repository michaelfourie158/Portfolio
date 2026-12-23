// Plays SA20 XI with real clicks at four screen sizes: practice draft (redraw, keep a card, details, menu),
// Daily draft, ready screen, season tabs, a live match left and resumed, then instant results to the end.
// Prints page errors and sideways scrolling. It serves the repo itself and blocks outside hosts.
// node tests/tools/cricket-sa20-playthrough.js [screenshot folder]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../.."), out = process.argv[2] || path.join(require("os").tmpdir(), "sa20-shots");
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", webmanifest: "application/json", png: "image/png", jpg: "image/jpeg" };
const server = http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  try { if (fs.statSync(file).isDirectory()) file += "/index.html"; const body = fs.readFileSync(file); r.setHeader("content-type", types[file.split(".").pop()] || "application/octet-stream"); r.end(body); }
  catch { r.statusCode = 404; r.end("{}"); }
});
let problems = 0;
const fail = (...a) => { problems++; console.log(...a); };

async function play(browser, base, [size, width, height]) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 500, isMobile: width < 500 });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => fail(size, "PAGE ERROR", e.message));
  await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
  await page.route("**/cricket/**/api/**", (r) => r.fulfill({ contentType: "application/json", body: '{"rows":[],"dailyRank":3}' }));
  const click = (selector) => page.locator(selector).first().click();
  const has = async (selector) => (await page.locator(selector).count()) > 0;
  const shot = async (name, full) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${out}/${size}-${name}.png`, fullPage: !!full });
    const wide = await page.evaluate(() => { const d = document.querySelector("dialog[open]"); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d ? d.scrollWidth - d.clientWidth : 0); });
    if (wide > 0) fail(size, name, "SIDEWAYS SCROLL", wide);
  };
  // How far the gold button's bottom edge sits below the screen (0 or less means no scrolling needed).
  const below = () => page.evaluate(() => Math.round(document.querySelector(".dx-go").getBoundingClientRect().bottom + scrollY - innerHeight));
  // The match result slides in, so wait for it before going on.
  const next = async () => { await page.waitForSelector("[data-click=nextGame]"); await page.waitForTimeout(1000); await click("[data-click=nextGame]"); };
  const close = async () => { if (await has("#modal[open]")) await click("#modal .close"); };
  const pick = async () => {
    if (await has("[data-click=reveal]")) await click("[data-click=reveal]");
    await click("[data-click=addPick]");
  };
  const menu = async (name) => { await click("[data-click=menu]"); if (name) await click(`#modal :text-is("${name}")`); };
  let step = "open";
  try {
    await page.goto(base + "/cricket/sa20/");
    await shot("guide");
    await close();
    step = "draft";
    await shot("draft");
    const draftBelow = await below();
    await click(".sa-open"); await shot("details"); await close();
    await menu(); await shot("menu"); await close();
    await menu("Player ranks"); await shot("ranks"); await close();
    await menu("How to play"); await shot("rules"); await close();
    await menu("Records"); await shot("records"); await close();
    await menu("Leaders"); await shot("leaders"); await close();
    await menu("Challenge a friend"); await shot("invite"); await close();
    await menu("Compare these five"); await shot("compare"); await close();
    await menu("Edit team"); await shot("edit"); await close();
    await menu("Play offline"); await shot("offline"); await page.evaluate(() => scrollTo(0, 0));
    await click(".dx-hand button >> nth=2");
    await click("[data-click=redrawAsk]"); await shot("redraw");
    await click("#modal [data-click=reroll]");
    await click("[data-click=redrawAsk]");
    if (await has("#modal [data-click=keepRedraw]:not(:disabled)")) await click("#modal [data-click=keepRedraw]");
    else await close();
    await click("[data-pictures], [data-click=pictures][data-args=photos]"); await shot("draft-photos");
    await click("[data-click=pictures][data-args=cartoon]");
    if (await has("[data-click=slotBy][data-args='1']:not(:disabled)")) await click("[data-click=slotBy][data-args='1']");
    for (let i = 0; i < 4; i++) await pick();
    await shot("draft-mid");
    const midBelow = await below();
    await click(".dx-xi li.on button"); await shot("inspect"); await close();
    step = "picks";
    for (let i = 0; i < 14 && await has("[data-click=addPick], [data-click=reveal]"); i++) await pick();
    step = "ready";
    await shot("ready"); await shot("ready-full", true);
    await click("[data-click=move][data-args='0,1']");
    await click("[data-act=forecast]"); await page.waitForFunction(() => /Title/.test(document.querySelector("#chance")?.textContent)); await shot("odds"); await close();
    await click(".setup [data-click=begin]");
    await close();
    step = "season";
    await shot("season"); await shot("season-full", true);
    const seasonBelow = await below();
    await click("[data-click=briefing]"); await shot("briefing"); await close();
    await click(".sa-links [data-click=roster]"); await shot("opponents"); await close();
    for (const [i, name] of [[1, "fixtures"], [2, "stats"], [3, "myxi"], [0, "season"]]) { await click(`[data-click=tab][data-args="${i}"]`); if (i) await shot(name); }
    step = "live match";
    await click(".phase2-modes [data-args=live], .dx-go[data-args=live]");
    await page.waitForSelector("body.match-active .mx-score");
    await page.waitForTimeout(1500);
    await shot("live");
    await click("#matchSeason, [data-click=seasonReturn]");
    await click("[data-click=confirmSeasonReturn]");
    await shot("suspended");
    await click(".sx [data-click=resumeMatch]");
    await page.waitForSelector("body.match-active .mx-score");
    await click("[data-click=seasonReturn]"); await click("[data-click=confirmSeasonReturn]");
    await click(".sx [data-click=resumeMatch]");
    await click(".match-menu summary"); await click("[data-click=skipMatchAsk]"); await click("#modal [data-click=end]"); await close();
    await shot("result");
    await next();
    step = "results";
    await shot("after"); await shot("after-full", true);
    await click(".sx-verdict [data-click=report]"); await shot("report");
    await click("#modal [data-click=showCard]"); await shot("scorecard"); await close();
    await click("[data-click=tab][data-args='2']"); await click("[data-click=manageXi], [data-click=tab][data-args='3']"); await close();
    await click("[data-click=tab][data-args='0']");
    let played = 1;
    for (; played < 20 && !await has(".sx-end"); played++) {
      await click(".sx-hero [data-click=instantResult]");
      if (played === 6) { await shot("mid"); await shot("mid-full", true); await click("[data-click=manageXi]"); await shot("manage"); await close(); }
    }
    step = "end";
    await shot("end"); await shot("end-full", true);
    await click("[data-click=tab][data-args='1']"); await shot("end-fixtures");
    await click("[data-click=only]"); await shot("all-fixtures");
    await click("[data-click=tab][data-args='2']"); await shot("end-stats");
    await click("[data-click=tab][data-args='0']");
    await click("[data-click=rebuildAsk]"); await click("#modal [data-click=retainStart]"); await shot("retain"); await close();
    await click("[data-click=runBackAsk]"); await click("#modal [data-click=confirmRunBack]"); await shot("runback");
    step = "daily";
    await page.goto(base + "/cricket/sa20/?daily=1");
    await close();
    await shot("daily");
    const dailyBelow = await below();
    await click(".sa-chip"); await shot("brief"); await close();
    await pick();
    for (let i = 0; i < 14 && await has("[data-click=addPick], [data-click=reveal]"); i++) await pick();
    await shot("daily-ready");
    await click(".setup [data-click=begin]"); await close();
    // Daily has no Instant Result, so each match is entered and skipped by hand.
    for (let i = 0; i < 20 && !await has(".sx-end"); i++) {
      await click(".sx-hero [data-click=playLive]");
      await page.waitForSelector("body.match-active .mx-score");
      if (!await page.locator("[data-click=skipMatchAsk]").isVisible()) await click(".match-menu summary"); await click("[data-click=skipMatchAsk]"); await click("#modal [data-click=end]"); await close();
      await next();
      if (i === 0) await shot("daily-season");
    }
    await shot("daily-end"); await shot("daily-end-full", true);
    console.log(size, "done: matches clicked", played, "| gold button below the screen: draft", draftBelow, "mid-draft", midBelow, "daily", dailyBelow, "season", seasonBelow);
  } catch (e) {
    fail(size, "FAILED at", step, e.message.slice(0, 500));
    await page.screenshot({ path: `${out}/${size}-error.png` });
  }
  await context.close();
}

server.listen(0, async () => {
  fs.mkdirSync(out, { recursive: true });
  const base = "http://localhost:" + server.address().port, started = Date.now(), browser = await chromium.launch();
  await Promise.all([["m", 390, 844], ["s", 390, 664], ["x", 320, 568], ["d", 1366, 768]].map((size) => play(browser, base, size)));
  await browser.close();
  server.close();
  console.log(`${problems} problems, ${Math.round((Date.now() - started) / 1000)}s, screenshots in ${out}`);
  process.exitCode = problems ? 1 : 0;
});
