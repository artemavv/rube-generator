// Parts with moving pieces. Each has an outline (the space it sweeps through,
// as polylines) and a build function. `dir` is +1 or -1 for mirrored parts:
// shapes are written for +1 and flipped here.
import { Circle, Polygon, PrismaticJoint, PulleyJoint, RevoluteJoint, Vec2 } from 'planck';

const RAD = Math.PI / 180;
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const sweep = ({ x, y, dir }, x0, y0, x1, y1) => {
  const corners = box(x0, y0, x1, y1).map(([px, py]) => [x + dir * px, y + py]);
  return [...corners, corners[0]];
};

function area(points) {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    sum += x * ny - nx * y;
  });
  return Math.abs(sum) / 2;
}

/** A moving body made of convex polygons, with a total mass in marble units. */
function addBody(sim, { x, y, dir }, polygons, { mass, material, friction = 0.4, ...def }) {
  const shapes = polygons.map((points) => points.map(([px, py]) => [px * dir, py]));
  const body = sim.addMover(
    { position: new Vec2(x, y), ...def },
    { kind: 'shape', polygons: shapes, material },
  );
  const density = (mass * MARBLE_MASS) / shapes.reduce((sum, s) => sum + area(s), 0);
  for (const points of shapes) {
    body.createFixture({
      shape: new Polygon(points.map(([px, py]) => new Vec2(px, py))),
      density,
      friction: friction * sim.noise.range(0.92, 1.08),
      restitution: 0.1,
    });
  }
  return body;
}
const MARBLE_MASS = 0.227;

/** Pins a body at a point. Positive angles tip the body backwards. */
function hinge(sim, body, { x, y, dir }, min, max) {
  const limits = dir > 0 ? [min, max] : [-max, -min];
  sim.world.createJoint(
    new RevoluteJoint(
      { enableLimit: true, lowerAngle: limits[0] * RAD, upperAngle: limits[1] * RAD },
      sim.ground, body, new Vec2(x, y),
    ),
  );
  sim.overlays.push({ kind: 'pin', x, y });
}

/** Lets a body slide along an axis between two distances from where it is. */
function slide(sim, body, axis, min, max, extra = {}) {
  return sim.world.createJoint(
    new PrismaticJoint(
      { enableLimit: true, lowerTranslation: min, upperTranslation: max, ...extra },
      sim.ground, body, body.getPosition(), axis,
    ),
  );
}

/** Joins two bodies by a rope over one or two wheels. Anchors are body-local. */
function rope(sim, a, anchorA, b, anchorB, wheels) {
  const topA = new Vec2(a.getPosition().x + anchorA[0], wheels[0].y);
  const topB = new Vec2(b.getPosition().x + anchorB[0], wheels[wheels.length - 1].y);
  sim.world.createJoint(
    new PulleyJoint(
      {}, a, b, topA, topB,
      a.getWorldPoint(new Vec2(...anchorA)), b.getWorldPoint(new Vec2(...anchorB)), 1,
    ),
  );
  const index = (body) => sim.movers.findIndex((m) => m.body === body);
  sim.overlays.push({
    kind: 'rope', wheels,
    from: { mover: index(a), local: anchorA, topX: topA.x },
    to: { mover: index(b), local: anchorB, topX: topB.x },
  });
}

