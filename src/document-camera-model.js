// 書画カメラと、並べる小物の3D。原点は台の中央、机の天板の高さ。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MM } from './pc.js';
import { KINDS, STAGE, BACKGROUNDS } from './document-camera.js';

export const SURFACE = 0.42; // 台の上面の高さ（世界の単位）

const std = (color, roughness = 0.55, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** 小物の部品1つを、厚みのある形にする */
function partGeometry(part) {
  let geo;
  if (part.type === 'disc') geo = new THREE.CylinderGeometry(part.r * MM, part.r * MM, part.h * MM, 20).translate(part.x * MM, (part.h / 2) * MM, part.y * MM);
  else if (part.type === 'line') {
    const path = new THREE.CurvePath();
    const at = ([x, y]) => new THREE.Vector3(x * MM, (part.h / 2) * MM, y * MM);
    for (let i = 1; i < part.pts.length; i++) path.add(new THREE.LineCurve3(at(part.pts[i - 1]), at(part.pts[i])));
    geo = new THREE.TubeGeometry(path, part.pts.length * 8, (part.width / 2) * MM, 6);
  } else {
    // 絵の y（手前）は3Dの +z。押し出してから倒すので、ここでは向きを逆にする
    const shape = new THREE.Shape();
    if (part.type === 'poly') shape.setFromPoints(part.pts.map(([x, y]) => new THREE.Vector2(x * MM, -y * MM)));
    else {
      shape.absarc(part.x * MM, -part.y * MM, part.r * MM, 0, Math.PI * 2);
      const hole = new THREE.Path(); hole.absarc(part.x * MM, -part.y * MM, part.hole * MM, 0, Math.PI * 2, true); shape.holes.push(hole);
    }
    geo = new THREE.ExtrudeGeometry(shape, { depth: part.h * MM, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2);
  }
  geo.translate(0, part.z * MM, 0);
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(part.color), n = flat.attributes.position.count;
  flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  flat.clearGroups();
  return flat;
}

export function buildDocumentCamera(stage) {
  const root = new THREE.Group(), body = new THREE.Group(), things = new THREE.Group();
  root.add(body, things);
  const add = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const box = (p, w, h, d, mat, x, y, z, r = 0.04) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), mat, x, y, z);
  const cyl = (p, r, h, mat, x, y, z) => add(p, new THREE.CylinderGeometry(r, r, h, 32), mat, x, y, z);

  const shell = std('#d9d6cc', 0.45), dark = std('#2b2d33', 0.5, 0.3), black = std('#0e0f12', 0.4), chrome = std('#dfe3e8', 0.2, 0.9);
  // 台。奥に端子、手前に操作ボタン
  box(body, 340 * MM, SURFACE - 0.02, 300 * MM, shell, 0, (SURFACE - 0.02) / 2, 15 * MM, 0.1);
  const board = add(body, new THREE.PlaneGeometry(STAGE.w * MM, STAGE.d * MM).rotateX(-Math.PI / 2), std('#d4d7d2', 0.85), 0, SURFACE - 0.008, 0);
  board.castShadow = false;
  // 支柱と腕、カメラの頭
  const post = { x: -150 * MM, z: -128 * MM }, head = { y: 330 * MM, z: 0 };
  cyl(body, 14 * MM, 340 * MM, chrome, post.x, SURFACE + 170 * MM, post.z);
  cyl(body, 22 * MM, 40 * MM, dark, post.x, SURFACE + 20 * MM, post.z);
  const reach = new THREE.Vector3(-post.x, 0, head.z - post.z);
  const arm = box(body, 26 * MM, 18 * MM, reach.length(), shell, post.x + reach.x / 2, SURFACE + 340 * MM, post.z + reach.z / 2);
  arm.rotation.y = Math.atan2(reach.x, reach.z);
  box(body, 70 * MM, 45 * MM, 80 * MM, shell, 0, SURFACE + head.y, head.z, 0.12);
  cyl(body, 24 * MM, 22 * MM, black, 0, SURFACE + head.y - 30 * MM, head.z);
  cyl(body, 13 * MM, 2 * MM, std('#27406a', 0.08, 0.7), 0, SURFACE + head.y - 42 * MM, head.z);
  // 両脇のランプ
  const lampMat = new THREE.MeshBasicMaterial({ color: '#3a3a36', toneMapped: false });
  for (const s of [-1, 1]) {
    cyl(body, 5 * MM, 150 * MM, dark, s * 162 * MM, SURFACE + 75 * MM, -100 * MM);
    const hood = box(body, 34 * MM, 22 * MM, 120 * MM, dark, s * 162 * MM, SURFACE + 155 * MM, -55 * MM, 0.1);
    hood.rotation.x = 0.15;
    box(hood, 24 * MM, 2 * MM, 104 * MM, lampMat, 0, -12 * MM, 0).castShadow = false;
  }
  // 手前の操作部
  const front = 141 * MM;
  const key = (x, color) => box(body, 34 * MM, 6 * MM, 18 * MM, std(color, 0.4), x * MM, SURFACE + 2 * MM, front, 0.02);
  const keys = { bg: key(-60, '#3a5fe0'), scatter: key(0, '#f2c500'), tidy: key(60, '#8b8e96') };
  const knob = new THREE.Group(); knob.position.set(125 * MM, SURFACE, front); body.add(knob);
  cyl(knob, 13 * MM, 14 * MM, black, 0, 7 * MM, 0);
  box(knob, 3 * MM, 1 * MM, 11 * MM, chrome, 0, 14.5 * MM, -6 * MM);

  // 小物の置き場（浅い箱）
  const tray = std('#8d6b45', 0.75);
  box(body, 150 * MM, 0.1, 240 * MM, std('#4b4038', 0.95), 238 * MM, SURFACE - 0.06, 0);
  for (const x of [163, 313]) box(body, 6 * MM, 0.22, 240 * MM, tray, x * MM, SURFACE - 0.04, 0);
  for (const z of [-121, 121]) box(body, 156 * MM, 0.22, 6 * MM, tray, 238 * MM, SURFACE - 0.04, z * MM);
  for (const x of [170, 306]) for (const z of [-110, 110]) cyl(body, 0.05, SURFACE - 0.1, dark, x * MM, (SURFACE - 0.1) / 2, z * MM);

  // 小物。1つを1回の描画にまとめる
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.08 });
  const shapes = new Map();
  const meshes = new Map(stage.items.map((it) => {
    const id = `${it.kind}${it.color}`;
    if (!shapes.has(id)) shapes.set(id, mergeGeometries(KINDS[it.kind].parts(it.color).map(partGeometry)));
    const m = add(things, shapes.get(id), mat, 0, 0, 0);
    m.castShadow = it.kind !== 'bead';
    return [it.id, m];
  }));

  /** 小物の位置と下敷きを、台の状態に合わせる */
  function update(heights) {
    board.material.color.set(BACKGROUNDS[stage.bg].color);
    for (const it of stage.items) {
      const m = meshes.get(it.id);
      m.position.set(it.x * MM, SURFACE + heights.get(it.id) * MM, it.y * MM);
      m.rotation.y = -it.angle;
    }
  }
  return { root, body, keys, knob, lampMat, update };
}
