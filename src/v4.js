// V-4の見た目。形は Blender のモデル（blender/build_v4.py）、印字はここで描く
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import layout from './v4-layout.json';

export const { K, KY, top: TOP } = layout;
export const [CX, CY] = layout.center;
export const X = (px) => (px - CX) * K;
export const Z = (py) => (py - CY) * KY;
export { layout };

const [BX0, BY0, BX1] = layout.body;
export const BACK_Z = Z(BY0); // 背面の位置（ミキサーの中の座標）
const HALF_W = (BX1 - BX0) * K / 2, BODY_CX = X((BX0 + BX1) / 2);

/** 背面写真の座標を、ミキサーの中の座標にする */
export function rearPoint(u, v, out = 0) {
  const { u: [u0, u1], v: [v0, v1], top, bottom } = layout.rearFace;
  return new THREE.Vector3(BODY_CX + HALF_W - (u - u0) / (u1 - u0) * HALF_W * 2, top - (v - v0) / (v1 - v0) * (top - bottom), BACK_Z - out);
}

/** 背面の印字 */
function drawRear() {
  const { u: [u0, u1], v: [v0, v1] } = layout.rearFace;
  const cv = document.createElement('canvas');
  cv.width = (u1 - u0) * 2; cv.height = (v1 - v0) * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2); g.translate(-u0, -v0);
  g.fillStyle = g.strokeStyle = '#1c1d22'; g.textBaseline = 'middle'; g.lineWidth = 2;
  const text = (s, x, y, size, { align = 'center', weight = 600, italic = false } = {}) => {
    g.textAlign = align; g.font = `${italic ? 'italic ' : ''}${weight} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.fillText(s, x, y);
  };
  const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  g.fillStyle = '#2d3763';
  text('4-CHANNEL VIDEO MIXER', 285, 462, 30, { weight: 800, italic: true });
  g.fillStyle = '#1c1d22';
  text('OUT/', 625, 485, 17); text('THRU', 622, 501, 17); text('MIDI', 744, 485, 18); text('IN', 848, 485, 18);
  line(703, 485, 720, 485); line(769, 485, 786, 485);
  text('OUTPUT', 928, 471, 16); text('S-VIDEO', 928, 487, 14);
  text('INPUT', 1057, 471, 16); text('S-VIDEO', 1057, 487, 14); line(993, 471, 1025, 471); line(1089, 471, 1121, 471);
  text('2', 1018, 503, 17); text('1', 1090, 503, 17);
  for (const x of [926, 1018, 1088]) text('▼', x, 517, 11);
  text('POWER', 203, 580, 17); text('⊕─C─⊖', 305, 580, 14);
  text('USE PSB-1U', 308, 660, 13); text('ADAPTOR ONLY', 310, 674, 13);
  text('MODEL V-4', 60, 680, 13, { align: 'left' }); text('MADE FOR VJ', 60, 706, 11, { align: 'left' });
  text('⏚', 285, 700, 22);
  return cv;
}

const S = 8; // 写真の1pxを何pxで描くか

/** 上面の印字を1枚の絵にする */
function drawPrint() {
  const [x0, y0, x1, y1] = layout.body;
  const cv = document.createElement('canvas');
  cv.width = (x1 - x0) * S; cv.height = (y1 - y0) * S;
  const g = cv.getContext('2d');
  g.scale(S, S); g.translate(-x0, -y0);

  const INK = '#1c1d22', WHITE = '#f4f4f0', BAND = '#5b5e66';
  const text = (s, px, py, size, { color = INK, align = 'center', italic = false, weight = 700, max } = {}) => {
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.font = `${italic ? 'italic ' : ''}${weight} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.fillText(s, px, py, max);
  };
  const line = (pts, color = INK, width = 0.7, dash = []) => {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke(); g.setLineDash([]);
  };
  const panel = (px0, py0, px1, py1, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(px0, py0, px1 - px0, py1 - py0, r); g.fill(); };

  // 濃い帯。上の操作部から中央を下りて TRANSITION で広がる
  panel(26, 33, 288, 101, 5, BAND);
  panel(132, 96, 182, 160, 3, BAND);
  panel(116, 152, 201, 190, 6, BAND);
  line([[28, 93], [286, 93]], '#8d9099', 0.5);

  // 端子まわり
  text('1-INPUT-2  S-VIDEO', 70, 7, 3.8);
  for (let i = 0; i < 4; i++) text(String(i + 1), 36 + i * 16, 29, 5);
  text('INPUT', 98, 21, 4.4);
  text('OUTPUT', 112, 5.5, 4.2); text('S-VIDEO', 112, 30, 4);
  text('IN ─ MIDI ─ OUT/THRU', 146, 6, 3.8); panel(131, 26.5, 162, 32, 1, INK); text('V-LINK', 146.5, 29.3, 4, { color: WHITE, italic: true });
  text('DC IN', 186, 29, 4.6); text('▲', 214, 7, 3.5); text('POWER ON', 214, 11.5, 4);
  text('PREVIEW OUT', 236, 28, 3.8); text('(ON SCREEN MENU)', 236, 31.8, 2.8);
  line([[253, 27], [253, 29.5], [284, 29.5], [284, 27]]); text('OUTPUT', 268.5, 32, 4.4);

  // プレビュー出力の選択
  text('PREVIEW OUT SELECT', 148, 38.5, 4.6, { color: WHITE });
  line([[99, 41], [197, 41]], WHITE, 0.5);
  ['1', '2', '3', '4'].forEach((s, i) => text(s, 106 + i * 21, 60, 5, { color: WHITE }));
  text('OUTPUT', 190, 60, 4.4, { color: WHITE });

  // メニュー
  [['MENU', 42], ['▲', 61], ['▼', 79], ['ENTER', 98]].forEach(([s, px]) => text(s, px, 70, 4.6, { color: WHITE }));
  line([[32, 92], [32, 65]], '#8d9099', 0.5);

  // BPM、TAP、出力フェード
  text('BPM', 150, 68, 4.6, { color: WHITE });
  text('TAP', 214, 62, 5.4, { color: WHITE }); text('(BPM SYNC)', 214, 93, 4, { color: WHITE });
  text('BLACK', 243, 54, 3.8, { color: WHITE }); text('WHITE', 281, 54, 3.8, { color: WHITE });
  text('◎', 244, 86, 5, { color: WHITE }); text('OUTPUT FADE', 263, 93, 4, { color: WHITE });
  g.strokeStyle = WHITE; g.lineWidth = 0.6; g.beginPath(); g.arc(262, 70, 17, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
  for (let i = 0; i <= 8; i++) { // つまみの目盛り
    const a = Math.PI * (0.75 + i * 0.1875);
    line([[262 + 17 * Math.cos(a), 70 + 17 * Math.sin(a)], [262 + 19.5 * Math.cos(a), 70 + 19.5 * Math.sin(a)]], WHITE, 0.5);
  }

  // 入力の選択
  for (const [bus, x] of [['A', 45], ['B', 201]]) {
    g.fillStyle = INK; g.beginPath(); // 斜めの見出し板
    g.moveTo(x + 2, 104); g.lineTo(x + 64, 104); g.lineTo(x + 68, 113); g.lineTo(x - 2, 113); g.closePath(); g.fill();
    text('INPUT SELECT', x + 33, 108.6, 5.4, { color: WHITE, italic: true });
    for (let i = 0; i < 4; i++) text(String(i + 1), x + i * 22, 118.5, 5.2);
    line([[x - 13, 146], [x + 79, 146]], '#8b8e95', 0.6);
  }

  // 中央
  g.save(); g.translate(141, 111); g.rotate(-Math.PI / 2); // つまみに隠れないように縦書き
  text('BPM/CONTROL', 0, 0, 3.8, { color: WHITE, italic: true }); g.restore();
  text('MEMORY', 157, 129.5, 4.2, { color: WHITE });
  ['1', '2', '3', '4', '5', '6', '7', '8'].forEach((s, i) => {
    const a = Math.PI * (0.75 + i * 1.5 / 7);
    text(s, 157 + 14.5 * Math.cos(a), 146 + 14.5 * Math.sin(a), 3.6, { color: WHITE });
  });
  text('TRANSITION', 154, 159, 5, { color: WHITE, italic: true });
  text('1 MIX', 129, 184, 4.2, { color: WHITE }); text('2 WIPE', 148, 184, 4.2, { color: WHITE }); text('3 EFX', 167, 184, 4.2, { color: WHITE });
  text('BPM', 190, 156, 3.8, { color: WHITE }); text('SYNC', 190, 160.5, 3.8, { color: WHITE });

  // エフェクト
  const fx = { A: ['STROBE', 'NEGATIVE', 'COLORIZE', 'MULTI'], B: ['MIRROR', 'CHROMA KEY', 'LUMINANCE KEY', 'P in P'] };
  for (const [bus, bx] of [['A', 39], ['B', 275]]) {
    const a = bus === 'A';
    const [x0e, x1e] = a ? [28, 114] : [200, 286];
    line([[x0e, 149], [x1e, 149], [x1e, 228], [x0e, 228], [x0e, 149]], '#62656d', 0.6, [2.2, 1.6]);
    panel(a ? 40 : 232, 150, a ? 82 : 274, 159, 1, INK);
    text('EFFECTS', a ? 61 : 253, 154.7, 5.2, { color: WHITE, italic: true });
    fx[bus].forEach((name, i) => {
      const py = 167 + i * 17, near = a ? bx + 10 : bx - 10, align = a ? 'left' : 'right';
      text(String(i + 1), near, py, 6.4, { align });
      const tx = a ? near + 6 : near - 6;
      if (name === 'CHROMA KEY' || name === 'LUMINANCE KEY') {
        const [first] = name.split(' ');
        text(first, tx, py - 2.4, 4, { align, max: 36 }); text('KEY', tx, py + 2.6, 4, { align });
      } else text(name, tx, py, 4.2, { align, max: 36 });
    });
    text('CONTROL', a ? 98 : 217, 168.5, 4.2);
  }

  // TRANSFORMER と A/B
  for (const [px, letter, lx, mark] of [[62, 'A', 39, '|◀'], [252, 'B', 275, '▶|']]) {
    text(mark, px, 233, 5.5);
    text(letter, lx, 272, 17, { italic: true, weight: 400 });
    text('TRANSFORMER', px + 2, 280, 4.2, { italic: true });
  }

  // 映像フェーダーのまわり
  text('▶', 93, 244, 5); text('◀', 221, 244, 5); text('A', 101, 236, 5); text('B', 213, 236, 5);

  text('V-4', 250, 297, 19, { italic: true, weight: 800 });
  text('4-CHANNEL VIDEO MIXER', 243, 312, 5.6, { italic: true, max: 82 });
  line([[196, 318], [286, 318]], INK, 0.6);
  return cv;
}

