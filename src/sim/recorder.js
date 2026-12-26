// Stores the pose (x, y, angle) of every moving body at every step, so that
// rewinding is a lookup rather than a physics problem.

const FRAMES_PER_CHUNK = 600;

export class Recorder {
  constructor(bodyCount) {
    this.stride = bodyCount * 3;
    this.chunks = [];
    this.length = 0;
  }

  push(bodies) {
    const row = this.length % FRAMES_PER_CHUNK;
    if (row === 0) this.chunks.push(new Float32Array(FRAMES_PER_CHUNK * this.stride));
    const chunk = this.chunks[this.chunks.length - 1];
    let o = row * this.stride;
    for (const body of bodies) {
      const p = body.getPosition();
      chunk[o++] = p.x;
      chunk[o++] = p.y;
      chunk[o++] = body.getAngle();
    }
    this.length++;
  }

  /** Pose of one body at a fractional frame, blended between neighbours. */
  pose(index, frame, out = {}) {
    const last = this.length - 1;
    const f = Math.min(Math.max(frame, 0), last);
    const a = Math.floor(f);
    const b = Math.min(a + 1, last);
    const t = f - a;
    const ca = this.chunks[Math.floor(a / FRAMES_PER_CHUNK)];
    const cb = this.chunks[Math.floor(b / FRAMES_PER_CHUNK)];
    const oa = (a % FRAMES_PER_CHUNK) * this.stride + index * 3;
    const ob = (b % FRAMES_PER_CHUNK) * this.stride + index * 3;
    out.x = ca[oa] + (cb[ob] - ca[oa]) * t;
    out.y = ca[oa + 1] + (cb[ob + 1] - ca[oa + 1]) * t;
    out.angle = ca[oa + 2] + (cb[ob + 2] - ca[oa + 2]) * t;
    return out;
  }
}
