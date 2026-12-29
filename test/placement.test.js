import test from 'node:test';
import assert from 'node:assert/strict';
import { bounds, overlaps, keepOn } from '../src/placement.js';

const box = (x, z, ry = 0) => ({ x, z, ry, w: 4, d: 2 });

test('横に並べると重ならず、寄せると重なる', () => {
  assert.equal(overlaps(box(0, 0), box(4, 0)), false);
  assert.equal(overlaps(box(0, 0), box(3, 0)), true);
});

test('90度回すと幅と奥行が入れ替わる', () => {
  const b = bounds(box(0, 0, Math.PI / 2));
  assert.ok(Math.abs(b.x1 - 1) < 1e-9 && Math.abs(b.z1 - 2) < 1e-9);
});

test('机の外に出る位置は内側へ戻す', () => {
  assert.deepEqual(keepOn(box(20, -20), { x0: -10, x1: 10, z0: -5, z1: 5 }), { x: 8, z: -4 });
});
