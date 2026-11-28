![make.fun](https://make.fun/badge/turkey-run-game-01.svg)
[![rank](https://make.fun/badge/turkey-run-game-01/hadiba924-prog/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/hadiba924-prog/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

# Gobble Dash — A Turkey's Great Thanksgiving Escape

Tilly the turkey is on the Thanksgiving menu. Help her run **1000 metres**
from the farmyard, through the barn yard, past the kitchen itself, and into
the forest — while Farmer Bram chases her down and the ovens and carving
knives do their worst.

An original browser game built for the
[make.fun turkey escape game bounty](https://make.fun/bounty/turkey-run-game-01):
all art is vector art drawn in code, all sounds are synthesized live with
WebAudio, and every line of code was written for this entry. No images, no
audio files, no network requests — the whole game is static files under
`game/` and plays offline in a desktop browser.

## How to play

Open `game/index.html` from any static server (for example
`npx serve game`, or `python3 -m http.server` inside `game/`), or just open
the file in Chrome.

| Key | Action |
| --- | --- |
| ↑ / ↓ or W / S | Switch lane |
| Space | Jump (clears hay bales and fences) |
| ↓ while jumping | Slam down fast |
| Click | Jump too |
| P | Pause |
| M | Mute |
| R / Enter | Run again after an ending |

On the title and end screens, click the big buttons — or press Enter.

## The run

- **3 lives (hearts).** Every stumble into an obstacle costs one heart —
  and Farmer Bram closes in.
- **The farmer meter.** Stumble and he gains on you; eat corn and clean
  running push him back. If he reaches you, dinner is served.
- **Dodge or jump.** Hay bales and fences are low: jump them. Ovens are
  tall: switch lanes. Carving knives hang, telegraph with a `!`, then drop
  into your lane — get out of the way.
- **Corn, drumsticks, pie.** Corn is +10 points, a golden drumstick +50, a
  pumpkin pie slice restores a heart.
- **Three stages, one escape.** Farmyard (0m) → Barn Yard (300m) → Kitchen
  Dash (650m). Each stage is faster, with more knives and ovens. Reach
  1000m and Tilly is free.

## Screenshots

The cover and the three screens below are real renders of the game running
in a desktop browser, taken with the game's own deterministic `?shot=`
mode (`title`, `play`, `caught`, `escaped` with a fixed seed).

## Layout

```
main.ts            entry program: copies game/ + screenshots/ to the output
                   directory and writes dossier.json (buildDossier)
vendor/
  makefun-game.ts  the kit's dossier library, copied unchanged
game/
  index.html       page shell + canvas
  src/
    config.js      every tunable number (speeds, lanes, stages, palette)
    random.js      seeded RNG for deterministic runs
    audio.js       synthesized WebAudio sounds (gobble, jump, fanfare…)
    input.js       keyboard + mouse, clickable canvas buttons
    world.js       entities, spawning, collisions, the farmer's chase
    render.js      all drawing: turkey, farmer, farm, kitchen, HUD, screens
    main.js        game loop, state machine, ?shot= screenshot mode
screenshots/      1-title, 2-play, 3-caught, 4-escaped (1280×720 JPEG)
```

## License

MIT — see [LICENSE](LICENSE).
