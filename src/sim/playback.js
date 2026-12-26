import { Simulation, STEP_HZ } from './simulation.js';

/**
 * The time controls. Moves a playhead over the simulation: recorded time is
 * replayed, unrecorded time is simulated on demand.
 */
export class Playback {
  constructor(machine, seed) {
    this.machine = machine;
    this.seed = seed;
    this.load(1);
  }

  load(attempt) {
    this.attempt = attempt;
    this.sim = new Simulation(this.machine, this.seed, attempt);
    this.time = 0;
    this.playing = false;
  }

  /** Back to the start. A run that has begun is replaced by a new attempt. */
  reset() {
    this.load(this.sim.step > 0 ? this.attempt + 1 : this.attempt);
  }

  get frame() {
    return this.time * STEP_HZ;
  }

  get atEnd() {
    return this.sim.ended && this.frame >= this.sim.step;
  }

  toggle() {
    this.playing = !this.playing && !this.atEnd;
  }

  seek(time) {
    this.time = Math.max(0, time);
    this.sim.advanceTo(Math.ceil(this.frame));
    if (this.sim.ended) this.time = Math.min(this.time, this.sim.step / STEP_HZ);
    if (this.atEnd) this.playing = false;
  }

  skip(seconds) {
    this.seek(this.time + seconds);
  }

  tick(elapsed) {
    if (this.playing) this.seek(this.time + elapsed);
  }

  get outcome() {
    return this.sim.outcomeAt(this.frame);
  }
}
