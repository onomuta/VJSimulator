// ノートPCで動く簡易VJソフト（独自の「PIXEL DECK」）。状態と描画。3DやDOMには依存しない

export const SCREEN = { w: 640, h: 480 };
export const OUT = { w: 320, h: 240 };

const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, c) => rect(g, 0, 0, 320, 240, c);
const circle = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };
const hsl = (h, s = 90, l = 60) => `hsl(${((h % 360) + 360) % 360},${s}%,${l}%)`;
const wrap = (v, m) => ((v % m) + m) % m;

/** 素材。どれも t 秒の時点の絵を 320x240 に描く */
export const CLIPS = [
  ['GRID', (g, t) => { bg(g, '#02040c'); g.strokeStyle = '#18d8ff'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const k = wrap(i + t * 2, 12) / 12, y = 120 + k * k * 125; g.beginPath(); g.moveTo(0, y); g.lineTo(320, y); g.stroke(); g.beginPath(); g.moveTo(0, 240 - y); g.lineTo(320, 240 - y); g.stroke(); }
    for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(160 + i * 8, 120); g.lineTo(160 + i * 60, 240); g.moveTo(160 + i * 8, 120); g.lineTo(160 + i * 60, 0); g.stroke(); } }],
  ['SKY', (g, t) => { bg(g, '#1a0c24'); circle(g, 160, 170, 60, '#ff8a3d'); rect(g, 0, 170, 320, 70, '#07030c');
    for (let i = 0; i < 18; i++) { const x = wrap(i * 41 - t * 30, 360) - 20, h = 20 + (i * 37) % 80; rect(g, x, 190 - h, 16, h + 50, '#07030c'); } }],
  ['BARS', (g, t) => { bg(g, '#000'); for (let i = 0; i < 16; i++) { const h = 20 + Math.abs(Math.sin(t * 4 + i * 0.7)) * 180; rect(g, i * 20 + 2, 240 - h, 16, h, hsl(i * 18 + t * 30)); } }],
  ['RINGS', (g, t) => { bg(g, '#050505'); g.lineWidth = 8; for (let i = 0; i < 9; i++) { g.strokeStyle = hsl(330 + i * 10, 90, 55); g.beginPath(); g.arc(160, 120, wrap(i * 26 + t * 60, 234) + 4, 0, 7); g.stroke(); } }],
  ['STARS', (g, t) => { bg(g, '#000'); for (let i = 0; i < 110; i++) { const a = i * 2.399, k = wrap(i * 0.0737 + t * 0.35, 1); circle(g, 160 + Math.cos(a) * k * k * 220, 120 + Math.sin(a) * k * k * 220, k * 3, '#fff'); } }],
  ['CHECK', (g, t) => { bg(g, '#111'); const s = 40, o = wrap(t * 40, s * 2); for (let y = -2; y < 8; y++) for (let x = -2; x < 10; x++) if ((x + y) & 1) rect(g, x * s + o, y * s + o, s, s, hsl(t * 60, 80, 55)); }],
  ['BLOB', (g, t) => { bg(g, '#001418'); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) circle(g, 160 + Math.sin(t * (0.7 + i * 0.13) + i) * 110, 120 + Math.cos(t * (0.9 + i * 0.11) + i * 2) * 80, 48, hsl(150 + i * 25, 90, 28)); g.globalCompositeOperation = 'source-over'; }],
  ['STRIPE', (g, t) => { bg(g, '#f4f4f4'); g.save(); g.translate(160, 120); g.rotate(-0.6); for (let x = -260 + wrap(t * 90, 56); x < 260; x += 56) rect(g, x, -240, 28, 480, '#e8252f'); g.restore(); }],
  ['CUBE', (g, t) => { bg(g, '#060a1e'); const p = []; for (let i = 0; i < 8; i++) { let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1; const a = t * 0.9, b = t * 0.6; [x, z] = [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; const k = 260 / (z + 4); p.push([160 + x * k, 120 + y * k]); }
    g.strokeStyle = '#7dffb0'; g.lineWidth = 3; for (let i = 0; i < 8; i++) for (const d of [1, 2, 4]) if (!(i & d)) { g.beginPath(); g.moveTo(...p[i]); g.lineTo(...p[i | d]); g.stroke(); } }],
  ['WORDS', (g, t) => { const n = Math.floor(t * 2) % 4; bg(g, ['#000', '#e8252f', '#000', '#fff'][n]); g.fillStyle = ['#fff', '#fff', '#18d8ff', '#000'][n]; g.font = 'italic 900 62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['PLAY', 'LOUD', 'NIGHT', 'DIVE'][n], 160, 120); }],
  ['RAIN', (g, t) => { bg(g, '#000a02'); g.font = 'bold 14px monospace'; g.textAlign = 'left'; for (let c = 0; c < 22; c++) for (let j = 0; j < 9; j++) { const y = wrap(t * (50 + (c * 29) % 70) + c * 53 - j * 15, 300) - 30; g.fillStyle = `rgba(80,255,120,${1 - j / 9})`; g.fillText((c * 7 + j + Math.floor(t * 6)) % 10, c * 15 + 2, y); } }],
  ['PETAL', (g, t) => { bg(g, '#120418'); g.save(); g.translate(160, 120); g.rotate(t * 0.5); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); circle(g, 0, 55 + Math.sin(t * 3) * 25, 17, hsl(280 + i * 9, 85, 62)); } g.restore(); }],
].map(([name, draw]) => ({ name, draw }));

