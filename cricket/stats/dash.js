// Private dashboard for the cricket counts. Everything from the server is added as text, never as HTML.
(() => {
  const KEY = "cricket-stats-key";
  const $ = id => document.getElementById(id);
  const GAMES = ["home", "t20", "odi", "tests", "sa20"];
  const NAMES = { home: "Home", t20: "T20", odi: "ODI", tests: "Tests", sa20: "SA20", live: "Live match", moments: "Key moments", instant: "Instant result", unknown: "Not known",
    phone: "Phone", tablet: "Tablet", desktop: "Desktop", new: "New", "same-day": "Same day", "this-week": "This week", "this-month": "This month", later: "Over a month ago",
    bat: "Batting", bowl: "Bowling", over: "Next over", moment: "Key moment", session: "Next day or innings", champion: "Champions", runner_up: "Lost the final", semi: "Lost the semi-final",
    group: "Out in the group", series_won: "Series won", series_lost: "Series lost", series_drawn: "Series drawn", other: "Other" };
  const STEPS = ["Opened", "Draft started", "Draft finished", "Match started", "Match finished", "Season finished"];
  const label = v => NAMES[v] || v;
  let days = 30, request = 0;
  const store = { get: () => { try { return localStorage.getItem(KEY) || ""; } catch { return memory; } }, set: v => { memory = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} } };
  let memory = "";

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false).map(c => typeof c === "number" ? String(c) : c));
    return node;
  }
  const svg = (tag, attrs = {}, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const card = (title, wide, ...children) => el("section", { class: `card${wide ? " wide" : ""}` }, el("h2", {}, title), ...children);
  const none = text => el("p", { class: "note" }, text || "Nothing in this period.");
  const table = (heads, rows) => el("div", { class: "scroll" }, el("table", {},
    el("thead", {}, el("tr", {}, ...heads.map(h => el("th", { scope: "col" }, h)))),
    el("tbody", {}, ...rows.map(([first, ...rest]) => el("tr", {}, el("th", { scope: "row" }, first), ...rest.map(c => c instanceof Node && c.tagName === "TD" ? c : el("td", {}, c)))))));
  const percent = (n, of) => of ? `${Math.round(100 * n / of)}%` : "–";
  // A table with a bar in it: the chart and its text version are the same thing.
  function bars(rows, heads = ["", "", "Count"], extra) {
    if (!rows.some(r => r[1])) return none();
    const max = Math.max(...rows.map(r => r[1]));
    return table(extra ? [...heads, extra] : heads, rows.map(([name, n, more]) => {
      const fill = el("i", n ? {} : { "data-zero": "" });
      fill.style.width = `${100 * n / max}%`;
      return [name, el("td", { class: "bar", "aria-hidden": "true" }, fill), n, ...(extra ? [more] : [])];
    }));
  }
  const winRate = x => x.matches >= 20 ? percent(x.wins, x.matches) : "Under 20";
  const sum = list => list.reduce((a, b) => a + b, 0);
  const shortDay = d => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-ZA", { day: "numeric", month: "short", timeZone: "UTC" });

  function tip(node, text) {
    const box = $("tip");
    const show = (x, y) => { box.textContent = text; box.hidden = false; box.style.left = `${Math.max(4, Math.min(x + 12, innerWidth - box.offsetWidth - 4))}px`; box.style.top = `${Math.max(4, y - box.offsetHeight - 8)}px`; };
    node.addEventListener("pointermove", e => show(e.clientX, e.clientY));
    node.addEventListener("pointerdown", e => show(e.clientX, e.clientY));
    node.addEventListener("focus", () => { const r = node.getBoundingClientRect(); show(r.x, r.y + 40); });
    for (const type of ["pointerleave", "blur"]) node.addEventListener(type, () => { box.hidden = true; });
  }

  // Stacked columns: visits per day, one colour per game. Drawn at the width it is shown.
  function dailyChart(daily, width) {
    const H = 240, left = 34, bottom = 22, plot = H - bottom - 8;
    const max = Math.max(1, ...daily.map(d => sum(GAMES.map(g => d[g]))));
    const step = Math.max(1, Math.ceil(max / 4)), top = Math.ceil(max / step) * step, slot = (width - left) / daily.length, w = Math.max(2, Math.min(28, slot - 2));
    const root = svg("svg", { viewBox: `0 0 ${width} ${H}`, role: "group", "aria-label": "Visits per day by game. The same numbers are in the table below." });
    for (let v = 0; v <= top; v += step) {
      const y = 8 + plot - plot * v / top;
      root.append(svg("line", { x1: left, x2: width, y1: y, y2: y, stroke: "#1c4a39" }), svg("text", { x: left - 6, y: y + 4, "text-anchor": "end" }, v));
    }
    const every = Math.ceil(daily.length / Math.max(2, Math.floor((width - left) / 64)));
    daily.forEach((d, i) => {
      const x = left + i * slot + (slot - w) / 2, total = sum(GAMES.map(g => d[g]));
      const group = svg("g", { tabindex: total ? "0" : "-1", "aria-label": `${shortDay(d.day)}: ${total} visits` });
      let y = 8 + plot;
      GAMES.forEach((g, n) => {
        if (!d[g]) return;
        const h = plot * d[g] / top; y -= h;
        group.append(svg("rect", { class: `s${n}`, x, y, width: w, height: Math.max(1, h - 2), rx: Math.min(3, w / 3) }));
      });
      group.append(svg("rect", { x: left + i * slot, y: 8, width: slot, height: plot, fill: "transparent" }));
      tip(group, [shortDay(d.day), ...GAMES.filter(g => d[g]).map(g => `${label(g)}: ${d[g]}`), total ? "" : "No visits"].filter(Boolean).join("\n"));
      root.append(group);
      if ((daily.length - 1 - i) % every === 0) root.append(svg("text", { x: Math.min(x + w / 2, width - 22), y: H - 4, "text-anchor": "middle" }, shortDay(d.day)));
    });
    return root;
  }

  function funnel(game, counts) {
    if (!counts.some(Boolean)) return null;
    let worst = null;
    for (let i = 1; i < counts.length; i++) {
      const lost = counts[i - 1] - counts[i];
      if (lost > 0 && (!worst || lost > worst.lost)) worst = { lost, i };
    }
    const text = worst ? `Biggest drop: ${worst.lost} of ${counts[worst.i - 1]} (${percent(worst.lost, counts[worst.i - 1])}) stopped between "${STEPS[worst.i - 1].toLowerCase()}" and "${STEPS[worst.i].toLowerCase()}".` : "No drop between the steps.";
    return el("div", {}, el("h3", {}, label(game)), el("p", { class: "lead" }, text), bars(STEPS.map((s, i) => [s, counts[i]]), ["Step", "", "Visits"]));
  }

  function draw(d) {
    const board = $("board");
    board.textContent = "";
    if (!d.totals.visits) {
      board.append(card("No numbers yet", true, el("p", {}, `Nothing has been counted in the last ${d.days} days. Play a game on the live site, then press Refresh.`), el("p", { class: "note" }, "Events arrive in small batches, so allow half a minute.")));
      return;
    }
    const t = d.totals, p = d.previous;
    const tile = (name, key) => el("div", { class: "card tile" }, el("span", {}, name), el("b", {}, t[key]), el("small", {}, `${p[key]} the ${d.days} days before`));
    board.append(el("div", { class: "tiles wide" }, tile("Visits", "visits"), tile("First-time visits", "newVisits"), tile("Drafts finished", "drafts"), tile("Matches started", "matchesStarted"), tile("Matches finished", "matchesFinished"), tile("Errors", "errors")));
    if (d.truncated) board.append(el("p", { class: "card wide lead" }, "There is more data than one request can read, so the newest days are incomplete. Choose a shorter period."));

    const holder = el("div");
    board.append(card("Visits per day", true,
      el("ul", { class: "legend" }, ...GAMES.map((g, i) => el("li", {}, el("i", { class: `s${i}` }), label(g)))), holder,
      el("details", {}, el("summary", {}, "Show as a table"), table(["Day", ...GAMES.map(label)], d.daily.slice().reverse().map(r => [shortDay(r.day), ...GAMES.map(g => r[g])]))),
      el("p", { class: "note" }, "A visit is one browser tab. One visit that opens two games counts once under each.")));
    holder.append(dailyChart(d.daily, Math.max(280, holder.clientWidth)));

    const funnels = Object.entries(d.funnel).map(([g, counts]) => funnel(g, counts)).filter(Boolean);
    board.append(card("Where people stop", true, funnels.length ? el("div", { class: "funnels" }, ...funnels) : none(),
      el("p", { class: "note" }, "Visits that reached each step. Someone coming back can pick up mid-season, so a later step can be higher than an earlier one.")));

    const m = d.matches;
    board.append(card("How matches are played", false, bars(["live", "moments", "instant"].map(k => [label(k), d.modes[k] || 0, percent(d.modes[k] || 0, m.started)]), ["Mode", "", "Matches"], "Share")));
    board.append(card("Match length", false, d.lengths.length ? table(["Mode", "Under 2", "2–5", "5–10", "10–20", "20+", "Median"], d.lengths.map(l => [label(l.mode), ...l.buckets, `${l.median}`])) : none(),
      el("p", { class: "note" }, "Minutes of play in finished matches. Gaps count for one minute at most.")));
    const use = [...["over", "moment", "session"].map(k => [`Skip: ${label(k).toLowerCase()}`, d.used[`skip:${k}`] || 0]), ["Skip: instant result", d.used["skip:instant"] || 0], ...[1, 2, 4].map(k => [`Watched at ${k}×`, d.used[`speed:${k}`] || 0])];
    board.append(card("Skip ahead and speed", false, m.finished ? el("div", {}, el("p", { class: "lead" }, `${percent(d.used["skip:any"] || 0, m.finished)} of finished matches used Skip ahead. On average ${Math.round(m.liveBalls / m.finished)} balls were watched live.`),
      bars(use.map(([a, n]) => [a, n, percent(n, m.finished)]), ["Used", "", "Matches"], "Share")) : none()));
    const leftRows = Object.entries(m.byGame).filter(([, x]) => x.started || x.left).map(([g, x]) => [label(g), x.started, x.finished, x.left, percent(x.left, x.started)]);
    board.append(card("Left halfway", false, leftRows.length ? table(["Game", "Started", "Finished", "Left", "Left share"], leftRows) : none(),
      el("p", { class: "note" }, "Left means the page was closed, or the team wiped, during a match. Some people come back and finish. A phone that kills the browser may not report it.")));

    board.append(card("Most picked players", false, d.players.length ? table(["Player", "Picks", "Matches", "Win rate"], d.players.map(x => [x.player, x.picks, x.matches, winRate(x)])) : none(),
      el("p", { class: "note" }, "Matches are finished matches with the player in the XI. Win rates show from 20 matches.")));
    board.append(card("Tactics", false, d.tactics.length ? table(["Plan", "Matches", "Win rate"], d.tactics.map(x => [`${label(x.side)}: ${x.plan}`, x.matches, winRate(x)])) : none(),
      el("p", { class: "note" }, "Matches where the plan was tapped at least once. Win rates show from 20 matches.")));

    const share = (title, rows, heads, total) => card(title, false, bars(rows.map(([a, n]) => [a, n, percent(n, total ?? sum(rows.map(r => r[1])))]), heads, "Share"));
    board.append(share("New and returning", ["new", "same-day", "this-week", "this-month", "later"].map(k => [label(k), d.returning[k] || 0]), ["Last played", "", "Visits"]));
    const device = share("Phone and desktop", ["phone", "tablet", "desktop"].map(k => [label(k), d.device[k] || 0]), ["Device", "", "Visits"]);
    device.append(el("p", { class: "note" }, `${d.installed} of ${t.visits} visits used the installed app.`));
    board.append(device);

    const u = k => d.used[k] || 0;
    board.append(card("Sound and pictures", false, m.started ? el("div", {},
      bars([["Sound on", u("sound:on")], ["Sound off", u("sound:off")], ["Cartoon", u("pictures:cartoon")], ["Photos", u("pictures:photos")]].map(([a, n]) => [a, n, percent(n, m.started)]), ["At match start", "", "Matches"], "Share"),
      el("p", { class: "note" }, `Switches tapped: sound on ${d.toggles["sound:on"] || 0}, off ${d.toggles["sound:off"] || 0}, Photos ${d.toggles["pictures:photos"] || 0}, Cartoon ${d.toggles["pictures:cartoon"] || 0}.`)) : none()));
    board.append(card("Countries and season ends", false, bars(d.countries.map(x => [x.label, x.count]), ["Country chosen", "", "Times"]), bars(d.seasons.map(x => [label(x.label), x.count]), ["Season ended", "", "Times"])));
    board.append(card("Errors", true, d.errors.length ? table(["Message", "Where", "Game", "Times"], d.errors.map(e => [e.message, e.file ? `${e.file}:${e.line}` : "–", label(e.game), e.count])) : none("No errors reported.")));
    board.append(card("Everything counted", true, el("details", {}, el("summary", {}, "Show all event counts"), table(["Event", "Times"], d.events.map(x => [x.label.replace(/_/g, " "), x.count])))));
  }

  let latest = null, width = 0, entered = false;
  // Uses the same off switch as the privacy page, so the owner's own games stay out of the numbers.
  function self() {
    const S = window.CricketStats, ignored = !S?.on();
    $("ignore").setAttribute("aria-checked", String(ignored));
    $("ignored").textContent = ignored ? "Your games in this browser are left out. Do this once on each device or browser you play on." : "Your games in this browser are counted like everyone else's.";
  }
  function screen(state, text) {
    $("keyform").hidden = state !== "key";
    $("controls").hidden = state === "key";
    $("self").hidden = state !== "board";
    $("message").hidden = !text;
    $("message").textContent = text || "";
    if (state !== "board") $("board").textContent = "";
  }
  async function load() {
    const key = store.get(), mine = ++request;
    if (!key) { latest = null; screen("key"); return; }
    for (const b of document.querySelectorAll("[data-days]")) b.setAttribute("aria-pressed", String(Number(b.dataset.days) === days));
    screen("wait", "Loading…");
    let response, data;
    try {
      response = await fetch(`/cricket/api/stats?days=${days}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
      data = await response.json();
    } catch { data = null; }
    if (mine !== request) return;
    if (response?.status === 401) { store.set(""); screen("key", "That key is not right. Try again."); return; }
    if (response?.status === 503) { screen("wait", "The dashboard is not set up yet. In Cloudflare, add a STATS_KEY secret of at least 12 characters and make sure the SA20_DB database is bound, then redeploy and press Refresh."); return; }
    if (!response?.ok || !data) { screen("wait", "Could not load the numbers. Check your connection and press Refresh."); return; }
    if (entered) { entered = false; window.CricketStats?.setOn(false); }
    self();
    screen("board");
    latest = data;
    width = innerWidth;
    draw(data);
  }
  $("keyform").addEventListener("submit", e => { e.preventDefault(); const v = $("key").value.trim(); $("key").value = ""; store.set(v); entered = true; load(); });
  $("ignore").addEventListener("click", () => { window.CricketStats?.setOn(!window.CricketStats.on()); self(); });
  $("forget").addEventListener("click", () => { store.set(""); load(); });
  $("refresh").addEventListener("click", load);
  for (const b of document.querySelectorAll("[data-days]")) b.addEventListener("click", () => { days = Number(b.dataset.days); load(); });
  addEventListener("resize", () => { if (latest && !$("board").hidden && $("board").childElementCount && innerWidth !== width) { width = innerWidth; draw(latest); } });
  addEventListener("scroll", () => { $("tip").hidden = true; }, { passive: true });
  load();
})();
