import test from 'node:test';
import assert from 'node:assert/strict';
import { DISCS, createShelf, discAt, moveDisc, returnDisc } from '../src/discs.js';

test('プレーヤーから外したディスクは、元のポケットか最初の空きに戻る', () => {
  const s = createShelf();
  returnDisc(s, 'geo');
  assert.equal(s.geo, 'case0');
  moveDisc(s, 'tunnel', 'case1');
  returnDisc(s, 'city');
  assert.equal(s.city, 'case2');
});

test('最初は4台に1枚ずつ入っていて、ケースに空きがある', () => {
  const s = createShelf();
  assert.equal(discAt(s, 'dvd1').id, 'geo');
  assert.equal(discAt(s, 'dvd2').id, 'city');
  assert.equal(discAt(s, 'dvj1').id, 'tunnel');
  assert.equal(discAt(s, 'dvj2').id, DISCS[3].id);
  assert.equal(discAt(s, 'case0'), null);
  assert.equal(discAt(s, 'case1'), null);
  assert.equal(discAt(s, 'case2'), null);
  assert.equal(DISCS.length, 16);
});

test('ディスクがある場所には重ねて置けない', () => {
  const s = createShelf();
  assert.equal(moveDisc(s, 'tunnel', 'dvd1'), false);
  assert.equal(discAt(s, 'dvd1').id, 'geo');
});

test('出してから別のディスクを入れられる', () => {
  const s = createShelf();
  assert.equal(moveDisc(s, 'geo', 'case0'), true);
  assert.equal(moveDisc(s, 'tunnel', 'dvd1'), true);
  assert.equal(discAt(s, 'dvd1').id, 'tunnel');
  assert.equal(discAt(s, 'case2'), null);
});
