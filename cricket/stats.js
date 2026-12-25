/* Anonymous counts for the cricket games. See /cricket/privacy/.
 * CricketStats.track(name, props), .on(), .setOn(bool), .blocked(), .match.*
 * Nothing here may ever affect a game, so every entry point swallows its errors. */
(() => {
  const root = typeof window !== "undefined" ? window : globalThis;
  const URL_ = "/cricket/api/events", OFF = "cricket-stats-off", LAST = "cricket-stats-last", VISIT = "cricket-stats-visit", MATCH = "cricket-stats-match-";
  const GAP = 20000, MAX_QUEUE = 200, MAX_EVENTS = 60, MAX_BYTES = 15500, MAX_SEQ = 100;
  const queue = [], open = new Set();
  let visit = null, timer = null, errors = 0;
  const safe = fn => function (...args) { try { return fn(...args); } catch { return undefined; } };
  const get = (store, key) => { try { return root[store].getItem(key); } catch { return null; } };
  const set = (store, key, value) => { try { value === null ? root[store].removeItem(key) : root[store].setItem(key, value); } catch {} };

  const on = () => get("localStorage", OFF) !== "1";
  // Why nothing is being sent, or "" when counting.
  function blocked() {
    const nav = root.navigator || {}, loc = root.location || {};
    const local = loc.protocol === "file:" || /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(loc.hostname || "");
    const testing = local && loc.protocol !== "file:" && get("localStorage", "cricket-stats-test") === "1";
    if (nav.globalPrivacyControl || [nav.doNotTrack, root.doNotTrack].some(v => v === "1" || v === "yes")) return "signal";
    if (!on()) return "off";
    if (!testing && local) return "local";
    if (!testing && nav.webdriver) return "automated";
    return "";
  }
  function setOn(value) {
    set("localStorage", OFF, value ? null : "1");
    if (value) return;
    queue.length = 0; open.clear(); visit = null;
    set("localStorage", LAST, null); set("sessionStorage", VISIT, null);
    for (const game of ["t20", "odi", "tests", "sa20"]) set("localStorage", MATCH + game, null);
  }

  function game() {
    const m = /^\/cricket(?:\/(t20|odi|tests|sa20))?(?:\/(?:index(?:\.html)?)?)?$/.exec(root.location?.pathname || "");
    return m ? m[1] || "home" : null;
  }
  function device() {
    const coarse = !!root.matchMedia?.("(pointer: coarse)").matches, s = root.screen || {};
    if (!coarse) return "desktop";
    return Math.min(s.width || 0, s.height || 0) < 600 ? "phone" : "tablet";
  }
  const installed = () => !!(root.navigator?.standalone || root.matchMedia?.("(display-mode: standalone)").matches);
  // Worked out while the page is up: a closing page can answer media queries wrongly.
  let screenKind = "desktop", isApp = false;
  try { screenKind = device(); isApp = installed(); } catch {}
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  // Only a label ever leaves the device, never the date it is worked out from.
  function returning(last, today) {
    const days = Math.round((Date.parse(today) - Date.parse(last)) / 86400000);
    if (!last || !Number.isFinite(days)) return "new";
    return days <= 0 ? "same-day" : days <= 7 ? "this-week" : days <= 31 ? "this-month" : "later";
  }
  function current() {
    if (visit) return visit;
    try { visit = JSON.parse(get("sessionStorage", VISIT)); } catch {}
    if (!visit?.id) {
      const bytes = root.crypto.getRandomValues(new Uint8Array(16)), today = day(new Date());
      visit = { id: Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""), seq: 0, ret: returning(get("localStorage", LAST), today), opened: false };
      set("localStorage", LAST, today);
      keep();
    }
    return visit;
  }
  const keep = () => set("sessionStorage", VISIT, JSON.stringify(visit));

  function send(body) {
    try {
      if (root.navigator.sendBeacon?.(URL_, new root.Blob([body], { type: "application/json" }))) return;
    } catch {}
    try { root.fetch(URL_, { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {}); } catch {}
  }
  function batch() {
    const v = current(), head = { v: 1, visit: v.id, seq: v.seq + 1, game: game() || "home", device: screenKind, returning: v.ret, installed: isApp };
    let n = Math.min(MAX_EVENTS, queue.length), body;
    do { body = JSON.stringify({ ...head, events: queue.slice(0, n) }); } while (new TextEncoder().encode(body).length > MAX_BYTES && --n > 0);
    queue.splice(0, Math.max(1, n));
    if (!n || v.seq >= MAX_SEQ) return;
    v.seq++; keep(); send(body);
  }
  // all = the page is going away, so send everything now.
  const flush = safe(all => {
    if (timer !== null) { root.clearTimeout(timer); timer = null; }
    if (blocked()) { queue.length = 0; return; }
    if (queue.length) do batch(); while (all && queue.length);
    schedule();
  });
  function schedule() {
    if (timer === null && queue.length) timer = root.setTimeout(() => { timer = null; flush(false); }, GAP);
  }
  const track = safe((name, props) => {
    if (blocked() || queue.length >= MAX_QUEUE) return;
    current();
    // The same event for Google Analytics, which only passes it on after a yes (/counting.js). Kept short until that file is ready.
    const copy = root.CricketCounts ||= [];
    if (!Array.isArray(copy) || copy.length < 50) copy.push([name, props]);
    queue.push(props ? { n: name, p: props } : { n: name });
    schedule();
  });

  /* A running tally of the match being played, kept on the device and sent once. */
  const read = key => { try { return JSON.parse(get("localStorage", MATCH + key)); } catch { return null; } };
  const write = (key, m) => set("localStorage", MATCH + key, m ? JSON.stringify(m) : null);
  const seen = {};
  function update(key, fn) {
    if (blocked()) return;
    const m = read(key);
    if (!m) return;
    const now = Date.now();
    // Time away from the game does not count: each gap is at most a minute.
    if (seen[key]) m.ms += Math.min(60000, now - seen[key]);
    seen[key] = now; open.add(key);
    fn(m); write(key, m);
  }
  const summary = m => ({ ...m.base, minutes: Math.round(m.ms / 60000), live_balls: m.live });
  const match = {
    // mark tells one match from the next; fresh is false when an unfinished match is resumed.
    start: safe((key, mark, props, fresh = true) => {
      if (blocked()) return;
      seen[key] = Date.now(); open.add(key);
      if (read(key)?.mark === mark) return;
      const { sound, pictures, ...base } = props;
      write(key, { mark, base, ms: 0, live: 0, speeds: [], skips: {}, plans: {}, left: false });
      if (fresh) track("match_start", props);
    }),
    ball: safe((key, live, speed) => live && update(key, m => { m.live++; if ([1, 2, 4].includes(speed) && !m.speeds.includes(speed)) m.speeds.push(speed); })),
    skip: safe((key, kind) => update(key, m => { m.skips[kind] = (m.skips[kind] || 0) + 1; })),
    plan: safe((key, side, plan) => update(key, m => { const k = `${side}:${plan}`; m.plans[k] = (m.plans[k] || 0) + 1; })),
    end: safe((key, result, extra) => {
      update(key, m => {
        for (const [k, count] of Object.entries(m.plans)) { const [side, plan] = k.split(":"); track("tactic", { ...m.base, side, plan, count, result }); }
        const skips = Object.fromEntries(Object.entries(m.skips).map(([k, n]) => [`skip_${k}`, n]));
        track("match_complete", { ...summary(m), ...skips, ...extra, speeds: m.speeds.sort().join(","), result });
      });
      write(key, null); open.delete(key);
    }),
    // Once per match, when the page closes or the team is wiped part way through.
    leave: safe(key => update(key, m => { if (!m.left) { m.left = true; track("match_left", summary(m)); } })),
    drop: safe(key => { write(key, null); open.delete(key); }),
  };

  function error(message, file, line) {
    if (errors >= 5 || !message || /^Script error\.?$/i.test(message)) return;
    const origin = root.location?.origin;
    if (file && !String(file).startsWith(origin)) return;
    errors++;
    const clean = String(message).replace(/\b[a-z][a-z+.-]*:\/\/\S+|\bwww\.\S+/gi, "").replace(/"[^"]*"/g, '"…"').replace(/\S+@\S+/g, "").replace(/\d+/g, "").slice(0, 120);
    const name = file ? String(file).split(/[?#]/)[0].split("/").pop().slice(0, 40) : "";
    track("error", { message: clean, ...(name && { file: name, line: Number(line) || 0 }) });
  }

  root.CricketStats = Object.freeze({ track, on: safe(on), setOn: safe(setOn), blocked: safe(blocked), match, flush, returning });

  safe(() => {
    root.addEventListener("error", safe(e => error(e.message, e.filename, e.lineno)));
    root.addEventListener("unhandledrejection", safe(e => {
      const r = e.reason, at = /(https?:\/\/[^\s)]+?):(\d+):\d+/.exec(r?.stack || "");
      error(r?.message || (typeof r === "string" ? r : ""), at?.[1], at?.[2]);
    }));
    root.addEventListener("pagehide", safe(() => { for (const key of open) match.leave(key); flush(true); }));
    root.document?.addEventListener("visibilitychange", () => { if (root.document.hidden) flush(true); });
    if (!game() || blocked()) return;
    const v = current();
    let from;
    if (!v.opened) {
      let ref = null;
      try { ref = new URL(root.document.referrer); } catch {}
      const host = ref?.hostname || "";
      from = !ref ? "direct" : host === root.location.hostname ? (ref.pathname.startsWith("/cricket") ? "direct" : "portfolio")
        : /(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./.test(host) ? "search"
        : /(^|\.)(facebook|instagram|twitter|x|t|linkedin|lnkd|reddit|whatsapp|youtube|tiktok)\.(com|co|in)$/.test(host) ? "social" : "other";
      v.opened = true; keep();
    }
    track("open", from && { from });
  })();
})();
