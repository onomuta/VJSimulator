// Pioneer DVJ-1000 の形と印字。320×408×109mm。配置は公式の上面写真と背面写真の画素を換算している。
import * as THREE from 'three';
import { MM } from './pc.js';
import { std, add, box, cyl, text, decal, canvasTexture } from './panel-parts.js';

export const SIZE = { w: 320 * MM, d: 408 * MM, h: 109 * MM };
const TOP = 82 * MM;
const PX = 2.3125;
const X = (px) => ((px - 508) / PX) * MM, Z = (py) => ((py - 476) / PX) * MM, L = (px) => (px / PX) * MM;
export const JOG = { x: X(507), z: Z(576), r: L(262), top: TOP + 0.42, inner: L(190) };
export const SLIDER = { x: X(827), z0: Z(668), z1: Z(866) };

export function buildDvj() {
  const root = new THREE.Group();
  const body = std('#2b2d33', 0.5, 0.65), black = std('#0c0d0f', 0.45), rubber = std('#1b1c20', 0.8), chrome = std('#c9ccd2', 0.28, 0.9);

  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(root, 27 * MM, 16 * MM, chrome, x * 128 * MM, 8 * MM, z * 170 * MM);
  box(root, SIZE.w, TOP - 14 * MM, SIZE.d, body, 0, (TOP + 14 * MM) / 2, 0, 0.14);
  box(root, L(706), 0.05, L(135), std('#08090b', 0.2, 0.4), X(508), TOP + 0.012, Z(152), 0.04).castShadow = false; // 表示部の黒い板

  decal(root, SIZE.w, SIZE.d, 740, 943, (g) => {
    g.translate(-138, -5);
    const t = (s, x, y, size, color, align, style) => text(g, s, x, y, size, color, align, style);
    t('POWER  ■OFF ▬ON', 244, 59, 11); t('PROFESSIONAL DVD PLAYER', 604, 76, 10); t('DVJ-1000', 698, 70, 25); t('STOP', 843, 72, 10);
    t('TIME MODE', 178, 115, 9); t('AUTO CUE', 234, 115, 9); t('TEXT MODE', 207, 139, 9); t('DVD TITLE  MP3 FOLDER', 209, 182, 8);
    t('dts   DOLBY DIGITAL', 279, 158, 10); t('MP3', 278, 106, 13, '#e6e8ec', 'center', 'italic bold'); t('DVD', 733, 160, 17, '#e6e8ec', 'center', 'italic bold');
    for (const [s, x] of [['ANGLE', 296], ['SUBTITLE', 333], ['AUDIO', 370], ['DISPLAY', 509], ['DELETE', 580], ['MEMORY', 626], ['MENU', 699], ['T.MENU', 735], ['RETURN', 787], ['SETUP', 824]]) { t(s, x, 188, 9); g.fillStyle = '#2b2d33'; g.fillRect(x - 17, 199, 34, 12); }
    t('UNLOCK', 762, 109, 9); t('LOCK', 843, 109, 9); t('EJECT', 846, 138, 11);
    t('HOT CUE', 193, 241, 11); t('REC MODE', 249, 372, 9); t('REALTIME CUE', 284, 235, 8); t('IN', 284, 245, 11); t('OUT', 366, 244, 11);
    t('IN ADJUST', 283, 299, 8); t('OUT ADJUST', 366, 299, 8); t('LOOP', 430, 272, 11); t('BACK & FORTH', 325, 330, 8);
    t('RELOOP/', 483, 241, 9); t('EXIT', 483, 251, 9); t('4-BEAT', 554, 241, 9); t('ONE-TRACK', 556, 251, 8); t('CUE / LOOP', 636, 241, 9); t('CALL', 636, 251, 9); t('ENTER', 759, 252, 10);
    t('TOUCH/BRAKE', 828, 243, 10); t('RELEASE/START', 828, 315, 10); t('HYPERJOG MODE', 828, 391, 9); t('JOG MODE', 828, 446, 10); t('VINYL', 779, 467, 10);
    [['WIDE', 489], ['±16', 510], ['±10', 531], ['±6', 552]].forEach(([s, y]) => t(s, 784, y, 9)); t('TEMPO', 828, 510, 10); t('MASTER TEMPO', 827, 566, 9);
    t('JOG ADJUST', 697, 314, 10); t('DIRECTION', 191, 457, 10); t('FWD', 233, 472, 9); t('REV', 233, 506, 9);
    t('PREVIOUS', 167, 558, 9); t('NEXT', 214, 558, 9); t('REV', 167, 636, 9); t('FWD', 214, 636, 9); t('PLAY/PAUSE', 197, 813, 9);
    t('TEMPO', 754, 735, 9); t('RESET', 754, 745, 9); t('– REV', 330, 815, 10); t('+ FWD', 681, 815, 10); t('TEMPO', 827, 905, 10);
    t('Pioneer', 505, 886, 36, '#f4f5f7', 'center', 'italic bold');
    g.fillStyle = '#05060a'; g.fillRect(824, 640, 8, 248);
    for (let y = 645; y <= 885; y += 12) { g.fillStyle = '#aab'; g.fillRect(806, y, 12, 1); g.fillRect(838, y, 12, 1); }
  }, 0, TOP + 0.043, 0);

  // 表示窓。毎コマ描き直す
  const screenCv = document.createElement('canvas'); screenCv.width = 512; screenCv.height = 150;
  const screen = new THREE.CanvasTexture(screenCv); screen.colorSpace = THREE.SRGBColorSpace; screen.anisotropy = 8;
  add(root, new THREE.PlaneGeometry(L(320), L(94)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }), X(530), TOP + 0.046, Z(134)).castShadow = false;

  // ジョグ。外周はくぼみの並んだゴム、中央は鏡面
  cyl(root, L(266), 0.1, chrome, JOG.x, TOP + 0.05, JOG.z);
  cyl(root, L(257), 0.34, rubber, JOG.x, TOP + 0.24, JOG.z);
  const dimple = std('#0d0e11', 0.55);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, d = cyl(root, L(24), 0.012, dimple, JOG.x + Math.cos(a) * L(225), TOP + 0.414, JOG.z + Math.sin(a) * L(225));
    d.scale.set(1, 1, 0.75); d.rotation.y = -a;
  }
  const platter = cyl(root, L(190), 0.05, std('#4a4d55', 0.22, 0.85), JOG.x, TOP + 0.425, JOG.z);
  cyl(root, L(96), 0.02, black, JOG.x, TOP + 0.455, JOG.z);
  const mark = new THREE.Group(); mark.position.set(JOG.x, TOP + 0.468, JOG.z); root.add(mark); // 回る目印
  add(mark, new THREE.RingGeometry(L(38), L(62), 48, 1, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cfe0e6', toneMapped: false })).castShadow = false;
  box(mark, L(22), 0.008, L(6), new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false }), L(44), 0.006, 0, 0.002);
  cyl(mark, L(16), 0.02, std('#3f7ad8', 0.3, 0.5), 0, 0.01, 0);

  /** 丸いボタン。ring を付けると周りが光る */
  const round = (cx, cy, r, color, label, ink = '#e6e8ec', size = 0.9) => {
    const m = cyl(root, L(r), 0.09, std(color, 0.35, 0.6), X(cx), TOP + 0.045, Z(cy));
    if (label) decal(m, L(r * 2), L(r * 2), 96, 96, (g) => text(g, label, 48, 48, 30 * size, ink), 0, 0.048, 0);
    return m;
  };
  const ringAt = (cx, cy, r, color) => {
    const m = add(root, new THREE.TorusGeometry(L(r), L(4), 10, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false }), X(cx), TOP + 0.06, Z(cy));
    m.castShadow = false; return m;
  };
  const oblong = (cx, cy, w, h) => box(root, L(w), 0.08, L(h), std('#15161a', 0.4, 0.4), X(cx), TOP + 0.05, Z(cy), 0.02);
  const keys = {
    hotA: round(193, 271, 17, '#15161a', 'A', '#ff4a3d', 1.3), hotB: round(193, 332, 17, '#15161a', 'B', '#ff4a3d', 1.3), hotC: round(193, 393, 17, '#15161a', 'C', '#ff4a3d', 1.3),
    rec: round(251, 393, 11, '#15161a'), loopIn: round(284, 272, 16, '#e8a21f'), loopOut: round(366, 272, 16, '#e8a21f'), bounce: round(325, 310, 9, '#15161a'),
    reloop: round(483, 272, 11, '#2a2c31'), fourBeat: round(554, 272, 10, '#2a2c31'), master: round(828, 587, 14, '#2a2c31'),
    jogMode: round(828, 467, 14, '#2a2c31'), range: round(828, 531, 14, '#2a2c31'), reset: round(753, 766, 11, '#c9ccd2'),
    prev: round(167, 582, 18, '#c3c6cc', '⏮', '#111'), next: round(214, 582, 18, '#c3c6cc', '⏭', '#111'),
    rev: round(167, 660, 18, '#c3c6cc', '⏪', '#111'), fwd: round(214, 660, 18, '#c3c6cc', '⏩', '#111'),
    cue: round(197, 757, 34, '#c3c6cc', 'CUE', '#111', 0.8), play: round(197, 865, 34, '#c3c6cc', '▶/❚❚', '#111', 0.75),
    direction: box(root, L(40), 0.16, L(20), black, X(190), TOP + 0.08, Z(490), 0.02),
    eject: round(802, 153, 20, '#1b1d22', '⏏', '#fff', 1.2),
  };
  const rings = { cue: ringAt(197, 757, 40, '#ffb020'), play: ringAt(197, 865, 40, '#3aa0ff') };
  for (const x of [200, 236, 509, 580, 626, 699, 735, 787, 824]) oblong(x, x < 250 ? 205 : 205, 30, 8);

  const knob = (cx, cy, r) => {
    const g = new THREE.Group(); g.position.set(X(cx), TOP + 0.01, Z(cy)); root.add(g);
    cyl(g, L(r), 0.24, black, 0, 0.12, 0); cyl(g, L(r * 0.6), 0.02, chrome, 0, 0.25, 0);
    box(g, 0.022, 0.012, L(r * 0.9), new THREE.MeshBasicMaterial({ color: '#f4f5f7' }), 0, 0.265, -L(r * 0.45), 0.004);
    return g;
  };
  const knobs = { brake: knob(826, 273, 19), start: knob(826, 345, 19) };
  round(697, 342, 20, '#c3c6cc'); round(759, 272, 11, '#2a2c31'); round(636, 272, 11, '#2a2c31'); round(698, 272, 25, '#1b1d22'); round(828, 413, 16, '#2a2c31');

  const slider = box(root, L(44), 0.18, L(34), chrome, SLIDER.x, TOP + 0.12, (SLIDER.z0 + SLIDER.z1) / 2, 0.03);
  box(slider, L(38), 0.01, L(4), black, 0, 0.092, 0, 0.002);
  const lamps = [467, 489, 510, 531, 552].map((y, i) => { const m = add(root, new THREE.SphereGeometry(L(4), 10, 8), new THREE.MeshBasicMaterial({ color: '#333', toneMapped: false }), X(798), TOP + 0.05, Z(y)); m.userData.on = i ? '#c8ff3a' : '#4aa8ff'; return m; });

  // 手前の差し込み口と紫のランプ
  const front = SIZE.d / 2;
  box(root, 190 * MM, 26 * MM, 2 * MM, std('#9ba0a8', 0.4, 0.7), 0, 48 * MM, front, 0.02);
  box(root, 132 * MM, 7 * MM, 3 * MM, black, 0, 48 * MM, front + 0.6 * MM, 0.01);
  box(root, 120 * MM, 3 * MM, 2 * MM, new THREE.MeshBasicMaterial({ color: '#c34bd0', toneMapped: false }), 0, 63 * MM, front + 0.5 * MM, 0.005);

  // 背面: 放熱フィンと端子
  const back = -SIZE.d / 2;
  for (let i = 0; i < 17; i++) box(root, 3.5 * MM, 56 * MM, 16 * MM, black, (-72 + i * 9) * MM, 46 * MM, back - 7 * MM, 0.01);
  const RX = (px) => (-(px - 522) / 3.23) * MM, RY = (py) => ((665 - py) / 3.23) * MM;
  const rear = canvasTexture(1040, 340, (g) => {
    g.translate(-2, -340);
    text(g, 'AUDIO OUT', 156, 427, 13); text(g, 'VIDEO OUT', 197, 486, 13); text(g, 'PREVIEW OUT', 157, 596, 13); text(g, 'DIGITAL OUT', 57, 517, 12);
    text(g, 'POWER', 866, 494, 15); text(g, 'AC IN', 906, 534, 15); text(g, 'Pioneer  DVJ-1000', 936, 590, 17);
  });
  const rearPlate = add(root, new THREE.PlaneGeometry(320 * MM, 105 * MM), new THREE.MeshStandardMaterial({ map: rear, transparent: true, depthWrite: false }), 0, 52.5 * MM, back - 0.006);
  rearPlate.rotation.y = Math.PI; rearPlate.castShadow = false;
  const face = (px, py, r, color) => { const m = cyl(root, (r / 3.23) * MM, 4 * MM, std(color, 0.4, 0.5), RX(px), RY(py), back - 2 * MM); m.rotation.x = Math.PI / 2; return m; };
  face(132, 461, 15, '#b02a2a'); face(179, 461, 15, '#e6e6e6'); face(188, 515, 16, '#f2c500'); face(188, 562, 16, '#f2c500'); face(56, 560, 17, '#222');
  face(124, 515, 16, '#222'); face(124, 562, 16, '#222'); face(255, 500, 20, '#c9ccd2'); face(255, 558, 20, '#c9ccd2');
  box(root, 22 * MM, 12 * MM, 3 * MM, black, RX(966), RY(535), back - MM);
  const power = box(root, 16 * MM, 13 * MM, 5 * MM, black, RX(892), RY(455), back - 2 * MM);
  const jack = (px, py) => [new THREE.Vector3(RX(px), RY(py), back - 0.09), new THREE.Vector3(0, 0, -1)];
  const ports = { av: jack(188, 515), preview: jack(188, 562), dc: jack(966, 535) };

  const trayAt = new THREE.Vector3(0, 48 * MM, front + 25 * MM); // 出てきたディスクの中心
  return { root, keys, knobs, rings, lamps, slider, platter, mark, power, ports, trayAt, screenCv, screen };
}
