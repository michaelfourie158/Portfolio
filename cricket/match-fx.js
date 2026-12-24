/* Match animations and commentary. Listens for cricket:ball and cricket:result on window.
   It only shows what the game already decided: it never touches game state or Math.random. */
(function (root) {
  "use strict";
  const R = 68, STAND = 15, TILT = 0.8, LIFT = 0.9;
  const BAT = { x: 0, y: -17 }, STRIKE = { x: 0, y: -20 }, BOWL_END = { x: 0, y: 18 };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Our own random numbers, so the game's seeded ones are never disturbed.
  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

  /* ---------- Shots and fields. Seen from behind the bowler: off side is on the left. ---------- */
  const SHOTS = [
    { id: "straight", a: 3, thru: "back past the bowler", over: "straight back over the bowler's head", v: ["drives", "punches"], l: ["launches", "lifts"] },
    { id: "long-off", a: -20, thru: "wide of long-off", over: "over long-off", v: ["drives", "strokes"], l: ["lofts", "launches"] },
    { id: "extra cover", a: -42, thru: "through extra cover", over: "over extra cover", v: ["drives", "strokes"], l: ["lifts", "carves"] },
    { id: "cover", a: -62, thru: "through the covers", over: "over cover", v: ["drives", "punches"], l: ["slaps", "carves"] },
    { id: "point", a: -92, thru: "past point", over: "over point", v: ["cuts", "slashes"], l: ["slices", "slashes"] },
    { id: "third", a: -150, thru: "down to third", over: "over third", v: ["guides", "steers"], l: ["ramps", "uppercuts"] },
    { id: "long-on", a: 21, thru: "wide of long-on", over: "over long-on", v: ["drives", "works"], l: ["heaves", "launches"] },
    { id: "midwicket", a: 54, thru: "through midwicket", over: "over midwicket", v: ["flicks", "whips"], l: ["pulls", "swings"] },
    { id: "square leg", a: 93, thru: "behind square on the leg side", over: "over square leg", v: ["pulls", "tucks"], l: ["pulls", "hooks"], spin: ["sweeps", "sweeps"], spinL: ["slog-sweeps", "sweeps"] },
    { id: "fine leg", a: 146, thru: "down to fine leg", over: "over fine leg", v: ["glances", "clips"], l: ["scoops", "helps"] },
  ];
  const FIELDS = {
    attack: [["first slip", -6, -30], ["second slip", -11, -29], ["third", -34, -46], ["point", -34, -12], ["cover", -34, 8], ["mid-off", -15, 28], ["mid-on", 15, 28], ["midwicket", 34, 4], ["fine leg", 38, -44]],
    ring: [["first slip", -7, -30], ["third", -34, -46], ["point", -34, -14], ["cover", -34, 8], ["mid-off", -15, 28], ["mid-on", 15, 28], ["midwicket", 34, 6], ["deep square leg", 57, -18], ["fine leg", 38, -44]],
    spread: [["third", -38, -46], ["deep point", -59, -14], ["cover", -34, 6], ["long-off", -26, 54], ["long-on", 26, 54], ["deep midwicket", 57, 18], ["square leg", 32, -18], ["fine leg", 40, -44], ["extra cover", -27, 24]],
  };
  function fieldFor(d) {
    if (d.format === "tests") return "attack";
    if (d.format === "odi") return d.over >= 40 ? "spread" : "ring";
    return d.over < 6 ? "ring" : "spread";
  }
  const dir = (deg) => ({ x: Math.sin((deg * Math.PI) / 180), y: Math.cos((deg * Math.PI) / 180) });
  function ropeDistance(v) {
    const b = BAT.x * v.x + BAT.y * v.y, c = BAT.x ** 2 + BAT.y ** 2 - R * R;
    return -b + Math.sqrt(b * b - c);
  }
  const along = (v, d) => ({ x: BAT.x + v.x * d, y: BAT.y + v.y * d, z: 0 });
  function nearest(fielders, p) {
    let best = 0;
    fielders.forEach((f, i) => { if (dist(f, p) < dist(fielders[best], p)) best = i; });
    return best;
  }
  const howOf = (d) => (d.type === "W" ? (["caught", "bowled", "lbw", "stumped", "run out"].includes(d.how) ? d.how : "out") : null);

  /* Turn one event into a full plan: where everything goes and when. Pure. */
  function planBall(d, rnd) {
    const spin = !!(d.bowler && d.bowler.spin), how = howOf(d), runs = Number(d.runs) || 0;
    const fielders = [{ name: "keeper", x: 0, y: spin ? -25 : -31 }, ...FIELDS[fieldFor(d)].map(([name, x, y]) => ({ name, x, y }))];
    const plan = {
      spin, how, runs, fielders, segs: [], chaser: null, catchBy: null, hit: true, wheel: null, batterRuns: 0,
      release: { x: 2.4, y: 14, z: 6.5 }, runFrom: { x: spin ? 4 : 5, y: spin ? 27 : 50 },
      bounce: { x: (rnd() - 0.5) * 2 + (spin ? (rnd() < 0.5 ? -2 : 2) : 0), y: spin ? -7 : -4, z: 0 },
      contact: { x: 0.9, y: BAT.y + 1.5, z: 2.4 }, revealQ: 0.5, stumpsAt: null, stumpsQ: 0, kind: "dot",
      split: spin ? [0.2, 0.5] : [0.3, 0.46], shot: null, where: null,
    };
    const seg = (to, dur, h = 0, ease = 1.7) => plan.segs.push({ to: { z: 0, ...to }, dur, h, ease });
    const shotAt = () => {
      plan.shot = pick(SHOTS, rnd);
      return dir(plan.shot.a + (rnd() - 0.5) * 12);
    };
    if (d.type === "Wd") {
      const side = rnd() < 0.5 ? -1 : 1;
      Object.assign(plan, { kind: "wide", hit: false, bounce: { x: side * 5, y: -6, z: 0 }, contact: { x: side * 8, y: BAT.y, z: 3 }, revealQ: 0.35 });
      fielders[0].x = side * 8;
      seg({ x: side * 8, y: fielders[0].y, z: 3 }, 0.3, 0, 1);
    } else if (d.type === "bye") {
      // Past the bat (byes) or off the pad (leg byes), and away behind the wicket.
      const v = dir(180 + (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 30)), to = along(v, ropeDistance(v) + (runs >= 4 ? 5 : -ropeDistance(v) * 0.45));
      Object.assign(plan, { kind: "bye", hit: d.bye !== "b", batterRuns: runs < 4 ? runs : 0, revealQ: 0.5 });
      plan.chaser = nearest(fielders.slice(1), to) + 1;
      seg(to, 0.6);
    } else if (how === "stumped") {
      Object.assign(plan, { kind: "wicket", hit: false, contact: { x: -1.5, y: BAT.y + 2, z: 2 }, revealQ: 0.45, stumpsAt: STRIKE, stumpsQ: 0.42 });
      plan.chaser = 0;
      seg({ x: fielders[0].x, y: fielders[0].y + 1, z: 3 }, 0.22, 0, 1);
      seg({ ...STRIKE, z: 2.4 }, 0.2, 1, 1);
    } else if (how === "bowled") {
      Object.assign(plan, { kind: "wicket", hit: false, contact: { x: 0.1, y: BAT.y, z: 2 }, revealQ: 0.1, stumpsAt: STRIKE, stumpsQ: 0.06 });
      seg({ ...STRIKE, z: 2.4 }, 0.06, 0, 1);
      seg({ x: 7, y: -29 }, 0.45);
    } else if (how === "lbw" || how === "out") {
      Object.assign(plan, { kind: "wicket", hit: false, contact: { x: 0, y: BAT.y + 0.5, z: 2 }, revealQ: 0.4 });
      seg({ x: 3, y: -12 }, 0.25);
    } else if (how === "caught") {
      plan.kind = "wicket";
      if (d.fielder && d.bowler && d.fielder === d.bowler.name) {
        plan.catchBy = "bowler"; plan.where = "off their own bowling";
        seg({ x: 1.5, y: 9, z: 4 }, 0.3, 5, 1);
      } else if (d.behind) {
        plan.chaser = plan.catchBy = 0; plan.where = "behind the stumps";
        seg({ x: fielders[0].x, y: fielders[0].y, z: 4 }, 0.2, 1, 1);
      } else {
        // The first entry is the keeper: leave them out, because this catch was in the field.
        const i = 1 + Math.floor(rnd() * (fielders.length - 1)), f = fielders[i], range = dist(f, BAT);
        const at = { x: f.x + (rnd() - 0.5) * 7, y: f.y + (rnd() - 0.5) * 6, z: 4.5 };
        plan.chaser = plan.catchBy = i; plan.where = `at ${f.name}`;
        seg(at, range < 20 ? 0.24 : range < 45 ? 0.45 : 0.62, range < 20 ? 1 : range < 45 ? 14 : 30, 1);
      }
      plan.revealQ = plan.segs[0].dur;
    } else if (how === "run out") {
      const v = shotAt(), to = along(v, ropeDistance(v) * 0.55), end = rnd() < 0.5 ? STRIKE : BOWL_END;
      plan.chaser = nearest(fielders, to);
      Object.assign(plan, { kind: "wicket", batterRuns: runs + 0.82, stumpsAt: end, stumpsQ: 0.68, revealQ: 0.7 });
      seg(to, 0.42);
      seg({ ...end, z: 2 }, 0.26, 4, 1);
    } else if (runs === 6) {
      const v = shotAt(), to = along(v, ropeDistance(v) + 9);
      Object.assign(plan, { kind: "six", revealQ: 0.68, wheel: { ...to, runs } });
      plan.chaser = nearest(fielders, along(v, ropeDistance(v) - 3));
      seg({ ...to, z: 3 }, 0.78, 34, 1);
    } else if (runs === 4) {
      const v = shotAt(), to = along(v, ropeDistance(v) + 5);
      Object.assign(plan, { kind: "four", revealQ: 0.6, wheel: { ...to, runs } });
      plan.chaser = nearest(fielders, along(v, ropeDistance(v) - 6));
      seg(to, 0.7, 0, 1.15);
    } else if (runs > 0) {
      const v = shotAt(), to = along(v, ropeDistance(v) * (runs === 1 ? 0.58 : runs === 2 ? 0.76 : 0.93));
      Object.assign(plan, { kind: "run", batterRuns: runs, revealQ: 0.5, wheel: { ...to, runs } });
      plan.chaser = nearest(fielders, to);
      seg(to, runs === 1 ? 0.45 : 0.55);
      seg({ x: BOWL_END.x + 2, y: BOWL_END.y, z: 3 }, 0.32, 9, 1);
    } else if (rnd() < 0.24) {
      plan.hit = false; plan.kind = "beaten"; plan.contact.x = -2;
      seg({ x: fielders[0].x, y: fielders[0].y, z: 3 }, 0.22, 0, 1);
    } else if (rnd() < 0.35) {
      plan.kind = "block";
      seg({ x: (rnd() - 0.5) * 12, y: -8 }, 0.45);
    } else {
      const near = fielders.map((f, i) => i).filter((i) => i && dist(fielders[i], BAT) > 20 && dist(fielders[i], BAT) < 52), i = pick(near, rnd);
      plan.chaser = i; plan.where = fielders[i].name;
      seg({ x: fielders[i].x + (rnd() - 0.5) * 5, y: fielders[i].y + (rnd() - 0.5) * 5 }, 0.5, 0, 1.3);
    }
    if (d.type === "Nb") plan.noBall = true;
    return plan;
  }

  /* Ball position at p (0 to 1). null while the bowler still holds it. Pure. */
  function ballAt(plan, p) {
    const [r, c] = plan.split;
    if (p < r) return null;
    if (p < c) {
      const t = (p - r) / (c - r), turn = plan.spin ? 0.62 : 0.68;
      if (t < turn) {
        const u = t / turn;
        return { x: lerp(plan.release.x, plan.bounce.x, u), y: lerp(plan.release.y, plan.bounce.y, u), z: plan.release.z * (1 - u) + (plan.spin ? 26 : 3) * u * (1 - u) };
      }
      const u = (t - turn) / (1 - turn);
      return { x: lerp(plan.bounce.x, plan.contact.x, u), y: lerp(plan.bounce.y, plan.contact.y, u), z: plan.contact.z * Math.sin((u * Math.PI) / 2) };
    }
    let q = (p - c) / (1 - c), from = plan.contact;
    for (const s of plan.segs) {
      if (q < s.dur) {
        const t = q / s.dur, e = 1 - Math.pow(1 - t, s.ease);
        return { x: lerp(from.x, s.to.x, e), y: lerp(from.y, s.to.y, e), z: lerp(from.z, s.to.z, s.h ? t : Math.min(1, t * 4)) + 4 * s.h * t * (1 - t) };
      }
      q -= s.dur; from = s.to;
    }
    return { ...from };
  }

  /* A ball always finishes inside the gap before the next one. After a pause there is room to show more. */
  function durationFor(speed, gap) {
    const s = [1, 2, 4].includes(speed) ? speed : 1, slot = 900 / s;
    if (s === 4) return 205;
    return gap > slot * 2.2 ? (s === 1 ? 1900 : 1100) : slot * 0.94;
  }

  /* ---------- What counts as a big moment ---------- */
  function createTracker() {
    let last = null, hauls = {}, lastOver = -1;
    return function track(d) {
      const fresh = !last || d.innings < last.innings || (d.innings === last.innings && (d.score < last.score || d.over < last.over));
      if (fresh) { hauls = {}; lastOver = -1; }
      const bowler = `${d.innings}:${d.bowler && d.bowler.name}`, how = howOf(d), out = [];
      if (how && how !== "run out") hauls[bowler] = (hauls[bowler] || 0) + 1;
      if (how) out.push("wicket");
      if (how && how !== "run out" && hauls[bowler] === 5) out.push("five");
      const now = (d.batter && d.batter.runs) || 0, before = now - (d.type === "run" || d.type === "Nb" ? Number(d.runs) || 0 : 0);
      if (!how && d.type !== "Wd") {
        if (Math.floor(now / 100) > Math.floor(before / 100)) out.push("hundred");
        else if (before < 50 && now >= 50) out.push("fifty");
      }
      if (d.type !== "W" && d.type !== "Wd" && Number(d.runs) === 6) out.push("six");
      if (d.type !== "W" && d.type !== "Wd" && d.type !== "bye" && Number(d.runs) === 4) out.push("four");
      if (d.type === "Nb") out.push(d.format === "tests" ? "noball" : "freehit");
      const need = d.target == null ? null : d.target - d.score;
      if (need > 0 && d.wickets < 10 && d.ballsLeft != null && d.ballsLeft > 0 && d.ballsLeft <= 6) {
        if (lastOver !== d.innings && need <= 36) { lastOver = d.innings; out.push("lastover"); }
        else if (d.ballsLeft === 1 && need <= 6 && d.type !== "Wd" && d.type !== "Nb") out.push("lastball");
      }
      last = d;
      return { moments: out, fresh, need };
    };
  }

  /* ---------- Commentary ---------- */
  function surname(name) {
    const parts = String(name || "").trim().split(/\s+/);
    if (parts.length < 2) return parts[0] || "the batter";
    const i = parts.findIndex((p, n) => n > 0 && /^(van|von|de|du|der|le|la|dos|da)$/i.test(p));
    return parts.slice(i > 0 ? i : -1).join(" ");
  }
  const LINES = {
    beaten: ["{o} beats the bat! So close to the edge.", "Past the outside edge. {b} knows how lucky that was.", "{b} has a feel for it and misses.", "Ooh, that zipped past {b}.", "Beaten! {o} has hands on head.", "Through to the keeper. {b} was nowhere near it."],
    beatenSpin: ["Turn and bounce! {b} is beaten.", "{b} plays for the straight one and it spins past.", "Lovely flight from {o}, and {b} misses it.", "Drawn forward and beaten. Super bowling from {o}."],
    block: ["Solid defence from {b}.", "{b} gets right behind it. No run.", "Dead bat from {b}, straight down into the pitch.", "{o} on the stumps, {b} keeps it out.", "Watchful from {b}.", "Blocked. {o} is making {b} work here."],
    dot: ["Straight to {w}. No run.", "{b} finds {w} and can't get it away.", "Well struck by {b}, but {w} is right there.", "Good stop at {w}. Dot ball.", "{b} looks for a single, but {w} is on to it.", "Tight from {o}. {b} can only pick out {w}."],
    one: ["{b} {v} it {thru} for one.", "Just a single, {thru}.", "{b} {v} it {thru} and jogs through.", "Easy one {thru} for {b}.", "{b} takes the single {thru}.", "Quick call, quick feet. One more {thru}."],
    two: ["{b} {v} it {thru} and they hurry back for two.", "Two more {thru}. Good running.", "In the gap {thru}. {b} wants two and gets it.", "Placed nicely {thru}, and they come back for the second."],
    three: ["Hauled in just short of the rope! Three for {b}.", "{b} {v} it {thru}. They run hard and get three.", "Great chase in the deep, but it's three {thru}."],
    four: ["Four! {b} {v} it {thru}.", "That races away {thru}. Four for {b}!", "Shot! {b} {v} it {thru} and nobody moves.", "{o} is punished. Four runs {thru}.", "Cracked away {thru}! The fielder gave up early.", "{b} finds the gap {thru}. Four all the way.", "Too good! {b} {v} it {thru} for four."],
    six: ["That is massive! {b} {l} {o} {over}!", "Six! {b} {l} it {over} and into the crowd!", "Up, up and gone {over}! What a hit from {b}!", "{b} {l} it {over}. {o} can only watch!", "Into the stands {over}! {b} got all of that!", "Someone in row M has a souvenir. {b} goes {over} for six!", "Oh, that is enormous {over}! {b} holds the pose."],
    bowled: ["Bowled him! {o} hits the stumps and {b} is gone for {r}!", "Timber! {o} goes straight through {b}!", "Cleaned up! {b} misses, {o} doesn't. Gone for {r}.", "The stumps are everywhere! {o} gets {b}!"],
    lbw: ["Big shout, and the finger goes up! {b} is lbw to {o}.", "Trapped in front! {o} has {b} for {r}.", "That looked plumb. {b} has to go for {r}!", "Struck on the pad and given! {o} roars."],
    caught: ["In the air, and {f} takes it {w}! {b} goes for {r}.", "Caught! {f} makes no mistake {w}. {o} has {b}!", "{b} picks out {f} {w}. Gone for {r}.", "Up it goes. {f} is under it, and holds on {w}! {b} is gone."],
    cnb: ["Caught and bowled! {o} does it alone. {b} goes for {r}.", "Straight back to {o}, who hangs on! {b} can't believe it."],
    runout: ["Run out! {b} is short. What a throw from {f}!", "Mix-up in the middle, and {b} pays for it! Run out for {r}.", "Direct hit from {f}! {b} is well short.", "They risked it and lost. {b} is run out for {r}."],
    out: ["Gone! {o} gets {b} for {r}.", "{o} strikes! {b} has to walk back for {r}.", "Big breakthrough for {o}. {b} is out for {r}."],
    behind: ["Edged and taken! {f} does the rest behind the stumps. {b} goes for {r}.", "A thin nick, and {f} holds on. {o} has {b}!", "Caught behind! {b} has to go for {r}."],
    stumped: ["Stumped! {b} is out of the ground, and {f} is too quick.", "Down the track, misses, and {f} whips off the bails! {b} goes for {r}.", "Beaten by {o}, and {f} does the rest. {b} is stumped."],
    byes: ["Past everyone! {n1} to the total, but not to {b}.", "It beats the bat and the keeper. Byes.", "{b} misses, and so does the keeper. They run."],
    legbyes: ["Off the pad, and they run. Leg byes.", "It clips {b} on the pad and runs away. Leg byes."],
    wide: ["Wide. {o} lets that one slip.", "Too far across, and the umpire stretches out both arms.", "{o} strays wide. A free gift.", "{b} leaves it alone. Wide called."],
    noball: ["No-ball! {o} has overstepped.", "The arm goes out: no-ball from {o}.", "{o} is over the line. No-ball."],
    fifty: ["Fifty for {b}, off {n} balls! Up goes the bat.", "There it is: {b} has a half-century off {n} balls.", "{b} to fifty! {n} balls, and the crowd is up."],
    hundred: ["A hundred for {b}! {n} balls of brilliance.", "He's there... {b} reaches three figures off {n} balls!", "Helmet off, arms wide. A magnificent century from {b}!"],
    five: ["Five wickets for {o}! What a spell. {b} is the latest to go.", "That's five for {o}! {b} is gone and the ball goes up to the crowd."],
  };
  LINES.hundred[1] = "Three figures! {b} gets there off {n} balls.";
  LINES.bowled[0] = "Bowled! {o} hits the stumps and {b} is gone for {r}!";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function createCommentator(rnd) {
    const recent = {};
    let lastText = "", sinceTail = 0;
    function choose(bucket) {
      const list = LINES[bucket], used = (recent[bucket] ||= []);
      const free = list.filter((l) => !used.includes(l)), line = pick(free.length ? free : list, rnd);
      used.push(line);
      while (used.length > Math.max(1, Math.ceil(list.length * 0.6))) used.shift();
      return line;
    }
    function tail(d, need) {
      const big = d.type === "W" || Number(d.runs) >= 4;
      sinceTail++;
      if (need != null) {
        if (need <= 0) return pick(["And that wins it!", "That's the winning hit!", "Job done, target reached!"], rnd);
        if (d.wickets >= 10) return "That's the last wicket!";
        if (d.ballsLeft === 0) return need === 1 ? "Scores level at the end!" : "And that is the end of it.";
        if (d.ballsLeft === 1) return `${need} to win off the last ball!`;
        if (d.ballsLeft != null && d.ballsLeft <= 12) return pick([`${need} needed off ${d.ballsLeft}.`, `It's ${need} from ${d.ballsLeft} now.`, `${need} to get, ${d.ballsLeft} balls left.`], rnd);
        if (need <= 10) return `Only ${need} more to win.`;
        if (d.wickets === 9) return "One wicket left!";
        if (big || sinceTail > 4) {
          sinceTail = 0;
          if (d.ballsLeft != null) {
            const rate = (need * 6) / d.ballsLeft;
            return rate > (d.format === "odi" ? 8 : 11) ? `${need} off ${d.ballsLeft}. The rate is climbing.` : `${need} needed off ${d.ballsLeft}.`;
          }
          return `${need} more needed, ${plural(10 - d.wickets, "wicket")} in hand.`;
        }
        return "";
      }
      if (d.wickets >= 10) return `All out for ${d.score}.`;
      if (d.type === "W" || sinceTail > 6) {
        sinceTail = 0;
        return `${d.battingTeam} ${d.score} for ${d.wickets}.`;
      }
      return "";
    }
    function lineFor(d, plan, info) {
      const m = info.moments, runs = Number(d.runs) || 0, how = plan.how;
      const bucket = m.includes("five") ? "five"
        : how ? ({ "run out": "runout", caught: plan.catchBy === "bowler" ? "cnb" : plan.catchBy === 0 ? "behind" : "caught" }[how] || how)
        : d.type === "bye" ? (d.bye === "lb" ? "legbyes" : "byes")
        : d.type === "Wd" ? "wide"
        : d.type === "Nb" ? "noball"
        : m.includes("hundred") && d.batter.runs < 200 ? "hundred"
        : m.includes("fifty") ? "fifty"
        : { 6: "six", 4: "four", 3: "three", 2: "two", 1: "one" }[runs] || (plan.kind === "beaten" ? (plan.spin ? "beatenSpin" : "beaten") : plan.kind === "block" ? "block" : "dot");
      const shot = plan.shot || SHOTS[0], who = d.batter || {};
      const verbs = (plan.spin && shot.spin) || shot.v, lofted = (plan.spin && shot.spinL) || shot.l;
      const values = {
        b: surname(who.name), o: surname((d.bowler || {}).name), f: d.fielder ? surname(d.fielder) : "the fielder", n1: runs === 1 ? "One" : runs, r: who.runs || "a duck", n: who.balls || 0,
        w: plan.where || "the field", thru: shot.thru, over: shot.over, v: pick(verbs, rnd), l: pick(lofted, rnd),
      };
      const extra = tail(d, info.need);
      let text = "";
      for (let tries = 0; tries < 6; tries++) {
        text = choose(bucket).replace(/\{(\w+)\}/g, (_, k) => values[k]);
        if (d.type === "Nb") text += runs === 6 ? " And it's hit for six!" : runs === 4 ? " And it still goes for four!" : "";
        if (d.type === "Nb" && d.format !== "tests") text += " Free hit to come.";
        else if (d.freeHit && !how && runs === 0 && d.type === "run") text += " The free hit is wasted!";
        if (extra) text += ` ${extra}`;
        text = text.replace(/(^|[.!?:] )([a-z])/g, (_, a, c) => a + c.toUpperCase());
        if (text !== lastText) break;
      }
      return (lastText = text);
    }
    return { line: lineFor };
  }

  /* How close was it? Works from the result text and the last ball. Pure. */
  function closeness(result, last) {
    const m = /by (\d+) (run|wicket)/i.exec(result.text || ""), margin = m ? +m[1] : null, inRuns = !!m && /run/i.test(m[2]);
    if (/^tie/i.test(result.winner || "")) return "thriller";
    if (/^draw/i.test(result.winner || "")) return "draw";
    const lastOver = !!last && last.target != null && last.ballsLeft != null && last.ballsLeft < 6;
    const tight = margin != null && (inRuns ? margin <= { t20: 6, odi: 8, tests: 20 }[result.format] : margin <= 1);
    if (tight || (lastOver && (!inRuns || margin <= 10))) return "thriller";
    if (margin != null && (inRuns ? margin >= { t20: 50, odi: 90, tests: 180 }[result.format] : margin >= 8)) return "easy";
    return "normal";
  }
  function resultLine(result, last, rnd = () => 0.5) {
    const close = closeness(result, last), text = String(result.text || `${result.winner} win.`).trim();
    const lastOver = !!last && last.target != null && last.ballsLeft != null && last.ballsLeft < 6;
    const lead = result.champion ? "Champions!"
      : /^tie/i.test(result.winner || "") ? "Nothing between them! It's a tie."
      : close === "draw" ? "They shake hands on a draw."
      : close === "thriller" ? pick(result.won ? ["What a finish! You hold your nerve.", "Unbelievable scenes! You sneak home."] : ["Heartbreak! So, so close.", "Agonising. It could have gone either way."], rnd)
      : close === "easy" ? (result.won ? "Total domination." : "A day to forget.")
      : result.won ? "A fine win." : "Beaten today.";
    return `${lead} ${text}${close === "thriller" && lastOver ? " It went right down to the last over!" : ""}`;
  }

  const api = { planBall, ballAt, durationFor, createTracker, createCommentator, closeness, resultLine, surname, prng, R };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.document || !root.addEventListener) return;

  /* ====================== Browser part ====================== */
  const doc = root.document, rnd = prng((Date.now() ^ 0x5f3759df) >>> 0), clock = () => root.performance.now();
  const track0 = createTracker, media = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  let reducedOverride = null, host = null, ui = null, ctx = null, W = 0, H = 0, K = 1, CY = 0, scene = "", options = {}, pendingResult = null, waiting = { shown: [], done: [] }, dpr = 1, ground = null, crowd = [];
  let track = track0(), talk = createCommentator(rnd), current = null, idleField = null, lastBall = null, lastAt = -1e9, raf = 0;
  let particles = [], excite = 0, shake = 0, cam = { x: 0, y: 0, z: 1 }, prevFrame = 0, wheels = {}, wheelOpen = false, sawActive = false, seen = false, wheelKey = null;
  const reduced = () => (reducedOverride == null ? media.matches : reducedOverride);
  const X = (p) => W / 2 + p.x * K, Y = (p) => CY + p.y * K * TILT - (p.z || 0) * K * LIFT;

  // What the page knows about its players: { player(name), kit(team), squad(team) }. Everything has a fallback.
  const legends = new Map((root.CricketPlayers ? root.CricketPlayers.build("t20") : []).map((p) => [p.n, p]));
  const playerOf = (name) => (options.player && options.player(name)) || legends.get(name) || null;
  function kitOf(team, ours, format) {
    const k = (options.kit && options.kit(team)) || (root.CricketAvatar && root.CricketAvatar.kits && root.CricketAvatar.kits[team]) || (ours ? ["#ffd23f", "#0b3d2e", "#0b3d2e"] : ["#fffdf6", "#8c2f22", "#8c2f22"]);
    return format === "tests" ? { shirt: "#fffdf6", cap: k[2] || k[0] } : { shirt: k[0], cap: k[2] || k[0] };
  }

  /* ---------- Sound ---------- */
  const sound = (() => {
    let ac = null, noise = null, on = false;
    try { on = root.localStorage.getItem("cricket-fx-sound") === "1"; } catch { /* private mode */ }
    function ready() {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!on || !AC) return false;
      if (!ac) {
        ac = new AC();
        noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume().catch(() => {});
      return ac.state === "running";
    }
    function hiss(type, freq, q, vol, attack, len, delay = 0) {
      const t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f).connect(g).connect(ac.destination); src.start(t, rnd()); src.stop(t + len + 0.05);
    }
    function knock(freq, vol, len, delay = 0) {
      const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    }
    const kinds = {
      bat: (p) => { knock(p > 3 ? 420 : 520, 0.14 + p * 0.04, 0.09); hiss("bandpass", 1800, 1.2, 0.12 + p * 0.03, 0.002, 0.06); },
      stumps: () => { [0, 0.045, 0.1, 0.17].forEach((d, i) => knock(900 - i * 130, 0.3, 0.08, d)); hiss("highpass", 2500, 0.7, 0.2, 0.002, 0.09); },
      catch: () => knock(150, 0.45, 0.12),
      six: () => { hiss("bandpass", 900, 0.5, 0.34, 0.25, 1.9); hiss("bandpass", 2100, 0.7, 0.14, 0.35, 1.5); },
      four: () => hiss("bandpass", 850, 0.5, 0.2, 0.18, 1.1),
      wicket: () => { hiss("bandpass", 700, 0.6, 0.32, 0.12, 1.6); hiss("bandpass", 1500, 0.8, 0.12, 0.2, 1.1); },
      win: () => { hiss("bandpass", 900, 0.4, 0.38, 0.4, 3.4); [523, 659, 784, 1047].forEach((f, i) => knock(f, 0.16, 0.5, i * 0.14)); },
    };
    return {
      get on() { return on; },
      set(value) { on = value; try { root.localStorage.setItem("cricket-fx-sound", on ? "1" : "0"); } catch { /* private mode */ } if (on) ready(); else if (ac) ac.suspend(); },
      play(kind, power) { if (on && !doc.hidden && ready()) kinds[kind](power || 0); },
      buzz(pattern) { const tapped = root.navigator.userActivation; if (on && root.navigator.vibrate && (!tapped || tapped.hasBeenActive)) try { root.navigator.vibrate(pattern); } catch { /* not allowed yet */ } },
      wake() { ready(); },
    };
  })();

  /* ---------- Page elements ---------- */
  function el(tag, cls, text) {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  const OPENING = "The players are out in the middle.";
  function mount() {
    if (host && host.isConnected) return true;
    host = doc.getElementById("matchFx");
    if (!host) return false;
    host.textContent = ""; host.classList.add("fx"); host.hidden = true;
    const stage = el("div", "fx-stage"), canvas = el("canvas", "fx-ground"), tag = el("div", "fx-tag", "FREE HIT"), burst = el("div", "fx-burst");
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Cricket ground showing each ball"); burst.setAttribute("aria-hidden", "true"); tag.hidden = true;
    const wheel = el("button", "fx-btn fx-wheel", "Wagon wheel"), snd = el("button", "fx-btn fx-sound");
    wheel.type = snd.type = "button"; wheel.setAttribute("aria-pressed", "false");
    const legend = el("div", "fx-legend"); legend.hidden = true;
    const talkBox = el("p", "fx-talk", OPENING), live = el("p", "fx-sr"); live.setAttribute("aria-live", "polite");
    const pops = el("div", "fx-pops"); pops.setAttribute("aria-hidden", "true");
    stage.append(canvas, legend, tag, burst, pops, talkBox, wheel, snd); host.append(stage, live);
    ui = { stage, canvas, tag, burst, pops, wheel, snd, legend, talk: talkBox, live };
    ctx = canvas.getContext("2d");
    const label = () => { snd.textContent = sound.on ? "Sound on" : "Sound off"; snd.setAttribute("aria-pressed", String(sound.on)); };
    label();
    snd.addEventListener("click", () => { sound.set(!sound.on); label(); if (sound.on) sound.play("bat", 2); });
    wheel.addEventListener("click", () => { wheelOpen = !wheelOpen; wheel.setAttribute("aria-pressed", String(wheelOpen)); wheel.textContent = wheelOpen ? "Back to play" : "Wagon wheel"; showLegend(); wake(); });
    if (root.ResizeObserver) new root.ResizeObserver(size).observe(stage); else root.addEventListener("resize", size);
    return true;
  }
  function size() {
    const w = ui.stage.clientWidth, h = ui.stage.clientHeight, ratio = Math.min(2, root.devicePixelRatio || 1);
    if (!w || !h || (w === W && h === H && ratio === dpr)) return;
    W = w; H = h; dpr = ratio;
    // The oval nearly fills the width; any spare height becomes sky and stands.
    K = Math.min(W / (2 * (R + 4)), (H * 0.9) / (2 * (R + 6) * TILT));
    CY = H - (R + 6) * TILT * K - Math.max(0, H - 2 * (R + 6) * TILT * K - 110) * 0.5;
    ui.canvas.width = Math.round(W * dpr); ui.canvas.height = Math.round(H * dpr);
    paintGround(); draw(clock());
  }
  function layer() {
    const c = doc.createElement("canvas"); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    return [c, g];
  }
  const oval = (g, r) => { g.beginPath(); g.ellipse(W / 2, CY, r * K, r * K * TILT, 0, 0, Math.PI * 2); };
  // T20 at night, ODI in daylight, Tests on a pale day.
  const SCENES = {
    t20: { sky: ["#04120f", "#0c4a3a"], stand: "#0a3427", rail: "#ffd23f", edge: "#072f22", turf: ["#1f8f56", "#2fae66"], people: ["#1b7d58", "#0f5c40", "#2fbf7f", "#ffd23f", "#e2503f", "#e8f3ec"] },
    odi: { sky: ["#5bb4ee", "#cfeaf8"], stand: "#2d6a86", rail: "#fffdf6", edge: "#1c5b3b", turf: ["#36a55f", "#4cc274"], people: ["#ffd23f", "#e8f3ec", "#e2503f", "#1d5f7e", "#7fd0f0", "#ffffff"] },
    tests: { sky: ["#e9dcb8", "#fbf5e3"], stand: "#8d8467", rail: "#fffdf6", edge: "#4c7a4a", turf: ["#5aa35a", "#74ba6b"], people: ["#fffdf6", "#efe4c4", "#6f674e", "#c9b78a", "#a04a3b", "#ffffff"] },
  };
  // At real grounds the pitch looks dry where spin does well and green where pace does.
  const PITCH = { dry: "#d9a765", green: "#c3c98a" };
  const turfOf = (look, place) => place?.surface === "dry" ? look.turf.map((c) => mixed(c, "#c9b04f", 0.22)) : look.turf;
  function mixed(a, b, t) {
    const n = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
    return "#" + [0, 1, 2].map((i) => Math.round(n(a, i) * (1 - t) + n(b, i) * t).toString(16).padStart(2, "0")).join("");
  }
  // A small picture of the ground, for the page before a match.
  function backdrop(g, { w, h, format, ground: place }) {
    const look = SCENES[format] || SCENES.t20, rail = h * 0.72, dots = prng(77), fill = g.createLinearGradient(0, rail, 0, h);
    root.CricketGroundArt?.paint(g, place.key, { w, horizon: rail, mode: format, country: place.country });
    const curve = (y) => { g.beginPath(); g.moveTo(0, y + 14); g.quadraticCurveTo(w / 2, y - 14, w, y + 14); };
    curve(rail); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = look.stand; g.fill();
    for (let i = 0; i < w * 0.7; i++) { g.fillStyle = pick(look.people, dots); g.beginPath(); g.arc(dots() * w, rail + 14 + dots() * (h - rail), 1.8, 0, 7); g.fill(); }
    fill.addColorStop(0, turfOf(look, place)[0]); fill.addColorStop(1, turfOf(look, place)[1]);
    g.fillStyle = fill; g.beginPath(); g.ellipse(w / 2, h + 20, w * 0.62, h * 0.14 + 20, 0, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    curve(rail); g.strokeStyle = look.rail; g.lineWidth = 2.5; g.stroke();
  }
  function paintGround() {
    const place = options.ground || null, look = SCENES[scene] || SCENES.t20, art = place && root.CricketGroundArt, top = CY - (R + 6) * TILT * K, rail = Math.max(16, top - 6);
    let g; [ground, g] = layer();
    const fill = (from, to, colours) => { const f = g.createLinearGradient(0, from, 0, to); f.addColorStop(0, colours[0]); f.addColorStop(1, colours[1]); return f; };
    g.fillStyle = fill(0, top + 40, look.sky); g.fillRect(0, 0, W, H);
    if (art) art.paint(g, place.key, { w: W, horizon: rail, mode: scene || "t20", country: place.country });
    else if (scene === "odi") { g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(W * 0.5, rail * 0.45, 12, 0, 7); g.fill(); }
    const bowl = () => { g.beginPath(); g.moveTo(0, rail + 26); g.quadraticCurveTo(W / 2, rail - 26, W, rail + 26); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); };
    bowl(); g.fillStyle = look.stand; g.fill();
    g.beginPath(); g.moveTo(0, rail + 26); g.quadraticCurveTo(W / 2, rail - 26, W, rail + 26); g.strokeStyle = look.rail; g.lineWidth = 3; g.stroke();
    if (!scene || scene === "t20") if (rail > 52) for (const x of [W * 0.14, W * 0.86]) {
      const y = Math.max(58, rail - 12), glow = g.createRadialGradient(x, y, 0, x, y, 78);
      g.strokeStyle = "#0a2b20"; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 80); g.stroke();
      glow.addColorStop(0, "rgba(234,255,244,.75)"); glow.addColorStop(1, "rgba(143,232,196,0)"); g.fillStyle = glow; g.fillRect(x - 78, y - 78, 156, 156);
      g.fillStyle = "#0d3a2b"; g.fillRect(x - 29, y - 13, 58, 26); g.fillStyle = "#fff";
      for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(x - 21 + (i % 5) * 10.5, y - 5 + (i > 4 ? 10 : 0), 3.6, 0, 7); g.fill(); }
    }
    oval(g, R + 3); g.fillStyle = look.edge; g.fill();
    oval(g, R); g.save(); g.clip(); g.fillStyle = fill(CY - R * TILT * K, CY + R * TILT * K, turfOf(look, place)); g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.07)"; for (let i = -8; i < 8; i += 2) g.fillRect(W / 2 + i * 9 * K, 0, 9 * K, H);
    g.restore();
    oval(g, R - 2); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke();
    oval(g, 40); g.lineWidth = 1.5; g.setLineDash([6, 7]); g.strokeStyle = "rgba(255,255,255,.7)"; g.stroke(); g.setLineDash([]);
    g.fillStyle = PITCH[place?.surface] || "#e2c78a"; g.beginPath(); g.moveTo(X({ x: -4.6 }), Y({ y: -23 })); g.lineTo(X({ x: 4.6 }), Y({ y: -23 })); g.lineTo(X({ x: 6 }), Y({ y: 21 })); g.lineTo(X({ x: -6 }), Y({ y: 21 })); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 1.6;
    for (const y of [-16.5, 14.5]) { g.beginPath(); g.moveTo(X({ x: -4.6 }), Y({ y })); g.lineTo(X({ x: 4.6 }), Y({ y })); g.stroke(); }
    const dots = prng(77);
    crowd = [0, 1, 2].map(() => {
      const [c, cg] = layer();
      bowlClip(cg, rail);
      for (let i = 0; i < 420; i++) {
        const x = dots() * W, y = rail - 10 + dots() * (H - rail + 10), dx = (x - W / 2) / K, dy = (y - CY) / K / TILT;
        if (Math.hypot(dx, dy) < R + 5) continue;
        cg.fillStyle = pick(look.people, dots); cg.beginPath(); cg.arc(x, y, 2, 0, 7); cg.fill();
      }
      return c;
    });
  }
  function bowlClip(g, rail) { g.beginPath(); g.moveTo(0, rail + 30); g.quadraticCurveTo(W / 2, rail - 22, W, rail + 30); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.clip(); }

  /* ---------- Drawing people ---------- */
  function shadow(p, r, a = 0.28) { ctx.fillStyle = `rgba(4,25,18,${a})`; ctx.beginPath(); ctx.ellipse(X(p), Y({ x: p.x, y: p.y }), r * K, r * K * 0.45, 0, 0, 7); ctx.fill(); }
  function man(p, o = {}) {
    const x = X(p), y = Y(p), u = K, run = o.run || 0, swing = Math.sin(run * 22) * (run ? 1.5 : 0.7), shirt = o.shirt, lean = o.dive || 0;
    shadow({ x: p.x, y: p.y }, 2);
    ctx.save(); ctx.translate(x, y); if (lean) ctx.rotate(lean);
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.4, u * 0.95); ctx.strokeStyle = o.legs || "#f4f6ef";
    ctx.beginPath(); ctx.moveTo(0, -3 * u); ctx.lineTo(-swing * u, 0); ctx.moveTo(0, -3 * u); ctx.lineTo(swing * u, 0); ctx.stroke();
    // A pale edge keeps green kits visible on green turf.
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = Math.max(2.4, u * 2.1) + 1.4;
    ctx.beginPath(); ctx.moveTo(0, -3.4 * u); ctx.lineTo(0, -5 * u); ctx.stroke();
    ctx.strokeStyle = shirt; ctx.lineWidth = Math.max(2.4, u * 2.1);
    ctx.beginPath(); ctx.moveTo(0, -3.4 * u); ctx.lineTo(0, -5 * u); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, u * 0.75);
    for (const [ax, ay] of o.arms || [[-1.7, -3.2], [1.7, -3.2]]) { ctx.beginPath(); ctx.moveTo(0, -5.2 * u); ctx.lineTo(ax * u, ay * u); ctx.stroke(); }
    ctx.fillStyle = "#8b5a3c"; ctx.beginPath(); ctx.arc(0, -6.9 * u, u * 1.05, 0, 7); ctx.fill();
    ctx.fillStyle = o.cap; ctx.beginPath(); ctx.arc(0, -7.1 * u, u * 1.1, Math.PI, 0); ctx.fill();
    if (o.bat != null) { ctx.strokeStyle = "#e8c98a"; ctx.lineWidth = Math.max(2, u * 1.1); ctx.beginPath(); ctx.moveTo(1 * u, -3.6 * u); ctx.lineTo((1 + Math.cos(o.bat) * 4.4) * u, (-3.6 + Math.sin(o.bat) * 4.4) * u); ctx.stroke(); }
    ctx.restore();
  }
  function stumps(at, broken) {
    const h = 4.4, bits = [-1, 0, 1];
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, K * 0.6); ctx.strokeStyle = "#f2c230";
    for (const i of bits) {
      const t = broken, x = at.x + i * 0.95 + i * t * 9 + t * 1.5, z = Math.max(0, 22 * t * (1 - t)), a = t * (3 + i * 2.5);
      const bx = X({ x }), by = Y({ x, y: at.y - t * 5, z });
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.sin(a) * h * K, by - Math.cos(a) * h * K); ctx.stroke();
    }
  }

  /* ---------- One frame ---------- */
  const TAIL = 1;
  function draw(now) {
    if (!ctx || !W || !ground) return;
    const c = current, p = c ? clamp((now - c.t0) / c.dur) : 0, plan = c ? c.plan : null, d = c ? c.d : lastBall;
    const [r, k] = plan ? plan.split : [1, 1], q = plan ? clamp((p - k) / (1 - k)) : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#04120f"; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.02) ctx.translate(Math.sin(now / 13) * shake * 7, Math.cos(now / 17) * shake * 5);
    ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x * K, -cam.y * K * TILT); ctx.translate(-W / 2, -H / 2);
    ctx.drawImage(ground, 0, 0, W, H);
    crowd.forEach((layerCanvas, i) => ctx.drawImage(layerCanvas, 0, excite > 0.02 ? -Math.abs(Math.sin(now / 85 + i * 1.2)) * excite * K * 3.2 : 0, W, H));
    paintWheel();
    if (!wheelOpen) paintPlay(p, q, r, k, plan, d);
    ctx.restore();
    paintParticles();
  }
  function paintWheel() {
    const list = wheels[wheelKey] || [];
    if (!list.length) return;
    ctx.lineCap = "round";
    for (const s of list) {
      ctx.strokeStyle = { 6: "#f2c230", 4: "#fffdf6" }[s.runs] || "#a9dcbf"; ctx.globalAlpha = wheelOpen ? 0.95 : 0.2; ctx.lineWidth = wheelOpen ? (s.runs >= 4 ? 2.4 : 1.5) : 1;
      ctx.beginPath(); ctx.moveTo(X(BAT), Y(BAT));
      if (s.runs === 6) ctx.quadraticCurveTo(X({ x: (s.x + BAT.x) / 2 }), Y({ y: (s.y + BAT.y) / 2, z: 13 }), X(s), Y({ x: s.x, y: s.y })); else ctx.lineTo(X(s), Y({ x: s.x, y: s.y }));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function paintPlay(p, q, r, k, plan, d) {
    const us = !d || d.battingUs !== false, batKit = kitOf(d && d.battingTeam, us, d && d.format), fieldKit = kitOf(d && d.bowlingTeam, !us, d && d.format);
    const batShirt = batKit.shirt, batCap = batKit.cap, fieldShirt = fieldKit.shirt, fieldCap = fieldKit.cap, ball = plan ? ballAt(plan, p) : null;
    const fielders = plan ? plan.fielders : idleField || (idleField = planBall({ format: "t20", over: 0, type: "run", runs: 0 }, prng(3)).fielders);
    const first = plan && plan.segs[0], items = [], done = plan && q >= plan.revealQ, wicket = plan && plan.kind === "wicket";
    const up = [[-2, -9], [2, -9]], ready = [[-1.8, -3], [1.8, -3]], wings = [[-4.2, -5.4], [4.2, -5.4]];
    // Seconds since the result was known: drives celebrations until the next ball starts.
    const ct = !current || !current.shown ? 0 : reduced() ? 1.4 : (clock() - current.revealAt) / 1000, feat = current && current.feat;
    const hop = (i) => (reduced() ? 0 : Math.abs(Math.sin(ct * 9 + i)) * 2.2), clap = Math.sin(ct * 26) > 0 ? [[-1.6, -5], [1.6, -5]] : [[-0.3, -5], [0.3, -5]];
    const HUDDLE = { x: -15, y: 6 }, join = (f, i, n) => {
      const goal = { x: HUDDLE.x + Math.cos((i / n) * 6.28) * 6, y: HUDDLE.y + Math.sin((i / n) * 6.28) * 6 }, t = clamp((ct * 42) / Math.max(1, dist(f, goal)));
      return { at: { x: lerp(f.x, goal.x, t), y: lerp(f.y, goal.y, t), z: t >= 1 ? hop(i) : 0 }, run: t < 1 ? ct : 0 };
    };
    fielders.forEach((f, i) => {
      let at = { x: f.x, y: f.y }, o = { shirt: fieldShirt, cap: fieldCap, arms: ready };
      if (plan && q > 0 && first) {
        if (i === plan.chaser) {
          const t = clamp(q / first.dur), goal = plan.kind === "six" || plan.kind === "four" ? { x: first.to.x * 0.86, y: first.to.y * 0.86 } : first.to;
          at = { x: lerp(f.x, goal.x, t), y: lerp(f.y, goal.y, t) };
          if (t < 1 && dist(f, goal) > 3) o.run = p * 1.4;
          if (plan.kind === "four" && t > 0.85) o.dive = first.to.x > 0 ? 1.1 : -1.1;
          if (plan.catchBy === i) o.arms = up;
        } else at = { x: lerp(f.x, first.to.x, 0.05 * q), y: lerp(f.y, first.to.y, 0.05 * q) };
        if (wicket && ct > 0) {
          const j = join(at, i, 11);
          at = j.at; o.run = j.run; o.dive = 0; o.arms = up;
        } else if (feat && ct > 0) o.arms = clap;
      }
      items.push([at.y, () => man(at, o)]);
    });
    // Bowler: long hard run for pace, a few steps for spin.
    const from = plan ? plan.runFrom : { x: 4, y: 30 }, t = plan ? clamp(p / r) : 0, follow = clamp((p - r) / 0.25);
    const bowlerAt = { x: lerp(from.x, 2.6, t), y: lerp(from.y, 16, t) - (plan ? follow * 5 : 0) }, wheelArm = plan && p > r * 0.6 && p < k ? -Math.PI / 2 - (1 - clamp((p - r * 0.6) / (r * 0.5))) * 4 : null;
    let bowlerRun = plan && t < 1 ? p * 1.6 : 0, bowlerArms = null;
    if (wicket && ct > 0) { const j = join(bowlerAt, 10, 11); Object.assign(bowlerAt, j.at); bowlerRun = j.run; bowlerArms = j.run && plan.how !== "run out" ? wings : up; }
    items.push([bowlerAt.y, () => man(bowlerAt, { shirt: fieldShirt, cap: fieldCap, run: bowlerRun, arms: bowlerArms ? bowlerArms : wheelArm != null ? [[Math.cos(wheelArm) * 3.6, -5.2 + Math.sin(wheelArm) * 3.6], [-1.8, -4]] : (wicket && done && plan.how !== "run out") || (plan && plan.catchBy === "bowler" && q > 0.1) ? up : ready })]);
    // Batters and their running.
    const total = plan ? plan.batterRuns : 0, ran = total ? clamp((q - 0.06) / (plan.how === "run out" ? plan.stumpsQ - 0.06 : 0.82)) * total : 0, leg = Math.floor(ran), part = ran - leg, pos = leg % 2 ? 1 - part : part;
    const moving = total > 0 && ran < total && q > 0.06, swingT = plan ? clamp((p - k + 0.07) / 0.14) : 0;
    const a = { x: lerp(-1.6, -3.4, moving ? 1 : 0), y: lerp(BAT.y, 16, pos) }, b = { x: 3.6, y: lerp(15, BAT.y, pos) };
    const big = plan && (plan.kind === "six" || plan.kind === "four"), blade = plan && plan.kind === "block" ? 1.3 : lerp(-2.4, big ? -0.9 + 6.28 : 0.3, 1 - Math.pow(1 - swingT, 2));
    const cheer = feat && ct > 0;
    if (cheer) {
      // Bat up, a jump for a hundred, and the partner runs over.
      const t = clamp((ct - 0.25) * 1.6);
      if (feat === "hundred") a.z = hop(0);
      b.x = lerp(b.x, a.x + 5, t); b.y = lerp(b.y, a.y + 1, t);
    } else if (wicket && ct > 0) { const t = clamp(ct / 3); a.x = lerp(a.x, 30, t); a.y = lerp(a.y, a.y + 14, t); }
    const wave = -1.57 + Math.sin(ct * 9) * 0.35, walk = wicket && ct > 0 && !reduced() ? ct * 0.5 : 0;
    items.push([a.y, () => man(a, { shirt: batShirt, cap: batCap, legs: "#fffdf6", run: moving ? p * 1.6 : walk, arms: cheer ? up : null, bat: cheer ? wave : wicket && ct > 0 ? 1.4 : moving ? 0.5 : p < k - 0.07 || !plan ? 1.7 : blade })]);
    items.push([b.y, () => man(b, { shirt: batShirt, cap: batCap, legs: "#fffdf6", run: moving ? p * 1.6 : cheer && ct > 0.25 && ct < 0.88 ? ct : 0, arms: cheer && ct > 0.88 ? up : null, bat: cheer && ct > 0.88 ? -1.2 : 0.6 })]);
    // The umpire signals once the result is known.
    const sig = !done ? null : plan.noBall ? [[-3.6, -5.2], [1, -2.8]] : { six: up, four: [[-3.6, -5 + Math.sin(p * 40)], [1, -3]], wide: [[-3.8, -5.2], [3.8, -5.2]], wicket: [[0.8, -10], [-1, -2.8]] }[plan.kind];
    items.push([24, () => man({ x: -5, y: 24 }, { shirt: "#26352f", cap: "#fffdf6", legs: "#26352f", arms: sig || [[-1, -2.8], [1, -2.8]] })]);
    const smash = (at) => (plan && plan.stumpsAt === at && q > plan.stumpsQ ? clamp((q - plan.stumpsQ) / 0.4) : 0);
    items.push([STRIKE.y, () => stumps(STRIKE, smash(STRIKE))], [BOWL_END.y, () => stumps(BOWL_END, smash(BOWL_END))]);
    if (ball) items.push([ball.y + 0.1, () => paintBall(ball, plan, p, k)]);
    items.sort((m, n) => m[0] - n[0]).forEach((i) => i[1]());
    if (reduced() && plan && plan.hit) {
      ctx.strokeStyle = "#fffdf6"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(BAT), Y(BAT)); ctx.lineTo(X(first.to), Y({ x: first.to.x, y: first.to.y })); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function paintBall(ball, plan, p, k) {
    const size = Math.max(2.2, K * 0.95) * (1 + ball.z / 26), hitting = p > k;
    if (!reduced() && p < 1) {
      ctx.lineCap = "round";
      for (let i = 6; i > 0; i--) {
        const t = ballAt(plan, p - i * (hitting ? 0.014 : plan.spin ? 0.022 : 0.01));
        if (!t) continue;
        ctx.globalAlpha = (0.5 * (7 - i)) / 7; ctx.fillStyle = plan.kind === "six" && hitting ? "#f2c230" : "#fffdf6";
        ctx.beginPath(); ctx.arc(X(t), Y(t), size * (plan.spin && !hitting ? 0.35 : 0.8 - i * 0.07), 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    shadow(ball, 1.1 + ball.z / 30, 0.45);
    ctx.fillStyle = current && current.d.format === "tests" ? "#a8231c" : "#fff"; ctx.strokeStyle = "#5a1410"; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(X(ball), Y(ball), size, 0, 7); ctx.fill(); ctx.stroke();
  }
  function paintParticles() {
    for (const s of particles) { ctx.globalAlpha = clamp(s.life * 2); ctx.fillStyle = s.c; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.fillRect(-s.s / 2, -s.s / 4, s.s, s.s / 2); ctx.restore(); }
    ctx.globalAlpha = 1;
  }
  function confetti(x, y, count, power) {
    if (reduced()) return;
    for (let i = 0; i < count && particles.length < 170; i++) {
      const a = rnd() * Math.PI * 2, v = (0.3 + rnd()) * power;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.6, a: rnd() * 6, s: 4 + rnd() * 5, life: 0.7 + rnd() * 0.7, c: pick(["#f2c230", "#fffdf6", "#f2c230", "#5fc48d"], rnd) });
    }
  }

  function wake() { if (!raf) { prevFrame = clock(); raf = root.requestAnimationFrame(frame); } }
  function frame() {
    raf = 0;
    const now = clock(), dt = Math.min(0.05, (now - prevFrame) / 1000), c = current;
    prevFrame = now;
    let target = { x: 0, y: 0, z: 1 };
    if (c && !c.done) {
      const p = clamp((now - c.t0) / c.dur), k = c.plan.split[1], q = (p - k) / (1 - k);
      if (p >= k && !c.struck) { c.struck = true; if (c.plan.hit) sound.play("bat", c.plan.runs); }
      if (c.plan.stumpsAt && q >= c.plan.stumpsQ && !c.smashed) { c.smashed = true; sound.play("stumps"); }
      if (q >= c.plan.revealQ) reveal(c);
      if (p >= TAIL) c.done = true;

    }
    if (c && c.zoom > 1 && now < c.t0 + c.dur + 500) {
      const p = clamp((now - c.t0) / c.dur), k = c.plan.split[1], ball = ballAt(c.plan, p);
      if (ball && p > k && (c.plan.kind === "wicket" || c.plan.kind === "six")) {
        const z = c.plan.kind === "six" ? 1 + (c.zoom - 1) * 0.35 : c.zoom, lim = (v, half) => clamp(v, -half * (1 - 1 / z), half * (1 - 1 / z));
        const at = c.plan.stumpsAt && p > k ? c.plan.stumpsAt : ball;
        target = { x: lim(at.x, W / 2 / K), y: lim(at.y + (CY - H / 2) / K / TILT, H / 2 / K / TILT), z };
      }
    }
    // The last ball gets its moment before the result appears.
    if (pendingResult && (!c || (c.done && now > c.t0 + c.dur + 700 / (c.d.speed || 1)))) flushResult();
    const ease = 1 - Math.exp(-dt * 9);
    cam.x = lerp(cam.x, target.x, ease); cam.y = lerp(cam.y, target.y, ease); cam.z = lerp(cam.z, target.z, ease);
    if (target.z === 1 && cam.z < 1.004) cam = { x: 0, y: 0, z: 1 };
    excite = Math.max(0, excite - dt * 0.6); shake = Math.max(0, shake - dt * 2.6);
    particles = particles.filter((s) => { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt; s.a += dt * 7; return s.life > 0; });
    draw(now);
    const party = c && c.shown && c.party && !reduced() && now < c.revealAt + 2800;
    const zooming = c && c.zoom > 1 && now < c.t0 + c.dur + 520;
    if (!host.hidden && ((c && !c.done) || particles.length || excite > 0 || shake > 0 || cam.z > 1 || zooming || party || pendingResult)) wake();
  }

  /* ---------- Bursts ---------- */
  const CUP = '<svg viewBox="0 0 120 90" class="fx-cup" aria-hidden="true"><path d="M36 8h48v22c0 18-10 28-20 31v10h14v11H42V71h14V61C46 58 36 48 36 30z"/><path class="ear" d="M36 14H20c0 18 6 27 18 28M84 14h16c0 18-6 27-18 28"/></svg>';
  // One burst at a time. A small one never wipes out a big one that is still showing.
  const RANK = { champion: 9, won: 9, result: 9, hundred: 4, five: 4, wicket: 4, fifty: 3, six: 2, lastover: 2 };
  function burst(kind, title, sub, who, ms, stay) {
    const rank = RANK[kind] || 1, at = clock();
    if (rank < burst.rank && at < burst.until && ui.burst.firstChild) return;
    burst.rank = rank; burst.until = stay ? 0 : at + ms;
    const box = el("div", `fx-pop fx-${kind}`);
    if (kind === "champion") { const c = el("div", "fx-emblem"); c.innerHTML = CUP; box.append(c); }
    box.append(el("strong", "", title)); if (sub) box.append(el("span", "", sub));
    box.style.setProperty("--ms", `${ms}ms`);
    if (stay) box.classList.add("stay");
    ui.burst.replaceChildren(box); popUp(who, ms, stay);
    root.clearTimeout(burst.timer);
    if (!stay) burst.timer = root.setTimeout(() => { box.remove(); popUp([]); }, ms);
  }
  // The shared cartoon players jump up from the bottom of the ground.
  function popUp(who, ms, stay) {
    const cast = (who || []).filter(Boolean), whites = !!lastBall && lastBall.format === "tests";
    ui.pops.className = `fx-pops${cast.length > 1 ? " team" : ""}${stay ? " stay" : ""}`; ui.stage.classList.toggle("has-pop", cast.length > 0);
    if (!root.CricketAvatar || !cast.length) { ui.pops.replaceChildren(); return; }
    ui.pops.style.setProperty("--ms", `${ms}ms`);
    ui.pops.innerHTML = cast.map((p) => `<div class="fx-hero">${root.CricketAvatar.cartoon(p, { mood: "cheer", whites })}</div>`).join("");
  }
  function celebrate(c) {
    const { d, plan, info } = c, m = info.moments, has = (x) => m.includes(x), s = d.speed === 4 ? 0.5 : d.speed === 2 ? 0.75 : 1, long = Math.max(0.7, s);
    const b = d.batter || {}, chase = has("lastover") ? `Last over: ${info.need} to win` : has("lastball") ? `Last ball: ${info.need} to win` : "";
    const batter = [playerOf(b.name)], bowler = [playerOf((d.bowler || {}).name)], fielder = [playerOf(d.fielder) || bowler[0]];
    const from = d.runs === 6 ? "Reached with a six!" : d.runs === 4 ? "Reached with a four!" : `${b.balls} balls`;
    if (has("wicket")) {
      const how = { caught: d.fielder ? `Caught ${surname(d.fielder)}` : "Caught", bowled: "Bowled", lbw: "LBW", "run out": "Run out", out: "Gone" }[plan.how];
      if (has("five")) burst("five", "Five wickets!", surname(d.bowler.name), bowler, 2900 * long);
      else burst("wicket", "Out!", chase || `${how} · ${surname(b.name)} ${b.runs || 0}`, plan.how === "caught" || plan.how === "run out" ? fielder : bowler, 1900 * s);
      if (plan.how === "caught") sound.play("catch");
      sound.play("wicket"); sound.buzz([60, 40, 120]); excite = 0.9; shake = d.speed === 4 || reduced() ? 0 : 0.6; confetti(W / 2, H * 0.4, has("five") ? 60 : 14, 190);
    } else if (has("hundred")) { burst("hundred", b.runs >= 200 ? `${Math.floor(b.runs / 100) * 100} up!` : "Hundred!", `${surname(b.name)} · ${from}`, batter, 3200 * long); sound.play("six"); sound.buzz([80, 50, 80, 50, 160]); excite = 1.3; confetti(W / 2, H * 0.45, 110, 300); }
    else if (has("fifty")) { burst("fifty", "Fifty!", `${surname(b.name)} · ${from}`, batter, 2600 * long); sound.play(has("six") ? "six" : "four"); sound.buzz([50, 40, 80]); excite = 0.9; confetti(W / 2, H * 0.45, 45, 230); }
    else if (has("six")) {
      const at = ballAt(plan, plan.split[1] + plan.revealQ * (1 - plan.split[1]));
      burst("six", "Six!", plan.noBall ? "Off a no-ball!" : chase, batter, 1800 * s); sound.play("six"); sound.buzz([40, 30, 40, 30, 120]); excite = 1.25; shake = d.speed === 4 || reduced() ? 0 : 0.9;
      confetti(clamp(X(at), 20, W - 20), clamp(Y(at), 20, H - 20), d.speed === 4 ? 30 : 75, 260);
    } else if (has("four")) { burst("four", "Four!", chase || (plan.noBall ? "Off a no-ball!" : ""), batter, 1250 * s); sound.play("four"); sound.buzz(45); excite = 0.6; }
    else if (has("freehit")) burst("freehit", "Free hit!", "", null, 1400 * s);
    else if (chase) { burst("lastover", has("lastball") ? "Last ball" : "Last over", `${info.need} to win`, null, 1700 * s); excite = 0.7; }
  }
  function reveal(c) {
    if (c.shown) return;
    c.shown = true; c.revealAt = clock();
    const m = c.info.moments;
    c.feat = m.includes("hundred") ? "hundred" : m.includes("fifty") ? "fifty" : null; c.party = !!c.feat || c.plan.kind === "wicket";
    if (c.plan.wheel) { (wheels[c.key] ||= []).push(c.plan.wheel); showLegend(); }
    celebrate(c);
    say(c.text, c.info.moments.length > 0);
    release("shown");
  }
  function say(text, loud) {
    ui.talk.textContent = text; ui.talk.classList.toggle("loud", !!loud);
    if (loud) ui.live.textContent = text;
  }
  function showLegend() {
    ui.legend.hidden = !wheelOpen;
    if (!wheelOpen) return;
    const list = wheels[wheelKey] || [], count = (n) => list.filter((s) => s.runs === n).length;
    ui.legend.textContent = wheelKey ? `${surname(wheelKey.slice(2))}: ${plural(list.length, "scoring shot")}, ${plural(count(4), "four")}, ${count(6)} ${count(6) === 1 ? "six" : "sixes"}` : "No shots yet";
  }

  function release(stage) { waiting[stage].splice(0).forEach((fn) => fn()); }
  // Runs fn once the ball has landed ("shown") or the result is up ("done"), so the page never gives it away early.
  // Returns true if it has to wait.
  function after(stage, fn) {
    const wait = stage === "done" ? !!pendingResult : !!current && !current.shown;
    if (wait) waiting[stage] = [fn]; else fn();
    return wait;
  }
  function flushResult() { const r = pendingResult; pendingResult = null; if (r) showResult(r); release("done"); }

  /* ---------- Events ---------- */
  // A new ball, a hidden tab or a result ends the current ball at once. There is only ever one ball: no queue.
  function finish() {
    if (!current || current.done) return;
    current.t0 = -1e9; current.done = true;
    reveal(current);
  }
  function onBall(d) {
    if (!d || !mount()) return;
    const now = clock(), gap = now - lastAt;
    finish(); if (pendingResult) flushResult();
    if (d.format !== scene) { scene = d.format; if (W) paintGround(); }
    const info = track(d);
    if (info.fresh) { wheels = {}; talk = createCommentator(rnd); }
    const key = `${d.innings}:${(d.batter || {}).name || ""}`, plan = planBall(d, rnd);
    seen = true; lastBall = d; lastAt = now; wheelKey = key; visibility();
    if (d.live === false) {
      if (plan.wheel) (wheels[key] ||= []).push(plan.wheel);
      current = null; clearBurst(); ui.tag.hidden = true; showLegend();
      const text = `${d.battingTeam} are ${d.score} for ${d.wickets} after ${d.ball > 5 ? d.over + 1 : `${d.over}.${d.ball}`} overs.`;
      if (ui.talk.textContent !== text) say(text);
      if (!raf) raf = root.requestAnimationFrame(frame);
      return;
    }
    if (ui.burst.firstChild && ui.burst.firstChild.classList.contains("stay")) clearBurst();
    const dur = durationFor(d.speed, gap), slow = gap > 2000 / (d.speed || 1);
    current = { d, plan, info, key, dur, t0: now, text: talk.line(d, plan, info), shown: false, done: false, struck: false, smashed: false, zoom: d.speed === 4 || reduced() ? 1 : slow ? 1.9 : d.speed === 2 ? 1.3 : 1.6 };
    // The short version skips the run-up.
    if (d.speed === 4) plan.split = [0.02, 0.26];
    ui.tag.hidden = !d.freeHit || d.type === "Nb"; showLegend();
    if (reduced() || doc.hidden) { finish(); draw(now); } else wake();
  }
  function clearBurst() { root.clearTimeout(burst.timer); burst.rank = 0; ui.burst.replaceChildren(); popUp([]); }
  function onResult(r) {
    if (!r || !mount()) return;
    pendingResult = r;
    if (current && !current.done && !reduced() && !doc.hidden) wake(); else flushResult();
  }
  function showResult(r) {
    finish(); seen = true; visibility(); ui.tag.hidden = true;
    if (wheelOpen) ui.wheel.click();
    const draws = /^(draw|tie)/i.test(r.winner || ""), close = closeness(r, lastBall);
    const squad = draws || !options.squad ? [] : (options.squad(r.winner) || []).slice(0, 3);
    burst(r.champion ? "champion" : r.won ? "won" : "result", r.champion ? "Champions!" : draws ? (/^tie/i.test(r.winner) ? "It's a tie!" : "Match drawn") : `${r.winner} win!`, close === "thriller" ? "What a finish!" : "", squad, 2600, true);
    say(resultLine(r, lastBall, rnd), true);
    if (r.won || r.champion) {
      excite = 2.2; confetti(W * 0.2, H * 0.5, 80, 330); confetti(W * 0.8, H * 0.5, 80, 330); sound.play("win"); sound.buzz([80, 60, 80, 60, 240]);
    } else if (close === "thriller") { excite = 1; sound.play("wicket"); }
    lastAt = -1e9; wake();
  }
  // Hidden unless a match is on. The game marks that with body.match-active.
  function visibility() {
    if (!mount()) return;
    const active = doc.body.classList.contains("match-active");
    if (active) sawActive = true;
    const show = active || (seen && !sawActive);
    if (host.hidden === !show) return;
    host.hidden = !show;
    if (show) { size(); draw(clock()); } else { finish(); flushResult(); clearBurst(); current = null; lastBall = null; idleField = null; wheels = {}; wheelKey = null; ui.talk.textContent = OPENING; }
  }
  function start() {
    if (!mount()) return;
    visibility();
    new root.MutationObserver(visibility).observe(doc.body, { attributes: true, attributeFilter: ["class"] });
  }
  root.addEventListener("cricket:ball", (e) => onBall(e.detail));
  root.addEventListener("cricket:result", (e) => onResult(e.detail));
  root.addEventListener("pointerdown", () => sound.wake(), { passive: true });
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) { finish(); if (pendingResult) flushResult(); } else if (ui) { wake(); } });
  root.MatchFX = { ...api, after, pending: () => !!pendingResult, waiting: () => !!current && !current.shown, backdrop, setup(o) { const was = options.ground?.key; options = o || {}; if (o && o.format && (o.format !== scene || o.ground?.key !== was)) { scene = o.format; if (W) { paintGround(); draw(clock()); } } }, setReduced(v) { reducedOverride = v; }, state: () => ({ active: !!current && !current.done, revealed: !!current && current.shown, particles: particles.length, running: !!raf, dur: current && current.dur }) };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})(typeof window !== "undefined" ? window : null);
