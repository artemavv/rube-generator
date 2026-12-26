import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMachine } from '../src/generator/index.js';
import { closerThan } from '../src/geometry.js';
import { ENDINGS } from '../src/modules/index.js';
import { Simulation } from '../src/sim/simulation.js';

const machines = Array.from({ length: 300 }, (_, i) => generateMachine(String(i)));
const shape = (m) => m.stages.map((s) => [s.name, s.parts]);

test('a seed always gives the same machine, and seeds differ', () => {
  assert.deepEqual(shape(generateMachine('7')), shape(machines[7]));
  assert.equal(new Set(machines.map((m) => JSON.stringify(shape(m)))).size, machines.length);
});

test('closerThan detects crossing, near and distant lines', () => {
  const line = [[0, 0], [4, 0]];
  assert.ok(closerThan(line, [[2, -1], [2, 1]], 0.01));
  assert.ok(closerThan(line, [[0, 0.3], [4, 0.3]], 0.4));
  assert.ok(!closerThan(line, [[0, 0.5], [4, 0.5]], 0.4));
});

test('no two stages overlap', () => {
  machines.forEach((machine, seed) => {
    const stages = [...machine.stages, ...machine.sideStages];
    stages.forEach((a, i) => {
      for (const b of stages.slice(i + 1)) {
        const clash = a.solids.some((p) => b.solids.some((q) => closerThan(p, q, 0.1)));
        assert.ok(!clash, `seed ${seed}: ${a.name} overlaps ${b.name}`);
      }
    });
  });
});

test('each stage begins where the previous one ends, and only the last is an ending', () => {
  const endings = ENDINGS.map((e) => e.name);
  const tracks = machines.flatMap((m) => [m.stages, m.sideStages]).filter((t) => t.length);
  for (const stages of tracks) {
    stages.slice(1).forEach((s, i) => assert.equal(s.in, stages[i].out));
    assert.deepEqual(
      stages.map((s) => endings.includes(s.name)),
      stages.map((_, i) => i === stages.length - 1),
    );
  }
});

test('waiting objects stay put until they are touched', () => {
  const machine = machines.find((m) => m.stages.findIndex((s) => s.name === 'dominoes') > 3);
  const sim = new Simulation(machine, 'x', 1);
  sim.advanceTo(120);
  sim.movers.forEach(({ look }, i) => {
    if (look.kind === 'domino') assert.deepEqual(sim.recorder.pose(i, 120), sim.recorder.pose(i, 0));
  });
});

test('some machines have side tracks, and they never decide the run', () => {
  const withSide = machines.filter((m) => m.sideStages.length);
  assert.ok(withSide.length > 60 && withSide.length < 180, `${withSide.length} of 300`);
  for (const m of machines) {
    assert.ok(m.sideStages.every((s) => s.parts.every((p) => p.minor)));
    assert.ok(m.stages.every((s) => s.parts.every((p) => !p.minor)));
  }
});

test('one or two billiard balls whenever there are balls to spare', () => {
  for (const m of machines) {
    const balls = [...m.stages, ...m.sideStages].flatMap((s) => s.parts).filter((p) => p.type === 'marble');
    const billiards = balls.filter((p) => p.billiard).length;
    assert.ok(billiards <= 2 && (balls.length === 1 ? billiards === 0 : billiards >= 1));
  }
});
