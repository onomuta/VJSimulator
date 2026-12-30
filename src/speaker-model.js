// DJブースのスピーカー（飾り）。上は Electro-Voice TX1152（776×446×446mm）、下は同じ作りのサブウーファー。
// 寸法の外形は公表値、前面の配置は製品写真から読んだ値、後ろの幅とサブの寸法は目分量。
// 原点は底面の中央、正面が +z
import * as THREE from 'three';
import { std, add, box, canvasTexture, text } from './panel-parts.js';
import { MM } from './pc.js';

const paint = std('#26272c', 0.85, 0.15), trim = std('#1a1b1f', 0.6, 0.2), dark = std('#08080a', 0.95, 0), cone = std('#3b3a3d', 0.9, 0), steel = std('#77797f', 0.35, 0.8);
const CAP = 38, RECESS = 55, REAR = 0.62; // REAR は後ろの幅 ÷ 前の幅

/** 上から見た形を高さ方向へ押し出す。pts は [x, z]（mm） */
function slab(parent, pts, h, y, mat, curve) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0] * MM, -pts[0][1] * MM);
  for (const [x, z] of pts.slice(1)) sh.lineTo(x * MM, -z * MM);
  curve?.(sh);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: (h - 6) * MM, bevelEnabled: true, bevelThickness: 3 * MM, bevelSize: 3 * MM, bevelOffset: -3 * MM, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return add(parent, geo, mat, 0, (y + 3) * MM, 0);
}

/** 六角に穴の並んだ金網 */
function mesh(w, h) {
  const map = canvasTexture(w * 2, h * 2, (g) => {
    g.scale(2, 2); g.fillStyle = '#56585f'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    for (let j = 0, y = 4; y < h; j++, y += 9.5) for (let x = (j % 2) * 5.5 + 3; x < w; x += 11) { g.beginPath(); g.arc(x, y, 4.3, 0, 7); g.fill(); }
  });
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });
}

function badge(parent, y, z) {
  const map = canvasTexture(116, 132, (g) => {
    g.fillStyle = '#e8e9ec'; g.fillRect(0, 0, 116, 132); g.fillStyle = '#101014'; g.fillRect(7, 7, 102, 118);
    g.save(); g.translate(58, 68); g.transform(1, 0, -0.12, 1, 0, 0); text(g, 'EV', 0, 0, 62, '#f4f5f7'); g.restore();
  });
  add(parent, new THREE.PlaneGeometry(58 * MM, 66 * MM), new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.4 }), 0, y * MM, z * MM);
}

/** ウーファー。縁の輪、段のついた振動板、中央の丸いふた */
function woofer(parent, r, y, z) {
  const g = new THREE.Group(); g.position.set(0, y * MM, z * MM); parent.add(g);
  const ring = (rad, tube, mat, dz) => add(g, new THREE.TorusGeometry(rad * MM, tube * MM, 10, 48), mat, 0, 0, dz * MM);
  ring(r, 11, trim, 26); ring(r - 22, 9, dark, 24);
  const pts = [[r * 0.3, 4], [r - 30, 24]].map(([x, d]) => new THREE.Vector2(x * MM, d * MM));
  add(g, new THREE.LatheGeometry(pts, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: cone.color, roughness: 0.9, side: THREE.DoubleSide }));
  for (const k of [0.5, 0.64, 0.76]) ring(r * k, 1.4, trim, 4 + (r * k - r * 0.3) / (r * 0.7 - 30) * 20);
  add(g, new THREE.SphereGeometry(r * 0.32 * MM, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45), std('#2b2b30', 0.45, 0.2), 0, 0, 4 * MM);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; add(g, new THREE.SphereGeometry(5 * MM, 8, 8), steel, Math.cos(a) * r * MM, Math.sin(a) * r * MM, 36 * MM); }
}

/** 側面の取っ手。四角い座金と、くぼんだ持ち手 */
function handle(parent, s, x, y, z, angle) {
  const g = new THREE.Group(); g.position.set(s * x * MM, y * MM, z * MM); g.rotation.y = s * (Math.PI / 2 + angle); parent.add(g);
  box(g, 146 * MM, 168 * MM, 5 * MM, trim, 0, 0, 1.5 * MM, 0.04);
  box(g, 82 * MM, 122 * MM, 2 * MM, dark, 0, 0, 4.4 * MM, 0.3);
  for (const d of [-1, 1]) box(g, 14 * MM, 96 * MM, 9 * MM, paint, d * 30 * MM, 0, 6 * MM, 0.08);
  for (const px of [-62, 0, 62]) for (const py of [-73, 73]) add(g, new THREE.SphereGeometry(4.5 * MM, 8, 8), steel, px * MM, py * MM, 4 * MM);
}

