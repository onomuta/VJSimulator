import test from 'node:test';
import assert from 'node:assert/strict';
import * as p10 from '../src/p10.js';
import * as dvj from '../src/dvj.js';

const frame = () => 'frame';

test('P-10: パッドで再生し、取り込んで消せる', () => {
  const s = p10.createP10();
  assert.equal(p10.pressPad(s, 2, frame), 'play');
  assert.equal(s.ext, false);
  s.bank = 2;
  assert.equal(p10.pressPad(s, 0, frame), 'empty');
  p10.arm(s, 'still');
  assert.equal(p10.pressPad(s, 0, () => null), 'nosignal');
  assert.equal(p10.pressPad(s, 0, frame), 'captured');
  p10.arm(s, 'delete'); p10.pressPad(s, 0, frame);
  assert.equal(s.pads[2][0], null);
});

test('P-10: 動画の録画は決まった長さで止まる。A-Bの間を繰り返す', () => {
  const s = p10.createP10(); s.bank = 3;
  p10.arm(s, 'movie');
  assert.equal(p10.pressPad(s, 1, frame, 0), 'recording');
  for (let i = 1; i < 100; i++) p10.update(s, 0.1, i * 0.11, frame);
  assert.equal(s.recording, null);
  assert.equal(s.pads[3][1].frames.length, p10.MOVIE_MAX);
  p10.pressPad(s, 1, frame);
  p10.update(s, 1, 20, frame); p10.pressRepeat(s);
  p10.update(s, 2, 22, frame); p10.pressRepeat(s);
  p10.update(s, 3, 25, frame);
  assert.ok(s.time >= 1 && s.time < 3);
});

test('DVJ: テンポ、CUE、ループ', () => {
  const s = dvj.createDvj();
  s.tempo = 1; assert.ok(Math.abs(dvj.tempoRate(s) - 1.1) < 1e-9);
  s.tempo = 0.5; s.brake = s.start = 0;
  dvj.update(s, 2); assert.equal(s.pos, 2);
  dvj.pressCue(s); assert.equal(s.pos, 0); assert.equal(s.playing, false);
  dvj.pressCue(s); dvj.update(s, 1); assert.equal(s.pos, 1); // 押している間は試し再生
  dvj.releaseCue(s); assert.equal(s.pos, 0);
  dvj.pressPlay(s); dvj.update(s, 1); dvj.loopIn(s); dvj.update(s, 2); assert.equal(dvj.loopOut(s), true);
  dvj.update(s, 3); assert.ok(s.pos >= 1 && s.pos < 3);
});

test('DVJ: 上面を触ると映像が手についてくる', () => {
  const s = dvj.createDvj();
  s.touch = true; dvj.update(s, 1); assert.equal(s.pos, 0);
  dvj.jog(s, 1); assert.ok(Math.abs(s.pos - 1.8) < 1e-9);
  dvj.jog(s, -2); assert.ok(Math.abs(s.pos - 598.2) < 1e-9);
});
