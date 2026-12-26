/** The marble drops into a cup with a backboard. */
export const cup = {
  name: 'cup',
  plan() {
    const [left, right, floor] = [0.4, 1.7, -2.1];
    return {
      parts: [
        {
          type: 'track',
          look: 'cup',
          side: 'right',
          points: [[left, floor + 0.9], [left + 0.08, floor], [right - 0.08, floor], [right, floor + 0.9]],
        },
        { type: 'track', side: 'right', points: [[right, floor + 0.92], [right, 0.3]] },
        { type: 'goal', points: [[left, floor], [right, floor + 0.9]] },
      ],
      out: null,
      duration: 1.5,
    };
  },
};

/** The marble rolls into a hanging bell, then drops into a tray. */
export const bell = {
  name: 'bell',
  plan(rng) {
    const length = rng.range(2.5, 3.5);
    const top = -0.6;
    const y = top - 0.15 * (length + 0.4);
    const pivot = { x: length + 0.7, y: y + 0.85 };
    const post = length + 2;
    const tray = y - 1.5;
    return {
      parts: [
        { type: 'track', side: 'right', points: [[-0.4, top], [length, y]] },
        {
          type: 'track',
          side: 'right',
          points: [[length - 0.2, tray + 0.5], [length - 0.2, tray], [post, tray], [post, tray + 0.5]],
        },
        { type: 'frame', points: [[pivot.x - 0.3, pivot.y + 0.05], [post + 0.08, pivot.y + 0.05], [post + 0.08, tray + 0.5]] },
        { type: 'bell', ...pivot },
      ],
      out: null,
      duration: 2.5,
    };
  },
};

/** A track to a switch, which sets off the device standing behind it. */
const switched = (name, duration) => ({
  name,
  plan(rng) {
    const length = rng.range(2.4, 3.4);
    const surface = (x) => -0.6 - 0.15 * (x + 0.4);
    const paddleX = length - 0.4;
    return {
      parts: [
        {
          type: 'track',
          side: 'right',
          points: [[-0.4, surface(-0.4)], [length, surface(length)], [length, surface(length) + 0.5]],
        },
        { type: name, x: paddleX, y: surface(paddleX) },
      ],
      out: null,
      duration,
    };
  },
});

export const lamp = switched('lamp', 2.5);
export const flag = switched('flag', 4);
export const balloon = switched('balloon', 4);
