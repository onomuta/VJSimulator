// DVDバインダー。閉じた表紙を開き、ページをめくってディスクを選ぶ
import * as THREE from 'three';

export const PER_SPREAD = 4; // 見開きで4枚（左右のページに2枚ずつ）
const PAGE_W = 2.25, DEPTH = 4.5, T = 0.06;
/** 閉じたときの大きさ（机の上で場所を取る分） */
export const CLOSED = { w: PAGE_W + 0.07, d: DEPTH };
const CLOSED_X = (PAGE_W - 0.07) / 2; // 背の端から表紙の端までの真ん中

/** 見開きの中の位置。左上、左下、右上、右下の順 */
const slot = (i) => ({ x: i % PER_SPREAD < 2 ? -1.1 : 1.1, z: i % 2 ? 1.08 : -1.08 });

function board(w, d, color, { x = 0, y = 0, z = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, T, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  return m;
}
function label(text, w, h, { color = '#e8ecf5', bg = null, size = 0.5 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = Math.round(512 * h / w);
  const g = cv.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${cv.height * size}px "Helvetica Neue", "Hiragino Kaku Gothic ProN", sans-serif`;
  g.fillText(text, cv.width / 2, cv.height / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: !bg }));
}
const flat = (m, x, y, z) => { m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };

/** 見開き1面分のポケット */
function pockets(sides) {
  const g = new THREE.Group();
  for (let i = 0; i < PER_SPREAD; i++) {
    const { x, z } = slot(i);
    if (!sides.includes(Math.sign(x))) continue;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.01, 48), new THREE.MeshStandardMaterial({ color: '#3a4a70', roughness: 0.6, side: THREE.DoubleSide }));
    g.add(flat(ring, x, 0.004, z));
  }
  return g;
}

export function createBinder(total) {
  const spreads = Math.ceil(total / PER_SPREAD);
  const root = new THREE.Group(); // 机の上の置き場所
  const body = new THREE.Group(); // 本体。開くと持ち上げる
  root.add(body);
  // 中身は背が原点。閉じているときは全体が置き場所の中央に来るようにずらす
  const inner = new THREE.Group(); inner.position.x = -CLOSED_X;
  body.add(inner);
  const state = { open: false, spread: 0 };
  let swing = 0, flip = null; // swing: 表紙の開き具合 0..1

  const right = new THREE.Group();
  right.add(board(PAGE_W, DEPTH, '#1f2a44', { x: PAGE_W / 2 }));
  const rightPockets = pockets([1]); rightPockets.position.y = T / 2; right.add(rightPockets);
  inner.add(right);

  // 左の表紙。背の位置を軸にして、閉じると右側にかぶさる
  const cover = new THREE.Group();
  cover.position.y = T;
  cover.add(board(PAGE_W, DEPTH, '#1f2a44', { x: -PAGE_W / 2 }));
  const leftPockets = pockets([-1]); leftPockets.position.y = T / 2; cover.add(leftPockets);
  const title = label('VJ素材　DVD', 1.9, 0.5, { color: '#1a1a22', bg: '#e9e4d4', size: 0.45 });
  title.geometry.rotateZ(Math.PI); title.rotation.x = Math.PI / 2; title.position.set(-PAGE_W / 2, -T / 2 - 0.003, 0);
  cover.add(title);
  inner.add(cover);
  inner.add(board(0.14, DEPTH + 0.02, '#111726', { y: T / 2 }));

  // めくる途中の1枚
  const leaf = new THREE.Group();
  leaf.position.y = T * 1.6;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W - 0.1, DEPTH - 0.1), new THREE.MeshStandardMaterial({ color: '#2a3657', roughness: 0.7, side: THREE.DoubleSide }));
  leaf.add(flat(sheet, PAGE_W / 2, 0, 0));
  leaf.visible = false;
  inner.add(leaf);

  // ページの下の見出し（開いているときだけ）
  const tab = (text, x) => {
    const m = label(text, 1.25, 0.42, { bg: '#e9e4d4', color: '#1a1a22' });
    flat(m, x, 0.05, DEPTH / 2 + 0.3);
    inner.add(m); return m;
  };
  const prev = tab('◀ 前', -1.55), close = tab('閉じる', 0), next = tab('次 ▶', 1.55);

  const turn = (step) => {
    const to = state.spread + step;
    if (flip || to < 0 || to >= spreads) return false;
    flip = { to, from: step > 0 ? 0 : 1, t: 0 };
    return true;
  };
  const hits = (ray, o) => ray.intersectObject(o, true).length > 0;

  return {
    root, body, state,
    /** ポケット i の位置（バインダーの中の座標） */
    pocket: (i) => { const { x, z } = slot(i); return new THREE.Vector3(x + inner.position.x, T * 1.6, z); },
    /** ポケット i がいま見えているか */
    shows: (i) => state.open && swing > 0.98 && !flip && Math.floor(i / PER_SPREAD) === state.spread,
    /** 指している所で起きること。なければ null */
    action(ray) {
      if (!state.open) return hits(ray, right) || hits(ray, cover) ? { tip: 'DVDバインダー（開く）', run: () => { state.open = true; } } : null;
      if (hits(ray, close)) return { tip: '閉じる', run: () => { state.open = false; } };
      if (hits(ray, prev)) return { tip: '前のページ', run: () => turn(-1) };
      if (hits(ray, next)) return { tip: '次のページ', run: () => turn(1) };
      return null;
    },
    update(dt) {
      swing = THREE.MathUtils.clamp(swing + (state.open ? dt : -dt) / 0.45, 0, 1);
      cover.rotation.z = -Math.PI * (1 - swing);
      inner.position.x = -CLOSED_X * (1 - swing);
      const ready = state.open && swing > 0.98;
      prev.visible = ready && state.spread > 0;
      next.visible = ready && state.spread < spreads - 1;
      close.visible = ready;
      leftPockets.visible = rightPockets.visible = true;
      if (!flip) { leaf.visible = false; return; }
      flip.t = Math.min(1, flip.t + dt / 0.35);
      leaf.visible = true;
      leaf.rotation.z = Math.PI * (flip.from ? 1 - flip.t : flip.t);
      if (flip.t === 1) { state.spread = flip.to; flip = null; leaf.visible = false; }
    },
  };
}
