import { Rng } from '../rng.js';
import { addMarble, addTrack, arc, finishWhenInside } from '../sim/parts.js';

const MARBLE_COLORS = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#d68910', '#148f77'];

/**
 * Milestone 1: every seed gets the same hand-built track, and the seed only
 * picks the marble colour and the physics noise. Milestone 2 replaces the body
 * of this function with the module-chaining generator.
 */
export function generateMachine(seed) {
  const color = new Rng(seed).fork('looks').pick(MARBLE_COLORS);

  return {
    bounds: { minX: -1.6, maxX: 9.4, minY: -0.2, maxY: 11 },
    build(sim) {
      addTrack(sim, [[0, 10.7], ...arc(0.4, 10.2, 0.4, 180, 260), [5, 9]], 'right');
      addTrack(sim, [[8, 9.2], ...arc(7, 8.6, 1, 0, -82), [1.8, 6.9]], 'left');
      addTrack(sim, [[-1, 7], ...arc(0, 6.3, 1, 180, 262), [5, 4.6]], 'right');
      addTrack(sim, [[8, 4.6], ...arc(7, 4, 1, 0, -82), [2.6, 2.4]], 'left');
      const cup = { minX: 0, maxX: 1.4, minY: 0, maxY: 0.9 };
      addTrack(
        sim,
        [[cup.minX, cup.maxY], [cup.minX, cup.minY], [cup.maxX, cup.minY], [cup.maxX, cup.maxY]],
        'right',
      );
      const marble = addMarble(sim, { x: 0.6, y: 10.3, color });
      finishWhenInside(sim, marble, cup);
    },
  };
}
