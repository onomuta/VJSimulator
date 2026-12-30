// KAOSS PAD entrancer の操作と映像エフェクト。3Dには依存しない。
// 操作の流れは取扱説明書のとおり。エフェクト一覧は別紙なので、本文の「主な特徴」にある効果から作った。

export const PROGRAMS = [
  [0, 'FADE'], [1, 'WIPE'], [2, 'COLOR'], [3, 'NEGATIVE'], [4, 'MIRROR'], [5, 'FLIP'], [6, 'ROTATE'], [7, 'ZOOM'],
  [8, 'SPIN SHRINK'], [9, 'SPLIT'], [10, 'SANDSTORM'], [11, 'MONO'], [12, 'DELAY'], [13, 'STROBE'], [14, 'EMBOSS'], [15, 'MOSAIC'],
  [94, 'SAMPLE PLAY'],
];
export const MOTION_MAX = 6; // パッドモーションと動画サンプルは約6秒
export const CONTROL = ['audio', 'combi', 'video'];

export const createEntrancer = () => ({
  program: 0, balance: 1, lineVolume: 0.5, control: 'video', video: 1,
  touch: null, held: null, hold: false, lever: null, // lever: 'motion' | 'mute' | null
  func: false, bpm: 120, taps: [], bpmUntil: 0,
  memory: Array(8).fill(null),
  motion: null, motionStart: 0, recording: false, // パッドモーション: [[秒, 座標 | null]]
  still: [null, null], stillOn: -1,
  clip: [], clipRec: false, clipAt: 0,
});

const clamp = (v) => Math.min(1, Math.max(0, v));

/** パッドに触れる・なぞる。x は左→右、y は下→上で 0〜1 */
export function touch(s, x, y, now) {
  const at = { x: clamp(x), y: clamp(y) };
  if (s.lever === 'motion') { // 触れると録り始める
    if (!s.recording) { s.recording = true; s.motion = []; s.motionStart = now; }
    if (now - s.motionStart <= MOTION_MAX) s.motion.push([now - s.motionStart, at]);
  }
  s.touch = at; s.held = at;
}

export function lift(s, now) {
  if (s.recording) s.motion.push([Math.min(MOTION_MAX, now - s.motionStart), null]); // 指を離したのも操作のうち
  s.touch = null;
}

/** いまエフェクトをかける座標。かけないときは null */
export function position(s, now) {
  if (s.touch) return s.touch;
  if (s.lever === 'motion' && !s.recording && s.motion?.length) {
    const length = Math.max(0.1, s.motion.at(-1)[0]), t = (now - s.motionStart) % length;
    let at = null;
    for (const [time, p] of s.motion) { if (time > t) break; at = p; }
    return at ?? (s.hold ? s.held : null);
  }
  return s.hold ? s.held : null;
}

/** レバーを倒す。同じ向きをもう一度で中央に戻る */
export function setLever(s, to, now) {
  const next = s.lever === to ? null : to;
  if (next === 'motion' && s.func) { s.motion = null; s.func = false; } // FUNCTION を押してからだと消去
  if (s.recording) s.recording = false;
  s.lever = next;
  if (next === 'motion') s.motionStart = now;
}

export function pressHold(s) { s.hold = !s.hold; }

export function tapTempo(s, now) {
  if (s.taps.length && now - s.taps.at(-1) > 2) s.taps = [];
  s.taps = [...s.taps.slice(-3), now];
  if (s.taps.length > 1) s.bpm = Math.round(Math.min(300, Math.max(40, 60 * (s.taps.length - 1) / (now - s.taps[0]))));
  s.bpmUntil = now + 2;
}

/** プログラムメモリー 1〜8。FUNCTION を押してからだと保存、そのままだと呼び出し */
export function pressMemory(s, i) {
  if (s.func) {
    s.memory[i] = { program: s.program, balance: s.balance, hold: s.hold, held: s.held, motion: s.motion };
    s.func = false; return 'stored';
  }
  const m = s.memory[i];
  if (!m) return 'empty';
  Object.assign(s, m);
  return 'recalled';
}

export const stepProgram = (s, v) => { s.program = PROGRAMS[Math.round(clamp(v) * (PROGRAMS.length - 1))][0]; };
export const programValue = (s) => PROGRAMS.findIndex(([n]) => n === s.program) / (PROGRAMS.length - 1);

// ---------- 映像 ----------

