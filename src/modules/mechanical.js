// Modules built around a mechanism. See index.js for the coordinates.
import { MARBLE_RADIUS } from '../sim/parts.js';

export const track = (...points) => ({ type: 'track', side: 'right', points });
export const SLOPE = 0.16;

/** A marble waiting on a slope of SLOPE, at a given height of the surface. */
export const waitingMarble = (x, surface) => ({
  type: 'marble', waiting: true, x, y: surface + MARBLE_RADIUS * 1.013 + 0.005,
});

/** Marbles in a row, the first of them held back at x. */
function waitingRow(count, x, surface) {
  const spacing = MARBLE_RADIUS * 2 + 0.01;
  return Array.from({ length: count }, (_, i) => waitingMarble(x - i * spacing, surface(x - i * spacing)));
}

export const single = ({ marbles }) => marbles === 1;

/** Catches a marble at any speed and drops it straight down at DROP_X. */
export const DROP_X = 1.1;
export const funnel = () => [
  track([-0.3, -0.55], [0.84, -1.15]),
  { type: 'track', side: 'left', points: [[2.3, 0.5], [2.3, -0.5], [1.36, -1.15]] },
];

/** The marble rolls over the pivot and the plank tips to let it off. */
export const seesaw = {
  name: 'seesaw',
  accepts: ({ speed }) => speed[0] >= 1,
  plan() {
    const pivot = { x: 2.2, y: -0.74 };
    return {
      parts: [
        track([-0.4, -0.5], [0.88, -0.71]),
        { type: 'frame', points: [[pivot.x - 0.3, pivot.y - 0.6], [pivot.x, pivot.y], [pivot.x + 0.3, pivot.y - 0.6]] },
        { type: 'seesaw', ...pivot },
      ],
      out: { x: pivot.x + 1.07, y: pivot.y - 0.24, dir: 1, speed: [1.2, 2.6] },
      duration: 2,
    };
  },
};

/** The marble weighs down one arm; the other lifts a peg off waiting ones. */
export const lever = {
  name: 'lever',
  accepts: single, // a second one would spill over
  plan(rng) {
    const pivot = { x: 2, y: -2 };
    const floor = pivot.y - 0.57; // surface height under the peg
    const pegX = pivot.x + 1.26;
    const surface = (x) => floor - SLOPE * (x - pegX);
    const end = pegX + rng.range(1, 2.2);
    const start = pivot.x + 0.15;
    const marbleX = pegX - MARBLE_RADIUS - 0.01;
    const waiting = waitingRow(rng.pick([1, 2, 3, 3]), marbleX, surface);
    return {
      parts: [
        ...funnel(),
        track([start, surface(start)], [end, surface(end)]),
        { type: 'frame', points: [[pivot.x, pivot.y], [pivot.x, pivot.y - 1.1]] },
        { type: 'lever', ...pivot },
        ...waiting,
      ],
      out: { x: end, y: surface(end), dir: 1, speed: [1, 2], marbles: waiting.length },
      duration: 3,
    };
  },
};

/** A hanging flap that the marble pushes open. */
export const gate = {
  name: 'gate',
  accepts: ({ speed }) => speed[0] >= 1,
  plan(rng) {
    const length = rng.range(3, 4.5);
    const surface = (x) => -0.6 - SLOPE * (x + 0.4);
    const x = 2;
    const y = surface(x) + 0.7;
    return {
      parts: [
        track([-0.4, surface(-0.4)], [length, surface(length)]),
        { type: 'flap', x, y },
      ],
      out: { x: length, y: surface(length), dir: 1, speed: [1.2, 2.8] },
      duration: 2,
    };
  },
};

/** A bucket that tips over when the marble lands in it. */
export const bucket = {
  name: 'bucket',
  accepts: single, // two side by side would balance it
  plan(rng) {
    const pivot = { x: DROP_X + 0.08, y: -2.2 };
    const floor = pivot.y - 1.15;
    const left = pivot.x - 0.5;
    const end = pivot.x + rng.range(2, 3.5);
    return {
      parts: [
        ...funnel(),
        { type: 'bucket', ...pivot },
        track([left, floor + 0.4], [left, floor], [end, floor - SLOPE * (end - left)]),
      ],
      out: { x: end, y: floor - SLOPE * (end - left), dir: 1, speed: [1.2, 2.6] },
      duration: 3,
    };
  },
};

/** A knocked toy car runs along the track and bumps the next marble. */
export const car = {
  name: 'car',
  accepts: ({ speed }) => speed[0] >= 1,
  plan(rng) {
    const floor = -0.85;
    const carX = 2;
    const marbleX = carX + rng.range(1.3, 2.4);
    const edge = marbleX + 0.03; // the slope starts right in front of the marble
    const end = edge + rng.range(1.2, 2.2);
    const barX = marbleX - 0.08; // stops the cab, but the marble fits below
    const y = floor - SLOPE * (end - edge);
    return {
      parts: [
        track([-0.4, -0.55], [1.2, floor], [edge, floor], [end, y]),
        { type: 'car', x: carX, y: floor },
        track([barX, floor + 1.1], [barX, floor + 0.42]),
        { ...waitingMarble(marbleX, floor), y: floor + MARBLE_RADIUS + 0.005 },
      ],
      out: { x: end, y, dir: 1, speed: [1, 2.2], marbles: 1 },
      duration: 3,
    };
  },
};

