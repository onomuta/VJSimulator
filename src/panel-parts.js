// 印字した上面と、ボタン・つまみの共通部品。座標は呼ぶ側が写真の画素から換算する。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const std = (color, roughness = 0.5, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
export const box = (p, w, h, d, mat, x, y, z, r = 0.03) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), mat, x, y, z);
export const cyl = (p, r, h, mat, x, y, z) => add(p, new THREE.CylinderGeometry(r, r, h, 32), mat, x, y, z);

export function canvasTexture(w, h, paint) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  paint?.(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
export const text = (g, s, x, y, size, color = '#e6e8ec', align = 'center', style = 'bold') => {
  g.fillStyle = color; g.font = `${style} ${size}px Helvetica, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
};
/** 上向きの印字。透明な地に文字だけ */
export function decal(p, w, h, pw, ph, paint, x, y, z) {
  const m = add(p, new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTexture(pw, ph, paint), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), x, y, z);
  m.castShadow = false; return m;
}
