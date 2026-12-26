import test from 'node:test';
import assert from 'node:assert/strict';
import { MIDDLES } from '../src/modules/index.js';
import { benchModule, tryModule } from '../tools/bench.js';

for (const module of MIDDLES) {
  test(`${module.name} passes a marble on, and only when one arrives`, () => {
    const { rate } = benchModule(module, 10);
    assert.ok(rate >= 0.8, `only ${Math.round(rate * 100)}% got through`);
    for (const dir of [1, -1]) {
      assert.equal(tryModule(module, 0, dir, 1).exit, null, 'a marble left on its own');
    }
  });
}