/** The marble sinks in a basket, which pulls up a gate through a pulley. */
export const pulley = {
  name: 'pulley',
  accepts: single, // a second one would spill over
  plan(rng) {
    const basket = { x: DROP_X, y: -2 };
    const gateX = basket.x + 1.4;
    const floor = -3.2; // leaves room for the row under the sunken basket
    const surface = (x) => floor - SLOPE * (x - gateX);
    const start = gateX - 1.5;
    const end = gateX + rng.range(1, 2.2);
    const marbleX = gateX - 0.045 - MARBLE_RADIUS - 0.01;
    const waiting = waitingRow(rng.pick([1, 2, 3, 4, 4]), marbleX, surface);
    return {
      parts: [
        ...funnel(),
        track([start, surface(start)], [end, surface(end)]),
        { type: 'hoist', ...basket, gateX: 1.4, gateY: floor + 0.27 - basket.y, lift: 0.5 },
        ...waiting,
      ],
      out: { x: end, y: surface(end), dir: 1, speed: [1, 2], marbles: waiting.length },
      duration: 3,
    };
  },
};

/** The marble rides a counterweighted platform down a shaft. */
export const elevator = {
  name: 'elevator',
  accepts: ({ marbles }) => marbles <= 2,
  plan(rng) {
    const travel = rng.range(1.2, 2.6);
    const top = -1.85;
    const bottom = top - travel;
    const [left, right] = [DROP_X - 0.38, DROP_X + 0.38];
    const end = right + rng.range(1.5, 3);
    const y = bottom - 0.1 - SLOPE * (end - right);
    return {
      parts: [
        ...funnel(),
        { type: 'track', side: 'right', points: [[left, -1.45], [left, bottom - 0.15]] },
        { type: 'track', side: 'left', points: [[right, -1.33], [right, bottom + 0.45]] },
        track([right + 0.02, bottom - 0.1], [end, y]),
        { type: 'elevator', x: DROP_X, y: top, travel },
      ],
      out: { x: end, y, dir: 1, speed: [1.2, 2.4] },
      duration: 4,
    };
  },
};

/** A spring plunger shoots the marble up over a hill, regaining height. */
export const spring = {
  name: 'spring',
  accepts: single, // it can't launch the weight of two
  plan(rng) {
    const floor = -1.95;
    const rise = rng.range(0.6, 1);
    const hillStart = 2;
    const crest = hillStart + 2;
    const end = crest + rng.range(1.2, 2);
    const points = [[-0.35, floor], [0.8, floor], [1.4, floor + 0.05], [hillStart, floor + 0.05]];
    for (let i = 1; i <= 16; i++) {
      const t = i / 16;
      points.push([hillStart + 2 * t, floor + 0.05 + (rise * (1 - Math.cos(t * Math.PI))) / 2]);
    }
    const y = floor + 0.05 + rise - SLOPE * (end - crest);
    points.push([end, y]);
    return {
      parts: [
        ...funnel(),
        track(...points),
        { type: 'spring', x: 0.45, y: floor + 0.18, stroke: 0.5, stiffness: 45 + 25 * rise },
      ],
      out: { x: end, y, dir: 1, speed: [1.2, 3] },
      duration: 3,
    };
  },
};

/** Hanging rods that the marble brushes past. */
export const chimes = {
  name: 'chimes',
  accepts: ({ speed }) => speed[0] >= 1,
  plan(rng) {
    const rods = rng.pick([3, 4, 5]);
    const surface = (x) => -0.6 - SLOPE * (x + 0.4);
    const x = 2;
    const y = surface(x) + 0.98;
    const last = x + (rods - 1) * 0.42;
    const length = last + rng.range(1, 1.8);
    const beam = (bx) => [bx, y - SLOPE * (bx - x) + 0.03];
    return {
      parts: [
        track([-0.4, surface(-0.4)], [length, surface(length)]),
        { type: 'frame', points: [beam(x - 0.25), beam(last + 0.25)] },
        { type: 'chimes', x, y, rods, slope: SLOPE },
      ],
      out: { x: length, y: surface(length), dir: 1, speed: [1.2, 2.6] },
      duration: 2.8,
    };
  },
};

/** A marble landing on one side turns the seesaw, letting out another below. */
export const seesawGate = {
  name: 'seesawGate',
  accepts: single,
  plan(rng) {
    const pivot = { x: 1.78, y: -2.95 }; // the tilted pan opens right below the funnel
    const tip = { x: 3.08, y: -3.84 }; // where the shut end meets the track
    const surface = (x) => tip.y - SLOPE * (x - tip.x);
    const start = 1.95;
    const end = tip.x + rng.range(0.9, 2);
    return {
      parts: [
        ...funnel(),
        // A chute, so that the marble falls straight into the pan.
        track([0.84, -1.42], [0.84, -1.95]),
        { type: 'track', side: 'left', points: [[1.36, -1.42], [1.36, -1.95]] },
        track([start, surface(start)], [end, surface(end)]),
        { type: 'frame', points: [[pivot.x - 0.22, pivot.y - 0.6], [pivot.x, pivot.y], [pivot.x + 0.22, pivot.y - 0.6]] },
        { type: 'seesawGate', ...pivot },
        waitingMarble(2.16, surface(2.16)),
      ],
      out: { x: end, y: surface(end), dir: 1, speed: [1, 2.2], marbles: 1 },
      duration: 3,
    };
  },
};
