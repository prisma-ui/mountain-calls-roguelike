# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/prisma-ui/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/prisma-ui/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An entry for the make.fun [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) bounty.

An original ASCII roguelike: one adventurer (@) crosses a seeded mountain pass of nine connected regions on keyboard turns. Each seed sets one quest — recover the Sun Relic, break the summit curse, or drive out the beast — with a true clue carved in the Scree Slope. Gear gates the dangers: crampons for ice, rope for scree, lantern for wraiths and dark regions, cloak for the high cold, spear and ritual bell for the fights, and a 4-item pack forces choices. Finish the objective and the pass changes for the way back: storm, avalanche-blocked doors, meltwater and wolves. Death ends the run with its outcome.

Open `game/index.html` in a desktop browser (no network needed). Move with arrows/WASD/hjkl, bump to fight, `.` waits, `1-4` uses pack items, `B` rings the bell, `D` drops, `R` rolls a new seed. `?seed=N` fixes the pass; `?shot=cover|encounter|return|end` stages the screenshot scenes.

Source is split by job: `game/src/rng.js` (seeded randomness), `world.js` (pass, quest, clue, gear), `game.js` (turns, hazards, monsters, the storm), `render.js` (frame + panel), `shots.js` (demo scenes), `main.js` (browser boot and keys). Art is ASCII drawn in code; no external assets.

