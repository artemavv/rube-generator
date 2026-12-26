/*
 * A module is one stage of a machine:
 *
 *   name       shown in reports
 *   accepts    optional (port) => boolean, e.g. to require a minimum speed
 *   plan       (rng, port) => { parts, out, duration }
 *
 * plan() works in its own coordinates: the marble leaves the previous stage at
 * (0, 0) travelling towards +x. The generator mirrors and moves the result.
 *
 * A port is where a stage lets go of its marbles: { x, y, dir, speed: [min, max],
 * marbles, strays }. `marbles` is how many travel together; if a plan leaves it out, all
 * that came in go on. `strays` warns that there may be more than that.
 * Endings have no `out` port. `duration` is an estimate in seconds.
 */
import { cannon, dominoDrop, hammer, splitter } from './contraptions.js';
import { dominoes } from './dominoes.js';
import { balloon, bell, cup, flag, lamp } from './endings.js';
import { bucket, car, chimes, elevator, gate, lever, pulley, seesaw, seesawGate, spring } from './mechanical.js';
import { gap, stairs, step, switchback, waves, zigzag } from './tracks.js';

export { start } from './start.js';
export const MIDDLES = [
  step, waves, switchback, zigzag, dominoes,
  seesaw, lever, spring, gate, bucket, car, pulley, elevator, chimes,
  stairs, seesawGate, gap, cannon, dominoDrop, splitter, hammer,
];
/**
 * What the generator draws from, by weight. Wide modules rarely fit and gaps
 * need a crowd, so they get extra tries; the hammer fits almost anywhere.
 */
const WEIGHTS = {
  hammer: 1, waves: 4, dominoes: 6, car: 6, spring: 4, lever: 6, pulley: 6,
  gap: 8, dominoDrop: 10, splitter: 5, seesawGate: 4,
};
export const MIDDLE_POOL = MIDDLES.flatMap((module) => Array(WEIGHTS[module.name] ?? 2).fill(module));
/** These thin out a crowd of marbles, down to the one that an ending needs. */
export const RELAYS = [dominoes, car, gap];
/** Each is set off by a single marble. */
export const ENDINGS = [cup, bell, lamp, flag, balloon];
