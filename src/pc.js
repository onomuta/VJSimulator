// ノートPC、VJコンソール、ダウンスキャンコンバーターの見た目。形は blender/build_pc.py、印字はここ
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import layout from './pc-layout.json';

export { layout as pcLayout };
export const MM = 1 / 62.1;

/** mm単位で描く印字の板。上面に寝かせて置く */
function sheet(w, d, y, draw) {
  const S = 6; // 1mmあたりの画素
  const cv = document.createElement('canvas');
  cv.width = w * S; cv.height = d * S;
  const g = cv.getContext('2d');
  g.scale(S, S); g.textBaseline = 'middle';
  const text = (s, x, y2, size, { color = '#eef0f4', align = 'center', italic = false } = {}) => {
    g.fillStyle = color; g.textAlign = align;
    g.font = `${italic ? 'italic ' : ''}700 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.fillText(s, x, y2);
  };
  draw(g, text);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * MM, d * MM),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
  return m;
}

const consolePrint = () => {
  const c = layout.console;
  return sheet(c.w, c.d, c.h * MM + 0.0015, (g, text) => {
    const line = (color, width, ...p) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const fill = (color, ...p) => { g.fillStyle = color; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
    const tag = (s, x, y, w) => { fill('#eef0f4', x - w / 2, y - 2.6, x + w / 2, y - 2.6, x + w / 2, y + 2.6, x - w / 2, y + 2.6); text(s, x, y + 0.2, 3.6, { color: '#111' }); };
    const dots = (x, y, r) => { for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.6, 0, 7); g.fill(); } };

    // 赤と白の区切り線
    line('#e8313a', 2.2, 4, 58, 56, 54, 78, 44, 116, 44);
    line('#eef0f4', 1, 116, 44, 122, 62, 122, 118);
    line('#eef0f4', 1, 170, 118, 170, 72, 182, 45);
    line('#e8313a', 2.2, 182, 45, 240, 43, 268, 38, 282, 45, 380, 35);
    line('#e8313a', 2, 16, 87, 46, 86); line('#e8313a', 2, 252, 82, 274, 76);

    // 名前（独自のもの）
    fill('#e8313a', 62, 36, 72, 31, 72, 40, 62, 40); fill('#e8313a', 74, 34, 78, 32, 78, 40, 74, 40);
    text('pixel deck .console', 82, 36, 11.5, { italic: true, align: 'left' });
    text('PD-1', 196, 37, 5);
    text('A', 108, 52, 8.5); text('B', 188, 50, 8.5);
    text('for VJ', 145, 50, 4.5, { italic: true });

    // つまみの周りの目盛りと名前
    for (const [x, y] of Object.values(c.knobs)) dots(x, y, 12.5);
    text('TOTAL FADER', 28, 15, 3.4); text('CONTROL', 28, 19.5, 3.4);
    text('ASSIGNABLE', 30, 53, 3.4); text('CONTROL', 30, 57, 3.4);
    text('VISUAL PLUG-IN', 228, 16, 3.4, { align: 'right' }); text('CONTROL', 228, 20.5, 3.4, { align: 'right' });
    text('ASSIGNABLE', 260, 42, 3.4); text('CONTROL', 260, 46, 3.4);

    // ASSIGN の段
    fill('#eef0f4', 276, 16, 286, 8, 306, 8, 298, 12, 298, 16);
    fill('#eef0f4', 380, 6, 378, 16, 338, 16, 348, 12, 370, 6);
    text('A', 283, 13, 5.5, { color: '#111' }); text('B', 374, 11, 5.5, { color: '#111' }); text('ASSIGN', 326, 10, 4.6);
    line('#eef0f4', 0.6, 325, 15, 325, 40);
    for (const [s, id, w] of [['MAIN', 'as_a', 19], ['SUB1', 'as_a1', 12], ['SUB2', 'as_a2', 12], ['SUB2', 'as_b2', 12], ['SUB1', 'as_b1', 12], ['MAIN', 'as_b', 19]]) tag(s, c.buttons[id][0], 41.5, w);
    line('#e8313a', 1.6, 276, 18.5, 295, 18.5);
    tag('V-LINK', 372, 50, 18);
    for (const [s, id] of [['SUB1', 'a_sub1'], ['SUB2', 'a_sub2'], ['FD 1-3', 'a_fd'], ['TAP', 'b_tap'], ['SUB2', 'b_sub2'], ['SUB1', 'b_sub1']]) tag(s, c.buttons[id][0], c.buttons[id][1] + 12.5, 16);

    // スライダーの目盛り
    for (let i = -5; i <= 5; i++) for (const y of [59.5, 76.5]) line('#222', 0.5, c.slider.x + i * 5, y - (i % 5 ? 1.6 : 2.6), c.slider.x + i * 5, y + (i % 5 ? 1.6 : 2.6));
  });
};

/** ボタンの上面の文字。ボタンの子にするので、一緒に沈む */
const BUTTON_TEXT = {
  breakdown: '≫ BREAK DOWN', a_sync: 'BPM\nSYNC', b_sync: 'BPM\nSYNC', a_off: 'OFF', b_off: 'OFF',
  a_scratch: '◀◀ SCRATCH', b_scratch: '◀◀ SCRATCH', switch: '⇆ A/B SWITCH', enter: 'ENTER\n↵', prev: '<', next: '>',
};
function buttonLabel(id, textValue) {
  const [, , w, h] = layout.console.buttons[id];
  const S = 10, cv = document.createElement('canvas');
  cv.width = w * S; cv.height = h * S;
  const g = cv.getContext('2d');
  g.fillStyle = '#e4e7ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = textValue.split('\n');
  g.font = `700 ${4.3 * S}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  lines.forEach((l, i) => g.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * 5 * S, cv.width * 0.92));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * MM, h * MM), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.076;
  return m;
}

