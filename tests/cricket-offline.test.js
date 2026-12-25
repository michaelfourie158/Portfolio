const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const read = (f) => fs.readFileSync(f, "utf8");
const context = { self: { location: { origin: "https://x.test" }, addEventListener() {} }, URL };
vm.runInNewContext(read("cricket/sw.js") + ";this.out={PAGES,htmlFiles,cssFiles}", context);
const { PAGES, htmlFiles, cssFiles } = context.out;
const local = (p) => "." + p.split("?")[0] + (p.endsWith("/") ? "index.html" : "");

test("every file the offline pages load is found, exists and is saved", () => {
  for (const page of PAGES) {
    const html = read(local(page)), files = htmlFiles(html);
    const loaded = [...html.matchAll(/<script[^>]*src=["']?([^"'\s>]+)|<link[^>]*rel=["']?stylesheet["']?[^>]*href=["']?([^"'\s>]+)/g)].map((m) => m[1] || m[2]);
    // The Google Analytics question only makes sense with a connection, so it is left out on purpose.
    assert.ok(!/<script(?![^>]*\basync\b)[^>]*counting\.js/.test(html), `${page} must not wait for counting.js`);
    for (const f of loaded.filter((f) => !f.startsWith("/counting.js"))) assert.ok(files.includes(f), `${page} loads ${f}, which would not be saved`);
    for (const f of files) assert.ok(fs.existsSync(local(f)), f);
    for (const f of files.filter((f) => /\.css/.test(f))) for (const u of cssFiles(read(local(f)))) assert.ok(fs.existsSync(local(u)), u);
  }
});
test("changed code reaches players: scripts and styles all carry a version", () => {
  for (const page of PAGES) for (const f of htmlFiles(read(local(page)))) if (/\.(js|css)/.test(f)) assert.match(f, /\?v=/, `${page}: ${f}`);
});
test("the games turn offline play on, and SA20 keeps its own", () => {
  for (const page of ["", "t20/", "odi/", "tests/"]) assert.match(read(`cricket/${page}index.html`), /\/cricket\/offline\.js\?v=/);
  assert.doesNotMatch(read("cricket/sa20/index.html"), /\/cricket\/offline\.js/);
  assert.match(read("_headers"), /\/cricket\/sw\.js\n\s+Cache-Control: no-cache/);
});
