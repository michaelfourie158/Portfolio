# Cricket games roadmap

Goal: make michaelfourie.co.za/cricket exciting and easy to play on phone and desktop.
SA20 XI is the original and has the most features. T20, ODI and Tests share a second game.

**Start here:** read "Where things stand" and "Next step" below, then `DESIGN.md`.

Status: `[x]` done, `[~]` in progress, `[ ]` to do. Update this file as you finish work (see CLAUDE.md).

## Where things stand
- `main` is the live site. It has everything built so far, published and checked on 23 December, including the SA20 screens, the leaderboard fix and analytics.
- Start new work on a fresh branch from `claude/cricket-real-grounds` (same as `main`, plus the latest notes).

## Next step
Test draws and the photo fix are live. "Make it real" is live in all four games. Google Analytics is live. Nothing chosen next. Auto wins about 52% in T20 and ODI and 39% in Tests against full-strength sides. Scores vary less than real ones.

- **Published 24 December, checked on the live site**: SA20 lost about half of all button presses in live matches, because redraws replaced the button between press and release, and each click restarted the wait for the next ball. Also: the match screen fills wide windows, the scorecard scrolls without a visible bar, and SA20's More menu sits above the scoreboard. Check with `node tests/tools/cricket-click-check.js`.

## 1. Fix what was broken (published 23 December 2026)
- [x] Tactics no longer win every match
- [x] Drafted players can't also play against you
- [x] SA20 phone layout and link previews
- [x] Restart button and clearer results

## 2. One shared engine (published 23 December 2026)
- [x] 160 legends with separate batting and bowling ratings (`cricket/players.js`)
- [x] SA20-style draft, at most four guests from other countries
- [x] Ratings from real career records, separate for each format (published 24 December)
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
- [x] SA20 draft and season screens in the new look (`cricket/sa20/screens.css`)
- [ ] SA20 players get their own cartoon faces

## 4. A feel for each format
- [x] T20: powerplay and death-over calls (published 24 December 2026, checked on the live site)
- [x] Real match-ups: each batter against spin and pace, and by hand against each kind of bowling (published 24 December)
- [x] Batters settle in, in every format, from real records (published 24 December; replaces "ODI: building an innings")
- [x] Tune scores to real ones, including a Test pitch that wears (published 24 December)
- [x] Player photos on the season screens show the whole head and shoulders (published 24 December)
- [x] Make it real, T20, ODI and Tests (published 25 December, checked on the live site): opponents always at full strength, other teams' matches played ball by ball with net run rate, six-ball Super Overs (every T20 tie, ODI knock-outs), real split of how wickets fall by format, spin or pace and stage, real catching rates, stumpings, byes, leg byes, runs on wides and no-balls, the follow-on. T20 and ODI run rates fitted again because full-strength sides had pushed T20 to 182
- [x] Make it real, SA20 (published 25 December, match rules 5 in `cricket/sa20/match5-core.js` with an identical copy in `functions/_shared`). Real rates for runs, wickets, wides, no-balls and byes by stage, real ways of getting out with stumpings, real ground figures, match-ups and settling in. Seasons, friend links and Dailies from before keep rules 4. The Daily uses rules 5 from 28 December 2026. How much each tactic and the ratings formula count is still our own choice
- [x] SA20 Daily with a rating limit (every Tuesday) got stuck around the seventh pick with no players to choose. Fixed 25 December in `phase1-core.js`, both copies
- Stays a choice in every game: rating formulas and how much a tactic changes a ball. Records don't say what a captain was trying to do
- [x] Test draws: rain, declarations and batting for the draw (published 24 December)
- [x] Real grounds, with their own look (published 24 December)
- [ ] Tests: new ball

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
- [x] T20, ODI, Tests and the cricket home page work offline (`cricket/sw.js`, `cricket/offline.js`; published 24 December 2026, checked on the live site)
- [ ] Speed and accessibility check on a real phone

## Analytics (published 23 December 2026)
- [x] Decide the setup: our own events in Cloudflare (Michael agreed, 23 December)
- [x] Record what players do in all four games (`cricket/stats.js`)
- [x] Private dashboard for Michael (`/cricket/stats/`), with "Don't count me here"
- [x] Privacy note on the site (`/cricket/privacy/`)
- [x] `STATS_KEY` secret added, and the dashboard asks for it on the live site
- [ ] Michael confirms the dashboard shows the test visit, which proves saving works on the real database

