# Button & Brush — Regulation Curling: 8 Stones, 10 Ends, Club/Pro AI Skip or 2P Hotseat, Curl + Sweeping Physics, Hammer Rules, Takeouts

[![rank](https://make.fun/badge/best-curling-game-20261228-2125/NHlinux-coder/curling-20261231/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/NHlinux-coder/curling-20261231/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete top-down curling match in the browser, in **Regulation** format by
default: **8 stones each per end, 10 ends** (extra end if tied), last stone —
the **hammer** — decided by the real rule: score and you give it up, blank
the end and you keep it. A **Quick** format (4 stones, 6 ends) is one click
away. You throw **RED** against the yellow AI skip at **Club** or **Pro**
difficulty — Pro is steadier and calls takeouts earlier — or pick
**2-player hotseat** and throw YELLOW for a friend on the same keyboard.

Every delivery is a three-part shot. **Aim** with the mouse while a dotted
arc previews the stone's predicted curl, including where it would come to
rest. **Set the curl** with A/D: spin bends the stone sideways, and bends it
more as it slows, the way granite actually behaves on pebbled ice. **Choose
the weight** by holding and releasing — the meter names your shot guard,
draw, hit, or peel. Then, while your stone slides, **sweep**: hold and scrub
the brush in front of it to polish the ice, carry the stone farther, and
hold its line, leaving a glossy brush trail down the sheet.

The physics is simulated, not scripted: friction, speed-dependent curl,
elastic stone-on-stone collisions with ice spray and a granite clack, hog-line
and through-the-house removals, guards, draws around cover, and firm
takeouts that drive the shot stone out the back. The AI skip calls its own
shots — drawing to the button, guarding its counting stone late in the end,
or taking yours out when you sit shot — and sweeps its own light stones.

Scoring follows the house: only the team with the closest stone scores, one
point for each stone inside the opponent's best. The arena scoreboard shows
the score, stones remaining, end, hammer, and the per-end table at all
times; each end closes with a score panel and the match with a final table
and your best winning score.

All art is procedural canvas — pebbled sheet with scratches and sheen,
painted house, bevelled speckled granite stones with coloured handles,
brush, boards, and scoreboard. All sound is synthesised WebAudio: slide
rumble that follows stone speed, brush swish, collision clack, score chime.
No network requests, no external assets; it runs from static files.

Controls: mouse aims, A/D or ←/→ set curl, W/S nudge the line, hold mouse or
SPACE and release to throw, hold and scrub (or hold SPACE) to sweep, P
pause, M mute.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / verify the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