export const mechanisms = {
  // (x, y) is the pivot. Rests with the near end down; tips when a marble passes.
  seesaw: {
    outline: (p) => [...sweep(p, -1.25, -0.12, 0, 0.3), ...sweep(p, 0, -0.32, 1.12, 0.12)],
    build(sim, p) {
      const plank = addBody(sim, p, [box(-1.23, -0.04, 1.1, 0.04)], {
        mass: 0.8, material: 'wood', friction: 0.5, angularDamping: 0.6,
      });
      hinge(sim, plank, p, -14, 4);
    },
  },

  // (x, y) is the pivot. A marble in the pan lifts the peg at the far end.
  lever: {
    outline: (p) => sweep(p, -1.3, -0.6, 1.5, 0.5),
    build(sim, p) {
      const arm = addBody(
        sim, p,
        [
          box(-1.28, -0.04, 1.34, 0.04),
          box(-1.28, 0.04, -1.22, 0.36),
          box(-0.52, 0.04, -0.46, 0.24),
          box(1.26, -0.55, 1.34, -0.04),
        ],
        { mass: 1.5, material: 'wood', angularDamping: 1 },
      );
      hinge(sim, arm, p, 0, 21);
    },
  },

  // (x, y) is the hinge of a flap hanging across the track.
  flap: {
    outline: (p) => sweep(p, -0.1, -0.66, 0.66, 0.06),
    build(sim, p) {
      const flap = addBody(sim, p, [box(-0.035, -0.64, 0.035, 0)], {
        mass: 0.3, material: 'metal', friction: 0.1, angularDamping: 0.8,
      });
      hinge(sim, flap, p, -10, 100);
    },
  },

  // (x, y) is the pivot under the floor. The marble's weight tips it over.
  bucket: {
    outline: (p) => sweep(p, -0.62, -0.75, 0.8, 0.62),
    build(sim, p) {
      const bucket = addBody(
        sim, p,
        [
          [[-0.55, 0], [0.39, 0], [0.39, 0.05], [-0.55, 0.11]],
          [[-0.55, 0.11], [-0.49, 0.1], [-0.53, 0.58], [-0.59, 0.58]],
          [[0.33, 0.05], [0.39, 0.05], [0.43, 0.58], [0.37, 0.58]],
        ],
        { mass: 1, material: 'metal', friction: 0.2, angularDamping: 0.6 },
      );
      hinge(sim, bucket, p, -125, 0);
    },
  },

  // A platform (x, y) sinks by `travel` under a marble; a counterweight rises.
  elevator: {
    outline: (p) => sweep(p, -1, -p.travel - 0.2, 0.4, 0.6),
    build(sim, p) {
      const { x, y, dir, travel } = p;
      const platform = addBody(sim, p, [[[-0.34, 0.05], [0.34, -0.05], [0.34, -0.12], [-0.34, -0.12]]], {
        mass: 0.8, material: 'wood', friction: 0.3, linearDamping: 1.2, fixedRotation: true,
      });
      const weight = addBody(sim, { x: x - dir * 0.81, y: y - travel, dir }, [box(-0.15, -0.2, 0.15, 0.2)], {
        mass: 1.25, material: 'metal', linearDamping: 1.2, fixedRotation: true,
      });
      const up = new Vec2(0, 1);
      slide(sim, platform, up, -travel, 0);
      slide(sim, weight, up, 0, travel);
      rope(sim, platform, [-dir * 0.31, 0.05], weight, [0, 0.2], [
        { x: x - dir * 0.56, y: y + 0.32, r: 0.25 },
      ]);
    },
  },

  // A basket (x, y) sinks under a marble and pulls up a gate at (gateX, gateY).
  hoist: {
    outline: (p) => sweep(p, -0.45, -0.7, 1.45, 0.6),
    build(sim, p) {
      const { x, y, dir, lift } = p;
      const basket = addBody(
        sim, p,
        [box(-0.42, -0.06, 0.42, 0), box(-0.42, 0, -0.36, 0.35), box(0.36, 0, 0.42, 0.35)],
        { mass: 0.7, material: 'wood', linearDamping: 1, fixedRotation: true },
      );
      const gateAt = { x: x + dir * 1.4, y: y + p.gateY, dir };
      const gate = addBody(sim, gateAt, [box(-0.045, -0.25, 0.045, 0.25)], {
        mass: 1.15, material: 'metal', friction: 0.1, linearDamping: 1, fixedRotation: true,
      });
      const up = new Vec2(0, 1);
      slide(sim, basket, up, -lift, 0);
      slide(sim, gate, up, 0, lift);
      rope(sim, basket, [dir * 0.42, 0.35], gate, [0, 0.25], [
        { x: x + dir * 0.57, y: y + 0.45, r: 0.15 },
        { x: x + dir * 1.25, y: y + 0.45, r: 0.15 },
      ]);
    },
  },

  // (x, y) is the floor under the middle of the car.
  car: {
    outline: (p) => sweep(p, -0.38, 0, 0.38, 0.55),
    build(sim, p) {
      const { x, y, dir } = p;
      const at = { x, y: y + 0.165, dir };
      const chassis = addBody(
        sim, at,
        [box(-0.36, -0.08, 0.36, 0.13), [[-0.28, 0.13], [0.15, 0.13], [0.07, 0.36], [-0.23, 0.36]]],
        { mass: 0.5, material: p.color, friction: 0.1 },
      );
      for (const side of [-0.22, 0.22]) {
        const hub = new Vec2(x + side, y + 0.125);
        const wheel = sim.addMover({ position: hub }, { kind: 'wheel', radius: 0.12 });
        wheel.createFixture({ shape: new Circle(0.12), density: 1, friction: 0.8, restitution: 0.05 });
        sim.world.createJoint(new RevoluteJoint({}, chassis, wheel, hub));
      }
    },
  },

  // A compressed spring whose plunger faces +x at (x, y). A touch releases it.
  spring: {
    outline: (p) => sweep(p, -0.75, -0.2, p.stroke, 0.2),
    build(sim, p) {
      const { x, y, dir, stroke, stiffness } = p;
      const plunger = addBody(sim, p, [box(-0.1, -0.16, 0, 0.16)], {
        mass: 0.6, material: 'metal', friction: 0.05, fixedRotation: true,
      });
      const joint = slide(sim, plunger, new Vec2(dir, 0), 0, stroke, {
        enableMotor: true, motorSpeed: -0.1, maxMotorForce: 50,
      });
      const power = stiffness * sim.noise.range(0.96, 1.04);
      let released = false;
      sim.onTouch(plunger, () => {
        if (released) return;
        released = true;
        sim.emit('spring', { x, y });
      });
      sim.onStep(() => {
        if (!released) return;
        joint.enableMotor(false);
        // Pushes hardest when fully compressed, and keeps a little pressure at the end.
        const force = power * (stroke * 1.15 - joint.getJointTranslation());
        plunger.applyForceToCenter(new Vec2(dir * force, 0), true);
      });
      sim.overlays.push({
        kind: 'coil', x: x - dir * 0.7, y,
        to: { mover: sim.movers.length - 1, local: [-dir * 0.1, 0] },
      });
    },
  },
};
