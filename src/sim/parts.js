// Physical building blocks shared by all machines.
import { Chain, Circle, Vec2 } from 'planck';

export const TRACK_THICKNESS = 0.16;

/** Points along an arc; angles in degrees, counter-clockwise from +x. */
export function arc(cx, cy, r, from, to) {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / 5));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

/** Shifts a polyline sideways, mitring the joints. side: +1 left, -1 right. */
function offset(points, distance, side) {
  const normals = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1][0] - points[i][0];
    const dy = points[i + 1][1] - points[i][1];
    const len = Math.hypot(dx, dy);
    normals.push([(-dy / len) * side, (dx / len) * side]);
  }
  return points.map(([x, y], i) => {
    const a = normals[Math.max(i - 1, 0)];
    const b = normals[Math.min(i, normals.length - 1)];
    const k = distance / (1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, y + (a[1] + b[1]) * k];
  });
}

/**
 * A fixed wooden track. `points` is the rolling surface; the wood is added on
 * the given side of it ('left' or 'right' when walking along the points).
 */
export function addTrack(sim, points, side) {
  const back = offset(points, TRACK_THICKNESS, side === 'left' ? 1 : -1);
  const outline = [...points, ...back.reverse()];
  const body = sim.addStatic({ kind: 'track', outline });
  body.createFixture({
    // A closed chain has no internal seams for a marble to trip on.
    shape: new Chain(outline.map(([x, y]) => new Vec2(x, y)), true),
    friction: 0.5 * sim.noise.range(0.92, 1.08),
    restitution: 0.15,
  });
  return body;
}

export function addMarble(sim, { x, y, radius = 0.17, color }) {
  const { noise } = sim;
  const body = sim.addMover(
    {
      position: new Vec2(x + noise.range(-0.02, 0.02), y),
      linearVelocity: new Vec2(noise.range(0, 0.1), 0),
      angularDamping: noise.range(0.2, 0.35), // stands in for rolling resistance
      bullet: true,
    },
    { kind: 'marble', radius, color },
  );
  body.createFixture({
    shape: new Circle(radius),
    density: 2.5,
    friction: 0.5,
    restitution: 0.3 * noise.range(0.9, 1.1),
  });
  return body;
}

/** Emits `finish` once the body has rested inside the box for half a second. */
export function finishWhenInside(sim, body, box) {
  let inside = 0;
  let done = false;
  sim.onStep(() => {
    if (done) return;
    const p = body.getPosition();
    const hit = p.x > box.minX && p.x < box.maxX && p.y > box.minY && p.y < box.maxY;
    inside = hit ? inside + 1 : 0;
    if (inside >= 60) {
      done = true;
      sim.emit('finish');
    }
  });
}
