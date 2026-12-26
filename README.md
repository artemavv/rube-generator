# Rube Goldberg machine generator

Enter a seed number and get a marble machine, simulated in the browser. The same
seed always builds the same machine. Not every run succeeds: joints jam and
marbles go astray. Reset starts a new attempt, which may turn out differently.

## Use

Open `dist/index.html` in a desktop browser. It is one self-contained file and
needs no server.

| Control | Key |
|---|---|
| Start / Pause | Space |
| Back / forward 5 seconds | ← / → |
| Reset (new attempt) | R |
| Fit view | F |
| Sound on / off | M |

Drag to pan, and scroll to zoom.

## Develop

Needs Node 20 or later.

    npm install
    npm run build      # src/ -> dist/index.html
    npm test
    node tools/batch.js 1000         # run seeds 1-1000: finish rate, failures per stage
    node tools/batch.js 500 2001     # 500 seeds, starting from 2001
    node tools/bench.js [module]     # test each stage alone at several speeds

Run `npm run build` after every change: the page is not updated otherwise.

## How it works

- `src/generator/` chains stages from a start chute to an ending, and backs up
  when one doesn't fit.
- `src/modules/` holds the stages. `index.js` there explains what one consists of.
- `src/sim/` runs the physics (Planck.js, 120 steps per second) and records every
  frame. Rewinding reads the recording.
- `src/render/` draws on a canvas, and `src/ui/` has sound, panning and zooming.

One marble starts and one reaches the ending. Levers and pulleys may release two
in between; dominoes and toy cars bring that back to one.

## Tune

| What | Where |
|---|---|
| How often runs fail | `JAM_CHANCE` in `src/sim/mechanisms.js` |
| Length of a run | `TARGET_SECONDS` in `src/generator/index.js` |
| How common each stage is | `MIDDLE_POOL` in `src/modules/index.js` |
| Width of the machines | `COLUMN` in `src/generator/index.js` |

## Good to know

- Changing the generator or the modules changes which machine a seed builds.
- Browsers round some calculations differently, so the same attempt can differ
  slightly between, say, Firefox and Chrome.
