/*
 * Ball-by-ball rules for the T20, ODI and Test games. No page or storage access.
 * The model follows SA20 XI (batting, bowling, power, economy, phase, pitch and
 * plans), with its own numbers per format. SA20 keeps its own copy on purpose:
 * the leaderboard server replays Daily seasons and must match it exactly.
 */
(function (root) {
  'use strict';
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // risk = wicket chance per ball; other rows = chance of that many runs, by phase.
  // Tuned until simulated matches gave the same share of every kind of ball, at each stage, as real ones between these eight
  // countries since 2015 (tests/tools/cricket-ratings/fit.js).
  const FORMATS = {
    t20: { overs: 20, quota: 24, wide: [0.0333, 0.0324, 0.048], noBall: [0.004, 0.003, 0.0069], skill: 1.1, settle: 14,
      risk: [0.0272, 0.0442, 0.0641], six: [0.0397, 0.0549, 0.0811], four: [0.1168, 0.0906, 0.123], three: [0.0071, 0.003, 0.0041], two: [0.0537, 0.0769, 0.1141], single: [0.3396, 0.489, 0.4723] },
    odi: { overs: 50, quota: 60, wide: [0.0277, 0.0189, 0.0333], noBall: [0.0022, 0.0016, 0.0036], skill: 1.3, settle: 24,
      risk: [0.0224, 0.0199, 0.0401], six: [0.0143, 0.0154, 0.0412], four: [0.12, 0.0673, 0.0916], three: [0.0097, 0.0046, 0.0042], two: [0.0425, 0.0523, 0.0868], single: [0.1995, 0.3838, 0.4571] },
    tests: { overs: 0, quota: Infinity, wide: [0.0022, 0.0022, 0.0022], noBall: [0.0051, 0.0051, 0.0051], skill: 1.7, settle: 40,
      risk: [0.0144, 0.0144, 0.0144], six: [0.0055, 0.0055, 0.0055], four: [0.0714, 0.0714, 0.0714], three: [0.0093, 0.0093, 0.0093], two: [0.0377, 0.0377, 0.0377], single: [0.1664, 0.1664, 0.1664] },
  };
  // Each plan is [boundary multiplier, single multiplier, wicket multiplier].
  // tests/cricket-balance.test.js checks that no plan wins in every situation.
  const PLANS = {
    t20: {
      bat: { balanced: [1, 1, 1], attack: [1.55, 0.95, 1.55], defend: [0.6, 1.04, 0.6] },
      bowl: { balanced: [1, 1, 1], pressure: [1.2, 0.95, 1.36], contain: [0.86, 1, 0.74] },
    },
    odi: {
      bat: { balanced: [1, 1, 1], attack: [1.65, 1, 1.5], defend: [0.62, 1.04, 0.64] },
      bowl: { balanced: [1, 1, 1], pressure: [1.32, 1, 1.32], contain: [0.78, 0.97, 0.76] },
    },
    tests: {
      bat: { balanced: [1, 1, 1], attack: [1.6, 1.1, 1.45], defend: [0.5, 0.85, 0.7] },
      bowl: { balanced: [1, 1, 1], pressure: [1.4, 1.1, 1.27], contain: [0.68, 0.8, 0.8] },
    },
  };
  // T20 by phase (powerplay, middle, death): [fours, singles, wickets, sixes] in place of the base plan.
  const T20_PHASES = [
    { bat: { attack: [1.65, 0.95, 1.45, 1.65], defend: [0.62, 1.04, 0.62, 0.6] }, bowl: { pressure: [1.25, 0.95, 1.5, 1.1], contain: [0.82, 1.02, 0.76, 0.82] } },
    { bat: { attack: [1.4, 0.95, 1.65, 1.4], defend: [0.68, 1.14, 0.55, 0.6] }, bowl: { pressure: [1.2, 0.95, 1.36, 1.2], contain: [0.86, 1, 0.76, 0.86] } },
    { bat: { attack: [1.6, 0.95, 1.35, 1.75], defend: [0.62, 1.04, 0.65, 0.6] }, bowl: { pressure: [1, 0.95, 1.45, 1.4], contain: [0.88, 1.06, 0.85, 0.82] } },
  ];
  // How well a bowler lands yorkers: from -1 (badly) to 1 (very well).
  const yorker = (p) => clamp(((p?.bwl ?? 60) - 85) / 10 + ((p?.phase?.[2]?.[1] || 0) >= 0.008 ? 0.35 : 0), -1, 1);
  function t20Plan(side, plan, phase, faced, bowler) {
    let m = T20_PHASES[phase][side][plan];
    if (!m) return [1, 1, 1, 1];
    // A batter who is not set takes a big risk swinging at the death.
    if (phase === 2 && plan === 'attack' && faced < FORMATS.t20.settle) m = [m[0] * 0.85, m[1], m[2] * 1.4, m[3] * 0.85];
    if (phase === 2 && plan === 'contain') { const cut = 0.28 * yorker(bowler); m = [m[0] - cut, m[1], m[2], m[3] - cut]; }
    return m;
  }
  const PITCHES = [
    { key: 'flat', label: 'Flat pitch', note: 'Good for batting.', edge: 0.06, pace: 0, spin: 0, bat: true },
    { key: 'even', label: 'Even pitch', note: 'Something for everyone.', edge: 0, pace: 0, spin: 0, bat: true },
    { key: 'green', label: 'Green pitch', note: 'Helps fast bowlers.', edge: -0.01, pace: 0.07, spin: -0.04, bat: false },
    { key: 'dry', label: 'Dry pitch', note: 'Helps spinners.', edge: -0.01, pace: -0.03, spin: 0.08, bat: true },
  ];
  // Batters settling in, from ball-by-ball records: each batter compared with themselves at the same stage of the innings.
  // [balls faced, scoring speed, chance of getting out], as logarithms (0.1 is about 10% more), joined by straight lines.
  const SETTLE = {
    t20: [[1, -0.318, -0.306], [4, -0.074, -0.06], [7.5, 0.041, 0.043], [12, 0.083, 0.048], [17, 0.08, 0.038], [24.5, 0.081, 0.079], [37, 0.13, 0.182], [52, 0.11, 0.189]],
    odi: [[1, -0.423, -0.174], [4, -0.198, -0.074], [7.5, -0.073, -0.023], [12, -0.002, -0.014], [17, 0.038, -0.03], [24.5, 0.055, -0.017], [37, 0.041, -0.005], [52, 0.063, 0.014], [74.5, 0.123, 0.116], [104.5, 0.148, 0.21], [144.5, 0.157, 0.323]],
    tests: [[1, -0.29, 0.182], [4, -0.157, 0.141], [7.5, -0.083, 0.136], [12, -0.036, 0.092], [17, -0.017, 0.004], [24.5, -0.014, 0.039], [37, 0.005, 0.01], [52, 0.002, -0.03], [74.5, 0.021, -0.083], [104.5, 0.036, -0.083], [144.5, 0.068, -0.066], [195, 0.118, -0.064]],
  };
  // Balls a new batter needs to reach their normal speed (in Tests, their normal safety).
  const SET_AFTER = { t20: 10, odi: 15, tests: 30 };
  // The records are of top-seven batters. The game's innings have a whole tail of new batters, so this keeps the total scores level.
  const LEVEL = { t20: [0.012, 0], odi: [0.025, -0.02], tests: [0.03, -0.09] };
  function settling(format, faced) {
    const c = SETTLE[format], i = c.findIndex((k) => k[0] >= faced), [run, out] = LEVEL[format];
    if (i < 1) { const k = i ? c[c.length - 1] : c[0]; return { run: run + k[1], out: out + k[2] }; }
    const [a, b] = [c[i - 1], c[i]], w = (faced - a[0]) / (b[0] - a[0]);
    return { run: run + a[1] + (b[1] - a[1]) * w, out: out + a[2] + (b[2] - a[2]) * w };
  }
  // Tests: the pitch wears. By innings, [scoring speed, chance of getting out] as logarithms, from Tests since 2015,
  // compared with the first two innings and batters in the same places.
  const WEAR = { spin: [[0.038, -0.041], [-0.039, 0.037], [0.028, 0.212], [-0.09, 0.324]], pace: [[0.011, -0.019], [-0.012, 0.02], [-0.002, 0.119], [-0.045, 0.133]] };
  const wear = (format, bowler, innings) => (format === 'tests' && WEAR[isSpin(bowler) ? 'spin' : 'pace'][innings]) || [0, 0];
  // A real ground (grounds.js) carries its own effects: [scoring speed, chance of getting out] for spin and for pace.
  const terrain = (pitch, bowler) => pitch?.by?.[isSpin(bowler) ? 'spin' : 'pace'] || [0, 0];
  const isSpin = (p) => /spin/i.test(p?.style || '');
  const bowlingKind = (p) => { const s = (p?.style || '').toLowerCase(); return /orthodox/.test(s) ? 'orth' : /wrist/.test(s) ? 'wrist' : /leg/.test(s) ? 'leg' : /spin/.test(s) ? 'off' : /^left/.test(s) ? 'l' : 'r'; };
  // How this batter's hand and own record change things against this bowler, from real ball-by-ball records.
  // run: scoring speed, out: chance of getting out. Both are logarithms: 0.1 is about 10% more.
  function matchup(format, batter, bowler) {
    if (!batter || !bowler) return { run: 0, out: 0 };
    const hand = root.CricketPlayers?.hands?.[format]?.[bowlingKind(bowler)]?.[batter.hand] || [0, 0], own = batter.vs || [0, 0, 0, 0], k = isSpin(bowler) ? 0 : 1;
    return { run: hand[0] + own[k], out: hand[1] + own[k + 2] };
  }
  // The same for a bowler against the batters at the crease: above 0 is good for the bowler.
  function suits(format, bowler, batters) {
    const list = (batters || []).filter(Boolean);
    return list.length ? list.reduce((n, b) => { const m = matchup(format, b, bowler); return n - m.run + m.out * (format === 'tests' ? 1 : 0.5); }, 0) / list.length : 0;
  }
  const canBowl = (p) => p?.role === 'BWL' || p?.role === 'AR';
  const phaseOf = (format, over) => format === 't20' ? (over < 6 ? 0 : over < 16 ? 1 : 2) : format === 'odi' ? (over < 10 ? 0 : over < 40 ? 1 : 2) : 1;

  // One step of a small seeded generator: returns the next state and a value in [0, 1).
  function next(seed) {
    const state = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return { state, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }

  function odds(format, { batter, bowler, phase, batPlan, bowlPlan, faced = 0, pitch, target = false, innings }) {
    const f = FORMATS[format], t20 = format === 't20';
    const bp = t20 ? t20Plan('bat', batPlan, phase, faced, bowler) : PLANS[format].bat[batPlan] || PLANS[format].bat.balanced;
    const wp = t20 ? t20Plan('bowl', bowlPlan, phase, faced, bowler) : PLANS[format].bowl[bowlPlan] || PLANS[format].bowl.balanced;
    const bat = batter?.bat ?? 60, bwl = bowler?.bwl ?? 60, power = batter?.power ?? 60;
    const phases = format === 'tests' ? 0 : (batter?.phase?.[phase]?.[0] || 0) - (bowler?.phase?.[phase]?.[1] || 0);
    const surface = pitch ? pitch.edge - (isSpin(bowler) ? pitch.spin : pitch.pace) : 0;
    const edge = clamp((bat - 82) * 0.007 - (bwl - 82) * 0.007 + phases + surface - (target ? 0.01 : 0), -0.6, 0.4);
    const hitting = (power - 78) * (format === 'tests' ? 0.006 : 0.014);
    let six = f.six[phase] * Math.exp(1.8 * edge + hitting * 1.3) * (bp[3] ?? bp[0]) * (wp[3] ?? wp[0]);
    let four = f.four[phase] * Math.exp(1.1 * edge + hitting * 0.35) * bp[0] * wp[0];
    let two = f.two[phase], single = f.single[phase] * Math.exp(0.35 * edge) * bp[1] * wp[1], three = f.three[phase];
    const match = matchup(format, batter, bowler), set = settling(format, faced), worn = wear(format, bowler, innings), here = terrain(pitch, bowler), run = match.run + set.run + worn[0] + here[0], faster = Math.exp(1.25 * run);
    six *= faster; four *= faster; single *= Math.exp(0.55 * run);
    const scale = Math.min(1, 0.95 / (six + four + two + single + three));
    six *= scale; four *= scale; two *= scale; single *= scale; three *= scale;
    return { risk: clamp(f.risk[phase] * Math.exp(match.out + set.out + worn[1] + here[1] - f.skill * edge) * bp[2] * wp[2], 0.004, 0.3), six, four, three, two, single, edge };
  }

  // Plays one delivery. `rnd` returns numbers in [0, 1).
  function deliver(format, situation, rnd) {
    const f = FORMATS[format], extra = rnd(), wide = f.wide[situation.phase ?? 1], noBall = f.noBall[situation.phase ?? 1];
    if (extra < wide) return { type: 'Wd', runs: 1 };
    if (extra < wide + noBall) return { type: 'Nb', runs: 1 };
    const o = odds(format, situation);
    if (rnd() < o.risk * (situation.freeHit ? 0.08 : 1)) {
      const pick = rnd(), how = situation.freeHit ? 'run out' : pick < 0.58 ? 'caught' : pick < 0.79 ? 'bowled' : pick < 0.94 ? 'lbw' : 'run out';
      const others = (situation.fielders || []).filter((p) => p.id !== situation.bowler?.id);
      return { type: 'W', runs: 0, how, fielder: how === 'caught' && others.length ? others[Math.floor(rnd() * others.length)] : null };
    }
    const v = rnd();
    let mark = o.six; if (v < mark) return { type: 'run', runs: 6 };
    mark += o.four; if (v < mark) return { type: 'run', runs: 4 };
    mark += o.three; if (v < mark) return { type: 'run', runs: 3 };
    mark += o.two; if (v < mark) return { type: 'run', runs: 2 };
    mark += o.single; return { type: 'run', runs: v < mark ? 1 : 0 };
  }

  // Can the remaining overs still be bowled legally if `selected` bowls this one?
  function canFinish(used, selected, oversLeft, quota) {
    const left = used.map((b, i) => Math.floor((quota - b - (i === selected ? 6 : 0)) / 6));
    let previous = selected;
    for (let over = 0; over < oversLeft; over++) {
      let best = -1;
      for (let i = 0; i < left.length; i++) if (i !== previous && left[i] > 0 && (best < 0 || left[i] > left[best])) best = i;
      if (best < 0) return false;
      left[best]--; previous = best;
    }
    return true;
  }
  // bowlers: players; ballsOf(id): balls bowled so far this innings.
  function legalBowlers(format, bowlers, ballsOf, lastId, over) {
    const f = FORMATS[format], used = bowlers.map((p) => ballsOf(p.id));
    const free = bowlers.filter((p, i) => p.id !== lastId && used[i] < f.quota);
    if (f.quota === Infinity) return free.length ? free : bowlers;
    const legal = free.filter((p) => canFinish(used, bowlers.indexOf(p), f.overs - over - 1, f.quota));
    return legal.length ? legal : free.length ? free : bowlers;
  }
  // T20: keep two overs each of the saved bowlers for overs 17 to 20. Only ever narrows the legal list.
  function holdBack(legal, all, ballsOf, over, saved) {
    const quota = FORMATS.t20.quota, held = (p) => saved.includes(p.id), left = (p) => quota - ballsOf(p.id);
    if (over >= 16) {
      const mine = legal.filter(held), most = Math.max(...mine.map(left));
      return mine.length ? mine.filter((p) => left(p) === most) : legal;
    }
    const open = legal.filter((p) => !held(p) || left(p) > 12), used = all.map((p) => ballsOf(p.id) + (held(p) ? 12 : 0));
    const safe = open.filter((p) => canFinish(used, all.findIndex((x) => x.id === p.id), 15 - over, quota));
    return safe.length ? safe : open.length ? open : legal;
  }
  // saved: optional ids of two bowlers held for the death (T20), with all: every bowler in the side.
  // batters: the two at the crease, so the captain can pick a good match-up.
  function chooseBowler(format, legal, ballsOf, over, pitch, rnd, saved, all, batters, innings) {
    if (format === 't20' && saved?.length) legal = holdBack(legal, all || legal, ballsOf, over, saved);
    const phase = phaseOf(format, over);
    let best = null, top = -Infinity;
    for (const p of legal) {
      const spin = isSpin(p), opening = format === 'tests' && over < 12;
      let value = p.bwl + rnd() * 10 - ballsOf(p.id) * (format === 't20' ? 0.14 : format === 'odi' ? 0.12 : 0.1);
      value += (p.phase?.[phase]?.[1] || 0) * 90 + (pitch ? (spin ? pitch.spin : pitch.pace) * 90 : 0);
      const worn = wear(format, p, innings), here = terrain(pitch, p);
      value += (suits(format, p, batters) + worn[1] - worn[0] + here[1] - here[0]) * 100;
      if (spin && (phase === 0 || opening)) value -= 12;
      // Save a death specialist's overs for the end.
      if (phase === 1 && p.phase?.[2]?.[1] && ballsOf(p.id) >= FORMATS[format].quota / 2) value -= 14;
      if (value > top) { top = value; best = p; }
    }
    return best;
  }

  // What a sensible captain does with the bat in this situation.
  function t20Batting({ runs, wickets, balls, target, faced = 0 }) {
    const left = Math.max(1, 120 - balls), rate = target ? (target - runs) * 6 / left : null, phase = phaseOf('t20', Math.floor(balls / 6));
    if (rate !== null && rate > 10.5) return 'attack';
    if (rate !== null && rate < 5.2) return 'defend';
    if (phase === 0) return wickets < 2 ? 'attack' : 'balanced';
    if (phase === 1) return wickets >= 6 ? 'defend' : 'balanced';
    return faced >= FORMATS.t20.settle || wickets < 5 || left <= 12 ? 'attack' : 'balanced';
  }
  function autoBatting(format, state) {
    if (format === 't20') return t20Batting(state);
    const { runs, wickets, balls, target, ballsLeftInMatch } = state;
    if (format === 'tests') {
      if (!target) return 'balanced';
      const rate = (target - runs) * 6 / Math.max(1, ballsLeftInMatch);
      // With the win out of reach, bat for the draw.
      return rate > 4.6 || target - runs > 32 * (10 - wickets) ? 'defend' : 'balanced';
    }
    const left = Math.max(1, FORMATS[format].overs * 6 - balls);
    if (target) {
      const rate = (target - runs) * 6 / left, par = 6.3;
      return rate > par ? 'attack' : rate < par * 0.55 ? 'defend' : 'balanced';
    }
    return left <= 60 && wickets < 8 ? 'attack' : 'balanced';
  }
  function t20Bowling({ runs, wickets, balls, target, bowler }) {
    const phase = phaseOf('t20', Math.floor(balls / 6));
    if (target && wickets < 8 && (target - runs) * 6 / Math.max(1, 120 - balls) < 7) return 'pressure';
    if (phase === 0) return wickets < 3 ? 'pressure' : 'balanced';
    return phase === 2 && yorker(bowler) > 0.2 ? 'contain' : 'balanced';
  }
  function autoBowling(format, state) {
    if (format === 't20') return t20Bowling(state);
    const { runs, wickets, balls, target } = state;
    if (format === 'tests' || !target) return 'balanced';
    const left = Math.max(1, FORMATS[format].overs * 6 - balls), rate = (target - runs) * 6 / left, par = 6.3;
    return rate < par * 0.8 && wickets < 8 ? 'pressure' : 'balanced';
  }
  // Tests: time lost to weather, and declarations. Both fitted to real Tests since 2010 (weather.py and declare.py).
  // The chance of a wet day by country. A dry day has about 88 overs; a wet one loses a share of it.
  const WET = { Australia: 0.053, England: 0.156, India: 0.031, 'New Zealand': 0.106, Pakistan: 0.116, 'South Africa': 0.096, 'Sri Lanka': 0.15, 'West Indies': 0.145 };
  // Returns the number of balls bowled by the end of each of the five days.
  function testDays(country, rnd) {
    const ends = [];
    for (let day = 0, total = 0; day < 5; day++) {
      let overs = Math.min(90, 88 + 5 * (rnd() + rnd() + rnd() + rnd() + rnd() + rnd() - 3) * Math.SQRT2);
      if (rnd() < (WET[country] ?? 0.1)) overs *= 1 - rnd() ** 0.8;
      total += Math.max(day ? 0 : 1, Math.round(overs)) * 6;
      ends.push(total);
    }
    return ends;
  }
  // The chance that a real captain declares at the end of this over. `lead` is after this innings so far; `left` is overs left.
  function declares(innings, { score, lead, left, wickets }) {
    if (wickets >= 10 || left <= 0 || innings > 2) return 0;
    const z = innings === 0 ? -11.02 + 1.72 * score / 100 - 1.18 * left / 100 + 0.343 * wickets
      : innings === 1 ? -6.79 + 1.13 * lead / 100 - 1.31 * left / 100 + 0.361 * wickets
        : lead < 60 ? -99 : -7.72 + 1.53 * Math.min(lead, 600) / 100 - 1.98 * left / 100 - 0.11 * Math.min(6, lead / Math.max(left, 15)) + 0.232 * wickets;
    return 1 / (1 + Math.exp(-z));
  }
  root.CricketEngine = Object.freeze({ FORMATS, PLANS, T20_PHASES, PITCHES, next, odds, deliver, legalBowlers, chooseBowler, autoBatting, autoBowling, phaseOf, isSpin, canBowl, matchup, suits, settling, SET_AFTER, wear, terrain, testDays, declares });
})(typeof globalThis !== 'undefined' ? globalThis : this);