const TINTS = ['#ff2a6d', '#00e5ff', '#ffd000', '#39ff88'];
CLIPS.push(...CLIPS.map((c, i) => ({ name: `${c.name} 2`, draw(g, t) {
  c.draw(g, t * 1.7 + 5);
  g.globalCompositeOperation = 'difference'; rect(g, 0, 0, 320, 240, TINTS[i % TINTS.length]); g.globalCompositeOperation = 'source-over';
} })));

/** 右の枠で選ぶ重ね絵（プラグイン）。0は何も重ねない */
export const FX = ['OFF', 'ECHO', 'DOTS', 'LINES', 'STARS', 'RINGS', 'FRAME', 'FLASH', 'TEXT'];
export const FADES = [0, 0.5, 1, 2]; // OFF, FD1, FD2, FD3（秒）

const deck = (clip) => ({ clip, time: 0, speed: 0.5, paused: false, off: false, sync: false, scratch: false, invert: false, mirror: false, trail: false });

export function createSoft() {
  return { A: deck(0), B: deck(3), fader: 0, total: 1, plugin: 0, fx: 1, fade: 0, target: null, breakdown: false, assign: 'A', bpm: 128, taps: [], full: true, clock: 0 };
}

const deckSpeed = (d) => d.speed * 2 * (d.scratch ? -3 : d.paused ? 0 : 1); // つまみの真ん中で等速

export function update(s, dt) {
  s.clock += dt;
  for (const k of ['A', 'B']) s[k].time += dt * deckSpeed(s[k]);
  if (s.target !== null) { // FD1〜3 を選んでいると、A/B SWITCH はゆっくり切り替わる
    const step = dt / FADES[s.fade], left = s.target - s.fader;
    if (Math.abs(left) <= step) { s.fader = s.target; s.target = null; } else s.fader += Math.sign(left) * step;
  }
}

/** 画面のボタンとコンソールの両方がこれを呼ぶ */
export function act(s, name, arg) {
  const [what, key] = name.split(':');
  const d = s[key];
  if (what === 'clip') s[s.assign].clip = wrap(arg, CLIPS.length);
  else if (what === 'step') s[s.assign].clip = wrap(s[s.assign].clip + arg, CLIPS.length);
  else if (what === 'assign') s.assign = key;
  else if (what === 'switch') {
    const to = (s.target ?? s.fader) < 0.5 ? 1 : 0;
    if (FADES[s.fade]) s.target = to; else s.fader = to;
  } else if (what === 'fader') { s.target = null; s.fader = Math.min(1, Math.max(0, arg)); }
  else if (what === 'fade') { s.fade = arg; if (!arg && s.target !== null) { s.fader = s.target; s.target = null; } }
  else if (what === 'fx') { s.fx = arg; if (arg && !s.plugin) s.plugin = 0.6; }
  else if (what === 'restart') d.time = 0;
  else if (what === 'paused' || what === 'off' || what === 'sync' || what === 'invert' || what === 'mirror' || what === 'trail') d[what] = !d[what];
  else if (what === 'scratch') d.scratch = !!arg;
  else if (what === 'breakdown') s.breakdown = !!arg;
  else if (what === 'full') s.full = !s.full;
  else if (what === 'tap') {
    if (s.taps.length && arg - s.taps.at(-1) > 2) s.taps = [];
    s.taps = [...s.taps, arg].slice(-5);
    if (s.taps.length > 1) s.bpm = Math.round(60 * (s.taps.length - 1) / (s.taps.at(-1) - s.taps[0]));
  }
}

