import test from 'node:test';
import assert from 'node:assert/strict';
import { createSoft, act, update, clipTime, hitAt, HITS, CLIPS } from '../src/vjsoft.js';
import { converting, consoleReady } from '../src/signal.js';

test('素材は選んでいるデッキに読み込まれる', () => {
  const s = createSoft();
  act(s, 'assign:B'); act(s, 'clip', 5);
  assert.equal(s.B.clip, 5);
  act(s, 'step', CLIPS.length - 5);
  assert.equal(s.B.clip, 0);
});

test('SCRATCH中は素材が逆に進み、SYNC中は1小節で頭に戻る', () => {
  const s = createSoft();
  update(s, 1); act(s, 'scratch:A', true); update(s, 1);
  assert.equal(s.A.time, -2);
  act(s, 'sync:B'); s.clock = 240 / s.bpm + 0.25;
  assert.ok(Math.abs(clipTime(s, 'B') - 0.25) < 1e-9);
});

test('TAPの間隔からBPMが決まる', () => {
  const s = createSoft();
  for (const t of [10, 10.5, 11, 11.5]) act(s, 'tap', t);
  assert.equal(s.bpm, 120);
});

test('画面のボタンは重ならない', () => {
  for (const a of HITS) assert.equal(hitAt(a.x + a.w / 2, a.y + a.h / 2), a);
});

test('FD を選ぶと A/B SWITCH はゆっくり切り替わる', () => {
  const s = createSoft();
  act(s, 'fade', 2); act(s, 'switch'); update(s, 0.5);
  assert.equal(s.fader, 0.5);
  update(s, 0.6);
  assert.equal(s.fader, 1);
});

const port = (id, device, role) => [id, { id, device, role }];
const ports = new Map([port('laptop.vga', 'laptop', 'out'), port('laptop.ac', 'laptop', 'power'), port('laptop.usb', 'laptop', 'usb'),
  port('conv.rgbin', 'conv', 'in'), port('conv.dc', 'conv', 'power'), port('console.usb', 'console', 'usb'),
  port('tap.0', 'tap', 'supply'), port('tap.1', 'tap', 'supply')]);
const cable = (a, b) => ({ ends: [{ port: a }, { port: b }] });

test('変換器はPCと変換器の両方に電源があるときだけ映像にする', () => {
  const vga = cable('laptop.vga', 'conv.rgbin'), pc = cable('laptop.ac', 'tap.0'), conv = cable('conv.dc', 'tap.1');
  assert.equal(converting([vga, pc], ports), false);
  assert.equal(converting([vga, pc, conv], ports), true);
  assert.equal(converting([pc, conv], ports), false);
});

test('コンソールはUSBとPCの電源が要る', () => {
  const usb = cable('console.usb', 'laptop.usb');
  assert.equal(consoleReady([usb], ports), false);
  assert.equal(consoleReady([usb, cable('laptop.ac', 'tap.0')], ports), true);
});
