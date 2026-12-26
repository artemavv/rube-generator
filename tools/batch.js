// Runs many seeds without a browser and reports how they went:
//   node tools/batch.js [count] [firstSeed]
import { generateMachine } from '../src/generator/index.js';
import { Simulation, STEP_HZ } from '../src/sim/simulation.js';

const count = Number(process.argv[2] ?? 100);
const first = Number(process.argv[3] ?? 1);
const durations = [];
const estimateErrors = [];
const failures = [];
const stats = {}; // per module: how often a marble reached it, and got no further
let layoutMs = 0;
let slowest = 0;

/** Index of the last stage that any marble got into. */
function furthestStage(sim, stages) {
  let best = 0;
  sim.movers.forEach(({ look }, m) => {
    if (look.kind !== 'marble' && look.kind !== 'billiard') return;
    const from = sim.recorder.pose(m, 0);
    for (let f = 0; f < sim.recorder.length; f += 6) {
      const { x, y } = sim.recorder.pose(m, f);
      if (Math.hypot(x - from.x, y - from.y) < 0.1) continue; // not released yet
      for (let i = stages.length - 1; i > best; i--) {
        const b = stages[i].box;
        const entry = stages[i].in;
        const entered = (x - entry.x) * entry.dir > 0.1 || y < entry.y - 0.4;
        if (entered && x > b.minX && x < b.maxX && y > b.minY && y < b.maxY) best = i;
      }
    }
  });
  return best;
}

for (let n = first; n < first + count; n++) {
  const seed = String(n);
  const t = performance.now();
  const machine = generateMachine(seed);
  const ms = performance.now() - t;
  layoutMs += ms;
  slowest = Math.max(slowest, ms);
  const sim = new Simulation(machine, seed, 1);
  sim.advanceTo(Infinity);

  const { stages } = machine;
  const finished = sim.finishStep !== null;
  const reached = finished ? stages.length - 1 : furthestStage(sim, stages);
  for (let i = 0; i <= reached; i++) {
    const s = (stats[stages[i].name] ??= { reached: 0, failed: 0 });
    s.reached++;
    if (!finished && i === reached) s.failed++;
  }
  if (finished) {
    const seconds = sim.finishStep / STEP_HZ;
    durations.push(seconds);
    if (seconds < 10) failures.unshift(`seed ${seed}: finished too soon, in ${seconds.toFixed(1)} s: ${stages.map((s) => s.name)}`);
    estimateErrors.push(seconds / stages.reduce((sum, s) => sum + s.duration, 0));
  } else {
    const what = sim.events.some((e) => e.type === 'lost') ? 'lost' : 'stuck';
    const after = stages[reached - 1]?.name;
    failures.push(`seed ${seed}: ${what} in stage ${reached}/${stages.length - 1} ${stages[reached].name} (after ${after})`);
  }
}

const quantiles = (list) => {
  const sorted = list.toSorted((a, b) => a - b);
  return [0, 0.5, 1].map((q) => sorted[Math.floor(q * (sorted.length - 1))]?.toFixed(2)).join(' / ');
};
console.log(`finished ${durations.length}/${count}`);
console.log(`seconds (min / median / max): ${quantiles(durations)}`);
console.log(`actual vs estimated duration: ${quantiles(estimateErrors)}`);
console.log(`layout: ${(layoutMs / count).toFixed(1)} ms on average, ${slowest.toFixed(0)} ms at worst`);
console.table(stats);
for (const line of failures.slice(0, 15)) console.log(line);
