// 手続きで作る質感。画像ファイルは使わず、canvasに描いて貼る
import * as THREE from 'three';

/** 毎回同じ模様になる乱数 */
function random(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function paint(w, h, seed, draw, { color = true, repeat } = {}) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(cv.getContext('2d'), random(seed), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/** 細かいむら。明るい点と暗い点を散らす */
function speckle(g, r, w, h, count, size, alpha) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * alpha})` : `rgba(255,255,255,${r() * alpha})`;
    const s = 1 + r() * size;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

/** 長い辺の向きに木目が通る天板。使い込んだ傷と輪じみも少し */
export function woodTexture() {
  return paint(2048, 512, 7, (g, r, w, h) => {
    g.fillStyle = '#8c6039'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2 + r() * 5) {
      g.strokeStyle = r() < 0.65 ? `rgba(60,34,14,${0.08 + r() * 0.3})` : `rgba(196,146,94,${0.08 + r() * 0.2})`;
      g.lineWidth = 0.8 + r() * 3;
      const phase = r() * 7, amp = 1 + r() * 7;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 260 + phase) * amp + Math.sin(x / 71 + phase * 3) * 1.5);
      g.stroke();
    }
    speckle(g, r, w, h, 14000, 2, 0.14);
    for (let i = 0; i < 60; i++) { // 傷
      g.strokeStyle = `rgba(255,232,205,${0.05 + r() * 0.12})`; g.lineWidth = 1;
      const x = r() * w, y = r() * h;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 24); g.stroke();
    }
    for (let i = 0; i < 4; i++) { // コップの輪じみ
      g.strokeStyle = 'rgba(50,28,10,.14)'; g.lineWidth = 4;
      g.beginPath(); g.arc(r() * w, r() * h, 34 + r() * 8, r() * 3, 3 + r() * 3); g.stroke();
    }
  });
}

/** クラブの床。黒っぽいPタイル */
export function floorTexture() {
  return paint(512, 512, 11, (g, r, w, h) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 46 + r() * 14;
      g.fillStyle = `rgb(${v + 8},${v + 1},${v - 6})`; g.fillRect(i * w / 4, j * h / 4, w / 4, h / 4);
    }
    speckle(g, r, w, h, 9000, 3, 0.16);
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.strokeRect(i * w / 4, -2, 0.1, h + 4); g.strokeRect(-2, i * h / 4, w + 4, 0.1); }
  }, { repeat: [9, 9] });
}

/** 塗り壁のざらつきと薄いむら */
export function wallTexture(base) {
  return paint(512, 512, 13, (g, r, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 20 + r() * 70;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, r() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.04)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    speckle(g, r, w, h, 12000, 2, 0.1);
  }, { repeat: [6, 2.5] });
}

/** アルミのヘアライン（粗さに使う） */
export function brushedTexture() {
  return paint(512, 512, 17, (g, r, w, h) => {
    g.fillStyle = '#999'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const v = 90 + r() * 130;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1);
    }
  }, { color: false });
}

/** ウレタンや樹脂の細かい凹凸 */
export function grainTexture(repeat = [4, 2]) {
  return paint(256, 256, 19, (g, r, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    speckle(g, r, w, h, 9000, 2, 0.8);
  }, { color: false, repeat });
}

const soft = paint(128, 128, 1, (g) => {
  g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 18; g.shadowOffsetX = 200;
  g.fillStyle = '#000'; g.fillRect(-200 + 20, 20, 88, 88); // 影だけをcanvasに残す
});

/** 机に接しているあたりの、ぼんやりした影 */
export function contactShadow(w, d, opacity = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 128 / 92, d * 128 / 92),
    new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.raycast = () => {}; // つかむ対象にはしない
  return m;
}