/** いまの素材の時刻。SYNC中は1小節（4拍）で頭に戻る */
export function clipTime(s, key) {
  const d = s[key];
  if (!d.sync || d.paused) return d.time;
  const bar = 240 / s.bpm;
  return wrap(s.clock, bar) * deckSpeed(d);
}

function drawDeck(s, key, cv) {
  const d = s[key], g = cv.getContext('2d');
  if (d.off) { rect(g, 0, 0, 320, 240, '#000'); return; }
  g.save();
  if (d.trail && !d.invert) g.globalAlpha = 0.25;
  CLIPS[d.clip].draw(g, clipTime(s, key));
  g.restore();
  if (d.mirror) { g.save(); g.translate(320, 0); g.scale(-1, 1); g.drawImage(cv, 0, 0, 160, 240, 0, 0, 160, 240); g.restore(); }
  if (d.invert) { g.globalCompositeOperation = 'difference'; rect(g, 0, 0, 320, 240, '#fff'); g.globalCompositeOperation = 'source-over'; }
}

/** 重ね絵。拍に合わせて動き、PLUG-IN のつまみで濃さが変わる */
function drawFx(s, g, out) {
  const beat = (s.clock * s.bpm) / 60, phase = beat % 1, kind = FX[s.fx];
  g.save();
  g.globalAlpha = s.plugin;
  g.strokeStyle = g.fillStyle = '#9fd8ff'; g.lineWidth = 2;
  if (kind === 'ECHO') { const k = 1 + 0.25 * phase; g.globalAlpha = s.plugin * 0.6; g.drawImage(out, 160 - 160 * k, 120 - 120 * k, 320 * k, 240 * k); }
  if (kind === 'DOTS') for (let i = 0; i < 24; i++) circle(g, (i * 97 + beat * 40) % 340 - 10, (i * 59) % 240, 3 + 8 * (1 - phase), hsl(i * 25));
  if (kind === 'LINES') for (let i = 0; i < 6; i++) { g.save(); g.translate(160, 120); g.rotate(-0.5 + i * 0.04 + Math.sin(beat / 4) * 0.4); rect(g, -240, -100 + i * 40 + phase * 20, 480, 6 + i, '#2b6bff'); g.restore(); }
  if (kind === 'STARS') for (let i = 0; i < 12; i++) { const x = (i * 83 + beat * 25) % 320, y = (i * 47) % 240, r = 10 * (1 - phase) + 3; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke(); }
  if (kind === 'RINGS') for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(160, 120, (phase + i) * 55, 0, 7); g.stroke(); }
  if (kind === 'FRAME') { g.lineWidth = 6; const m = 8 + phase * 20; g.strokeRect(m, m, 320 - m * 2, 240 - m * 2); }
  if (kind === 'FLASH') { g.globalAlpha = s.plugin * (1 - phase); rect(g, 0, 0, 320, 240, '#fff'); }
  if (kind === 'TEXT') { g.font = 'bold 20px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('PIXEL DECK  PIXEL DECK  PIXEL DECK', 320 - ((beat * 60) % 640), 214); }
  g.restore();
}

/** 出力の絵を作る。cv は { A, B, out } の 320x240 キャンバス */
export function renderOutput(s, cv) {
  // TRAIL は前の絵の上に薄く重ねる。反転と重なると戻らないので、そのときは毎回描き直す
  drawDeck(s, 'A', cv.A); drawDeck(s, 'B', cv.B);
  const g = cv.out.getContext('2d');
  rect(g, 0, 0, 320, 240, '#000');
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, (1 - s.fader) * 2); g.drawImage(cv.A, 0, 0);
  g.globalAlpha = Math.min(1, s.fader * 2); g.drawImage(cv.B, 0, 0);
  if (s.plugin > 0.02 && s.fx) drawFx(s, g, cv.out);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  if (s.breakdown) { // 押している間、画面が崩れて明滅する
    for (let i = 0; i < 9; i++) { const y = (i * 67 + Math.floor(s.clock * 30) * 41) % 220; g.drawImage(cv.out, 0, y, 320, 20, ((i * 53) % 90) - 45, y, 320, 20); }
    if (Math.floor(s.clock * 16) % 2) rect(g, 0, 0, 320, 240, 'rgba(255,255,255,.55)');
  }
  if (s.total < 1) rect(g, 0, 0, 320, 240, `rgba(0,0,0,${1 - s.total})`);
}

