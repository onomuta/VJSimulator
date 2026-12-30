// 書画カメラの台に並べる小物と、カメラの映像。3Dには依存しない。
// 座標はmm。原点は台の中央、xは右、yは手前。台の右側（x>160）は小物の置き場。

export const STAGE = { w: 300, d: 230 };
export const AREA = { x0: -148, x1: 305, y0: -112, y1: 112 }; // 小物を置ける範囲
export const VIEW = { w: 280, h: 210 }; // ズームしないときに映る範囲
export const BACKGROUNDS = [
  { name: '白い下敷き', color: '#d4d7d2' },
  { name: '黒い布', color: '#17181d' },
  { name: '方眼紙', color: '#c9d4cd', grid: '#7fa9a0' },
];

/** 色を明るく・暗くする。k は 1 がそのまま */
export function shade(hex, k) {
  const c = [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// 形は部品の集まり。映像と3Dの両方がここから作る
//   poly: 多角形 / disc: 円 / ring: 穴のある円 / line: 針金。h は厚み(mm)、z は下からの高さ
const poly = (color, pts, h = 1, z = 0) => ({ type: 'poly', color, pts, h, z });
const disc = (color, x, y, r, h = 1, z = 0) => ({ type: 'disc', color, x, y, r, h, z });
const ring = (color, x, y, r, hole, h = 1, z = 0) => ({ type: 'ring', color, x, y, r, hole, h, z });
const line = (color, pts, width, h = width, z = 0) => ({ type: 'line', color, pts, width, h, z });
const star = (n, r, inner, turn = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const a = turn + (i * Math.PI) / n, d = i % 2 ? inner : r;
  return [Math.cos(a) * d, Math.sin(a) * d];
});

export const KINDS = {
  bead: { name: 'ビーズ', r: 5, push: true, parts: (c) => [ring(c, 0, 0, 5, 1.8, 6), ring(shade(c, 1.35), -0.8, -0.8, 3.6, 2.4, 0.4, 6)] },
  paper: { name: '折り紙', r: 38, parts: (c) => [poly(c, [[-38, -38], [38, -38], [38, 38], [-38, 38]], 0.6), poly(shade(c, 0.88), [[-38, -38], [38, 38], [-38, 38]], 0.1, 0.6)] },
  crane: { name: '折り鶴', r: 34, parts: (c) => [
    poly(shade(c, 0.8), [[-4, -6], [-4, 6], [-42, 0]], 3), // 尾
    poly(shade(c, 0.9), [[4, -5], [4, 5], [36, -2], [44, 6], [35, 3]], 4), // 首と頭
    poly(c, [[-14, 0], [2, -40], [12, 0]], 5),
    poly(shade(c, 1.15), [[-14, 0], [2, 40], [12, 0]], 5),
    poly(shade(c, 0.72), [[-14, 0], [0, -7], [12, 0], [0, 7]], 2, 5),
  ] },
  boat: { name: '折り舟', r: 28, parts: (c) => [
    poly(c, [[-36, -2], [36, -2], [20, 14], [-20, 14]], 6),
    poly(shade(c, 1.2), [[-14, -2], [0, -24], [0, -2]], 3),
    poly(shade(c, 0.85), [[0, -2], [0, -24], [14, -2]], 3),
  ] },
  heart: { name: '折りハート', r: 22, parts: (c) => [
    poly(c, [[0, 22], [-24, -2], [-22, -14], [-11, -19], [0, -9]], 3),
    poly(shade(c, 0.86), [[0, 22], [0, -9], [11, -19], [22, -14], [24, -2]], 3),
  ] },
  shuriken: { name: '手裏剣', r: 26, parts: (c) => [poly(c, star(4, 34, 11), 3), poly(shade(c, 0.6), star(4, 14, 8, Math.PI / 4), 1, 3)] },
  button: { name: 'ボタン', r: 11, push: true, parts: (c) => [disc(c, 0, 0, 11, 3), ring(shade(c, 1.25), 0, 0, 9, 7, 0.5, 3), ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, y]) => disc(shade(c, 0.35), x, y, 1.6, 0.6, 3))] },
  marble: { name: 'ビー玉', r: 8, push: true, parts: (c) => [disc(c, 0, 0, 8, 14), disc(shade(c, 1.5), 1.5, 1.5, 4, 0.5, 14), disc('#ffffff', -3, -3, 2, 0.5, 14.5)] },
  dice: { name: 'サイコロ', r: 9, push: true, parts: (c) => [poly(c, [[-8, -8], [8, -8], [8, 8], [-8, 8]], 16), ...[[-4, -4], [0, 0], [4, 4]].map(([x, y]) => disc('#22242a', x, y, 1.8, 0.4, 16))] },
  key: { name: 'かぎ', r: 22, parts: (c) => [ring(c, -18, 0, 11, 5, 3), poly(c, [[-9, -3], [26, -3], [26, 9], [21, 9], [21, 3], [16, 3], [16, 7], [11, 7], [11, 3], [-9, 3]], 3)] },
  clip: { name: 'クリップ', r: 14, parts: (c) => [line(c, [[-8, 2], [10, 2], [10, -5], [-14, -5], [-14, 6], [14, 6], [14, -2], [-7, -2]], 1.4)] },
  flower: { name: '紙の花', r: 20, parts: (c) => [...Array.from({ length: 5 }, (_, i) => disc(shade(c, i % 2 ? 0.92 : 1.05), Math.cos(i * 1.2566) * 11, Math.sin(i * 1.2566) * 11, 9, 1.5, i * 0.2)), disc('#ffd23a', 0, 0, 6, 2, 1.5)] },
};

