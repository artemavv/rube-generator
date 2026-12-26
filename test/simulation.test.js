import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMachine } from '../src/generator/index.js';
import { Playback } from '../src/sim/playback.js';
import { Simulation } from '../src/sim/simulation.js';

const trace = (sim) =>
  Array.from({ length: sim.recorder.length }, (_, i) => {
    const p = sim.recorder.pose(0, i);
    return [p.x, p.y, p.angle];
  });

const run = (seed, attempt) => {
  const sim = new Simulation(generateMachine(seed), seed, attempt);
  sim.advanceTo(Infinity);
  return sim;
};

test('same seed and attempt give identical motion', () => {
  const a = run('42', 1);
  const b = run('42', 1);
  assert.deepEqual(trace(a), trace(b));
  assert.deepEqual(a.events, b.events);
});

test('a new attempt gives different motion', () => {
  assert.notDeepEqual(trace(run('42', 1)), trace(run('42', 2)));
});

test('rewinding and skipping does not change the run', () => {
  const straight = run('42', 1);
  const p = new Playback(generateMachine('42'), '42');
  p.toggle();
  for (let i = 0; i < 100; i++) p.tick(0.0173);
  p.skip(-5);
  assert.equal(p.time, 0);
  p.skip(5);
  assert.equal(p.time, 5);
  p.skip(-3);
  for (let i = 0; i < 20; i++) p.skip(5);
  assert.ok(p.atEnd);
  assert.equal(p.playing, false);
  assert.deepEqual(trace(p.sim), trace(straight));
});

test('outcome is hidden again after rewinding past it', () => {
  const p = new Playback(generateMachine('42'), '42');
  p.seek(60);
  assert.ok(p.outcome);
  p.seek(0);
  assert.equal(p.outcome, null);
});

test('reset starts a new attempt only once the run has begun', () => {
  const p = new Playback(generateMachine('42'), '42');
  p.reset();
  assert.equal(p.attempt, 1);
  p.skip(5);
  p.reset();
  assert.equal(p.attempt, 2);
  assert.equal(p.time, 0);
});

test('events are reported once, however playback is sliced', () => {
  const sim = run('3', 1);
  assert.ok(sim.events.length > 0);
  const seen = [];
  for (let f = 0; f < sim.step; f += 1.7) seen.push(...sim.eventsBetween(f, Math.min(f + 1.7, sim.step)));
  assert.deepEqual(seen, sim.events);
});
