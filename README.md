[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/irfanaguswahyudi/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/irfanaguswahyudi/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcagame-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[Play NOVA ANVIL on make.fun](https://make.fun/bounty/best-arcade-game-20261201-2000)
# NOVA ANVIL — Forge cores in the belt

An original arcade wave shooter for the make.fun bounty
**best-arcade-game-20261201-2000** ("Make the best arcade game", $100, 50 paid
places). Pilot the forge-ship ANVIL-9 through 12 waves of raiders in the
asteroid belt: blast 8 raider types, collect ore, forge 6 power cores, chain
kills into an x8 combo, and break 3 forge-bosses — SLAG MAW, RUST CHOIR and
THE ANVIL EATER.

**12 waves · 8 raiders · 3 forge-bosses · 6 power cores · x8 combo · 3 lives + 3 credits**

## Play

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. No build step, no network
request, no external assets — everything is static files under `game/` plus
synthesized WebAudio sound.

| Key | Action |
| --- | ------ |
| WASD / arrows | Move the ship |
| Mouse | Aim (auto-aims at the nearest raider until the mouse moves) |
| Hold click | Fire |
| Space | Nova bomb (clears bullets, 60 damage to everything) |
| 1 / 2 (at forge) | Pick one of the two offered cores |
| F (in play) | Open a ready forge choice (the meter filling never freezes combat — the offer waits banked until you open it, or the next wave opens it) |
| 1 / 2 (banked) | Quick-pick a banked offer without opening the choice — open + pick in one press (the banked line names both offers with their permanent values — or REFRESH + duration when a core is already capped — so the quick-pick is informed, not blind) |
| X (at forge) | Bank an open choice for later — combat resumes immediately |
| C (on game over) | Spend 1 credit to reforge the ship: 3 lives, same wave |
| P / Esc | Pause |
| M | Mute |
| Enter / click | Start / retry |

**Forge & levels.** Banking 24 ore fills the forge — the offer is
**queued, never forced**: combat keeps running, the bottom bar reads
"FORGE BANKED — PRESS F TO CHOOSE", and you open the choice with F when
the moment is safe (or the next wave transition opens it for you). Then
you **choose 1 of 2 offered cores** (click a card or press 1 / 2; the
other is lost). QUICKFIRE (fire faster), TRIDENT (3-way shot), AEGIS
(absorb one hit), GRAVITY (ore vacuum), OVERDRIVE (score x2), NOVA
(+1 bomb). **The core you pass over is lost for the run**: the first
three picks commit your build — QUICKFIRE, TRIDENT and AEGIS, say — and
the other three cores can never be offered again; every later forge only
deepens the three you own. The choice card says so plainly ("PICK ONE —
THE OTHER IS LOST"). Re-forging a core you already own levels it up:
faster fire, 5-way spread, a bigger magnet pull, 3x overdrive scoring, an
extra AEGIS charge — up to the core's effect tier (QUICKFIRE Lv3,
TRIDENT / GRAVITY / OVERDRIVE Lv2, AEGIS Lv2, NOVA Lv3). Past the tier a
re-forge refreshes the burst instead of pretending to be a stronger level
(the card says "MAXED, REFRESHES BURST", the log says "BURST
REFRESHED"). Levels last the whole run even after a core's timer lapses
(a later forge refreshes the timer), and show in the POWER CORES panel
("10.0s Lv3") and in the log ("FORGED QUICKFIRE CORE Lv3 — PICKED OVER
TRIDENT"). The cards quantify each offer twice: the burst on one line ("INTERVAL
×0.55 → ×0.48", "3-WAY → 5-WAY SHOT", "FULL — SALVAGES +500") and the
permanent baseline it buys on the next ("NEW CORE — ALWAYS SCORE ×1.25
· BASE KEEPS" for OVERDRIVE, "ALWAYS PULL 150px" for GRAVITY;
upgrades read "OWNED Lv1 · BASE SCORE ×1.25 → ×1.5 — BURST + Lv2"),
and say when an owned core is expired ("OWNED Lv2 · BASE ×0.88 —
BURST + Lv3"). A capped instant core is salvaged, not wasted: a full
AEGIS (2 charges) or a full bomb rack (3 bombs) pays +500 points. Cores
visibly change the ship: spread adds side cannons, rapid heats the nose
glow, magnet shows a violet pull ring.

**Permanent baselines — the build keeps its identity.** Owning a core is
never just a 12-second burst: every owned core keeps a permanent baseline
after its timer lapses, so the committed build always plays differently.
QUICKFIRE keeps fire-interval ×0.92 / ×0.88 / ×0.85, TRIDENT keeps a
2-way / 3-way spread, GRAVITY keeps a 150 / 220 px ore pull, OVERDRIVE
keeps score ×1.25 / ×1.5 (the timed ×2 / ×3 burst replaces the baseline
while it runs, it never stacks with it), and at every wave start AEGIS
restocks 1 charge and NOVA restocks +1 bomb. The timed burst is the spike;
the baseline is the build. The panel marks expired cores "LvN BASE" and
spurned cores "LOST" in red, so the build's identity is readable at a
glance.

**Defer a forge.** A forge choice never has to interrupt a hot moment:
filling the meter only banks the offer — combat never freezes until you
open it with F, and X re-banks an open choice at any time (it reopens
automatically at the next wave transition if you never press F). While
an offer waits banked, the bottom bar names both cards with what the
pick actually changes — permanent values for a new or leveling core
("1 OVERDRIVE SCORE ×1.25 · 2 GRAVITY PULL 150px"), REFRESH + duration
for a capped timed core ("1 QUICKFIRE REFRESH 12s"), "SALVAGES +500"
for a full instant — under "FORGE BANKED — F FOR DETAILS · 1/2 TO
PICK", so pressing 1/2 to quick-pick is an informed choice, not a
blind one — F opens the full cards for the burst detail. A banked forge blocks new offers until it
is resolved, so nothing is ever consumed without a choice. The choice
header says what is actually at stake: "CHOOSE A CORE — THE OTHER IS
LOST THIS RUN" for a new core, "CHOOSE — A NEW CORE IS AT STAKE" when
only one side is new, and "CHOOSE AN UPGRADE" when both cores are
already owned.

**Combo & scoring.** Kills within 2.5 s extend the chain; the multiplier is
1 + floor(chain / 3), capped at x8. The HUD shows the next threshold
("NEXT x5 — 1 MORE KILL"); taking a hit breaks the chain ("CHAIN BROKEN").
Combo and overdrive **multiply**: with OVERDRIVE active the HUD shows the
effective scoring multiplier ("SCORE ×8 · COMBO × OVERDRIVE"). Chain and
multiplier are different stats and the result screen keeps them apart:
**MAX CHAIN** counts kills in the longest chain (e.g. 24 kills), **BEST
MULTIPLIER** is the highest multiplier reached (capped at x8) — a 24-kill
chain is x8, never "x24".

**Builds.** Four archetypes emerge from the choice cards, measured head
to head on the same seed (see TEST_RESULTS §3g/§3l/§3m): a *focused*
build (QUICKFIRE + OVERDRIVE) is the score build — overdrive multiplies
every point, so it finishes at 1,203,970 against the crowd build's
695,550 (+508,420), but it burns all 3 credits and kills bosses slower
(26/29/39 s); a *crowd* build (TRIDENT + GRAVITY) is the boss-killer
and survivor — spread shreds escorts and armor (boss kills 22/20/29 s,
armor breaks 9/8/9 s vs focused's 9/8/13 s), magnet feeds forges,
longest chains (83 vs 64), 1 continue used; a *defensive* build (AEGIS
+ QUICKFIRE) is the survivor that still scores — 817,387 on seed 7 and
728,478 on seed 11, winning both seeds, with only 1 continue on seed 11
where the focused build loses the run entirely. Its late run is the
shield's branch: the defensive policy picks AEGIS 12 of its 15 late
offers on seed 7 (6 of 15 on seed 11) — 8 of those 12 are +500 salvages
at a full charge rack and 4 restore a charge — while the focused and
crowd policies never pick it; and a *nova* build (NOVA + TRIDENT) is
the bomb-carrier — 718,453 on seed 7 and 727,897 on seed 11, winning
both, with the fastest final-boss kills (28 s / 26 s). Its bombs are an
emergency tool: the measured harness bot spends 0 bombs in both seeds
(it is rarely surrounded — 7+ enemies within 190 px almost never
happens for the orbiting bot), so for this orbiting bot with this
crowd trigger NOVA's natural-run value is the +500 salvage at a full
rack (whole-run ledger: +5,500 seed 7, +5,000 seed 11). What is
established is that this policy never spends one, not that spending one
would be unnecessary — the bomb's proven value is the forced-crowd
clear (§4c1) and the bullet-clear on use, and whether a human uses it
more often is unmeasured. The pattern
holds on a second seed (11, see TEST_RESULTS §3i/§3l/§3m): focused
again scores far higher (+407,598) but loses the run on wave 12 with
all 3 credits spent, while crowd, defensive and nova all win — the same
tradeoff, the same identities. The choice at every forge is which
identity to deepen.

**Credits & scoring.** You start with 3 credits. On game over, C spends 1
credit to reforge the ship on the same wave. Records are kept separate: the
title screen shows **BEST — NO CONTINUES** vs **CONTINUED**, plus
**BELT CLEARED · 12/12 · BEST CLEAR** once the campaign is beaten. A
continued run counts toward the continued best only — it never touches the
no-continues record. The result screen names the record it just set
(**NEW BEST CLEAR!** / **NEW NO-CONTINUE BEST!** / **NEW CONTINUED
BEST!**) and discloses credit use ("CREDITS USED: 1 — CONTINUED RUN —
COUNTS TOWARD CONTINUED BEST").

**Forge cadence & salvage.** A full run forges ~28 times — one choice
every ~15 s of *simulation* time (417 s in the Node harness; measured
median gap between fills 10–15 s across two seeds, min 1.7 s, max
37.8 s), while the staged 528 s clear includes the choice pauses and
wave banners. Each choice is a single click (or F when you are ready —
the offer waits banked meanwhile, and a banked offer never expires),
and only the open choice freezes combat, so the arcade rhythm survives:
no fill ever interrupts a fight, and the player resolves each offer on
their own schedule. A capped offer never wastes the forge: a full AEGIS
(2 charges) or a full bomb rack (3 bombs) salvages for +500 — a
consolation, not a competing reward; the *other* offered core is the
real pick that turn. Two capped instants are never offered together (a
full-AEGIS + full-NOVA pair would pay +500 either way, so one card is
swapped for a real decision). A banked offer can also be quick-picked:
pressing 1 or 2 while it waits opens it and picks in one press, with no
modal at all. The banked line names what the pick actually changes: a
new or leveling core shows its permanent value ("1 OVERDRIVE SCORE
×1.25"), while a capped timed core shows the refresh ("1 QUICKFIRE
REFRESH 12s") — the permanent label would overstate a pick that only
re-times a burst — and a full instant shows "SALVAGES +500".

**Bosses.** Three forge-bosses guard waves 4, 8 and 12 — SLAG MAW
(radial bursts + charges), RUST CHOIR (spiral + summons) and THE ANVIL
EATER (aimed spreads + sweeping laser + summons). Each wears destructible
armor plates: damage chips the armor first, and when the last plate
breaks the core is exposed and takes double damage ("ARMOR BREAK").
Killing a boss clears every enemy bullet on screen — the reward for the
kill, and why a lethal bullet that arrives after the killing shot never
lands. A boss that dies in the same step as the player is decided by
firing order — bullets resolve in the order they were fired, so a
lethal bullet fired first kills the player (a loss, not a win), while
the killing shot fired first clears the bullet and the run is won.
The rule is deterministic and documented here; the two orders are
covered by tests (TEST_RESULTS §3f).

## Files (what each one owns)

- `game/src/world.js` — simulation: entities, waves, bosses, collisions,
  scoring, forge choices (`offerForgeChoice` / `chooseForge` / `grantCore`,
  `deferForge` / `openDeferredForge`), permanent core baselines,
  continue (`continueRun`), victory (`won` → `EVENT_OVER`). All Node tests
  exercise these production functions directly.
- `game/src/render.js` — all drawing: dense HUD, boss HUD, forge-choice
  overlay, title / pause / game-over screens.
- `game/src/input.js` — keyboard + mouse; actions are consumed once per
  frame (`takeActions`), so a fast click still picks its card
  (`ACTION_CLICK` + `clickX/clickY`).
- `game/src/main.js` — game loop (steps the world only while no forge
  choice is pending) + record persistence
  (`nova-anvil-best[-clean|-clear]` in localStorage).
- `game/src/config.js` — tuning: 12 wave defs, 8 enemy types, 6 cores, 3
  bosses. `game/src/random.js` — seeded RNG. `game/src/audio.js` —
  WebAudio synth SFX.
- `game/src/shots.js` — deterministic staging for the 4 screenshots
  (`?shot=play|forge|boss|end&seed=N`, sets `window.__shotReady`;
  `?shot=win` stages the victory frame for verification only, `?shot=start`
  stages the title screen). The screenshots are staged showcase states,
  not one continuous profile: each shot sets its own score / wave / records
  so the frame reads on its own; result statistics inside a shot are
  coherent with that shot's run (e.g. the win frame's 612 ore covers its
  25 forges, the game-over frame's 384 ore covers its 8 cleared waves, its
  MAX CHAIN 24 kills earns BEST MULTIPLIER x8).

Score sits at the top, lives (hearts) and credits in the top-right corner,
the wave number top-left with a progress bar, objectives and feats on the
left, power cores + combo + bombs on the right, the forge meter and event log
along the bottom, and a boss HP bar whenever a forge-boss is up. Game over
shows the final score big, with waves cleared, kills, accuracy, best combo,
ore forged and time survived.

## Files

- `main.ts` — hand-in program (Node 22): copies `game/` + `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`
  with the vendored make.fun library. Run it locally:
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
- `game/index.html` — the page (canvas 1280×720)
- `game/src/config.js` — tuning: 12 wave defs, 8 enemy types, 6 cores, 3 bosses
- `game/src/random.js` — seeded RNG (deterministic replays via `?seed=N`)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio synth SFX (no audio assets)
- `game/src/world.js` — entities, waves, bosses, collisions, scoring, forge
- `game/src/render.js` — all drawing, including the dense HUD
- `game/src/shots.js` — deterministic staging for the 4 screenshots
  (`?shot=play|forge|boss|end&seed=N`, sets `window.__shotReady`;
  `?shot=win` stages the victory frame for verification only)
- `serve.ts` — tiny static server for local play-testing
- `screenshots/` — 4 real renders of the game's own code (1280×720):
  `1-cover.jpg` (wave 7 mid-fight), `2-forge.jpg` (the pending forge
  choice: OVERDRIVE vs GRAVITY over live wave-7 combat — the 3rd pick,
  both new cores), `3-boss.jpg` (RUST CHOIR), `4-gameover.jpg` (final
  score 31,240)
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `shots.json` — the shot list (name + query) used to capture `screenshots/`

## Test

See `TEST_RESULTS.md` for the full evidence: Node logic smoke tests (wave
clear advances, bomb, 3-hit game over), a headless-Chromium interactive play
test (click to start, move, shoot, bomb, pause — 0 console errors, 0 failed
requests), and the dossier build (byte-identical across runs).

## License

MIT — see `LICENSE`.
