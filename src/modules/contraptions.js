// Larger modules that combine several mechanisms. See index.js for the coordinates.
import { arc } from '../geometry.js';
import { MARBLE_RADIUS } from '../sim/parts.js';
import { DROP_X, funnel, single, SLOPE, track, waitingMarble } from './mechanical.js';

/** The marble drops into a tilted barrel, and a spring fires it over a gap. */
export const cannon = {
  name: 'cannon',
  accepts: single,
  plan(rng) {
    const tilt = 50;
    const [ux, uy] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
    const base = [0.75, -3.5];
    // A point some way up the barrel floor, and some way above it.
    const at = (along, above) => [base[0] + ux * along - uy * above, base[1] + uy * along + ux * above];
    const width = 0.42;
    const [plungerX, plungerY] = at(0.15, 0.19);
    const guide = at(0.55, width);
    const wall = rng.range(5.6, 6.2);
    const radius = 0.9;
    const curve = arc(wall - radius, -2.8, radius, 0, -82);
    const [bx, by] = curve[curve.length - 1];
    const end = 3.1;
    const y = by - 0.14 * (bx - end);
    return {
      parts: [
        ...funnel(),
        { type: 'track', look: 'barrel', side: 'right', points: [at(-0.6, 0), at(2, 0)] },
        { type: 'track', look: 'barrel', side: 'left', points: [at(1.5, width), at(2, width)] },
        { type: 'track', look: 'barrel', side: 'right', points: [[guide[0], -1.5], guide, at(-0.6, width)] },
        { type: 'spring', x: plungerX, y: plungerY, tilt, stroke: 0.5, stiffness: 58, delay: 0.4 },
        { type: 'track', side: 'left', points: [[wall, -0.9], ...curve, [end, y]] },
      ],
      out: { x: end, y, dir: -1, speed: [1.5, 2.8] },
      duration: 5,
    };
  },
};

/** The last, bigger domino falls off the edge onto a seesaw that holds a marble. */
export const dominoDrop = {
  name: 'dominoDrop',
  accepts: ({ marbles }) => marbles <= 2,
  plan(rng) {
    const count = rng.pick([3, 4, 5]);
    const pitch = rng.range(0.27, 0.33);
    const floor = -0.8;
    const firstX = 2;
    const shelf = firstX - 0.2;
    const bigX = firstX + (count - 1) * pitch + 0.36;
    const edge = bigX + 0.02; // it overhangs, so that a light push tips it
    const pan = edge + 0.5;
    const pivot = { x: pan + 1.2, y: -2.05 };
    const pegX = pivot.x + 1.26;
    const surface = (x) => pivot.y - 0.57 - SLOPE * (x - pegX);
    const start = pivot.x + 0.45;
    const end = pegX + rng.range(0.9, 1.6);
    const marbleX = pegX - MARBLE_RADIUS - 0.01;
    const parts = [
      // The dominoes stand on a lower shelf, so the marble hits them high up and
      // tips them, instead of sliding them along.
      track([-0.4, -0.35], [shelf, floor + 0.2], [shelf, floor], [edge, floor]),
      track([pan + 0.75, -0.7], [pan + 0.6, -1.45]), // keeps the domino over the pan
      track([start, surface(start)], [end, surface(end)]),
      { type: 'frame', points: [[pivot.x - 0.25, pivot.y - 0.6], [pivot.x, pivot.y], [pivot.x + 0.25, pivot.y - 0.6]] },
      { type: 'lever', ...pivot, wide: true },
      waitingMarble(marbleX, surface(marbleX)),
      { type: 'domino', x: bigX, y: floor, size: { width: 0.14, height: 0.8 } },
    ];
    // They grow along the row, so that the small push tips the big one.
    for (let i = 0; i < count; i++) {
      const size = { width: 0.1 + (0.03 * i) / count, height: 0.62 + (0.15 * i) / count };
      parts.push({ type: 'domino', x: firstX + i * pitch, y: floor, size });
    }
    return {
      parts,
      out: { x: end, y: surface(end), dir: 1, speed: [1, 2], marbles: 1 },
      duration: 5,
    };
  },
};

/**
 * The marble lifts a yoke off two others, on either side of a ridge. One goes
 * on. The other ends in a cup, or tips a lever that lets out one more marble.
 */
export const splitter = {
  name: 'splitter',
  accepts: single,
  plan(rng) {
    const basket = { x: DROP_X, y: -2 };
    const ridge = { x: basket.x + 1.9, y: -3.1 };
    const surface = (x) => ridge.y - SLOPE * Math.abs(x - ridge.x);
    const left = ridge.x - 1;
    const toCup = rng.next() < 0.5;
    const right = ridge.x + (toCup ? rng.range(1, 2) : 1);
    const parts = [
      ...funnel(),
      track([left, surface(left)], [ridge.x, ridge.y], [right, surface(right)]),
      { type: 'hoist', ...basket, gateX: 1.9, gateY: ridge.y + 0.2 - basket.y, lift: 0.5, yoke: true },
      waitingMarble(ridge.x - 0.225, surface(ridge.x - 0.225)),
      waitingMarble(ridge.x + 0.225, surface(ridge.x + 0.225)),
    ];
    if (toCup) {
      const floor = -4.7;
      parts.push({ type: 'track', look: 'cup', side: 'right', points: [[0.75, floor + 1], [0.83, floor], [1.82, floor], [1.9, floor + 0.7]] });
      return {
        parts,
        out: { x: right, y: surface(right), dir: 1, speed: [1, 2], marbles: 1 },
        duration: 3.5,
      };
    }
    const pivot = { x: 2.37, y: -4.4 };
    const pegX = pivot.x + 1.26;
    const lower = (x) => pivot.y - 0.57 - SLOPE * (x - pegX);
    const end = pegX + rng.range(2, 2.8);
    const marbleX = pegX - MARBLE_RADIUS - 0.01;
    parts.push(
      track([pivot.x + 0.45, lower(pivot.x + 0.45)], [end, lower(end)]),
      { type: 'frame', points: [[pivot.x, pivot.y], [pivot.x, pivot.y - 1.1]] },
      { type: 'lever', ...pivot },
      waitingMarble(marbleX, lower(marbleX)),
    );
    return {
      parts,
      out: { x: end, y: lower(end), dir: 1, speed: [1, 2.4], marbles: 2 },
      duration: 4.5,
    };
  },
};

/** A nudge topples a standing hammer, which swings down and hits a marble. */
export const hammer = {
  name: 'hammer',
  accepts: ({ speed, marbles }) => speed[0] >= 1 && marbles === 1,
  plan(rng) {
    const surface = (x) => -0.6 - 0.12 * (x + 0.4);
    const stop = 2.6;
    const pivot = { x: 2.2, y: surface(2.2) - 0.09 };
    const floor = pivot.y - 1.1 - MARBLE_RADIUS - 0.005;
    const marbleX = pivot.x - 0.36;
    const edge = marbleX - 0.03;
    const end = edge - rng.range(1.5, 3);
    const y = floor - 0.14 * (edge - end);
    return {
      parts: [
        track([-0.4, surface(-0.4)], [stop, surface(stop)], [stop, surface(stop) + 0.4]),
        { type: 'track', side: 'left', points: [[pivot.x - 0.05, floor], [edge, floor], [end, y]] },
        { type: 'hammer', ...pivot },
        { type: 'marble', waiting: true, x: marbleX, y: floor + MARBLE_RADIUS + 0.005 },
      ],
      out: { x: end, y, dir: -1, speed: [1.5, 3.5], marbles: 1 },
      duration: 3.5,
    };
  },
};
