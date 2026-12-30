import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage, find, pick, move, scatter, tidy, onStage, elevations, magnification, shade } from '../src/document-camera.js';

test('はじめは少し並んでいて、片付けると全部置き場に戻る', () => {
  const s = createStage();
  assert.ok(s.items.filter(onStage).length > 10);
  tidy(s);
  assert.equal(s.items.filter(onStage).length, 0);
});

test('動かした物は一番上になり、そこで拾える', () => {
  const s = createStage(); tidy(s);
  const paper = find(s, 'paper0');
  move(s, paper, 0, 0);
  assert.equal(pick(s, 1, 1), paper);
  const bead = find(s, 'bead3');
  move(s, bead, 0, 0);
  assert.equal(pick(s, 0, 0), bead);
  assert.ok(elevations(s).get('bead3') > 0); // 紙の上に載る
});

test('固い物はビーズを押しのけ、紙は押さない', () => {
  const s = createStage(); tidy(s);
  const bead = find(s, 'bead0');
  move(s, bead, 0, 0);
  move(s, find(s, 'paper0'), 1, 0);
  assert.equal(bead.x, 0);
  move(s, find(s, 'marble0'), -4, 0);
  assert.ok(bead.x >= 8.9);
});

test('ばらまくとビーズが台に増える。台の外には出ない', () => {
  const s = createStage(); tidy(s);
  assert.equal(scatter(s), 10);
  assert.equal(s.items.filter((i) => i.kind === 'bead' && onStage(i)).length, 10);
  move(s, find(s, 'dice0'), 999, -999);
  assert.deepEqual([find(s, 'dice0').x, find(s, 'dice0').y], [305, -112]);
});

test('ズームと色の明暗', () => {
  const s = createStage();
  assert.equal(magnification(s), 1);
  s.zoom = 1;
  assert.equal(magnification(s), 3.5);
  assert.equal(shade('#808080', 2), '#ffffff');
});
