// Parts with moving pieces. Each has an outline (the space it sweeps through,
// as polylines) and a build function. `dir` is +1 or -1 for mirrored parts:
// shapes are written for +1 and flipped here.
import { Circle, Polygon, PrismaticJoint, PulleyJoint, RevoluteJoint, Vec2 } from 'planck';

const RAD = Math.PI / 180;
const SHUT = 32 * RAD; // resting tilt of the seesaw gate
const MARBLE_MASS = 0.227;
export const MARBLE_CATEGORY = 2; // collision bit that only marbles have

/** How often a mechanism is seized. Raise it to make more runs fail. */
const JAM_CHANCE = 0.06;

/**
 * Friction in a moving joint, drawn anew for every attempt. `limit` is roughly
 * the most that a marble can overcome. Usually the friction is well below it,
 * but now and then the joint is seized.
 */
function stickiness(sim, limit) {
  const jammed = sim.noise.next() < JAM_CHANCE;
  return limit * (jammed ? 2 : 0.3 * sim.noise.next());
}

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const sweep = ({ x, y, dir }, x0, y0, x1, y1) => {
  const corners = box(x0, y0, x1, y1).map(([px, py]) => [x + dir * px, y + py]);
  return [...corners, corners[0]];
};

/** Rotates points by some degrees. */
const turned = (degrees) => ([x, y]) => {
  const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  return [x * c - y * s, x * s + y * c];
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
function addBody(sim, { x, y, dir }, polygons, { mass, material, friction = 0.4, mask = 0xffff, look, ...def }) {
  const shapes = polygons.map((points) => points.map(([px, py]) => [px * dir, py]));
  const body = sim.addMover(
    { position: new Vec2(x, y), ...def },
    look ?? { kind: 'shape', polygons: shapes, material },
  );
  const density = (mass * MARBLE_MASS) / shapes.reduce((sum, s) => sum + area(s), 0);
  for (const points of shapes) {
    body.createFixture({
      shape: new Polygon(points.map(([px, py]) => new Vec2(px, py))),
      density,
      friction: friction * sim.noise.range(0.92, 1.08),
      restitution: 0.1,
      filterMaskBits: mask, // what it collides with
    });
  }
  return body;
}
/** Pins a body at a point. Positive angles tip the body backwards. */
function hinge(sim, body, { x, y, dir }, min, max, friction = 0) {
  const limits = dir > 0 ? [min, max] : [-max, -min];
  const joint = sim.world.createJoint(
    new RevoluteJoint(
      {
        enableLimit: true, lowerAngle: limits[0] * RAD, upperAngle: limits[1] * RAD,
        enableMotor: true, motorSpeed: 0, maxMotorTorque: friction,
      },
      sim.ground, body, new Vec2(x, y),
    ),
  );
  sim.overlays.push({ kind: 'pin', x, y });
  return joint;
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

const brake = (force) => ({ enableMotor: true, motorSpeed: 0, maxMotorForce: force });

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
      hinge(sim, plank, p, -14, 4, stickiness(sim, 5));
    },
  },

  // (x, y) is the pivot. A marble in the pan lifts the peg at the far end. A
  // `wide` one has room for a domino, and a block to balance the longer arm.
  lever: {
    outline: (p) => sweep(p, p.wide ? -1.77 : -1.3, -0.65, 1.5, 0.55),
    build(sim, p) {
      const [outer, inner] = p.wide ? [-1.75, -0.65] : [-1.28, -0.52];
      const arm = addBody(
        sim, p,
        [
          box(outer, -0.04, 1.34, 0.04),
          box(outer, 0.04, outer + 0.06, 0.5),
          box(inner, 0.04, inner + 0.06, 0.42),
          box(1.26, -0.55, 1.34, -0.04),
          ...(p.wide ? [box(1, 0.04, 1.34, 0.3)] : []),
        ],
        { mass: 1.8, material: 'wood', angularDamping: 1 },
      );
      hinge(sim, arm, p, 0, 21, stickiness(sim, p.wide ? 1.2 : 3.5));
    },
  },

  // (x, y) is the pivot. The low far end shuts in a marble waiting beneath it;
  // a marble landing in the raised pan turns the plank and lets that one out.
  seesawGate: {
    outline: (p) => sweep(p, -1.72, -0.85, 1.5, 1.35),
    build(sim, p) {
      const at = (d, h) => [
        d * Math.cos(SHUT) + h * Math.sin(SHUT),
        -d * Math.sin(SHUT) + h * Math.cos(SHUT),
      ];
      const bar = (d0, h0, d1, h1) => [at(d0, h0), at(d1, h0), at(d1, h1), at(d0, h1)];
      const plank = addBody(
        sim, p,
        [bar(-1.5, -0.04, 1.5, 0.04), [at(-1.5, 0), at(-1.44, 0), at(-1.64, 0.5), at(-1.7, 0.5)], bar(-0.86, 0.04, -0.8, 0.5), bar(1, 0.04, 1.5, 0.28)],
        // Its tip would catch in the track, so it only touches marbles.
        { mass: 2.2, material: 'wood', friction: 0.2, mask: MARBLE_CATEGORY, angularDamping: 0.8 },
      );
      hinge(sim, plank, p, 0, 50, stickiness(sim, 3));
    },
  },

  // (x, y) is the hinge of a flap hanging across the track.
  flap: {
    outline: (p) => sweep(p, -0.1, -0.66, 0.66, 0.06),
    build(sim, p) {
      const flap = addBody(sim, p, [box(-0.035, -0.64, 0.035, 0)], {
        mass: 0.3, material: 'metal', friction: 0.1, angularDamping: 0.8,
      });
      hinge(sim, flap, p, -10, 100, stickiness(sim, 0.65));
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
      hinge(sim, bucket, p, -125, 0, stickiness(sim, 0.35));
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
      slide(sim, platform, up, -travel, 0, brake(stickiness(sim, 1.2)));
      slide(sim, weight, up, 0, travel);
      rope(sim, platform, [-dir * 0.31, 0.05], weight, [0, 0.2], [
        { x: x - dir * 0.56, y: y + 0.32, r: 0.25 },
      ]);
    },
  },

  // A basket (x, y) sinks under a marble and pulls up a gate, `gateX` across
  // and `gateY` up from it. A `yoke` is a gate that shuts in two marbles.
  hoist: {
    outline: (p) => sweep(p, -0.45, Math.min(-0.7, p.gateY - 0.26), p.gateX + (p.yoke ? 0.52 : 0.06), 0.62),
    build(sim, p) {
      const { x, y, dir, lift, gateX } = p;
      const basket = addBody(
        sim, p,
        [box(-0.42, -0.06, 0.42, 0), box(-0.42, 0, -0.36, 0.55), box(0.36, 0, 0.42, 0.52)],
        { mass: 0.7, material: 'wood', linearDamping: 1, fixedRotation: true },
      );
      const gateAt = { x: x + dir * gateX, y: y + p.gateY, dir };
      const blades = p.yoke
        ? [box(-0.5, 0.17, 0.5, 0.25), box(-0.5, -0.25, -0.41, 0.17), box(0.41, -0.25, 0.5, 0.17)]
        : [box(-0.045, -0.25, 0.045, 0.25)];
      const gate = addBody(sim, gateAt, blades, {
        mass: 1.15, material: 'metal', friction: 0.1, linearDamping: 1, fixedRotation: true,
      });
      const up = new Vec2(0, 1);
      slide(sim, basket, up, -lift, 0, brake(stickiness(sim, 2.6)));
      slide(sim, gate, up, 0, lift);
      rope(sim, basket, [dir * 0.42, 0.35], gate, [0, 0.25], [
        { x: x + dir * 0.57, y: y + 0.45, r: 0.15 },
        { x: x + dir * (gateX - 0.15), y: y + 0.45, r: 0.15 },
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
        { mass: 0.5, friction: 0.1, look: { kind: 'car', dir, color: p.color } },
      );
      for (const side of [-0.22, 0.22]) {
        const hub = new Vec2(x + side, y + 0.125);
        const wheel = sim.addMover({ position: hub }, { kind: 'wheel', radius: 0.12 });
        wheel.createFixture({ shape: new Circle(0.12), density: 1, friction: 0.8, restitution: 0.05 });
        sim.world.createJoint(new RevoluteJoint({}, chassis, wheel, hub));
      }
    },
  },

  // A compressed spring whose plunger faces +x at (x, y), or `tilt` degrees
  // upwards from there. It goes off `delay` seconds after a marble touches it.
  spring: {
    outline: (p) => {
      const at = turned(p.tilt ?? 0);
      const points = box(-0.75, -0.2, p.stroke, 0.2).map(at).map(([px, py]) => [p.x + p.dir * px, p.y + py]);
      return [...points, points[0]];
    },
    build(sim, p) {
      const { x, y, dir, stroke, stiffness, tilt = 0, delay = 0 } = p;
      const at = turned(tilt);
      const [ax, ay] = at([1, 0]);
      const axis = new Vec2(dir * ax, ay);
      const plunger = addBody(sim, p, [box(-0.1, -0.16, 0, 0.16).map(at)], {
        mass: 0.6, material: 'metal', friction: 0.05, fixedRotation: true,
      });
      const joint = slide(sim, plunger, axis, 0, stroke, {
        enableMotor: true, motorSpeed: -0.1, maxMotorForce: 50,
      });
      const power = stiffness - stickiness(sim, stiffness * 0.33);
      let releaseAt = Infinity;
      sim.onTouch(plunger, () => {
        if (releaseAt === Infinity) releaseAt = sim.step + delay * 120;
      });
      let released = false;
      sim.onStep(() => {
        if (sim.step < releaseAt) return;
        if (!released) {
          released = true;
          joint.enableMotor(false);
          sim.emit('spring', { x, y });
        }
        // Pushes hardest when fully compressed, and keeps a little pressure at the end.
        const force = power * (stroke * 1.15 - joint.getJointTranslation());
        plunger.applyForceToCenter(new Vec2(axis.x * force, axis.y * force), true);
      });
      sim.overlays.push({
        kind: 'coil', x: x - axis.x * 0.7, y: y - axis.y * 0.7,
        to: { mover: sim.movers.length - 1, local: [-axis.x * 0.1, -axis.y * 0.1] },
      });
    },
  },

  // A hammer standing on its pivot at (x, y), leaning back a little. Once
  // nudged over it swings right round, and hits what waits at the bottom.
  hammer: {
    outline: (p) => sweep(p, -0.3, -1.24, 1.24, 1.24),
    build(sim, p) {
      const lean = 5 * RAD;
      const tip = ([x, y]) => [x * Math.cos(lean) - y * Math.sin(lean), x * Math.sin(lean) + y * Math.cos(lean)];
      const hammer = addBody(
        sim, p,
        [box(-0.03, -0.05, 0.03, 0.98).map(tip), box(-0.18, 0.98, 0.18, 1.22).map(tip)],
        // It swings in front of the tracks, and only touches marbles.
        { mass: 0.5, material: 'metal', mask: MARBLE_CATEGORY, angularDamping: 0.3 },
      );
      hinge(sim, hammer, p, -270, 0, stickiness(sim, 0.6));
    },
  },

  // Metal rods of different lengths hanging from (x, y) onwards.
  chimes: {
    outline: (p) => sweep(p, -0.3, -0.85, (p.rods - 1) * 0.42 + 0.7, 0.08),
    build(sim, p) {
      for (let i = 0; i < p.rods; i++) {
        const at = { x: p.x + p.dir * i * 0.42, y: p.y - i * 0.42 * p.slope, dir: p.dir };
        const length = 0.82 - 0.05 * (i % 4);
        const rod = addBody(sim, at, [box(-0.025, -length, 0.025, 0)], {
          mass: 0.12, material: 'metal', friction: 0.05, angularDamping: 0.6,
        });
        hinge(sim, rod, at, -100, 100);
        let quietUntil = 0;
        sim.onTouch(rod, () => {
          if (sim.step < quietUntil) return;
          quietUntil = sim.step + 60;
          sim.emit('chime', { x: at.x, y: at.y - length / 2, note: i });
        });
      }
    },
  },

  // The three endings below share a switch: a paddle at (x, y), at the end of
  // a track, that works once a marble has pushed it over.

  lamp: {
    outline: (p) => sweep(p, 0.75, -0.6, 1.65, 1.3),
    build(sim, p) {
      const lamp = { x: p.x + p.dir * 1.2, y: p.y + 0.75 };
      sim.addStatic({ kind: 'lamp', ...lamp, base: p.y - 0.6, wireX: p.x });
      addSwitch(sim, p, () => {
        sim.emit('light', lamp);
        sim.finish();
      });
    },
  },

  flag: {
    outline: (p) => sweep(p, 0.75, -0.9, 2, 1.95),
    build(sim, p) {
      const { dir } = p;
      const pole = p.x + dir * 1.15;
      const rise = 1.9;
      const top = p.y + 1.7;
      sim.addStatic({ kind: 'frame', points: [[pole, p.y - 0.9], [pole, top]] });
      const flag = addBody(
        sim, { x: pole + dir * 0.1, y: top - rise - 0.5, dir },
        [[[0, 0], [0.45, 0], [0.45, 0.23], [0, 0.23]], [[0, 0.23], [0.45, 0.23], [0.45, 0.46], [0, 0.46]],
          [[0.45, 0], [0.7, 0], [0.45, 0.23]], [[0.45, 0.46], [0.7, 0.46], [0.45, 0.23]]],
        {
          mass: 0.5, mask: 0, fixedRotation: true, linearDamping: 2,
          look: { kind: 'flag', dir, color: p.color },
        },
      );
      const weight = addBody(sim, { x: pole - dir * 0.1, y: top - 0.25, dir }, [box(-0.08, -0.15, 0.08, 0.15)], {
        mass: 1.5, material: 'metal', mask: 0, fixedRotation: true, linearDamping: 2,
      });
      const up = new Vec2(0, 1);
      const latch = slide(sim, weight, up, -rise, 0, brake(100));
      const lift = slide(sim, flag, up, 0, rise);
      rope(sim, flag, [0, 0.46], weight, [0, 0.15], [{ x: pole, y: top + 0.02, r: 0.1 }]);
      addSwitch(sim, p, () => {
        latch.enableMotor(false);
        weight.setAwake(true);
      });
      let raised = false;
      sim.onStep(() => {
        if (raised || lift.getJointTranslation() < rise * 0.95) return;
        raised = true;
        sim.finish();
      });
    },
  },

  balloon: {
    outline: (p) => sweep(p, 0.75, -0.6, 1.7, 1.75),
    build(sim, p) {
      const x = p.x + p.dir * 1.2;
      const start = p.y + 1.25;
      sim.addStatic({ kind: 'frame', points: [[x - 0.25, p.y - 0.55], [x + 0.25, p.y - 0.55]] });
      const balloon = sim.addMover(
        { position: new Vec2(x, start), gravityScale: 0, linearDamping: 0.8, fixedRotation: true },
        { kind: 'balloon', color: p.color, string: 1.35 + 0.4 },
      );
      balloon.createFixture({ shape: new Circle(0.38), density: 0.05, filterMaskBits: 0 });
      addSwitch(sim, p, () => {
        balloon.setGravityScale(-0.16); // lighter than air
        balloon.setLinearVelocity(new Vec2(sim.noise.range(-0.3, 0.3), 0.1));
        sim.emit('release', { x, y: start });
      });
      let away = false;
      sim.onStep(() => {
        if (away || balloon.getPosition().y < start + 1.5) return;
        away = true;
        sim.finish();
      });
    },
  },
};

function addSwitch(sim, p, onTrip) {
  const paddle = addBody(sim, p, [box(-0.03, 0.03, 0.03, 0.44)], {
    mass: 0.15, material: '#c0392b', friction: 0.1,
  });
  // The friction holds the paddle where it was put.
  const joint = hinge(sim, paddle, p, -35, 10, 0.06);
  let tripped = false;
  sim.onStep(() => {
    if (tripped || joint.getJointAngle() * p.dir > -12 * RAD) return;
    tripped = true;
    onTrip();
  });
}
