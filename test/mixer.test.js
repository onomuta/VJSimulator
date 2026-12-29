import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, toggleEffect, pressWipe, tap, effective, WIPES } from '../src/mixer.js';

test('重ねる系のエフェクトは1つだけ。ほかは重ねられる', () => {
  const s = createState();
  ['mirror', 'chroma', 'pinp'].forEach((n) => toggleEffect(s, 'B', n));
  assert.deepEqual([...s.fx.B], ['mirror', 'pinp']);
  toggleEffect(s, 'B', 'pinp');
  assert.deepEqual([...s.fx.B], ['mirror']);
});

test('WIPEは押し直すと次の形になり、一周する', () => {
  const s = createState();
  pressWipe(s);
  assert.equal(s.mode, 'wipe');
  assert.equal(s.wipe, 0);
  for (let i = 0; i < WIPES.length; i++) pressWipe(s);
  assert.equal(s.wipe, 0);
});

test('0.5秒間隔のタップは120BPM。間があくと数え直す', () => {
  const s = createState();
  [10, 10.5, 11, 11.5].forEach((t) => tap(s, t));
  assert.equal(s.bpm, 120);
  tap(s, 20);
  assert.equal(s.taps.length, 1);
  assert.equal(s.bpm, 120);
});

test('BPM同期は拍ごとにAとBを切り替える', () => {
  const s = Object.assign(createState(), { sync: true, bpm: 60 });
  assert.equal(effective(s, 0.5).pos, 0);
  assert.equal(effective(s, 1.5).pos, 1);
});

test('AとBが同じ入力なら、拍ごとにエフェクトを入り切りする', () => {
  const s = Object.assign(createState(), { sync: true, bpm: 60, B: 1 });
  assert.deepEqual(effective(s, 0.5), { pos: s.fader, fxOn: true });
  assert.equal(effective(s, 1.5).fxOn, false);
});

test('TRANSFORMERを押している間は、そのチャンネルが出る', () => {
  const s = createState();
  s.transformer = 'B';
  assert.equal(effective(s, 0).pos, 1);
});
