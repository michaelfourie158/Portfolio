// Google Analytics consent, in a real browser with Google replaced by a stand-in, so nothing is ever sent.
// node tests/tools/site-counting-check.js [screenshot folder]
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../.."), out = process.argv[2];
const types = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", webmanifest: "application/json", png: "image/png", webp: "image/webp", jpg: "image/jpeg" };
let bad = 0; const check = (ok, what) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", what); };
const server = http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  try { if (fs.statSync(file).isDirectory()) file += "/index.html"; const body = fs.readFileSync(file); r.setHeader("content-type", types[file.split(".").pop()] || "application/octet-stream"); r.end(body); }
  catch { r.statusCode = 404; r.end("{}"); }
}).listen(0, async () => {
  const base = "http://localhost:" + server.address().port, browser = await chromium.launch();
  const visitor = async (keys = {}, size = { width: 390, height: 844 }) => {
    const c = await browser.newContext({ viewport: size, serviceWorkers: "block" }); c.google = 0;
    await c.addInitScript((k) => { for (const [a, b] of Object.entries(k)) if (localStorage.getItem(a) === null) localStorage.setItem(a, b); }, { "cricket-stats-test": "1", ...keys });
    await c.route((u) => u.hostname !== "localhost", (route) => {
      if (!/google-analytics|googletagmanager/.test(route.request().url())) return route.abort();
      c.google++; return route.fulfill({ contentType: "text/javascript", body: 'document.cookie="_ga=GA1.1.1;path=/";document.cookie="_ga_7626CQ4H69=1;path=/"' });
    });
    return c;
  };
  const open = async (c, url) => { const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => check(false, url + " page error " + e.message)); await p.goto(base + url); await p.waitForTimeout(500); return p; };
  const cookies = async (c) => (await c.cookies()).filter((k) => k.name.startsWith("_ga")).length;

  await Promise.all(["/", "/websites.html", "/cricket/", "/cricket/t20/", "/cricket/odi/", "/cricket/tests/", "/cricket/sa20/", "/cricket/privacy/"].map(async (url) => {
    const c = await visitor(), p = await open(c, url + "?utm_source=wa&secret=1" + "#friend");
    check(await p.isVisible(".ask-count") && !c.google && !await cookies(c), url + " asks, and loads nothing from Google first");
    if (out) await p.screenshot({ path: `${out}/${url.replace(/\W+/g, "_")}.png` });
    // SA20 shows its rules in a box on a first visit; the question waits underneath.
    if (url.includes("sa20")) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); if (out) await p.screenshot({ path: `${out}/sa20_after.png` }); }
    await p.click("[data-ask=yes]"); await p.waitForTimeout(300);
    const sent = await p.evaluate(() => [...window.dataLayer].map((a) => [...a]).find((a) => a[0] === "config"));
    check(c.google === 1 && !await p.$(".ask-count"), url + " loads Google once after Allow");
    check(sent[1] === "G-7626CQ4H69" && sent[2].page_location === base + url + "?utm_source=wa", url + " sends a clean address");
    await p.reload(); await p.waitForTimeout(300);
    check(c.google === 2 && !await p.$(".ask-count"), url + " remembers the yes");
    await c.close();
  }));
  {
    const c = await visitor(), p = await open(c, "/cricket/"); await p.click("[data-ask=no]"); await p.reload(); await p.waitForTimeout(300);
    check(!c.google && !await p.$(".ask-count"), "No thanks is remembered on the next visit");
    await c.close();
  }
  {
    const c = await visitor({ "site-google-counting": "yes" }), p = await open(c, "/cricket/privacy/");
    check(await cookies(c) === 2 && /is on/.test(await p.textContent("#gstate")), "privacy page shows Google on");
    if (out) await p.screenshot({ path: `${out}/privacy_on.png`, fullPage: true });
    await p.click("#gtoggle"); await p.waitForTimeout(100);
    check(await cookies(c) === 0 && /is off/.test(await p.textContent("#gstate")) && await p.evaluate(() => window["ga-disable-G-7626CQ4H69"]), "turning Google off stops it and removes its cookies");
    await p.click("#gtoggle"); await p.click("#toggle"); await p.waitForTimeout(100);
    check(await cookies(c) === 0 && /Off, because/.test(await p.textContent("#gstate")), "turning our own counts off turns Google off too");
    const n = c.google; await open(c, "/"); check(c.google === n, "and it stays off on the main site");
    await c.close();
  }
  {
    const events = (p) => p.evaluate(() => [...window.dataLayer].map((a) => [...a]).filter((a) => a[0] === "event").map((a) => [a[1], a[2]]));
    const c = await visitor({ "site-google-counting": "yes" }), p = await open(c, "/");
    await p.evaluate(() => { document.addEventListener("click", (e) => e.preventDefault()); for (const s of ["a[href*='CV.pdf']", ".project a[href*='github']", ".project .demo", "#contact a[href*='wa.me']", ".nav-links a"]) document.querySelector(s).click(); document.querySelector("#demo-close").click(); document.querySelector("#projects").scrollIntoView(); });
    await p.waitForTimeout(2500);
    const site = JSON.stringify(await events(p)); if (out) console.log(site);
    for (const want of ['["cv_download"', '"project":"Flappy Bird","action":"code"', '"project":"Flappy Bird","action":"demo"', '"method":"whatsapp","place":"contact"', '["button_click"', '"section":"projects"']) check(site.includes(want), "main site sends " + want);
    check(!/@|wa\.me|2779/.test(site), "no addresses or numbers in the events");
    const g = await open(c, "/cricket/t20/"); await g.click("text=South Africa"); await g.waitForTimeout(500);
    const cricket = JSON.stringify(await events(g)); if (out) console.log(cricket);
    check(cricket.includes('["cricket_country",{"game":"t20","team":"South Africa"}]'), "T20 sends its game events");
    await c.close();
    const c2 = await visitor(), q = await open(c2, "/cricket/t20/"); await q.click("text=South Africa"); await q.waitForTimeout(300); await q.click("[data-ask=yes]"); await q.waitForTimeout(200);
    check(!JSON.stringify(await events(q)).includes("cricket_country"), "nothing from before Allow is sent"); await c2.close();
  }
  for (const [name, keys, init] of [["Don't count me here", { "cricket-stats-off": "1" }], ["Do Not Track", {}, () => Object.defineProperty(navigator, "doNotTrack", { value: "1" })]]) {
    const c = await visitor(keys); if (init) await c.addInitScript(init); const p = await open(c, "/");
    check(!c.google && !await p.$(".ask-count"), name + ": no question and no Google"); await c.close();
  }
  {
    const c = await visitor({ "cricket-stats-test": "0" }), p = await open(c, "/");
    check(!await p.$(".ask-count"), "nothing on any other address than the live site"); await c.close();
  }
  await browser.close(); server.close(); console.log(bad ? bad + " FAILED" : "all good"); process.exit(bad ? 1 : 0);
});
