// The things machines are made of. A machine is plain data: a list of parts
// { type, ... } in world coordinates. For each type this file knows how to
// mirror and move it, which space it takes up, and how to build its physics.
import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2 } from 'planck';
import { offset } from '../geometry.js';
import { MARBLE_CATEGORY, mechanisms } from './mechanisms.js';

export const TRACK_THICKNESS = 0.16;
export const MARBLE_RADIUS = 0.17;
export const DOMINO = { width: 0.1, height: 0.62 };
// Bell outline, hanging from its pivot at (0, 0).
export const BELL = [
  [-0.09, -0.08], [0.09, -0.08], [0.2, -0.22], [0.24, -0.6], [0.36, -0.78],
  [-0.36, -0.78], [-0.24, -0.6], [-0.2, -0.22],
];

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

/** Moves a part from module coordinates (travelling towards +x) to the world. */
export function placePart(part, { x, y, dir }) {
  const at = ([px, py]) => [x + dir * px, y + py];
  const placed = { ...part, dir };
  if (part.points) placed.points = part.points.map(at);
  if (part.side && dir < 0) placed.side = part.side === 'left' ? 'right' : 'left';
  if (part.x !== undefined) [placed.x, placed.y] = at([part.x, part.y]);
  return placed;
}

/** The space a part occupies, as closed polylines. */
export function partOutline(part) {
  if (mechanisms[part.type]) return mechanisms[part.type].outline(part);
  const { x, y } = part;
  switch (part.type) {
    case 'track': {
      const back = offset(part.points, TRACK_THICKNESS, part.side === 'left' ? 1 : -1);
      return [...part.points, ...back.reverse(), part.points[0]];
    }
    case 'domino': {
      const { width, height } = { ...DOMINO, ...part.size };
      return rect(x - width / 2, y, x + width / 2, y + height);
    }
    case 'marble':
      return rect(x - MARBLE_RADIUS, y - MARBLE_RADIUS, x + MARBLE_RADIUS, y + MARBLE_RADIUS);
    case 'bell':
      return rect(x - 0.4, y - 0.8, x + 0.4, y);
    case 'frame':
      return part.points;
    case 'goal':
      return null; // a sensing area, not an object
  }
  throw new Error(`Unknown part type: ${part.type}`);
}

const builders = {
  // A fixed wooden track. `points` is the rolling surface; the wood is on the
  // given side of it ('left' or 'right' when walking along the points). `look` can replace the wood.
  track(sim, part) {
    const outline = partOutline(part).slice(0, -1);
    sim.addStatic({ kind: part.look ?? 'track', outline }).createFixture({
      // A closed chain has no internal seams for a marble to trip on.
      shape: new Chain(outline.map(([x, y]) => new Vec2(x, y)), true),
      friction: 0.5 * sim.noise.range(0.92, 1.08),
      restitution: 0.15,
    });
  },

  // Scenery without physics.
  frame(sim, { points }) {
    sim.addStatic({ kind: 'frame', points });
  },

  // `waiting` marbles sit still until something pushes them.
  marble(sim, { x, y, color, billiard, waiting = false, speed = 0 }) {
    const { noise } = sim;
    const body = sim.addMover(
      {
        position: new Vec2(x + (waiting ? 0 : noise.range(-0.02, 0.02)), y),
        linearVelocity: new Vec2(waiting ? 0 : speed + noise.range(-0.05, 0.05), 0),
        angularDamping: noise.range(0.2, 0.35), // stands in for rolling resistance
        bullet: true,
      },
      billiard
        ? { kind: 'billiard', radius: MARBLE_RADIUS, number: billiard }
        : { kind: 'marble', radius: MARBLE_RADIUS, color },
    );
    body.createFixture({
      shape: new Circle(MARBLE_RADIUS),
      density: billiard ? 3.2 : 2.5,
      friction: 0.5,
      restitution: 0.3 * noise.range(0.9, 1.1),
      filterCategoryBits: MARBLE_CATEGORY,
    });
    sim.marbles.push(body);
    if (!waiting) sim.starters.push(body);
  },

  // (x, y) is the middle of the base.
  domino(sim, { x, y, size }) {
    const { width, height } = { ...DOMINO, ...size };
    const body = sim.addMover(
      { position: new Vec2(x, y + height / 2) },
      { kind: 'domino', width, height },
    );
    body.createFixture({
      shape: new Box(width / 2, height / 2),
      density: 1.2 * sim.noise.range(0.95, 1.05),
      friction: 0.7,
      restitution: 0.05,
    });
  },

  // Hangs from (x, y); the run finishes when a marble strikes it.
  bell(sim, part) {
    const { x, y } = part;
    const anchor = new Vec2(x, y);
    const body = sim.addMover({ position: anchor, angularDamping: 0.8 }, { kind: 'bell' });
    // Split at the waist, because collision polygons must be convex.
    const hull = (points) => new Polygon(points.map(([px, py]) => new Vec2(px, py)));
    for (const shape of [
      hull([BELL[0], BELL[1], BELL[2], BELL[3], BELL[6], BELL[7]]),
      hull([BELL[3], BELL[4], BELL[5], BELL[6]]),
    ]) {
      body.createFixture({ shape, density: 0.8, friction: 0.2, restitution: 0.3 });
    }
    sim.world.createJoint(new RevoluteJoint({}, sim.ground, body, anchor));
    sim.onTouch(body, () => {
      sim.emit('ring', { x, y: y - 0.5 });
      sim.finish();
    });
  },

  // The run finishes once any marble has stayed inside for half a second.
  goal(sim, part) {
    const [[x0, y0], [x1, y1]] = part.points;
    const [minX, maxX] = [Math.min(x0, x1), Math.max(x0, x1)];
    const inside = sim.marbles.map(() => 0);
    sim.onStep(() => {
      if (sim.finishStep !== null) return;
      sim.marbles.forEach((marble, i) => {
        const p = marble.getPosition();
        const hit = p.x > minX && p.x < maxX && p.y > y0 && p.y < y1;
        inside[i] = hit ? inside[i] + 1 : 0;
      });
      if (inside.some((steps) => steps >= 60)) sim.finish();
    });
  },
};

export function buildParts(sim, parts) {
  // Goals watch the marbles, so they are built last.
  for (const part of parts) {
    if (part.type === 'goal') continue;
    (mechanisms[part.type]?.build ?? builders[part.type])(sim, part);
  }
  for (const part of parts) if (part.type === 'goal') builders.goal(sim, part);
}
