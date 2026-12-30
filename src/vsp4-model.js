// マスプロ VSP4（AV4分配器）。幅170×高さ47×奥行190mm。外観図と製品写真から。原点は底面の中央、操作面は +z
import * as THREE from 'three';
import { std, add, box, cyl, canvasTexture, text, decal } from './panel-parts.js';
import { MM } from './pc.js';

export const VSP = { w: 170 * MM, h: 47 * MM, d: 190 * MM };
/** 背面の映像端子の x（組み立てた向きのまま）。入力、出力1〜4の順で、背面から見て左から */
export const JACK_X = [62, 31, 0, -31, -62].map((mm) => mm * MM);
export const JACK_Y = 34 * MM;

export function buildVsp4() {
  const root = new THREE.Group();
  const { w, h, d } = VSP, black = std('#141518', 0.45, 0.5), foot = 5 * MM;
  box(root, w, h - foot, d, black, 0, foot + (h - foot) / 2, 0, 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(root, 9 * MM, foot, std('#222', 0.8), x * (w / 2 - 14 * MM), foot / 2, z * (d / 2 - 14 * MM));
  // 前面の印字
  const front = add(root, new THREE.PlaneGeometry(w - 2 * MM, h - foot - 2 * MM), new THREE.MeshStandardMaterial({
    transparent: true, roughness: 0.4,
    map: canvasTexture(1020, 240, (g) => {
      g.strokeStyle = '#b79b5a'; g.lineWidth = 3; g.strokeRect(36, 14, 948, 138);
      text(g, 'POWER', 130, 44, 30, '#d8c48a');
      g.fillStyle = '#b79b5a'; g.fillRect(36, 176, 948, 3);
      text(g, 'MASPRO', 130, 210, 46, '#e3c46c');
      text(g, 'AUDIO-VIDEO SPLITTER  VSP4', 820, 210, 30, '#d8c48a');
    }),
  }), 0, foot + (h - foot) / 2, d / 2 + 0.004);
  front.castShadow = false;
  const button = box(root, 24 * MM, 11 * MM, 6 * MM, std('#8b8e93', 0.35, 0.7), -w / 2 + 22 * MM, foot + 22 * MM, d / 2 + 2 * MM, 0.01);
  const lamp = add(root, new THREE.BoxGeometry(9 * MM, 5 * MM, 1.5 * MM), new THREE.MeshBasicMaterial({ color: '#1d3a26', toneMapped: false }), -w / 2 + 43 * MM, foot + 22 * MM, d / 2 + 1 * MM);
  // 天面の接続図
  decal(root, w * 0.86, d * 0.4, 512, 280, (g) => {
    text(g, 'AV SPLITTER  VSP4', 256, 34, 30, '#d8c48a');
    text(g, 'IN ─┬─ OUT 1\n', 256, 100, 28, '#d8c48a');
    ['├─ OUT 2', '├─ OUT 3', '└─ OUT 4'].forEach((s, i) => text(g, s, 296, 140 + i * 40, 28, '#d8c48a'));
  }, 0, h + 0.004, -d * 0.18);
  // 背面の下の段: 音声の端子（形だけ）
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 14 * MM;
    const ring = cyl(root, 5.5 * MM, 4 * MM, std(i % 2 ? '#d03b3b' : '#eeeeee', 0.4), x, foot + 10 * MM, -d / 2 - 2 * MM);
    ring.rotation.x = Math.PI / 2;
  }
  return { root, button, lamp };
}
