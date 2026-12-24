# Portfolio repo

Static site: plain HTML, CSS and JavaScript, no build step. Pushing `main` updates michaelfourie.co.za, so only push `main` when Michael has agreed to publish.

## Cricket games (`cricket/`)
- `DESIGN.md` is the agreed look for all the cricket games. Follow it for any new or changed screen.
- `ROADMAP.md` is the plan. Read it first, and tick items off as you finish them.
- Michael follows progress on a private page: https://claude.ai/artifact/4TomopCbuYFhPqtJjhZtGZ. Each time you start or finish a piece of work, update its data arrays (`NOW`, `STEPS`, `YOU`, `LOG`) with the claude-artifacts tools: read it, then `edit_version`. The comment above the data explains the format. A task's fourth item is its dropdown of details, in plain language; technical notes go in `ROADMAP.md`. If you can't reach it, tell him and update `ROADMAP.md` only.
- Several sessions may work at once. Use your own branch per step and read the latest page or file before changing it.
- SA20 XI (`cricket/sa20/`) keeps its own match engine. The leaderboard server replays Daily seasons, so its results must not change. `cricket/sa20/phase1-core.js` and `functions/_shared/sa20-phase1-core.js` must stay identical.
- T20, ODI and Tests share `players.js` (ratings, made from real career records by `tests/tools/cricket-ratings`; never edit or invent them by hand), `engine.js` (ball rules) and `play.js` (screens). `play.js` announces `cricket:ball` and `cricket:result` events for animations.
- When a file changes, bump its `?v=` everywhere it is loaded. SA20 files also need the version changed in `sa20/sw.js`, or the offline game breaks. The other games save themselves for offline play (`cricket/sw.js`), which only notices a new `?v=`.
- Tests: `node --test tests/<file>`, one file at a time (they can run in parallel).
