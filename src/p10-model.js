// Roland P-10 の形と印字。215×300×91mm。配置は公式の上面写真と背面写真の画素を換算している。
import * as THREE from 'three';
import { MM } from './pc.js';
import { std, add, box, cyl, text, decal, canvasTexture } from './panel-parts.js';

export const SIZE = { w: 215 * MM, d: 300 * MM, h: 91 * MM };
const TOP = 66 * MM; // 上面の高さ
const PX = 3.34; // 上面写真の 1mm あたりの画素
const X = (px) => ((px - 522) / PX) * MM, Z = (py) => ((py - 511) / PX) * MM, L = (px) => (px / PX) * MM;

export function buildP10() {
  const root = new THREE.Group();
  const body = std('#34363b', 0.6, 0.5), plate = std('#17181b', 0.55, 0.2), black = std('#0d0e10', 0.5), chrome = std('#d9dce1', 0.22, 0.9);

  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(root, 8 * MM, 5 * MM, black, x * 90 * MM, 2.5 * MM, z * 130 * MM);
  box(root, SIZE.w, TOP - 5 * MM, SIZE.d, body, 0, (TOP + 5 * MM) / 2, 0, 0.08);
  // 黒い板の部分（写真の枠）
  const slab = (x0, y0, x1, y1) => box(root, L(x1 - x0), 0.02, L(y1 - y0), plate, X((x0 + x1) / 2), TOP + 0.004, Z((y0 + y1) / 2), 0.01).castShadow = false;
  slab(190, 112, 855, 288); slab(222, 332, 822, 475); slab(222, 482, 822, 893);

  decal(root, SIZE.w, SIZE.d, 718, 1002, (g) => {
    g.translate(-163, -10); // 写真の画素のまま描く
    const t = (s, x, y, size, color, align, style) => text(g, s, x, y, size, color, align, style);
    t('INPUT/OUTPUT', 300, 49, 13); t('USB', 489, 49, 13); t('MEMORY CARD', 574, 49, 13); t('DC IN', 731, 49, 13); t('POWER', 791, 49, 13);
    t('Roland', 280, 143, 34, '#f2f3f5'); t('V-LINK', 814, 88, 17, '#e6e8ec', 'center', 'italic bold'); t('VALUE', 780, 136, 14);
    g.fillStyle = '#e8eaee'; g.fillRect(244, 351, 116, 15); t('AUDIO VOLUME', 302, 359, 12, '#111');
    t('MIN', 266, 460, 11); t('MAX', 339, 460, 11);
    t('SPEED', 450, 370, 14); t('SLOW', 411, 385, 10); t('FAST', 488, 385, 10);
    t('COLOR', 594, 370, 14); t('B&W', 557, 385, 10); t('VIVID', 633, 385, 10);
    t('VIDEO OUTPUT FADE', 741, 359, 12); t('BLACK', 700, 385, 10); t('WHITE', 784, 385, 10);
    g.strokeStyle = '#c9ccd2'; g.lineWidth = 2;
    for (const x of [450, 594, 741]) { g.beginPath(); g.arc(x, 422, 36, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); }
    t('MOVIE/STILL', 522, 489, 18); t('CAPTURE', 522, 511, 14); t('UNDO (EXIT + PAD PARAM)', 303, 573, 9);
    t('BANK', 298, 603, 14); t('EFFECTS', 740, 581, 13); t('MOVIE ONLY', 741, 645, 9);
    t('BANK NUMBER', 257, 825, 9); t('BANK + 1—12', 257, 855, 10);
    t('PHONES', 303, 935, 12);
    t('VISUAL SAMPLER', 636, 934, 15, '#f2f3f5', 'center', 'italic bold'); t('P-10', 777, 927, 36, '#f2f3f5', 'center', 'italic bold');
  }, 0, TOP + 0.017, 0);

  // 液晶。少し持ち上がった枠に入っている
  box(root, L(306), 0.28, L(270), black, X(522), TOP + 0.1, Z(215), 0.1);
  const lcdCv = document.createElement('canvas'); lcdCv.width = 320; lcdCv.height = 240;
  const lcd = new THREE.CanvasTexture(lcdCv); lcd.colorSpace = THREE.SRGBColorSpace;
  add(root, new THREE.PlaneGeometry(L(238), L(180)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: lcd, toneMapped: false }), X(522), TOP + 0.242, Z(204)).castShadow = false;

  /** 印字つきのボタン。色は持ち主が変える */
  const key = (cx, cy, w, h, label, color, ink = '#111319', size = 15) => {
    const m = box(root, L(w), 0.09, L(h), std(color, 0.42, 0.15), X(cx), TOP + 0.04, Z(cy), 0.025);
    const lines = label.split('\n');
    decal(m, L(w), L(h), w * 2, h * 2, (g, pw, ph) => lines.forEach((s, i) => text(g, s, pw / 2, ph / 2 + (i - (lines.length - 1) / 2) * size * 2.1, size * 2, ink)), 0, 0.047, 0);
    return m;
  };
  const grey = '#8b909b';
  const keys = {
    menu: key(289, 253, 50, 30, 'MENU', grey), exit: key(746, 253, 50, 30, 'EXIT', grey), enter: key(813, 253, 52, 30, 'ENTER', grey, '#111319', 13),
    param: key(301, 546, 70, 32, 'PAD\nPARAM', grey, '#111319', 12), still: key(424, 546, 62, 32, 'STILL', '#3b6fd6', '#fff'),
    movie: key(521, 546, 62, 32, 'MOVIE', '#d6384a', '#fff'), del: key(617, 546, 70, 32, 'DELETE', grey, '#111319', 13), copy: key(741, 546, 70, 32, 'PAD\nCOPY', grey, '#111319', 12),
    repeat: key(740, 617, 70, 34, 'REPEAT\nA◂▸B', grey, '#111319', 12), reverse: key(740, 690, 70, 40, 'REVERSE\n/SLIDE SHOW', grey, '#111319', 9),
    strobe: key(739, 747, 70, 40, 'STROBE', grey, '#111319', 13), ext: key(739, 839, 68, 56, 'EXT\nSOURCE', '#4a4e57', '#e6e8ec', 13),
  };
  const banks = [351, 408, 464, 521, 578, 635].map((x, i) => key(x, 603, 30, 34, 'ABCDEF'[i], grey));
  // 番号は左下が1
  const pads = Array.from({ length: 12 }, (_, i) => key([327, 424, 521, 618][i % 4], [838, 758, 679][Math.floor(i / 4)], 72, 62, String(i + 1), '#7d818b', '#111319', 24));

  const knob = (cx, cy) => {
    const g = new THREE.Group(); g.position.set(X(cx), TOP + 0.01, Z(cy)); root.add(g);
    cyl(g, L(30), 0.07, black, 0, 0.035, 0);
    cyl(g, L(20), 0.3, black, 0, 0.2, 0);
    cyl(g, L(14), 0.02, chrome, 0, 0.36, 0);
    box(g, 0.022, 0.012, L(15), black, 0, 0.375, -L(8), 0.004);
    return g;
  };
  const knobs = { volume: knob(297, 422), speed: knob(450, 422), color: knob(594, 422), fade: knob(741, 422), value: knob(780, 182) };

  // 背面
  const back = -SIZE.d / 2;
  decal(root, SIZE.w, 0.01, 4, 4, null, 0, 0, back); // 目印のみ
  const rear = canvasTexture(1040, 350, (g) => {
    g.translate(-2, -340);
    text(g, 'Roland', 520, 398, 44); text(g, 'V-LINK  MIDI', 168, 385, 22); text(g, 'MEMORY CARD', 447, 443, 17); text(g, 'USB', 590, 443, 17);
    text(g, 'POWER', 133, 520, 17); text(g, 'DC IN', 220, 537, 17); text(g, 'INPUT', 846, 392, 17); text(g, 'OUTPUT', 846, 567, 17);
    text(g, 'R—AUDIO—L', 766, 548, 15); text(g, 'VIDEO', 867, 548, 15); text(g, 'S-VIDEO', 954, 548, 15);
  });
  const rearPlate = add(root, new THREE.PlaneGeometry(SIZE.w, 70 * MM), new THREE.MeshStandardMaterial({ map: rear, transparent: true, depthWrite: false }), 0, 36 * MM, back - 0.004);
  rearPlate.rotation.y = Math.PI; rearPlate.castShadow = false;
  const RX = (px) => (-(px - 521) / 4.83) * MM, RY = (py) => ((690 - py) / 4.83) * MM;
  const face = (px, py, r, mat) => { const m = cyl(root, (r / 4.83) * MM, 4 * MM, mat, RX(px), RY(py), back - 2 * MM); m.rotation.x = Math.PI / 2; return m; };
  for (const [px, py] of [[103, 462], [232, 462]]) face(px, py, 36, black);
  for (const [px, py] of [[731, 437], [731, 505]]) face(px, py, 22, std('#b02a2a'));
  for (const [px, py] of [[800, 437], [800, 505]]) face(px, py, 22, std('#e6e6e6'));
  for (const [px, py] of [[954, 437], [954, 505]]) face(px, py, 26, black);
  box(root, 18 * MM, 6 * MM, 3 * MM, black, RX(447), RY(528), back - MM);
  box(root, 10 * MM, 9 * MM, 3 * MM, black, RX(590), RY(508), back - MM);
  const power = box(root, 8 * MM, 13 * MM, 5 * MM, black, RX(135), RY(580), back - 2 * MM);
  const jack = (px, py, color) => [new THREE.Vector3(RX(px), RY(py), back - 0.09), new THREE.Vector3(0, 0, -1), color];
  for (const [px, py, color] of [[867, 437, '#f2c500'], [867, 505, '#f2c500'], [219, 580, '#222']]) face(px, py, 24, std(color, 0.4, 0.5));
  const ports = { in: jack(867, 437), out: jack(867, 505), dc: jack(219, 580) };

  return { root, keys, banks, pads, knobs, power, ports, lcdCv, lcd };
}
