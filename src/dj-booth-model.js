// DJブースの機材（飾り。操作はできない）。CDJ-2000NXS2 と DJM-900NXS2。
// 配置は公式の真上の写真の画素で書き、mm に直す。印字は写真を貼らずに描き起こす。
// 原点は底面の中央、DJが立つ側が +z
import * as THREE from 'three';
import { std, add, box, canvasTexture, text } from './panel-parts.js';
import { MM } from './pc.js';

const flat = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const metal = std('#c9ccd1', 0.28, 0.85), black = std('#0d0d10', 0.45, 0.3), rubber = std('#202126', 0.7, 0.1), grey = std('#8d9096', 0.35, 0.6);

/** 写真の画素 (W×H、mm幅 width) の上に部品を置く道具 */
function sheet(root, W, H, width) {
  const s = width / W * MM;
  const x = (px) => (px - W / 2) * s, z = (py) => (py - H / 2) * s;
  /** 上面の印字。paint は写真の画素で描く */
  const print = (y, paint, { emit = false, parent = root } = {}) => {
    const map = canvasTexture(Math.round(W * 0.6), Math.round(H * 0.6), (g) => { g.scale(0.6, 0.6); paint(g); });
    const m = add(parent, flat(W * s, H * s), emit
      ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.5, emissiveMap: map, emissive: '#555555' }), 0, y, 0);
    m.castShadow = false; return m;
  };
  const cyl = (px, py, r, h, mat, y) => add(root, new THREE.CylinderGeometry(r * s, r * s, h * MM, 32), mat, x(px), y + h * MM / 2, z(py));
  /** つまみ。根元と、指標の線が入った頭 */
  const knob = (px, py, r, top, y, h = 13) => {
    cyl(px, py, r * 1.12, 2, black, y); cyl(px, py, r, h, top, y);
    add(root, new THREE.BoxGeometry(5 * s, 0.6 * MM, r * s), glow('#f2f2f2'), x(px), y + h * MM + 0.01, z(py - r / 2)).castShadow = false;
  };
  /** 四角いキー。face は上面の色（光るときは glow） */
  const key = (px, py, w, h, mat, y, tall = 3) => box(root, w * s, tall * MM, h * s, mat, x(px), y + tall * MM / 2, z(py), 0.015);
  /** 丸いボタンと、まわりの光る輪 */
  const round = (px, py, r, mat, y, ring) => {
    cyl(px, py, r, 3, mat, y);
    if (ring) add(root, new THREE.TorusGeometry(r * 1.08 * s, 4 * s, 8, 40).rotateX(Math.PI / 2), glow(ring), x(px), y + 2 * MM, z(py)).castShadow = false;
  };
  return { s, x, z, print, cyl, knob, key, round };
}

const line = (g, x1, y1, x2, y2, color = '#cfd2d8', w = 3) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const rect = (g, x, y, w, h, fill, stroke) => { g.fillStyle = fill; g.fillRect(x, y, w, h); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.strokeRect(x, y, w, h); } };
const words = (g, list, size = 22, color = '#e6e8ec') => list.forEach(([t, x, y, z = size, c = color]) => text(g, t, x, y, z, c));
function brand(g, x, y, size) { g.save(); g.translate(x, y); g.transform(1, 0, -0.2, 1, 0, 0); text(g, 'Pioneer DJ', 0, 0, size, '#f2f2f4'); g.restore(); }

