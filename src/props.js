// 卓に置く飾り。機材としての働きはない。原点は底面の中央。
import * as THREE from 'three';
import { std, add, canvasTexture, text } from './panel-parts.js';
import { MM } from './pc.js';

export const HOLE = 40 * MM; // ガムテープの芯の内側の半径。缶とカップの底が入る
const round = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r * MM, y * MM)), 40);

/** 缶。胴に印字を一周巻き、天面と底はアルミ */
function can(r, h, paint) {
  const g = new THREE.Group(), alu = std('#c9ccd1', 0.35, 0.85);
  add(g, round([[0, 3], [r * 0.82, 0], [r, 7]]), alu);
  add(g, new THREE.CylinderGeometry(r * MM, r * MM, (h - 17) * MM, 40, 1, true),
    new THREE.MeshStandardMaterial({ map: canvasTexture(512, 320, paint), roughness: 0.3, metalness: 0.45 }), 0, (h - 3) / 2 * MM, 0);
  add(g, round([[r, h - 10], [r * 0.82, h], [r * 0.76, h - 2], [0, h - 2]]), alu);
  // 開いた飲み口と、起こしたあとのプルタブ
  const hole = add(g, new THREE.CircleGeometry(r * 0.27 * MM, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#050505' }), 0, (h - 1.8) * MM, r * 0.4 * MM);
  hole.scale.x = 0.75; hole.castShadow = false;
  const tab = add(g, new THREE.TorusGeometry(r * 0.2 * MM, 1.3 * MM, 6, 20).rotateX(Math.PI / 2), alu, 0, (h - 0.5) * MM, -r * 0.14 * MM);
  tab.scale.x = 0.7; tab.rotation.x = 0.15;
  return g;
}

export const heineken = () => can(33, 122, (c, w, h) => {
  c.fillStyle = '#0b7a33'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d9dde0'; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 26, w, 26);
  // 正面と背面の2面
  for (const x of [w / 4, w * 3 / 4]) {
    c.fillStyle = '#d5262d'; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 15 : 36;
      c.lineTo(x + Math.cos(a) * q, 92 + Math.sin(a) * q);
    }
    c.fill();
    c.fillStyle = '#f4f4ee'; c.fillRect(x - 100, 144, 200, 56);
    text(c, 'Heineken', x, 173, 44, '#0b5a28');
    text(c, 'LAGER BEER', x, 232, 22, '#f4f4ee');
  }
});

export const redbull = () => can(26.5, 135, (c, w, h) => {
  // 銀と青の市松の4面
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    c.fillStyle = (i + j) % 2 ? '#c9ced6' : '#1c3f8f';
    c.fillRect(i * w / 4, j * h / 2, w / 4, h / 2);
  }
  for (const x of [w / 4, w * 3 / 4]) {
    c.fillStyle = '#f2b51c'; c.beginPath(); c.arc(x, h / 2, 38, 0, Math.PI * 2); c.fill();
    text(c, 'Red Bull', x, h / 2 - 66, 46, '#d5262d');
    text(c, 'ENERGY DRINK', x, h / 2 + 66, 22, '#d5262d');
  }
});

/** プラカップのウーロンハイ。中身と氷が透けて見える */
export function oolongHigh() {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: '#eef4f6', roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const tea = new THREE.MeshStandardMaterial({ color: '#a4560f', roughness: 0.1, transparent: true, opacity: 0.8 });
  const ice = new THREE.MeshStandardMaterial({ color: '#f3fbff', roughness: 0.05, transparent: true, opacity: 0.55 });
  add(g, round([[0, 2], [25, 2], [34, 86], [0, 86]]), tea);
  [[-13, 85, -8], [12, 87, -4], [-2, 84, 14], [9, 70, 15], [-15, 62, 6]].forEach(([x, y, z], i) => {
    add(g, new THREE.BoxGeometry(17 * MM, 15 * MM, 17 * MM), ice, x * MM, y * MM, z * MM).rotation.set(i * 0.5, i * 1.1, i * 0.3);
  });
  add(g, round([[0, 0], [27, 0], [40, 115]]), plastic).castShadow = false;
  add(g, new THREE.TorusGeometry(40 * MM, 1.6 * MM, 8, 40).rotateX(Math.PI / 2), std('#e8eef0', 0.2, 0), 0, 115 * MM, 0); // 飲み口の縁
  return g;
}

/** 黒のガムテープのロール。寝かせて置き、芯の穴にはドリンクが1本立つ */
export function gaffaTape() {
  const g = new THREE.Group();
  add(g, round([[42, 0], [68, 0], [70, 3], [70, 45], [68, 48], [42, 48]]), std('#18181a', 0.75, 0.05));
  add(g, round([[42, 48], [HOLE / MM, 47], [HOLE / MM, 1], [42, 0]]), std('#a98a5c', 0.9, 0)); // 紙の芯
  // 巻き終わりの端
  add(g, new THREE.BoxGeometry(2 * MM, 46 * MM, 16 * MM), std('#222225', 0.5, 0.05), 70 * MM, 24 * MM, 0);
  return g;
}

/** 緑の養生テープのロール。黒より細身で、つやのある薄いフィルム。同じ紙の芯 */
export function yojoTape() {
  const g = new THREE.Group();
  const film = std('#2fae6e', 0.4, 0.05);
  add(g, round([[42, 0], [55, 0], [57, 2], [57, 48], [55, 50], [42, 50]]), film);
  add(g, round([[42, 50], [HOLE / MM, 49], [HOLE / MM, 1], [42, 0]]), std('#d9d3c4', 0.9, 0)); // 白い紙の芯
  add(g, new THREE.BoxGeometry(1.5 * MM, 48 * MM, 18 * MM), std('#45c283', 0.35, 0.05), 57 * MM, 25 * MM, 0); // はがし口
  return g;
}