## 6. Accounts and career mode (later, ideas only)
Accounts come first, so a long career can't be lost with a cleared browser. Playing without an account must always work.
- [x] Google Analytics on the main site and the games (published 25 December, one real test visit accepted by Google). `counting.js` asks first and loads nothing from Google until Allow. It shares the ID with moneymzansi.co.za at his request: filter on Hostname. Our own off switch and the dashboard's "Don't count me here" turn it off too. Not on the draft sites or the dashboard. Check with `node tests/tools/site-counting-check.js`. Events: `contact_click` (method, place), `cv_download`, `project_click` (project, action), `section_view` (section), `button_click` (button, place), and every game event from `cricket/stats.js` as `cricket_…`. Parameters only show in reports once registered in Google Analytics under Admin, Custom definitions. MoneyMzansi's hourly Google Sheet and script read the same property, so they need a Hostname filter. Reading the numbers works from Michael's computer (his Google sign-in is there), not from a cloud session
- [ ] Set up a free Supabase database through its Claude connector, for the next features that need one (Michael's idea, 23 December)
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

### SA20 draft and season screens
- Built from the `dx-` and `sx-` classes in `draft.css` and `season.css`, plus `sa20/screens.css` for what only SA20 has (`sa-`). Less used parts are in the menu.
- Do not change its engine, random numbers or ratings: the leaderboard replays Daily seasons. `tests/cricket-sa20-screen.test.js` fails if they change. The unused `colors` in `game.js` stays, because it shares the checked line.
- Any new shared file it loads must also go into `sa20/sw.js`, or offline play breaks.
- All SA20 players share one cartoon face. Giving them their own means adding looks to `avatars.js`.
- The leaderboard never received scores on the live site, because `game.js` called `/cricket/cricket/sa20/api/board`. Fixed here, and checked against the real `board.js` with a local database.
- SA20's photos load from the SA20 site's servers and we have no licence noted for them. They now only show when someone taps Photos.

### Offline play
- Two workers: `sa20/sw.js` for SA20 (with a file list to keep up to date) and `cricket/sw.js` for the home page, T20, ODI, Tests, privacy and photo credits. The second has no list: it saves whatever those pages load, and saves again when a page's HTML changes. So always bump `?v=` when a file changes, or players keep the old one.
- Opening any one of those pages saves them all (under 1 MB). Photos are saved as they are seen; missing ones show the cartoon. SA20 must be opened once itself. The dashboard and `/api/` are never saved.
- On a weak signal the saved copy opens after 4 seconds. An update that can't be fetched in full leaves the old copy in place.
- Every download is read to the end straight away. Without that, the browser's limit on open downloads blocks the rest for good, which only showed on the live site, never locally. So always run the check below on the live address after publishing too.
- Check with `node tests/tools/cricket-offline-check.js [screenshots] [site]`. Untested on a real phone and in Safari.

### Player ratings
- Michael's rule: only real stats, and nobody can be picked in a format they never played. Never set a rating by hand.
- `cricket/players.js` is made by `tests/tools/cricket-ratings/` (its README has sources, steps and rules). `tests/cricket-players.test.js` guards both rules.
- Tests and ODIs: at least five matches in the format, which is our choice.
- T20 counts the IPL and other main leagues too (Michael's call: Dhoni played hundreds of IPL games), each compared with its own normal and difficulty. A player still needs a T20 international, so Warne and Lara are out, and Tendulkar and McGrath are in.
- ODIs use internationals only. Cricsheet's domestic one-day data covers just England from 2014 and Australia from 2021 among our eight countries, so using it would favour those two.
- 246 players in all: 20 a country in Tests and ODIs, 24 in T20. New ones have no photo yet, only a cartoon. Test win rate on Balanced over four countries: 53%, was 54%.
- Saves are now version 3. A season under way keeps its old ratings until it ends; an unfinished draft starts again.
- Current players' records stop at December 2026. Run the scripts again to refresh them.

### Match-ups and settling in
- From ball-by-ball records; how, and what was checked, is in `tests/tools/cricket-ratings/README.md`. Used at their real size: Michael wants real stats only, so don't exaggerate them.
- `matchup`, `suits` and `settling` in `engine.js`. The bowler menu marks good and poor match-ups, and the bar under a batter shows when they are set.
- Seasons saved before this have no hand or record on their players, so match-ups don't apply until a new season.

### Real scores
- `FORMATS` in `engine.js` is fitted by `tests/tools/cricket-ratings/fit.js` (its README has the steps). Refit after any change that moves scores, instead of nudging numbers by hand.
- Fitted on half Auto, half Balanced play. Real Test wear by innings, for spin and pace, is `WEAR`. Real draws (14% since 2015) hardly happen here, because there is no rain and the computer never declares.

### Real grounds
- `cricket/grounds.js` is generated (see `tests/tools/cricket-ratings/README.md`); `cricket/ground-art.js` draws 20 famous grounds, and a general look for each country for the rest. The drawings are simplified, not checked against photos.
- One country hosts a whole tournament, with the final at its biggest ground. A Test series is in one of the two countries. The old made-up pitches (`PITCHES`) are only for matches saved before this.
- SA20 loads `match-fx.js` too but passes no ground, so it looks the same.

### Test draws
- `testDays` (time lost to weather, by country) and `declares` (when captains declare) in `engine.js` are fitted to real Tests since 2010 by `weather.py` and `declare.py` in `tests/tools/cricket-ratings`. Simulated: about 10% draws (real 14%), 30% of third innings declared (real 30%), 319 overs a match (real 310).
- The computer, Auto and Instant Result declare by themselves. Otherwise the player is asked once an innings, when half of real captains would have declared. There is no follow-on yet; real captains enforce it in about 4 of 10 chances.

### SA20 against real SA20
- Measured 24 December: first innings 169 on average with a spread of 36 (real 166.5 and 38), chases won 44% (real 46%). Changing its engine also means changing the leaderboard server copy and starting a new Daily engine version.

### Photos
- `cricket/photos/` holds 132 local copies. `portraits.js` has each file, photographer, licence and source. Use only clearly free photos.
- 28 legends have none and show as cartoons. Wikimedia limited our requests, so wait, then use few, batched requests.

### A feel for each format
- T20: powerplay and death-over decisions. Settling in covers ODI. Tests: a pitch that wears, a new ball, follow-on.
- Rules belong in `engine.js`. `tests/cricket-balance.test.js` checks that no single tactic wins everything, so run it after every rule change.

- T20 calls: `pendingCall` in `play.js` works out the question from the saved state (batting at overs 0 and 16, bowling at 0, 6 and 16); answers sit in `s.calls`. Plan strength per phase is `T20_PHASES` in `engine.js`. In 1,500 simulated matches each, always Balanced wins 41%, sensible calls 59%, saving two weak bowlers 53%. Auto wins about 58%, so it plays nearly as well as a careful player.
- Calls wait for the ball to land and ignore taps for 0.4 seconds. The unit tests have no animations, so check changes there in a real browser.

### Reasons to come back
- Daily for every format: the same teams and seed for everyone each day. SA20's server replays the season to check a score. T20, ODI and Tests would need the same before they get a leaderboard.
- Result cards: an image to share after a match or trophy.

### Analytics
- `cricket/stats.js` sends batches to `functions/cricket/api/events.js`, one row per batch in the `cricket_events` table of `SA20_DB`. The table creates itself. `functions/cricket/api/stats.js` adds up the numbers for the dashboard, and only answers with the right `STATS_KEY`.
- New event or detail: add it to the `EVENTS` list in `events.js`, or it is dropped. Keep `/cricket/privacy/` true when it changes.
- Nothing recognises a returning player: the device sends only a label such as "this-week". No IP addresses, names or typed text. Records go after 180 days.
- Not counted: localhost, automated browsers (so not our Playwright checks), Do Not Track, and anyone who switched it off.
- Limits: 10,000 batches a day, because the free database is shared with the leaderboard. A long period with lots of traffic may be too slow for the free plan; adding up each day once would fix that.

### Accounts and career mode
- Saves are in the browser only: `cricket-<t20|odi|tests>-save-v1`, `cricket-trophies` and SA20's own keys. Accounts should import them.
- Michael suggests a free Supabase project for the next database features. Its built-in sign-in suits accounts, which Cloudflare's database (`SA20_DB`) doesn't have. Leave the leaderboard and analytics on Cloudflare, where they work.
- Before choosing, check the current free limits. As far as we know, free Supabase projects pause after about a week without use, so the games must keep working when it is unreachable. Turn on row level security for every table, and update `/cricket/privacy/`.
- Leaning towards running a team over several seasons, because the draft and tactics already work that way. Michael decides.

### Checking work
- Tests: `for f in tests/cricket-*.test.js; do node --test $f & done; wait`
- Browser: `node tests/tools/cricket-playthrough.js` plays all three shared games at four screen sizes, and `node tests/tools/cricket-sa20-playthrough.js <folder>` does the same for SA20.
- After publishing, the live site can serve old files for a minute. Check the `?v=` numbers, then run the playthrough against https://michaelfourie.co.za.

## Waiting on Michael
- [ ] Play a full match on a phone, with sound and vibration on
- [ ] Open the dashboard and check it shows at least one visit
- [ ] Finish an SA20 Daily season and check the score reaches the leaderboard
- [x] Connect the SA20 leaderboard in Cloudflare (`SA20_DB`)