/** CDJ-2000NXS2（320×414×113mm）。mark は、ジョグの画面で回る印 */
export function buildCdj(player = 1) {
  const root = new THREE.Group(), W = 1612, H = 2088, T = 68 * MM; // T は操作面の高さ
  const p = sheet(root, W, H, 320), { s, x, z } = p;
  // 本体。左右の張り出しは後ろが一段低く、中央に画面の台が立つ
  box(root, W * s, T - 8 * MM, (H - 85) * s, std('#1b1c20', 0.4, 0.5), 0, 8 * MM + (T - 8 * MM) / 2, z((85 + H) / 2), 0.1);
  for (const px of [120, W - 120]) for (const py of [200, H - 130]) p.cyl(px, py, 85, 8, metal, 0);
  box(root, 1160 * s, 0.5 * MM, 1360 * s, std('#08080a', 0.25, 0.4), x(808), T + 0.3 * MM, z(1372), 0.002);

  p.print(T + 1 * MM, (g) => {
    // 左の列
    rect(g, 28, 120, 100, 92, '#dfe6ea'); rect(g, 40, 126, 80, 76, '#15161a');
    rect(g, 30, 312, 172, 98, '#08080a', '#55585e'); rect(g, 58, 396, 116, 10, '#cfe8ff');
    words(g, [['USB', 172, 180], ['STOP', 172, 197], ['5V ⎓ 2.1A', 78, 232, 18], ['SD', 137, 438], ['HOT CUE', 117, 508, 24]]);
    ['A', 'B', 'C', 'D'].forEach((t, i) => words(g, [[t, 44, 554 + i * 126], ['EFGH'[i], 189, 554 + i * 126]]));
    for (const lx of [44, 189]) for (let i = 0; i < 3; i++) line(g, lx, 590 + i * 126, lx, 645 + i * 126);
    words(g, [['CALL / DELETE', 117, 1012, 19], ['BANK', 117, 1101], ['DIRECTION', 118, 1141], ['SLIP', 184, 1166], ['REV', 184, 1182], ['FWD', 184, 1207], ['TRACK SEARCH', 118, 1336], ['SEARCH', 118, 1471], ['PLAY/PAUSE', 116, 1848, 24]]);
    rect(g, 154, 1230, 56, 26, '#d61f26'); words(g, [['REV', 182, 1243, 20]]);
    // 右の列
    words(g, [['⏻', 1459, 114, 34], ['STANDBY', 1495, 152, 19], ['DISC EJECT', 1495, 200], ['VINYL', 1495, 500], ['SPEED ADJUST', 1495, 518], ['TOUCH/BRAKE', 1495, 549, 18], ['RELEASE/START', 1495, 688, 18],
      ['BEAT SYNC', 1499, 961], ['INST. DOUBLES', 1512, 986, 20], ['TEMPO', 1495, 1106], ['±6/±10/±16/WIDE', 1492, 1125, 18], ['MASTER', 1496, 1229], ['TEMPO', 1496, 1247], ['MULTI PLAYER', 1494, 2006, 19], ['CDJ-2000NXS2', 1495, 2030, 30]]);
    rect(g, 1400, 838, 190, 84, '#111216', '#44474d'); rect(g, 1410, 850, 66, 24, '#2a4cd0'); rect(g, 1410, 887, 66, 24, '#6fae2a');
    words(g, [['VINYL', 1443, 862, 19], ['CDJ', 1443, 899, 19]]);
    // テンポの溝と目盛り
    rect(g, 1443, 1345, 106, 628, '#0a0a0c', '#3a3d43'); rect(g, 1490, 1390, 11, 536, '#000');
    for (let y = 1407; y < 1910; y += 16) if (y < 1600 || y > 1715) line(g, 1451, y, 1540, y, '#9a9ea6', 2);
    words(g, [['−', 1425, 1405], ['0', 1425, 1658], ['+', 1425, 1910], ['TEMPO', 1495, 1945]]); rect(g, 1394, 1655, 20, 8, '#d7ff2a');
    // 中央の印字
    words(g, [['IN/CUE', 297, 727], ['OUT', 426, 727], ['RELOOP/EXIT', 579, 727], ['LOOP', 505, 759], ['CUE/LOOP', 1091, 732], ['CALL', 1090, 758], ['1/2X', 1042, 821, 19], ['2X', 1135, 821, 19], ['DELETE', 1243, 731], ['MEMORY', 1335, 731],
      ['· 4 / — 8BEAT', 296, 870], ['SLIP', 297, 973], ['JOG ADJUST', 1263, 855], ['LIGHT', 1213, 965, 15], ['HEAVY', 1315, 965, 15], ['TEMPO', 1334, 1704, 19], ['RESET', 1334, 1721, 19], ['− REV', 402, 1805], ['+ FWD', 1208, 1805]]);
    for (const [t, cx, w] of [['IN ADJUST', 297, 84], ['OUT ADJUST', 426, 100], ['LOOP CUTTER', 297, 110], ['LOOP', 1092, 50]]) {
      const y = t === 'LOOP' ? 821 : t === 'LOOP CUTTER' ? 950 : 842; rect(g, cx - w / 2, y - 10, w, 20, '#d9dbe0'); text(g, t, cx, y, 16, '#111');
    }
    line(g, 370, 1730, 470, 1822); line(g, 1240, 1730, 1140, 1822);
    brand(g, 812, 1972, 62);
  });

  // 画面の台。手前から奥へ持ち上がる
  const hood = new THREE.Group(); hood.position.set(0, T, z(668)); hood.rotation.x = 0.13; root.add(hood);
  box(hood, 1158 * s, 12 * MM, 628 * s, std('#101115', 0.3, 0.55), x(808), 6 * MM, -314 * s, 0.05);
  const face = new THREE.Group(); face.position.set(0, 12.3 * MM, -z(668)); hood.add(face);
  p.print(0, (g) => {
    words(g, [['— SEARCH', 532, 70], ['— LINK INFO', 894, 70], ['— UTILITY', 1077, 70], ['⬡ rekordbox', 1303, 78, 30, '#ff3b41'], ['BACK', 1256, 145, 19], ['TAG TRACK', 1330, 132, 19], ['/ REMOVE', 1330, 145, 19],
      ['TIME', 263, 505, 19], ['MODE', 263, 519, 19], ['AUTO', 363, 505, 19], ['CUE', 363, 519, 19], ['QUANTIZE', 313, 630, 20], ['TRACK FILTER', 1263, 507, 17], ['EDIT', 1270, 520, 17], ['SHORT', 1343, 507, 17], ['CUT', 1343, 520, 17],
      ['DVD', 1266, 575, 34], ['ROM', 1266, 590, 14], ['disc', 1335, 575, 30], ['MP3/AAC/WAV', 1299, 610, 21], ['AIFF/FLAC/ALAC', 1299, 628, 21]]);
    for (let y = 134; y < 390; y += 74) line(g, 312, y, 312, y + 22);
    rect(g, 277, 91, 70, 34, '#f4f6f8'); text(g, 'rekordbox', 312, 108, 14, '#111');
  }, { parent: face });
  // 画面（7インチ）
  p.print(0.3 * MM, (g) => {
    rect(g, 421, 196, 770, 420, '#04070d');
    rect(g, 437, 206, 738, 27, '#163a7a'); text(g, "♪ Cryin' Through The Rain", 450, 219, 26, '#fff', 'left');
    rect(g, 438, 244, 65, 45, '#4a5058'); words(g, [['LOOP', 470, 259, 14], ['MODE', 470, 273, 14], ['MASTER', 658, 250, 14, '#ffa02a'], ['88.8', 937, 255, 24, '#ffa02a'], ['88.8', 937, 278, 24, '#39b5ff']]);
    line(g, 705, 254, 908, 254, '#c9741c'); line(g, 705, 278, 908, 278, '#1c86c9');
    for (let px = 438; px < 1175; px += 4) {
      const a = 4 + Math.abs(Math.sin(px * 0.19) * Math.sin(px * 0.037)) * 82;
      line(g, px, 366 - a / 2, px, 366 + a / 2, px % 12 < 4 ? '#bfe6ff' : '#2f8cff', 3);
    }
    line(g, 806, 300, 806, 434, '#fff', 4);
    words(g, [['PLAYER', 469, 468, 17], [String(player), 469, 492, 34], ['TRACK', 541, 466, 16], ['02', 541, 497, 42], ['REMAIN', 722, 466, 16], ['00:23.456', 792, 494, 46], ['TEMPO', 943, 466, 15], ['+00.00%', 990, 497, 40], ['128.0', 1125, 480, 42], ['BPM', 1157, 502, 14], ['CONTINUE', 469, 525, 15], ['QUANTIZE', 469, 557, 14, '#ff4a4a'], ['1/2', 469, 580, 22, '#ff4a4a']]);
    rect(g, 1110, 521, 65, 20, '#e32028'); words(g, [['±10', 1142, 531, 17], ['1/32', 1142, 580, 20, '#ffa02a']]);
    for (let px = 517; px < 1094; px += 3) { const a = 6 + Math.abs(Math.sin(px * 0.11) * Math.cos(px * 0.023)) * 26; line(g, px, 562 - a, px, 562, '#2a86d8', 2); }
    rect(g, 517, 565, 578, 6, '#eef2f8'); rect(g, 517, 578, 578, 13, '#1a1f27'); words(g, [['NEEDLE COUNT DOWN', 806, 586, 13, '#9aa0aa']]);
  }, { emit: true, parent: face });
  // 画面まわりの光るキーと、右上の回転セレクター
  p.print(0.4 * MM, (g) => {
    for (const [t, cx, w, c] of [['BROWSE', 535, 144, '#d8ff6a'], ['TAG LIST', 716, 144, '#d8ff6a'], ['INFO', 896, 144, '#d8ff6a'], ['MENU', 1077, 144, '#d8ff6a']]) { rect(g, cx - w / 2, 91, w, 35, '#0c0d0f', c); text(g, t, cx, 109, 22, c); }
    ['LINK', 'USB', 'SD', 'DISC'].forEach((t, i) => { const c = i ? '#d8ff6a' : '#4aa8ff', y = [183, 258, 332, 407][i]; rect(g, 277, y - 18, 70, 36, '#0c0d0f', c); text(g, t, 312, y, 20, c); });
  }, { emit: true, parent: face });
  const onHood = (px, py, r, h, mat) => add(face, new THREE.CylinderGeometry(r * s, r * s, h * MM, 40), mat, x(px), h * MM / 2, z(py));
  onHood(1299, 328, 92, 8, black); onHood(1299, 328, 66, 16, metal); onHood(1299, 328, 40, 17, grey);
  add(face, new THREE.TorusGeometry(70 * s, 5 * s, 8, 48).rotateX(Math.PI / 2), glow('#e8f0ff'), x(1299), 9 * MM, z(328)).castShadow = false;
  onHood(313, 508, 19, 6, black); onHood(314, 597, 20, 4, black); onHood(314, 597, 8, 5, glow('#ff2a2a'));

  // ジョグ: 外周のくぼみが並ぶ輪、銀の縁、黒い盤、中央の画面
  const cx = 806, cy = 1361;
  p.cyl(cx, cy, 545, 7, metal, T);
  p.cyl(cx, cy, 530, 12, rubber, T);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; const m = p.cyl(cx + Math.sin(a) * 478, cy - Math.cos(a) * 478, 38, 0.6, black, T + 12 * MM); m.scale.x = 1.15; m.rotation.y = -a; }
  p.cyl(cx, cy, 434, 16, metal, T);
  p.cyl(cx, cy, 422, 17, std('#0a0a0c', 0.3, 0.35), T);
  for (const r of [250, 300, 350, 395]) add(root, new THREE.TorusGeometry(r * s, 0.7 * s, 4, 72).rotateX(Math.PI / 2), black, x(cx), T + 17.1 * MM, z(cy)).castShadow = false;
  p.cyl(cx, cy, 200, 17.4, std('#050507', 0.1, 0.2), T);
  const mark = new THREE.Group(); mark.position.set(x(cx), T + 17.8 * MM, z(cy)); root.add(mark);
  const dial = canvasTexture(256, 256, (g) => {
    g.translate(128, 128);
    for (let i = 0; i < 135; i++) { const a = i / 135 * Math.PI * 2; if (i > 11 && i < 17) continue; line(g, Math.cos(a) * 80, Math.sin(a) * 80, Math.cos(a) * 124, Math.sin(a) * 124, '#e8edf5', 2.4); }
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([22, 9]); g.beginPath(); g.arc(0, 0, 48, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#5f8fd8'; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill(); text(g, 'Vinyl', 0, 0, 24, '#04122a');
    line(g, 38, -52, 48, -66, '#ff2a2a', 7);
  });
  add(mark, flat(250 * s, 250 * s), new THREE.MeshBasicMaterial({ map: dial, transparent: true, depthWrite: false, toneMapped: false })).castShadow = false;

  // 左の列のキー
  p.round(170, 238, 24, black, T);
  [['#ff2a2a', 553], ['#3ae8ff', 679], ['#ffe92a', 805], ['#2a9bff', 931]].forEach(([c, py]) => { p.key(116, py, 112, 62, black, T); p.key(116, py, 94, 46, glow(c), T, 3.2); p.key(116, py, 84, 36, black, T, 3.4); });
  for (const px of [50, 182]) { p.round(px, 1055, 22, black, T); p.cyl(px, 1055, 8, 4, glow('#2a7bff'), T); }
  p.key(116, 1055, 38, 44, black, T, 6);
  p.key(88, 1207, 84, 94, black, T, 4); p.key(88, 1205, 64, 34, grey, T, 14);
  for (const py of [1393, 1527]) for (const px of [65, 166]) { p.round(px, py, 37, black, T); words3(p, px, py, T); }
  p.round(116, 1721, 72, metal, T, '#ff8a2a'); p.round(116, 1953, 72, metal, T, '#2aff4a');
  // 中央の上のキー
  for (const px of [297, 426]) { p.round(px, 781, 45, black, T); p.cyl(px, 781, 32, 4, glow('#ffa93a'), T); }
  p.round(579, 781, 42, black, T); p.cyl(579, 781, 10, 4, glow('#ff8a2a'), T);
  for (const px of [1045, 1136]) p.round(px, 781, 23, black, T);
  p.round(1243, 781, 33, black, T); p.round(1334, 781, 23, black, T);
  p.round(297, 908, 27, black, T); p.round(297, 1006, 23, black, T); p.cyl(297, 1006, 8, 4, glow('#ff2a2a'), T);
  p.knob(1263, 918, 33, metal, T);
  p.round(1335, 1658, 30, black, T);
  // 右の列
  p.round(1496, 272, 55, black, T); p.round(1496, 272, 34, grey, T, '#1a1b1f'); p.key(1496, 274, 18, 14, glow('#d7ff2a'), T, 4);
  p.knob(1495, 606, 36, black, T); p.knob(1495, 745, 36, black, T);
  p.key(1535, 880, 70, 62, std('#3a3c42', 0.35, 0.6), T);
  for (const [px, c] of [[1446, '#eef2f8'], [1546, '#ffa02a']]) { p.round(px, 1045, 37, metal, T); p.key(px, 1045, 46, 18, glow(c), T, 3.4); }
  p.round(1496, 1165, 22, metal, T); p.round(1496, 1286, 21, black, T); p.cyl(1496, 1286, 8, 4, glow('#ff2a2a'), T);
  p.key(1496, 1658, 88, 98, std('#2a2c31', 0.35, 0.6), T, 12); p.key(1496, 1658, 86, 8, glow('#eef2f8'), T, 12.4);
  return { root, mark };
}
/** 頭出し・早送りのキーの橙の印 */
function words3(p, px, py, T) {
  for (const d of [-10, 10]) p.key(px + d, py, 12, 14, glow('#ffa02a'), T, 3.4);
}

