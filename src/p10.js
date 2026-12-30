// Roland P-10（ビジュアルサンプラー）の中身。操作の状態と、出力の絵。3Dには依存しない。
import { DISCS } from './discs.js';

export const BANKS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const MOVIE_MAX = 60; // 録画は毎秒10コマで約6秒
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function createP10() {
  const pads = BANKS.map(() => Array(12).fill(null));
  // はじめから入っている素材。Aは動画、Bは静止画
  DISCS.slice(0, 12).forEach((d, i) => { pads[0][i] = { type: 'movie', disc: i }; });
  DISCS.slice(12, 16).forEach((d, i) => { pads[1][i] = { type: 'still', disc: 12 + i }; });
  return { bank: 0, pads, playing: null, time: 0, ext: true, armed: null, recording: null,
    speed: 0.5, color: 0.5, fade: 0.5, repeat: { a: null, b: null }, reverse: false, strobe: false };
}

/** SPEED のつまみ。中央が等速、左端は一時停止、右端は4倍 */
export const rate = (s) => (s.speed < 0.03 ? 0 : 4 ** ((s.speed - 0.5) * 2));

export const playingPad = (s) => (s.playing ? s.pads[s.playing.bank][s.playing.pad] : null);

export function arm(s, what) {
  if (what === 'movie' && s.recording) { s.recording = null; s.armed = null; return 'recorded'; }
  s.armed = s.armed === what ? null : what;
  return s.armed;
}

/** パッドを押す。grab は、いまの入力を1コマ取り込んで返す（信号がなければ null） */
export function pressPad(s, i, grab, now = 0) {
  const at = { bank: s.bank, pad: i }, bank = s.pads[s.bank];
  if (s.recording) { s.recording = null; return 'recorded'; }
  if (s.armed === 'delete') {
    if (s.playing?.bank === s.bank && s.playing.pad === i) { s.playing = null; s.ext = true; }
    bank[i] = null; s.armed = null; return 'deleted';
  }
  if (s.armed === 'copy') {
    const from = playingPad(s); s.armed = null;
    if (!from) return 'empty';
    bank[i] = from; return 'copied';
  }
  if (s.armed === 'still' || s.armed === 'movie') {
    const frame = grab();
    if (!frame) return 'nosignal';
    const type = s.armed; s.armed = null;
    bank[i] = { type, frames: [frame] };
    if (type === 'movie') { s.recording = { pad: bank[i], at: now }; return 'recording'; }
    return 'captured';
  }
  if (!bank[i]) return 'empty';
  s.playing = at; s.ext = false; s.time = 0; s.repeat = { a: null, b: null };
  return 'play';
}

/** REPEAT A-B。1回目で始点、2回目で終点、3回目で解除 */
export function pressRepeat(s) {
  const r = s.repeat;
  if (r.a === null) { r.a = s.time; return 'a'; }
  if (r.b === null && Math.abs(s.time - r.a) > 0.05) { r.b = s.time; if (r.b < r.a) [r.a, r.b] = [r.b, r.a]; return 'b'; }
  s.repeat = { a: null, b: null }; return 'off';
}

/** 時間を進める。録画中は grab で取り込む */
export function update(s, dt, now, grab) {
  const rec = s.recording;
  if (rec && now - rec.at >= 0.1) {
    const frame = grab();
    if (frame) rec.pad.frames.push(frame);
    rec.at = now;
    if (rec.pad.frames.length >= MOVIE_MAX) s.recording = null;
  }
  if (playingPad(s)?.type !== 'movie') return;
  s.time += dt * rate(s) * (s.reverse ? -1 : 1);
  const { a, b } = s.repeat;
  if (b !== null) s.time = a + ((((s.time - a) % (b - a)) + (b - a)) % (b - a));
  else if (s.time < 0) s.time += 3600; // 逆回しで頭を越えたら後ろから
}

/** 出力の絵を描く。input は入力の絵（なければ null） */
export function render(s, g, input, now, W, H) {
  const paint = (color, mode = 'source-over', alpha = 1) => {
    g.save(); g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, W, H); g.restore();
  };
  paint('#000');
  const pad = s.ext ? null : playingPad(s);
  if (s.ext) { if (input) g.drawImage(input, 0, 0, W, H); }
  else if (pad?.frames) g.drawImage(pad.frames[Math.floor(s.time * 10) % pad.frames.length], 0, 0, W, H);
  else if (pad) { g.save(); DISCS[pad.disc].draw(g, pad.type === 'still' ? 1.3 : s.time); g.restore(); }
  if (s.color < 0.48) paint('#808080', 'saturation', (0.5 - s.color) * 2);
  else if (s.color > 0.52) { g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = (s.color - 0.5) * 1.6; g.drawImage(g.canvas, 0, 0); g.restore(); }
  if (s.strobe && Math.floor(now * 14) % 2) paint('#000');
  if (s.fade < 0.48) paint('#000', 'source-over', clamp((0.5 - s.fade) * 2.1));
  else if (s.fade > 0.52) paint('#fff', 'source-over', clamp((s.fade - 0.5) * 2.1));
}
