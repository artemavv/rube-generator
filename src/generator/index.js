import { boundsOf, closerThan } from '../geometry.js';
import { ENDINGS, MIDDLE_POOL, start } from '../modules/index.js';
import { Rng } from '../rng.js';
import { buildParts, partOutline, placePart } from '../sim/parts.js';

const COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#d68910', '#148f77'];
const HALF_WIDTH = 7.5; // machines wind down the page inside this column
const MIN_GAP = 0.42; // between stages: lets a marble (0.34 wide) through
const JOINT_GAP = 0.2; // between a stage and the one feeding it
const PATH_GAP = 0.2; // between a marble's flight path and other stages
const TRIES_PER_STAGE = 14;
const TRIES_PER_LAYOUT = 600;
const TARGET_SECONDS = [15, 36];

/** Where the marble's centre may fly after leaving a port. */
function flightPaths({ x, y, dir, speed }) {
  return speed.map((v) =>
    [0.12, 0.2, 0.28].map((t) => [x + dir * v * t, y + 0.17 - 5 * t * t]),
  );
}

/** Places a module at a port, or returns null if it doesn't fit there. */
export function placeStage(module, rng, port, stages) {
  const plan = module.plan(rng, port);
  const parts = plan.parts.map((part) => placePart(part, port));
  const solids = parts.map(partOutline).filter(Boolean);
  const box = boundsOf(solids.flat());
  if (box.minX < -HALF_WIDTH || box.maxX > HALF_WIDTH) return null;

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
  };
  return { name: module.name, parts, solids, box, incoming, in: port, out, duration: plan.duration };
}

/** Chains stages until the target duration, backing up when one doesn't fit. */
function layOut(rng) {
  const target = rng.range(...TARGET_SECONDS);
  const ending = rng.pick(ENDINGS);
  const origin = { x: rng.range(-3, 3), y: 0, dir: rng.pick([1, -1]) };
  let triesLeft = TRIES_PER_LAYOUT;

  const extend = (stages, seconds) => {
    const port = stages[stages.length - 1].out;
    const atTarget = seconds + 2 >= target;
    for (let i = 0; i < TRIES_PER_STAGE && triesLeft-- > 0; i++) {
      const module = atTarget ? ending : rng.pick(MIDDLE_POOL);
      // Three of the same in a row is dull.
      if (stages.slice(-2).filter((s) => s.name === module.name).length === 2) continue;
      if (module.accepts && !module.accepts(port)) continue;
      const stage = placeStage(module, rng, port, stages);
      if (!stage) continue;
      const next = [...stages, stage];
      const done = atTarget ? next : extend(next, seconds + stage.duration);
      if (done) return done;
    }
    return null;
  };

  const first = placeStage(start, rng, origin, []);
  return first && extend([first], first.duration);
}

export function generateMachine(seed) {
  const root = new Rng(seed);
  let stages = null;
  for (let i = 0; !stages && i < 50; i++) stages = layOut(root.fork(`layout-${i}`));
  if (!stages) throw new Error(`No layout found for seed ${seed}`);

  const looks = root.fork('looks');
  const parts = stages.flatMap((stage) => stage.parts);
  for (const part of parts) {
    if (part.type === 'marble' || part.type === 'car') part.color = looks.pick(COLORS);
  }

  return {
    stages,
    bounds: boundsOf(stages.flatMap((stage) => stage.solids.flat())),
    build: (sim) => buildParts(sim, parts),
  };
}
