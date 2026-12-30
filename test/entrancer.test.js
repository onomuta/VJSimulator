import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEntrancer, touch, lift, position, setLever, pressHold, pressMemory, stepProgram, programValue, tapTempo, PROGRAMS } from '../src/entrancer.js';

test('指を離すと効果が消え、HOLD なら残る', () => {
  const s = createEntrancer();
  touch(s, 0.2, 0.8, 0); lift(s, 1);
  assert.equal(position(s, 2), null);
  pressHold(s);
  assert.deepEqual(position(s, 2), { x: 0.2, y: 0.8 });
});

test('パッドモーションは録った動きを繰り返し、FUNCTION の後にレバーで消える', () => {
  const s = createEntrancer();
  setLever(s, 'motion', 0);
  touch(s, 0.1, 0.5, 1); touch(s, 0.9, 0.5, 2); lift(s, 3);
  setLever(s, 'motion', 3); setLever(s, 'motion', 10);
  assert.equal(position(s, 10.5).x, 0.1);
  assert.equal(position(s, 11.5).x, 0.9);
  assert.equal(position(s, 12.5).x, 0.1); // 2秒で一周
  setLever(s, 'motion', 13); s.func = true; setLever(s, 'motion', 14);
  assert.equal(position(s, 15), null);
});

test('メモリーは FUNCTION の後で保存し、そのままだと呼び出す', () => {
  const s = createEntrancer();
  assert.equal(pressMemory(s, 0), 'empty');
  stepProgram(s, 1); s.balance = 0.3; s.func = true;
  assert.equal(pressMemory(s, 0), 'stored');
  stepProgram(s, 0); s.balance = 1;
  assert.equal(pressMemory(s, 0), 'recalled');
  assert.equal(s.program, PROGRAMS.at(-1)[0]);
  assert.equal(s.balance, 0.3);
  assert.equal(programValue(s), 1);
});

test('TAP の間隔から BPM が決まる', () => {
  const s = createEntrancer();
  for (const t of [0, 0.4, 0.8, 1.2]) tapTempo(s, t);
  assert.equal(s.bpm, 150);
});
