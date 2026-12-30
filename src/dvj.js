// Pioneer DVJ-1000（DJ用のDVDプレーヤー）の再生の操作。3Dには依存しない。
export const RANGES = [{ name: '±6', k: 0.06 }, { name: '±10', k: 0.1 }, { name: '±16', k: 0.16 }, { name: 'WIDE', k: 1 }];
export const BEAT = 60 / 128;
const LENGTH = 600; // 1枚は10分でひと回り
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const wrap = (t) => ((t % LENGTH) + LENGTH) % LENGTH;

export function createDvj() {
  return { pos: 0, speed: 1, playing: true, cue: 0, preview: false, hot: [null, null, null], recMode: false,
    loop: { in: null, out: null, on: false }, bounce: false, dir: 1, back: false,
    tempo: 0.5, range: 1, vinyl: true, touch: false, bend: 0, search: 0, brake: 0.2, start: 0.2 };
}

/** テンポのつまみ(0〜1)からの倍率。中央が0% */
export const tempoRate = (s) => 1 + (s.tempo - 0.5) * 2 * RANGES[s.range].k;

/** 新しいディスクは頭から */
export function load(s) {
  Object.assign(s, { pos: 0, speed: 0, playing: false, cue: 0, hot: [null, null, null], loop: { in: null, out: null, on: false } });
}

export function pressPlay(s) {
  if (s.preview) { s.preview = false; s.playing = true; return; } // CUE を押しながらなら、そのまま再生
  s.playing = !s.playing;
}

/** CUE。止まっているときは今の場所を頭出し点にし、押している間だけ試し再生。再生中は頭出し点へ戻る */
export function pressCue(s) {
  if (s.playing && !s.preview) { s.pos = s.cue; s.playing = false; s.speed = 0; return; }
  if (Math.abs(s.pos - s.cue) > 0.05) { s.cue = s.pos; return; }
  s.preview = true; s.playing = true; s.speed = 1;
}
export function releaseCue(s) {
  if (!s.preview) return;
  s.preview = false; s.playing = false; s.speed = 0; s.pos = s.cue;
}

/** ホットキュー。空なら覚え、覚えていればそこから再生 */
export function pressHot(s, i) {
  if (s.recMode || s.hot[i] === null) { s.hot[i] = s.pos; s.recMode = false; return 'stored'; }
  s.pos = s.hot[i]; s.playing = true; s.speed = 1; s.loop.on = false;
  return 'jumped';
}

export function loopIn(s) { s.loop = { in: s.pos, out: null, on: false }; s.cue = s.pos; }
export function loopOut(s) {
  if (s.loop.in === null || s.pos - s.loop.in < 0.05) return false;
  s.loop.out = s.pos; s.loop.on = true; s.pos = s.loop.in; return true;
}
export function reloop(s) {
  if (s.loop.out === null) return;
  s.loop.on = !s.loop.on;
  if (s.loop.on) { s.pos = s.loop.in; s.playing = true; }
}
export function fourBeat(s) { s.loop = { in: s.pos, out: s.pos + BEAT * 4, on: true }; }

export function skip(s, seconds) { s.pos = wrap(s.pos + seconds); s.loop.on = false; }

/** ジョグを回す。turns は回転数。上面を触っていれば映像がついてきて、外周なら速さがずれる */
export function jog(s, turns) {
  if (s.touch) s.pos = wrap(s.pos + turns * 1.8);
  else if (s.playing) s.bend = clamp(s.bend + turns * 4, -0.5, 0.5);
  else s.pos = wrap(s.pos + turns * 0.3); // 止まっているときは、少しずつ送る
}

export function update(s, dt) {
  const target = s.playing ? 1 : 0;
  // 止まる速さと走り出す速さは、つまみで変える
  const time = (target > s.speed ? s.start : s.brake) * 2.5;
  s.speed = time < 0.02 ? target : s.speed + clamp(target - s.speed, -dt / time, dt / time);
  s.bend *= Math.exp(-dt * 5);
  if (s.touch) return;
  const dir = s.back ? -s.dir : s.dir;
  const step = dt * (s.speed * (tempoRate(s) + s.bend) * dir + s.search);
  let pos = s.pos + step;
  const { loop } = s;
  if (loop.on) {
    const len = loop.out - loop.in;
    if (s.bounce) { // 行って帰ってを繰り返す
      if (pos > loop.out) { pos = loop.out; s.back = !s.back; }
      else if (pos < loop.in) { pos = loop.in; s.back = !s.back; }
    } else if (pos >= loop.out || pos < loop.in) pos = loop.in + ((((pos - loop.in) % len) + len) % len);
  } else s.back = false;
  s.pos = wrap(pos);
}
