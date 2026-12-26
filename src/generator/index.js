import { boundsOf, closerThan } from '../geometry.js';
import { ENDINGS, MIDDLE_POOL, start } from '../modules/index.js';
import { Rng } from '../rng.js';
import { buildParts, partOutline, placePart } from '../sim/parts.js';

const COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#d68910', '#148f77'];
const MAIN_COLUMN = [-7.5, 7.5]; // machines wind down the page inside this
const SIDE_WIDTH = 10;
const SIDE_CHANCE = 0.4; // of a second track running alongside
const MIN_GAP = 0.42; // between stages: lets a marble (0.34 wide) through
const JOINT_GAP = 0.2; // between a stage and the one feeding it
const PATH_GAP = 0.2; // between a marble's flight path and other stages
const TRIES_PER_STAGE = 14;
const TRIES_PER_LAYOUT = 600;
const TARGET_SECONDS = [15, 36];
const SIDE_SECONDS = [8, 15];

/** Where the marble's centre may fly after leaving a port. */
function flightPaths({ x, y, dir, speed }) {
  return speed.map((v) =>
    [0.12, 0.2, 0.28].map((t) => [x + dir * v * t, y + 0.17 - 5 * t * t]),
  );
}

/**
 * Places a module at a port, or returns null if it doesn't fit in the column
 * there. The last of `stages` is the one that feeds it, unless it's a start.
 */
export function placeStage(module, rng, port, stages, column = MAIN_COLUMN) {
  const plan = module.plan(rng, port);
  const parts = plan.parts.map((part) => placePart(part, port));
  const solids = parts.map(partOutline).filter(Boolean);
  const box = boundsOf(solids.flat());
  if (box.minX < column[0] || box.maxX > column[1]) return null;

  const incoming = stages.length ? flightPaths(port) : [];
  for (const other of stages) {
    const feeder = other === stages[stages.length - 1];
    const gap = feeder ? JOINT_GAP : MIN_GAP;
    for (const theirs of other.solids) {
      if (solids.some((ours) => closerThan(ours, theirs, gap))) return null;
      if (!feeder && incoming.some((path) => closerThan(path, theirs, PATH_GAP))) return null;
    }
    // Our walls must not block a marble flying between two earlier stages.
    for (const path of other.incoming) {
      if (solids.some((ours) => closerThan(ours, path, PATH_GAP))) return null;
    }
  }
  const out = plan.out && {
    x: port.x + port.dir * plan.out.x,
    y: port.y + plan.out.y,
    dir: port.dir * plan.out.dir,
    speed: plan.out.speed,
    marbles: plan.out.marbles ?? port.marbles,
  };
  return { name: module.name, parts, solids, box, incoming, in: port, out, duration: plan.duration };
}

/** Chains stages until the target duration, backing up when one doesn't fit. */
function layOut(rng, column, seconds) {
  const target = rng.range(...seconds);
  const ending = rng.pick(ENDINGS);
  const middle = (column[0] + column[1]) / 2;
  const spread = (column[1] - column[0]) / 5;
  const origin = { x: middle + rng.range(-spread, spread), y: 0, dir: rng.pick([1, -1]) };
  let triesLeft = TRIES_PER_LAYOUT;

  const extend = (stages, seconds) => {
    const port = stages[stages.length - 1].out;
    const atTarget = seconds + 2 >= target;
    for (let i = 0; i < TRIES_PER_STAGE && triesLeft-- > 0; i++) {
      const module = atTarget ? ending : rng.pick(MIDDLE_POOL);
      // Three of the same in a row is dull.
      if (stages.slice(-2).filter((s) => s.name === module.name).length === 2) continue;
      if (module.accepts && !module.accepts(port)) continue;
      const stage = placeStage(module, rng, port, stages, column);
      if (!stage) continue;
      const next = [...stages, stage];
      const done = atTarget ? next : extend(next, seconds + stage.duration);
      if (done) return done;
    }
    return null;
  };

  const first = placeStage(start, rng, origin, [], column);
  return first && extend([first], first.duration);
}

function layOutWithRetries(rng, column, seconds) {
  for (let i = 0; i < 50; i++) {
    const stages = layOut(rng.fork(`layout-${i}`), column, seconds);
    if (stages) return stages;
  }
  return null;
}

/** A shorter track in a column of its own, next to the main one, if it fits. */
function layOutSide(rng, main) {
  const { minX, maxX } = boundsOf(main.flatMap((stage) => stage.solids.flat()));
  const column = rng.next() < 0.5
    ? [minX - 0.6 - SIDE_WIDTH, minX - 0.6]
    : [maxX + 0.6, maxX + 0.6 + SIDE_WIDTH];
  return layOutWithRetries(rng, column, SIDE_SECONDS) ?? [];
}

/** Colours everything, and swaps one or two of the marbles for billiard balls. */
function decorate(rng, parts) {
  for (const part of parts) part.color = rng.pick(COLORS);
  const marbles = parts.filter((part) => part.type === 'marble');
  const count = Math.min(rng.pick([1, 2]), marbles.length - 1);
  for (let i = 0; i < count; i++) {
    const [marble] = marbles.splice(Math.floor(rng.next() * marbles.length), 1);
    marble.billiard = 1 + Math.floor(rng.next() * 15);
  }
}

/**
 * `stages` is the main track, whose ending decides the run. `sideStages` may
 * be empty.
 */
export function generateMachine(seed) {
  const root = new Rng(seed);
  const stages = layOutWithRetries(root, MAIN_COLUMN, TARGET_SECONDS);
  if (!stages) throw new Error(`No layout found for seed ${seed}`);
  const sideRng = root.fork('side');
  const sideStages = sideRng.next() < SIDE_CHANCE ? layOutSide(sideRng, stages) : [];
  for (const stage of sideStages) for (const part of stage.parts) part.minor = true;

  const all = [...stages, ...sideStages];
  const parts = all.flatMap((stage) => stage.parts);
  decorate(root.fork('looks'), parts);
  return {
    stages,
    sideStages,
    bounds: boundsOf(all.flatMap((stage) => stage.solids.flat())),
    build: (sim) => buildParts(sim, parts),
  };
}
