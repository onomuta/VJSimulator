import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLES } from '../src/examples.js';

const GEAR = { mixer: 'ミキサー', kp: 'entrancer', dvd1: 'DVD 1', dvd2: 'DVD 2', monitor: 'モニター', laptop: 'ノートPC', console: 'コンソール', conv: '変換器', tap: '電源タップ', tap2: '電源タップ 2', p10: 'P-10', dvj1: 'DVJ-1000 1', dvj2: 'DVJ-1000 2', oc: '書画カメラ' };

test('プリセットは3つ。端子は1本ずつで、挿す機材は机に出ている', () => {
  assert.equal(Object.keys(EXAMPLES).length, 3);
  for (const ex of Object.values(EXAMPLES)) {
    const ports = ex.wires.flat();
    assert.equal(new Set(ports).size, ports.length, ex.name);
    for (const id of ports) {
      const device = id.split('.')[0];
      if (device !== 'projector') assert.ok(GEAR[device] in ex.gear, `${ex.name}: ${id}`);
    }
  }
});
