import { arc } from '../geometry.js';

/** The chute where one to three marbles begin. Ends at the origin. */
export const start = {
  name: 'start',
  plan(rng) {
    const length = rng.range(2.5, 4.5);
    const slope = 0.16;
    const x = -length;
    const y = length * slope;
    const marbles = Array.from({ length: rng.pick([1, 1, 1, 2, 2, 3]) }, (_, i) => {
      const behind = length - 0.6 - i * 0.42;
      return { type: 'marble', x: -behind, y: slope * behind + 0.175 };
    });
    return {
      parts: [
        {
          type: 'track',
          side: 'right',
          points: [[x - 0.4, y + 0.9], ...arc(x, y + 0.4, 0.4, 180, 261), [0, 0]],
        },
        ...marbles,
      ],
      out: { x: 0, y: 0, dir: 1, speed: [1.2, 2.6], marbles: marbles.length },
      duration: 2.5,
    };
  },
};
