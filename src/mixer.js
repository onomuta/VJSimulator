// 4chミキサーの中身。操作の状態と、入力の絵から出力の絵を作る処理。
// 操作は Edirol V-4 の説明書（2003年版）を参考にしている。ワイプの種類と選び方は独自。

export const WIPES = ['横', '縦', '円', '四角', '斜め', 'ブラインド'];
export const EFFECTS = {
  A: [['strobe', 'STROBE'], ['negative', 'NEGATIVE'], ['colorize', 'COLORIZE'], ['multi', 'MULTI']],
  B: [['mirror', 'MIRROR'], ['chroma', 'CHROMA KEY'], ['luma', 'LUMI KEY'], ['pinp', 'P in P']],
};
const OVERLAYS = ['chroma', 'luma', 'pinp']; // Bを重ねるモード。同時には使えない

export const createState = () => ({
  A: 1, B: 2, fader: 0.35, mode: 'mix', wipe: 0,
  fx: { A: new Set(), B: new Set() }, ctrl: { A: 0.5, B: 0.5 },
  fade: 0, // -1 = 黒, 0 = そのまま, 1 = 白
  bpm: 128, sync: false, syncAt: 0, taps: [], preview: 'out', transformer: null,
});

export function toggleEffect(s, bus, name) {
  const set = s.fx[bus];
  if (set.has(name)) { set.delete(name); return; }
  if (OVERLAYS.includes(name)) OVERLAYS.forEach((n) => set.delete(n));
  set.add(name);
}

export function pressWipe(s) {
  if (s.mode === 'wipe') s.wipe = (s.wipe + 1) % WIPES.length;
  else s.mode = 'wipe';
}

/** タップの間隔からBPMを出す。2秒あいたら最初から数え直す */
export function tap(s, now) {
  if (s.taps.length && now - s.taps.at(-1) > 2) s.taps = [];
  s.taps = [...s.taps, now].slice(-5);
  if (s.taps.length < 2) return;
  const beat = (s.taps.at(-1) - s.taps[0]) / (s.taps.length - 1);
  s.bpm = Math.round(Math.min(240, Math.max(40, 60 / beat)));
  s.syncAt = now;
}

export const beatAt = (s, t) => Math.floor(Math.max(0, t - s.syncAt) * s.bpm / 60);

/** いまのフェーダー位置と、エフェクトを効かせるか */
export function effective(s, t) {
  const odd = s.sync && beatAt(s, t) % 2 === 1;
  // A/Bが同じ入力のときは、BPMに合わせてエフェクトを入り切りする
  const flash = s.sync && s.A === s.B;
  let pos = s.sync && !flash ? (odd ? 1 : 0) : s.fader;
  if (s.transformer) pos = s.transformer === 'A' ? 0 : 1;
  return { pos, fxOn: !(flash && odd) };
}

export function createMixer(W, H) {
  const make = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d', { willReadFrequently: true });
    return c;
  };
  const state = createState();
  const chan = { A: { out: make(), tmp: make(), held: make(), tick: -1 }, B: { out: make(), tmp: make(), held: make(), tick: -1 } };
  const overlay = make();
  const g2 = (c) => c.getContext('2d');

  function channel(bus, input, t, on) {
    const { out, tmp, held } = chan[bus];
    const fx = on ? state.fx[bus] : new Set();
    const k = state.ctrl[bus];
    const g = g2(out);
    let src = input;
    if (fx.has('strobe')) { // つまみを右に回すほど遅い
      const tick = Math.floor(t * (15 - 13 * k));
      if (tick !== chan[bus].tick) { chan[bus].tick = tick; g2(held).drawImage(input, 0, 0); }
      src = held;
    } else chan[bus].tick = -1;

    g.globalCompositeOperation = 'source-over';
    if (fx.has('multi')) {
      const n = 2 + Math.round(k * 2);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g.drawImage(src, x * W / n, y * H / n, W / n, H / n);
    } else g.drawImage(src, 0, 0);
    if (fx.has('mirror')) {
      g2(tmp).drawImage(out, 0, 0);
      const n = k < 0.5 ? 2 : 4, w = W / n;
      for (let i = 0; i < n; i++) {
        g.save(); g.translate(i % 2 ? (i + 1) * w : i * w, 0); g.scale(i % 2 ? -1 : 1, 1);
        g.drawImage(tmp, 0, 0, w, H, 0, 0, w, H); g.restore();
      }
    }
    if (fx.has('negative')) {
      g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    }
    if (fx.has('colorize')) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = `hsl(${k * 360},100%,60%)`; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = `hsl(${k * 360},100%,12%)`; g.fillRect(0, 0, W, H);
    }
    g.globalCompositeOperation = 'source-over';
    return out;
  }

  // Bの絵から、抜く色（青）か暗い部分を透明にする
  function keyed(src, kind) {
    const g = g2(overlay); g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, W, H), d = img.data, level = state.ctrl.B;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      const cut = kind === 'luma'
        ? r * 0.3 + gr * 0.59 + b * 0.11 < level * 200
        : b - Math.max(r, gr) > (1 - level) * 80;
      if (cut) d[i + 3] = 0;
    }
    g.putImageData(img, 0, 0);
    return overlay;
  }

  function wipePath(g, p) {
    g.beginPath();
    switch (WIPES[state.wipe]) {
      case '横': g.rect(0, 0, W * p, H); break;
      case '縦': g.rect(0, 0, W, H * p); break;
      case '円': g.arc(W / 2, H / 2, p * Math.hypot(W, H) / 2, 0, Math.PI * 2); break;
      case '四角': g.rect(W / 2 * (1 - p), H / 2 * (1 - p), W * p, H * p); break;
      case '斜め': { const d = p * (W + H); g.moveTo(0, 0); g.lineTo(d, 0); g.lineTo(0, d); break; }
      default: for (let y = 0; y < H; y += 30) g.rect(0, y, W, 30 * p);
    }
    g.clip();
  }

  /** inputs は4枚の絵。program に出力を描く */
  function render(program, inputs, t) {
    const { pos, fxOn } = effective(state, t);
    const a = channel('A', inputs[state.A - 1], t, fxOn);
    const b = channel('B', inputs[state.B - 1], t, fxOn);
    const g = g2(program);
    g.globalAlpha = 1; g.drawImage(a, 0, 0);
    const over = OVERLAYS.find((n) => fxOn && state.fx.B.has(n));
    if (over) {
      g.globalAlpha = pos;
      if (over === 'pinp') {
        g.fillStyle = '#fff'; g.fillRect(W * 0.55 - 2, H * 0.55 - 2, W * 0.4 + 4, H * 0.4 + 4);
        g.drawImage(b, W * 0.55, H * 0.55, W * 0.4, H * 0.4);
      } else g.drawImage(keyed(b, over), 0, 0);
    } else if (state.mode === 'mix') {
      g.globalAlpha = pos; g.drawImage(b, 0, 0);
    } else if (pos > 0.005) {
      g.save(); wipePath(g, pos); g.drawImage(b, 0, 0); g.restore();
    }
    g.globalAlpha = 1;
    if (state.fade) {
      g.globalAlpha = Math.abs(state.fade); g.fillStyle = state.fade < 0 ? '#000' : '#fff';
      g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    }
  }

  return { state, render };
}
