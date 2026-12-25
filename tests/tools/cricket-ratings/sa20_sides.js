// Runs SA20 seasons outside a page, with the game's own code or the leaderboard server's.
const fs = require("node:fs"), vm = require("node:vm");
const cut = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return t.slice(i, j); };
module.exports = function load(which, extra = {}) {
  const core = fs.readFileSync(which === "server" ? "functions/_shared/sa20-match5-core.js" : "cricket/sa20/match5-core.js", "utf8");
  const t = fs.readFileSync(which === "server" ? "functions/cricket/sa20/api/board.js" : "cricket/sa20/game.js", "utf8"), pool = cut(t, "const pool=", "}]") + "}];";
  const helpers = "let s,cache={},mode='practice';const list=n=>Array.from({length:n},(_,i)=>i),cap=(v,l,h)=>Math.max(l,Math.min(h,v)),overs=n=>Math.floor(n/6)+'.'+n%6,pickOne=(a,R)=>a[Math.floor(R()*a.length)],g=()=>s.game,team=()=>s.xi,canBowl=p=>p.role==='BWL'||(p.role==='AR'&&p.regular),previous={},inviteless=0;";
  const engine = which === "server" ? cut(t, "function rng(seed)", "function table(") : cut(t, "function rng(seed)", "function begin()") + cut(t, "function canFinishBowling", "function table(until)");
  const box = vm.createContext({ console, ...extra });
  vm.runInContext(core + "\n" + pool + "\n" + helpers + engine + "\nglobalThis.api={pool,season(ids,seed,home,rules){s={xi:ids.map(i=>pool[i])};s.game={engine:rules,seed,home,sides:buildTeams(rng(seed)),games:schedule()};return s.game},play:(f,seed,run)=>simulate(f,seed,s.game.sides,s.game.home,false,run)}", box);
  // A sensible side: best rated for each place, at most four from overseas.
  box.api.xi = (n = 0) => {
    const P = box.api.pool, out = []; let abroad = 0;
    for (const [role, count] of [["WK", 1], ["BAT", 4], ["AR", 2], ["BWL", 4]]) {
      const all = P.filter((p) => p.role === role && (role !== "AR" || p.regular)).sort((a, b) => b.ov - a.ov);
      for (let i = (n * 7) % 20, k = 0; k < count && i < all.length; i++) { const p = all[i]; if (!p.local && abroad >= 4) continue; if (!p.local) abroad++; out.push(p.id); k++; }
    }
    return out;
  };
  return box.api;
};
