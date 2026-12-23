// Cricket home screen: the Continue panel, poster status lines and trophy shelf.
// Reads saves written by play.js and sa20/game.js; only writes "cricket-last".
(() => {
  const FORMATS = { t20: "T20 World Cup", odi: "ODI World Cup", tests: "Test series" };
  const CODES = { "South Africa": "SA", India: "IND", Australia: "AUS", England: "ENG", "New Zealand": "NZ", Pakistan: "PAK", "Sri Lanka": "SL", "West Indies": "WI" };
  const SA20_KEY = "mm.sa20.game.v4";

  function read(getItem, key) {
    try {
      const value = JSON.parse(getItem(key));
      return value && typeof value === "object" ? value : null;
    } catch {
      return null;
    }
  }
  const count = v => {
    const n = typeof v === "number" || typeof v === "string" ? Math.floor(Number(v)) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const code = name => Object.prototype.hasOwnProperty.call(CODES, name) ? CODES[name] : name.slice(0, 3).toUpperCase();
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // One T20, ODI or Test save turned into panel text and a short poster line.
  function format(game, s) {
    if (!s || typeof s.team !== "string" || !s.team) return null;
    const name = FORMATS[game];
    const out = (label, title, detail, line) => ({ game, href: `/cricket/${game}/`, label, title, detail, button: "Continue", line, at: count(s.at) });
    // Saves older than the draft have no draftReady; play.js treats them as drafted.
    if (s.draftReady === false) {
      const n = Math.min(11, Array.isArray(s.picks) ? s.picks.length : 0);
      return out(name, s.team, `Draft: ${n} of 11 picked`, `Draft ${n} of 11`);
    }
    const stage = typeof s.stage === "string" ? s.stage : "";
    const short = stage.replace("Group fixture", "Group game");
    const label = stage ? `${name} · ${short}` : name;
    const opp = typeof s.opp === "string" ? s.opp : "";
    const versus = opp ? `${code(s.team)} v ${code(opp)}` : s.team;

    if (s.done) {
      if (s.champion) return out(name, s.team, "Champions! Start again when you're ready", "Champions");
      if (s.nextGroup || s.seriesNext) return out(name, s.team, "Next match ready", "Next match ready");
      if (stage === "Group stage complete" && s.qualified) return out(name, s.team, "Next match ready", "Semi-final next");
      if (stage === "Semi-final" && s.round === 1) return out(name, s.team, "Next match ready", "Final next");
      if (game === "tests") {
        const won = count(s.series?.wins), lost = count(s.series?.losses);
        const result = won > lost ? "Series won" : lost > won ? "Series lost" : "Series drawn";
        return out(name, s.team, `${result}. Start again when you're ready`, result);
      }
      return out(name, s.team, "Tournament over", "Tournament over");
    }

    const score = Array.isArray(s.score) ? s.score : [];
    if (!score.some(x => x !== null && x !== undefined)) return out(label, versus, "Next match ready", short || "Next match ready");

    const i = [0, 1, 2, 3].includes(s.innings) ? s.innings : 0;
    const first = typeof s.firstBatTeam === "string" && s.firstBatTeam ? s.firstBatTeam : s.team;
    const batting = i % 2 === 0 ? first : first === s.team ? opp : s.team;
    const runs = count(score[i]), wickets = Math.min(10, count(s.wickets?.[i])), balls = count(s.balls);
    const limit = game === "t20" ? 120 : game === "odi" ? 300 : 0;
    const need = count(score[0]) + 1 - runs, left = limit - balls;
    const overs = balls % 6 ? `${Math.floor(balls / 6)}.${balls % 6}` : String(balls / 6);
    const detail = limit && i === 1 && need > 0 && left > 0
      ? `${code(batting)} need ${need} off ${left}, ${plural(10 - wickets, "wicket")} left`
      : `${code(batting)} ${runs}/${wickets} after ${overs} ${overs === "1" ? "over" : "overs"}`;
    return out(label, versus, detail, short || "Match on");
  }

  function sa20(getItem) {
    const s = read(getItem, SA20_KEY);
    if (!s) return null;
    const n = Array.isArray(s.xi) ? Math.min(11, s.xi.filter(id => id !== null && id !== undefined).length) : 0;
    const playing = !!s.game && typeof s.game === "object";
    if (!n && !playing) return null;
    const over = playing && s.game.cursor >= 46;
    const detail = over ? "Season complete" : playing ? "Season in progress" : `Draft: ${n} of 11 picked`;
    const line = over ? "Season complete" : playing ? "Season on" : `Draft ${n} of 11`;
    const last = read(getItem, "cricket-last");
    return { game: "sa20", href: "/cricket/sa20/", label: "SA20", title: "SA20 XI", detail, button: "Continue", line, at: last?.game === "sa20" ? count(last.at) : 0 };
  }

  function saves(getItem) {
    return [...Object.keys(FORMATS).map(game => format(game, read(getItem, `cricket-${game}-save-v1`))), sa20(getItem)].filter(Boolean);
  }
  function latest(list) {
    const best = list.reduce((a, b) => (!a || b.at > a.at ? b : a), null);
    if (!best) return null;
    const { game, href, label, title, detail, button } = best;
    return { game, href, label, title, detail, button };
  }
  const summary = getItem => latest(saves(getItem));

  function trophies(getItem) {
    const won = read(getItem, "cricket-trophies");
    return { sa20: count(read(getItem, SA20_KEY + ".best")?.titles), t20: count(won?.t20), odi: count(won?.odi), tests: count(won?.tests) };
  }

  globalThis.CricketHome = { summary, trophies };
  if (typeof document === "undefined") return;

  // Reading localStorage itself can throw when storage is blocked.
  const getItem = key => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const $ = selector => document.querySelector(selector);
  const link = $("#continue-link");
  const fallback = {
    game: "sa20", href: "/cricket/sa20/", label: "", button: link.textContent,
    title: $("#continue-title").textContent, detail: $("#continue-detail").textContent
  };
  const taglines = {};
  document.querySelectorAll("[data-line]").forEach(el => { taglines[el.dataset.line] = el.textContent; });

  function render() {
    const list = saves(getItem), now = latest(list) || fallback;
    $("#continue-label").textContent = now.label;
    $("#continue-label").hidden = !now.label;
    $("#continue-title").textContent = now.title;
    $("#continue-detail").textContent = now.detail;
    link.textContent = now.button;
    link.setAttribute("href", now.href);
    link.dataset.game = now.game;
    for (const game of Object.keys(taglines)) {
      $(`[data-line="${game}"]`).textContent = list.find(x => x.game === game)?.line || taglines[game];
    }
    const won = trophies(getItem);
    for (const game of Object.keys(won)) {
      const item = $(`[data-trophy="${game}"]`);
      item.classList.toggle("won", won[game] > 0);
      item.querySelector(".trophy-count").textContent = won[game] ? `Won ${won[game]}` : "Not yet";
    }
  }

  function remember(event) {
    const target = event.target.closest?.("a[data-game]");
    if (!target) return;
    try {
      localStorage.setItem("cricket-last", JSON.stringify({ game: target.dataset.game, at: Date.now() }));
    } catch {}
  }
  link.addEventListener("click", () => { try { window.CricketStats?.track("continue", { to: link.dataset.game }); } catch {} });
  document.addEventListener("click", remember);
  document.addEventListener("auxclick", event => { if (event.button === 1) remember(event); });
  // Coming back with the Back button can restore an old copy of the page.
  window.addEventListener("pageshow", render);
  render();
})();
