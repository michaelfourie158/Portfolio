# Cricket games roadmap

Goal: make michaelfourie.co.za/cricket exciting and easy to play on phone and desktop.
SA20 XI is the original and has the most features. T20, ODI and Tests share a second game.

Status: `[x]` done, `[~]` in progress, `[ ]` to do. Update this file as you finish work (see CLAUDE.md).

## 1. Fix what was broken (published 23 December 2026)
- [x] Tactics no longer win every match
- [x] Drafted players can't also play against you
- [x] SA20 phone layout and link previews
- [x] Restart button and clearer results

## 2. One shared engine (published 23 December 2026)
- [x] 160 legends with separate batting and bowling ratings (`cricket/players.js`)
- [x] SA20-style draft, at most four guests from other countries
- [x] Toss, pitch types, bowling plans and choosing the next batter (`cricket/engine.js`)
- [x] Balance the tactics in every format
- [x] Check it on phone and desktop
- [x] Publish

## 3. Exciting matches (branch `claude/cricket-step-3-animations`)
- [x] Animated ground that shows where each ball goes (`cricket/match-fx.js`, test page `cricket/fx-demo.html`)
- [x] Big moments and player celebrations
- [x] Commentary and wagon wheel
- [~] Sound and vibration (built, not yet tried on a real phone)
- [x] Load the animations on the T20, ODI and Test pages
- [ ] Whole match on one phone screen
- [x] Same animations in SA20, with fewer interruptions (about 5 stops in a live match)

## New look (see DESIGN.md)
- [x] Look agreed, with mockups of the match, card and home screens
- [x] Cartoon version of all 160 legends (`cricket/avatars.js`)
- [x] Match screen in the new look (`match.css`, `match-fx.js`), published 23 December
- [x] Draft with flipping player cards (`cricket/draft.css`, draft part of `play.js`)
- [x] Home screen with Continue and trophies (`cricket/index.html`, `home.css`, `home.js`)
- [ ] Season, fixtures and stats screens in the new look
- [x] Cartoon/Photos switch in the draft
- [x] Our own copies of 132 player photos, with credits at `/cricket/photos/`
- [ ] Photos for the other 28 players (Wikimedia asked us to slow down)
- [x] SA20 match screen in the new look
- [ ] SA20 draft and season screens in the new look

## 4. A feel for each format
- [ ] T20: powerplay and death-over calls
- [ ] ODI: building an innings
- [ ] Tests: wearing pitch, new ball and follow-on

## 5. Reasons to come back
- [x] New hub page with "continue your game"
- [x] Trophies
- [ ] A Daily for every format
- [ ] Result cards to share

## 6. Accounts and career mode (later, ideas only)
Accounts come first, so a long career can't be lost with a cleared browser. Playing without an account must always work.
- [ ] Optional sign-up that saves progress and trophies across devices
- [ ] Move saves already on the device into a new account
- [ ] Privacy page, and a way to delete your account
- [ ] Career mode: several seasons with one team or player
- [ ] Decide what a career is: running a team, or being one player

## Waiting on Michael
- [x] Connect the SA20 leaderboard in Cloudflare (`SA20_DB`)
