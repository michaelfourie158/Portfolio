# Cricket game look

Agreed with Michael on 23 December 2026. Mockups: https://claude.ai/artifact/VUyNh4qfspagvXqnHDkJXn (read the files under `project/` with the claude-artifacts tools).
It should feel like a game, not a website: one full screen at a time, one big action, little text.

- **Colours:** night #04120f, stadium green #0b5a40, panel #08402e, turf #2fae66, gold #ffd23f (main action, text #0b2a1f, edge #b98a00), attack red #c9321f, white. Flat colour, no gradients on buttons or panels.
- **Card tiers:** legend gold #ffd23f on #a86f00, star purple #c79bff on #5a2b9e, pro blue #8cc4ff on #14529a.
- **Type:** Barlow Condensed 900 italic for scores, titles and big buttons; Barlow 500 to 700 for everything else, 13px or larger.
- **Buttons:** chunky, 10px corners, a solid 6px darker edge underneath, 44px or taller.
- **Match:** TV-style score bar on top, floodlit ground, batters with faces, this over, three or four plans, one big "Play ball". It all fits on 390x844 without scrolling. On desktop the ground sits beside the scorecard. A player pops up for sixes, fours, wickets and milestones.
- **Draft:** one big card that flips, five small ones below it, then the XI. Save the slow reveal for legends.
- **Home:** a big Continue button, four format posters, trophies.
- **Formats:** T20 at night, ODI in daylight, Tests in whites on cream.
- **Player pictures:** `cricket/avatars.js` draws an animated cartoon for everyone. A Cartoon/Photos switch swaps in photos where they exist, with the cartoon as the fallback. Cartoon is the default.
- **Motion:** respect prefers-reduced-motion, and never make the player wait for an animation.
