# Pinball Heist '94

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/bently20191014-collab/moonlight-relic-stealth/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/bently20191014-collab/moonlight-relic-stealth/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200)

Entered in the make.fun bounty: https://make.fun/bounty/best-stealth-game-20261216-1200

A 90s pinball table you have to sneak across, built for the make.fun
"best stealth game" bounty. You are the chrome ball: spring-launch from
the shooter lane, roll with real inertia under table gravity, work the
flippers, and light pop bumpers, standup targets and rollover lanes for
score on a dot-matrix scoreboard — but every ding pulls lantern wardens
toward the noise. Brake in shadow alcoves, hide behind cover blocks,
throw decoy balls with the mouse, steal each table's jackpot relic and
reach the exit ramp unseen. Hit a warden at knockout speed to flatten
him; drain between the flippers and you relaunch at a score penalty.
Four neon tables (Neon Alley, Cosmic Carnival, Vault Jackpot, Lunar Eclipse), wooden cabinet, wire ramps, synthesized pinball audio.

Play: serve `game/` with any static server and open `index.html`.
Hold SPACE to plunge, WASD nudges (release to brake), SHIFT/C sneak,
Q/E (or Z//, or Left/Right arrow keys) flippers; releasing WASD brakes the ball, click throws a decoy ball, R restarts a table.

Entry program: `node main.ts` copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the
vendored make.fun library. MIT licensed.
