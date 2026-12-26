import { MARBLE_RADIUS } from '../sim/parts.js';

/** The marble topples a row of dominoes, and the last one releases a new marble. */
export const dominoes = {
  name: 'dominoes',
  accepts: ({ speed }) => speed[0] >= 0.9,
  plan(rng) {
    const count = Math.floor(rng.range(6, 13));
    const pitch = rng.range(0.27, 0.34);
    const top = -0.55;
    const floor = -0.8;
    const firstX = 2;
    const marbleX = firstX + (count - 1) * pitch + 0.45;
    // The slope starts right in front of the marble: a slight nudge releases it.
    const edge = marbleX + 0.03;
    const length = edge + rng.range(1.2, 2.4);
    const slope = 0.16;
    const y = floor - slope * (length - edge);
    const parts = [
      { type: 'track', side: 'right', points: [[-0.4, top], [1.2, floor], [edge, floor], [length, y]] },
      { type: 'marble', x: marbleX, y: floor + MARBLE_RADIUS + 0.005, waiting: true },
    ];
    for (let i = 0; i < count; i++) {
      parts.push({ type: 'domino', x: firstX + i * pitch, y: floor });
    }
    return { parts, out: { x: length, y, dir: 1, speed: [1, 2.6], marbles: 1 }, duration: 2.5 + count * 0.15 };
  },
};
