// Seeded random numbers. Never use Math.random() in layout or physics code:
// everything must be repeatable from (seed, attempt).

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  constructor(key) {
    this.key = String(key);
    this.state = hash(this.key);
  }

  /** Independent stream, unaffected by how many numbers this one has produced. */
  fork(name) {
    return new Rng(`${this.key}/${name}`);
  }

  /** Uniform in [0, 1) (mulberry32). */
  next() {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + (max - min) * this.next();
  }

  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }
}
