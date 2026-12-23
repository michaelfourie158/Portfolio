(() => {
  const path = location.pathname,
    kind =
      path.includes("/tests/") || path.endsWith("/tests")
        ? "tests"
        : path.includes("/odi/") || path.endsWith("/odi")
          ? "odi"
          : "t20",
    limit = kind === "t20" ? 20 : kind === "odi" ? 50 : 0,
    fmt =
      kind === "tests"
        ? "Test match"
        : kind === "odi"
          ? "ODI World Cup"
          : "T20 World Cup",
    teams = [
      "South Africa",
      "India",
      "Australia",
      "England",
      "New Zealand",
      "Pakistan",
      "Sri Lanka",
      "West Indies",
    ],
    key = "cricket-" + kind + "-save-v1",
    app = document.querySelector("#app");
  let s = load();
  function load() {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {}
  }
  function esc(x) {
    return String(x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function nav() {
    return `<div class="subnav"><a href="/cricket/">Hub</a><a href="/cricket/sa20/">SA20 XI</a><a href="/cricket/t20/" ${kind === "t20" ? 'aria-current="page"' : ""}>T20 World Cup</a><a href="/cricket/odi/" ${kind === "odi" ? 'aria-current="page"' : ""}>ODI World Cup</a><a href="/cricket/tests/" ${kind === "tests" ? 'aria-current="page"' : ""}>Tests</a></div>`;
  }
  function newState(name) {
    s = {
      team: name,
      opp: teams.find((t) => t !== name),
      round: 0,
      stage: "Semi-final",
      done: false,
      champion: false,
      innings: 0,
      score: [null, null, null, null],
      overs: [0, 0, 0, 0],
      wickets: [0, 0, 0, 0],
      balls: 0,
      day: 1,
      totalBalls: 0,
      logs: [],
      result: "",
      tactic: "balanced",
      seed: Math.floor(Math.random() * 100000),
    };
    beginMatch();
  }
  function rnd() {
    s.seed = (s.seed * 9301 + 49297) % 233280;
    return s.seed / 233280;
  }
  function beginMatch() {
    if (kind !== "tests" && s.round === 1) {
      const other = teams.filter((t) => t !== s.team && t !== s.opp);
      s.opp = other[Math.floor(rnd() * other.length)];
    }
    s.stage =
      kind === "tests"
        ? "Five-day fixture"
        : s.round === 0
          ? "Semi-final"
          : "Final";
    s.innings = 0;
    s.score = [null, null, null, null];
    s.overs = [0, 0, 0, 0];
    s.wickets = [0, 0, 0, 0];
    s.balls = 0;
    s.logs = [];
    s.result = "";
    s.done = false;
    save();
    render();
  }
  function add(t) {
    s.logs.unshift(t);
    s.logs = s.logs.slice(0, 8);
  }
  function teamAt(i) {
    return i % 2 === 0 ? s.team : s.opp;
  }
  function inningsMax() {
    return kind === "tests" ? null : limit * 6;
  }
  function finishInnings() {
    const i = s.innings;
    s.score[i] ??= 0;
    if (kind === "tests" && i === 2) {
      const own = (s.score[0] || 0) + (s.score[2] || 0);
      const first = s.score[1] || 0;
      if (own < first) {
        s.result = `${s.opp} win by an innings and ${first - own} runs.`;
        s.done = true;
        add(s.result);
        save();
        render();
        return;
      }
    }
    if (kind === "tests") {
      if (i === 3) {
        finishMatch();
        return;
      }
    } else if (i === 1) {
      finishMatch();
      return;
    }
    s.innings++;
    s.balls = 0;
    s.score[s.innings] = 0;
    add(`${teamAt(s.innings)} begin innings ${Math.floor(s.innings / 2) + 1}.`);
    if (kind !== "tests" && s.innings % 2 === 1)
      add(`Target: ${(s.score[s.innings - 1] || 0) + 1}.`);
    save();
    render();
  }
  function finishMatch() {
    const wasFinal = s.stage === "Final";
    let win;
    if (kind === "tests") {
      const a = (s.score[0] || 0) + (s.score[2] || 0),
        b = (s.score[1] || 0) + (s.score[3] || 0);
      win = a > b ? s.team : b > a ? s.opp : "Draw";
    } else {
      const a = s.score[0] || 0,
        b = s.score[1] || 0;
      win = a > b ? s.team : a < b ? s.opp : rnd() > 0.5 ? s.team : s.opp;
    }
    if (win === "Draw") s.result = "The match is drawn.";
    else if (kind === "tests" && s.innings === 3 && s.wickets[3] >= 10) {
      const own = (s.score[0] || 0) + (s.score[2] || 0),
        opp = (s.score[1] || 0) + (s.score[3] || 0);
      s.result =
        win === s.team
          ? own >= (s.score[1] || 0)
            ? `${s.team} win by ${own - opp} runs.`
            : `${s.opp} win by an innings and ${(s.score[1] || 0) - own} runs.`
          : `${s.opp} win by ${10 - s.wickets[3]} wickets.`;
    } else s.result = `${win} win the match.`;
    s.done = true;
    if (kind !== "tests" && win === s.team && wasFinal) s.champion = true;
    if (kind !== "tests" && win === s.team && s.round === 0) s.round = 1;
    add(s.result);
    save();
    render();
  }
  function phase(over) {
    return kind === "odi"
      ? over < 10
        ? "Powerplay"
        : over < 40
          ? "Middle overs"
          : "Death overs"
      : kind === "t20"
        ? over < 6
          ? "Powerplay"
          : over < 16
            ? "Middle overs"
            : "Death overs"
        : "Session";
  }
  function ball(intent = s.tactic, paint = true) {
    if (!s || s.done) return;
    let i = s.innings;
    if (s.score[i] === null) s.score[i] = 0;
    const batUs = i % 2 === 0,
      bats = teamAt(i),
      p = phase(s.overs[i]),
      b = rnd(),
      bb =
        intent === "attack" && batUs
          ? 0.16
          : intent === "defend" && batUs
            ? -0.1
            : 0,
      pressure = intent === "pressure" && !batUs,
      phaseShift =
        kind === "t20"
          ? p === "Powerplay" || p === "Death overs"
            ? 0.04
            : -0.01
          : kind === "odi"
            ? p === "Powerplay" || p === "Death overs"
              ? 0.02
              : -0.02
            : 0,
      roll =
        b +
        bb +
        (pressure ? 0.1 : intent === "contain" && !batUs ? -0.06 : phaseShift);
    const bands =
      kind === "tests"
        ? [0.58, 0.88, 0.95, 0.96, 0.995]
        : kind === "odi"
          ? [0.5, 0.83, 0.92, 0.93, 0.99]
          : [0.4, 0.67, 0.8, 0.82, 0.96];
    let run =
      roll < bands[0]
        ? 0
        : roll < bands[1]
          ? 1
          : roll < bands[2]
            ? 2
            : roll < bands[3]
              ? 3
              : roll < bands[4]
                ? 4
                : 6;
    if (!batUs)
      run = Math.max(
        0,
        Math.min(6, Math.round(run * (kind === "tests" ? 0.7 : 0.93))),
      );
    const wicket =
      rnd() <
      (kind === "tests" ? 0.02 : kind === "odi" ? 0.025 : 0.035) +
        (intent === "attack" && batUs ? 0.02 : 0) +
        (pressure ? 0.035 : 0) +
        (kind === "tests" && p === "Session" ? 0.005 : 0);
    if (wicket) {
      s.wickets[i]++;
      add(`${p} · ${bats} lose a wicket (${s.score[i]}/${s.wickets[i]}).`);
    } else {
      s.score[i] += run;
      add(
        `${p} · ${bats} ${run === 0 ? "dot ball" : run === 4 ? "four" : run === 6 ? "six" : `score ${run}`} (${s.score[i]}/${s.wickets[i]}).`,
      );
    }
    s.balls++;
    s.totalBalls++;
    s.overs[i] = Math.floor(s.balls / 6);
    if (kind === "tests")
      s.day = Math.min(5, 1 + Math.floor(s.totalBalls / 540));
    const target =
        kind === "tests" && i === 3
          ? Math.max(
              0,
              (s.score[0] || 0) + (s.score[2] || 0) - (s.score[1] || 0),
            )
          : s.score[i - 1] || 0,
      chase = (kind === "tests" ? i === 3 : i === 1) && s.score[i] > target,
      allOut = s.wickets[i] >= 10,
      complete =
        kind === "tests"
          ? allOut || chase
          : allOut || s.balls >= inningsMax() || chase;
    const ownTotal = (s.score[0] || 0) + (s.score[2] || 0);
    const losesByInnings =
      kind === "tests" && i === 2 && allOut && ownTotal < (s.score[1] || 0);
    const decisiveFinish =
      kind === "tests" && ((i === 3 && (allOut || chase)) || losesByInnings);
    if (kind === "tests" && s.totalBalls >= 2700 && !decisiveFinish) {
      s.result = "The match is drawn as time runs out on day five.";
      s.done = true;
      add(s.result);
      save();
      render();
    } else if (complete) finishInnings();
    else {
      save();
      if (paint) render();
    }
  }
  function over() {
    const innings = s.innings;
    const ballsThisOver = 6 - (s.balls % 6);
    for (let n = 0; n < ballsThisOver && !s.done; n++) {
      ball(s.tactic, false);
      if (s.innings !== innings) break;
    }
    render();
  }
  function session() {
    if (kind !== "tests") return;
    const before = s.day;
    while (!s.done && s.day === before && s.totalBalls < 2700)
      ball(s.tactic, false);
    if (!s.done && s.day === before && s.totalBalls < 2700)
      add(`Close of day ${s.day}.`);
    save();
    render();
  }
  function quickComplete() {
    let count = 0;
    while (!s.done && count++ < 2700) ball(s.tactic, false);
    if (!s.done) {
      s.result = "The match is drawn as time runs out on day five.";
      s.done = true;
      add(s.result);
    }
    save();
    render();
  }
  function declare() {
    if (kind !== "tests" || s.innings % 2 !== 0) return;
    add(`${s.team} declare at ${s.score[s.innings]}/${s.wickets[s.innings]}.`);
    finishInnings();
  }
  function render() {
    const line =
      kind === "tests"
        ? "Two innings each · five-day clock · 90 overs per day · declaration and draw"
        : `${limit} overs each · powerplay, middle and death phases · quick knockout`;
    if (!s) {
      app.innerHTML = `${nav()}<p class="eyebrow">Cricket · ${kind === "tests" ? "red ball" : "white ball"}</p><h1>${fmt}</h1><p class="lede">${line}</p><section class="panel"><h2>Choose your national side</h2><p class="note">Your selection leads each report. Opponents are simulated locally; each saved tournament stays in this browser.</p><div class="teams">${teams.map((t) => `<button data-team="${t}">${t}</button>`).join("")}</div></section>`;
      return;
    }
    const i = s.innings,
      bat = teamAt(i),
      inningsToShow = kind === "tests" ? [0, 1, 2, 3] : [0, 1],
      isBatUs = i % 2 === 0,
      target =
        kind === "tests" && i === 3
          ? Math.max(
              0,
              (s.score[0] || 0) + (s.score[2] || 0) - (s.score[1] || 0),
            ) + 1
          : kind !== "tests" && i === 1
            ? (s.score[0] || 0) + 1
            : null,
      remaining =
        kind === "tests"
          ? `Day ${s.day} of 5 · 90 overs/day · innings ${Math.floor(i / 2) + 1} of 2${target ? ` · target ${target}` : ""}`
          : `${Math.max(0, limit - s.overs[i])} overs left${target ? ` · target ${target}` : ""}`;
    app.innerHTML = `${nav()}<p class="eyebrow">${fmt} · ${s.stage}</p><h1>${s.done ? (s.champion ? "🏆 Trophy lifted!" : "Match report") : `${esc(s.team)} v ${esc(s.opp)}`}</h1><section class="panel"><div class="score"><div><div class="note">${s.done ? "Final result" : `Innings ${i + 1} · ${esc(bat)} batting`}</div><strong>${s.score[i] ?? 0}/${s.wickets[i] ?? 0}</strong><div>${s.overs[i] ?? 0}.${s.balls % 6} overs · ${remaining}</div></div><div><b>${esc(s.team)}</b> v <b>${esc(s.opp)}</b><p class="note">${kind === "tests" ? "Five-day red-ball fixture" : s.stage}</p></div></div><div class="scoregrid">${inningsToShow.map((n) => `<div><span>${esc(teamAt(n))} · innings ${Math.floor(n / 2) + 1}</span><b>${s.score[n] === null ? "—" : `${s.score[n]}/${s.wickets[n]}`}</b><small>${s.overs[n] || 0}.${n === i ? s.balls % 6 : 0} overs</small></div>`).join("")}</div></section>
${s.done ? `<section class="panel winner"><h2>${s.champion ? "🏆 " + esc(s.team) + " are champions!" : esc(s.result)}</h2><p>${kind === "tests" ? `Four innings: ${s.score.map((x) => x ?? 0).join(" · ")}. ${s.day} day${s.day === 1 ? "" : "s"} played.` : `${s.team} ${s.score[0]} · ${s.opp} ${s.score[1]}`}</p>${kind !== "tests" && s.stage === "Semi-final" && s.round === 1 ? '<button class="action" data-next>Play the Final</button>' : ""}<button class="action" data-reset>New tournament</button></section>` : `<section class="panel"><h2>Match decisions</h2><p class="note">${isBatUs ? "Choose batting intent." : "Choose bowling pressure (more wicket chances, with scoring risk)."} The quick simulate runs the rest of this match.</p><div class="actions"><select id="tactic" aria-label="Match tactic">${(isBatUs ? ["balanced", "attack", "defend"] : ["balanced", "pressure", "contain"]).map((a) => `<option ${s.tactic === a ? "selected" : ""} value="${a}">${a[0].toUpperCase() + a.slice(1)}</option>`).join("")}</select><button class="action" data-ball>Play next ball</button><button class="action" data-over>Simulate ${kind === "tests" ? "over" : "over"}</button>${kind === "tests" ? '<button class="action" data-session>Advance to next day</button>' : ""}${kind === "tests" && isBatUs ? `<button class="action" data-declare ${s.balls === 0 ? "disabled" : ""}>Declare innings</button>` : ""}<button class="action" data-quick>Quick simulate match</button></div></section>`}<section class="panel"><h2>Match report</h2><ul class="log">${s.logs.map((x) => `<li>${esc(x)}</li>`).join("") || "<li>Ready for the first ball.</li>"}</ul></section>`;
  }
  app.addEventListener("click", (e) => {
    const team = e.target.closest("[data-team]");
    if (team) {
      newState(team.dataset.team);
      return;
    }
    if (e.target.closest("[data-ball]")) ball(s.tactic);
    if (e.target.closest("[data-over]")) over();
    if (e.target.closest("[data-session]")) session();
    if (e.target.closest("[data-quick]")) quickComplete();
    if (e.target.closest("[data-declare]")) declare();
    if (e.target.closest("[data-next]")) beginMatch();
    if (e.target.closest("[data-reset]")) {
      s = null;
      try {
        localStorage.removeItem(key);
      } catch {}
      render();
    }
  });
  app.addEventListener("change", (e) => {
    if (e.target.id === "tactic") {
      s.tactic = e.target.value;
      save();
    }
  });
  render();
})();