const BEAD_COLORS = ['#e8364a', '#ff9a1f', '#ffd726', '#35c46a', '#22b8e8', '#3a5fe0', '#a45ae0', '#f26fb4'];

/** 毎回同じ並びになる乱数 */
export function random(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

export function createStage() {
  const r = random(41), items = [];
  const add = (kind, color, x, y, angle = 0) => {
    const id = `${kind}${items.filter((i) => i.kind === kind).length}`;
    items.push({ id, kind, color, x, y, angle, home: { x, y, angle } });
  };
  // 置き場: 奥から順に、折り紙の束、折った物、小物、ビーズのかたまり
  ['#e8364a', '#3a5fe0', '#35c46a', '#ffd726'].forEach((c, i) => add('paper', c, 205 + i * 9, -70 + i * 2, (i - 2) * 0.05));
  add('crane', '#f26fb4', 275, -82, -0.5); add('crane', '#22b8e8', 272, -45, 0.4);
  add('boat', '#ff9a1f', 195, -15); add('heart', '#e8364a', 240, -10); add('shuriken', '#a45ae0', 282, -5);
  add('flower', '#f26fb4', 190, 25); add('key', '#c9a24a', 240, 28); add('clip', '#d5d8de', 285, 30);
  ['#f2ead8', '#3a5fe0', '#e8364a'].forEach((c, i) => add('button', c, 185 + i * 24, 55));
  ['#3fb6c9', '#7ad04a', '#d8643a'].forEach((c, i) => add('marble', c, 258 + i * 18, 58));
  add('dice', '#f4f4f0', 185, 84, 0.2); add('dice', '#e8364a', 208, 88, -0.4);
  for (let i = 0; i < 64; i++) {
    const a = r() * 7, d = Math.sqrt(r()) * 24;
    add('bead', BEAD_COLORS[i % BEAD_COLORS.length], 262 + Math.cos(a) * d * 1.4, 88 + Math.sin(a) * d * 0.8);
  }
  const stage = { items, zoom: 0, bg: 0, seed: 7 };
  // はじめから少し並べておく
  const put = (id, x, y, angle = 0) => { const it = find(stage, id); Object.assign(it, { x, y, angle }); raise(stage, it); };
  put('paper1', -62, -18, 0.2); put('paper3', 58, 22, -0.3); put('crane0', -60, -20, -0.6); put('boat0', 52, -55, 0.15); put('flower0', 62, 26);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; put(`bead${i}`, Math.cos(a) * 26 + 2, Math.sin(a) * 26 + 34); }
  return stage;
}

export const find = (stage, id) => stage.items.find((i) => i.id === id);
export const onStage = (it) => Math.abs(it.x) <= STAGE.w / 2 && Math.abs(it.y) <= STAGE.d / 2;
function raise(stage, it) { stage.items.splice(stage.items.indexOf(it), 1); stage.items.push(it); }

