import { World, Vec2 } from 'planck';
import { Rng } from '../rng.js';
import { Recorder } from './recorder.js';

export const STEP_HZ = 120;
const DT = 1 / STEP_HZ;
const GRAVITY = 10;
const MAX_STEPS = 60 * STEP_HZ;
const STALL_STEPS = 3 * STEP_HZ;
const COAST_STEPS = 3 * STEP_HZ; // keep simulating briefly after the finish
const SETTLE_STEPS = 1.5 * STEP_HZ;
const STILL_SPEED = 0.05;

/**
 * One attempt at running a machine. Only ever moves forward; past frames are
 * read back from the recorder.
 *
 * A machine is { bounds, build(sim) }. build() adds bodies and step hooks, and
 * hooks report what happened through sim.emit().
 */
export class Simulation {
  constructor(machine, seed, attempt) {
    this.machine = machine;
    this.noise = new Rng(seed).fork(`attempt-${attempt}`);
    this.world = new World({ gravity: new Vec2(0, -GRAVITY) });
    this.statics = []; // looks of things that never move
    this.movers = []; // { body, look }, in recorder order
    this.marbles = []; // bodies, for the parts that react to marbles
    this.starters = []; // bodies that set off at time zero
    this.overlays = []; // ropes, springs and pins, drawn over the bodies
    this.ground = this.world.createBody(); // what hinges and slides attach to
    this.hooks = [];
    this.events = []; // { step, type, ... } in time order
    this.step = 0;
    this.endStep = MAX_STEPS;
    this.finishStep = null;
    this.stillSteps = 0;

    machine.build(this);
    this.settle();

    this.bodies = this.movers.map((m) => m.body);
    this.recorder = new Recorder(this.bodies.length);
    this.recorder.push(this.bodies);
  }

  /**
   * Lets waiting objects come to rest before the run begins. Left alone, they
   * would wobble when their first contact with the floor wakes them up.
   */
  settle() {
    for (const body of this.starters) body.setActive(false);
    for (let i = 0; i < SETTLE_STEPS; i++) this.world.step(DT, 8, 4);
    for (const { body } of this.movers) {
      if (!this.starters.includes(body)) body.setAwake(false);
    }
    for (const body of this.starters) body.setActive(true);
  }

  addStatic(look) {
    this.statics.push(look);
    return this.world.createBody();
  }

  addMover(bodyDef, look) {
    const body = this.world.createBody({ type: 'dynamic', ...bodyDef });
    this.movers.push({ body, look });
    return body;
  }

  /** Runs after every physics step. */
  onStep(hook) {
    this.hooks.push(hook);
  }

  /** Calls back when a marble starts touching the body. */
  onTouch(body, callback) {
    this.world.on('begin-contact', (contact) => {
      const a = contact.getFixtureA().getBody();
      const b = contact.getFixtureB().getBody();
      const other = a === body ? b : b === body ? a : null;
      if (this.marbles.includes(other)) callback();
    });
  }

  emit(type, data = {}) {
    this.events.push({ step: this.step, type, ...data });
    if (type === 'finish' && this.finishStep === null) {
      this.finishStep = this.step;
      this.endStep = Math.min(this.step + COAST_STEPS, MAX_STEPS);
    }
  }

  /** Called by an ending when it has gone off. */
  finish() {
    if (this.finishStep === null) this.emit('finish');
  }

  get ended() {
    return this.step >= this.endStep;
  }

  advance() {
    if (this.ended) return;
    this.world.step(DT, 8, 4);
    this.step++;
    this.removeFallen();
    for (const hook of this.hooks) hook(this);
    this.recorder.push(this.bodies);
    if (this.finishStep === null) this.checkStalled();
  }

  /** Simulates up to the given step, or to the end of the run. */
  advanceTo(step) {
    while (this.step < step && !this.ended) this.advance();
  }

  removeFallen() {
    const floor = this.machine.bounds.minY - 3;
    for (const body of this.bodies) {
      if (body.isActive() && body.getPosition().y < floor) {
        body.setActive(false);
        this.emit('lost', { mover: this.bodies.indexOf(body) });
      }
    }
  }

  checkStalled() {
    const moving = this.bodies.some(
      (b) =>
        b.isActive() &&
        b.isAwake() &&
        (b.getLinearVelocity().length() > STILL_SPEED ||
          Math.abs(b.getAngularVelocity()) > STILL_SPEED),
    );
    this.stillSteps = moving ? 0 : this.stillSteps + 1;
    if (this.stillSteps >= STALL_STEPS || this.step >= MAX_STEPS) {
      this.emit('stall');
      this.endStep = this.step;
    }
  }

  /** Events after one frame, up to and including another. */
  eventsBetween(from, to) {
    return this.events.filter((e) => e.step > from && e.step <= to);
  }

  /** Outcome as it was known at a given step: 'finish', 'stall' or null. */
  outcomeAt(step) {
    const e = this.events.find((e) => e.type === 'finish' || e.type === 'stall');
    return e && e.step <= step ? e.type : null;
  }
}
