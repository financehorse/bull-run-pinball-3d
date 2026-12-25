import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sweep } from './drops';

// Four files, so the parts run side by side.
test('a ball dropped anywhere on any floor finds its way home, part 2 of 4', () => {
  const r = sweep(1, 4); assert.ok(r.n > 600, `only ${r.n} drops`); assert.deepEqual(r.stuck, []);
});
