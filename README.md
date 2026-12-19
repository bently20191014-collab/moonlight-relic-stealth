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
**48 heists (12 tables x 4 acts) · 12 security unit types · 144 relics · 48/48 audited routes.**
Zone I Neon District (Neon Alley, Cosmic Carnival, Vault Jackpot, Lunar
Eclipse), Zone II Carnival Vaults (Emerald Arcade, Sapphire Speedway, Ruby
Roulette, Topaz Observatory), Zone III Lunar Crown (Midnight Menagerie,
Crystal Conservatory, Obsidian Bank, Grand Eclipse Finale — 8 wardens).
Each table hides 1 jackpot relic + 2 minor relics (36 total), a par time,
and a rollover word. Wooden cabinet, wire ramps, synthesized pinball audio.

Three warden types, each with a counter: **Lantern Warden** (balanced cone —
break line of sight, hide in shadow), **Listener** (hears noise 1.7x farther,
narrow cone, tracks fast rolling — sneak and decoy far away), **Bulwark**
(wide cone, armoured, slow — needs 470+ knockout speed to flatten).
Systems: noise-chain bonuses for chained dings, the Perfect Heist ghost
chain (consecutive unseen tables pay escalating bonuses), close-call and
unseen bonuses, star ratings, thief grade S-C, persistent best score, and a
daily-seed finale (press D on the title screen; guard posts derive from the
date seed, fully reproducible). Every table was robot-audited end to end:
12/12 routes complete (launch, steal, exit) in automated playtests.

Play: serve `game/` with any static server and open `index.html`.
Hold SPACE to plunge (release in the ★ zone for a Perfect Plunge bonus),
WASD nudges (release to brake), SHIFT/C sneak,
Q/E (or Z//, or Left/Right arrow keys) flippers, click throws a decoy ball
(dotted preview shows the throw; noise ripples show exactly how far the
clatter carries), P/Esc pauses, M mutes, R restarts a table.

Stealth scoring: a gold speed arc around the ball fills toward knockout
speed; slipping a warden who almost had you pays a Close Call bonus;
finishing a table with no alarm pays the Unseen bonus plus a speed bonus
against par, with a star rating per table and a thief grade (S–C) and
persistent best score at the end. Table 1 teaches in three steps, and
first-time hints explain noise, shadow-hiding and breaking line of sight.
Audio is fully synthesized (stereo-panned to where sounds happen, with a
tension pulse when a warden is about to be sure); no network requests.

Entry program: `node main.ts` copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the
vendored make.fun library. MIT licensed.

Acts II-IV (Encore / Remix / Finale) revisit all 12 tables with escalating
guard mixes: **48 heists** total. Twelve security unit types: Lantern Warden,
Listener (hears 1.7x), Bulwark (470+ knockout), Sentry (stationary scan),
Hound (smell + fastest chase), Drone (flies over cover), Searchlight Sniper
(long narrow beam), Nightvision (shadow-proof), Commander (buffs nearby
wardens), Tracker (relentless, long memory), Security Cameras (rotating
sweep alarms) and Laser Tripwires (sneak slowly under). 144 relics
(48 jackpots + 96 minor), robot-audited 48/48 routes complete.
