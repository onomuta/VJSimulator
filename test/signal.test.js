import test from 'node:test';
import assert from 'node:assert/strict';
import { canPlug, peer, isPowered, source } from '../src/signal.js';

const port = (id, device, connector, role) => [id, { id, device, connector, role }];
const ports = new Map([
  port('dvd.av', 'dvd', 'mini', 'out'),
  port('mixer.in1', 'mixer', 'rca', 'in'),
  port('mixer.out1', 'mixer', 'rca', 'out'),
  port('mixer.out2', 'mixer', 'rca', 'out'),
  port('mixer.dc', 'mixer', 'dc', 'power'),
  port('tap.0', 'tap', 'outlet', 'supply'),
]);
const cable = (a, ap, b, bp) => ({ ends: [{ connector: a, port: ap }, { connector: b, port: bp }] });

test('映像は出力から入力へ届く', () => {
  const cables = [cable('mini', 'dvd.av', 'rca', 'mixer.in1')];
  assert.equal(source(cables, ports, 'mixer.in1').id, 'dvd.av');
});

test('出力同士は挿せるが、どちらの入力にもならない', () => {
  const cables = [cable('rca', 'mixer.out1', 'rca', 'mixer.out2')];
  assert.equal(peer(cables, ports, 'mixer.out1').id, 'mixer.out2');
  assert.equal(source(cables, ports, 'mixer.in1'), null);
});

test('片側だけ挿しても届かない', () => {
  const cables = [cable('mini', null, 'rca', 'mixer.in1')];
  assert.equal(source(cables, ports, 'mixer.in1'), null);
});

test('電源はDC側とコンセント側の両方が要る', () => {
  assert.equal(isPowered([cable('dc', 'mixer.dc', 'outlet', null)], ports, 'mixer'), false);
  assert.equal(isPowered([cable('dc', 'mixer.dc', 'outlet', 'tap.0')], ports, 'mixer'), true);
});

test('形の違う端子と、ふさがった端子には挿せない', () => {
  const cables = [cable('rca', 'mixer.in1', 'rca', null)];
  assert.equal(canPlug(cables, cables[0].ends[1], ports.get('dvd.av')), false);
  assert.equal(canPlug(cables, cables[0].ends[1], ports.get('mixer.in1')), false);
  assert.equal(canPlug(cables, cables[0].ends[1], ports.get('mixer.out1')), true);
});