/** DJM-900NXS2（333×414×108mm） */
export function buildDjm() {
  const root = new THREE.Group(), W = 1736, H = 2142, T = 82 * MM;
  const p = sheet(root, W, H, 333), { s, x, z } = p;
  box(root, W * s, T - 6 * MM, (H - 75) * s, std('#141519', 0.4, 0.5), 0, 6 * MM + (T - 6 * MM) / 2, z((75 + H) / 2), 0.08);
  for (const px of [110, W - 110]) for (const py of [200, H - 120]) p.cyl(px, py, 60, 6, rubber, 0);
  for (const px of [340, 1327]) p.cyl(px, 45, 34, 22, metal, T - 22 * MM); // 背面のつまみ
  for (const px of [430, 500, 640, 710, 845, 915, 1050, 1125]) p.cyl(px, 66, 18, 8, std('#c9a23a', 0.25, 0.9), T - 30 * MM);
  const CH = [428, 651, 875, 1099];

  p.print(T + 0.6 * MM, (g) => {
    brand(g, 862, 118, 56);
    for (const [px, py] of [[36, 122], [538, 122], [1182, 122], [1698, 122], [36, 855], [350, 1372], [1176, 1372], [36, 1510], [762, 942], [1697, 1350], [1697, 1620], [36, 2062], [290, 2062], [350, 2062], [1176, 2062], [1238, 2062], [1697, 2062]]) {
      g.fillStyle = '#3a3c42'; g.beginPath(); g.arc(px, py, 16, 0, 7); g.fill(); line(g, px - 8, py, px + 8, py, '#0a0a0c'); line(g, px, py - 8, px, py + 8, '#0a0a0c');
    }
    const band = (t, x0, y, w) => { rect(g, x0, y - 15, w, 30, '#8a8d93'); text(g, t, x0 + w / 2, y, 24, '#fff'); };
    band('USB', 27, 158, 270); band('MIC', 27, 440, 270); band('LINK', 27, 1352, 270); band('HEADPHONES', 27, 1449, 270); band('MASTER', 1230, 157, 145); band('SEND / RETURN', 1395, 154, 305); band('BEAT FX', 1402, 491, 296);
    for (const lx of [307, 1219, 1383]) line(g, lx, 145, lx, 2010, '#e6e8ec', 4);
    for (const lx of [540, 764, 988]) line(g, lx, 225, lx, 1870, '#7c7f86', 4);
    words(g, [['A', 85, 350], ['B', 238, 350], ['MIDI', 162, 385, 18], ['ON/OFF', 162, 401, 18], ['LEVEL', 162, 473, 18], ['MIC 1', 98, 493, 20], ['MIC 2', 226, 493, 20], ['HI', 97, 655, 20], ['LOW', 87, 743, 20], ['EQ', 235, 699, 20], ['OFF  ON  TALK OVER', 195, 809, 18],
      ['SOUND COLOR FX', 162, 1074, 24], ['PARAMETER', 162, 1189, 20], ['MIN', 115, 1308, 18], ['MAX', 210, 1308, 18], ['MONO SPLIT · · STEREO', 147, 1481, 17], ['MIXING', 162, 1569, 20], ['CUE', 115, 1694, 18], ['MASTER', 222, 1694, 18], ['LEVEL', 162, 1718, 20], ['PHONES', 162, 1886, 20],
      ['LEVEL', 1308, 184, 22], ['BALANCE', 1307, 1005, 22], ['L', 1270, 1132, 18], ['R', 1346, 1132, 18], ['BOOTH MONITOR', 1302, 1357, 20], ['EQ CURVE', 1307, 1521, 20], ['CH FADER', 1307, 1641, 20], ['CROSS FADER', 1307, 1760, 20],
      ['POWER', 1533, 106, 20], ['1/4" JACK · · USB', 1487, 186, 16], ['RETURN TYPE', 1486, 250, 16], ['AUX · · INSERT', 1494, 265, 16], ['LEVEL', 1488, 340, 20], ['ON/OFF', 1641, 340, 20], ['MIN', 1440, 466, 17], ['MAX', 1538, 466, 17], ['X-PAD', 1550, 747, 20], ['BEAT', 1550, 988, 22], ['AUTO', 1449, 1040, 17], ['/TAP', 1449, 1054, 17], ['QUANTIZE', 1650, 1040, 17], ['FX  FREQUENCY', 1548, 1168, 20], ['TIME', 1551, 1587, 20], ['LEVEL/DEPTH', 1551, 1760, 20], ['MIN', 1506, 1888, 17], ['MAX', 1597, 1888, 17], ['ON/OFF', 1551, 1921, 20],
      ['PROFESSIONAL MIXER', 1336, 2087, 17], ['DJM-900NXS2', 1549, 2084, 32]]);
    CH.forEach((c, i) => {
      words(g, [['DIGITAL', c - 23, 182, 16], ['LINE', c + 31, 182, 16], ['PHONO', c + 75, 204, 16], ['A', c - 88, 204, 16], ['B', c - 58, 204, 16], ['RETURN', c + 77, 226, 14], ['AUX', c + 88, 241, 14], [String(i + 1), c + 80, 288, 62],
        ['TRIM', c, 340, 20], ['−∞', c - 40, 447, 18], ['+9', c + 36, 447, 18], ['HI', c, 486, 20], ['MID', c, 645, 20], ['LOW', c, 804, 20], ['EQ/', c + 83, 704, 18], ['ISO', c + 83, 723, 16], ['COLOR', c, 997, 20], ['LOW', c - 55, 1139, 16], ['HI', c + 51, 1139, 16], ['A THRU B', c, 1779, 18]]);
      rect(g, c - 103, 329, 62, 22, '#2a0d10'); text(g, 'CLIP', c - 72, 340, 15, '#ff5560');
      for (const py of [613, 772, 931]) words(g, [['−26/∞', c - 30, py, 16], ['+6', c + 38, py, 16]]);
      for (const py of [415, 449, 483, 517, 551, 584, 618, 652, 686, 720, 754, 788, 822, 856, 890]) words(g, [[['12', '9', '6', '3', '0', '-3', '-6', '-9', '-12', '-15', '-18', '-21', '-24', '-27', '-30'][(py - 415) / 33.9 | 0] ?? '', c - 78, py, 13]]);
      rect(g, c - 108, 978, 214, 182, '#1d1e22'); words(g, [['COLOR', c, 997, 20], ['LOW', c - 55, 1139, 16], ['HI', c + 51, 1139, 16]]);
      g.strokeStyle = '#e6e8ec'; g.lineWidth = 4; g.beginPath(); g.arc(c, 1073, 62, Math.PI * 0.72, Math.PI * 2.28); g.stroke();
      rect(g, c - 9, 1425, 18, 265, '#000');
      for (let k = 0; k <= 10; k++) { const py = 1673 - k * 22.9; line(g, c - 73, py, c + 73, py, '#8f939b', 2); if (i < 3) text(g, String(k), c + 111, py, 17); }
    });
    for (const [px, py, r] of [...CH.flatMap((c) => [[c, 400, 45], [c, 556, 52], [c, 714, 52], [c, 873, 52]]), [98, 549, 42], [224, 549, 42], [1308, 245, 50], [1308, 1073, 48], [1308, 1422, 48], [1488, 408, 48], [160, 1636, 50], [160, 1782, 50], [1550, 1828, 50]]) {
      for (let k = -5; k <= 5; k += 1.25) { const a = k * 0.52; g.fillStyle = '#e6e8ec'; g.beginPath(); g.arc(px + Math.sin(a) * r, py - Math.cos(a) * r, 3, 0, 7); g.fill(); }
    }
    words(g, ['DELAY', 'ECHO', 'PING PONG', 'SPIRAL', 'REVERB', 'TRANS'].map((t, i) => [t, [1491, 1479, 1452, 1467, 1471, 1491][i], 1397 - i * 21, 16]));
    words(g, ['FILTER', 'FLANGER', 'PHASER', 'PITCH', 'SLIP ROLL', 'ROLL', 'VINYL BRAKE', 'HELIX'].map((t, i) => [t, [1516, 1584, 1614, 1624, 1644, 1628, 1639, 1605][i], [1273, 1273, 1293, 1313, 1334, 1356, 1377, 1397][i], 16]));
    words(g, [['1', 1514, 1437, 16], ['2', 1537, 1431, 16], ['3', 1561, 1431, 16], ['4', 1583, 1437, 16], ['MIC', 1484, 1460, 16], ['CROSS A', 1462, 1486, 16], ['FADER B', 1462, 1503, 16], ['MASTER', 1631, 1460, 16]]);
    // 端子のふた、切り替えスイッチの受け、右の液晶の枠
    for (const [px, py, w, h] of [[38, 202, 96, 128], [189, 202, 96, 128], [1587, 178, 112, 134], [108, 836, 108, 38], [125, 1490, 72, 40], [1450, 197, 76, 40], [1450, 275, 76, 40], [1266, 1565, 82, 48], [1266, 1685, 82, 48], [1266, 1805, 82, 48], ...CH.map((c) => [c - 42, 1805, 84, 50])]) rect(g, px, py, w, h, '#050507', '#4a4d53');
    rect(g, 1402, 502, 296, 262, '#0a0b0e', '#3a3d43'); rect(g, 1408, 772, 286, 166, '#08090b', '#4a4d53'); rect(g, 1402, 945, 296, 204, '#101115', '#3a3d43');
    rect(g, 321, 1340, 888, 720, 'rgba(255,255,255,0.025)', '#2c2f35');
    words(g, [['CROSS FADER ASSIGN', 763, 1901, 20], ['MAGVEL FADER', 763, 1934, 24], ['‹A', 553, 2024, 32], ['B›', 974, 2024, 32]]);
    for (let k = 0; k < 11; k++) if (k !== 5) line(g, 646 + k * 23.4, 1962, 646 + k * 23.4, 2086, '#8f939b', 2);
    rect(g, 626, 2018, 276, 12, '#000');
  });

  // 光るもの: レベルメーター、液晶、X-PAD、キー
  p.print(T + 1.2 * MM, (g) => {
    const lamp = (px, py, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(px - 7, py - 13, 14, 27, 6); g.fill(); };
    for (const c of CH) for (let k = 0; k < 15; k++) lamp(c - 96, 415 + k * 33.9, k < 1 ? '#ff2a48' : k < 5 ? '#ffa24a' : '#e8f21c');
    for (const px of [1269, 1346]) for (let k = 0; k < 15; k++) lamp(px, 415 + k * 33.9, k < 2 ? '#ff2a48' : k < 6 ? '#ffa24a' : '#e8f21c');
    const btn = (t, cx, cy, w, h, fill, color = '#fff', size = 20) => { rect(g, cx - w / 2, cy - h / 2, w, h, fill); text(g, t, cx, cy, size, color); };
    for (const c of CH) { btn('CUE', c, 1208, 112, 50, '#ff8a3a', '#fff', 24); btn('BEAT FX', c, 1287, 106, 23, '#2f8ce8', '#fff', 17); }
    btn('CUE', 1308, 1208, 112, 50, '#ff8a3a', '#fff', 24); btn('BEAT FX', 1308, 1287, 106, 23, '#2f8ce8', '#fff', 17); btn('CUE', 162, 1398, 112, 50, '#ff8a3a', '#fff', 24); btn('BEAT FX', 162, 915, 106, 23, '#2f8ce8', '#fff', 17);
    for (const [t, cx] of [['LOW', 1449], ['MID', 1550], ['HI', 1652]]) { rect(g, cx - 36, 1186, 72, 46, '#08182c', '#3aa0ff'); text(g, t, cx, 1209, 22, '#9fd4ff'); }
    for (const px of [85, 237]) { rect(g, px - 31, 373, 62, 42, '#1d2408', '#d8ff6a'); rect(g, px - 11, 390, 22, 7, '#fff27a'); }
    for (const px of [58, 213, 1599]) rect(g, px, px > 1000 ? 280 : 315, 76, 9, '#d8ff2a');
    for (const [t, cx, cy] of [['SPACE', 72, 1021], ['DUB ECHO', 161, 1021], ['SWEEP', 250, 1021], ['NOISE', 72, 1127], ['CRUSH', 161, 1127], ['FILTER', 250, 1127]]) { rect(g, cx - 30, cy - 22, 60, 44, '#111216', '#e8eaee'); text(g, t, cx, cy, t.length > 6 ? 12 : 15, '#fff'); }
    rect(g, 1460, 547, 186, 68, '#1a1d22', '#8f939b'); words(g, [['PINGPONG', 1551, 567, 34], ['120 BPM', 1572, 599, 30]]);
    rect(g, 1460, 629, 186, 64, '#1a1d22', '#8f939b'); words(g, [['1/2', 1493, 649, 28], ['1', 1603, 649, 28]]); rect(g, 1521, 634, 56, 30, '#fff'); text(g, '3/4', 1549, 649, 28, '#111');
    ['1/16', '1/8', '1/4', '1/2', '3/4', '1', '2', '4'].forEach((t, i) => { const cx = 1449 + (i % 4) * 68, cy = i < 4 ? 816 : 894; rect(g, cx - 28, cy - 24, 56, 48, '#15161a', '#6a6e76'); text(g, t, cx, cy, 22, '#e8eaee'); });
    rect(g, 1420, 848, 262, 14, '#d9dbe0');
    for (const cx of [1462, 1640]) { rect(g, cx - 45, 965, 90, 47, '#17181c', '#5a5e66'); text(g, cx < 1500 ? '◀' : '▶', cx, 989, 24, '#fff'); }
  }, { emit: true });

  // つまみとスイッチ
  for (const c of CH) {
    p.knob(c, 248, 40, black, T, 16);
    p.knob(c, 400, 37, grey, T);
    for (const py of [556, 714, 873]) p.knob(c, py, 40, black, T, 15);
    p.knob(c, 1073, 44, metal, T, 18);
    p.key(c, 1558, 100, 36, black, T, 14); p.key(c, 1558, 96, 7, glow('#eef2f8'), T, 14.4);
    p.key(c, 1830, 22, 38, grey, T, 8);
  }
  p.knob(1308, 245, 39, black, T); p.knob(1308, 1073, 37, black, T); p.knob(1308, 1422, 37, black, T);
  p.knob(98, 549, 33, grey, T); p.knob(224, 549, 33, grey, T); p.knob(160, 655, 32, black, T); p.knob(160, 743, 32, black, T);
  p.knob(160, 1257, 34, metal, T); p.knob(160, 1636, 40, black, T); p.knob(160, 1782, 40, black, T);
  p.knob(1488, 408, 38, black, T); p.knob(1550, 1346, 38, black, T); p.knob(1550, 1493, 38, black, T); p.knob(1550, 1650, 40, black, T, 16); p.knob(1550, 1828, 40, black, T);
  for (const [px, py] of [[1496, 217], [1496, 295], [1320, 1589], [1320, 1709], [1320, 1829], [172, 855], [176, 1510]]) p.key(px, py, 22, 30, grey, T, 6);
  p.round(1642, 413, 56, glow('#4fa8ff'), T, '#1b4fb0'); p.round(1551, 1996, 56, glow('#4fa8ff'), T, '#1b4fb0');
  p.round(1550, 1079, 42, black, T, '#2aff6a'); p.round(1449, 1092, 22, black, T); p.round(1651, 1092, 22, black, T); p.cyl(1651, 1092, 8, 4, glow('#ff2a5a'), T);
  p.round(161, 1945, 22, black, T); p.round(161, 2038, 25, black, T, '#c9a23a');
  p.key(763, 2024, 34, 100, black, T, 14); p.key(763, 2024, 8, 96, glow('#eef2f8'), T, 14.4);
  return { root };
}
