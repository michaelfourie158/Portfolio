# Cricket games roadmap

Goal: make michaelfourie.co.za/cricket exciting and easy to play on phone and desktop.
SA20 XI is the original and has the most features. T20, ODI and Tests share a second game.

Status: `[x]` done, `[~]` in progress, `[ ]` to do. Update this file as you finish work (see CLAUDE.md).

## 1. Fix what was broken (published 23 December 2026)
- [x] Tactics no longer win every match
- [x] Drafted players can't also play against you
- [x] SA20 phone layout and link previews
- [x] Restart button and clearer results

## 2. One shared engine (branch `claude/cricket-step-2-shared-engine`)
- [x] 160 legends with separate batting and bowling ratings (`cricket/players.js`)
- [x] SA20-style draft, at most four guests from other countries
- [x] Toss, pitch types, bowling plans and choosing the next batter (`cricket/engine.js`)
- [x] Balance the tactics in every format
- [x] Check it on phone and desktop
- [ ] Publish

## 3. Exciting matches (branch `claude/cricket-step-3-animations`)
- [~] Animated ground that shows where each ball goes
- [ ] Big moments for sixes, wickets, fifties and close finishes
- [ ] Commentary, sound and vibration
- [ ] Whole match on one phone screen
- [ ] Same animations in SA20, with fewer interruptions

## 4. A feel for each format
- [ ] T20: powerplay and death-over calls
- [ ] ODI: building an innings
- [ ] Tests: wearing pitch, new ball and follow-on

## 5. Reasons to come back
- [ ] New hub page with "continue your game"
- [ ] Trophies
- [ ] A Daily for every format
- [ ] Result cards to share

## Waiting on Michael
- [ ] Connect the SA20 leaderboard: add a D1 binding named `SA20_DB` in the Cloudflare Pages settings, then redeploy
