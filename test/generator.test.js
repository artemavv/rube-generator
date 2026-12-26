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
  machines.forEach(({ stages }, seed) => {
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
  for (const { stages } of machines) {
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

const balls = (stage) => stage.parts.filter((p) => p.type === 'marble');

test('one marble starts, one is due at the ending, and some machines run two between', () => {
  let withPairs = 0;
  for (const { stages } of machines) {
    assert.equal(balls(stages[0]).length, 1);
    assert.equal(stages[0].out.marbles, 1);
    assert.equal(stages.at(-1).in.marbles, 1);
    if (stages.some((s) => s.out?.marbles > 1)) withPairs++;
  }
  assert.ok(withPairs > 50, `only ${withPairs} of 300`);
});

test('a finished run has a single marble at the ending', () => {
  let finished = 0;
  machines.slice(0, 80).forEach((machine, seed) => {
    const sim = new Simulation(machine, String(seed), 1);
    sim.advanceTo(Infinity);
    if (sim.finishStep === null) return;
    finished++;
    const { box, in: port } = machine.stages.at(-1);
    const there = sim.marbles.filter((m) => {
      const { x, y } = m.getPosition();
      return x > box.minX && x < box.maxX && y > box.minY && y < box.maxY && (x - port.x) * port.dir > 0;
    });
    assert.equal(there.length, 1, `seed ${seed}`);
  });
  assert.ok(finished > 50);
});

test('one or two billiard balls whenever there are balls to spare', () => {
  for (const m of machines) {
    const all = m.stages.flatMap(balls);
    const billiards = all.filter((p) => p.billiard).length;
    assert.ok(billiards <= 2 && (all.length === 1 ? billiards === 0 : billiards >= 1));
  }
});