/** モデルを読み込んで印字を貼る。parts(id) で動く部品を取り出す */
export async function loadV4() {
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/v4.glb`);
  const root = gltf.scene;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const tex = new THREE.CanvasTexture(drawPrint());
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const [x0, y0, x1, y1] = layout.body;
  const print = new THREE.Mesh(
    new THREE.PlaneGeometry((x1 - x0) * K, (y1 - y0) * KY),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  print.rotation.x = -Math.PI / 2;
  print.position.set(X((x0 + x1) / 2), TOP + 0.0015, Z((y0 + y1) / 2));
  print.receiveShadow = true;
  const deck = root.getObjectByName('deck'); // 傾いた上面
  deck.add(print);

  const rearTex = new THREE.CanvasTexture(drawRear());
  rearTex.colorSpace = THREE.SRGBColorSpace; rearTex.anisotropy = 16;
  const { top, bottom } = layout.rearFace;
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF_W * 2, top - bottom),
    new THREE.MeshStandardMaterial({ map: rearTex, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  back.rotation.y = Math.PI;
  back.position.set(BODY_CX, (top + bottom) / 2, BACK_Z - 0.0015);
  root.add(back);

  const parts = (id) => {
    const o = root.getObjectByName(id);
    if (!o) throw new Error(`モデルに ${id} がありません。npm run model で作り直してください`);
    return o;
  };
  if (!root.getObjectByName('tbar_neck')) detailTbar(parts('c_tbar'));
  return { root, deck, parts };
}

/**
 * Tバーを実機の形にする。blender/build_v4.py の fader() と同じ寸法で、
 * モデルを作り直した後（tbar_neck がある）は何もしない。原点は支点、上が +y
 */
function detailTbar(stem) {
  const reach = layout.fader.lever, half = 0.36, r = 0.1, thick = 0.07;
  const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const grey = std('#3b3c41', 0.55), black = std('#141518', 0.45), hole = std('#08090a', 0.7);
  const add = (name, geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.name = name; m.castShadow = m.receiveShadow = true; stem.add(m); return m;
  };
  const lathe = (profile) => new THREE.LatheGeometry([[0, profile[0][1]], ...profile, [0, profile.at(-1)[1]]].map(([r, y]) => new THREE.Vector2(r, y)), 32);

  stem.clear();
  // 首: 握りの側で広く、スリットの側で細くなる薄い板（動く向きには薄い）
  const shape = new THREE.Shape([[-0.07, 0.6], [0.07, 0.6], [0.085, reach - 0.27], [0.2, reach - 0.05], [-0.2, reach - 0.05], [-0.085, reach - 0.27]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const neck = new THREE.ExtrudeGeometry(shape, { depth: thick - 0.024, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2 });
  neck.translate(0, 0, -(thick - 0.024) / 2).rotateY(Math.PI / 2);
  stem.geometry = neck;
  stem.material = grey;
  stem.name = 'c_tbar';
  add('tbar_neck', new THREE.BoxGeometry(0.15, 0.02, 0.22), black).position.y = 0.695; // カバーの上を滑る板

  // 握り: 丸棒。両端は面取りして、中央がくぼむ
  const grip = lathe([[0.046, -half + 0.045], [0.052, -half], [r - 0.022, -half], [r, -half + 0.024], [r, half - 0.024], [r - 0.022, half], [0.052, half], [0.046, half - 0.045]]);
  grip.rotateX(Math.PI / 2);
  add('tbar_grip', grip, grey).position.y = reach;
  for (const s of [-1, 1]) add('tbar_hole', new THREE.CircleGeometry(0.047, 24).rotateY(s < 0 ? Math.PI : 0), hole).position.set(0, reach, s * (half - 0.043));
}
