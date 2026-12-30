// KAOSS PAD entrancer の形と印字。240×247×83mm。
// 配置は取扱説明書の上面図・前面図・背面図の座標（図の画素）をそのまま換算している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MM } from './pc.js';
import { brushedTexture } from './textures.js';

export const SIZE = { w: 240 * MM, d: 247 * MM, h: 83 * MM };
const FOOT = 0.1, TOP = 0.95; // 上面の高さ
const BW = SIZE.w, BD = SIZE.d;
const X = (px) => (px - 561.5) / 469 * BW, Z = (py) => (py - 562.5) / 489 * BD, L = (px) => px / 469 * BW;
const frontX = (px) => (px - 618) / 456 * BW;
const rearX = (px) => -(px - 623) / 468 * BW; // 背面図は裏から見ているので左右が逆

const std = (color, roughness = 0.5, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (p, w, h, d, mat, x, y, z, r = 0.03) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), mat, x, y, z);
const cyl = (p, r, h, mat, x, y, z) => add(p, new THREE.CylinderGeometry(r, r, h, 32), mat, x, y, z);

/** w×h の平面に canvas で印字する。paint には図の画素などの好きな座標系を使える */
function printed(w, h, paint, density = 220) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * density); cv.height = Math.ceil(h * density);
  paint(cv.getContext('2d'), cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.6 }));
  return m;
}
const text = (g, s, x, y, size, align = 'center') => { g.font = `bold ${size}px Helvetica, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };

export function buildEntrancer() {
  const root = new THREE.Group();
  const anodized = (color) => Object.assign(std(color, 0.5, 0.65), { roughnessMap: brushedTexture() }); // 青いアルマイトのヘアライン
  const body = anodized('#3550b4'), rail = anodized('#2b43a0'), black = std('#101114', 0.6), chrome = std('#cfd3d8', 0.25, 0.9);

  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(root, 0.14, FOOT, black, x * (BW / 2 - 0.4), FOOT / 2, z * (BD / 2 - 0.35));
  box(root, BW - 0.2, TOP - FOOT, BD - 0.16, body, 0, (TOP + FOOT) / 2, 0, 0.05);
  for (const s of [-1, 1]) { // 両脇の一段高いレール
    box(root, L(40), TOP - FOOT + 0.08, BD, rail, s * (BW / 2 - L(20)), (TOP + FOOT) / 2 + 0.04, 0, 0.05);
    for (const py of [394, 736]) { // トルクスの皿ねじ
      const x = s * (BW / 2 - L(22));
      cyl(root, 0.075, 0.02, chrome, x, TOP + 0.085, Z(py)); cyl(root, 0.032, 0.022, std('#3a3c40', 0.5, 0.8), x, TOP + 0.087, Z(py)).geometry = new THREE.CylinderGeometry(0.035, 0.035, 0.022, 6);
    }
    for (let i = 0; i < 4; i++) box(root, 0.012, 0.055, 0.62, black, s * (BW / 2 + 0.002), 0.52, -0.35 + i * 0.27, 0.005).rotation.x = 0.6; // 側面の通気口
  }

  // ---- 上面の印字 ----
  const panelW = BW - L(84), panel = printed(panelW, BD - 0.2, (g, w, h) => {
    const k = w / (panelW / BW * 469);
    const P = (px, py) => [(px - 561.5) * k + w / 2, (py - 562.5) * (h / ((BD - 0.2) / BD * 489)) + h / 2];
    const line = (py, color, width, dy = 0) => { g.strokeStyle = color; g.lineWidth = width * k; g.beginPath(); g.moveTo(0, P(0, py)[1] + dy * k); g.lineTo(w, P(0, py)[1] + dy * k); g.stroke(); };
    for (const py of [478, 693]) { line(py, '#141d4c', 4); line(py, '#7f95e4', 1, 3); } // 板の合わせ目
    line(415, '#8496d6', 0.8);
    g.fillStyle = '#8d93a6'; g.fillRect(...P(472, 370), 100 * k, 42 * k); // CONTROL SELECT の灰色の地
    g.fillStyle = '#eef1fa';
    const t = (s, px, py, size = 9, align) => text(g, s, ...P(px, py), size * k, align);
    t('LINE INPUT VOLUME', 376, 347, 9, 'left'); t('PEAK', 447, 376, 8, 'left'); t('PROGRAM/BPM', 712, 347);
    t('AUDIO', 488, 384, 8); t('COMBI', 521, 376, 8); t('VIDEO', 556, 384, 8); t('CONTROL SELECT', 521, 406, 8);
    t('PROGRAM MEMORY', 561, 424, 8); t('FX BALANCE', 406, 486); 
    t('PAD MOTION', 716, 586, 8); t('MUTE/', 716, 655, 8); t('FREEZE', 716, 664, 8);
    t('VIDEO 2', 478, 776, 8);
    t('KORG', 385, 776, 19, 'left');
    t('KAOSS PAD', 645, 777, 13, 'center');
    g.strokeStyle = '#eef1fa'; g.lineWidth = 1.2 * k; g.strokeRect(...P(684, 768), 68 * k, 18 * k);
    t('entrancer', 718, 777, 13);
  }, 320);
  panel.rotation.x = -Math.PI / 2; panel.position.set(0, TOP + 0.003, 0); root.add(panel);

  // ---- つまみ ----
  const knob = (parent, x, y, z, r = L(21), h = 0.33) => {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    cyl(g, r, h, std('#15161a', 0.42), 0, h / 2, 0);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; box(g, 0.035, h * 0.8, 0.035, black, Math.cos(a) * r, h * 0.45, Math.sin(a) * r, 0.008).rotation.y = -a; }
    cyl(g, r * 0.86, 0.02, std('#2c2e33', 0.4, 0.4), 0, h + 0.008, 0);
    box(g, 0.03, 0.012, r * 0.7, std('#f2f2ee', 0.5), 0, h + 0.022, -r * 0.45, 0.004);
    return g;
  };
  const volume = knob(root, X(410), TOP, Z(389)), program = knob(root, X(712), TOP, Z(389)), balance = knob(root, X(406), TOP, Z(522));
  const lamp = (x, y, z, r = 0.035) => add(root, new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: '#444', toneMapped: false }), x, y, z);
  const peak = lamp(X(440), TOP + 0.02, Z(376)), video2 = lamp(X(500), TOP + 0.02, Z(776));

  // ---- 切り替えスイッチ（AUDIO / COMBI / VIDEO） ----
  const select = new THREE.Group(); select.position.set(X(521), TOP, Z(391)); root.add(select);
  box(select, L(30), 0.012, L(11), black, 0, 0.008, 0, 0.004);
  const selectLever = new THREE.Group(); select.add(selectLever);
  cyl(selectLever, 0.035, 0.26, chrome, 0, 0.14, 0); cyl(selectLever, 0.055, 0.07, chrome, 0, 0.28, 0);

  // ---- 表示器 ----
  box(root, L(87), 0.03, L(42), black, X(628.5), TOP + 0.012, Z(391), 0.008);
  const readout = document.createElement('canvas'); readout.width = 180; readout.height = 90;
  const readoutTex = new THREE.CanvasTexture(readout); readoutTex.colorSpace = THREE.SRGBColorSpace;
  add(root, new THREE.PlaneGeometry(L(80), L(37)), new THREE.MeshBasicMaterial({ map: readoutTex, toneMapped: false }), X(628.5), TOP + 0.03, Z(391)).rotation.x = -Math.PI / 2;

  // ---- ボタン ----
  const key = (name, px, py, w, h, color, caption = '') => {
    const m = box(root, L(w), 0.11, L(h), std(color, 0.45), X(px), TOP + 0.055, Z(py), 0.025);
    if (caption) {
      const c = printed(L(w) * 0.94, L(h) * 0.9, (g, cw, ch) => {
        const lines = caption.split(' '); g.fillStyle = '#1b1c20';
        lines.forEach((s, i) => text(g, s, cw / 2, ch * (i + 0.5) / lines.length + (lines.length > 1 ? (0.5 - i) * ch * 0.14 : 0), Math.min(ch * 0.34, cw / s.length * 1.5)));
      }, 420);
      c.rotation.x = -Math.PI / 2; c.position.y = 0.058; m.add(c);
    }
    m.name = name; return m;
  };
  const memory = [433, 469, 506, 543, 580, 616, 653, 690].map((px, i) => key(`memory${i}`, px, 447, 30, 20, '#aeb2b6', String(i + 1)));
  const keys = {
    hold: key('hold', 474, 727, 29, 29, '#aeb2b6', 'HOLD'), func: key('func', 517, 727, 29, 29, '#aeb2b6', 'FUNCTION'),
    sample1: key('sample1', 561, 727, 29, 29, '#aeb2b6', 'SAMPLE 1'), sample2: key('sample2', 605, 727, 29, 29, '#aeb2b6', 'SAMPLE 2'),
    rec: key('rec', 649, 727, 29, 29, '#aeb2b6', 'REC/ STOP'),
  };
  cyl(root, L(26), 0.06, chrome, X(716), TOP + 0.03, Z(522));
  const tap = cyl(root, L(21), 0.1, std('#aeb2b6', 0.4, 0.3), X(716), TOP + 0.07, Z(522));
  const tapText = printed(L(36), L(14), (g, w, h) => { g.fillStyle = '#1b1c20'; text(g, 'TAP/BPM', w / 2, h / 2, h * 0.55); }, 420);
  tapText.rotation.x = -Math.PI / 2; tapText.position.y = 0.052; tap.add(tapText);

  // ---- PAD MOTION / MUTE のレバー。台の奥半分と手前半分を押し分ける ----
  const half = (start) => add(root, new THREE.CylinderGeometry(L(26), L(26), 0.05, 24, 1, false, start, Math.PI), std('#c3c6ca', 0.35, 0.85), X(716), TOP + 0.025, Z(621));
  const motion = half(Math.PI / 2), mute = half(-Math.PI / 2);
  const lever = new THREE.Group(); lever.position.set(X(716), TOP + 0.05, Z(621)); root.add(lever);
  cyl(lever, 0.045, 0.34, chrome, 0, 0.17, 0); add(lever, new THREE.SphereGeometry(0.075, 16, 10), chrome, 0, 0.34, 0);
  box(root, L(9), 0.01, L(30), black, X(716), TOP + 0.052, Z(621), 0.003);
  lever.traverse((o) => { if (o.isMesh) o.raycast = () => {}; }); // 台を押せるように

  // ---- タッチパッド ----
  const padW = L(199), padD = L(152), padZ = Z(585);
  box(root, L(220), 0.07, L(177), std('#77736a', 0.35, 0.9), X(562), TOP + 0.035, Z(587.5), 0.03);
  box(root, L(205), 0.004, L(158), black, X(561.5), TOP + 0.07, Z(585), 0.002);
  const padCv = document.createElement('canvas'); padCv.width = 256; padCv.height = 196;
  const padTex = new THREE.CanvasTexture(padCv); padTex.colorSpace = THREE.SRGBColorSpace;
  const pad = add(root, new THREE.PlaneGeometry(padW, padD), new THREE.MeshBasicMaterial({ map: padTex, toneMapped: false }), X(561.5), TOP + 0.074, padZ);
  pad.rotation.x = -Math.PI / 2;

  // ---- 前面（手前）と背面の端子まわり ----
  const faceY = (TOP + FOOT) / 2, front = BD / 2 - 0.08, back = -BD / 2 + 0.08;
  const label = (s, x, y, rearSide = false, w = 0.5) => {
    const m = printed(w, 0.12, (g, cw, ch) => { g.fillStyle = '#e6e8ee'; text(g, s, cw / 2, ch / 2, Math.min(ch * 0.75, cw / s.length * 1.6)); });
    m.position.set(x, y, rearSide ? back - 0.004 : front + 0.004); if (rearSide) m.rotation.y = Math.PI; root.add(m);
  };
  const socket = (x, z, r, ring = chrome) => {
    cyl(root, r, 0.05, ring, x, faceY, z).rotation.x = Math.PI / 2;
    cyl(root, r * 0.45, 0.06, black, x, faceY, z).rotation.x = Math.PI / 2;
  };
  socket(frontX(440), front, 0.11, black); label('PHONES', frontX(440), faceY + 0.22, false, 0.4);
  cyl(root, 0.09, 0.16, std('#17181c'), frontX(481), faceY, front + 0.06).rotation.x = Math.PI / 2;
  const videoSelect = box(root, 0.24, 0.16, 0.12, std('#0c0d10', 0.4), frontX(565), faceY, front + 0.04);
  label('VIDEO SELECT 1/2', frontX(565), faceY + 0.22, false, 0.8);
  socket(frontX(618), front, 0.11, black); label('S-VIDEO', frontX(618), faceY - 0.22, false, 0.4);
  label('INPUT 2', frontX(650), faceY + 0.22, false, 0.45); label('VIDEO', frontX(687), faceY - 0.22, false, 0.35);
  const standby = box(root, 0.14, 0.24, 0.1, std('#0c0d10', 0.4), rearX(435), faceY, back - 0.02);
  label('STANDBY', rearX(435), faceY - 0.24, true, 0.4); label('DC7V', rearX(463), faceY - 0.24, true, 0.3);
  socket(rearX(463), back, 0.095, black);
  for (const px of [497, 548]) socket(rearX(px), back, 0.17);
  label('MIDI OUT   IN', rearX(522), faceY - 0.26, true, 0.9);
  socket(rearX(636), back, 0.11, black); // S-VIDEO OUT
  for (const px of [695, 725, 785, 815]) socket(rearX(px), back, 0.085); // 音声の RCA
  label('OUTPUT', rearX(680), faceY + 0.24, true, 0.6); label('INPUT', rearX(785), faceY + 0.24, true, 0.5);
  label('VIDEO  R    L', rearX(695), faceY - 0.24, true, 0.55); label('VIDEO  R    L', rearX(785), faceY - 0.24, true, 0.55);

  // 映像の端子。[名前, 位置, 抜ける向き]
  const jack = (x, z, dir) => {
    cyl(root, 0.1, 0.06, chrome, x, faceY, z + dir * 0.01).rotation.x = Math.PI / 2;
    cyl(root, 0.06, 0.08, std('#f2c500', 0.4), x, faceY, z + dir * 0.015).rotation.x = Math.PI / 2;
    cyl(root, 0.022, 0.1, black, x, faceY, z + dir * 0.02).rotation.x = Math.PI / 2;
    return [new THREE.Vector3(x, faceY, z + dir * 0.07), new THREE.Vector3(0, 0, dir)];
  };
  const ports = {
    in: jack(rearX(755), back, -1), out: jack(rearX(665), back, -1), in2: jack(frontX(687), front, 1),
    dc: [new THREE.Vector3(rearX(463), faceY, back - 0.06), new THREE.Vector3(0, 0, -1)],
  };

  return {
    root, ports, pad, padSize: { w: padW, d: padD }, padCv, padTex, readout, readoutTex,
    knobs: { volume, program, balance }, memory, keys, tap, motion, mute, lever, select, selectLever, videoSelect, standby,
    lamps: { peak, video2 },
  };
}