// ---------- 画面の配置（640x480） ----------
const THUMB = { x: 50, y: 396, w: 43, h: 30, gap: 2 };
const thumbAt = (i) => ({ x: THUMB.x + (i % 12) * (THUMB.w + THUMB.gap), y: THUMB.y + Math.floor(i / 12) * (THUMB.h + 4), w: THUMB.w, h: THUMB.h });
const fxAt = (i) => ({ x: 517 + (i % 3) * 33, y: 100 + Math.floor(i / 3) * 27, w: 31, h: 25 });
const FX_ICONS = ['×', '◎', '∴', '≡', '✦', '◯', '▣', '☼', 'A'];

/** 画面の中の押せる場所。hold は押している間だけ効くもの */
export const HITS = [
  ...['A', 'B'].flatMap((k, side) => {
    const m = (x, w) => (side ? 640 - x - w : x); // 右側は左右を入れ替える
    const b = (x, y, w, h, label, act, extra = {}) => ({ x: m(x, w), y, w, h, label, act, deck: k, ...extra });
    const small = side ? (x, w) => m(x, w) : m;
    return [
      b(6, 310, 46, 52, '', `sync:${k}`, { style: 'knob', tip: `デッキ${k} BPM SYNC` }),
      b(60, 306, 22, 17, '❚❚', `paused:${k}`, { tip: '一時停止' }),
      b(84, 306, 22, 17, '↺', `restart:${k}`, { tip: '頭出し' }),
      b(60, 326, 46, 36, '◀◀ SCRATCH', `scratch:${k}`, { hold: true }),
      { x: small(114, 72), y: 307, w: 72, h: 54, act: `assign:${k}`, deck: k, tip: `デッキ${k}を選ぶ` },
      b(190, 328, 24, 11, 'INV', `invert:${k}`),
      b(216, 328, 24, 11, 'MIR', `mirror:${k}`),
      b(190, 342, 24, 11, 'TRL', `trail:${k}`),
      b(216, 342, 24, 11, 'CUT', `off:${k}`, { tip: '映像を消す' }),
    ];
  }),
  { x: 228, y: 284, w: 22, h: 14, label: 'X', act: 'fx', arg: 0, tip: '重ね絵を消す' },
  { x: 253, y: 284, w: 134, h: 14, label: '▼ BREAK DOWN', act: 'breakdown', hold: true },
  { x: 390, y: 284, w: 22, h: 14, label: 'F', act: 'full', tip: '全画面出力。切ると、ソフトの画面がそのまま外に出る' },
  { x: 258, y: 309, w: 124, h: 16, act: 'fader', slider: true, tip: 'A/B フェーダー' },
  ...['OFF', 'FD1', 'FD2', 'FD3'].map((label, i) => ({ x: 246 + i * 30, y: 329, w: 28, h: 13, label, act: 'fade', arg: i, tip: i ? `A/B SWITCH を ${FADES[i]}秒で切り替え` : 'A/B SWITCH を一瞬で切り替え' })),
  { x: 366, y: 329, w: 28, h: 13, label: 'TAP', act: 'tap' },
  { x: 264, y: 345, w: 112, h: 27, label: '⇆ A/B SWITCH', act: 'switch' },
  ...FX.map((name, i) => ({ ...fxAt(i), act: 'fx', arg: i, tip: `重ね絵: ${name}` })),
  ...CLIPS.map((c, i) => ({ ...thumbAt(i), act: 'clip', arg: i, tip: `${c.name} を選んだデッキに読み込む` })),
];

