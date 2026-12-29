// ポータブルDVDの見た目。形は Blender のモデル（blender/build_dvd.py）、印字はここで描く
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import layout from './dvd-layout.json';

export { layout as dvdLayout };
const { W, D, H, lid, door, disc } = layout;
const S = 320; // 3Dの1あたりの画素数
const INK = '#d9dbe0';

const at = (u, w) => [u * W, w * D]; // 上面の印字の座標

function sheet(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  const g = cv.getContext('2d');
  g.scale(S, S); g.textBaseline = 'middle';
  const text = (s, x, y, size, { align = 'center', weight = 700, italic = false, color = INK } = {}) => {
    // 小さい寸法でも文字が潰れないように、100倍の大きさで指定して縮める
    g.save(); g.translate(x, y); g.scale(0.01, 0.01);
    g.fillStyle = color; g.textAlign = align;
    g.font = `${italic ? 'italic ' : ''}${weight} ${size * 100}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.fillText(s, 0, 0); g.restore();
  };
  draw(g, text);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** 操作部の印字 */
const topPrint = () => sheet(W, D, (g, text) => {
  const names = { source: 'SOURCE', monitor: 'MONITOR', card: 'CARD', menu: 'MENU', osd: 'OSD', cmskip: 'CM SKIP', prev: '⏮ / ⏪', next: '⏩ / ⏭' };
  for (const [id, [u, w]] of Object.entries(layout.keys)) {
    const [x, y] = at(u, w); text(names[id], x, y - 0.085, 0.052);
  }
  const [jx, jy] = at(layout.jog.u, layout.jog.w);
  const r = layout.jog.r + 0.085;
  text('▲', jx, jy - r, 0.055); text('▼', jx, jy + r, 0.055); text('◀', jx - r, jy, 0.055); text('▶', jx + r, jy, 0.055);
  for (const [id, [u, w]] of Object.entries(layout.transport)) {
    const [x, y] = at(u, w); text(id.toUpperCase(), x, y - 0.11, 0.055);
  }
  const [ox, oy] = at(0.038, 0.8); text('OPEN', ox, oy - 0.27, 0.055);
});

/** 蓋の印字。原点は蓋の中央 */
const doorPrint = (w, h) => sheet(w, h, (g, text) => {
  text('DVD', 0.22, h * 0.66, 0.15, { align: 'left', italic: true, weight: 800 });
  text('VIDEO', 0.22, h * 0.66 + 0.11, 0.05, { align: 'left' });
  text('SD', 0.65, h * 0.66 + 0.02, 0.14, { align: 'left', italic: true });
  text('DivX', 0.98, h * 0.66 + 0.02, 0.1, { align: 'left', italic: true });
  text('7" TFT Monitor Portable DVD Player', 0.18, h * 0.83, 0.075, { align: 'left', weight: 500 });
});

/** 液晶の下のスピーカー */
const lidPrint = () => sheet(W - 0.2, 0.42, (g) => {
  g.fillStyle = '#000';
  for (let y = 0.04; y < 0.4; y += 0.036) {
    for (let x = 0.08 + (Math.round(y / 0.036) % 2) * 0.018; x < W - 0.28; x += 0.036) {
      if (Math.abs(x - (W - 0.2) / 2) < 0.34) continue;
      g.beginPath(); g.arc(x, y, 0.0105, 0, 7); g.fill();
    }
  }
});

const frontPrint = () => sheet(W, H, (g, text) => {
  const x = (v) => W / 2 + v;
  text('POWER ON', x(-0.38), H * 0.3, 0.048); text('CHG', x(0.08), H * 0.3, 0.048);
  text('CARD SLOT', x(1.0), H * 0.82, 0.055);
});

const sidePrint = () => sheet(D, H, (g, text) => {
  const x = (w) => (1 - w) * D; // 右側面は手前が左に来る
  const names = { dc: 'DC IN', power: 'POWER', av: 'A/V', coax: 'COAXIAL', phones2: 'PHONES 2', phones1: 'PHONES 1' };
  for (const [id, name] of Object.entries(names)) text(name, x(layout.side[id]), H * 0.11, 0.042);
});

/** ディスク1枚（直径はトレイに合わせる）。原点は中心の下面 */
export function makeDisc(title, tint) {
  const r = disc.r, g = new THREE.Group();
  const ring = (inner, outer, color, y, metalness = 0.85, roughness = 0.22) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64), new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m);
  };
  ring(0.17, r, tint, 0.012, 0.6, 0.3);
  ring(0.07, 0.17, '#dfe5ee', 0.012, 0.3, 0.1);
  ring(r - 0.03, r, '#f2f4f8', 0.013);
  const print = sheet(r * 2, r * 2, (_, text) => {
    text(title, r, r * 0.55, 0.15, { color: '#1a1a22' });
    text('VJ素材 / DVD-R', r, r * 1.5, 0.085, { color: '#444' });
  });
  print.rotation.x = -Math.PI / 2; print.position.y = 0.0145; g.add(print);
  return g;
}

let loading;
/** 1台分のモデルを作る。ディスクは makeDisc で別に作る */
export async function loadDvd() {
  loading ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/dvd.glb`);
  const root = (await loading).scene.clone(true);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const part = (name) => {
    const o = root.getObjectByName(name);
    if (!o) throw new Error(`モデルに ${name} がありません。npm run model で作り直してください`);
    return o;
  };

  const top = topPrint();
  top.rotation.x = -Math.PI / 2; top.position.y = H + 0.0015; root.add(top);

  const doorW = (door.u1 - door.u0) * W, doorD = (door.w1 - door.w0) * D;
  const dp = doorPrint(doorW, doorD);
  dp.rotation.x = -Math.PI / 2; dp.position.set(0, 0.0365, doorD / 2); part('c_door').add(dp);

  const front = frontPrint();
  front.position.set(0, H / 2, D / 2 + 0.001); root.add(front);
  const side = sidePrint();
  side.rotation.y = Math.PI / 2; side.position.set(W / 2 + 0.001, H / 2, 0); root.add(side);

  const lidGroup = part('lid');
  lidGroup.rotation.x = lid.tilt;
  const grille = lidPrint();
  grille.position.set(0, 0.29, lid.t / 2 + 0.0135); lidGroup.add(grille);

  // モデルに付いているディスクは隠して、軸だけ残す
  const tray = part('disc');
  tray.visible = false;
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.5 }));
  spindle.position.copy(tray.position).y += 0.02;
  root.add(spindle);
  return { root, part, lid: lidGroup, trayAt: tray.position.clone() };
}
