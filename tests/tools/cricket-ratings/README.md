# Player ratings from real records

`cricket/players.js` is made by these scripts. Nothing in it is chosen by hand except the wording of names and which 160 legends are kept (`legends.json`).

## Data
- Cricsheet ball-by-ball files (`tests_male`, `odis_male`, `t20s_male` JSON zips) and `register/people.csv`, from cricsheet.org. Downloaded 24 December 2026.
- Cricsheet files for the main T20 leagues, saved as `l_<code>.zip`: ipl, bbl, bpl, cpl, psl, sat (SA20), ntb (Blast), ilt, lpl, mlc, msl, ssm (Super Smash), ctc (CSA T20 Challenge), sma (Syed Mushtaq Ali). Left out: The Hundred (100 balls) and club or Irish domestic games. Seasons Cricsheet lacks are not counted, such as the Blast before 2014 and the Champions League.
- Scorecards for every Test (1877 on), ODI (1971 on) and T20I to 2023: `bhuvaneshprasad/{test-cricket-dataset-1877-2014,odi-cricket-dataset-1971-2014,t20i-cricket-dataset-2005-2014}` on Hugging Face. They name no licence, so only career totals go in the repo.
- Both use Cricinfo match and player numbers. Each match is counted once: the scorecard if there is one, otherwise Cricsheet.

## Steps
Put the zips and `people.csv` in one folder with these files, and the scorecards in `hf/` (see the names in `3-careers.py`). Then, in that folder:
1. `python3 2-balls.py tests_male` (and `odis_male`, `t20s_male`, and each `l_<code>`)
2. `python3 3-careers.py` joins everything into careers
3. `python3 rate.py` compares each career with its era
4. `python3 5-squads.py` picks 20 players a country for each format (24 for T20)
5. `python3 6-ratings.py`
6. `python3 matchups.py <file>` for every zip above, then `python3 vs.py` (match-ups)
7. `python3 7-export.py`: `data.txt` goes between the rows in `players.js`, `hands.txt` between the hands
`check-sources.py` compares the two sources match by match. On 24 December 2026 they had 33,081 player-matches in common and disagreed in 16, mostly by one run. It also compares finished careers with a small separate table (`final_data.csv` from the Hugging Face space `corvo7/Cricket_Info_`, saved as `career-table.csv`): of players whose last match was by 2022, 4 differ, by up to one match. Wikipedia limits automated reading, so it was not used as a check.

## Rules
- Tests and ODIs: five or more matches in the format. T20: at least one T20 international and five T20s in all, because Michael wants league cricket counted but nobody who never played a T20I.
- Each league is compared with its own normal for those years. How hard each league is comes from the same players' results in several leagues (`league factor` in `rate.py`): the IPL is hardest, Syed Mushtaq Ali and LPL easiest.
- Players are matched by number, not name: the Imran Khan who played T20Is is not the legend.
- Places left open go to the best rated others (20 T20Is, 40 ODIs or 20 Tests at least).
- Normal = the average over nearby years for the same batting place, mixed half and half with all of places 1 to 7. Bowling compares with all bowlers of those years.
- Weights are in `WT` in `rate.py`: average and strike rate for batting, economy and wicket rate for bowling. Tests use only average, plus a touch of strike rate.
- Short careers get a few par innings or wickets added (`PRI`).
- The spread of ratings is matched to what the match engine was balanced for, so the engine did not change.
- Stage-of-innings edges come from ball-by-ball data, so players from before about 2002 have none.
- Strike rates use only innings where balls were recorded. That covers at least 95% of runs for every ODI and T20I player here; 16 older Test players have gaps, and the Test card doesn't show strike rate.

## Match-ups
- Balls from bowlers whose type is unknown are left out (2-3% in Tests and ODIs, more in domestic leagues).
- Checked by comparing a batter's record in one set of years with another. Scoring speed against spin or pace repeats (correlation 0.4 to 0.5). How often they get out to one type hardly does (0.03 in T20, 0.19 in Tests). So each is shrunk by how much of it is real.
- Left- and right-handers against each kind of bowling comes from about 3.2 million balls. Slow left-arm in T20: right-handers strike at 111, left-handers at 132.
- The effects are used at their real size. They are strong for one batter and bowler, but worth only about a run in a whole T20 innings.

## Settling in
`python3 settle.py` (after `matchups.py`) gives the curves in `SETTLE` in `cricket/engine.js`. Each batter is compared with themselves at the same stage of the innings, because long innings mostly belong to better players. Top seven batters only, so `LEVEL` in the engine keeps total scores where they were.

## Real scores
1. `python3 real_scores.py` (in the data folder) writes `real_scores.json`: the share of every kind of ball at each stage, eight main countries since 2015.
2. Put `sim.js` in a work folder W and the json in W/cs. From the repo: `node tests/tools/cricket-ratings/fit.js W t20 60 4 2` (matches, rounds, processes; ODI 24 4 2, Tests 14 4 4). It plays matches, compares, adjusts and writes `fit_<format>.json`; copy the numbers into `FORMATS`. Delete that file to start again from the engine's numbers.
3. `python3 wear.py` gives `WEAR`.
Real averages: T20 172 and 154; ODI 274 and 236; Tests 329, 299, 249 and 184.

## Real grounds
`python3 grounds.py` (reads every ball at the grounds in `ground_list.py`), `python3 grounds_fit.py` (each ground against what is normal for the format, years, stage, batting place and both teams; small samples are pulled towards normal by the measured match-to-match noise), then `python3 grounds_export.py > rows.txt`. Paste the rows into `ROWS` in `cricket/grounds.js`. T20 includes leagues. Needs 10 T20s, 6 ODIs or 4 Tests at a ground. The adding of grounds left average scores where they were, so `FORMATS` was not refitted.

## Test draws
`python3 weather.py` fits how much of each day is lost, by country, to the length and result of real Tests. `python3 declare.py` (needs numpy) fits the chance of a declaration at the end of each over. The figures go into `WET` and `declares` in `cricket/engine.js`.

## How wickets fall, byes, catches and the follow-on
`python3 wickets.py` writes `wickets.json` (into `HOW`, `BYES` and `MORE` in `cricket/engine.js`) and `catches.pkl`, catches a match in the field for each player. Those become `catching` in `cricket/players.js`: 100 is the average fielder, and short careers are pulled towards it. `python3 followon.py` gives how often captains enforce the follow-on (`enforces`).
Real Super Overs average 11.3 runs; the game averages about 11. Run `fit.js` again after any change to who plays: full-strength sides had pushed T20 first innings from 172 to 182.

## SA20 match rules (`cricket/sa20/match5-core.js`)

- `sa20_ids.py` matches the SA20 pool to Cricsheet people. `sa20_rates.py` measures real SA20 balls since 2023 by stage of the innings: runs, wickets, wides, no-balls, byes and how batters got out.
- `sa20_fit.js <sa20_rates.json> <seasons> <rounds>` tunes `FIT` until the game gives the same shares. `sa20_sides.js` runs seasons outside a page with the browser's code or the server's.
- `match5-core.js` and its copy in `functions/_shared` must be identical, because the server replays Daily seasons.
