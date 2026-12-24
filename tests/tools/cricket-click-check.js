// Presses the match buttons the way a person does (held for a moment) while a match plays itself, in all four games,
// and counts presses that never became a click. Also takes a picture of the match screen at several desktop sizes.
// node tests/tools/cricket-click-check.js [screenshot folder] [site address, to check the live site instead] [games, such as sa20,t20]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../.."), out = process.argv[2] || path.join(require("os").tmpdir(), "click-shots");
fs.mkdirSync(out, { recursive: true });
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", webmanifest: "application/json", png: "image/png", jpg: "image/jpeg" };
const server = http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  try { if (fs.statSync(file).isDirectory()) file += "/index.html"; const body = fs.readFileSync(file); r.setHeader("content-type", types[file.split(".").pop()] || "application/octet-stream"); r.end(body); }
  catch { r.statusCode = 404; r.end("{}"); }
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = process.argv[3] || "http://localhost:" + server.address().port, browser = await chromium.launch();
  let bad = 0;
  await Promise.all((process.argv[4] || "sa20,t20,odi,tests").split(",").map(async (game) => {
    const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" })).newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => { bad++; console.log(game, "PAGE ERROR", e.message); });
    await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
    await page.route("**/cricket/**/api/**", (r) => r.fulfill({ contentType: "application/json", body: '{"rows":[]}' }));
    const click = (s) => page.locator(s).first().click(), has = async (s) => (await page.locator(s).count()) > 0;
    await page.goto(`${base}/cricket/${game}/`);
    if (game === "sa20") {
      if (await has("#modal[open]")) await click("#modal .close");
      for (let i = 0; i < 16 && await has("[data-click=addPick], [data-click=reveal]"); i++) { if (await has("[data-click=reveal]")) await click("[data-click=reveal]"); await click("[data-click=addPick]"); }
      await click(".setup [data-click=begin]");
      if (await has("#modal[open]")) await click("#modal .close");
      await click(".phase2-modes [data-args=live], .dx-go[data-args=live]");
    } else {
      await click("[data-team]");
      for (let i = 0; i < 14 && await has(".dx-go"); i++) { if (await has("[data-live]")) break; await click(".dx-go"); await page.waitForTimeout(150); }
      await click("[data-live]");
    }
    await page.waitForSelector("body.match-active .mx-score");
    await page.evaluate(() => { window.__clicks = 0; document.addEventListener("click", (e) => { if (e.target.closest("button")) window.__clicks++; }, true); });
    // Decisions and pauses are answered with a plain click so the match keeps moving.
    const moving = async () => {
      for (let i = 0; i < 4; i++) {
        // The T20 call that asks for two bowlers: tick two, then confirm.
        if (await has(".mx-savers")) { await page.evaluate(() => { for (const n of [0, 1]) document.querySelectorAll(".mx-savers .mx-choice")[n]?.click(); document.querySelector("[data-confirm]")?.click(); }); await page.waitForTimeout(80); }
        else if (await has(".mx-options .mx-choice")) { await page.evaluate(() => document.querySelector(".mx-options .mx-choice")?.click()); await page.waitForTimeout(80); }
        else if (await has(".mx-go [data-click=paused].small, .mx-go [data-play].small")) { await page.evaluate(() => document.querySelector(".mx-go [data-click=paused].small, .mx-go [data-play].small")?.click()); await page.waitForTimeout(80); }
        else return;
      }
    };
    let pressed = 0, lost = 0, ignored = 0, late = 0;
    const score = () => page.evaluate(() => document.querySelector(".mx-runs")?.textContent.trim());
    const from = await score(), t0 = Date.now();
    for (let i = 0; i < 60 && !await has(".completed-result"); i++) {
      await moving();
      const spots = await page.evaluate(() => [...document.querySelectorAll(".mx-plans button, .mx-tools button")].filter((b) => !/Next over/.test(b.textContent)).map((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      if (!spots.length) { await page.waitForTimeout(200); continue; }
      const [x, y] = spots[i % spots.length], plan = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".mx-plans button")?.textContent, [x, y]), before = await page.evaluate(() => window.__clicks);
      await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(130); await page.mouse.up(); await page.waitForTimeout(20);
      pressed++; if (await page.evaluate(() => window.__clicks) === before) lost++;
      else if (plan) {
        const shown = () => page.evaluate((plan) => { const all = [...document.querySelectorAll(".mx-plans button")]; return !all.length || all.some((b) => b.textContent === plan && b.getAttribute("aria-pressed") === "true"); }, plan);
        // A redraw may take a few frames on a busy machine, so only a choice still missing later counts.
        if (!await shown()) { await page.waitForTimeout(250); if (await shown()) late++; else { ignored++; console.log(game, "ignored", plan, await page.evaluate(() => document.querySelector(".mx-panel")?.innerText.replace(/\s+/g, " "))); } }
      }
      await page.waitForTimeout(i % 3 ? 90 + (i * 37) % 260 : 500 + (i * 131) % 700);
    }
    console.log(game, `presses ${pressed}, lost ${lost}, choice not kept ${ignored}, shown late ${late}; ${from} -> ${await score()} in ${Math.round((Date.now() - t0) / 1000)}s`); bad += lost + ignored;
    for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1080], [1024, 768]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${game}-${w}.png` }); }
    if (game === "sa20") for (const [w, h] of [[390, 844], [320, 568], [844, 390], [1366, 768]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
      if (!await has(".match-menu[open]")) await click(".match-menu summary");
      const covered = await page.evaluate(() => [...document.querySelectorAll(".match-menu-panel button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && [.1, .5, .9].some((k) => !b.contains(document.elementFromPoint(r.x + r.width * k, r.y + r.height / 2))); }).map((b) => b.textContent));
      if (covered.length) { bad++; console.log("menu items covered at", w, covered); }
      await page.screenshot({ path: `${out}/menu-${w}.png` });
    }
    await page.close();
  }));
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})();