/** 指した場所の一番上の小物。小さい物は少し甘く拾う */
export function pick(stage, x, y) {
  for (let i = stage.items.length - 1; i >= 0; i--) {
    const it = stage.items[i];
    if (Math.hypot(it.x - x, it.y - y) <= Math.max(7, KINDS[it.kind].r * 0.85)) return it;
  }
  return null;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 小物を動かす。固い物は、通り道のビーズを押しのける */
export function move(stage, it, x, y) {
  it.x = clamp(x, AREA.x0, AREA.x1); it.y = clamp(y, AREA.y0, AREA.y1);
  raise(stage, it);
  if (!KINDS[it.kind].push || !onStage(it)) return;
  for (const b of stage.items) {
    if (b === it || b.kind !== 'bead') continue;
    const dx = b.x - it.x, dy = b.y - it.y, d = Math.hypot(dx, dy), min = KINDS[it.kind].r + KINDS.bead.r;
    if (d >= min) continue;
    const ux = d ? dx / d : 1, uy = d ? dy / d : 0;
    b.x = clamp(it.x + ux * min, AREA.x0, AREA.x1); b.y = clamp(it.y + uy * min, AREA.y0, AREA.y1);
  }
}

export function rotate(it, delta) { it.angle = (it.angle + delta) % (Math.PI * 2); }

/** 置き場のビーズをひとつかみ、台にばらまく。まいた数を返す */
export function scatter(stage, count = 10) {
  const r = random(stage.seed++ * 977);
  const beads = stage.items.filter((i) => i.kind === 'bead' && !onStage(i)).slice(0, count);
  const cx = (r() - 0.5) * 150, cy = (r() - 0.5) * 110;
  for (const b of beads) {
    const a = r() * 7, d = Math.sqrt(r()) * 45;
    move(stage, b, clamp(cx + Math.cos(a) * d, -130, 130), clamp(cy + Math.sin(a) * d, -95, 95));
  }
  return beads.length;
}

/** 全部を置き場に戻す */
export function tidy(stage) {
  for (const it of stage.items) Object.assign(it, it.home);
}

/** 重なりの高さ(mm)。下にある物の上に載る */
export function elevations(stage) {
  const done = [];
  return new Map(stage.items.map((it) => {
    let z = 0;
    for (const under of done) {
      if (Math.hypot(under.it.x - it.x, under.it.y - it.y) < KINDS[under.it.kind].r * 0.8) z = Math.max(z, under.top);
    }
    z = Math.min(z, 16);
    done.push({ it, top: z + Math.max(...KINDS[it.kind].parts(it.color).map((p) => p.z + p.h)) * (it.kind === 'bead' ? 0.6 : 1) });
    return [it.id, z];
  }));
}

/** ズームのつまみ(0〜1)を倍率に */
export const magnification = (stage) => 1 + stage.zoom * 2.5;

function trace(g, part) {
  g.beginPath();
  if (part.type === 'poly' || part.type === 'line') {
    part.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (part.type === 'poly') g.closePath();
  } else {
    g.arc(part.x, part.y, part.r, 0, Math.PI * 2);
    if (part.type === 'ring') g.arc(part.x, part.y, part.hole, 0, Math.PI * 2, true);
  }
}

function paint(g, part, color) {
  trace(g, part);
  if (part.type === 'line') { g.strokeStyle = color; g.lineWidth = part.width * 1.6; g.lineJoin = g.lineCap = 'round'; g.stroke(); } else { g.fillStyle = color; g.fill(); }
}

/** カメラの映像を描く */
export function draw(stage, g, W, H) {
  const bg = BACKGROUNDS[stage.bg], scale = (W / VIEW.w) * magnification(stage);
  g.save();
  g.fillStyle = bg.color; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.scale(scale, scale);
  if (bg.grid) {
    g.strokeStyle = bg.grid; g.lineWidth = 0.6;
    for (let x = -140; x <= 140; x += 10) { g.beginPath(); g.moveTo(x, -110); g.lineTo(x, 110); g.stroke(); }
    for (let y = -110; y <= 110; y += 10) { g.beginPath(); g.moveTo(-140, y); g.lineTo(140, y); g.stroke(); }
  }
  for (const it of stage.items) {
    if (!onStage(it)) continue;
    const parts = KINDS[it.kind].parts(it.color);
    for (const [shadow, dx] of [[true, it.kind === 'paper' ? 1 : 2.5], [false, 0]]) {
      g.save(); g.translate(it.x + dx, it.y + dx); g.rotate(it.angle);
      for (const part of parts) paint(g, part, shadow ? 'rgba(0,0,0,.25)' : part.color);
      g.restore();
    }
  }
  g.restore();
  // 絞り気味にする。白い台がそのままだと、画面やスクリーンで白く飛ぶ
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, W, H);
  // 隅が少し暗くなる、安いレンズの感じ
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}
