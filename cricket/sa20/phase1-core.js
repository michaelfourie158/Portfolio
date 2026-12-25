/*
 * SA20 XI Phase 1 — shared, deterministic game rules.
 * No DOM, network or storage access. Loaded in the browser before game.js
 * and imported by the Pages Function so ranked replays use identical rules.
 */
(function (root) {
  'use strict';

  const ENGINE = 4;
  const CONFIG = Object.freeze({
    engine: ENGINE,
    // Daily challenges before this date keep their original engine and rules.
    dailyEngine4: true,
    dailyEngine4From: '2026-12-18',
    dailyVersion: 2,
    dailyRatingCap: 762,
    dailySixTarget: 22,
    rerolls: 2,
    offerAttempts: 72,
    restartTries: 3,
    cooldownRounds: 3,
    selection: Object.freeze({ window: 4, jitter: 1.35, competingGap: 4 }),
    hardRules: Object.freeze({ size: 11, overseas: 4, keeper: 1, bowlingOptions: 5 }),
    tierBands: Object.freeze([
      { key: 'icon', label: 'Icon', min: 88 },
      { key: 'elite', label: 'Elite', min: 83 },
      { key: 'star', label: 'Star', min: 78 },
      { key: 'proven', label: 'Proven', min: 72 },
      { key: 'squad', label: 'Squad', min: 65 },
      { key: 'prospect', label: 'Prospect', min: -Infinity },
    ]),
    tierWeights: Object.freeze({ icon: 1, elite: 2, star: 4, proven: 6, squad: 8, prospect: 5, unrated: 1 }),
    openTemplates: Object.freeze([
      { key: 'balanced', label: 'Balanced', weight: 35, targets: [0.76, 0.69, 0.81, 0.72, 0.78] },
      { key: 'specialist', label: 'Specialist', weight: 25, targets: [0.62, 0.82, 0.70, 0.77, 0.67], specialist: true },
      { key: 'tradeoff', label: 'Difficult trade-off', weight: 20, targets: [0.93, 0.76, 0.88, 0.82, 0.73], tradeoff: true },
      { key: 'surprise', label: 'Surprise', weight: 10, targets: [0.48, 0.90, 0.58, 0.80, 0.68], surprise: true },
      { key: 'premium', label: 'Premium', weight: 5, targets: [0.90, 0.97, 0.86, 0.94, 0.91], premium: true },
      { key: 'underdog', label: 'Underdog', weight: 5, targets: [0.45, 0.55, 0.40, 0.60, 0.48], underdog: true },
    ]),
    practiceThemes: Object.freeze(['marquee', 'open', 'local', 'open', 'specialists', 'wildcard', 'open', 'gems', 'open', 'tough', 'final']),
    wildcardWeights: Object.freeze({ local: 15, overseas: 15, power: 16, hunters: 16, hidden: 13, noration: 13, mystery: 12 }),
  });

  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mix(seed, label, a, b, c) {
    let h = (seed ^ 0x9e3779b9) >>> 0;
    for (let i = 0; i < label.length; i++) h = Math.imul(h ^ label.charCodeAt(i), 16777619) >>> 0;
    for (const value of [a, b, c]) h = Math.imul(h ^ ((Number(value) || 0) + 0x9e3779b9), 2654435761) >>> 0;
    return h;
  }

  function shuffle(array, random) {
    const out = array.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // The display stream is separate from the offer stream. It never reads a rating.
  function displayOrder(hand, seed, round, rerolls) {
    return shuffle(hand, rng(mix(seed, 'display', round, rerolls, 0x51ed)));
  }

  function tierOf(player) {
    if (!player || !player.games) return CONFIG.tierBands.find((t) => t.key === 'unrated') || { key: 'unrated', label: 'Unrated', min: null };
    for (const band of CONFIG.tierBands) if (player.ov >= band.min) return band;
    return CONFIG.tierBands[CONFIG.tierBands.length - 1];
  }

  const lower = (text) => String(text || '').toLowerCase();
  const rated = (p) => Number.isFinite(p?.ov) && p.games > 0;
  const rating = (p) => (rated(p) ? p.ov : null);
  const isSpin = (p) => /spin|break|orthodox/.test(lower(p.style));
  const isPace = (p) => !!p.style && !isSpin(p);
  const isBattingRole = (p) => p.role === 'BAT' || p.role === 'WK' || (p.role === 'AR' && !p.regular);
  const canBowl = (p) => p.role === 'BWL' || (p.role === 'AR' && !!p.regular);
  const isPremium = (p) => rated(p) && p.ov >= 83;
  const skills = (p) => [p.bat, p.bwl, p.power, p.eco].filter(Number.isFinite);
  const bestSkill = (p) => skills(p).length ? Math.max(...skills(p)) : 0;
  const skillGap = (p) => rated(p) && skills(p).length ? Math.max(...skills(p)) - p.ov : 0;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const round4 = (n) => Math.round(n * 10000) / 10000;

  function quantile(values, q) {
    if (!values.length) return 68;
    const sorted = values.slice().sort((a, b) => a - b);
    return sorted[clamp(Math.round(q * (sorted.length - 1)), 0, sorted.length - 1)];
  }

  function weightedPick(items, weightOf, random) {
    const total = items.reduce((sum, item) => sum + Math.max(0, weightOf(item)), 0);
    if (!(total > 0)) return null;
    let ticket = random() * total;
    for (const item of items) {
      ticket -= Math.max(0, weightOf(item));
      if (ticket < 0) return item;
    }
    return items[items.length - 1];
  }

  function stat(picked, pool) {
    let foreign = 0, keeper = 0, bowlers = 0, premium = 0, total = 0, allRated = true;
    for (const p of picked) {
      if (!p.local) foreign++;
      if (p.role === 'WK') keeper++;
      if (canBowl(p)) bowlers++;
      if (isPremium(p)) premium++;
      if (rated(p)) total += p.ov; else allRated = false;
    }
    return { foreign, keeper, bowlers, premium, total, allRated };
  }

  function normaliseRules(options = {}) {
    return {
      allLocal: !!options.allLocal,
      ratedOnly: !!options.ratedOnly,
      ratingCap: Number.isFinite(options.ratingCap) ? options.ratingCap : null,
      premiumMin: Math.max(0, Number(options.premiumMin) || 0),
      noRerolls: !!options.noRerolls,
    };
  }

  // This is the single eligibility authority for engine 4. Engine 2/3 browser
  // code keeps its historic predicate untouched.
  // `roster` is the XI indexed by slot (0..10) with null/undefined for empty
  // slots. Callers that use the returned indices (picker, server replay) must
  // pass that positional lineup. Callers that only check whether any pick is
  // legal may pass the compact picked list: it leaves the same number of open
  // entries, which is all they read.
  function slotsFor(pool, roster, player, options) {
    const rules = normaliseRules(options);
    const byId = pool.byId || (pool.byId = new Map(pool.map((p) => [p.id, p])));
    const picked = roster.map((p) => (typeof p === 'number' ? byId.get(p) : p)).filter(Boolean);
    if (!player || player.mystery || picked.some((p) => p.id === player.id)) return [];
    const trial = [...picked, player];
    if (trial.length > CONFIG.hardRules.size) return [];
    if (trial.filter((p) => !p.local).length > CONFIG.hardRules.overseas) return [];
    if (rules.allLocal && !player.local) return [];
    if (rules.ratedOnly && (!player.games || !Number.isFinite(player.ov))) return [];
    if (rules.ratingCap !== null && trial.some((p) => !rated(p))) return [];
    const counts = stat(trial, pool);
    if (rules.ratingCap !== null && counts.total > rules.ratingCap) return [];
    const remaining = CONFIG.hardRules.size - trial.length;
    const need = Number(counts.keeper < CONFIG.hardRules.keeper) + Math.max(0, CONFIG.hardRules.bowlingOptions - counts.bowlers);
    if (need > remaining) return [];
    const open = Array.from({ length: CONFIG.hardRules.size }, (_, i) => i).filter((i) => !roster[i]);
    return open;
  }

  /*
   * Exact bounded feasibility after a tentative selection. Players are grouped
   * into at most 16 role/nationality/premium categories; a small dynamic
   * program checks that the remaining slots can cover every hard need and,
   * when needed, the minimum rating cost fits under the cap. No 5-card
   * combination enumeration is involved.
   */
  function completionPossible(pool, pickedInput, options, excludeIds = []) {
    const rules = normaliseRules(options);
    const picked = pickedInput.map((p) => (typeof p === 'number' ? pool.find((x) => x.id === p) : p));
    if (picked.some((p) => !p) || new Set(picked.map((p) => p.id)).size !== picked.length || picked.length > 11) return false;
    const counts = stat(picked, pool);
    if (counts.foreign > CONFIG.hardRules.overseas) return false;
    if (rules.allLocal && picked.some((p) => !p.local)) return false;
    if (rules.ratedOnly && picked.some((p) => !rated(p))) return false;
    if (rules.ratingCap !== null && (picked.some((p) => !rated(p)) || counts.total > rules.ratingCap)) return false;
    const pickedIds = new Set(picked.map((p) => p.id));
    const blocked = new Set([...pickedIds, ...excludeIds]);
    const needed = 11 - picked.length;
    if (needed === 0) return counts.keeper >= 1 && counts.bowlers >= 5 && counts.premium >= rules.premiumMin;
    const groups = new Map();
    for (const p of pool) {
      if (blocked.has(p.id)) continue;
      if (rules.allLocal && !p.local) continue;
      if (rules.ratedOnly && !rated(p)) continue;
      if (rules.ratingCap !== null && !rated(p)) continue;
      const premium = rules.premiumMin > 0 || rules.ratedOnly;
      const key = `${p.local ? 'L' : 'F'}|${p.role === 'WK' ? 'W' : 'N'}|${canBowl(p) ? 'B' : 'M'}|${isPremium(p) ? 'E' : 'S'}`;
      if (!groups.has(key)) groups.set(key, { local: !!p.local, wk: p.role === 'WK', bowl: canBowl(p), prem: isPremium(p), costs: [] });
      groups.get(key).costs.push(rules.ratingCap !== null ? p.ov : 0);
    }
    const cappedPremTarget = rules.premiumMin;
    if (rules.ratingCap === null) {
      // Most draws have no price cap. A depth-first count search returns on
      // the first feasible composition and avoids expanding every count tuple.
      const categories = Array.from(groups.values(), (g) => ({ ...g, count: g.costs.length })).sort((a, b) => Number(b.local) - Number(a.local));
      const suffix = Array(categories.length + 1).fill(0);
      for (let i = categories.length - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + categories[i].count;
      const needWk = counts.keeper ? 0 : 1, needBowl = Math.max(0, 5 - counts.bowlers), needPrem = Math.max(0, cappedPremTarget - counts.premium);
      const foreignRoom = CONFIG.hardRules.overseas - counts.foreign;
      const failed = new Set();
      const search = (i, used, wk, bowl, foreign, prem) => {
        if (used === needed) return wk >= needWk && bowl >= needBowl && prem >= needPrem;
        if (i === categories.length || used + suffix[i] < needed) return false;
        const key = ((((i * 12 + used) * 2 + wk) * 6 + bowl) * 5 + foreign) * 3 + Math.min(2, prem);
        if (failed.has(key)) return false;
        const g = categories[i];
        for (let k = Math.min(g.count, needed - used); k >= 0; k--) {
          if (!g.local && k > foreignRoom - foreign) continue;
          if (search(i + 1, used + k, Math.min(needWk, wk + (g.wk ? k : 0)), Math.min(needBowl, bowl + (g.bowl ? k : 0)),
            foreign + (g.local ? 0 : k), Math.min(needPrem, prem + (g.prem ? k : 0)))) return true;
        }
        failed.add(key);
        return false;
      };
      return search(0, 0, counts.keeper ? 1 : 0, Math.min(needBowl, counts.bowlers), counts.foreign, Math.min(needPrem, counts.premium));
    }
    const initialKey = `0|${counts.keeper ? 1 : 0}|${Math.min(5, counts.bowlers)}|${counts.foreign}|${Math.min(cappedPremTarget, counts.premium)}`;
    let dp = new Map([[initialKey, rules.ratingCap !== null ? counts.total : 0]]);
    for (const group of groups.values()) {
      group.costs.sort((a, b) => a - b);
      const prefix = [0];
      for (const cost of group.costs) prefix.push(prefix[prefix.length - 1] + cost);
      const next = new Map();
      for (const [key, cost] of dp) {
        const [used, wk, bowl, foreign, prem] = key.split('|').map(Number);
        for (let k = 0; k <= Math.min(group.costs.length, needed - used); k++) {
          const u = used + k, f = foreign + (group.local ? 0 : k);
          if (f > CONFIG.hardRules.overseas) continue;
          const w = Math.min(1, wk + (group.wk ? k : 0));
          const b = Math.min(5, bowl + (group.bowl ? k : 0));
          const e = Math.min(cappedPremTarget, prem + (group.prem ? k : 0));
          const nk = `${u}|${w}|${b}|${f}|${e}`;
          const nc = cost + prefix[k];
          if (rules.ratingCap !== null && nc > rules.ratingCap) continue;
          const old = next.get(nk);
          if (old === undefined || nc < old) next.set(nk, nc);
        }
      }
      dp = next;
      if (!dp.size) return false;
    }
    for (const key of dp.keys()) {
      const [used, wk, bowl, , prem] = key.split('|').map(Number);
      if (used === needed && wk >= 1 && bowl >= 5 && prem >= cappedPremTarget) return true;
    }
    return false;
  }

  function themeInfo(key) {
    const themes = {
      marquee: { key, label: 'Marquee signing', icon: '★', short: 'Five desirable players across the roles. Your first pick captains unless you change it.', changes: 'Five in-form options; at least three roles when the pool allows.' },
      open: { key, label: 'Open round', icon: '◇', short: 'A seeded weighted draw. Ratings, roles and needs all matter.', changes: 'Balanced, Specialist, Surprise, Premium and other draw shapes.' },
      local: { key, label: 'Local heroes', icon: 'SA', short: 'South African talent only: domestic, emerging and established profiles.', changes: 'Only SA-eligible players appear this round.' },
      specialists: { key, label: 'Specialists', icon: '◆', short: 'Contrasting skills: finishing, new-ball pace, spin control, death bowling and anchoring.', changes: 'Players with a clearly measured speciality.' },
      wildcard: { key, label: 'Wildcard', icon: '✦', short: 'One special event changes this round. Read its rule before picking.', changes: 'The event below applies; held rerolls preserve the same event.' },
      gems: { key, label: 'Hidden gems', icon: '◈', short: 'Modest overall ratings with an outstanding measured skill.', changes: 'Overall is not the headline: find the exceptional skill.' },
      tough: { key, label: 'Tough choices', icon: '⚖', short: 'Raw quality competes with unresolved squad needs.', changes: 'Trade-offs between rating and the roles you still need.' },
      final: { key, label: 'Final signing', icon: '✓', short: 'Outstanding needs first. No guaranteed superstar.', changes: 'Only players who can complete a legal XI are offered.' },
    };
    return themes[key] || themes.open;
  }

  function practiceTheme(round) {
    return CONFIG.practiceThemes[clamp(round - 1, 0, 10)] || 'open';
  }

  function templateByKey(key) {
    return CONFIG.openTemplates.find((t) => t.key === key);
  }

  function targetRatings(template, candidates) {
    const values = candidates.filter(rated).map((p) => p.ov);
    const source = values.length ? values : [68];
    return template.targets.map((q) => quantile(source, q));
  }

  function specialityTags(p) {
    if (!rated(p) || !p.games || p.games < 8) return [];
    const tags = [];
    if (isBattingRole(p) && p.power >= 75 && p.bat >= 65) tags.push('finisher');
    if (isBattingRole(p) && p.bat >= 73) tags.push('anchor');
    if (canBowl(p) && isPace(p) && p.bwl >= 71) tags.push('new-ball');
    if (canBowl(p) && isSpin(p) && p.bwl >= 67) tags.push('spin');
    if (canBowl(p) && p.bwl >= 71 && p.eco >= 67) tags.push('death');
    if (!tags.length && rated(p) && skillGap(p) >= 5) tags.push('specialist');
    return tags;
  }

  function gemLevel(p) {
    if (!rated(p) || p.games < 8 || p.ov > 79) return 0;
    const peak = bestSkill(p), gap = peak - p.ov;
    if (p.ov <= 77 && (gap >= 7 || (peak >= 82 && gap >= 4))) return 2;
    if (p.ov <= 79 && gap >= 4) return 1;
    return 0;
  }

  function wildcardInfo(key) {
    return {
      local: { key, label: 'Home-grown showcase', rule: 'Every card in this round is SA-eligible.', tone: 'local' },
      overseas: { key, label: 'Import showcase', rule: 'Every card in this round is overseas.', tone: 'overseas' },
      power: { key, label: 'Power hitters', rule: 'Only measured power >= 78.', tone: 'power' },
      hunters: { key, label: 'Wicket hunters', rule: 'Only bowling options with a measured bowling rating >= 72.', tone: 'bowling' },
      hidden: { key, label: 'Blackout round', rule: 'Ratings and rating-derived clues are hidden for this pick.', tone: 'hidden' },
      noration: { key, label: 'No-reroll premium', rule: 'Only Star-or-better players; rerolls are unavailable this round.', tone: 'premium' },
      mystery: { key, label: 'Mystery signing', rule: 'One card hides its identity until you reveal it. The draw is already fixed and saved.', tone: 'mystery' },
    }[key] || { key: 'local', label: 'Wildcard', rule: '' };
  }

  function immediateCandidates(pool, picked, rules, filter) {
    const byId = pool.byId || (pool.byId = new Map(pool.map((p) => [p.id, p])));
    const roster = picked.map((p) => (typeof p === 'number' ? byId.get(p) : p)).filter(Boolean);
    const pickedIds = new Set(roster.map((p) => p.id));
    return pool.filter((p) => !pickedIds.has(p.id) && (!filter || filter(p)) && slotsFor(pool, roster, p, rules).length > 0);
  }

  function context(request, rules) {
    const byId = request.pool.byId || (request.pool.byId = new Map(request.pool.map((p) => [p.id, p])));
    const picked = request.picked.map((id) => byId.get(id)).filter(Boolean);
    const state = request.state || {};
    return {
      pool: request.pool, picked, byId, rules,
      seed: request.seed >>> 0, round: request.round, rerollIndex: request.rerollIndex || 0,
      discarded: new Set(request.discarded || []), cooldowns: state.cooldowns || {}, seen: state.seen || {},
      held: request.held || null, finish: new Map(),
    };
  }

  function isCooling(p, ctx) {
    return (ctx.cooldowns[p.id] || 0) >= ctx.round;
  }

  function filterForTheme(theme, event, ctx, level = 0) {
    const rules = ctx.rules;
    const standard = (p) => !ctx.discarded.has(p.id);
    const base = (p) => standard(p) && slotsFor(ctx.pool, ctx.picked, p, rules).length > 0;
    if (theme === 'local') return (p) => base(p) && p.local;
    if (theme === 'marquee') return (p) => base(p) && rated(p) && p.ov >= (level >= 2 ? 72 : 76);
    if (theme === 'specialists') return (p) => base(p) && specialityTags(p).length > 0;
    if (theme === 'gems') return (p) => base(p) && gemLevel(p) >= (level >= 2 ? 1 : 2);
    if (theme === 'wildcard' && event) {
      if (event === 'local') return (p) => base(p) && p.local;
      if (event === 'overseas') return (p) => base(p) && !p.local;
      if (event === 'power') return (p) => base(p) && rated(p) && p.games >= 8 && p.power >= (level >= 2 ? 74 : 78);
      if (event === 'hunters') return (p) => base(p) && canBowl(p) && rated(p) && p.bwl >= (level >= 2 ? 68 : 72);
      if (event === 'noration') return (p) => base(p) && rated(p) && p.ov >= (level >= 2 ? 75 : 78);
    }
    return base;
  }

  function templateMetrics(cards, ctx, template) {
    const ratedCards = cards.filter(rated);
    const ovs = ratedCards.map((p) => p.ov).sort((a, b) => b - a);
    const best = ovs.length ? ovs[0] : 0;
    const counts = stat(ctx.picked, ctx.pool);
    const needWk = counts.keeper < 1;
    const needBowl = counts.bowlers < 5;
    const roleDiversity = new Set(cards.map((p) => p.role)).size;
    const newRoles = cards.filter((p) => !ctx.picked.some((x) => x.role === p.role)).length;
    let needCoverage = 0;
    if (needWk && cards.some((p) => p.role === 'WK')) needCoverage++;
    if (needBowl && cards.some(canBowl)) needCoverage++;
    const relevant = (p) => rated(p) || p.games > 0;
    const competitive = cards.filter((p) => {
      if (!rated(p)) return false;
      if (best - p.ov <= CONFIG.selection.competingGap) return true;
      if (needWk && p.role === 'WK' && relevant(p) && p.bat >= 65) return true;
      if (needBowl && canBowl(p) && relevant(p) && p.bwl >= 68) return true;
      return !ctx.picked.some((x) => x.role === p.role) && Math.max(p.bat || 0, p.bwl || 0, p.power || 0) >= 69;
    }).length;
    const targets = targetRatings(template, cards.filter(rated).length ? cards.filter(rated) : ctx.pool.filter(rated)).slice().sort((a, b) => a - b);
    const sortedAsc = ovs.slice().sort((a, b) => a - b);
    const n = Math.min(targets.length, sortedAsc.length);
    const deviation = n ? sortedAsc.slice(0, n).reduce((sum, value, i) => sum + Math.abs(value - targets[i]), 0) / n : 0;
    const special = cards.filter((p) => specialityTags(p).length).length;
    const peakGap = ratedCards.length ? ratedCards.reduce((sum, p) => sum + skillGap(p), 0) / ratedCards.length : 0;
    const seenPremium = cards.filter((p) => ctx.seen[p.id] && isPremium(p)).length;
    return {
      cards: cards.length, rated: ratedCards.length, best, lowest: ovs.length ? ovs[ovs.length - 1] : 0,
      spread: ovs.length ? best - (ovs[ovs.length - 1] || 0) : 0, deviation,
      roleDiversity, newRoles, competitive, needCoverage, needWk, needBowl, special, peakGap,
      hasLocal: cards.some((p) => p.local), hasForeign: cards.some((p) => !p.local),
      seenPremium, unrated: cards.length - ratedCards.length,
    };
  }

  function acceptsTemplate(template, m, ctx, level) {
    if (level >= 3) return true;
    if (m.rated < Math.min(4, m.cards) && template.key !== 'underdog') return level >= 2;
    if (m.cards === 5 && m.roleDiversity < (level >= 2 ? 2 : 3)) return false;
    if (m.competitive < (level >= 2 ? 1 : 2)) return false;
    if (template.key === 'balanced') return m.deviation <= (level ? 4.6 : 3.2) && m.spread >= (level ? 0 : 2);
    if (template.key === 'specialist') return m.deviation <= (level ? 4.5 : 3.5) && (m.special >= (level ? 2 : 3) || m.peakGap >= (level ? 3 : 5.5));
    if (template.key === 'tradeoff') return m.deviation <= (level ? 4.8 : 4) && m.spread >= (level ? 3 : 5);
    if (template.key === 'surprise') return m.deviation <= (level ? 5.2 : 4.8) && m.spread >= (level ? 4 : 7);
    if (template.key === 'premium') return m.deviation <= (level ? 4 : 3) && m.unrated === 0;
    if (template.key === 'underdog') return m.deviation <= (level ? 4 : 3.2) && m.best <= (level ? 82 : 77);
    return true;
  }

  function themeAccepts(theme, m, ctx, template, level) {
    if (theme === 'marquee') return m.roleDiversity >= (level >= 2 ? 2 : level ? 3 : 4) && m.rated === 5;
    if (theme === 'specialists') return m.special >= (level >= 2 ? 3 : level ? 4 : 5);
    if (theme === 'tough') return !(m.needWk || m.needBowl) || m.needCoverage > 0 || level >= 3;
    return true;
  }

  function setQuality(cards, m, ctx, template, theme) {
    return -m.deviation * 1.15 + m.roleDiversity * 0.85 + Math.min(4, m.competitive) * 1.1 +
      m.spread * 0.06 + m.needCoverage * 1.15 + (m.hasLocal && m.hasForeign ? 0.8 : 0) +
      (template.specialist ? Math.min(8, m.peakGap) * 0.25 : 0) - m.seenPremium * 2.2 +
      (theme === 'marquee' ? m.best * 0.035 : 0) + (theme === 'gems' ? m.special * 0.2 : 0);
  }

  function sampleSet(base, template, ctx, heldCards, count, level, attempt, progress, targetOffset = 0, totalTarget = 5) {
    const cards = heldCards.slice();
    const used = new Set(cards.map((p) => p.id));
    const targets = targetRatings(template, base);
    const random = rng(mix(ctx.seed, 'sample', ctx.round, ctx.rerollIndex, attempt * 131 + level * 17 + progress));
    const counts = stat(ctx.picked, ctx.pool);
    while (cards.length < totalTarget && count-- > 0) {
      if (!base.some((p) => !used.has(p.id))) return null;
      const target = targets[clamp(cards.length + targetOffset, 0, targets.length - 1)];
      const roles = new Set(cards.map((p) => p.role));
      const scored = [];
      for (const p of base) {
        if (used.has(p.id)) continue;
        let cost = (rated(p) ? Math.abs(p.ov - target) : 2.4) + random() * CONFIG.selection.jitter;
        if (roles.has(p.role)) cost += 0.7;
        if (counts.keeper < 1 && p.role === 'WK') cost -= 1.2;
        if (counts.bowlers < 5 && canBowl(p)) cost -= 0.55;
        if (ctx.seen[p.id]) cost += isPremium(p) ? 5 : 0.45;
        if (template.specialist) cost -= Math.min(6, skillGap(p)) * 0.14;
        scored.push({ p, cost });
      }
      scored.sort((a, b) => a.cost - b.cost || a.p.id - b.p.id);
      if (!scored.length) return null;
      const width = Math.max(1, Math.min(CONFIG.selection.window + level * 2, scored.length));
      const pick = scored[Math.min(width - 1, Math.floor(random() * width))].p;
      used.add(pick.id); cards.push(pick);
    }
    return cards.length === totalTarget ? cards : null;
  }

  function numberKey(cards) {
    return cards.map((p) => p.id).sort((a, b) => a - b).join(',');
  }

  function chooseTemplate(theme, event, ctx, level) {
    if (theme === 'marquee') return { key: 'marquee', label: 'Marquee', targets: [0.95, 0.87, 0.92, 0.83, 0.89], marquee: true };
    if (theme === 'local') {
      const choices = [templateByKey('balanced'), templateByKey('underdog'), templateByKey('surprise')];
      return weightedPick(choices, (t) => t.key === 'balanced' ? 5 : t.key === 'underdog' ? 3 : 2, rng(mix(ctx.seed, 'local-shape', ctx.round, ctx.rerollIndex, level))) || choices[0];
    }
    if (theme === 'specialists') return { key: 'specialists', label: 'Contrasting strengths', targets: [0.85, 0.65, 0.77, 0.70, 0.56], specialist: true, specialistsTheme: true };
    if (theme === 'gems') return { key: 'gems', label: 'Measured upside', targets: [0.48, 0.58, 0.52, 0.62, 0.42], gemsTheme: true };
    if (theme === 'tough') return templateByKey('tradeoff');
    if (theme === 'final') {
      const choices = [templateByKey('balanced'), templateByKey('underdog'), templateByKey('specialist')];
      return weightedPick(choices, (t) => t.key === 'balanced' ? 5 : 3, rng(mix(ctx.seed, 'final-shape', ctx.round, ctx.rerollIndex, level)));
    }
    if (theme === 'wildcard') {
      if (event === 'noration') return { key: 'premium-event', label: 'Premium event', targets: [0.93, 0.85, 0.90, 0.88, 0.82], eventOnly: true };
      return { key: 'event', label: 'Wildcard draw', targets: [0.76, 0.68, 0.82, 0.72, 0.78] };
    }
    return weightedPick(CONFIG.openTemplates, (t) => t.weight, rng(mix(ctx.seed, 'template', ctx.round, ctx.rerollIndex, 0x0a11))) || CONFIG.openTemplates[0];
  }

  function heldActual(request, ctx) {
    if (!request.held) return { cards: [], mystery: null, ids: new Set() };
    if (request.held.kind === 'mystery') {
      const info = request.held.mystery || ctx.mystery;
      const p = info && ctx.byId.get(info.playerId);
      return p ? { cards: [], mystery: info, mysteryPlayer: p, ids: new Set([p.id]) } : { cards: [], mystery: info, ids: new Set() };
    }
    const p = ctx.byId.get(request.held.id);
    return p ? { cards: [p], mystery: null, ids: new Set([p.id]) } : { cards: [], mystery: null, ids: new Set() };
  }

  function mysteryFor(pool, ctx, held) {
    // Every candidate is checked for an exact legal completion before its
    // weight contributes to the published probabilities.
    const available = (pool.byId ? pool : ctx.pool).filter((p) => !ctx.picked.some((x) => x.id === p.id) && !ctx.discarded.has(p.id) && !(ctx.seen[p.id] && p.games >= 30) &&
      completionPossible(ctx.pool, [...ctx.picked, p], ctx.rules, [...ctx.discarded]));
    if (!available.length) return null;
    const weights = available.map((p) => CONFIG.tierWeights[tierOf(p).key] || 1);
    const random = rng(mix(ctx.seed, 'mystery', ctx.round, ctx.rerollIndex, 0x6d79));
    const total = weights.reduce((a, b) => a + b, 0);
    let ticket = random() * total, chosen = available[available.length - 1];
    for (let i = 0; i < available.length; i++) { ticket -= weights[i]; if (ticket < 0) { chosen = available[i]; break; } }
    const byTier = new Map();
    available.forEach((p, i) => { const t = tierOf(p); byTier.set(t.key, (byTier.get(t.key) || 0) + weights[i]); });
    const probabilities = Array.from(byTier, ([key, weight]) => ({ key, label: key[0].toUpperCase() + key.slice(1), probability: round4(weight / total) }));
    const ovs = available.filter(rated).map((p) => p.ov);
    return {
      token: mix(ctx.seed, 'mystery-token', ctx.round, ctx.rerollIndex, 0x70ca) >>> 0,
      playerId: chosen.id, role: chosen.role, local: !!chosen.local, regular: !!chosen.regular,
      country: chosen.country, canBowl: canBowl(chosen), range: [Math.min(...ovs), Math.max(...ovs)],
      probabilities, poolSize: available.length, revealed: false,
    };
  }

  // Whether a legal XI is still possible after picking p. Remembered for the length of one offer, because many trial hands ask again.
  function canStillFinish(ctx, p) {
    const full = () => completionPossible(ctx.pool, [...ctx.picked, p], ctx.rules, [...ctx.discarded]);
    const kind = [ctx.picked.length, !!p.local, p.role === 'WK', canBowl(p), rated(p)].join();
    if (ctx.rules.ratingCap !== null && !ctx.rules.premiumMin && rated(p)) {
      // Under a cap only the cost matters: if one player fits, so does any cheaper one of the same kind.
      if (!ctx.finish.has(kind)) ctx.finish.set(kind, { fits: -Infinity, breaks: Infinity });
      const known = ctx.finish.get(kind);
      if (p.ov <= known.fits) return true;
      if (p.ov >= known.breaks) return false;
      const ok = full();
      if (ok) known.fits = p.ov; else known.breaks = p.ov;
      return ok;
    }
    // Otherwise two players of the same kind and rating always get the same answer.
    const key = kind + ',' + p.ov;
    if (!ctx.finish.has(key)) ctx.finish.set(key, full());
    return ctx.finish.get(key);
  }

  function produceRegular(request, theme, event, template, level, ctx, attempt) {
    const held = heldActual(request, ctx);
    const heldCount = held.cards.length + (held.mystery ? 1 : 0);
    if (heldCount > 1 || (request.held && heldCount === 0)) return null;
    // A kept mystery is already part of the XI for feasibility, role-need and
    // template scoring, even though its concrete player is not on the table.
    const workingCtx = held.mysteryPlayer ? { ...ctx, picked: [...ctx.picked, held.mysteryPlayer] } : ctx;
    const filter = filterForTheme(theme, event, workingCtx, level);
    let base = immediateCandidates(ctx.pool, workingCtx.picked, ctx.rules, filter);
    if (level === 0) base = base.filter((p) => !isCooling(p, ctx));
    if (level === 0) {
      const fresh = base.filter((p) => !(ctx.seen[p.id] && isPremium(p)));
      if (fresh.length >= 5 - heldCount) base = fresh;
    }
    base = base.filter((p) => !held.ids.has(p.id));
    // Under a rating cap, deal only from players who still leave a legal XI. Trying hands that break the cap used to fail every time late in a draft.
    if (ctx.rules.ratingCap !== null) base = base.filter((p) => canStillFinish(workingCtx, p));
    if (base.length < 5 - heldCount) return null;
    const rngSeeded = rng(mix(ctx.seed, 'set', ctx.round, ctx.rerollIndex, attempt * 977 + level * 131));
    let best = null;
    for (let i = 0; i < CONFIG.offerAttempts; i++) {
      // A fresh mystery reserves one place for the hidden player, leaving
      // four visible cards. If the mystery is already held only the four
      // ordinary replacements are sampled.
      const reserveMystery = event === 'mystery' && !held.mystery;
      const drawCount = 5 - heldCount - (reserveMystery ? 1 : 0);
      const totalTarget = held.cards.length + drawCount;
      const hand = sampleSet(base, template, workingCtx, held.cards, drawCount, level, attempt, i, held.mystery ? 1 : 0, totalTarget);
      if (!hand) continue;
      const m = templateMetrics(hand, workingCtx, template);
      if (!acceptsTemplate(template, m, workingCtx, level)) continue;
      if (!themeAccepts(theme, m, workingCtx, template, level)) continue;
      const quality = setQuality(hand, m, workingCtx, template, theme) + rngSeeded() * 2.5;
      if (!best || quality > best.quality) {
        // Only a hand that can still win the best-so-far slot pays for the
        // bounded completion check. Every exposed card is still verified.
        if (!hand.every((p) => canStillFinish(workingCtx, p))) continue;
        best = { hand, metrics: m, quality, attempts: i + 1 };
      }
    }
    if (!best) return null;
    let mystery = held.mystery || null;
    let mysteryPlayer = held.mysteryPlayer || null;
    if (event === 'mystery' && !held.mystery) {
      const mysteryCtx = { ...ctx, rerollIndex: ctx.rerollIndex };
      mystery = mysteryFor(ctx.pool, mysteryCtx, held);
      if (!mystery) return null;
      mysteryPlayer = ctx.byId.get(mystery.playerId);
      if (best.hand.some((p) => p.id === mysteryPlayer.id) || ctx.picked.some((p) => p.id === mysteryPlayer.id) || ctx.discarded.has(mysteryPlayer.id)) return null;
      // Mystery candidate must use the same round token as the offer and be legal.
      if (!completionPossible(ctx.pool, [...ctx.picked, mysteryPlayer], ctx.rules, [...ctx.discarded])) return null;
    }
    return { hand: best.hand, mystery, mysteryPlayer, metrics: best.metrics, attempts: best.attempts, template, heldMystery: held.mystery };
  }

  /*
   * When no varied hand exists (this happened late in capped Tuesday drafts,
   * and left the draft with nothing to pick), deal any players who still allow
   * a legal XI, mixing roles where possible. Discarded players return only if
   * nobody else fits.
   */
  function lastResort(ctx, theme, held) {
    if (held) return null;
    const discarded = [...ctx.discarded];
    const legal = (blocked) => immediateCandidates(ctx.pool, ctx.picked, ctx.rules, (p) => !blocked.includes(p.id) && completionPossible(ctx.pool, [...ctx.picked, p], ctx.rules, blocked));
    let left = legal(discarded);
    if (!left.length && discarded.length) left = legal([]);
    if (!left.length) return null;
    left = shuffle(left, rng(mix(ctx.seed, 'last-resort', ctx.round, ctx.rerollIndex)));
    const hand = [];
    while (hand.length < 5 && left.length) {
      const i = Math.max(0, left.findIndex((p) => !hand.some((x) => x.role === p.role)));
      hand.push(left.splice(i, 1)[0]);
    }
    const template = templateByKey('balanced');
    return { made: { hand, mystery: null, metrics: templateMetrics(hand, ctx, template), attempts: 1, template }, level: 4, template };
  }

  /*
   * Public pure offer entry point. All randomness is derived from explicit
   * inputs. It returns player IDs plus optional private mystery data; the
   * caller persists that data and renders only a redacted facade.
   */
  function offer(request) {
    const pool = request.pool;
    if (!Array.isArray(pool) || !pool.length) return { error: 'EMPTY_POOL', message: 'No players are available for this draw.' };
    if (!Number.isInteger(request.round) || request.round < 1 || request.round > 11) return { error: 'BAD_ROUND', message: 'The round is outside a valid draft.' };
    if (!Array.isArray(request.picked) || request.picked.length !== request.round - 1) return { error: 'BAD_STATE', message: 'The selected-player state does not match this round.' };
    const byId = pool.byId || (pool.byId = new Map(pool.map((p) => [p.id, p])));
    if (request.picked.some((id) => !byId.has(id))) return { error: 'BAD_STATE', message: 'A selected player is not in the pool.' };
    if (request.held && request.held.kind !== 'mystery' && !byId.has(request.held.id)) return { error: 'BAD_STATE', message: 'The held card is not a real player.' };
    const rules = normaliseRules(request.rules);
    if (request.picked.some((id) => !completionPossible(pool, request.picked.map((x) => byId.get(x)), rules))) {
      return { error: 'BAD_STATE', message: 'No legal completion remains from this state.' };
    }
    const ctx = context(request, rules);
    const theme = request.theme || practiceTheme(request.round);
    if (theme !== 'wildcard') {
      const events = [[null, null]];
      for (let level = 0; level < 4 && !events.result; level++) {
        const template = chooseTemplate(theme, null, ctx, level);
        for (let attempt = 0; attempt < 3 && !events.result; attempt++) {
          const made = produceRegular(request, theme, null, template, level, ctx, attempt);
          if (made) events.result = { made, level, template };
        }
      }
      if (!events.result) events.result = lastResort(ctx, theme, !!request.held);
      if (!events.result) return { error: 'NO_LEGAL_HAND', message: 'No five-card hand could be built without weakening a hard rule. Your draft was not changed.' };
      return finaliseOffer(request, ctx, theme, null, events.result, false);
    }
    // Wildcard event is stable for this round on rerolls; the caller passes
    // back the already selected event. Preview order is deterministic.
    let event = request.event || null;
    let made = null, chosenTemplate = null, levelUsed = 0;
    const ordered = (() => {
      const random = rng(mix(ctx.seed, 'wildcard-event', ctx.round, 0, 0x777));
      const remaining = Object.keys(CONFIG.wildcardWeights);
      const out = [];
      while (remaining.length) {
        const pick = weightedPick(remaining, (k) => CONFIG.wildcardWeights[k], random);
        out.push(pick);
        remaining.splice(remaining.indexOf(pick), 1);
      }
      return out;
    })();
    const candidates = event ? [event] : ordered;
    for (const key of candidates) {
      const ev = wildcardInfo(key);
      if (ev.tone === 'hidden') {
        // No hard new rule: offer a normal feasible hand and flag the round.
        for (let level = 0; level < 4 && !made; level++) {
          const template = chooseTemplate('wildcard', key, ctx, level);
          for (let attempt = 0; attempt < 3 && !made; attempt++) {
            const result = produceRegular(request, 'wildcard', null, template, level, ctx, attempt);
            if (result && !result.mystery) { made = result; chosenTemplate = template; levelUsed = level; }
          }
        }
      } else if (key === 'mystery') {
        for (let level = 0; level < 4 && !made; level++) {
          const template = chooseTemplate('wildcard', key, ctx, level);
          for (let attempt = 0; attempt < 3 && !made; attempt++) {
            const result = produceRegular(request, 'wildcard', key, template, level, ctx, attempt);
            if (result) { made = result; chosenTemplate = template; levelUsed = level; }
          }
        }
      } else {
        for (let level = 0; level < 4 && !made; level++) {
          const template = chooseTemplate('wildcard', key, ctx, level);
          for (let attempt = 0; attempt < 3 && !made; attempt++) {
            const result = produceRegular(request, 'wildcard', key, template, level, ctx, attempt);
            // Mystery data is only valid for the mystery event.
            if (result && key !== 'mystery') { made = { ...result, mystery: heldMysteryOnly(request), mysteryPlayer: null }; chosenTemplate = template; levelUsed = level; }
          }
        }
      }
      if (made) { event = key; break; }
    }
    if (!made) return { error: 'NO_LEGAL_HAND', message: 'No wildcard event has a legal fresh hand here. No credits were spent.' };
    return finaliseOffer(request, ctx, theme, event, { made, level: levelUsed, template: chosenTemplate }, true);
  }

  function heldMysteryOnly(request) {
    return request.held?.kind === 'mystery' ? request.held.mystery : null;
  }

  function finaliseOffer(request, ctx, theme, event, result, wildcard) {
    const { made } = result;
    let cards = made.hand.map((p) => ({ kind: 'player', id: p.id }));
    let mystery = made.mystery || null;
    if (mystery) cards.push({ kind: 'mystery', token: mystery.token });
    // The display stream encrypts nothing and reads no quality; its only job
    // is to make the visible row independent of generation order.
    const displaySeed = mix(ctx.seed, 'offer-display', ctx.round, ctx.rerollIndex, mystery ? mystery.token : 0);
    cards = shuffle(cards, rng(displaySeed));
    return {
      cards, mystery, theme, themeInfo: themeInfo(theme), event: wildcard ? (event ? wildcardInfo(event) : null) : null,
      template: made.template.label, templateKey: made.template.key,
      fallback: result.level >= 2 || made.hand.length < 5, relaxation: result.level, attempts: made.attempts,
      shortfall: cards.length < 5, metrics: made.metrics, hidden: event === 'hidden',
      validCandidates: cards.length,
      note: cards.length < 5 ? `Only ${cards.length} legal, fresh choices remain. Showing all of them without weakening a rule.` : '',
    };
  }

  function rerollInfo(request) {
    const pool = request.pool;
    if (!Array.isArray(pool) || !pool.length) return { full: false, hold: false, reason: 'No players are available.' };
    const rules = normaliseRules(request.rules);
    const byId = pool.byId || (pool.byId = new Map(pool.map((p) => [p.id, p])));
    const picked = request.picked.map((id) => byId.get(id)).filter(Boolean);
    const ctx = context({ ...request, pool, rules }, rules);
    const theme = request.theme || 'open';
    const event = request.event || null;
    const badEvent = theme === 'wildcard' && event === 'noration';
    const noReroll = rules.noRerolls || badEvent;
    const left = Number(request.left) || 0;
    const discarded = [...(request.discarded || [])];
    const freshFilter = filterForTheme(theme, event, ctx, 0);
    const count = (extraExclude) => immediateCandidates(pool, picked, rules, (p) => freshFilter(p) && !(extraExclude || []).includes(p.id) && !discarded.includes(p.id)).length;
    const need = 5 - (request.held ? 1 : 0);
    const fullAvailable = event === 'mystery' || theme === 'wildcard' ? true : count([]) >= 5;
    const holdAvailable = event === 'mystery' || theme === 'wildcard' ? true : count(request.held?.kind === 'mystery' ? [] : [request.held?.id]) >= need;
    const reason = noReroll ? 'This round does not allow rerolls.' : left < 1 ? 'No reroll credits remain.' : '';
    return {
      full: !reason && left >= 1 && fullAvailable,
      hold: !reason && left >= 2 && !!request.held && holdAvailable,
      reason: reason || (left < 2 && request.held ? 'Hold + Reroll costs both credits.' : ''),
      left, cost: request.held ? 2 : 1, noReroll,
    };
  }

  function draftEngineFor(mode, date, invite) {
    if (mode === 'daily') return CONFIG.dailyEngine4 && date >= CONFIG.dailyEngine4From ? ENGINE : 3;
    return invite?.engine ?? ENGINE;
  }

  /*
   * Daily is one dated, reproducible challenge per South African calendar day.
   * Rules are data, not UI dressing: every rule is enforced by the draft
   * engine and the ranked verifier uses the same definition. Dates before the
   * cutover remain engine 3 and are deliberately absent from this schedule.
   */
  const DAILY_THEMES = Object.freeze([
    Object.freeze({
      weekday: 1, key: 'mzansi-monday', label: 'Mzansi Monday', icon: 'SA',
      difficulty: 'Homegrown', short: 'Eleven South Africans. No overseas escape route.',
      draftTheme: 'local', rules: Object.freeze({ allLocal: true }),
      objective: Object.freeze({ key: 'playoffs', label: 'Reach the playoffs', metric: 'playoffs', target: 1 }),
      bonus: Object.freeze({ key: 'title', label: 'Win the title', metric: 'title', target: 1 }),
    }),
    Object.freeze({
      weekday: 2, key: 'tactical-tuesday', label: 'Tactical Tuesday', icon: '⚖',
      difficulty: 'Budget', short: 'Rated players only. Build the strongest XI inside the rating cap.',
      draftTheme: 'tough', rules: Object.freeze({ ratedOnly: true, ratingCap: CONFIG.dailyRatingCap }),
      objective: Object.freeze({ key: 'playoffs', label: 'Reach the playoffs', metric: 'playoffs', target: 1 }),
      bonus: Object.freeze({ key: 'points', label: 'Earn 16 league points', metric: 'points', target: 16 }),
    }),
    Object.freeze({
      weekday: 3, key: 'wildcard-wednesday', label: 'Wildcard Wednesday', icon: '✦',
      difficulty: 'Unpredictable', short: 'Every round brings a shared wildcard event, rerolls included.',
      draftTheme: 'wildcard', rules: Object.freeze({}),
      objective: Object.freeze({ key: 'points', label: 'Maximise league points', metric: 'points', target: 16 }),
      bonus: Object.freeze({ key: 'title', label: 'Win the title', metric: 'title', target: 1 }),
    }),
    Object.freeze({
      weekday: 4, key: 'thinking-thursday', label: 'Thinking Thursday', icon: '◈',
      difficulty: 'Blind', short: 'Ratings and strengths are hidden while you draft. Trust roles and cricket sense.',
      draftTheme: 'open', rules: Object.freeze({}), hideRatings: true,
      objective: Object.freeze({ key: 'title', label: 'Win the title', metric: 'title', target: 1 }),
      bonus: Object.freeze({ key: 'points', label: 'Earn 18 league points', metric: 'points', target: 18 }),
    }),
    Object.freeze({
      weekday: 5, key: 'firepower-friday', label: 'Firepower Friday', icon: '⚡',
      difficulty: 'Target', short: 'Sixes win the crowd. Reach the published season target.',
      draftTheme: 'specialists', rules: Object.freeze({}),
      objective: Object.freeze({ key: 'sixes', label: 'Hit ' + CONFIG.dailySixTarget + ' sixes', metric: 'sixes', target: CONFIG.dailySixTarget }),
      bonus: Object.freeze({ key: 'playoffs', label: 'Reach the playoffs', metric: 'playoffs', target: 1 }),
    }),
    Object.freeze({
      weekday: 6, key: 'superstar-saturday', label: 'Superstar Saturday', icon: '★',
      difficulty: 'Premium', short: 'A premium marquee-standard draw in every round. Star quality is the baseline.',
      draftTheme: 'marquee', rules: Object.freeze({}),
      objective: Object.freeze({ key: 'title', label: 'Win the title', metric: 'title', target: 1 }),
      bonus: Object.freeze({ key: 'points', label: 'Earn 18 league points', metric: 'points', target: 18 }),
    }),
    Object.freeze({
      weekday: 0, key: 'survival-sunday', label: 'Survival Sunday', icon: '⚔',
      difficulty: 'Ruthless', short: 'No rerolls. One XI, two credits unused, every selection counts.',
      draftTheme: 'open', rules: Object.freeze({ noRerolls: true }),
      objective: Object.freeze({ key: 'playoffs', label: 'Reach the playoffs', metric: 'playoffs', target: 1 }),
      bonus: Object.freeze({ key: 'title', label: 'Win the title', metric: 'title', target: 1 }),
    }),
  ]);

  function dailyChallenge(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return null;
    const stamp = Date.parse(date + 'T12:00:00Z');
    if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== date) return null;
    const version = draftEngineFor('daily', date) === ENGINE ? CONFIG.dailyVersion : 1;
    const theme = DAILY_THEMES.find((d) => d.weekday === new Date(stamp).getUTCDay());
    if (version < 2 || !theme) {
      return Object.freeze({ date, version: 1, engine: 3, key: 'daily-v1', label: 'Daily XI', short: 'The classic eleven-player draft.', rules: Object.freeze({}) });
    }
    return Object.freeze({
      date, version, engine: ENGINE, key: theme.key, label: theme.label, icon: theme.icon,
      difficulty: theme.difficulty, short: theme.short, draftTheme: theme.draftTheme,
      rules: theme.rules, hideRatings: !!theme.hideRatings,
      objective: theme.objective, bonus: theme.bonus,
    });
  }

  /* A summary uses the same field names as game.summaryData(). */
  function dailyProgress(challenge, summary) {
    const result = summary || {};
    const value = (goal) => {
      if (!goal) return null;
      if (goal.metric === 'sixes') return Number(result.sixes || 0);
      if (goal.metric === 'points') return Number(result.pts || 0);
      if (goal.metric === 'playoffs') return Number(result.rank || 99) <= 4 ? 1 : 0;
      if (goal.metric === 'title') return result.won ? 1 : 0;
      return 0;
    };
    const apply = (goal) => {
      if (!goal) return null;
      const progress = Math.min(value(goal), goal.target);
      return { ...goal, value: value(goal), progress, complete: value(goal) >= goal.target };
    };
    return { objective: apply(challenge?.objective), bonus: apply(challenge?.bonus) };
  }

  function dailyStreak(history, today) {
    const completed = new Set((history || []).filter((h) => h?.day && (h.mode === 'daily' || h.runType === 'daily')).map((h) => h.day));
    let offset = completed.has(today) ? 0 : 1, streak = 0;
    while (streak < 10000) {
      const stamp = Date.parse(today + 'T12:00:00Z') - offset * 86400000;
      if (!Number.isFinite(stamp)) break;
      const d = new Date(stamp).toISOString().slice(0, 10);
      if (!completed.has(d)) break;
      streak++; offset++;
    }
    return streak;
  }

  /*
   * Data-derived player traits. These describe strengths already represented
   * by the pool's calibrated skill inputs; they do not add a second boost to
   * the simulation. Missing values never earn a trait. Phase values [batting,
   * bowling] are the engine's existing calibrated phase adjustments.
   */
  const TRAIT_RULES = Object.freeze([
    { key: 'ppBat', label: 'Powerplay enforcer', icon: '↗', family: 'batting', test: p => Number.isFinite(p.phase?.[0]?.[0]) && p.phase[0][0] >= 0.07 && p.bat >= 60, weight: p => p.phase[0][0] + 0.04 },
    { key: 'midBat', label: 'Middle-over anchor', icon: '⚓', family: 'batting', test: p => Number.isFinite(p.phase?.[1]?.[0]) && p.phase[1][0] >= 0.04 && p.bat >= 65, weight: p => p.phase[1][0] + 0.03 },
    { key: 'deathBat', label: 'Death-over finisher', icon: '⚡', family: 'batting', test: p => Number.isFinite(p.phase?.[2]?.[0]) && p.phase[2][0] >= 0.07 && p.power >= 65, weight: p => p.phase[2][0] + 0.03 },
    { key: 'power', label: 'Six-hitting power', icon: '✦', family: 'hitting', test: p => p.power >= 80 && p.bat >= 65, weight: p => (p.power - 70) / 30 },
    { key: 'ppBall', label: 'New-ball striker', icon: '●', family: 'bowling', test: p => Number.isFinite(p.phase?.[0]?.[1]) && p.phase[0][1] >= 0.025 && p.bwl >= 65, weight: p => p.phase[0][1] + 0.03 },
    { key: 'midBall', label: 'Middle-over controller', icon: '◎', family: 'bowling', test: p => Number.isFinite(p.phase?.[1]?.[1]) && p.phase[1][1] >= 0.02 && p.bwl >= 65, weight: p => p.phase[1][1] + 0.03 },
    { key: 'deathBall', label: 'Death specialist', icon: '⛨', family: 'bowling', test: p => Number.isFinite(p.phase?.[2]?.[1]) && p.phase[2][1] >= 0.04 && p.bwl >= 66, weight: p => p.phase[2][1] + 0.03 },
    { key: 'economy', label: 'Economy expert', icon: '▽', family: 'bowling', test: p => p.eco >= 78 && p.bwl >= 68, weight: p => (p.eco - 70) / 25 },
    { key: 'strike', label: 'Strike bowler', icon: '✸', family: 'bowling', test: p => p.bwl >= 80, weight: p => (p.bwl - 75) / 20 },
    { key: 'rounder', label: 'Genuine all-rounder', icon: '⇄', family: 'utility', test: p => p.role === 'AR' && p.regular && p.bat >= 65 && p.bwl >= 65, weight: p => (p.bat + p.bwl - 130) / 35 },
    { key: 'lower', label: 'Lower-order power', icon: '▲', family: 'utility', test: p => p.role === 'BWL' && p.power >= 72 && p.bat >= 55, weight: p => (p.power - 65) / 25 },
    { key: 'hands', label: 'Safe hands', icon: '◉', family: 'fielding', test: p => p.field >= 78, weight: p => (p.field - 72) / 20 },
    { key: 'pace', label: 'Express pace', icon: '»', family: 'bowling', test: p => /fast|medium-fast/i.test(p.style || '') && p.bwl >= 75, weight: p => (p.bwl - 70) / 25 },
    { key: 'spin', label: 'Spin bowler', icon: '◌', family: 'bowling', test: p => isSpin(p) && p.bwl >= 72, weight: p => (p.bwl - 68) / 25 },
  ]);
  function traitsOf(p) {
    if (!p) return [];
    return TRAIT_RULES.filter(rule => { try { return rule.test(p); } catch { return false; } })
      .sort((a, b) => b.weight(p) - a.weight(p) || a.key.localeCompare(b.key))
      .slice(0, 2).map(({ key, label, icon, family }) => ({ key, label, icon, family }));
  }
  function teamFit(player, xi, rules) {
    if (!player || !Array.isArray(xi)) return [];
    const overseas = xi.filter(p => !p.local).length, keeper = xi.some(p => p.role === 'WK'), bowlers = xi.filter(canBowl).length;
    const notes = [];
    if (player.role === 'WK' && !keeper) notes.push('Fills your keeper slot.');
    if (!player.local && overseas === 3) notes.push('Uses your last overseas place.');
    if (canBowl(player) && bowlers === 5) notes.push('Adds a sixth bowling option.');
    if (canBowl(player) && bowlers < 5) notes.push('Adds a bowling option; you need ' + (5 - bowlers - 1) + ' more after this pick.');
    if (player.role === 'BAT' || player.role === 'WK') notes.push('Top-order batting preference.');
    if (!notes.length && player.local) notes.push('Does not use an overseas place.');
    return notes;
  }
  function teamAnalysis(xi) {
    const list = (xi || []).filter(Boolean);
    const value = (p, key) => Number.isFinite(p?.[key]) ? p[key] : null;
    const avg = (items, key) => { const v = items.map(p => value(p, key)).filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const top = list.slice(0, 5), middle = list.slice(5, 8), bowl = list.filter(canBowl);
    const bat = avg(top, 'bat'), pow = avg(list.slice(5), 'power'), bwl = avg(bowl.slice(0, 5), 'bwl'), eco = avg(bowl.slice(0, 5), 'eco');
    const spin = bowl.filter(isSpin).length;
    const band = (n, hi, lo) => n === null ? 'unknown' : n >= hi ? 'strong' : n >= lo ? 'solid' : 'developing';
    const identities = [
      ['Batting powerhouse', bat !== null && bat >= 82 && pow !== null && pow >= 78],
      ['Bowling fortress', bwl !== null && bwl >= 80 && eco !== null && eco >= 76],
      ['Spin machine', spin >= 3 && bwl !== null && bwl >= 75],
      ['All-round army', list.filter(p => p.role === 'AR' && p.regular).length >= 3],
      ['High-risk hitters', pow !== null && pow >= 82 && bat !== null && bat < 78],
    ];
    const identity = identities.find(([, ok]) => ok)?.[0] || 'Balanced XI';
    const strengths = [], concerns = [];
    if (band(bat, 82, 74) === 'strong') strengths.push('Top-order batting'); else if (band(bat, 82, 74) === 'developing') concerns.push('Top-order batting');
    if (band(bwl, 80, 74) === 'strong') strengths.push('Bowling quality'); else if (band(bwl, 80, 74) === 'developing') concerns.push('Bowling quality');
    if (band(eco, 78, 74) === 'strong') strengths.push('Economy'); else if (band(eco, 78, 74) === 'developing') concerns.push('Economy');
    if (spin >= 2) strengths.push(spin + ' spin options'); else concerns.push('Limited spin cover');
    if (!list.some(p => p.role === 'WK')) concerns.push('No wicketkeeper selected');
    if (bowl.length < 5) concerns.push('Fewer than five bowling options');
    if (!list.length) concerns.push('No players selected yet');
    return { identity, strengths, concerns, bands: { topOrder: band(bat, 82, 74), middleOrder: band(avg(middle, 'bat'), 82, 74), power: band(pow, 82, 74), firstChoiceBowling: band(bwl, 80, 74), economy: band(eco, 78, 74) }, spin, bowlingOptions: bowl.length, note: 'Qualitative bands compare known calibrated skill inputs within this XI; they are not match predictions. Missing values are left unknown.' };
  }

  // Achievements are earned from immutable completed-season evidence. The nine
  // legacy awards keep their original names and rules; detailed goals are only
  // evaluated for seasons that actually recorded the relevant evidence.
  const ACHIEVEMENT_DEFINITIONS = Object.freeze([
    ['first-season', 'First season', 'Finish a season', 'Career'],
    ['playoff-spot', 'Playoff spot', 'Finish in the top four', 'Season'],
    ['table-topper', 'Table topper', 'Finish first after the league stage', 'Season'],
    ['champions', 'Champions', 'Win the Final', 'Season'],
    ['invincible', 'Invincible', 'Win all 12 league matches', 'Season'],
    ['no-second-chances', 'No second chances', 'Win without using a reroll', 'Draft'],
    ['cricket-iq', 'Cricket IQ', 'Win a season with ratings hidden throughout the draft', 'Draft'],
    ['daily-regular', 'Daily regular', 'Complete three Daily seasons', 'Career'],
    ['friendly-rivalry', 'Friendly rivalry', 'Finish a Friend challenge', 'Career'],
    ['local-xi', 'Local pride', 'Draft an all-South African XI', 'Draft'],
    ['four-overseas', 'Global blend', 'Draft exactly four overseas players', 'Draft'],
    ['five-allrounders', 'All-round arsenal', 'Draft five genuine all-rounders: players whose primary role is AR and who are regular bowlers', 'Draft'],
    ['three-spinners', 'Spin trio', 'Draft three spin bowlers', 'Draft'],
    ['hidden-draft', 'Blind faith', 'Complete a draft without ever revealing ratings', 'Draft'],
    ['score-200', 'Two hundred club', 'Score 200 or more in an innings', 'Match'],
    ['score-250', 'The 250 club', 'Score 250 or more in an innings', 'Match'],
    ['win-by-100', 'Runaway victory', 'Win by 100 runs or more', 'Match'],
    ['last-ball-chase', 'Last-ball drama', 'Win a chase on the final ball', 'Match'],
    ['defend-under-130', 'Small total, big heart', 'Defend a first-innings total under 130', 'Match'],
    ['super-over-win', 'Extra-time hero', 'Win a Super Over', 'Match'],
    ['chase-200', 'Chasing down 200', 'Win a chase after conceding 200 or more', 'Match'],
    ['league-top-scorer', 'Golden bat', 'Have the leading run-scorer in the league stage', 'Season'],
    ['league-top-wickets', 'Golden ball', 'Have the leading wicket-taker in the league stage', 'Season'],
    ['comeback-champions', 'Back from nowhere', 'Win the title in the season after missing the playoffs', 'Season'],
    ['underdog-champions', 'Giant killers', 'Win the title with a stored pre-season title estimate of 10% or less', 'Season'],
    ['ten-seasons', 'Ten seasons', 'Complete 10 seasons', 'Career'],
    ['five-titles', 'Five titles', 'Win five championships', 'Career'],
  ].map(([id, name, description, category]) => Object.freeze({ id, name, description, category })));

  function evaluateAchievements(history) {
    const rows = Array.isArray(history) ? history.filter(x => x && typeof x === 'object') : [];
    const got = new Set();
    const won = row => row.won === true || row.won === 1;
    const titles = rows.filter(won).length;
    const bestWins = Math.max(0, ...rows.map(x => Number(x.w) || 0));
    const finish = (id, yes) => { if (yes) got.add(id); };
    finish('first-season', rows.length > 0);
    finish('playoff-spot', rows.some(x => x.rank <= 4));
    finish('table-topper', rows.some(x => x.rank === 1));
    finish('champions', titles > 0);
    finish('invincible', rows.some(x => x.w === 12) || bestWins === 12);
    finish('no-second-chances', rows.some(x => x.clean === true && won(x)));
    finish('cricket-iq', rows.some(x => x.blind === true && won(x)));
    finish('daily-regular', rows.filter(x => x.day).length >= 3);
    finish('friendly-rivalry', rows.some(x => x.mode === 'friend'));
    finish('ten-seasons', rows.length >= 10);
    finish('five-titles', titles >= 5);
    for (const row of rows) {
      const ev = row.evidence;
      if (!ev || ev.version !== 1) continue;
      const d = ev.draft || {}, m = ev.matches || {}, s = ev.season || {};
      finish('local-xi', d.size === 11 && d.local === 11);
      finish('four-overseas', d.size === 11 && d.overseas === 4);
      finish('five-allrounders', d.size === 11 && d.allRounders >= 5);
      finish('three-spinners', d.size === 11 && d.spinners >= 3);
      finish('hidden-draft', row.blind === true && d.hidden === true);
      finish('score-200', m.score200 === true);
      finish('score-250', m.score250 === true);
      finish('win-by-100', m.winBy100 === true);
      finish('last-ball-chase', m.lastBallChase === true);
      finish('defend-under-130', m.defendUnder130 === true);
      finish('super-over-win', m.superOverWin === true);
      finish('chase-200', m.chase200 === true);
      finish('league-top-scorer', s.leadingScorer === true);
      finish('league-top-wickets', s.leadingWicketTaker === true);
      finish('comeback-champions', won(row) && Number(s.previousRank) > 4);
      const pre = s.preseason;
      finish('underdog-champions', won(row) && pre && pre.trials >= 24 && pre.titleWins / pre.trials <= 0.1);
    }
    return ACHIEVEMENT_DEFINITIONS.map(a => a.id).filter(id => got.has(id));
  }

  root.SA20P1 = Object.freeze({
    ENGINE,
    CONFIG,
    rng,
    mix,
    shuffle,
    displayOrder,
    tierOf,
    draftEngineFor,
    DAILY_THEMES,
    dailyChallenge,
    dailyProgress,
    dailyStreak,
    canBowl,
    isSpin,
    skillGap,
    slotsFor,
    completionPossible,
    offer,
    rerollInfo,
    themeInfo,
    wildcardInfo,
    practiceTheme,
    TRAIT_RULES,
    traitsOf,
    teamFit,
    teamAnalysis,
    ACHIEVEMENT_DEFINITIONS,
    evaluateAchievements,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