export const hitAt = (x, y) => HITS.find((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) ?? null;

/** PCの画面。thumbs は素材ごとの小さいキャンバス */
export function drawScreen(s, g, cv, thumbs, connected) {
  const text = (t, x, y, size = 10, color = '#c9ced8', align = 'center', style = 'bold') => { g.fillStyle = color; g.font = `${style} ${size}px Helvetica, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const metal = (x, y, w, h, a = '#4a4d55', b = '#1b1c21') => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, a); gr.addColorStop(1, b); rect(g, x, y, w, h, gr); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); };
  const line = (x0, y0, x1, y1, color, width = 1) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

  rect(g, 0, 0, 640, 480, '#0c0d10');
  // 上の枠
  metal(8, 2, 52, 13); text('▼ MENU', 34, 9, 8);
  text('PDK4.1 CONSOLE R7', 186, 8, 7, '#8a909c', 'left');
  text(new Date().toTimeString().slice(0, 8), 480, 8, 7, '#8a909c', 'right');
  [['◀', 562], ['?', 580], ['_', 598]].forEach(([t, x]) => { metal(x, 2, 15, 13); text(t, x + 7, 9, 8); });
  metal(618, 2, 16, 13, '#e8434c', '#7a1016'); text('⏻', 626, 9, 8, '#fff');

  // ロゴと左のモジュール
  rect(g, 14, 45, 14, 7, '#e8252f'); rect(g, 30, 45, 6, 7, '#e8252f');
  text('pixel deck', 40, 49, 13, '#f2f4f8', 'left'); text('CONSOLE EDITION', 40, 63, 7, '#9aa0ac', 'left');
  text('TOTAL CONTROL MODULES', 28, 84, 7, '#8a909c', 'left');
  ['MIDI', 'BPM', 'MAC', 'MUS'].forEach((t, i) => { const on = i < 2; if (i === 0) { g.strokeStyle = '#e8252f'; g.strokeRect(5.5, 87.5, 17, 11); } text(t, 14, 93 + i * 17, 7, on ? '#ff4a55' : '#70757f'); });
  metal(24, 98, 114, 90, '#3a3d45', '#15161a');
  metal(26, 100, 110, 13, '#d9dce2', '#8f949d'); text('✛  MIDI', 32, 107, 8, '#14151a', 'left');
  [['A', '(Ch.16)', 'PLAY POSITION', 118], ['B', '(Ch.10)', 'BPM', 143]].forEach(([k, ch, v, y]) => {
    text(k, 34, y + 3, 8, '#fff', 'left'); text(ch, 130, y + 3, 7, '#9aa0ac', 'right');
    rect(g, 28, y + 9, 106, 13, '#000'); text(v, 33, y + 16, 8, '#dfe4ee', 'left'); text('▾', 127, y + 16, 8);
  });
  rect(g, 28, 169, 106, 15, '#05222c'); text(connected ? 'CONSOLE  LINK' : 'CONSOLE  ---', 81, 177, 10, connected ? '#4fe0ff' : '#667', 'center', 'italic bold');
  line(131, 195, 131, 268, '#333', 3); metal(125, 228, 12, 18, '#d0d3da', '#70757f');

  // 中央の映像
  metal(141, 17, 358, 263, '#2f3138', '#0a0a0c');
  rect(g, 158, 21, 324, 244, '#000'); g.drawImage(cv.out, 160, 23);
  text(`BPM ${s.bpm}`, 320, 272, 8, '#8a909c');

  // 右のプラグイン
  text('FX MODULES', 510, 47, 7, '#8a909c', 'left');
  metal(508, 62, 112, 130, '#3a3d45', '#15161a');
  metal(510, 64, 108, 13, '#d9dce2', '#8f949d'); text('✱  VISUAL PLUG-IN', 516, 71, 8, '#14151a', 'left');
  rect(g, 512, 80, 104, 16, '#e9ebf2'); text(`Effect: ${FX[s.fx]}`, 518, 88, 9, '#1a1a2a', 'left', 'italic bold');
  FX.forEach((name, i) => {
    const r = fxAt(i);
    rect(g, r.x, r.y, r.w, r.h, '#050608');
    text(FX_ICONS[i], r.x + r.w / 2, r.y + 11, 13, ['#aaa', '#6df', '#f96', '#59f', '#fd6', '#f6c', '#6f9', '#fff', '#c9f'][i]);
    text(String(i), r.x + 4, r.y + r.h - 4, 6, '#888', 'left');
    if (s.fx === i) { g.strokeStyle = '#ff2a35'; g.lineWidth = 2; g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); }
  });
  rect(g, 512, 182, 104 * s.plugin, 5, '#4fc3ff'); g.strokeStyle = '#555'; g.strokeRect(512.5, 182.5, 104, 5);
  ['MDA', 'EQ.A', 'EQ.B', 'AGT', 'TXT', 'LAY'].forEach((t, i) => text(t, 630, 68 + i * 17, 6, i === 0 || i === 4 ? '#ff4a55' : '#70757f'));

  // 中段の操作台
  metal(0, 281, 640, 94, '#23252b', '#0d0e11');
  line(0, 302, 222, 302, '#555'); line(222, 302, 244, 281, '#555'); line(640, 302, 418, 302, '#555'); line(418, 302, 396, 281, '#555');
  for (const h of HITS) {
    if (!h.label) continue;
    const [what, key] = h.act.split(':');
    const lit = what === 'full' ? s.full : what === 'breakdown' ? s.breakdown : what === 'fade' ? s.fade === h.arg : h.deck ? s[key][what] === true : false;
    if (lit) metal(h.x, h.y, h.w, h.h, '#ff5a63', '#8c141b'); else metal(h.x, h.y, h.w, h.h, '#6a6e78', '#2a2c33');
    text(h.label, h.x + h.w / 2, h.y + h.h / 2 + 0.5, h.h > 24 ? 9 : 8, '#fff');
  }
  for (const [k, side] of [['A', 0], ['B', 1]]) {
    const m = (x, w = 0) => (side ? 640 - x - w : x), d = s[k], on = s.assign === k;
    // BPM SYNC のつまみ。向きは素材の速さ
    const cx = m(29), cy = 340;
    text('BPM SYNC', cx, 311, 7);
    circle(g, cx, cy, 19, d.sync ? '#2fd05a' : '#05060a'); circle(g, cx, cy, 16, '#3c3f47'); circle(g, cx, cy, 12, '#1a1b20');
    const a = (d.speed - 0.5) * Math.PI * 1.5 - Math.PI / 2;
    line(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, '#fff', 2);
    rect(g, m(114, 72), 307, 72, 54, on ? '#e8252f' : '#44474f');
    g.drawImage(cv[k], m(116, 68), 309, 68, 50);
    text(k, m(203), 314, 13, '#fff'); rect(g, m(193, 20), 322, 20, 3, on ? '#e8252f' : '#555');
    text(CLIPS[d.clip].name, m(150), 369, 8, on ? '#ff6b74' : '#8a909c');
  }
  // A/B スライダー
  text('◀', 250, 317, 9); text('▶', 390, 317, 9);
  rect(g, 260, 316, 120, 3, '#000');
  for (let i = 0; i <= 12; i++) rect(g, 260 + i * 10, 321, 1, 3, '#555');
  metal(258 + s.fader * 114, 309, 10, 16, '#f0f2f6', '#8a8f99');

  // 素材の棚
  metal(10, 378, 24, 12); text('▶', 22, 384, 7); metal(606, 378, 24, 12); text('▶', 618, 384, 7);
  ['Add', 'CLUB', 'CITY', 'RETRO', 'PD-LIB', 'USER'].forEach((t, i) => {
    const x = 46 + i * 92;
    g.fillStyle = i === 4 ? '#3d414c' : '#1d1f25'; g.beginPath(); g.moveTo(x, 392); g.lineTo(x + 8, 379); g.lineTo(x + 84, 379); g.lineTo(x + 92, 392); g.fill();
    text(t, x + 46, 386, 9, i === 4 ? '#fff' : '#8a909c');
  });
  circle(g, 22, 408, 9, '#3c3f47'); text('+', 22, 408, 11); text('TAB', 22, 423, 7);
  CLIPS.forEach((c, i) => {
    const t = thumbAt(i);
    rect(g, t.x - 1, t.y - 1, t.w + 2, t.h + 2, '#555a66');
    g.drawImage(thumbs[i], t.x, t.y, t.w, t.h);
    for (const [k, color, inset] of [['A', '#ff2a35', 0], ['B', '#18a8ff', 2]]) if (s[k].clip === i) { g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(t.x + inset, t.y + inset, t.w - inset * 2, t.h - inset * 2); }
  });
  line(0, 466, 640, 466, '#444');
  text('L16  +', 40, 473, 8, '#8a909c');
  ['ALL', 'KEYBOARD', 'SOUND EFFECT', 'FUN', 'LOOP'].forEach((t, i) => text(t, 126 + i * 112, 473, 9, i === 0 ? '#fff' : '#9aa0ac'));
}
