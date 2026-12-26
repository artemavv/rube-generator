// Modules that only guide a marble. Each one is written for a marble that
// leaves the previous track at (0, 0) travelling towards +x.
import { arc } from '../geometry.js';

/** Estimated speed after rolling down a slope from a given starting speed. */
function rollOut([min, max], kept, length, slope) {
  const gain = 2 * 0.5 * 10 * slope * length;
  return [Math.sqrt((min * kept * 0.5) ** 2 + gain * 0.5), Math.sqrt((max * kept) ** 2 + gain)];
}

/** Drops onto a straight track and carries on the same way. */
export const step = {
  name: 'step',
  plan(rng, port) {
    const length = rng.range(3, 6);
    const slope = rng.range(0.09, 0.17);
    const top = -rng.range(0.55, 0.8);
    const end = top - slope * (length + 0.4);
    return {
      parts: [{ type: 'track', side: 'right', points: [[-0.4, top], [length, end]] }],
      out: { x: length, y: end, dir: 1, speed: rollOut(port.speed, 0.9, length, slope) },
      duration: 2,
    };
  },
};

/** Like a step, but rolling over a few gentle humps. */
export const waves = {
  name: 'waves',
  accepts: ({ speed }) => speed[0] >= 1,
  plan(rng, port) {
    const runUp = 1.6;
    const humps = rng.pick([2, 3]);
    const pitch = rng.range(1.2, 1.5);
    const slope = rng.range(0.16, 0.2);
    const height = rng.range(0.1, 0.15);
    const top = -0.6;
    const length = runUp + humps * pitch;
    const surface = (x) => {
      const phase = Math.max(0, x - runUp) / pitch;
      // The extra dip before each hump gives the marble speed to climb it.
      return top - slope * (x + 0.4) - (height / 2) * (1 - Math.cos(phase * Math.PI * 2));
    };
    const points = [[-0.4, top]];
    for (let x = runUp; x < length - 0.01; x += pitch / 16) points.push([x, surface(x)]);
    points.push([length, surface(length)]);
    return {
      parts: [{ type: 'track', side: 'right', points }],
      out: { x: length, y: surface(length), dir: 1, speed: rollOut(port.speed, 0.7, length, slope) },
      duration: 2.5,
    };
  },
};

/** A curved wall catches the marble and sends it back the other way. */
export const switchback = {
  name: 'switchback',
  plan(rng) {
    const wall = rng.range(2.2, 3);
    const radius = rng.range(0.7, 1.1);
    const lift = rng.range(0.5, 0.9);
    const degrees = rng.range(6, 10);
    const slope = Math.tan((degrees * Math.PI) / 180);
    const curve = arc(wall - radius, -lift, radius, 0, degrees - 90);
    const [bx, by] = curve[curve.length - 1];
    const end = -rng.range(0.8, 3.5);
    const length = bx - end;
    const y = by - slope * length;
    return {
      parts: [{ type: 'track', side: 'left', points: [[wall, 0.5], ...curve, [end, y]] }],
      out: { x: end, y, dir: -1, speed: rollOut([0, 1], 1, length, slope) },
      duration: 3.2,
    };
  },
};

/** A channel of alternating slats that the marble drops down through. */
export const zigzag = {
  name: 'zigzag',
  plan(rng) {
    const left = 0.45;
    const width = rng.range(2, 2.5);
    const right = left + width;
    const slats = rng.pick([3, 4, 5, 6]);
    const gap = 0.8;
    const pitch = 1.1; // any closer and two marbles can wedge between slats
    const drop = 0.32;
    const lip = 0.5;
    const first = -1.15;
    const parts = [];
    let out;
    for (let i = 0; i < slats; i++) {
      const y = first - i * pitch;
      const last = i === slats - 1;
      const reach = last ? width + lip : width - gap;
      const fall = (drop * reach) / (width - gap);
      const leftward = i % 2 === 0; // the first slat hangs from the far wall
      const from = leftward ? right : left;
      const to = from + (leftward ? -reach : reach);
      parts.push({ type: 'track', side: leftward ? 'left' : 'right', points: [[from, y], [to, y - fall]] });
      if (last) out = { x: to, y: y - fall, dir: leftward ? -1 : 1, speed: [0.9, 2.2] };
    }
    // The wall on the exit side stops early to let the marble out.
    const lastY = first - (slats - 1) * pitch;
    const exitLeft = out.dir < 0;
    const open = lastY + 0.4;
    const shut = lastY - 0.16;
    parts.push(
      { type: 'track', side: 'right', points: [[left, -0.85], [left, exitLeft ? open : shut]] },
      { type: 'track', side: 'left', points: [[right, 0.5], [right, exitLeft ? shut : open]] },
    );
    return { parts, out, duration: 1 + slats * 1.1 };
  },
};

/** A flight of steps that the marble hops down. */
export const stairs = {
  name: 'stairs',
  plan(rng) {
    const steps = rng.pick([4, 5, 6, 7]);
    const tread = rng.range(0.5, 0.65);
    const riser = rng.range(0.2, 0.28);
    const lean = 0.04; // each tread slopes a little, so that no marble stops
    let [x, y] = [1, -0.75];
    const points = [[-0.4, -0.55], [x, y]];
    for (let i = 0; i < steps; i++) {
      points.push([x, y - riser], [x + tread, y - riser - lean]);
      x += tread;
      y -= riser + lean;
    }
    x += 0.5;
    y -= 0.07;
    points.push([x, y]);
    return {
      parts: [{ type: 'track', side: 'right', points }],
      out: { x, y, dir: 1, speed: [1, 2.8] },
      duration: 1.5 + steps * 0.3,
    };
  },
};

/**
 * A gap in the track, one marble wide and one to three deep. The first marbles
 * fall in and fill it, and the ones behind roll on over the top.
 */
export const gap = {
  name: 'gap',
  accepts: ({ marbles }) => marbles >= 2,
  plan(rng, port) {
    const most = Math.min(3, port.marbles - 1);
    const holds = rng.pick([1, most, most]);
    const wall = 2.4;
    const radius = 0.8;
    const slope = 0.16;
    const curve = arc(wall - radius, -0.7, radius, 0, (Math.atan(slope) * 180) / Math.PI - 90);
    const [bx, by] = curve[curve.length - 1];
    const near = bx - 0.8;
    const nearY = by - slope * 0.8;
    const far = near - 0.39;
    const bottom = nearY - holds * 0.34;
    const farY = nearY - 0.07;
    const end = far - rng.range(1.2, 2.2);
    const y = farY - 0.16 * (far - end);
    return {
      parts: [{
        type: 'track',
        side: 'left',
        points: [
          [wall, 0.5], ...curve, [near, nearY], [near, bottom], [far, bottom], [far, farY], [end, y],
        ],
      }],
      out: { x: end, y, dir: -1, speed: [1, 2.2], marbles: port.marbles - holds, strays: true },
      duration: 3.5,
      holds,
    };
  },
};
