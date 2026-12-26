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
 * marbles }. `marbles` is how many travel together; if a plan leaves it out, all
 * that came in go on.
 * Endings have no `out` port. `duration` is an estimate in seconds.
 */
import { dominoes } from './dominoes.js';
import { balloon, bell, cup, flag, lamp } from './endings.js';
import { bucket, car, chimes, elevator, gate, lever, pulley, seesaw, spring } from './mechanical.js';
import { step, switchback, waves, zigzag } from './tracks.js';

export { start } from './start.js';
export const MIDDLES = [
  step, waves, switchback, zigzag, dominoes,
  seesaw, lever, spring, gate, bucket, car, pulley, elevator, chimes,
];
/**
 * What the generator draws from. Wide modules rarely fit, so they get extra
 * tries, and so do the lever and pulley, which can put two marbles in play.
 */
export const MIDDLE_POOL = [
  ...MIDDLES, waves, dominoes, dominoes, car, car, spring, lever, lever, pulley, pulley,
];
/** Any number of marbles may arrive at these, but only one leaves. */
export const RELAYS = [dominoes, car];
/** Each is set off by a single marble. */
export const ENDINGS = [cup, bell, lamp, flag, balloon];
