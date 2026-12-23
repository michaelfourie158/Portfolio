# Cricket games roadmap

Goal: make michaelfourie.co.za/cricket exciting and easy to play on phone and desktop.
SA20 XI is the original and has the most features. T20, ODI and Tests share a second game.

**Start here:** read "Where things stand" and "Next step" below, then `DESIGN.md`.

Status: `[x]` done, `[~]` in progress, `[ ]` to do. Update this file as you finish work (see CLAUDE.md).

## Where things stand
- `main` is the live site and holds everything built so far, published and checked on 23 December. All 61 tests pass on it.
- Start new work on a fresh branch from `main`.
- The step 3 session is finished. Its work is all on `main`.

## Next step
SA20's draft and season screens in the new look. See "SA20 draft and season screens" under Handover notes.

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
- [x] Whole match on one phone screen
- [ ] Michael watches a full match on his phone and says how it feels
- [x] Same animations in SA20, with fewer interruptions (about 5 stops in a live match)

## New look (see DESIGN.md)
- [x] Look agreed, with mockups of the match, card and home screens
- [x] Cartoon version of all 160 legends (`cricket/avatars.js`)
- [x] Match screen in the new look (`match.css`, `match-fx.js`), published 23 December
- [x] Draft with flipping player cards (`cricket/draft.css`, draft part of `play.js`)
- [x] Home screen with Continue and trophies (`cricket/index.html`, `home.css`, `home.js`)
- [x] Season, fixtures, stats and My XI screens (`cricket/season.css`, season part of `play.js`)
- [x] Cartoon/Photos switch in the draft and season screens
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
- [x] Cricket games on the portfolio homepage
- [ ] A Daily for every format
- [ ] Result cards to share

## Technical basics (published 23 December 2026)
- [x] Tab icon, home screen icon and app details for all cricket pages (`cricket/icon*`, `cricket/manifest.webmanifest`)
- [x] Clearer page titles, and a picture when a link is shared (`cricket/preview.jpg`)
- [x] A "Page not found" page (`404.html`). Wrong addresses used to show the homepage.
- [x] Project notes and tests can no longer be opened on the site (`_redirects`)
- [x] 404 page and redirects checked on the live site (they only work on Cloudflare)
- [ ] Speed and accessibility check on a real phone

## Analytics (asked for by Michael, not started)
- [ ] Decide the setup: our own events in Cloudflare, or a ready-made tool
- [ ] Record what players do in all four games
- [ ] Private dashboard for Michael
- [ ] Privacy note on the site

## 6. Accounts and career mode (later, ideas only)
Accounts come first, so a long career can't be lost with a cleared browser. Playing without an account must always work.
- [ ] Optional sign-up that saves progress and trophies across devices
- [ ] Move saves already on the device into a new account
- [ ] Privacy page, and a way to delete your account
- [ ] Career mode: several seasons with one team or player
- [ ] Decide what a career is: running a team, or being one player

## Handover notes
How Michael likes to work: plain language, honest opinions rather than agreement, efficient without losing quality. Use Sonnet for well-described building work, and keep design choices, balance, tricky bugs, merges and final checks on the main model. Look at every screen before calling it done.

### Season screens (T20, ODI, Tests)
- Classes start with `sx-` and sit under `.dx.sx`. Everything shown is read from the save, and nothing extra is tracked, so Stats covers only the current or last match. Totals across a tournament would need new tracking in the save.
- Restart lives in the menu. The dialog focuses "Keep playing", so it isn't easy to wipe a team by accident.
- Test screens use the same green as the others. `DESIGN.md` suggests cream for Tests, and that is still open.

### Match screen (all four games)
- `match.css` (classes `mx-`, only under `body.match-active`), `match-fx.js` and `match-fx.css`. `#matchFx` must stay in `<main>`, before `#app` (`#choices` in SA20).
- It listens to `cricket:ball` and `cricket:result`. `tests/cricket-events.test.js` checks their format.
- Untested on a real phone: sound, vibration and speed.

### SA20 draft and season screens (next)
- The screens are in `cricket/sa20/game.js`, with styles in `game.css`. Reuse the look of `draft.css` and `season.css`.
- Do not change its engine, random numbers or ratings: the leaderboard replays Daily seasons. `tests/cricket-sa20-screen.test.js` fails if they change.
- SA20 has more in its draft than the others: credits, redraw, Hold + Reroll, Compare, Challenge, Leaders and Records. Keep all of it reachable, but move the less used parts into a menu.
- Any new shared file it loads must also go into `sa20/sw.js`, or offline play breaks.
- All SA20 players share one cartoon face. Giving them their own means adding looks to `avatars.js`.
- Not checked yet: that a finished Daily season saves to the leaderboard. The database answers, but nobody has published a score.

### Photos
- `cricket/photos/` holds 132 local copies. `portraits.js` has each file, photographer, licence and source. Use only clearly free photos.
- 28 legends have none and show as cartoons. Wikimedia limited our requests, so wait, then use few, batched requests.

### A feel for each format
- T20: powerplay and death-over decisions. ODI: building an innings, so early wickets matter. Tests: a pitch that wears, a new ball, follow-on.
- Rules belong in `engine.js`. `tests/cricket-balance.test.js` checks that no single tactic wins everything, so run it after every rule change.

### Reasons to come back
- Daily for every format: the same teams and seed for everyone each day. SA20's server replays the season to check a score. T20, ODI and Tests would need the same before they get a leaderboard.
- Result cards: an image to share after a match or trophy.

### Analytics
- Michael wants very detailed analytics, to see what users do.
- Questions it should answer: which games get played, where people stop (country, draft, season, match, result), which players and tactics they pick, how long matches last, live match or instant result, Skip ahead and speed, sound, Cartoon or Photos, whether people come back, phone or desktop, and errors.
- Nothing is recorded today. SA20 has old Google Analytics hooks (`window.gtag` around line 488 of `cricket/sa20/game.js`, `sa20_` event names), but no page loads the Google script, so they do nothing. Reuse those spots for the new events.
- `play.js` already sends `cricket:ball` and `cricket:result`, a good place to start. SA20 needs its own hooks, without touching its engine.
- Suggested, not agreed: a small `functions/` endpoint storing events in a Cloudflare database, with a private dashboard. Send events in small batches, and never let a failed request affect a game.
- Collect no names, IP addresses or typed text. Michael's site is South African, so check POPIA (and GDPR for European visitors) before adding any ID that recognises returning players.
- Worth doing early, so the results can guide the later steps.

### Accounts and career mode
- Saves are in the browser only: `cricket-<t20|odi|tests>-save-v1`, `cricket-trophies` and SA20's own keys. Accounts should import them.
- Cloudflare already has a database (`SA20_DB`), so accounts can probably use the same setup.
- Leaning towards running a team over several seasons, because the draft and tactics already work that way. Michael decides.

### Checking work
- Tests: `for f in tests/cricket-*.test.js; do node --test $f & done; wait`
- Browser: `node tests/tools/cricket-playthrough.js` plays all three shared games at four screen sizes.
- After publishing, the live site can serve old files for a minute. Check the `?v=` numbers, then run the playthrough against https://michaelfourie.co.za.

## Waiting on Michael
- [ ] Play a full match on a phone, with sound and vibration on
- [ ] Finish an SA20 Daily season and check the score reaches the leaderboard
- [x] Connect the SA20 leaderboard in Cloudflare (`SA20_DB`)
