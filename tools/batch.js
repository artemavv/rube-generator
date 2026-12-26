// Runs many seeds without a browser: node tools/batch.js [count] [firstSeed]
import { generateMachine } from '../src/generator/index.js';
import { Simulation, STEP_HZ } from '../src/sim/simulation.js';

const count = Number(process.argv[2] ?? 100);
const first = Number(process.argv[3] ?? 1);
const durations = [];
const failed = [];
const started = performance.now();

for (let seed = first; seed < first + count; seed++) {
  const sim = new Simulation(generateMachine(String(seed)), String(seed), 1);
  sim.advanceTo(Infinity);
  if (sim.finishStep !== null) {
    durations.push(sim.finishStep / STEP_HZ);
  } else {
    const p = sim.recorder.pose(0, sim.recorder.length - 1);
    failed.push(`seed ${seed}: marble at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
  }
}

durations.sort((a, b) => a - b);
const at = (q) => durations[Math.floor(q * (durations.length - 1))]?.toFixed(1);
console.log(`finished ${durations.length}/${count}`);
console.log(`duration s: min ${at(0)}, median ${at(0.5)}, max ${at(1)}`);
console.log(`${((performance.now() - started) / count).toFixed(1)} ms per run`);
for (const line of failed.slice(0, 10)) console.log(line);
