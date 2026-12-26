import test from 'node:test';
import assert from 'node:assert/strict';
import { ENDINGS, MIDDLES } from '../src/modules/index.js';
import { benchModule, tryModule } from '../tools/bench.js';

for (const module of [...MIDDLES, ...ENDINGS]) {
  test(`${module.name} works when a marble arrives, and only then`, () => {
    const { rate } = benchModule(module, 30);
    // Some jam on purpose: see JAM_CHANCE.
    assert.ok(rate >= 0.75, `only ${Math.round(rate * 100)}% got through`);
    for (const dir of [1, -1]) {
      assert.equal(tryModule(module, 0, dir, 1).exit, null, 'it went off on its own');
    }
  });
}
