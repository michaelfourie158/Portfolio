/* Offline play for the cricket home page, T20, ODI and Tests. SA20 has its own worker (sa20/sw.js), which wins for its pages.
 * There is no file list to keep up to date: it saves every file the pages below load. When a page's HTML changes online
 * (a new ?v= is enough), it saves everything again. So a changed file must always get a new ?v= where it is loaded. */
const CACHE = "cricket-games-v1", BASE = "/cricket/", SLOW = 4000;
const PAGES = ["", "t20/", "odi/", "tests/", "privacy/", "photos/"].map((p) => BASE + p);
const same = (path) => new URL(path, self.location.origin).href;
// Only files under /cricket/ with these endings are ever answered from the saved copy. Photos are saved as they are seen.
const FILE = /^\/cricket\/[^?#]+\.(?:js|css|svg|png|webp|woff2|webmanifest)$/, PHOTO = /^\/cricket\/photos\/[^?#]+\.webp$/;
const htmlFiles = (html) => [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']?(\/cricket\/[^"'\s>]+)/g)].map((m) => m[1]).filter((p) => FILE.test(p.split("?")[0]));
const cssFiles = (css) => [...css.matchAll(/url\(["']?(\/cricket\/[^"')]+)/g)].map((m) => m[1]).filter((p) => FILE.test(p.split("?")[0]));

// Cloudflare adds its own script, with a new code each time, to every page it serves. Ignore it, or every visit looks like an update.
const clean = (html) => html.replace(/<script>(?:(?!<\/script>)[\s\S])*\/cdn-cgi\/(?:(?!<\/script>)[\s\S])*<\/script>/g, "");

async function get(path) {
  const response = await fetch(same(path), { cache: "no-cache", credentials: "same-origin" });
  const type = response.headers.get("content-type") || "";
  // A missing file can come back as an ordinary web page, so check the type as well.
  if (!response.ok || response.redirected || /\.(?!html)\w+$/.test(path.split("?")[0]) === type.includes("text/html")) throw new Error("Could not save " + path);
  // Read it to the end now: the browser only runs a few downloads at once, and unread ones would block the rest for good.
  const body = type.includes("text/html") ? clean(await response.text()) : await response.arrayBuffer();
  return new Response(body, { headers: { "Content-Type": type } });
}

let running = null;
const sync = () => running ||= save().finally(() => { running = null; });
// Fetch everything first and store it only when nothing is missing, so a dropped signal can't leave half a game behind.
async function save() {
  const files = new Map(), load = async (paths) => {
    const fresh = [...new Set(paths)].filter((p) => !files.has(p));
    await Promise.all(fresh.map(async (p) => files.set(p, await get(p))));
    return Promise.all(fresh.map((p) => files.get(p).clone().text()));
  };
  const html = await load(PAGES), wanted = html.flatMap(htmlFiles);
  const css = await load(wanted.filter((p) => p.split("?")[0].endsWith(".css")));
  await load([...wanted, ...css.flatMap(cssFiles)]);
  const cache = await caches.open(CACHE);
  // Pages go in last, after the files they need.
  for (const [path, response] of [...files].reverse()) await cache.put(same(path), response);
  for (const { url } of await cache.keys()) {
    const { pathname, search } = new URL(url);
    if (!files.has(pathname + search) && !PHOTO.test(pathname)) await cache.delete(url);
  }
}

self.addEventListener("install", (event) => { self.skipWaiting(); event.waitUntil(sync()); });
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("cricket-games-") && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

const sorry = () => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No connection</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:12px;padding:24px;box-sizing:border-box;text-align:center;background:#04120f;color:#fff;font:500 18px/1.5 system-ui,sans-serif"><h1 style="margin:0">No connection</h1><p style="margin:0;max-width:32ch">This page isn't saved on your device yet. T20, ODI and Tests are ready to play.</p><a style="color:#ffc83d;padding:12px" href="/cricket/">All cricket games</a></body></html>`, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });

async function page(event, path) {
  const cache = await caches.open(CACHE), saved = await cache.match(same(path));
  const online = fetch(event.request).then((response) => {
    if (saved && response.status >= 500) return saved;
    if (response.ok && !response.redirected && PAGES.includes(path)) {
      const copy = response.clone();
      event.waitUntil((async () => { if (!saved || clean(await copy.text()) !== await saved.clone().text()) await sync(); })().catch(() => {}));
    }
    return response;
  });
  event.waitUntil(online.catch(() => {}));
  if (!saved) return online.catch(sorry);
  // On a very weak signal, open the saved game rather than leave someone waiting.
  return Promise.race([online.catch(() => saved), new Promise((done) => setTimeout(() => done(saved), SLOW))]).then((r) => r === saved ? saved.clone() : r);
}

async function file(request, path) {
  const cache = await caches.open(CACHE), saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (PHOTO.test(path) && response.ok && (response.headers.get("content-type") || "").startsWith("image/")) await cache.put(request.url, response.clone()).catch(() => {});
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname.includes("/api/") || url.pathname.startsWith("/cricket/stats/")) return;
  if (request.mode === "navigate") { event.respondWith(page(event, url.pathname.replace(/index\.html$/, "").replace(/([^/])$/, "$1/"))); return; }
  if (FILE.test(url.pathname)) event.respondWith(file(request, url.pathname));
});
