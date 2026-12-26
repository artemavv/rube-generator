// Runs every module alone over a range of arrival speeds:
//   node tools/bench.js [moduleName]
import { placeStage } from '../src/generator/index.js';
import { boundsOf } from '../src/geometry.js';
import { ENDINGS, MIDDLES } from '../src/modules/index.js';
import { Rng } from '../src/rng.js';
import { buildParts } from '../src/sim/parts.js';
import { Simulation, STEP_HZ } from '../src/sim/simulation.js';

/**
 * Sends in one marble, or two if the module needs a crowd, or none if speed is
 * 0. Reports when and how fast a marble leaves, or when an ending goes off.
 * `exit` is null if that never happens.
 */
export function tryModule(module, speed, dir, variant) {
  const marbles = module.accepts?.({ speed: [2, 2], marbles: 1 }) === false ? 2 : 1;
  const port = { x: -1.5 * dir, y: 0, dir, speed: [speed, speed], marbles };
  const rng = new Rng(`${module.name}-${variant}`);
  const stage = placeStage(module, rng, port, []);
  if (!stage) return null;
  const { out } = stage;
  const run = 0.1 + marbles * 0.5; // length of the level track leading in
  const arrivals = Array.from({ length: marbles }, (_, i) => (
    { type: 'marble', x: port.x - dir * (0.5 + i * 0.5), y: 0.175, speed: speed * dir }
  ));
  const parts = [
    { type: 'track', side: dir > 0 ? 'right' : 'left', points: [[port.x - dir * (run + 0.1), 0], [port.x, 0]] },
    ...(speed ? arrivals : []),
    ...stage.parts,
  ];
  const result = { exit: null, exitSpeed: null, stage, parts };
  const machine = {
    bounds: boundsOf(stage.solids.flat()),
    build(sim) {
      buildParts(sim, parts);
      sim.onStep(() => {
        if (!out || result.exit !== null) return;
        for (const marble of sim.marbles) {
          const p = marble.getPosition();
          if ((p.x - out.x) * out.dir > 0.05 && Math.abs(p.y - out.y) < 0.8) {
            result.exit = sim.step / STEP_HZ;
            result.exitSpeed = Math.abs(marble.getLinearVelocity().x);
            sim.emit('finish');
          }
        }
      });
    },
  };
  result.sim = new Simulation(machine, `bench-${variant}`, 1);
  result.sim.advanceTo(20 * STEP_HZ);
  if (!out && result.sim.finishStep !== null) {
    result.exit = result.sim.finishStep / STEP_HZ;
    result.exitSpeed = 0;
  }
  return result;
}

export const BENCH_SPEEDS = [1, 1.3, 1.6, 2, 2.5, 3, 3.5];

export function benchModule(module, variants = 20) {
  const rows = BENCH_SPEEDS.map((speed) => {
    let passed = 0;
    const times = [];
    const speeds = [];
    for (let v = 0; v < variants; v++) {
      const r = tryModule(module, speed, v % 2 ? 1 : -1, v);
      if (r?.exit == null) continue;
      passed++;
      times.push(r.exit);
      speeds.push(r.exitSpeed);
    }
    return { speed, passed: passed / variants, times, speeds };
  });
  const times = rows.flatMap((r) => r.times).sort((a, b) => a - b);
  const speeds = rows.flatMap((r) => r.speeds).sort((a, b) => a - b);
  return {
    rate: rows.reduce((sum, r) => sum + r.passed, 0) / rows.length,
    rows,
    seconds: times[times.length >> 1],
    exitSpeeds: [speeds[Math.floor(speeds.length * 0.05)], speeds[Math.floor(speeds.length * 0.95)]],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const table = {};
  for (const module of [...MIDDLES, ...ENDINGS]) {
    if (process.argv[2] && module.name !== process.argv[2]) continue;
    const b = benchModule(module);
    table[module.name] = {
      ...Object.fromEntries(b.rows.map((r) => [`v${r.speed}`, `${Math.round(r.passed * 100)}%`])),
      seconds: b.seconds?.toFixed(1),
      exit: b.exitSpeeds.map((s) => s?.toFixed(1)).join('-'),
    };
  }
  console.table(table);
}
