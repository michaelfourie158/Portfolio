// Tunes FIT in match5-core.js until the game gives the real SA20 share of each kind of ball.
// node tests/tools/cricket-ratings/sa20_fit.js <sa20_rates.json> <seasons> <rounds>
const fs = require("node:fs"), load = require("./sa20_sides.js"), real = JSON.parse(fs.readFileSync(process.argv[2])), seasons = +process.argv[3] || 30, rounds = +process.argv[4] || 5;
const start = fs.readFileSync("cricket/sa20/match5-core.js", "utf8").match(/const FIT = (?:root\.SA20M5_FIT \|\| )?(\{.*\})/)[1], F = eval("(" + start + ")"), keys = { r1: "single", r2: "two", r3: "three", r4: "four", r6: "six", W: "risk" };
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length, sd = (v) => { const m = mean(v); return Math.sqrt(mean(v.map((x) => (x - m) ** 2))); };
for (let round = 0; round < rounds; round++) {
  const C = [0, 1, 2].map(() => ({ n: 0 })), first = [], how = {}, venue = {}; let chase = 0, home = 0, homeN = 0, mine = 0, mineN = 0, n = 0;
  const api = load("client", { SA20M5_FIT: F, SA20M5_COUNT: (c, o) => { if (c.superOver) return; const k = C[c.phase], r = c.free ? o.risk * 0.08 : o.risk; k.n++; k.risk = (k.risk || 0) + r; for (const x of ["single", "two", "three", "four", "six"]) k[x] = (k[x] || 0) + (1 - r) * o[x]; } });
  for (let q = 0; q < seasons; q++) {
    const season = api.season(api.xi(q), 5000 + round * 977 + q * 31, q % 7, 5);
    season.games.forEach((f, i) => {
      const m = api.play(f, (season.seed + Math.imul(i + 1, 7919)) >>> 0), [a, b] = m.innings; n++;
      first.push(a.r); chase += m.win === b.t; if (f.h && f.a) { homeN++; home += m.win === f.h; } else { mineN++; mine += m.win === 0; }
      (venue[m.ground] ??= []).push(a.r);
      for (const x of m.innings) for (const u of x.bats) if (u.out) { const k = /^c & b/.test(u.out) ? "c&b" : u.out.split(" ")[0]; how[k] = (how[k] || 0) + 1; }
    });
  }
  const t = Object.values(how).reduce((a, b) => a + b, 0), err = [];
  console.log(round, "first", mean(first).toFixed(1), "sd", sd(first).toFixed(1), "chase", (chase / n).toFixed(3), "home", (home / homeN).toFixed(3), "you win", (mine / mineN).toFixed(3), JSON.stringify(Object.fromEntries(Object.entries(how).map(([k, v]) => [k, +(100 * v / t).toFixed(1)]))), JSON.stringify(Object.fromEntries(Object.entries(venue).map(([k, v]) => [k, Math.round(mean(v))]))));
  C.forEach((c, h) => { for (const [k, name] of Object.entries(keys)) { const q = real.stages[h][k] / (c[name] / c.n); err.push(k + h + ":" + (1 / q).toFixed(2)); if (round < rounds - 1) F[name][h] = +(F[name][h] * q ** 0.9).toPrecision(4); } });
  console.log("  game/real", err.join(" "));
}
console.log(JSON.stringify(F));
