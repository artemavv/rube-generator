import { arc } from '../geometry.js';

/** The chute where the only starting marble begins. Ends at the origin. */
export const start = {
  name: 'start',
  plan(rng) {
    const length = rng.range(2.5, 4.5);
    const slope = 0.16;
    const x = -length;
    const y = length * slope;
    return {
      parts: [
        {
          type: 'track',
          side: 'right',
          points: [[x - 0.4, y + 0.9], ...arc(x, y + 0.4, 0.4, 180, 261), [0, 0]],
        },
        { type: 'marble', x: x + 0.6, y: slope * (length - 0.6) + 0.175 },
      ],
      out: { x: 0, y: 0, dir: 1, speed: [1.2, 2.6], marbles: 1 },
      duration: 2.5,
    };
  },
};