/** 描画先と作業用のキャンバスを持つ。make は空のキャンバスを返す */
export function createVideo(s, make) {
  const out = make(), dry = make(), wet = make(), last = make(), small = make();
  const W = out.width, H = out.height;
  const ctx = (cv) => cv.getContext('2d');
  const paint = (g, color, mode = 'source-over', alpha = 1) => {
    g.save(); g.globalCompositeOperation = mode; g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(0, 0, W, H); g.restore();
  };
  const draw = (g, src, { x = W / 2, y = H / 2, sx = 1, sy = 1, rot = 0, alpha = 1, mode = 'source-over' } = {}) => {
    g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = mode;
    g.translate(x, y); g.rotate(rot); g.scale(sx, sy); g.drawImage(src, -W / 2, -H / 2); g.restore();
  };

  const effects = {
    0: (g, src, { x, y }) => { draw(g, src); paint(g, x < 0.5 ? '#000' : '#fff', 'source-over', clamp(Math.abs(x - 0.5) * 2 * (0.4 + y))); },
    1: (g, src, { x, y }) => {
      paint(g, '#000'); g.save(); g.beginPath();
      if (y < 0.34) g.rect(0, 0, W * x, H);
      else if (y < 0.67) g.arc(W / 2, H / 2, x * Math.hypot(W, H) / 2, 0, 7);
      else for (let i = 0; i < 8; i++) g.rect(0, i * H / 8, W, H / 8 * x);
      g.clip(); g.drawImage(src, 0, 0); g.restore();
    },
    2: (g, src, { x, y }) => { draw(g, src); paint(g, `hsl(${x * 360},100%,50%)`, 'color', 0.3 + 0.7 * y); },
    3: (g, src, { x, y }) => {
      draw(g, src); paint(g, '#fff', 'difference', x);
      if (y > 0.5) draw(g, g.canvas, { alpha: (y - 0.5) * 2, mode: 'multiply' });
    },
    4: (g, src, { x }) => {
      const at = Math.round(W * (0.2 + 0.6 * x));
      draw(g, src);
      g.save(); g.beginPath(); g.rect(at, 0, W - at, H); g.clip(); paint(g, '#000'); g.translate(at * 2, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); g.restore();
    },
    5: (g, src, { x, y }) => { paint(g, '#000'); draw(g, src, { sx: x < 0.5 ? 1 : -1, sy: y > 0.5 ? 1 : -1 }); },
    6: (g, src, { x, y }) => { paint(g, '#000'); draw(g, src, { rot: (x - 0.5) * Math.PI * 2, sx: 0.5 + y, sy: 0.5 + y }); },
    7: (g, src, { x, y }) => { paint(g, '#000'); const k = Math.pow(4, y - 0.5); draw(g, src, { x: W * x, sx: k, sy: k }); },
    8: (g, src, { x, y }, t) => { paint(g, '#000'); const k = 0.1 + 0.9 * y; draw(g, src, { rot: t * (x - 0.5) * 12, sx: k, sy: k }); },
    9: (g, src, { x, y }) => {
      const nx = 1 + Math.round(x * 4), ny = 1 + Math.round(y * 4);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.drawImage(src, i * W / nx, j * H / ny, W / nx, H / ny);
    },
    10: (g, src, { x, y }) => {
      draw(g, src);
      for (let i = 0; i < 100 + x * 2200; i++) {
        g.fillStyle = `hsl(${Math.random() * 360},${y * 100}%,${40 + Math.random() * 60}%)`;
        g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 5, 2);
      }
    },
    11: (g, src, { x, y }) => {
      draw(g, src); paint(g, '#808080', 'saturation');
      paint(g, `hsl(${x * 360},80%,55%)`, 'multiply', y);
    },
    12: (g, src, { x, y }) => { // 前の絵を残す。横で尾の長さ、縦で流れる向き
      draw(g, src);
      draw(g, last, { y: H / 2 - (y - 0.5) * 24, sx: 1.02, sy: 1.02, alpha: 0.4 + 0.55 * x, mode: 'lighten' });
    },
    13: (g, src, { x, y }, t) => {
      const rate = s.bpm / 60 * [1, 2, 4, 8][Math.min(3, Math.floor(x * 4))];
      if ((t * rate) % 1 < 0.5) draw(g, src); else paint(g, y > 0.5 ? '#fff' : '#000');
    },
    14: (g, src, { x, y }) => {
      const d = 1 + x * 5;
      draw(g, src); draw(g, src, { x: W / 2 + d, y: H / 2 + d, mode: 'difference' });
      paint(g, '#808080', 'saturation'); paint(g, '#fff', 'lighter', y * 0.5);
    },
    15: (g, src, { x, y }) => {
      const w = Math.max(4, Math.round(64 * (1 - x))), h = Math.max(3, Math.round(48 * (1 - y)));
      ctx(small).drawImage(src, 0, 0, w, h);
      g.save(); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w, h, 0, 0, W, H); g.restore();
    },
    94: (g, src, { x }) => { // 横の位置でサンプルの中を行き来する
      const frame = s.clip[Math.min(s.clip.length - 1, Math.floor(x * s.clip.length))];
      draw(g, frame ?? src);
    },
  };

  /** 入力の絵から出力を作る。input は null なら信号なし */
  function render(input, now) {
    const g = ctx(out);
    if (s.lever === 'mute') return out; // FREEZE: 直前の絵のまま
    const d = ctx(dry);
    paint(d, '#000');
    const source = s.stillOn >= 0 ? s.still[s.stillOn] : input;
    if (source) d.drawImage(source, 0, 0);
    ctx(last).drawImage(out, 0, 0);
    paint(g, '#000'); g.drawImage(dry, 0, 0);
    const at = s.control === 'audio' ? null : position(s, now);
    if (at) {
      const w = ctx(wet);
      paint(w, '#000');
      effects[s.program](w, dry, at, now);
      draw(g, wet, { alpha: s.balance });
    }
    if (s.clipRec && now - s.clipAt >= 0.1) {
      const frame = make(); ctx(frame).drawImage(out, 0, 0);
      s.clip.push(frame); s.clipAt = now;
      if (s.clip.length >= MOTION_MAX * 10) s.clipRec = false;
    }
    return out;
  }

  /** SAMPLE 1・2。FREEZE 中は静止画を取り込み、ふだんは再生の入り切り */
  function pressSample(i) {
    if (s.lever === 'mute') {
      const still = make(); ctx(still).drawImage(out, 0, 0);
      s.still[i] = still; return 'sampled';
    }
    if (!s.still[i]) return 'empty';
    s.stillOn = s.stillOn === i ? -1 : i;
    return s.stillOn === i ? 'playing' : 'stopped';
  }

  function pressRec(now) {
    if (s.clipRec) s.clipRec = false;
    else { s.clip = []; s.clipRec = true; s.clipAt = now - 1; }
    return s.clipRec;
  }

  return { canvas: out, render, pressSample, pressRec };
}