/** 箱と金網。front は金網の奥に置く部品を足す */
function cabinet(W, H, D, handleY, front) {
  const root = new THREE.Group(), hw = W / 2, hd = D / 2, rw = hw * REAR, shoulder = hd - 62, zf = hd - RECESS;
  slab(root, [[-hw, zf], [hw, zf], [hw, shoulder], [rw, -hd], [-rw, -hd], [-hw, shoulder]], H - CAP * 2, CAP, paint);
  // 上下の板。前の縁は中央がふくらむ
  for (const y of [0, H - CAP]) slab(root, [[-hw, hd], [-hw, shoulder], [-rw, -hd], [rw, -hd], [hw, shoulder], [hw, hd]], CAP, y, trim,
    (sh) => { sh.lineTo(60 * MM, -hd * MM); sh.quadraticCurveTo(0, -(hd + 34) * MM, -60 * MM, -hd * MM); });
  for (const s of [-1, 1]) box(root, 14 * MM, (H - CAP * 2) * MM, RECESS * MM, paint, s * (hw - 7) * MM, H / 2 * MM, (zf + RECESS / 2) * MM, 0.04);
  add(root, new THREE.PlaneGeometry((W - 28) * MM, (H - CAP * 2) * MM), dark, 0, H / 2 * MM, (zf + 0.5) * MM);
  front(root, zf);
  // 金網。縦の中央がゆるく張り出す
  const gh = H - CAP * 2, geo = new THREE.PlaneGeometry((W - 26) * MM, gh * MM, 40, 1), pos = geo.attributes.position;
  const bulge = (x) => 16 * Math.exp(-((x / 48) ** 2));
  for (let i = 0; i < pos.count; i++) pos.setZ(i, bulge(pos.getX(i) / MM) * MM);
  geo.computeVertexNormals();
  add(root, geo, mesh(W - 26, gh), 0, H / 2 * MM, (hd - 4) * MM).castShadow = false;
  badge(root, CAP + 68, hd - 4 + bulge(0) + 1.5);
  // 側面の取っ手とねじ
  const angle = Math.atan((hw - rw) / (shoulder + hd)), sideX = (z) => rw + (hw - rw) * (z + hd) / (shoulder + hd);
  for (const s of [-1, 1]) {
    handle(root, s, sideX(-20), handleY, -20, angle);
    for (const y of [CAP + 40, H - CAP - 40]) add(root, new THREE.SphereGeometry(8 * MM, 10, 10), steel, s * hw * MM, y * MM, (shoulder + 20) * MM);
  }
  return root;
}

/** TX1152: 上にホーンと左右のダクト、下に15インチ */
export function buildTx1152() {
  return cabinet(446, 776, 446, 420, (root, zf) => {
    woofer(root, 183, 256, zf);
    const y = 586, mouth = 236, throat = 80;
    const horn = new THREE.CylinderGeometry(mouth * Math.SQRT1_2 * MM, throat * Math.SQRT1_2 * MM, 30 * MM, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
    add(root, horn, new THREE.MeshStandardMaterial({ color: '#2c2d32', roughness: 0.5, side: THREE.DoubleSide, flatShading: true }), 0, y * MM, (zf + 17) * MM);
    add(root, new THREE.PlaneGeometry(throat * MM, throat * MM), dark, 0, y * MM, (zf + 2.5) * MM);
    for (const s of [-1, 1]) {
      box(root, 24 * MM, 284 * MM, 10 * MM, trim, s * 130 * MM, y * MM, (zf + 30) * MM);
      box(root, 284 * MM, 24 * MM, 10 * MM, trim, 0, (y + s * 130) * MM, (zf + 30) * MM);
      box(root, 40 * MM, 236 * MM, 2 * MM, dark, s * 172 * MM, y * MM, (zf + 3) * MM, 0.3);
      for (const k of [-1, 0, 1]) for (const [px, py] of [[s * 130, y + k * 100], [k * 100, y + s * 130]]) add(root, new THREE.SphereGeometry(4.5 * MM, 8, 8), steel, px * MM, py * MM, (zf + 36) * MM);
    }
  });
}

/** 下に置くサブウーファー: 18インチ1本と、下の横長ダクト */
export function buildSub() {
  return cabinet(560, 700, 600, 390, (root, zf) => {
    woofer(root, 228, 400, zf);
    for (const s of [-1, 1]) box(root, 200 * MM, 56 * MM, 2 * MM, std('#000000', 1, 0), s * 122 * MM, 108 * MM, (zf + 3) * MM, 0.3);
  });
}
