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
 * A port is where a stage lets go of its marble: { x, y, dir, speed: [min, max] }.
 * Endings have no `out` port. `duration` is an estimate in seconds.
 */
import { dominoes } from './dominoes.js';
import { bell, cup } from './endings.js';
import { step, switchback, waves, zigzag } from './tracks.js';

export { start } from './start.js';
// Listed twice = tried twice as often. Dominoes are wide, so they rarely fit.
export const MIDDLES = [step, waves, switchback, zigzag, dominoes, dominoes, dominoes];
export const ENDINGS = [cup, bell];