const convPrint = () => {
  const c = layout.conv;
  return sheet(c.w, c.d, c.h * MM + 0.012, (g, text) => {
    text('SCAN CONVERTER', c.w * 0.4, c.d * 0.5, 5.5, { color: '#fff' });
    text('PC → TV', c.w * 0.4, c.d * 0.6, 4.5, { color: '#fff', italic: true });
    text('VIDEO OUT', 4, c.d * 0.54, 3, { color: '#555', align: 'left' });
    text('RGB OUT', c.w / 2 + c.rgbout, 6, 3.6, { color: '#555' }); text('RGB IN', c.w / 2 + c.rgbin, 6, 3.6, { color: '#555' });
  });
};

/**
 * 本体の厚みを layout の h に合わせる。モデルが作り直し前の厚さでも同じ見た目になる
 * （作り直した後は倍率が1になって何もしない）。端子は形を保ったまま高さだけ移す
 */
function thinLaptop(laptop, lid) {
  laptop.updateWorldMatrix(true, true);
  const base = laptop.getObjectByName('pc_base');
  const k = (layout.laptop.h * MM) / new THREE.Box3().setFromObject(base).max.y;
  if (Math.abs(k - 1) < 0.02) return;
  for (const o of laptop.children) {
    o.position.y *= k;
    if (o !== lid && !/^pc_(vga|dc|usb)/.test(o.name)) o.scale.y *= k;
  }
}

export async function loadPc() {
  const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/pc.glb`);
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const find = (root, name) => {
    const o = root.getObjectByName(name);
    if (!o) throw new Error(`モデルに ${name} がありません。npm run model で作り直してください`);
    return o;
  };
  const laptop = find(scene, 'laptop'), lid = find(scene, 'pc_lid'), console_ = find(scene, 'console'), conv = find(scene, 'conv');
  // 呼ぶ側が3つを別の親に移すので、部品はそれぞれの下から探す
  const part = (name) => find([laptop, console_, conv].find((r) => r.getObjectByName(name)) ?? scene, name);
  lid.rotation.x = layout.laptop.tilt;
  thinLaptop(laptop, lid);
  console_.add(consolePrint());
  for (const [id, value] of Object.entries(BUTTON_TEXT)) find(console_, `cs_${id}`).add(buttonLabel(id, value));
  conv.add(convPrint());
  return { laptop, lid, console: console_, conv, part };
}
