// 3D版の配線の試作。配線の意味は signal.js が持つ。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadV4, layout, rearPoint, BACK_Z, X, Z, K, TOP } from './v4.js';
import { loadDvd, makeDisc, dvdLayout } from './dvd.js';
import { DISCS, DECKS, POCKETS, createShelf, discAt, moveDisc, returnDisc } from './discs.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import monLayout from './monitor-layout.json';
import { createBinder, CLOSED as BINDER_CLOSED } from './binder.js';
import { loadPc, pcLayout, MM } from './pc.js';
import { bounds, overlaps, keepOn } from './placement.js';
import { woodTexture, floorTexture, wallTexture, brushedTexture, grainTexture, contactShadow } from './textures.js';
import { addWear } from './wear.js';
import * as kpx from './entrancer.js';
import * as doc from './document-camera.js';
import { thumbnail } from './thumbnails.js';
import { buildCdj, buildDjm } from './dj-booth-model.js';
import { buildTx1152, buildSub } from './speaker-model.js';
import { buildVsp4, VSP, JACK_X, JACK_Y } from './vsp4-model.js';
import { EXAMPLES } from './examples.js';
import { heineken, redbull, oolongHigh, gaffaTape, yojoTape, HOLE } from './props.js';
import * as p10x from './p10.js';
import * as dvjx from './dvj.js';
import { buildP10, SIZE as P10_SIZE } from './p10-model.js';
import { buildDvj, SIZE as DVJ_SIZE, JOG, SLIDER } from './dvj-model.js';
import { buildDocumentCamera, SURFACE as OC_SURFACE } from './document-camera-model.js';
import { buildEntrancer, SIZE as KP_SIZE } from './entrancer-model.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSoft, act, update as updateSoft, renderOutput, drawScreen, hitAt, CLIPS, SCREEN, OUT } from './vjsoft.js';
import { converting, consoleReady, canPlug, peer, isPowered, source } from './signal.js';
import { createMixer, toggleEffect, pressWipe, tap as tapTempo, beatAt, WIPES, EFFECTS } from './mixer.js';

// 指で触る端末（iPhoneなど）。つかむ範囲を広げ、キーのかわりのボタンを出す
const touchy = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // 毎フレーム描くと重いので、動きがあるときだけ
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 600);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 3;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.47;

// ---------- 映像（仮の素材） ----------
const W = 320, H = 240;
const makeCanvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
const videoTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
const dvdCv = [makeCanvas(), makeCanvas()];
const deckState = ['play', 'play', 'play', 'play']; // open / loading / nodisc / play / pause / stop。3・4つ目は DVJ-1000
const frozen = [0, 0], closedAt = [0, 0, 0, 0];
const shelf = createShelf();
const LOADING = 2.2; // 蓋を閉めてから映るまでの秒数
const program = makeCanvas(), preview = makeCanvas();
const lastProgram = makeCanvas(), lastPreview = makeCanvas(); // ループ接続は1フレーム前を使う
const loopProgram = makeCanvas(), loopPreview = makeCanvas(), noise = makeCanvas(), blank = makeCanvas();
const projectorCv = makeCanvas(), monitorCv = makeCanvas();
// ノートPC
const soft = createSoft();
const pcCv = { A: makeCanvas(), B: makeCanvas(), out: makeCanvas() }, convCv = makeCanvas();
const pcScreen = Object.assign(document.createElement('canvas'), { width: SCREEN.w, height: SCREEN.h });
const thumbs = CLIPS.map(() => makeCanvas());
let thumbsAt = -1;
let night = false, now = 0, mixerSwitch = true, kpSwitch = true;
const kp = kpx.createEntrancer(), kpVideo = kpx.createVideo(kp, makeCanvas);
const ocStage = doc.createStage(), ocCv = makeCanvas();
const p10 = p10x.createP10(), p10Cv = makeCanvas();
// DVJ-1000 は2台。deck は、ディスクの入る場所の番号
const dvjs = [1, 2].map((n) => ({ n, id: `dvj${n}`, name: `DVJ-1000 ${n}`, deck: n + 1, dvj: dvjx.createDvj(), cv: makeCanvas(), on: true }));
let p10Switch = true;
const SWITCH = { vsp: () => vspOn, mixer: () => mixerSwitch, kp: () => kpSwitch, p10: () => p10Switch, dvj1: () => dvjs[0].on, dvj2: () => dvjs[1].on };
const powered = (device) => isPowered(cables, ports, device) && (SWITCH[device]?.() ?? true);
const vm = createMixer(W, H), ms = vm.state;
const ctx = (cv) => cv.getContext('2d');
const fill = (cv, color) => { const g = ctx(cv); g.fillStyle = color; g.fillRect(0, 0, W, H); return g; };
fill(blank, '#000');

function drawDisc(n, t) {
  const cv = dvdCv[n];
  if (deckState[n] === 'loading' && t - closedAt[n] > LOADING) deckState[n] = 'play';
  const state = deckState[n];
  const message = { open: 'OPEN', loading: '読み込み中…', nodisc: 'ディスクがありません' }[state];
  if (message) { const g = fill(cv, '#000'); g.fillStyle = '#fff'; g.font = 'bold 22px monospace'; g.fillText(message, 20, 40); return; }
  if (state === 'stop') { // 停止中はスクリーンセーバー
    const g = fill(cv, '#000');
    const bounce = (v, max) => Math.abs((v % (max * 2)) - max);
    g.fillStyle = `hsl(${Math.floor(t / 2) * 70},90%,60%)`; g.font = 'italic bold 40px sans-serif';
    g.fillText('DVD', bounce(t * 57 + n * 90, W - 90), 36 + bounce(t * 41, H - 44));
    return;
  }
  if (state === 'pause') t = frozen[n]; else frozen[n] = t;
  const g = ctx(cv);
  g.save(); discAt(shelf, DECKS[n]).draw(g, t); g.restore();
  if (state === 'pause') { g.fillStyle = '#fff'; g.font = 'bold 22px monospace'; g.fillText('❚❚ PAUSE', 16, 30); }
}

// 少し縮めて回すと、フィードバックが奥へ続く絵になる
function shrink(to, from) {
  const g = fill(to, '#000');
  g.save(); g.translate(W / 2, H / 2); g.rotate(0.04); g.scale(0.92, 0.92); g.drawImage(from, -W / 2, -H / 2); g.restore();
}

/** 入力端子に届いている絵。何も届いていなければ null */
function signalAt(inputId, forMixer) {
  const out = source(cables, ports, inputId);
  if (!out) return null;
  if (out.role === 'phones') return noise;
  // 分配器は入力をそのまま出す。自分の出力を入力へ戻したときは何も出ない
  if (out.device === 'vsp') return powered('vsp') && source(cables, ports, 'vsp.in')?.device !== 'vsp' ? signalAt('vsp.in', forMixer) : null;
  if (out.device === 'conv') return converting(cables, ports) ? convCv : null;
  if (out.device === 'laptop') return null;
  if (out.device === 'dvd1') return dvdCv[0];
  if (out.device === 'dvd2') return dvdCv[1];
  if (out.device === 'kp') return powered('kp') ? kpVideo.canvas : null;
  if (out.device === 'oc') return powered('oc') ? ocCv : null;
  if (out.device === 'p10') return powered('p10') ? p10Cv : null;
  const player = dvjs.find((u) => u.id === out.device);
  if (player) return powered(player.id) ? player.cv : null;
  if (!powered('mixer')) return null;
  if (out.id === 'mixer.preview') return forMixer ? loopPreview : preview;
  return forMixer ? loopProgram : program;
}

function drawDisplay(cv, device, inputId) {
  if (!powered(device)) {
    fill(cv, device.startsWith('projector') ? (night ? '#141416' : '#cbcbc6') : '#0b0d0c');
    return;
  }
  const sig = signalAt(inputId, false);
  if (sig) ctx(cv).drawImage(sig, 0, 0);
  else {
    const g = fill(cv, '#1b2fbf'); g.fillStyle = '#fff'; g.font = 'bold 20px monospace';
    g.fillText('ビデオ 1', 20, 36); g.fillText('信号なし', 110, 130);
  }
  const g = ctx(cv); g.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
}

function drawPc(t) {
  const g = pcScreen.getContext('2d');
  if (!powered('laptop')) { g.fillStyle = '#05060a'; g.fillRect(0, 0, SCREEN.w, SCREEN.h); }
  else {
    if (t - thumbsAt > 0.2) { thumbsAt = t; CLIPS.forEach((c, i) => { const cx = ctx(thumbs[i]); cx.save(); c.draw(cx, t); cx.restore(); }); }
    renderOutput(soft, pcCv);
    drawScreen(soft, g, pcCv, thumbs, consoleReady(cables, ports));
  }
  // 変換器は、PCの画面をそのまま小さいテレビ映像にする。端は少し切れる
  if (converting(cables, ports)) {
    const from = soft.full ? pcCv.out : pcScreen;
    ctx(convCv).drawImage(from, 0, 0, from.width, from.height, -6, -5, OUT.w + 12, OUT.h + 10);
  }
}

function drawEntrancer(t, loop) {
  if (!powered('kp')) return;
  kpVideo.render(signalAt(kp.video === 1 ? 'kp.in' : 'kp.in2', loop), t);
}

function drawVideo(t) {
  drawPc(t);
  drawDisc(0, t); drawDisc(1, t);
  dvjs.forEach((u) => drawDvj(u, t));
  const n = fill(noise, '#111');
  for (let y = 0; y < H; y += 4) { n.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`; n.fillRect(0, y, W * Math.random(), 3); }
  ctx(lastProgram).drawImage(program, 0, 0); ctx(lastPreview).drawImage(preview, 0, 0);
  shrink(loopProgram, lastProgram); shrink(loopPreview, lastPreview);

  // entrancer がミキサーの入力へ戻っているときは先に作る。そうでなければ、今のミキサーの絵を受けたいので後
  // P-10 は entrancer やミキサーより先に作る。ミキサーの出力を取り込むときは1コマ前の絵になる
  drawP10(t);
  const kpFirst = [1, 2, 3, 4].some((i) => source(cables, ports, `mixer.in${i}`)?.device === 'kp');
  if (kpFirst) drawEntrancer(t, true);
  if (powered('mixer')) {
    const inputs = [1, 2, 3, 4].map((i) => signalAt(`mixer.in${i}`, true) ?? blank);
    vm.render(program, inputs, t);
    ctx(preview).drawImage(ms.preview === 'out' ? program : inputs[ms.preview - 1], 0, 0);
  } else { fill(program, '#000'); fill(preview, '#000'); }
  if (!kpFirst) drawEntrancer(t, false);

  for (const p of projectors) if (p.root.visible) drawDisplay(p.cv, p.device, `${p.device}.in`);
  drawDisplay(monitorCv, 'monitor', 'monitor.in');
}
const projectorTex = videoTex(projectorCv), monitorTex = videoTex(monitorCv);
const srcTex = dvdCv.map(videoTex);

// ---------- 部品 ----------
const std = (color, roughness = 0.55, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  silver: std('#b9bcc2', 0.38, 0.55), dark: std('#2a2c31', 0.5, 0.3), black: std('#101114', 0.6),
  cream: std('#e8e2d0', 0.6), wood: std('#8a5f38', 0.7), wall: std('#cfc8b8', 0.95), floor: std('#3a332c', 0.95),
  chrome: std('#dfe3e8', 0.2, 0.9), disc: std('#c9d4e4', 0.15, 0.95),
};
function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (p, w, h, d, mat, x, y, z, r = 0.05) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), mat, x, y, z);
const cyl = (p, r, h, mat, x, y, z) => add(p, new THREE.CylinderGeometry(r, r, h, 32), mat, x, y, z);
function screenPlane(p, w, h, map, x, y, z) {
  const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  screenMats.push(mat);
  return add(p, new THREE.PlaneGeometry(w, h), mat, x, y, z);
}
const screenMats = []; // 本番では明るくして、光がにじむようにする
// 印字。w,h は3D上の大きさ
function label(p, text, w, h, x, y, z, { color = '#222', rx = 0, ry = 0, size = 0.7 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * 420); cv.height = Math.ceil(h * 420);
  const g = cv.getContext('2d');
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${cv.height * size}px Helvetica, Arial, sans-serif`;
  g.fillText(text, cv.width / 2, cv.height / 2, cv.width);
  const tex = videoTex(cv); tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); p.add(m); return m;
}
const onTop = (p, text, w, h, x, y, z, color) => label(p, text, w, h, x, y + 0.003, z, { color, rx: -Math.PI / 2 });
const onBack = (p, text, w, h, x, y, z, color) => label(p, text, w, h, x, y, z - 0.004, { color, ry: Math.PI });
const group = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };

// 端子の登録。pos は差し込み口、dir はプラグが抜ける向き
const ports = new Map();
function addPort(g, local, localDir, id, connector, role, name) {
  const [device] = id.split('.');
  const port = { id, device, connector, role, name, owner: g, local: local.clone(), localDir: localDir.clone() };
  placePort(port);
  ports.set(id, port); return port;
}
/** 持ち主の今の位置から、端子の世界座標を出し直す */
function placePort(port) {
  port.owner.updateWorldMatrix(true, false);
  port.pos = port.owner.localToWorld(port.local.clone());
  port.dir = port.localDir.clone().transformDirection(port.owner.matrixWorld);
  if (port.route) port.via = port.route.points.map((v) => port.route.body.localToWorld(v.clone()));
}
// 背面の端子
function jack(g, x, y, z, id, connector, role, name, color = '#222', text = name.split('の ')[1] ?? name) {
  const ring = cyl(g, connector === 'mini' ? 0.075 : 0.1, 0.06, connector === 'rca' ? M.chrome : M.black, x, y, z - 0.03);
  ring.rotation.x = Math.PI / 2;
  if (connector === 'rca') { const c = cyl(g, 0.06, 0.08, std(role === 'audio' ? '#eeeeee' : '#f2c500', 0.4), x, y, z - 0.035); c.rotation.x = Math.PI / 2; }
  const hole = cyl(g, 0.022, 0.1, M.black, x, y, z - 0.04); hole.rotation.x = Math.PI / 2;
  onBack(g, text, 0.42, 0.11, x, y - 0.18, z, color);
  return addPort(g, new THREE.Vector3(x, y, z - 0.08), new THREE.Vector3(0, 0, -1), id, connector, role, name);
}
const led = (g, x, y, z) => add(g, new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: '#444' }), x, y, z);

// ---------- 部屋と机 ----------
// 手前がVJブース。ダンスフロアを挟んだ奥にDJブースがあり、その後ろの壁に映像が出る
const FLOOR = -11.6, WALL_Z = -108; // 床は机の天板から約72cm下、奥の壁は約6.7m先
const SCREEN_AT = { x: 2, y: 26, w: 56, h: 42 }; // 幅約3.5mの4:3
// 質感: 天板は木目、床はPタイル、壁は塗りのざらつき
Object.assign(M.wood, { map: woodTexture(), roughness: 0.52 }); M.wood.color.set('#ffffff');
M.wood.bumpMap = M.wood.map; M.wood.bumpScale = 0.6;
Object.assign(M.floor, { map: floorTexture(), roughness: 0.62 }); M.floor.color.set('#ffffff');
const wallMat = (color) => new THREE.MeshStandardMaterial({ map: wallTexture(color), bumpMap: grainTexture([60, 24]), bumpScale: 1.5, roughness: 0.95 });
box(scene, 200, 0.2, 190, M.floor, 2, FLOOR - 0.1, -35);
box(scene, 200, 75, 0.5, wallMat('#77716a'), 2, FLOOR + 37.5, WALL_Z);
for (const x of [-72, 76]) box(scene, 0.5, 75, 170, wallMat('#6a655f'), x, FLOOR + 37.5, WALL_Z + 85);
const TABLE = { w: 1800 * MM, d: 450 * MM, x: 2, z: 0.4 };
// 同じ長机を左にもう1台つなげる。置ける範囲は2台ぶん
const DESK = { x0: TABLE.x - TABLE.w * 1.5, x1: TABLE.x + TABLE.w / 2, z0: TABLE.z - TABLE.d / 2, z1: TABLE.z + TABLE.d / 2 };
for (const cx of [TABLE.x - TABLE.w, TABLE.x]) {
  box(scene, TABLE.w - 0.04, 0.3, TABLE.d, M.wood, cx, -0.15, TABLE.z);
  for (const x of [cx - TABLE.w / 2 + 0.5, cx + TABLE.w / 2 - 0.5]) for (const z of [DESK.z0 + 0.5, DESK.z1 - 0.5]) box(scene, 0.3, -FLOOR - 0.3, 0.3, M.dark, x, (FLOOR - 0.3) / 2, z);
}

// DJブース（操作はできない）。机、CDJ-2000NXS2 2台、DJM-900NXS2、両脇のスピーカー（TX1152とサブ）
const dj = group(SCREEN_AT.x, FLOOR, -74);
box(dj, 30, 0.5, 10, M.black, 0, 14.25, 0);
box(dj, 29.4, 14, 0.4, std('#141318', 0.95), 0, 7, 4.6);
for (const x of [-14.5, 14.5]) box(dj, 0.5, 14, 9, M.dark, x, 7, 0);
// DJはフロア（手前）を向いて立つので、機材の手前側は奥を向く
const platters = [-5.45, 5.45].map((x, i) => {
  const cdj = buildCdj(i ? 1 : 2); cdj.root.position.set(x, 14.5, 0); cdj.root.rotation.y = Math.PI; dj.add(cdj.root);
  return cdj.mark;
});
const djm = buildDjm(); djm.root.position.set(0, 14.5, 0); djm.root.rotation.y = Math.PI; dj.add(djm.root);
// スピーカーはサブウーファーの上に TX1152。少し内側へ向ける
for (const x of [-25, 25]) {
  const stack = new THREE.Group(); stack.position.set(x, 0, -1); stack.rotation.y = x < 0 ? 0.14 : -0.14; dj.add(stack);
  const sub = buildSub(), top = buildTx1152(); top.position.y = 700 * MM; stack.add(sub, top);
}
const djLamp = new THREE.SpotLight('#ff7ad0', 0, 70, 0.7, 0.8, 1.1);
djLamp.position.set(SCREEN_AT.x - 14, FLOOR + 46, -60); djLamp.target.position.set(SCREEN_AT.x, FLOOR + 14, -76);
scene.add(djLamp, djLamp.target);

// ---------- ミキサー ----------
// 形は Blender のモデル、印字は v4.js、ここでは操作をつなぐ
const mixer = group(0, 0, 0.55);
const v4 = await loadV4();
mixer.add(v4.root);
const { deck } = v4;
mixer.updateWorldMatrix(true, true);

const buttons = [], knobs = [];
function control(id, { tip, on, press, release, lit, lamp } = {}) {
  const m = v4.parts(`c_${id}`);
  m.material = m.material.clone(); // 点灯の色を部品ごとに変えるため
  m.userData = { tip, on, press, release, lit, color: `#${m.material.color.getHexString()}` };
  if (lamp) {
    const dot = v4.parts(`lamp_${id}`);
    dot.material = dot.material.clone();
    m.userData.lamp = dot;
  }
  buttons.push(m); return m;
}
function knob(id, { tip, get, set, reset }) {
  const body = v4.parts(`c_${id}`);
  body.userData = { tip, knob: { group: body, get, set, reset } };
  knobs.push(body);
}

// 上面の端子
for (const [id, connector, role, name] of [
  ...[1, 2, 3, 4].map((n) => [`in${n}`, 'rca', 'in', `ミキサーの IN ${n}`]),
  ['preview', 'rca', 'out', 'ミキサーの PREVIEW OUT'], ['out1', 'rca', 'out', 'ミキサーの OUTPUT 1'], ['out2', 'rca', 'out', 'ミキサーの OUTPUT 2'],
]) {
  const [px, py] = layout.jacks[id];
  addPort(deck, new THREE.Vector3(X(px), TOP + 0.09, Z(py)), new THREE.Vector3(0, 1, 0), `mixer.${id}`, connector, role, name);
}
// 上面に挿したケーブルは、背面の板を越えてから下ろす
for (const port of ports.values()) {
  if (port.device !== 'mixer') continue;
  const at = mixer.worldToLocal(port.pos.clone());
  port.route = { kind: 'over', body: mixer, points: [new THREE.Vector3(at.x, at.y + 0.12, BACK_Z - 0.16), new THREE.Vector3(at.x, 0, BACK_Z - 0.28)] };
  placePort(port);
}
// 背面の端子と電源スイッチ
for (const [id, connector, role, name] of [['sout', 'svideo', 'out', 'ミキサーの S OUT（背面）'], ['dc', 'dc', 'power', 'ミキサーの DC IN（背面）']]) {
  addPort(mixer, rearPoint(...layout.rear[id], 0.06), new THREE.Vector3(0, 0, -1), `mixer.${id}`, connector, role, name);
}
const mixLed = led(deck, X(214), TOP, Z(19));
const fadeLed = led(deck, X(262), TOP, Z(48));

[1, 2, 3, 4, 'out'].forEach((v) => control(`preview_${v}`, {
  on: '#ff5a2a', tip: v === 'out' ? 'プレビューに出力を出す' : `プレビューに入力 ${v} を出す`,
  press: () => { ms.preview = v; }, lit: () => ms.preview === v,
}));
for (const [id, name] of [['menu', 'MENU'], ['up', '▲'], ['down', '▼'], ['enter', 'ENTER']]) control(id, { tip: `${name}（未実装）` });
control('power', { tip: 'POWER（背面の電源スイッチ）', press: () => { mixerSwitch = !mixerSwitch; } });
const powerSwitch = v4.parts('c_power');
control('tap', { tip: 'TAP（曲の拍に合わせて叩く）', press: () => tapTempo(ms, now) });

for (const bus of ['A', 'B']) {
  [1, 2, 3, 4].forEach((n) => control(`in${bus}_${n}`, {
    on: '#ff3b30', lamp: true, tip: `${bus} に入力 ${n}`, press: () => { ms[bus] = n; }, lit: () => ms[bus] === n,
  }));
  EFFECTS[bus].forEach(([name, text]) => control(`fx${bus}_${name}`, {
    on: '#4dff6a', tip: `${bus}のエフェクト: ${text}`, press: () => toggleEffect(ms, bus, name), lit: () => ms.fx[bus].has(name),
  }));
  knob(`ctrl${bus}`, { tip: `CONTROL ${bus}`, get: () => ms.ctrl[bus], set: (v) => { ms.ctrl[bus] = v; } });
  control(`tr${bus}`, {
    on: '#e5483c', tip: `TRANSFORMER ${bus}（押している間だけ ${bus}）`,
    press: () => { ms.transformer = bus; }, release: () => { ms.transformer = null; }, lit: () => ms.transformer === bus,
  });
}

control('mix', { on: '#4dff6a', tip: 'MIX（重ねて切り替え）', press: () => { ms.mode = 'mix'; }, lit: () => ms.mode === 'mix' });
control('wipe', { on: '#4dff6a', tip: 'WIPE（押し直すと形が変わる）', press: () => { pressWipe(ms); say(`ワイプ: ${WIPES[ms.wipe]}`); }, lit: () => ms.mode === 'wipe' });
control('efx', { tip: 'EFX（未実装）' });
const syncButton = control('sync', { tip: 'BPM SYNC（拍に合わせて自動で切り替え）', press: () => { ms.sync = !ms.sync; ms.syncAt = now; } });

knob('fade', {
  tip: 'OUTPUT FADE（左で黒、右で白。ダブルクリックで中央）',
  get: () => (ms.fade + 1) / 2, set: (v) => { const f = v * 2 - 1; ms.fade = Math.abs(f) < 0.06 ? 0 : f; }, reset: () => { ms.fade = 0; },
});
knob('bpm', { tip: 'BPM CONTROL', get: () => (ms.bpm - 40) / 200, set: (v) => { ms.bpm = Math.round(40 + v * 200); } });
knob('memory', { tip: 'MEMORY（未実装）', get: () => 0.5, set: () => {} });

// BPM表示
const bpmCv = Object.assign(document.createElement('canvas'), { width: 192, height: 96 });
const bpmTex = videoTex(bpmCv);
const { display } = layout;
const bpmView = add(deck, new THREE.PlaneGeometry(display.w * K, display.h * K), new THREE.MeshBasicMaterial({ map: bpmTex, toneMapped: false }), X(display.px), TOP + 0.012, Z(display.py));
bpmView.rotation.x = -Math.PI / 2;

// 映像フェーダー（横向き。左がA、右がB）。レバーは支点を中心に振れる
const tbar = v4.parts('c_tbar');
const { swing } = layout.fader;
const setFader = (v) => { ms.fader = v; tbar.rotation.z = (0.5 - v) * 2 * swing; };
setFader(ms.fader);
const gripPoint = () => tbar.localToWorld(V(0, layout.fader.lever, 0));

let bpmShown;
function updatePanel(t) {
  const power = powered('mixer');
  for (const b of buttons) {
    const u = b.userData;
    if (!u.lit) continue;
    const lit = (u.power ? u.power() : power) && u.lit();
    if (u.lamp) u.lamp.material.color.set(lit ? u.on : '#7a6a66');
    else {
      b.material.color.set(lit ? u.on : u.color);
      b.material.emissive.set(lit ? u.on : '#000000');
      b.material.emissiveIntensity = 0.45;
    }
  }
  for (const k of knobs) k.userData.knob.group.rotation.y = -(k.userData.knob.get() - 0.5) * Math.PI * 1.5;
  slider.position.x = sliderX + (hw.fader - 0.5) * sliderLen;
  const onBeat = (t - ms.syncAt) * ms.bpm / 60 % 1 < 0.25;
  syncButton.material.emissive.set(power && ms.sync && onBeat ? '#ff3b28' : '#000000');
  fadeLed.material.color.set(!power ? '#444' : !ms.fade ? '#5dff7a' : beatAt(ms, t) % 2 ? '#ff4a3d' : '#444');
  const shown = power ? `${ms.bpm} ${onBeat}` : '';
  powerSwitch.rotation.x = mixerSwitch ? 0.14 : -0.14;
  if (shown === bpmShown) return;
  bpmShown = shown;
  const g = ctx(bpmCv); g.fillStyle = '#1d0806'; g.fillRect(0, 0, 192, 96);
  if (power) {
    g.fillStyle = '#ff3b28'; g.font = 'italic bold 74px monospace'; g.textAlign = 'right'; g.fillText(String(ms.bpm), 166, 74);
    if (onBeat) { g.beginPath(); g.arc(178, 74, 6, 0, 7); g.fill(); }
  }
  bpmTex.needsUpdate = true;
}

// ---------- ポータブルDVD ----------
// 端子は実機どおり右側面。裏の視点から見えないときは「DVDの端子」で寄る
const { W: DW, D: DD, H: DH } = dvdLayout;
async function dvd(x, ry, n) {
  const g = group(x, 0, 0.4, ry);
  const model = await loadDvd();
  g.add(model.root);
  g.updateWorldMatrix(true, true);
  const screenMesh = screenPlane(model.lid, ...dvdLayout.lid.screen, srcTex[n - 1], 0, 0, dvdLayout.lid.t / 2 + 0.0215);
  screenMesh.position.y = dvdLayout.lid.screenY;
  screenMesh.castShadow = false;

  for (const [id, label, connector, role, name] of [['av', 'av', 'rca', 'out', 'VIDEO OUT'], ['phones1', 'phones', 'mini', 'phones', 'PHONES']]) {
    const z = (dvdLayout.side[id] - 0.5) * DD;
    const port = addPort(g, new THREE.Vector3(DW / 2 + (connector === 'rca' ? 0.11 : 0.02), DH / 2, z), new THREE.Vector3(1, 0, 0), `dvd${n}.${label}`, connector, role, `DVD ${n} の ${name}（右側面）`);
    port.route = { kind: 'behind', body: g, points: [new THREE.Vector3(DW / 2 + 0.57, 0, -DD / 2 - 0.45)] }; // ケーブルは本体の奥を回す
    placePort(port);
  }

  const add3 = (id, tip, press) => {
    const m = model.part(`c_${id}`);
    m.userData = { tip: `DVD ${n} の${tip}`, press };
    buttons.push(m);
  };
  // 再生の操作は、ディスクが入って蓋が閉まっているときだけ効く
  const ready = () => ['play', 'pause', 'stop'].includes(deckState[n - 1]);
  add3('play', '再生', () => { if (ready()) deckState[n - 1] = 'play'; });
  add3('pause', '一時停止', () => { if (ready()) deckState[n - 1] = deckState[n - 1] === 'pause' ? 'play' : 'pause'; });
  add3('stop', '停止', () => { if (ready()) deckState[n - 1] = 'stop'; });
  const openClose = () => {
    if (deckState[n - 1] !== 'open') { deckState[n - 1] = 'open'; return; }
    deckState[n - 1] = discAt(shelf, DECKS[n - 1]) ? 'loading' : 'nodisc';
    closedAt[n - 1] = now;
  };
  add3('open', 'OPEN（蓋を開け閉め）', openClose);
  const door = model.part('c_door'); // 蓋そのものを押しても開け閉めできる
  door.userData = { tip: `DVD ${n} の蓋（開け閉め）`, press: openClose };
  buttons.push(door);
  return { group: g, root: model.root, trayAt: model.trayAt, door };
}
const dvd1 = await dvd(-4.25, 0, 1), dvd2 = await dvd(4.25, 0, 2);
const p10m = buildP10(), p10Group = group(-25.8, 0, 0.5);
p10Group.add(p10m.root);
for (const u of dvjs) {
  u.m = buildDvj(); u.group = group(u.n === 1 ? -21.2 : -15.9, 0, 0.4); u.group.add(u.m.root);
}
// DVJ-1000 は差し込み口。出したディスクが手前に半分見える。蓋はないので、見えない代わりの物を回す
const players = [dvd1, dvd2, ...dvjs.map((u) => ({ group: u.group, root: u.m.root, trayAt: u.m.trayAt, door: new THREE.Object3D(), slot: true }))];

// ---------- CDバインダーとディスク ----------
const binder = createBinder(POCKETS.length);
binder.root.position.set(-11.2, 0.01, 0.4); // 閉じた状態の中央
scene.add(binder.root);
const discs = DISCS.map((d) => { const mesh = makeDisc(d.title, d.tint); mesh.userData.id = d.id; scene.add(mesh); return mesh; });
let carried = null; // 持っているディスク

/** 置き場所の世界座標 */
function placeAt(place) {
  const deckIndex = DECKS.indexOf(place);
  if (deckIndex < 0) { binder.body.updateWorldMatrix(true, false); return binder.body.localToWorld(binder.pocket(POCKETS.indexOf(place))); }
  const p = players[deckIndex];
  p.root.updateWorldMatrix(true, false);
  const at = p.trayAt.clone();
  // 差し込み口: 出ている量に合わせて、中から手前へ
  if (p.slot) at.z -= (1 - THREE.MathUtils.clamp(p.door.rotation.x / -1.9, 0, 1)) * 95 * MM;
  return p.root.localToWorld(at);
}
function updateDiscs(t) {
  for (const mesh of discs) {
    if (carried?.mesh === mesh) continue;
    const place = shelf[mesh.userData.id], n = DECKS.indexOf(place);
    mesh.position.copy(placeAt(place));
    // 蓋が閉まりきったら中は見えない
    mesh.visible = n < 0 ? binder.shows(POCKETS.indexOf(place)) : players[n].door.rotation.x < -0.05;
    if (n < 0) { binder.body.getWorldQuaternion(mesh.quaternion); binder.body.getWorldScale(mesh.scale); }
    else { mesh.rotation.set(0, deckState[n] === 'play' ? -t * 6 : players[n].group.rotation.y, 0); mesh.scale.setScalar(1); }
  }
}
// 開いたバインダーは手に持って、目の前で選ぶ
let lift = 0;
const held3 = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1, fwd: new THREE.Vector3(), dist: 4.5 };
const holdPlane = new THREE.Plane();
function holdBinder(dt) {
  lift = THREE.MathUtils.clamp(lift + (binder.state.open ? dt : -dt) / 0.45, 0, 1);
  camera.updateMatrixWorld();
  camera.getWorldDirection(held3.fwd);
  held3.dist = Math.min(4.5, camera.position.distanceTo(controls.target) * 0.6);
  const viewH = 2 * held3.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  held3.scale = Math.min(0.52 * viewH / 5.6, 0.7 * viewH * camera.aspect / 4.8);
  const up = V(0, 1, 0).applyQuaternion(camera.quaternion);
  held3.pos.copy(camera.position).addScaledVector(held3.fwd, held3.dist).addScaledVector(up, 0.17 * viewH); // 下のDVDが見えるように上寄り
  held3.quat.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  const ease = lift * lift * (3 - 2 * lift);
  binder.root.updateWorldMatrix(true, false);
  const local = new THREE.Matrix4().compose(held3.pos, held3.quat, V(1, 1, 1).multiplyScalar(held3.scale))
    .premultiply(binder.root.matrixWorld.clone().invert());
  const pos = V(0, 0, 0), quat = new THREE.Quaternion(), size = V(0, 0, 0);
  local.decompose(pos, quat, size);
  binder.body.position.set(0, 0, 0).lerp(pos, ease);
  binder.body.quaternion.identity().slerp(quat, ease);
  binder.body.scale.setScalar(1 + (size.x - 1) * ease);
  binder.body.updateWorldMatrix(true, true);
}
/** いま手に取れるディスク。プレーヤーの中のものは蓋が開いているときだけ */
const takable = () => discs.filter((m) => { const place = shelf[m.userData.id], n = DECKS.indexOf(place); return n < 0 ? binder.shows(POCKETS.indexOf(place)) : deckState[n] === 'open'; });
/** DVJ-1000 にディスクを置くと、そのまま吸い込む */
function insert(u, id) {
  if (!powered(u.id)) { say(`${u.name} の電源が入っていない`); return; }
  if (!moveDisc(shelf, id, u.id)) { say('もうディスクが入っている'); return; }
  players[u.deck].door.rotation.x = -1.9; // 手前に出た位置から滑り込む
  deckState[u.deck] = 'loading'; closedAt[u.deck] = now; dvjx.load(u.dvj);
}
function carry() {
  const { mesh } = carried;
  if (binder.state.open) { // バインダーの手前の宙を動かす
    holdPlane.setFromNormalAndCoplanarPoint(held3.fwd, camera.position.clone().addScaledVector(held3.fwd, held3.dist - 0.2));
    if (ray.ray.intersectPlane(holdPlane, hit)) mesh.position.copy(hit);
    mesh.quaternion.copy(held3.quat); mesh.scale.setScalar(held3.scale);
  } else {
    if (ray.ray.intersectPlane(discPlane, hit)) mesh.position.copy(hit).clamp(V(DESK.x0, 0.7, DESK.z0), V(DESK.x1, 0.7, DESK.z1));
    mesh.rotation.set(0, 0, 0); mesh.scale.setScalar(1);
  }
}
function dropDisc(e) {
  const { mesh } = carried, id = mesh.userData.id;
  carried = null;
  // DVJ-1000 は本体の上ならどこで離しても、差し込み口へ
  const onto = dvjs.find((u) => u.group.visible && ray.intersectObject(u.m.root, true).length);
  let near = [...DECKS, ...POCKETS.filter((_, i) => binder.shows(i))].map((place) => {
    const p = placeAt(place), right = V(1, 0, 0).applyQuaternion(camera.quaternion);
    const reach = dist(p.clone().addScaledVector(right, 1.1 * (DECKS.includes(place) ? 1 : held3.scale)), { clientX: screenOf(p).x, clientY: screenOf(p).y });
    return { place, d: dist(p, e) / reach };
  }).sort((a, b) => a.d - b.d)[0];
  if (onto && !(POCKETS.includes(near.place) && near.d <= 1)) near = { place: onto.id, d: 0 }; // 開いたバインダーのポケットが先
  if (near.d > 1) { // どこでもない所で離したら、プレーヤーから外した分はバインダーへ。ほかは元の場所へ
    if (DECKS.includes(shelf[id])) { returnDisc(shelf, id); say('ディスクはバインダーに戻った'); }
    return;
  }
  const n = DECKS.indexOf(near.place);
  const player = dvjs.find((u) => u.id === near.place);
  if (player) { insert(player, id); return; }
  if (n >= 0 && deckState[n] !== 'open') say(`DVD ${n + 1} の蓋が開いていない`);
  else if (!moveDisc(shelf, id, near.place)) say('もうディスクが入っている');
}

// ---------- プレビューモニター（8型 4:3） ----------
// ミキサーの PREVIEW OUT は右側なので、右の台に置く。端子は背中の段の側面
const mon = group(8.0, 0, -1.1, -0.2);
const monGltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/monitor.glb`);
monGltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
mon.add(monGltf.scene);
const monBody = monGltf.scene.getObjectByName('body');
mon.updateWorldMatrix(true, true);
const monScreen = screenPlane(monBody, ...monLayout.screen, monitorTex, 0, 0, monLayout.frontT + 0.014);
monScreen.position.y = monLayout.screenY;
monScreen.castShadow = false;
{
  const { stepX, backT, ports: at } = monLayout;
  const side = (id, connector, role, name, x, y, dx) => addPort(monBody, new THREE.Vector3(x, y, -backT / 2), new THREE.Vector3(dx, 0, 0), `monitor.${id}`, connector, role, name);
  side('in', 'rca', 'in', 'モニターの VIDEO IN（背面の側面）', stepX - 0.07, at.video, -1);
  side('ac', 'dc', 'power', 'モニターの POWER IN（背面の側面）', stepX - 0.02, at.power, -1);
  side('audio', 'mini', 'audio', 'モニターの AUDIO IN（背面の側面）', 210 / 124.2 - 0.14, at.aux, 1);
}
const monLed = led(monBody, 1.45, 0.14, monLayout.frontT + 0.005);

// ---------- プロジェクター ----------
// 幅327×奥行246×高さ86mm。レンズはスクリーン側の面、端子は反対の背面
// 机には置かず、机の奥（フロア側）の専用スタンドに載せる
// 2台目と3台目は棚にしまってある。出すとスタンドと、左右の小さいスクリーンが現れる
const SIDE = { w: 36, h: 27 };
const projectors = [
  { x: -6.9, screen: SCREEN_AT }, { x: -17, screen: { x: -48, y: 24, ...SIDE } }, { x: 8, screen: { x: 52, y: 24, ...SIDE } },
].map(({ x, screen }, n) => {
  const at = { x, y: 1.2, z: -10 }, device = n ? `projector${n + 1}` : 'projector', name = n ? `プロジェクター ${n + 1}` : 'プロジェクター';
  const ry = -Math.atan((screen.x - at.x) / (at.z - WALL_Z));
  const root = group(at.x, at.y, at.z, ry), stand = group(at.x, FLOOR, at.z, ry), h0 = at.y - FLOOR;
  box(stand, 4.6, 0.3, 3.4, M.dark, 0, h0 - 0.15, 0, 0.08);
  cyl(stand, 0.32, h0 - 0.6, M.chrome, 0, h0 / 2, 0);
  cyl(stand, 2.4, 0.3, M.black, 0, 0.15, 0);
  const cv = n ? makeCanvas() : projectorCv, tex = n ? videoTex(cv) : projectorTex;
  const wall = group(screen.x, screen.y, WALL_Z);
  box(wall, screen.w + 1.4, screen.h + 1.4, 0.2, std('#f4f4f0', 0.9), 0, 0, 0.4);
  screenPlane(wall, screen.w, screen.h, tex, 0, 0, 0.55);
  const w = 327 * MM, d = 246 * MM, h = 86 * MM, foot = 0.08, top = foot + h;
  box(root, w, h, d, M.cream, 0, foot + h / 2, 0, 0.28);
  for (const x of [-1, 1]) for (const z of [-1, 1]) cyl(root, 0.14, foot, M.black, x * (w / 2 - 0.4), foot / 2, z * (d / 2 - 0.4));
  const ring = cyl(root, 0.56, 0.22, M.silver, 1.35, foot + h / 2, -d / 2 - 0.05); ring.rotation.x = Math.PI / 2;
  const lens = cyl(root, 0.44, 0.3, M.black, 1.35, foot + h / 2, -d / 2 - 0.08); lens.rotation.x = Math.PI / 2;
  const glass = add(root, new THREE.CircleGeometry(0.34, 40), new THREE.MeshStandardMaterial({ color: '#27364f', roughness: 0.05, metalness: 0.9 }), 1.35, foot + h / 2, -d / 2 - 0.235);
  glass.rotation.y = Math.PI;
  for (let i = 0; i < 12; i++) box(root, 0.03, h * 0.55, 0.07, M.dark, w / 2 - 0.005, foot + h / 2, -1.2 + i * 0.2, 0.008);
  for (let i = 0; i < 12; i++) box(root, 0.03, h * 0.55, 0.07, M.dark, -w / 2 + 0.005, foot + h / 2, -1.2 + i * 0.2, 0.008);
  box(root, 1.9, 0.03, 1.2, M.silver, -1.2, top, 0.85, 0.01);
  for (const [x, z] of [[-1.85, 0.85], [-1.45, 0.62], [-1.45, 1.08], [-1.05, 0.85]]) cyl(root, 0.13, 0.05, M.dark, x, top + 0.03, z);
  cyl(root, 0.16, 0.06, std('#3a8f5a', 0.4), -0.55, top + 0.03, 0.85);
  const zoom = cyl(root, 0.3, 0.12, M.dark, 1.35, top - 0.01, -d / 2 + 0.55); zoom.scale.z = 0.45;
  onTop(root, n ? `PROJECTOR ${n + 1}` : 'PROJECTOR', 1.8, 0.28, 0.5, top, 0.2);
  const rear = new THREE.Group(); rear.rotation.y = Math.PI; root.add(rear); // 背面（VJ側）。jack は -z 向きなので回して使う
  jack(rear, -0.3, 0.6, -d / 2, `${device}.in`, 'rca', 'in', `${name}の VIDEO IN`, '#222', 'VIDEO IN').offDesk = true;
  jack(rear, -1.6, 0.6, -d / 2, `${device}.ac`, 'dc', 'power', `${name}の AC IN`, '#222', 'AC IN').offDesk = true;
  const lamp = led(root, -2.2, h + 0.08, 1.5);
  // 暗くすると見える、レンズからスクリーンまでの光の筋
  root.updateWorldMatrix(true, false);
  const from = root.localToWorld(new THREE.Vector3(1.35, 0.08 + 43 * MM, -123 * MM - 0.3));
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3(screen.x + x * screen.w / 2, screen.y + y * screen.h / 2, WALL_Z + 0.6));
  const geo = new THREE.BufferGeometry().setFromPoints(corner.flatMap((c, i) => [from, c, corner[(i + 1) % 4]]));
  const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#9fb4ff', transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scene.add(beam);
  return { n, name, device, extra: n > 0, root, stand, wall, cv, tex, glass, lamp, beam, y: at.y };
});
const onProjector = () => projectors.find((p) => p.root.visible && ray.intersectObject(p.root, true).length);

// ---------- AV4分配器（マスプロ VSP4） ----------
// 映像入力1系統を4系統に分ける。前面の POWER で入り切り
let vspOn = true;
const vspm = buildVsp4(), vspGroup = group(-39.5, 0, -1.5);
vspGroup.add(vspm.root);
vspm.button.userData = { tip: 'POWER（分配器の電源）', press: () => { vspOn = !vspOn; say(vspOn ? '分配器 オン' : '分配器 オフ'); } };
{
  const rear = new THREE.Group(); vspGroup.add(rear);
  ['IN', 'OUT 1', 'OUT 2', 'OUT 3', 'OUT 4'].forEach((t, i) => jack(rear, JACK_X[i], JACK_Y, -VSP.d / 2, i ? `vsp.out${i}` : 'vsp.in', 'rca', i ? 'out' : 'in', `分配器の ${i ? `VIDEO OUT ${i}` : 'VIDEO IN'}`, '#d8c48a', t));
  jack(rear, -74 * MM, 16 * MM, -VSP.d / 2, 'vsp.ac', 'dc', 'power', '分配器の電源コード', '#d8c48a', 'AC');
}

// ---------- 電源タップ ----------
// ELECOM T-WRM3810LG/RS の寸法図どおり。395×43.5×26mm、抜け止めの3ピンが8個（4個ずつ、間隔40mm）
const tap = group(0, 0, -2.78), tap2 = group(-28, 0, -2.78); // 2本目は左の机
for (const [strip, id, title] of [[tap, 'tap', '電源タップ'], [tap2, 'tap2', '電源タップ 2']]) {
  const tap = strip;
  const w = 395 * MM, d = 43.5 * MM, h = 26 * MM, body = std('#a9adb0', 0.55);
  box(tap, w, h, d, body, 0, h / 2, 0, 0.05);
  box(tap, w - 0.06, 0.012, 0.012, M.dark, 0, h * 0.45, d / 2, 0.004); // 上下の殻の合わせ目
  box(tap, w - 0.06, 0.012, 0.012, M.dark, 0, h * 0.45, -d / 2, 0.004);
  const face = document.createElement('canvas');
  face.width = face.height = 160;
  const g = face.getContext('2d');
  g.fillStyle = '#e4e3dc'; g.fillRect(0, 0, 160, 160);
  g.strokeStyle = '#b9b8b0'; g.lineWidth = 4; g.beginPath(); g.arc(80, 80, 68, 0, 7); g.stroke();
  g.strokeStyle = '#17181a'; g.lineCap = 'round'; g.lineWidth = 17;
  for (const [from, to] of [[2.75, 3.6], [-0.45, 0.4]]) { g.beginPath(); g.arc(80, 74, 36, from, to); g.stroke(); }
  g.beginPath(); g.arc(80, 74, 50, 1.3, 1.85); g.stroke(); // アース
  g.fillStyle = '#8a8980'; g.beginPath(); g.moveTo(132, 14); g.lineTo(148, 14); g.lineTo(148, 30); g.fill();
  const faceMat = new THREE.MeshStandardMaterial({ map: videoTex(face), roughness: 0.35 });
  faceMat.map.anisotropy = 8;
  [-151, -111, -71, -31, 29, 69, 109, 149].forEach((mm, i) => {
    const x = mm * MM;
    box(tap, 0.53, 0.02, 0.53, M.dark, x, h + 0.004, 0, 0.008);
    box(tap, 0.49, 0.05, 0.49, std('#e4e3dc', 0.35), x, h + 0.015, 0, 0.015);
    add(tap, new THREE.PlaneGeometry(0.47, 0.47), faceMat, x, h + 0.042, 0).rotation.x = -Math.PI / 2;
    addPort(tap, new THREE.Vector3(x, h + 0.07, 0), new THREE.Vector3(0, 1, 0), `${id}.${i}`, 'outlet', 'supply', `${title}の ${i + 1} 番`);
  });
  cyl(tap, 0.075, 0.03, M.chrome, -190 * MM, h + 0.01, 0);
  add(tap, new THREE.SphereGeometry(0.052, 16, 8), new THREE.MeshBasicMaterial({ color: '#ff7a1a', toneMapped: false }), -190 * MM, h + 0.02, 0);
  box(tap, 0.36, 0.012, 0.52, std('#f2f1ea', 0.6), 186 * MM, h + 0.004, 0, 0.004);
  label(tap, '15A 125V 1500W', 0.5, 0.09, 186 * MM, h + 0.014, 0, { color: '#333', rx: -Math.PI / 2, ry: Math.PI / 2 });
  for (const s of [-1, 1]) { // 両端の固定用の耳（穴はφ7mm）
    const x = s * (w / 2 + 6 * MM);
    box(tap, 14 * MM, 0.08, 0.34, body, x, 0.05, 0, 0.03);
    add(tap, new THREE.TorusGeometry(0.072, 0.02, 8, 24), M.dark, x, 0.092, 0).rotation.x = Math.PI / 2;
  }
  const boot = cyl(tap, 0.13, 0.3, body, w / 2 + 0.12, 0.17, 0); boot.rotation.z = Math.PI / 2;
}

// 1mの太いコード。机の奥の縁から下へ垂らす
const cord = add(scene, new THREE.BufferGeometry(), std('#8d9194', 0.5)), cord2 = add(scene, new THREE.BufferGeometry(), cord.material);
const cordOf = (root) => (root === tap ? cord : root === tap2 ? cord2 : null);
function layCord(tapRoot = tap) {
  const tap = tapRoot, cord = cordOf(tapRoot);
  tap.updateWorldMatrix(true, false);
  const end = tap.localToWorld(new THREE.Vector3(395 * MM / 2 + 0.2, 0.18, 0));
  const out = tap.localToWorld(new THREE.Vector3(395 * MM / 2 + 1, 0.09, 0));
  const x = out.x, edge = DESK.z0;
  const path = [end, out, [x, 0.08, edge + 0.3], [x, -0.5, edge - 0.25], [x, -6, edge - 0.4], [x + 0.5, FLOOR + 0.1, edge - 1.2], [x + 4, FLOOR + 0.1, edge - 2.5]];
  cord.geometry.dispose();
  cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map((v) => (v.isVector3 ? v : new THREE.Vector3(...v)))), 90, 0.075, 10);
}
layCord(); layCord(tap2);

// ---------- ノートPC、VJコンソール、ダウンスキャンコンバーター ----------
const pc = await loadPc();
pc.laptop.position.set(12.3, 0, -1); pc.console.position.set(12.3, 0, 3.0); pc.conv.position.set(7.6, 0, 1.4);
scene.add(pc.laptop, pc.console, pc.conv);
scene.updateMatrixWorld(true);

const pcScreenTex = videoTex(pcScreen);
pcScreenTex.anisotropy = 8;
const pcScreenMesh = screenPlane(pc.lid, pcLayout.laptop.screen[0] * MM, pcLayout.laptop.screen[1] * MM, pcScreenTex, 0, pcLayout.laptop.screenY * MM, 0.08);
pcScreenMesh.castShadow = false;

{
  const l = pcLayout.laptop, c = pcLayout.conv, k = pcLayout.console;
  const port = (g, x, y, z, dir, id, connector, role, name) => addPort(g, new THREE.Vector3(x, y, z), new THREE.Vector3(...dir), id, connector, role, name);
  const back = -l.d * MM / 2 - 0.02;
  port(pc.laptop, l.vga * MM, l.portZ * MM, back, [0, 0, -1], 'laptop.vga', 'vga', 'out', 'PCの外部モニター出力（背面）');
  port(pc.laptop, l.dc * MM, l.portZ * MM, back, [0, 0, -1], 'laptop.ac', 'dc', 'power', 'PCの DC IN（背面）');
  port(pc.laptop, -l.w * MM / 2 - 0.02, l.portZ * MM, (l.usbY - l.d / 2) * MM, [-1, 0, 0], 'laptop.usb', 'usba', 'usb', 'PCの USB（左側面）');
  const cz = c.portZ * MM, cx = -c.w * MM / 2 - 0.02, cb = -c.d * MM / 2 - 0.02;
  port(pc.conv, c.rgbin * MM, cz, cb, [0, 0, -1], 'conv.rgbin', 'vga', 'in', '変換器の RGB IN');
  port(pc.conv, c.rgbout * MM, cz, cb, [0, 0, -1], 'conv.rgbout', 'vga', 'thru', '変換器の RGB OUT');
  port(pc.conv, cx, cz, c.video * MM, [-1, 0, 0], 'conv.video', 'rca', 'out', '変換器の VIDEO OUT');
  port(pc.conv, cx, cz, c.dc * MM, [-1, 0, 0], 'conv.dc', 'dc', 'power', '変換器の DC IN 5V');
  port(pc.console, -k.w * MM / 2 - 0.02, k.h * MM * 0.55, (k.usbY - k.d / 2) * MM, [-1, 0, 0], 'console.usb', 'usbb', 'usb', 'コンソールの USB（左側面）');
}

// ---------- KAOSS PAD entrancer ----------
const kpm = buildEntrancer();
const kpGroup = group(-8, 0, 0.5);
kpGroup.add(kpm.root);
for (const [id, role, name] of [['in', 'in', 'VIDEO IN（背面）'], ['out', 'out', 'VIDEO OUT（背面）'], ['in2', 'in', 'INPUT 2 VIDEO（前面）'], ['dc', 'power', 'DC 7V（背面）']]) {
  addPort(kpGroup, ...kpm.ports[id], `kp.${id}`, id === 'dc' ? 'dc' : 'rca', role, `entrancer の ${name}`);
}
{
  const on = (mesh, tip, press, lit, color = '#ff5f74') => {
    mesh.userData = { tip: `entrancer: ${tip}`, press, lit, on: color, color: lit ? `#${mesh.material.color.getHexString()}` : undefined, power: () => powered('kp') };
    buttons.push(mesh);
  };
  const when = (fn) => () => { if (powered('kp')) fn(); };
  kpm.memory.forEach((m, i) => on(m, `PROGRAM MEMORY ${i + 1}（FUNCTION の後に押すと保存）`, when(() => {
    const r = kpx.pressMemory(kp, i);
    say({ stored: `メモリー ${i + 1} に保存`, empty: `メモリー ${i + 1} は空`, recalled: `メモリー ${i + 1}` }[r]);
  }), () => !!kp.memory[i]));
  on(kpm.keys.hold, 'HOLD（指を離しても効果を残す）', when(() => kpx.pressHold(kp)), () => kp.hold);
  on(kpm.keys.func, 'FUNCTION（次の操作を保存・消去にする）', when(() => { kp.func = !kp.func; }), () => kp.func);
  [kpm.keys.sample1, kpm.keys.sample2].forEach((m, i) => on(m, `SAMPLE ${i + 1}（FREEZE 中は静止画を取り込む）`, when(() => {
    say({ sampled: `SAMPLE ${i + 1} に取り込んだ`, empty: 'レバーを MUTE/FREEZE にして取り込む', playing: `SAMPLE ${i + 1} を再生`, stopped: '入力に戻した' }[kpVideo.pressSample(i)]);
  }), () => kp.stillOn === i, '#6dff5a'));
  on(kpm.keys.rec, 'REC/STOP（映像を約6秒サンプル。プログラム94で再生）', when(() => say(kpVideo.pressRec(now) ? '録画中' : '録画した')), () => kp.clipRec, '#ff3b30');
  on(kpm.tap, 'TAP/BPM（拍に合わせて叩く）', when(() => kpx.tapTempo(kp, now)));
  on(kpm.motion, 'PAD MOTION（パッドの動きを録って繰り返す）', when(() => kpx.setLever(kp, 'motion', now)));
  on(kpm.mute, 'MUTE/FREEZE（映像を静止）', when(() => kpx.setLever(kp, 'mute', now)));
  kpm.select.userData = { tip: 'entrancer: CONTROL SELECT（AUDIO / COMBI / VIDEO）', press: () => {
    kp.control = kpx.CONTROL[(kpx.CONTROL.indexOf(kp.control) + 1) % 3];
    say(kp.control === 'audio' ? 'AUDIO（映像には効かない）' : kp.control.toUpperCase());
  } };
  buttons.push(kpm.select);
  on(kpm.videoSelect, 'VIDEO SELECT（入力1 / 入力2）', () => { kp.video = 3 - kp.video; say(`入力 ${kp.video}`); });
  on(kpm.standby, 'STANDBY（背面の電源スイッチ）', () => { kpSwitch = !kpSwitch; });

  const dial = (body, tip, get, set, reset) => { body.userData = { tip: `entrancer: ${tip}`, knob: { group: body, get, set, reset } }; knobs.push(body); };
  dial(kpm.knobs.program, 'PROGRAM/BPM（エフェクトを選ぶ）', () => kpx.programValue(kp), (v) => {
    const before = kp.program; kpx.stepProgram(kp, v);
    if (kp.program !== before) say(`${String(kp.program).padStart(2, '0')} ${kpx.PROGRAMS.find(([n]) => n === kp.program)[1]}`);
  });
  dial(kpm.knobs.balance, 'FX BALANCE（効果の深さ）', () => kp.balance, (v) => { kp.balance = v; }, () => { kp.balance = 1; });
  dial(kpm.knobs.volume, 'LINE INPUT VOLUME（音は未実装）', () => kp.lineVolume, (v) => { kp.lineVolume = v; });
}

// ---------- Roland P-10 と Pioneer DVJ-1000 ----------
for (const [g, model, id, key, connector, role, name] of [
  [p10Group, p10m, 'p10', 'in', 'rca', 'in', 'P-10 の VIDEO INPUT（背面）'],
  [p10Group, p10m, 'p10', 'out', 'rca', 'out', 'P-10 の VIDEO OUTPUT（背面）'],
  [p10Group, p10m, 'p10', 'dc', 'dc', 'power', 'P-10 の DC IN（背面）'],
  ...dvjs.flatMap((u) => [['av', 'rca', 'out', 'VIDEO OUT'], ['preview', 'rca', 'out', 'PREVIEW OUT'], ['dc', 'dc', 'power', 'AC IN']]
    .map(([key, connector, role, label]) => [u.group, u.m, u.id, key, connector, role, `${u.name} の ${label}（背面）`])),
]) addPort(g, model.ports[key][0], model.ports[key][1], `${id}.${key}`, connector, role, name);

/** 押す部品の登録。lit があれば、その間は色を変えて光らせる */
function hardKey(mesh, tip, device, press, { release, lit, color = '#ff5f74' } = {}) {
  mesh.userData = {
    tip, press: () => { if (powered(device)) press(); }, release, lit, on: color,
    color: lit ? `#${mesh.material.color.getHexString()}` : undefined, power: () => powered(device),
  };
  buttons.push(mesh);
}
const hardKnob = (group, tip, get, set, reset) => { group.userData = { tip, knob: { group, get, set, reset } }; knobs.push(group); };

// 入力の今の絵を1コマ写し取る
const grabP10 = () => {
  const signal = signalAt('p10.in', false);
  if (!signal) return null;
  const copy = makeCanvas(); ctx(copy).drawImage(signal, 0, 0); return copy;
};
{
  const k = p10m.keys, tip = (s) => `P-10: ${s}`;
  const armed = (what) => () => p10.armed === what;
  const arm = (what, message) => () => { const r = p10x.arm(p10, what); if (r === what) say(message); else if (r === 'recorded') say('録画した'); };
  hardKey(k.still, tip('STILL（次に押すパッドへ静止画を取り込む）'), 'p10', arm('still', '取り込むパッドを押す'), { lit: armed('still'), color: '#7fb0ff' });
  hardKey(k.movie, tip('MOVIE（次に押すパッドへ動画を録る。もう一度で止める）'), 'p10', arm('movie', '録画するパッドを押す'), { lit: () => p10.armed === 'movie' || !!p10.recording, color: '#ff5f74' });
  hardKey(k.del, tip('DELETE（次に押すパッドを消す）'), 'p10', arm('delete', '消すパッドを押す'), { lit: armed('delete') });
  hardKey(k.copy, tip('PAD COPY（再生中の素材を次に押すパッドへ）'), 'p10', arm('copy', 'コピー先のパッドを押す'), { lit: armed('copy') });
  hardKey(k.ext, tip('EXT SOURCE（入力をそのまま出す）'), 'p10', () => { p10.ext = !p10.ext; }, { lit: () => p10.ext, color: '#c8ff3a' });
  hardKey(k.reverse, tip('REVERSE（逆回し）'), 'p10', () => { p10.reverse = !p10.reverse; }, { lit: () => p10.reverse });
  hardKey(k.strobe, tip('STROBE（押している間、明滅）'), 'p10', () => { p10.strobe = true; }, { release: () => { p10.strobe = false; }, lit: () => p10.strobe });
  hardKey(k.repeat, tip('REPEAT A◂▸B（始点・終点・解除の順）'), 'p10', () => say({ a: 'A（始点）', b: 'B（終点）。繰り返す', off: '繰り返しを解除' }[p10x.pressRepeat(p10)]), { lit: () => p10.repeat.a !== null });
  for (const id of ['menu', 'exit', 'enter', 'param']) hardKey(k[id], tip(`${id.toUpperCase()}（この簡易版では使わない）`), 'p10', () => {});
  p10m.banks.forEach((m, i) => hardKey(m, tip(`BANK ${p10x.BANKS[i]}`), 'p10', () => { p10.bank = i; }, { lit: () => p10.bank === i, color: '#ff8a3a' }));
  p10m.pads.forEach((m, i) => {
    hardKey(m, tip(`パッド ${i + 1}`), 'p10', () => {
      const message = { empty: 'このパッドは空', nosignal: '入力に信号がない', captured: '静止画を取り込んだ', recording: '録画中（もう一度押すと止まる）', recorded: '録画した', deleted: '消した', copied: 'コピーした' }[p10x.pressPad(p10, i, grabP10, now)];
      if (message) say(message);
    }, { lit: () => !!p10.pads[p10.bank][i] });
    // 中身の種類で色が違う。再生中は白く
    Object.defineProperty(m.userData, 'on', { get: () => (p10.playing?.bank === p10.bank && p10.playing.pad === i && !p10.ext ? '#ffffff' : p10.pads[p10.bank][i]?.type === 'still' ? '#5f9bff' : '#ff5f74') });
  });
  const k2 = p10m.knobs;
  hardKnob(k2.speed, tip('SPEED（中央が等速）'), () => p10.speed, (v) => { p10.speed = v; }, () => { p10.speed = 0.5; });
  hardKnob(k2.color, tip('COLOR（左で白黒、右で鮮やか）'), () => p10.color, (v) => { p10.color = v; }, () => { p10.color = 0.5; });
  hardKnob(k2.fade, tip('VIDEO OUTPUT FADE（左で黒、右で白）'), () => p10.fade, (v) => { p10.fade = v; }, () => { p10.fade = 0.5; });
  let volume = 0.3, value = 0.5;
  hardKnob(k2.volume, tip('AUDIO VOLUME（音は未実装）'), () => volume, (v) => { volume = v; });
  hardKnob(k2.value, tip('VALUE（バンクを選ぶ）'), () => value, (v) => { value = v; p10.bank = Math.round(v * 5); });
  p10m.power.userData = { tip: 'P-10: POWER（背面の電源スイッチ）', press: () => { p10Switch = !p10Switch; } };
  buttons.push(p10m.power);
}
for (const u of dvjs) {
  const { dvj, id, deck } = u, k = u.m.keys, tip = (s) => `${u.name}: ${s}`;
  const ready = () => powered(id) && ['play', 'pause', 'stop'].includes(deckState[deck]);
  const key = (mesh, label, press, release) => hardKey(mesh, tip(label), id, () => { if (ready()) press(); }, { release });
  key(k.play, 'PLAY/PAUSE', () => dvjx.pressPlay(dvj));
  key(k.cue, 'CUE（止まっているとき: 頭出し点を決める・押している間だけ再生）', () => dvjx.pressCue(dvj), () => dvjx.releaseCue(dvj));
  ['hotA', 'hotB', 'hotC'].forEach((id, i) => key(k[id], `HOT CUE ${'ABC'[i]}（1回目で覚え、次から頭出し）`, () => say(dvjx.pressHot(dvj, i) === 'stored' ? `HOT CUE ${'ABC'[i]} を覚えた` : `HOT CUE ${'ABC'[i]}`)));
  key(k.rec, 'REC MODE（次に押す HOT CUE を覚え直す）', () => { dvj.recMode = !dvj.recMode; say(dvj.recMode ? '覚え直す HOT CUE を押す' : 'REC MODE 解除'); });
  key(k.loopIn, 'LOOP IN（繰り返しの始め）', () => dvjx.loopIn(dvj));
  key(k.loopOut, 'LOOP OUT（ここまでを繰り返す）', () => { if (!dvjx.loopOut(dvj)) say('先に IN を押す'); });
  key(k.reloop, 'RELOOP/EXIT（ループを抜ける・戻る）', () => dvjx.reloop(dvj));
  key(k.fourBeat, '4-BEAT（4拍のループ）', () => dvjx.fourBeat(dvj));
  key(k.bounce, 'BACK & FORTH（ループを行って帰る）', () => { dvj.bounce = !dvj.bounce; say(dvj.bounce ? '往復ループ' : '往復をやめる'); });
  key(k.direction, 'DIRECTION（FWD / REV）', () => { dvj.dir *= -1; say(dvj.dir > 0 ? 'FWD' : 'REV'); });
  key(k.prev, 'PREVIOUS（10秒戻る）', () => dvjx.skip(dvj, -10));
  key(k.next, 'NEXT（10秒進む）', () => dvjx.skip(dvj, 10));
  key(k.rev, 'REV（押している間、早戻し）', () => { dvj.search = -8; }, () => { dvj.search = 0; });
  key(k.fwd, 'FWD（押している間、早送り）', () => { dvj.search = 8; }, () => { dvj.search = 0; });
  hardKey(k.jogMode, tip('JOG MODE（VINYL: 上面を触ると止まる）'), id, () => { dvj.vinyl = !dvj.vinyl; say(dvj.vinyl ? 'VINYL' : 'CDJ'); });
  hardKey(k.range, tip('TEMPO（テンポの幅を切り替え）'), id, () => { dvj.range = (dvj.range + 1) % dvjx.RANGES.length; say(`テンポ ${dvjx.RANGES[dvj.range].name}`); });
  hardKey(k.reset, tip('TEMPO RESET'), id, () => { dvj.tempo = 0.5; });
  hardKey(k.master, tip('MASTER TEMPO（音は未実装）'), id, () => {});
  // EJECT は電源が入っていれば、いつでも出し入れできる
  hardKey(k.eject, tip('EJECT（ディスクを出す・戻す）'), id, () => {
    if (deckState[deck] !== 'open') { deckState[deck] = 'open'; return; }
    deckState[deck] = discAt(shelf, id) ? 'loading' : 'nodisc'; closedAt[deck] = now; dvjx.load(dvj);
  });
  hardKnob(u.m.knobs.brake, tip('TOUCH/BRAKE（止まるまでの長さ）'), () => dvj.brake, (v) => { dvj.brake = v; }, () => { dvj.brake = 0.2; });
  hardKnob(u.m.knobs.start, tip('RELEASE/START（走り出すまでの長さ）'), () => dvj.start, (v) => { dvj.start = v; }, () => { dvj.start = 0.2; });
  u.m.power.userData = { tip: tip('POWER（背面の電源スイッチ）'), press: () => { u.on = !u.on; } };
  buttons.push(u.m.power);
}
let dvjHand = null; // ジョグかテンポのつまみを持っている
/** ポインタが高さ y の面に当たる位置（DVJ-1000 の中の座標） */
function dvjPoint(u, y) {
  const at = u.group.localToWorld(new THREE.Vector3(0, y, 0)).y;
  const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -at), new THREE.Vector3());
  return p && u.group.worldToLocal(p);
}
/** ポインタの下にあるジョグ */
function onJog() {
  for (const u of dvjs) {
    const p = u.group.visible && dvjPoint(u, JOG.top);
    if (p && Math.hypot(p.x - JOG.x, p.z - JOG.z) <= JOG.r) return { u, p };
  }
  return null;
}
function moveDvjHand() {
  const { u } = dvjHand, p = dvjPoint(u, JOG.top);
  if (!p) return;
  if (dvjHand.slider) { u.dvj.tempo = THREE.MathUtils.clamp((p.z - SLIDER.z0) / (SLIDER.z1 - SLIDER.z0), 0, 1); return; } // 手前が＋
  const angle = Math.atan2(p.z - JOG.z, p.x - JOG.x);
  const turns = Math.atan2(Math.sin(angle - dvjHand.angle), Math.cos(angle - dvjHand.angle)) / (Math.PI * 2);
  dvjHand.angle = angle; dvjx.jog(u.dvj, turns);
}

function drawDvj(u, t) {
  const { dvj, cv, deck } = u;
  if (deckState[deck] === 'loading' && t - closedAt[deck] > LOADING) { deckState[deck] = 'play'; dvj.playing = true; }
  const state = deckState[deck], disc = discAt(shelf, u.id);
  const message = { open: 'EJECT', loading: '読み込み中…', nodisc: 'ディスクがありません' }[state] ?? (disc ? null : 'ディスクがありません');
  if (message) { const g = fill(cv, '#000'); g.fillStyle = '#fff'; g.font = 'bold 22px monospace'; g.fillText(message, 20, 40); return message; }
  const g = ctx(cv); g.save(); disc.draw(g, dvj.pos); g.restore();
  return null;
}

/** 表示窓: 曲名、時間、テンポ、位置の帯 */
function updateDvj(u, t) {
  const { dvj, deck, m: dvjm } = u;
  const on = powered(u.id), g = ctx(dvjm.screenCv), disc = discAt(shelf, u.id), loaded = on && ['play', 'pause', 'stop'].includes(deckState[deck]) && disc;
  g.fillStyle = '#04060a'; g.fillRect(0, 0, 512, 150);
  if (on) {
    g.fillStyle = '#eaf2ff'; g.textAlign = 'left'; g.font = 'bold 22px monospace';
    g.fillText(loaded ? disc.title : deckState[deck] === 'open' ? 'EJECT' : deckState[deck] === 'loading' ? 'LOADING' : 'NO DISC', 14, 28);
    const two = (v) => String(Math.floor(v)).padStart(2, '0');
    g.font = 'bold 42px monospace'; g.fillText(loaded ? `${two(dvj.pos / 60)}:${two(dvj.pos % 60)}.${Math.floor((dvj.pos % 1) * 10)}` : '--:--.-', 14, 80);
    g.textAlign = 'right'; g.font = 'bold 30px monospace';
    g.fillText(`${((dvjx.tempoRate(dvj) - 1) * 100).toFixed(1)}%`, 498, 70);
    g.fillStyle = '#ff5248'; g.font = 'bold 18px monospace'; g.fillText(`${dvjx.RANGES[dvj.range].name}  ${dvj.vinyl ? 'VINYL' : 'CDJ'}  ${dvj.dir > 0 ? 'FWD' : 'REV'}`, 498, 28);
    for (let i = 0; i < 96; i++) { // 波形の帯と、今の位置
      g.fillStyle = loaded && i / 96 <= (dvj.pos % 60) / 60 ? '#4aa8ff' : '#2a3550';
      const h = 6 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 26;
      g.fillRect(14 + i * 5, 132 - h, 3, h);
    }
    if (dvj.loop.in !== null) { g.fillStyle = '#ffb020'; g.textAlign = 'left'; g.font = 'bold 18px monospace'; g.fillText(dvj.loop.on ? (dvj.bounce ? 'LOOP ⇄' : 'LOOP') : 'IN', 14, 146); }
  }
  dvjm.screen.needsUpdate = true;
  if (loaded) dvjm.mark.rotation.y = -dvj.pos * 3.5;
  dvjm.rings.play.visible = on && (dvj.playing || t % 0.8 < 0.4);
  dvjm.rings.cue.visible = on && (!dvj.playing || Math.abs(dvj.pos - dvj.cue) < 0.1);
  dvjm.slider.position.z = SLIDER.z0 + dvj.tempo * (SLIDER.z1 - SLIDER.z0);
  dvjm.lamps.forEach((m, i) => m.material.color.set(on && (i === 0 ? dvj.vinyl : 4 - i === dvj.range) ? m.userData.on : '#333'));
}

/** P-10 の液晶は、出力の絵を出す */
function drawP10(t) {
  if (powered('p10')) p10x.render(p10, ctx(p10Cv), signalAt('p10.in', false), t, W, H);
  else fill(p10Cv, '#000');
  ctx(p10m.lcdCv).drawImage(p10Cv, 0, 0);
  p10m.lcd.needsUpdate = true;
}

// ---------- 書画カメラ ----------
const ocm = buildDocumentCamera(ocStage);
const ocGroup = group(-33, 0, 0.6);
ocGroup.add(ocm.root);
jack(ocGroup, 80 * MM, 0.27, -135 * MM, 'oc.out', 'rca', 'out', '書画カメラの VIDEO OUT（背面）', '#222', 'VIDEO OUT');
jack(ocGroup, 130 * MM, 0.27, -135 * MM, 'oc.dc', 'dc', 'power', '書画カメラの DC IN（背面）', '#222', 'DC IN');
// 台の左の確認モニター
const ocLcdTex = videoTex(ocCv);
{
  const stand = new THREE.Group(); stand.position.set(-238 * MM, 0, -20 * MM); stand.rotation.y = 0.2; ocGroup.add(stand);
  box(stand, 0.5, 0.5, 0.3, M.dark, 0, 0.25, -0.2);
  const panel = new THREE.Group(); panel.position.set(0, 1.05, 0); panel.rotation.x = -0.6; stand.add(panel);
  box(panel, 2.15, 1.67, 0.14, M.dark, 0, 0, -0.08, 0.06);
  // 手元の小さい液晶なので、本番でも明るくしない（にじんで見えなくなる）
  add(panel, new THREE.PlaneGeometry(2.0, 1.5), new THREE.MeshBasicMaterial({ map: ocLcdTex, toneMapped: false }), 0, 0, 0.001).castShadow = false;
  onTop(stand, 'CONFIRM MONITOR', 1.3, 0.16, 0, 0, 0.6, '#ddd');
}
const ocLight = new THREE.PointLight('#fff2dc', 0, 9, 1.4);
ocLight.position.set(0, 3.6, 0.4); ocGroup.add(ocLight);
{
  const on = (mesh, tip, press) => { mesh.userData = { tip: `書画カメラ: ${tip}`, press }; buttons.push(mesh); };
  on(ocm.keys.bg, '下敷きを替える', () => { ocStage.bg = (ocStage.bg + 1) % doc.BACKGROUNDS.length; say(doc.BACKGROUNDS[ocStage.bg].name); });
  on(ocm.keys.scatter, 'ビーズをひとつかみ、ばらまく', () => { if (!doc.scatter(ocStage)) say('置き場のビーズがない'); });
  on(ocm.keys.tidy, '全部を置き場に戻す', () => doc.tidy(ocStage));
  ocm.knob.userData = { tip: '書画カメラ: ZOOM', knob: { group: ocm.knob, get: () => ocStage.zoom, set: (v) => { ocStage.zoom = v; }, reset: () => { ocStage.zoom = 0; } } };
  knobs.push(ocm.knob);
}
let ocDrag = null; // つかんでいる小物
const ocPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(OC_SURFACE + 0.05));
/** ポインタが指す台の上の位置(mm) */
function ocPoint() {
  const p = ocGroup.visible && ray.ray.intersectPlane(ocPlane, new THREE.Vector3());
  if (!p) return null;
  ocGroup.worldToLocal(p);
  return { x: p.x / MM, y: p.z / MM };
}
const ocPick = () => { const p = ocPoint(); return p && doc.pick(ocStage, p.x, p.y); };
function updateDocumentCamera() {
  const on = powered('oc');
  if (on) doc.draw(ocStage, ctx(ocCv), W, H); else fill(ocCv, '#0b0d0c');
  ocLcdTex.needsUpdate = true;
  ocm.update(doc.elevations(ocStage));
  ocm.lampMat.color.set(on ? '#fff6e2' : '#3a3a36');
  ocLight.intensity = on && night ? 9 : 0;
}

/** タッチパッドに当たった所（左→右、下→上で 0〜1）。clampInside なら外は端に寄せる */
function padAt(clampInside = false) {
  kpm.root.updateWorldMatrix(true, true);
  let point = ray.intersectObject(kpm.pad)[0]?.point;
  if (!point && clampInside) {
    const y = kpm.pad.getWorldPosition(V(0, 0, 0)).y;
    point = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -y), V(0, 0, 0));
  }
  if (!point) return null;
  const at = kpm.pad.worldToLocal(point.clone());
  return { x: at.x / kpm.padSize.w + 0.5, y: at.y / kpm.padSize.d + 0.5 };
}

/** 緑の7セグ表示。右詰め3桁で、点は前の桁に付く */
function drawDigits(g, text) {
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const AT = { a: [4, 0, 26, 6], b: [30, 4, 6, 26], c: [30, 34, 6, 26], d: [4, 58, 26, 6], e: [0, 34, 6, 26], f: [0, 4, 6, 26], g: [4, 29, 26, 6] };
  const digits = (text.match(/\d\.?/g) ?? []).slice(-3);
  g.save(); g.transform(1, 0, -0.1, 1, 8, 0);
  for (let i = 0; i < 3; i++) {
    const c = digits[i - (3 - digits.length)], x = 18 + i * 52;
    for (const [name, [dx, dy, w, h]] of Object.entries(AT)) { g.fillStyle = c && SEG[c[0]].includes(name) ? '#8cff3a' : '#10230f'; g.fillRect(x + dx, 13 + dy, w, h); }
    g.fillStyle = c?.[1] ? '#8cff3a' : '#10230f'; g.fillRect(x + 39, 71, 6, 6);
  }
  g.restore();
}

function updateEntrancer(t) {
  const on = powered('kp'), at = on ? kpx.position(kp, t) : null;
  if (kp.touch) kpx.touch(kp, kp.touch.x, kp.touch.y, t); // 指を止めている間も、動きの記録は進む
  // 画面は白く光る液晶。触れた所が色づく
  const g = ctx(kpm.padCv), { width: w, height: h } = kpm.padCv;
  g.fillStyle = on ? '#eef1f2' : '#8d897f'; g.fillRect(0, 0, w, h);
  if (at) { // 指の位置とエフェクトで色が変わる
    const x = at.x * w, y = (1 - at.y) * h, hue = (kp.program * 47 + at.x * 120 + at.y * 90) % 360;
    const glow = g.createRadialGradient(x, y, 4, x, y, 130);
    glow.addColorStop(0, `hsla(${hue},100%,55%,.95)`); glow.addColorStop(1, `hsla(${hue},100%,60%,.12)`);
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
  }
  kpm.padTex.needsUpdate = true;

  const d = ctx(kpm.readout);
  d.fillStyle = '#06100a'; d.fillRect(0, 0, 180, 90);
  const shown = !on ? '' : t < kp.bpmUntil ? String(kp.bpm) : kp.touch ? `${1 + Math.round(kp.touch.x * 8)}.${1 + Math.round(kp.touch.y * 8)}` : String(kp.program).padStart(2, '0');
  drawDigits(d, shown);
  kpm.readoutTex.needsUpdate = true;

  kpm.lever.rotation.x = kp.lever === 'motion' ? -0.5 : kp.lever === 'mute' ? 0.5 : 0;
  kpm.selectLever.rotation.z = (1 - kpx.CONTROL.indexOf(kp.control)) * 0.5;
  kpm.standby.rotation.x = kpSwitch ? 0.14 : -0.14;
  kpm.videoSelect.position.z = KP_SIZE.d / 2 - (kp.video === 2 ? 0.07 : 0.04);
  kpm.lamps.video2.material.color.set(on && kp.video === 2 && (signalAt('kp.in2', false) || t % 0.6 < 0.3) ? '#ff5a2a' : '#444');
  kpm.lamps.peak.material.color.set('#444');
}
let padDown = false;

// コンソール。つまみとスライダーは手元の位置を持ち、USBでつながっているときだけソフトに届く
const hw = { fader: 0, total: 1, plugin: 0, speedA: 0.5, speedB: 0.5 };
const linked = () => consoleReady(cables, ports);
const send = (name, arg) => { if (linked()) act(soft, name, arg); };
{
  const on = (id, tip, press, release, lit) => {
    const m = pc.part(`cs_${id}`);
    m.material = m.material.clone();
    m.userData = { tip: `コンソール: ${tip}`, press, release, lit, on: '#ff3b4a', color: `#${m.material.color.getHexString()}`, power: linked };
    buttons.push(m);
  };
  const toggle = (id, name, tip) => on(id, tip, () => send(name), null, () => soft[name.split(':')[1]][name.split(':')[0]]);
  const hold = (id, name, tip) => on(id, tip, () => send(name, true), () => act(soft, name, false), null);
  hold('breakdown', 'breakdown', 'BREAK DOWN（押している間、画面が崩れる）');
  for (const [k, K] of [['a', 'A'], ['b', 'B']]) {
    toggle(`${k}_sub1`, `invert:${K}`, `${K} 色を反転`);
    toggle(`${k}_sub2`, `mirror:${K}`, `${K} 左右対称`);
    toggle(`${k}_sync`, `sync:${K}`, `${K} BPM SYNC`);
    toggle(`${k}_off`, `off:${K}`, `${K} 映像を消す`);
    hold(`${k}_scratch`, `scratch:${K}`, `${K} SCRATCH（押している間、逆回し）`);
  }
  on('a_fd', 'FD 1-3（A/B SWITCH の切り替え時間）', () => send('fade', (soft.fade + 1) % 4), null, () => soft.fade > 0);
  toggle('as_b1', 'trail:B', 'B 残像');
  on('b_tap', 'TAP', () => send('tap', now));
  on('switch', 'A/B SWITCH', () => { hw.fader = soft.fader < 0.5 ? 1 : 0; send('switch'); });
  on('as_a', 'Aを選ぶ', () => send('assign:A'), null, () => soft.assign === 'A');
  on('as_b', 'Bを選ぶ', () => send('assign:B'), null, () => soft.assign === 'B');
  on('prev', '前の素材', () => send('step', -1));
  on('next', '次の素材', () => send('step', 1));
  on('enter', '全画面出力の切り替え', () => send('full'), null, () => soft.full);
  for (const id of ['as_a1', 'as_a2', 'as_b2']) on(id, '（この簡易版では使わない）');

  const dial = (id, tip, key, apply, initial) => {
    const body = pc.part(`cs_knob_${id}`);
    const set = (v) => { hw[key] = v; if (linked()) apply(v); };
    body.userData = { tip: `コンソール: ${tip}`, knob: { group: body, get: () => hw[key], set, reset: () => set(initial) } };
    knobs.push(body);
  };
  dial('total', 'TOTAL FADER（全体の明るさ）', 'total', (v) => { soft.total = v; }, 1);
  dial('plugin', 'PLUG-IN（残像ズームの強さ）', 'plugin', (v) => { soft.plugin = v; }, 0);
  dial('ctrl_a', 'A の速さ', 'speedA', (v) => { soft.A.speed = v; }, 0.5);
  dial('ctrl_b', 'B の速さ', 'speedB', (v) => { soft.B.speed = v; }, 0.5);

  // ジョグは回した分だけ、選んでいるデッキの素材を進める
  const jog = pc.part('cs_jog');
  let at = 0.5, turned = 0.5;
  jog.userData = { tip: 'コンソール: ジョグ（上下にドラッグで素材を回す）', knob: {
    group: jog, get: () => turned, grab: () => { at = 0.5; },
    set: (v) => { const d = v - at; at = v; turned += d; if (linked()) soft[soft.assign].time += d * 8; },
  } };
  knobs.push(jog);
}
const slider = pc.part('cs_slider');
const sliderLen = pcLayout.console.slider.len * MM, sliderX = slider.position.x;
const sliderPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -pcLayout.console.h * MM - 0.2);

/** PCの画面の指している所。当たっていなければ null */
function screenHit(clampInside = false) {
  const h = ray.intersectObject(pcScreenMesh)[0];
  if (!h) return null;
  const x = h.uv.x * SCREEN.w, y = (1 - h.uv.y) * SCREEN.h;
  return { x, y, area: clampInside ? null : hitAt(x, y) };
}
let screenHold = null; // 画面で押しているもの

// ---------- ケーブル ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PLUG_NAME = { rca: 'RCAプラグ', mini: 'ミニジャック', dc: '電源プラグ（機材側）', outlet: '電源プラグ（コンセント側）', vga: 'VGAプラグ', usba: 'USBプラグ（PC側）', usbb: 'USBプラグ（コンソール側）' };
const cables = [];
function makePlug(connector) {
  const g = new THREE.Group(); // 原点が差し込み口、+Z がケーブル側
  const rod = (r, len, mat, z) => { const m = cyl(g, r, len, mat, 0, 0, z); m.rotation.x = Math.PI / 2; };
  if (connector === 'rca') { rod(0.085, 0.24, std('#f2c500', 0.4), 0.1); rod(0.03, 0.12, M.chrome, -0.06); }
  if (connector === 'mini') { rod(0.055, 0.24, M.black, 0.1); rod(0.02, 0.16, M.chrome, -0.08); }
  if (connector === 'dc') rod(0.085, 0.24, M.black, 0.1);
  if (connector === 'outlet') { // 普通の2ピンの電源プラグ。平たい頭、指でつまむくびれ、コードの根元
    box(g, 0.4, 0.24, 0.13, M.black, 0, 0, 0.065, 0.05);
    box(g, 0.29, 0.18, 0.18, M.black, 0, 0, 0.21, 0.06);
    rod(0.065, 0.16, M.black, 0.35);
    for (const x of [-0.102, 0.102]) box(g, 0.025, 0.102, 0.27, M.chrome, x, 0, -0.135, 0.008); // 刃（間隔12.7mm）
  }
  if (connector === 'vga') { box(g, 0.34, 0.2, 0.34, std('#2443a8', 0.4), 0, 0, 0.16, 0.04); box(g, 0.24, 0.1, 0.1, M.chrome, 0, 0, -0.04, 0.02); }
  if (connector === 'usba') { box(g, 0.2, 0.12, 0.32, std('#cfc7b4', 0.5), 0, 0, 0.18, 0.04); box(g, 0.19, 0.07, 0.14, M.chrome, 0, 0, -0.05, 0.01); }
  if (connector === 'usbb') { box(g, 0.18, 0.18, 0.32, std('#cfc7b4', 0.5), 0, 0, 0.18, 0.04); box(g, 0.12, 0.12, 0.12, M.chrome, 0, 0, -0.04, 0.02); }
  scene.add(g); return g;
}
const LOOK = { video: ['#17181a', 0.04], power: ['#17181a', 0.05], vga: ['#3a4a8a', 0.07], usb: ['#cfc7b4', 0.035] };
function addCable(type, a, b, slot) {
  const [color, r] = LOOK[type];
  const x = -6.6 + slot * 0.42; // 全部がスーツケースの幅に収まる間隔
  const rest = [V(x - 0.35, -0.25, 4.85), V(x + 0.35, -0.25, 6.0)]; // 使っていないときはスーツケースの中
  const ends = [a, b].map((connector, i) => ({ connector, port: null, rest: rest[i].clone(), home: rest[i], mesh: makePlug(connector) }));
  const mesh = add(scene, new THREE.BufferGeometry(), std(color, 0.45));
  cables.push({ type, r, ends, mesh, key: '', slot: cables.length });
}
[0, 1].forEach((i) => addCable('video', 'rca', 'rca', i));
[2, 3, 4].forEach((i) => addCable('video', 'rca', 'rca', i));
[5, 6, 7].forEach((i) => addCable('power', 'dc', 'outlet', i));
addCable('vga', 'vga', 'vga', 8);
addCable('video', 'rca', 'rca', 9);
addCable('usb', 'usbb', 'usba', 10);
[11, 12].forEach((i) => addCable('power', 'dc', 'outlet', i));
addCable('video', 'rca', 'rca', 13);
addCable('power', 'dc', 'outlet', 14);
addCable('video', 'rca', 'rca', 15);
addCable('power', 'dc', 'outlet', 16);
[17, 18, 19, 20, 21].forEach((i) => addCable('video', 'rca', 'rca', i)); // 予備のRCA
[22, 23].forEach((i) => addCable('video', 'rca', 'rca', i));
[24, 25, 26].forEach((i) => addCable('power', 'dc', 'outlet', i));
[27, 28, 29].forEach((i) => addCable('video', 'rca', 'rca', i)); // 分配器とプロジェクターを足すぶん
[30, 31, 32].forEach((i) => addCable('power', 'dc', 'outlet', i));

let held = null; // { cable, i, pos, snap }
const flat = (v) => V(v.x, 0, v.z).normalize();
/** 端の位置と、ケーブルが出ていく向き */
function endPose(cable, i) {
  const end = cable.ends[i];
  const port = held?.cable === cable && held.i === i ? held.snap : ports.get(end.port);
  if (port) return { pos: port.pos, dir: port.dir, via: port.via, route: port.route?.kind, offDesk: port.offDesk };
  const pos = held?.cable === cable && held.i === i ? held.pos : end.rest;
  const other = cable.ends[1 - i];
  const to = ports.get(other.port)?.pos ?? other.rest;
  const dir = flat(to.clone().sub(pos));
  return { pos, dir: dir.lengthSq() ? dir : V(0, 0, 1), loose: true };
}
function updateCable(cable) {
  const [a, b] = [endPose(cable, 0), endPose(cable, 1)];
  const key = [a, b].flatMap((p) => [...p.pos.toArray(), ...p.dir.toArray()]).map((v) => v.toFixed(2)).join();
  if (key === cable.key) return;
  cable.key = key;
  [a, b].forEach((p, i) => {
    const m = cable.ends[i].mesh;
    m.position.copy(p.pos); m.lookAt(p.pos.clone().add(p.dir));
  });
  let y = cable.r + 0.005 + cable.slot * 0.004;
  const side = (p) => {
    if (p.loose) return [p.pos.clone().addScaledVector(p.dir, 0.2), p.pos.clone().addScaledVector(p.dir, 0.4).setY(y)];
    const exit = p.pos.clone().addScaledVector(p.dir, 0.3);
    const back = p.dir.y > 0.9 ? V(0, 0, -0.35) : p.dir.clone().multiplyScalar(0.25);
    const down = exit.clone().add(back); down.y = y;
    if (p.offDesk) { // 床に下ろして、机の奥の縁から上がる
      const low = FLOOR + cable.r + 0.01, x = exit.x + cable.slot * 0.03, edge = DESK.z0;
      return [p.pos.clone().addScaledVector(p.dir, 0.2), exit, V(x, p.pos.y - 3, exit.z - 0.2), V(x, low, exit.z + 0.6), V(x, low, edge - 1.4), V(x, -4, edge - 0.5), V(x, 0.25, edge - 0.2), V(x, y, edge + 0.4)];
    }
    const flatOn = (v) => V(v.x, y, v.z);
    if (p.route === 'over') return [p.pos.clone().addScaledVector(p.dir, 0.2), exit, p.via[0], flatOn(p.via[1])];
    if (p.route === 'behind') return [p.pos.clone().addScaledVector(p.dir, 0.2), exit, down, flatOn(p.via[0])];
    return [p.pos.clone().addScaledVector(p.dir, 0.2), exit, down];
  };
  // 両端ともスーツケースの中なら、ケーブルもその中に収める
  const stowed = a.loose && b.loose && a.pos.y < 0 && b.pos.y < 0;
  if (stowed) y = a.pos.y - 0.1 + cable.r + cable.slot * 0.004;
  const [sa, sb] = [side(a), side(b)];
  const mid = sa.at(-1).clone().lerp(sb.at(-1), 0.5);
  mid.z += a.loose && b.loose ? 0.08 : ((cable.slot % 4) - 1.5) * 0.22; mid.y = y;
  const curve = new THREE.CatmullRomCurve3([...sa, mid, ...sb.reverse()], false, 'catmullrom', 0.4);
  cable.mesh.geometry.dispose();
  cable.mesh.geometry = new THREE.TubeGeometry(curve, 80, cable.r, 8);
}

// 持っているプラグが挿せる端子の目印
const rings = new Map([...ports.values()].map((p) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 32), new THREE.MeshBasicMaterial({ color: '#3dff7a', toneMapped: false }));
  m.position.copy(p.pos); m.lookAt(p.pos.clone().add(p.dir)); m.visible = false; scene.add(m);
  return [p.id, m];
}));

/** どこにも挿さっていないケーブルは、スーツケースに戻る */
function tidy(cable) {
  if (cable.ends.every((e) => !e.port)) cable.ends.forEach((e) => e.rest.copy(e.home));
}
function unplugAll() {
  for (const c of cables) for (const e of c.ends) { e.port = null; e.rest.copy(e.home); }
}
/** プリセット: 機材を出して並べ、配線する */
function applyExample(key) {
  const example = EXAMPLES[key];
  unpackAll(); unplugAll();
  mixerSwitch = kpSwitch = p10Switch = true; dvjs.forEach((u) => { u.on = true; });
  kp.video = example.video;
  for (const item of items) {
    if (!(item.name in example.gear)) { stow(item); if (cordOf(item.root)) cordOf(item.root).visible = false; continue; }
    const at = example.gear[item.name];
    if (at) moveItem(item, { x: at[0], z: at[1] });
  }
  // プレーヤーにディスクが無ければ、バインダーから入れて再生する
  DECKS.forEach((place, n) => {
    if (!discAt(shelf, place)) {
      const pocket = POCKETS.find((p) => discAt(shelf, p));
      if (pocket) moveDisc(shelf, discAt(shelf, pocket).id, place);
    }
    deckState[n] = discAt(shelf, place) ? 'play' : 'nodisc';
  });
  dvjs.forEach((u) => { u.dvj.playing = true; });
  // 端子の形が合う、空いているケーブルを使う
  const free = [...cables];
  for (const pair of example.wires) {
    const i = free.findIndex((c) => pair.every((id, end) => c.ends[end].connector === ports.get(id).connector));
    if (i < 0) { console.warn('ケーブルが足りない', pair); continue; }
    const [cable] = free.splice(i, 1);
    pair.forEach((id, end) => { cable.ends[end].port = id; });
  }
}

/** プロジェクターを3台にする。分配器も出して、1台目に入っていた映像を3台に分ける */
function addProjectors() {
  for (const item of items) {
    if (!item.packed || !['分配器 VSP4', '電源タップ 2'].includes(item.name)) continue;
    takeOut(item);
    if (cordOf(item.root)) cordOf(item.root).visible = true;
    moveItem(item, item.home);
  }
  projectors.forEach((p) => { if (!p.root.visible) stowProjector(p, false); });
  vspOn = true;
  const cableAt = (id) => cables.find((c) => c.ends.some((e) => e.port === id));
  const unplug = (c) => c?.ends.forEach((e) => { e.port = null; e.rest.copy(e.home); });
  const wire = (a, b) => {
    const pair = [a, b];
    const cable = cables.find((c) => c.ends.every((e, i) => !e.port && e.connector === ports.get(pair[i]).connector));
    if (cable) pair.forEach((id, i) => { cable.ends[i].port = id; });
    return !!cable;
  };
  // 1台目に直接つないでいた映像は、分配器の入力へ付け替える
  const direct = cableAt('projector.in'), from = direct?.ends.find((e) => e.port !== 'projector.in')?.port;
  if (from && !from.startsWith('vsp.')) {
    unplug(direct);
    unplug(cableAt('vsp.in'));
    wire(from, 'vsp.in');
  }
  const mixerOnDesk = !items.find((i) => i.name === 'ミキサー').packed;
  if (!cableAt('vsp.in') && mixerOnDesk && !cableAt('mixer.out1')) wire('mixer.out1', 'vsp.in');
  let short = false;
  projectors.forEach((p, i) => {
    const input = `${p.device}.in`, out = `vsp.out${i + 1}`;
    if (cableAt(input)?.ends.some((e) => e.port === out)) return;
    unplug(cableAt(input)); unplug(cableAt(out));
    short = !wire(out, input) || short;
  });
  // 電源は空いているコンセントから
  for (const id of ['vsp.ac', ...projectors.map((p) => `${p.device}.ac`)]) {
    if (cableAt(id)) continue;
    const outlet = [...ports.keys()].find((k) => /^tap2?\.\d/.test(k) && !cableAt(k)
      && !items.find((i) => i.name === (k.startsWith('tap2') ? '電源タップ 2' : '電源タップ')).packed);
    short = !outlet || !wire(id, outlet) || short;
  }
  say(short ? 'ケーブルかコンセントが足りず、一部はつないでいない' : 'プロジェクター3台と分配器をつないだ');
}

// ---------- 音 ----------

// ---------- 照明 ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#554433', 1);
const sun = new THREE.DirectionalLight('#fff4e0', 1.8);
sun.position.set(-4, 9, 4);
const lamp = new THREE.SpotLight('#ffc878', 0, 20, 0.75, 0.7, 1.2);
lamp.position.set(1.5, 6, 2.5);
const spill = new THREE.PointLight('#8fa4ff', 0, 160, 1.2); // スクリーンの照り返し
spill.position.set(SCREEN_AT.x, SCREEN_AT.y, WALL_Z + 14);
for (const l of [sun, lamp]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0005; }
Object.assign(sun.shadow.camera, { left: -43, right: 17, top: 9, bottom: -9 });
scene.add(hemi, sun, lamp, spill);
function setLight(mode) {
  const day = mode === 'day';
  night = !day;
  // 影を落とすのは点いている明かりだけ。消えた明かりの影は作られず、描画全体が失敗する
  sun.castShadow = day; lamp.castShadow = !day; renderer.shadowMap.needsUpdate = true;
  hemi.intensity = day ? 0.9 : 0.12; sun.intensity = day ? 1.6 : 0; lamp.intensity = day ? 0 : 11; screenMats.forEach((m) => m.color.setScalar(day ? 1 : 1.9)); spill.intensity = day ? 0 : 260; djLamp.intensity = day ? 0 : 700;
  for (const p of projectors) p.beam.userData.dark = !day;
  scene.environmentIntensity = day ? 0.55 : 0.12;
  scene.background = new THREE.Color(day ? '#bdb6a6' : '#07060a');
  // 1つのボタンで切り替える。字は今の状態、明るいときは黄色
  const button = document.querySelector('[data-light]');
  button.textContent = day ? '照明：明るい' : '照明：暗い'; button.classList.toggle('on', day);
}
const mark = (key, value) => document.querySelectorAll(`[data-${key}]`).forEach((b) => b.classList.toggle('on', b.dataset[key] === value));

// ---------- 視点 ----------
// ふだんはミキサーに寄った表。ドラッグで回せて、ボタンで決まった位置に戻る
const VIEWS = {
  mixer: { pos: V(0, 9, 5.3), target: V(0, 2.6, 1.75) },
  back: { pos: V(0, 16, -22), target: V(0, 2, -3) },
  load: { pos: V(2, 22, 15.2), target: V(2, 1, 3.5) }, // 表と同じ角度で、仮置き台まで見える位置
};
let fly = null;
function setView(name) {
  fly = VIEWS[name]; mark('view', name === 'load' ? 'mixer' : name);
}
controls.addEventListener('start', () => { fly = null; });
document.getElementById('bar').onclick = (e) => {
  const d = e.target.dataset;
  if (d.view) setView(d.view);
  if (d.light) setLight(night ? 'day' : 'night');
  if (d.mode === 'place') setPlacing(!placing);
};
addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat) return; setView(camera.position.z > 0 ? 'back' : 'mixer');
});

// ---------- キーで左右移動とズーム ----------
// A・D か ←・→ で机に沿って左右へ、W・S か ↑・↓ でズーム。向きは変えない。Shiftで速くなる
const held_keys = new Set();
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  held_keys.add(e.code);
});
addEventListener('keyup', (e) => held_keys.delete(e.code));
addEventListener('blur', () => held_keys.clear());
function slide(dx) {
  const to = controls.target.clone();
  to.x = THREE.MathUtils.clamp(to.x + dx, -36, 14);
  camera.position.add(to.clone().sub(controls.target));
  controls.target.copy(to);
}
function moveByKeys(dt) {
  const k = (...codes) => (codes.some((c) => held_keys.has(c)) ? 1 : 0);
  const side = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
  const zoom = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  if (!side && !zoom) return;
  // 視点の移動中なら、行き先まで済ませてから動かす
  if (fly) { camera.position.copy(fly.pos); controls.target.copy(fly.target); fly = null; }
  const fast = k('ShiftLeft', 'ShiftRight') ? 2.3 : 1;
  // 机の長い辺と平行にだけ動く。裏から見ているときは左右が逆になる
  const dir = Math.sign(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).x) || 1;
  slide(dir * side * 7 * fast * dt);
  const offset = camera.position.clone().sub(controls.target);
  offset.setLength(THREE.MathUtils.clamp(offset.length() * Math.exp(-zoom * 1.3 * fast * dt), controls.minDistance, controls.maxDistance));
  camera.position.copy(controls.target).add(offset);
}

// トラックパッドやホイールの横スクロールでも左右に動く。OrbitControlsより先に受けて、ズームさせない
addEventListener('wheel', (e) => {
  if (e.target !== renderer.domElement || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault(); e.stopPropagation(); // ブラウザの「戻る」も止める
  fly = null;
  const pixels = e.deltaX * (e.deltaMode === 1 ? 16 : 1); // 行単位で送るマウスがある
  const perPixel = 2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
  const dir = Math.sign(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).x) || 1;
  slide(dir * pixels * perPixel);
}, { capture: true, passive: false });

// ---------- PCスタンド ----------
// 幅235、脚303、腕255mm。高さは235・265・295・315・345mmの5段で、横のノブで変える
const STAND_H = [235, 265, 295, 315, 345];
let standStep = 0;
const standH = () => STAND_H[standStep] * MM; // 腕の付け根の高さ
const STAND_TILT = 10 * Math.PI / 180; // 腕は手前が下がる
pc.laptop.rotation.order = 'YXZ';
const steel = std('#141518', 0.42, 0.55), felt = std('#0c0c0e', 0.95);
const stand = group(12.3, 0, -0.5);
const standFrame = new THREE.Group(); stand.add(standFrame);
const standKnobs = [0.3, 0.74].map((at) => {
  const holder = new THREE.Group(); stand.add(holder);
  const knobMesh = cyl(holder, 15 * MM, 16 * MM, felt, 0, 0, 0);
  knobMesh.rotation.z = Math.PI / 2;
  knobMesh.userData = { tip: 'PCスタンドの高さを変える', press: () => { standStep = (standStep + 1) % STAND_H.length; buildStand(); addWear(stand);say(`スタンドの高さ ${STAND_H[standStep]}mm`); moveItem(standItem, where(standItem)); } };
  buttons.push(knobMesh);
  return { holder, at };
});
function buildStand() {
  standFrame.traverse((m) => m.geometry?.dispose());
  standFrame.clear();
  const h = standH(), back = -151.5 * MM, half = 117.5 * MM;
  for (const side of [-1, 1]) {
    const x = side * (half - 17 * MM);
    box(standFrame, 34 * MM, 4 * MM, 303 * MM, steel, x, 2 * MM, 0, 0.01); // 脚
    const arm = new THREE.Group(); // 原点は付け根の上の角
    arm.position.set(0, h, back); arm.rotation.x = STAND_TILT; standFrame.add(arm);
    box(arm, 34 * MM, 4 * MM, 255 * MM, felt, x, -2 * MM, 127.5 * MM, 0.01); // 腕の上面
    box(arm, 34 * MM, 18 * MM, 5 * MM, steel, x, 7 * MM, 253 * MM, 0.01); // 前の爪
    // 腕の側面は、付け根が太くて先が細い
    const web = new THREE.Shape([[0, 0], [255, 0], [255, -14], [55, -46], [0, -46]].map(([z, y]) => new THREE.Vector2(z * MM, y * MM)));
    const webMesh = add(arm, new THREE.ExtrudeGeometry(web, { depth: 4 * MM, bevelEnabled: false }), steel, side * half + 2 * MM, -2 * MM, 0);
    webMesh.rotation.y = -Math.PI / 2;
    const post = h - 52 * MM * Math.sin(STAND_TILT) - 4 * MM;
    box(standFrame, 4 * MM, post, 52 * MM, steel, side * half, post / 2, back + 26 * MM, 0.01); // 支柱
    box(standFrame, 4 * MM, 30 * MM, 95 * MM, steel, side * half, 15 * MM, back + 47 * MM, 0.01);
    for (let y = 55; y < STAND_H[standStep] - 40; y += 30) {
      const hole = cyl(standFrame, 4 * MM, 5 * MM, std('#77777c', 0.6), side * half, y * MM, back + 34 * MM); hole.rotation.z = Math.PI / 2;
    }
  }
  for (const { holder, at } of standKnobs) {
    const rod = cyl(standFrame, 6 * MM, half * 2, steel, 0, h * at, back + 16 * MM); rod.rotation.z = Math.PI / 2;
    holder.position.set(half + 9 * MM, h * at, back + 16 * MM);
  }
}
buildStand();

// ---------- 配置を変える ----------
// このモードの間は、机の上の機材をつかんで置き直せる。Q・E で向きを変える
// 飾り（飲み物とテープ）。[名前, 形, 半径, x, z, 種類]。テープを先に並べる
const props = [['黒ガムテープ', gaffaTape, 70, 4.25, 2.85, 'tape'], ['緑の養生テープ', yojoTape, 57, -5, 2.85, 'tape'], ['ハイネケン', heineken, 33, 4.25, 2.85, 'drink'], ['レッドブル', redbull, 27, -2.8, 2.8, 'drink'], ['ウーロンハイ', oolongHigh, 40, 6.1, 2.85, 'drink']]
  .map(([name, build, r, x, z, prop]) => { const root = group(x, 0, z); root.add(build()); return { name, root, w: 2 * r * MM, d: 2 * r * MM, prop }; });
const items = [
  { name: 'ミキサー', root: mixer, w: 225 * MM, d: 295 * MM },
  { name: 'entrancer', root: kpGroup, w: KP_SIZE.w, d: KP_SIZE.d },
  { name: 'DVD 1', root: dvd1.group, w: DW, d: DD },
  { name: 'DVD 2', root: dvd2.group, w: DW, d: DD },
  { name: 'モニター', root: mon, w: 3.4, d: 1.9, cz: -0.25 },
  { name: 'PCスタンド', root: stand, w: 250 * MM, d: 303 * MM },
  { name: 'ノートPC', root: pc.laptop, w: pcLayout.laptop.w * MM, d: pcLayout.laptop.d * MM, y: 0, on: true },
  { name: 'コンソール', root: pc.console, w: pcLayout.console.w * MM, d: pcLayout.console.d * MM },
  { name: '変換器', root: pc.conv, w: pcLayout.conv.w * MM, d: pcLayout.conv.d * MM },
  { name: '電源タップ', root: tap, w: 419 * MM, d: 43.5 * MM },
  { name: '電源タップ 2', root: tap2, w: 419 * MM, d: 43.5 * MM },
  { name: 'P-10', root: p10Group, w: P10_SIZE.w, d: P10_SIZE.d },
  ...dvjs.map((u) => ({ name: u.name, root: u.group, w: DVJ_SIZE.w, d: DVJ_SIZE.d + 1, cz: 0.1 })), // 出てきたディスクと放熱フィンのぶん
  { name: 'DVDバインダー', root: binder.root, w: BINDER_CLOSED.w, d: BINDER_CLOSED.d },
  { name: '書画カメラ', root: ocGroup, w: 10.2, d: 300 * MM, cz: 15 * MM }, // 確認モニターと置き場の箱まで含む
  { name: '分配器 VSP4', root: vspGroup, w: VSP.w, d: VSP.d + 0.3, extra: true }, // 搬入の完了には要らない
  ...props,
];
const footprint = (i) => ({ x: i.root.position.x, z: i.root.position.z, ry: i.root.rotation.y, w: i.w, d: i.d, cz: i.cz });
const standItem = items.find((i) => i.root === stand), laptopItem = items.find((i) => i.root === pc.laptop);
// 机に置いた機材の接地影（スタンドは脚だけなので付けない）
const shadows = new Map(items.filter((i) => i !== standItem).map((i) => {
  const s = contactShadow(i.w, i.d);
  s.position.set(0, 0.008 - (i.root.position.y || 0), i.cz ?? 0);
  i.root.add(s); return [i, s];
}));
for (const i of items) i.home = { x: i.root.position.x, z: i.root.position.z, ry: i.root.rotation.y, on: i.on };
let placing = false, chosen = null, moving = null;
let pull = null, pjPull = false; // 棚の絵／プロジェクターをつかんでいる
const shelfTray = document.getElementById('shelf');
const mat = new THREE.MeshBasicMaterial({ color: '#3dff7a', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false });
const mark2d = add(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
mark2d.castShadow = mark2d.receiveShadow = false;
const mounted = (item) => item === laptopItem && item.on && !item.packed;
// ドリンクがテープの穴に立っているか
const apart = (a, b) => Math.hypot(a.root.position.x - b.root.position.x, a.root.position.z - b.root.position.z);
const nested = (a, b) => ((a.prop === 'tape' && b.prop === 'drink') || (a.prop === 'drink' && b.prop === 'tape')) && apart(a, b) < 0.05;
const blocked = (item) => !mounted(item) && items.some((other) => other !== item && !other.packed && !mounted(other) && !nested(item, other) && overlaps(footprint(item), footprint(other)));
function showMark() {
  mark2d.visible = (placing || !!moving) && !!chosen && !chosen.packed;
  if (!mark2d.visible) return;
  const f = footprint(chosen);
  mark2d.position.set(f.x + Math.sin(f.ry) * (f.cz ?? 0), 0.03, f.z + Math.cos(f.ry) * (f.cz ?? 0));
  mark2d.rotation.y = f.ry; mark2d.scale.set(f.w + 0.3, 1, f.d + 0.3);
  mat.color.set(blocked(chosen) ? '#ff4a3d' : '#3dff7a');
}
/** 載っているPCを、スタンドの腕の上へ。手前の爪に寄せる */
function seatLaptop() {
  const ry = stand.rotation.y, along = 121.5 * MM; // 付け根から腕に沿った距離
  const ahead = -151.5 * MM + along * Math.cos(STAND_TILT);
  pc.laptop.rotation.set(STAND_TILT, ry, 0);
  pc.laptop.position.set(stand.position.x + Math.sin(ry) * ahead, standH() - along * Math.sin(STAND_TILT), stand.position.z + Math.cos(ry) * ahead);
  pc.laptop.updateWorldMatrix(true, true);
}
function moveItem(item, { x, z, ry = item.root.rotation.y, on = item.on }) {
  item.on = on;
  const inside = item.prop === 'tape' && !item.packed ? items.filter((d) => d.prop === 'drink' && !d.packed && nested(item, d)) : [];
  if (item.prop === 'drink' && !item.packed) {
    // テープの上に持ってくると、空いていれば穴に収まる
    const tape = items.find((t) => t.prop === 'tape' && !t.packed && Math.hypot(t.root.position.x - x, t.root.position.z - z) < t.w / 2
      && !items.some((d) => d !== item && d.prop === 'drink' && !d.packed && nested(t, d)));
    if (tape) ({ x, z } = tape.root.position);
  }
  if (!mounted(item)) {
    if (item === laptopItem) item.root.rotation.x = 0;
    item.root.rotation.y = ry;
    const to = keepOn({ ...footprint(item), x, z }, DESK);
    item.root.position.x = to.x; item.root.position.z = to.z;
    if (item === laptopItem && !item.packed) item.root.position.y = item.y;
  }
  for (const drink of inside) { drink.root.position.x = item.root.position.x; drink.root.position.z = item.root.position.z; }
  item.root.updateWorldMatrix(true, true);
  if (mounted(laptopItem) && (item === laptopItem || item === standItem)) seatLaptop();
  for (const port of ports.values()) {
    placePort(port);
    const ring = rings.get(port.id);
    ring.position.copy(port.pos); ring.lookAt(port.pos.clone().add(port.dir));
  }
  if (cordOf(item.root)) layCord(item.root);
  showMark();
}
/** 置けない場所なら、動かす前に戻す */
function settle(item, from) {
  const reason = blocked(item) ? 'ほかの機材と重なる' : null;
  if (reason) { say(reason); moveItem(item, from); }
}
const where = (item) => ({ x: item.root.position.x, z: item.root.position.z, ry: item.root.rotation.y, on: item.on });
/** つかんでいる機材をポインタの位置へ。PCはスタンドの近くで上に載る */
function dragTo(item) {
  if (!ray.ray.intersectPlane(deskPlane, hit)) return;
  const x = hit.x + moving.dx, z = hit.z + moving.dz;
  // 腕のすき間を指しても載るように、腕の高さでも近さを見る
  const near = (px, pz) => Math.hypot(px - stand.position.x, pz - stand.position.z) < 2.4;
  const arms = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -standH()), V(0, 0, 0));
  const on = item === laptopItem && !standItem.packed && (ray.intersectObject(stand, true).length > 0 || near(x, z) || (!!arms && near(arms.x, arms.z)));
  moveItem(item, { x, z, on: item === laptopItem ? on : item.on });
}
moveItem(laptopItem, where(laptopItem));
function itemAt() {
  let o = ray.intersectObjects(items.map((i) => i.root), true)[0]?.object;
  while (o) { const found = items.find((i) => i.root === o); if (found) return found; o = o.parent; }
  return null;
}
/** 棚を開いている間は、机の機材をドラッグで動かせて、棚へ戻せる */
function setPlacing(on) {
  placing = on; chosen = moving = null; showMark();
  document.querySelector('[data-mode=place]').classList.toggle('on', on);
  document.body.classList.toggle('shelf-open', on);
  shelfTray.hidden = !on;
  if (on) { binder.state.open = false; renderCase(); }
}
function resetPlaces() {
  for (const i of items) if (!i.packed) moveItem(i, i.home);
}
addEventListener('keydown', (e) => {
  if (ocDrag && (e.code === 'KeyQ' || e.code === 'KeyE')) { doc.rotate(ocDrag.it, (e.code === 'KeyQ' ? -1 : 1) * Math.PI / 12); return; }
  if (e.code === 'KeyQ' || e.code === 'KeyE') turnChosen(e.code === 'KeyQ' ? 1 : -1);
});
function turnChosen(way) {
  if (!chosen || !(placing || moving)) return;
  const from = where(chosen);
  moveItem(chosen, { ...from, ry: from.ry + way * Math.PI / 12 });
  if (!moving) settle(chosen, from); // 持っている間は、離すときに確かめる
}

// ---------- 搬入 ----------
// 机の手前の台にスーツケースがある。押すと機材メニューが開き、選んだ機材を机へ運んで置く。しまうのもここから
const BENCH = { x: 0.2, z: 5.6, w: 14, d: 2.2, top: -1.2 }; // 机の手前。中身の面が天板とほぼ同じ高さ
const bench = group(BENCH.x, 0, BENCH.z);
box(bench, BENCH.w, 0.3, BENCH.d, M.dark, 0, BENCH.top - 0.15, 0);
for (const x of [-BENCH.w / 2 + 0.5, BENCH.w / 2 - 0.5]) box(bench, 0.3, BENCH.top - FLOOR, BENCH.d - 0.6, M.dark, x, (BENCH.top + FLOOR) / 2, 0);
const HIDDEN_Y = -500; // しまった機材は、ずっと下に置いて触れないようにする
let loading = false;
for (const i of items) i.y ??= i.root.position.y;

// 開いたスーツケース（アルミの外装に黒いウレタン）。ふたは手前に垂らして、机の邪魔にしない
const suitcase = group(BENCH.x, BENCH.top, BENCH.z);
{
  const shell = std('#b4b8be', 0.6, 0.85), foam = std('#3a3b42', 1), W = 15.4, D = 2.8, H = 1;
  shell.roughnessMap = brushedTexture(); // アルミのヘアライン
  foam.bumpMap = grainTexture([8, 2]); foam.bumpScale = 3;
  box(suitcase, W, 0.2, D, shell, 0, 0.1, 0, 0.08);
  for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) box(suitcase, 0.3, H, D, shell, x, H / 2, 0, 0.1);
  for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) box(suitcase, W, H, 0.2, shell, 0, H / 2, z, 0.08);
  box(suitcase, W - 0.6, 0.7, D - 0.4, foam, 0, 0.5, 0, 0.05);
  const lid = new THREE.Group(); lid.position.set(0, H, D / 2 + 0.05); lid.rotation.x = 2.85; suitcase.add(lid);
  box(lid, W, D, 0.3, shell, 0, D / 2, 0, 0.1);
}
const onSuitcase = () => ray.intersectObject(suitcase, true).length > 0;
/** 機材をしまう、出す */
function stow(item) {
  item.packed = true; item.root.visible = false; item.root.position.y = HIDDEN_Y;
  if (item === laptopItem) item.on = false;
  moveItem(item, where(item));
}
function takeOut(item) {
  item.packed = false; item.root.visible = true; item.root.position.y = item.y;
}
function stowProjector(p, on) {
  p.root.visible = !on; p.root.position.y = on ? HIDDEN_Y : p.y;
  if (p.extra) p.stand.visible = p.wall.visible = !on; // 1台目のスタンドとスクリーンは常設
  for (const port of ports.values()) {
    if (port.device !== p.device) continue;
    placePort(port);
    const ring = rings.get(port.id); ring.position.copy(port.pos);
  }
}
const DEVICE = { 'P-10': 'p10', 'DVJ-1000 1': 'dvj1', 'DVJ-1000 2': 'dvj2', '電源タップ 2': 'tap2', 書画カメラ: 'oc', ミキサー: 'mixer', 'DVD 1': 'dvd1', 'DVD 2': 'dvd2', モニター: 'monitor', ノートPC: 'laptop', コンソール: 'console', 変換器: 'conv', 電源タップ: 'tap', プロジェクター: 'projector', 'プロジェクター 2': 'projector2', 'プロジェクター 3': 'projector3', '分配器 VSP4': 'vsp', entrancer: 'kp' };
/** しまう機材に挿さっているケーブルを抜く（タップなら、そこに挿した電源も） */
function unplugDevice(device) {
  for (const c of cables) {
    for (const e of c.ends) {
      if (!e.port || ports.get(e.port).device !== device) continue;
      const at = ports.get(e.port).pos; // 反対側が挿さっていれば、端は机に置く
      e.rest.set(at.x, 0.1, at.z + 0.8).clamp(V(DESK.x0, 0.1, DESK.z0), V(DESK.x1, 0.1, DESK.z1));
      e.port = null;
    }
    tidy(c);
  }
}
/** 全部出して、元の場所に置いた状態にする */
function unpackAll() {
  loading = false; moving = null; closeCase();
  for (const i of items) if (i.packed) takeOut(i);
  // しまう2台目・3台目のケーブルは、両端とも抜いてスーツケースに戻す
  for (const c of cables) {
    if (!c.ends.some((e) => projectors.some((p) => p.extra && ports.get(e.port)?.device === p.device))) continue;
    for (const e of c.ends) { e.port = null; e.rest.copy(e.home); }
  }
  projectors.forEach((p) => stowProjector(p, p.extra));
  tap.visible = cord.visible = cord2.visible = true;
  resetPlaces();
}
function startLoadIn() {
  unpackAll(); unplugAll(); setPlacing(false);
  // ディスクは全部バインダーにしまった状態から
  DECKS.forEach((place, n) => {
    const disc = discAt(shelf, place);
    if (disc) moveDisc(shelf, disc.id, POCKETS.find((p) => !discAt(shelf, p)));
    deckState[n] = 'nodisc';
  });
  binder.state.open = false;
  loading = true;
  items.forEach(stow); cord.visible = cord2.visible = false;
  projectors.forEach((p) => stowProjector(p, true));
  setView('load');
  openCase();
  say('下の棚から机へドラッグして出す');
}

// ---------- 機材の棚 ----------
// まだ出していない機材が絵で並ぶ。机へドラッグすると出て、机から棚へドラッグするとしまう
const caseEntries = () => [
  ...items.map((item) => ({ name: item.name, item, inside: !!item.packed })),
  ...projectors.map((p) => ({ name: p.name, projector: p, inside: !p.root.visible })),
];
const pictures = new Map();
function pictureOf(c) {
  if (!pictures.has(c.name)) { pictures.set(c.name, thumbnail(renderer, scene.environment, c.item?.root ?? c.projector.root)); resize(); }
  return pictures.get(c.name);
}
function renderCase() {
  const list = caseEntries().filter((c) => c.inside);
  shelfTray.querySelector('h2').textContent = list.length ? `机へドラッグして出す（残り ${list.length} 点）・机の機材はここへ戻せる` : '机の機材をここへドラッグすると、しまえる';
  shelfTray.querySelector('ul').replaceChildren(...list.map((c) => {
    const li = document.createElement('li'), img = document.createElement('img'), name = document.createElement('span');
    img.src = pictureOf(c); img.alt = ''; img.draggable = false;
    name.textContent = c.name; li.dataset.name = c.name;
    li.append(img, name);
    return li;
  }));
}
function openCase() { setPlacing(true); }
function closeCase() { setPlacing(false); }
shelfTray.querySelector('header button').onclick = closeCase;
shelfTray.querySelector('.tools').onclick = (e) => {
  const d = e.target.dataset;
  if (d.load) { startLoadIn(); return; }
  if (d.wire === 'clear') { unplugAll(); return; }
  if (d.add) { addProjectors(); renderCase(); checkDone(); return; }
  if (d.place === 'reset') unpackAll();
  else if (d.wire) applyExample(d.wire);
  else return;
  if (d.wire) setView('mixer');
  openCase(); // 全部出すと棚は閉じるので、開き直す
};
function checkDone() {
  if (!loading || caseEntries().some((c) => c.inside && !c.item?.prop && !c.item?.extra && !c.projector?.extra)) return;
  loading = false; closeCase(); say('全部出しました。次は配線'); setView('mixer');
}
/** 出す。机に置くものは指（ポインタ）に付いてくるので、離した所に置く */
function fromCase(c) {
  if (c.projector) { stowProjector(c.projector, false); say(`${c.name}をスタンドに載せた`); renderCase(); checkDone(); return; }
  const { item } = c;
  takeOut(item);
  if (cordOf(item.root)) cordOf(item.root).visible = true;
  moveItem(item, { ...item.home, on: item.on === undefined ? undefined : item.home.on && !standItem.packed });
  chosen = item; moving = { item, fromCase: true, dx: 0, dz: 0 };
  showMark(); renderCase();
}
/** しまう */
function intoCase(c) {
  unplugDevice(DEVICE[c.name]);
  if (c.projector) stowProjector(c.projector, true);
  else {
    if (c.item === standItem && mounted(laptopItem)) moveItem(laptopItem, { ...where(laptopItem), on: false });
    if (c.item.root === binder.root) binder.state.open = false;
    stow(c.item);
    if (cordOf(c.item.root)) cordOf(c.item.root).visible = false;
    if (chosen === c.item) chosen = null;
    showMark();
  }
  say(`${c.name}を棚にしまった`);
  if (placing) renderCase();
}
/** 持ち上げた機材を、置かずに棚へ戻す */
function putBack() {
  const { item } = moving; moving = null;
  stow(item); if (cordOf(item.root)) cordOf(item.root).visible = false;
  chosen = null; showMark();
  if (placing) renderCase();
}
/** 棚から出した機材を机に置く。置けないときは棚へ戻る */
function putDown(done) {
  const { item } = done;
  const onDesk = ray.ray.intersectPlane(deskPlane, hit) && hit.x > DESK.x0 - 1 && hit.x < DESK.x1 + 1 && hit.z > DESK.z0 - 1 && hit.z < DESK.z1 + 0.6;
  const reason = !onDesk && !mounted(item) ? '机の上で離すと置ける' : blocked(item) ? 'ほかの機材と重なる' : null;
  if (reason) { say(reason); moving = done; putBack(); return; }
  chosen = item; showMark(); // そのまま ⟲ ⟳ で向きを直せる
  checkDone();
}
const overShelf = (e) => !shelfTray.hidden && e.clientY >= shelfTray.getBoundingClientRect().top;
/** 指で持っている機材は、指の少し上に出す */
const lifted = (e) => (e.pointerType === 'touch' && moving?.fromCase ? { clientX: e.clientX, clientY: e.clientY - 40 } : e);

// 棚の絵をつかむ。横になぞると棚が流れ、上（机のほう）へ引くと出る
shelfTray.querySelector('ul').addEventListener('pointerdown', (e) => {
  const card = e.target.closest('li');
  if (card && e.button === 0 && !secondFinger(e)) pull = { name: card.dataset.name, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (!pull || secondFinger(e)) return;
  const dx = e.clientX - pull.x, dy = e.clientY - pull.y;
  if (Math.hypot(dx, dy) < 8 || (e.pointerType === 'touch' && Math.abs(dx) > -dy)) return;
  const entry = caseEntries().find((c) => c.name === pull.name && c.inside);
  pull = null;
  if (entry) fromCase(entry);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  if (pull && type === 'pointerup' && !secondFinger(e)) say('机へドラッグして出す');
  pull = null;
});
addEventListener('keydown', (e) => { if (e.code === 'Escape') { if (moving?.fromCase) putBack(); else closeCase(); } });

// ---------- 操作 ----------
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), hit = V(0, 0, 0);
const tbarPlane = new THREE.Plane(V(0, 1, 0), -(TOP + layout.fader.lever - 0.55)), dragPlane = new THREE.Plane(V(0, 1, 0), -0.6), deskPlane = new THREE.Plane(V(0, 1, 0), -0.1), discPlane = new THREE.Plane(V(0, 1, 0), -0.7);
const tip = document.getElementById('tip'), toast = document.getElementById('toast');
let dragging = false, turning = null, pressed = null, toastTimer;
function say(text) {
  toast.textContent = text; toast.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.style.display = 'none'; }, 1800);
}
function aim(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
}
const screenOf = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
const dist = (v, e) => { const s = screenOf(v); return Math.hypot(s.x - e.clientX, s.y - e.clientY); };
/** しまった機材の端子は、視点を回して下のほうが見えても触れない */
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const facing = (port) => shown(port.owner) && (port.dir.y > 0.9 || port.dir.dot(camera.position.clone().sub(port.pos)) > 0);
function nearestPort(e, radius, ok = () => true) {
  let best = null, d = radius;
  for (const p of ports.values()) {
    if (!facing(p) || !ok(p)) continue;
    const x = dist(p.pos, e); if (x < d) { d = x; best = p; }
  }
  return best;
}
function nearestPlug(e, radius = touchy ? 36 : 28) {
  let best = null, d = radius;
  for (const cable of cables) cable.ends.forEach((end, i) => {
    const port = ports.get(end.port);
    if (port && !facing(port)) return; // 裏側の端子は回り込まないと触れない
    const { pos, dir } = endPose(cable, i);
    const x = dist(pos.clone().addScaledVector(dir, 0.12), e);
    if (x < d) { d = x; best = { cable, i, d: x }; }
  });
  return best;
}
/** 指している所に、操作できる部品があるか */
const onControl = () => !!(hitPart([...buttons, ...knobs]) || ray.intersectObject(tbar, true).length || ray.intersectObject(slider, true).length
  || dvjs.some((u) => powered(u.id) && ray.intersectObject(u.m.slider, true).length) || onJog() || padAt() || screenHit()
  || ocPick() || ray.intersectObjects(takable()).length);
/** 触って抜くプラグ。ボタンやつまみの上では、プラグそのものを指したときだけ（近いだけでは抜かない）。呼ぶ前に aim する */
function plugUnder(e) {
  const plug = nearestPlug(e);
  if (!plug || plug.d < 8 || !onControl()) return plug;
  return ray.intersectObject(plug.cable.ends[plug.i].mesh, true).length ? plug : null;
}
function showTip(e, text) {
  tip.style.display = text ? 'block' : 'none';
  if (!text) return;
  tip.textContent = text;
  if (e.pointerType === 'touch') { // 指に隠れないように、上の中央寄りへ
    tip.style.left = `${THREE.MathUtils.clamp(e.clientX - tip.offsetWidth / 2, 4, innerWidth - tip.offsetWidth - 4)}px`;
    tip.style.top = `${Math.max(4, e.clientY - 64)}px`;
  } else { tip.style.left = `${e.clientX + 14}px`; tip.style.top = `${e.clientY + 14}px`; }
}

function moveHeld(e) {
  aim(e);
  const { cable, i } = held;
  if (ray.ray.intersectPlane(dragPlane, hit)) held.pos.copy(hit).clamp(V(DESK.x0, 0.6, DESK.z0), V(DESK.x1, 0.6, DESK.z1));
  const ok = (p) => canPlug(cables, cable.ends[i], p);
  held.snap = nearestPort(e, touchy ? 56 : 40, ok);
  // プロジェクターは机から離れていて端子が小さく見えるので、本体に重ねても挿せる
  const aimed = held.snap ? null : onProjector();
  if (aimed) held.snap = [...ports.values()].find((p) => p.device === aimed.device && ok(p)) ?? null;
  showTip(e, held.snap?.name ?? PLUG_NAME[cable.ends[i].connector]);
}

const overBinder = () => ray.intersectObject(binder.body, true).length > 0 || ray.intersectObjects(takable().filter((m) => POCKETS.includes(shelf[m.userData.id]))).length > 0;

/** 指している操作部品。一番手前の当たりから持ち主をたどる */
function hitPart(list) {
  let o = ray.intersectObjects(list)[0]?.object;
  while (o && !list.includes(o)) o = o.parent;
  if (o === powerSwitch && camera.position.z > 0) return undefined;
  return o;
}

// ---------- 指の操作 ----------
// 1本目の指が機材を触る。2本目は視点だけ（開いて寄る・2本で横にずらす）
const secondFinger = (e) => e.pointerType === 'touch' && e.isPrimary === false;
let lastTap = { at: 0, x: 0, y: 0 };
function doubleTap(e) {
  const yes = e.timeStamp - lastTap.at < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
  lastTap = { at: yes ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
  return yes;
}
/** 触った部品の名前を出す（マウスの重ね表示のかわり） */
function touchName(e) {
  const plug = plugUnder(e);
  const part = plug ? undefined : hitPart([...buttons, ...knobs]);
  showTip(e, plug ? PLUG_NAME[plug.cable.ends[plug.i].connector] : part?.userData.tip ?? null);
}
const fingers = new Map();
const middleX = () => [...fingers.values()].reduce((sum, p) => sum + p.x, 0) / fingers.size;
renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') fingers.set(e.pointerId, { x: e.clientX }); });
addEventListener('pointermove', (e) => {
  const finger = fingers.get(e.pointerId);
  if (!finger) return;
  const before = middleX();
  finger.x = e.clientX;
  if (fingers.size !== 2 || !controls.enabled) return;
  fly = null;
  // 指の下の机がついてくる速さ
  const perPixel = 2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
  const dir = Math.sign(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).x) || 1;
  slide(-dir * (middleX() - before) * perPixel);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => fingers.delete(e.pointerId));
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault()); // 長押しのメニューを出さない

const turnBar = document.getElementById('turn');
turnBar.onclick = (e) => {
  const d = e.target.dataset;
  if (d.turn) turnChosen(Number(d.turn));
};
if (touchy) {
  document.body.classList.add('touchy');
}

// OrbitControlsより先に受けて、機材の上では視点を回さない
addEventListener('pointerdown', (e) => {
  if (e.target !== renderer.domElement || e.button !== 0 || secondFinger(e)) return;
  lastPointer = e;
  aim(e);
  if (e.pointerType === 'touch') { if (doubleTap(e)) doubleAt(e); touchName(e); }
  if (onSuitcase() && !nearestPlug(e)) { controls.enabled = false; fly = null; (placing ? closeCase : openCase)(); return; }
  if (!placing && binder.state.open && overBinder()) {
    controls.enabled = false;
    let mesh = ray.intersectObjects(takable())[0]?.object;
    while (mesh && !mesh.userData.id) mesh = mesh.parent;
    if (mesh) { fly = null; carried = { mesh }; carry(); return; }
    const page = binder.action(ray);
    if (page) { page.run(); }
    return;
  }
  if (placing) { // 棚を開いている間: 機材はつかんで動かす。端子の上ならケーブルが先
    const item = itemAt(), onPlug = nearestPlug(e, touchy ? 24 : 18);
    if (!onPlug && item && ray.ray.intersectPlane(deskPlane, hit)) {
      chosen = item; showMark();
      controls.enabled = false; fly = null;
      moving = { item, from: where(item), dx: item.root.position.x - hit.x, dz: item.root.position.z - hit.z };
      return;
    }
    const aimed = onPlug ? null : onProjector();
    if (aimed) { controls.enabled = false; fly = null; pjPull = aimed; showTip(e, '棚へドラッグでしまう'); return; }
    if (!item) { chosen = null; showMark(); }
  }
  const plug = plugUnder(e);
  if (plug) {
    controls.enabled = false; fly = null;
    const end = plug.cable.ends[plug.i];
    held = { ...plug, pos: endPose(plug.cable, plug.i).pos.clone(), snap: null, from: { x: e.clientX, y: e.clientY }, onCase: onSuitcase() };
    end.port = null;
    moveHeld(e);
    return;
  }
  const thing = ocPick();
  if (thing) {
    const p = ocPoint();
    controls.enabled = false; fly = null;
    ocDrag = { it: thing, dx: thing.x - p.x, dy: thing.y - p.y };
    doc.move(ocStage, thing, thing.x, thing.y);
    return;
  }
  // テンポのつまみとジョグは、手で持って動かす
  const slid = dvjs.find((u) => powered(u.id) && ray.intersectObject(u.m.slider, true).length);
  if (slid) { controls.enabled = false; fly = null; dvjHand = { u: slid, slider: true }; return; }
  const jog = !hitPart([...buttons, ...knobs]) && onJog();
  if (jog) {
    controls.enabled = false; fly = null;
    const { u, p } = jog;
    dvjHand = { u, angle: Math.atan2(p.z - JOG.z, p.x - JOG.x) };
    u.dvj.touch = u.dvj.vinyl && Math.hypot(p.x - JOG.x, p.z - JOG.z) <= JOG.inner;
    return;
  }
  const onScreen = screenHit();
  if (onScreen) {
    controls.enabled = false;
    const a = onScreen.area;
    if (!a || !powered('laptop')) return;
    if (a.slider) { screenHold = a; act(soft, 'fader', (onScreen.x - a.x) / a.w); }
    else {
      act(soft, a.act, a.hold ? true : a.act === 'tap' ? now : a.arg);
      if (a.hold) screenHold = a;
    }
    return;
  }
  const onPad = padAt();
  if (onPad) {
    controls.enabled = false; fly = null;
    if (powered('kp')) { padDown = true; kpx.touch(kp, onPad.x, onPad.y, now); }
    return;
  }
  if (ray.intersectObject(slider, true).length) { screenHold = { hardware: true }; controls.enabled = false; return; }
  if (ray.intersectObject(tbar, true).length) { dragging = true; controls.enabled = false; return; }
  const k = hitPart(knobs);
  if (k) {
    controls.enabled = false;
    const h = k.userData.knob;
    h.grab?.();
    turning = { h, y: e.clientY, v: h.get() };
    return;
  }
  let b = hitPart(buttons);
  // 開いた蓋の手前にディスクが見えているときは、ディスクをつかむ
  if (players.some((p) => p.door === b) && ray.intersectObjects(takable()).length) b = undefined;
  const page = !b && binder.action(ray);
  if (page && !ray.intersectObjects(takable()).length) {
    controls.enabled = false; page.run();
    return;
  }
  if (!b) {
    const held = ray.intersectObjects(takable())[0]?.object;
    let mesh = held;
    while (mesh && !mesh.userData.id) mesh = mesh.parent;
    if (mesh) { controls.enabled = false; fly = null; carried = { mesh }; carry(); }
    return;
  }
  controls.enabled = false;
  b.position.y -= 0.05;
  pressed = b;
  b.userData.press?.();
}, true);
addEventListener('pointermove', (e) => {
  if (secondFinger(e)) return;
  lastPointer = e;
  if (moving) {
    aim(lifted(e));
    dragTo(moving.item);
    return;
  }
  if (pjPull) { showTip(e, overShelf(e) ? '離すとしまう' : '棚へドラッグでしまう'); return; }
  if (e.target === renderer.domElement && !e.buttons && !held && !carried) {
    aim(e);
    if (onSuitcase() && (placing || !nearestPlug(e))) { renderer.domElement.style.cursor = 'pointer'; showTip(e, 'スーツケース（機材を出す・しまう）'); return; }
  }
  if (!placing && binder.state.open && e.target === renderer.domElement && !e.buttons) {
    aim(e);
    if (overBinder()) {
      let over = ray.intersectObjects(takable())[0]?.object;
      while (over && !over.userData.id) over = over.parent;
      const page = over ? null : binder.action(ray);
      renderer.domElement.style.cursor = over ? 'grab' : page ? 'pointer' : '';
      showTip(e, over ? `ディスク「${DISCS.find((d) => d.id === over.userData.id).title}」` : page?.tip);
      return;
    }
  }
  if (placing && !e.buttons && !held && !carried && e.target === renderer.domElement) {
    aim(e);
    const over = nearestPlug(e, 18) ? null : itemAt();
    if (over) { renderer.domElement.style.cursor = 'move'; showTip(e, `${over.name}（ドラッグで移動・棚へ戻すとしまう）`); return; }
  }
  if (held) { moveHeld(e); return; }
  if (carried) { aim(e); carry(); return; }
  if (dvjHand) { aim(e); moveDvjHand(); return; }
  if (ocDrag) { aim(e); const p = ocPoint(); if (p) doc.move(ocStage, ocDrag.it, p.x + ocDrag.dx, p.y + ocDrag.dy); return; }
  if (padDown) { aim(e); const p = padAt(true); if (p) kpx.touch(kp, p.x, p.y, now); return; }
  if (screenHold?.hardware) {
    aim(e);
    if (!ray.ray.intersectPlane(sliderPlane, hit)) return;
    hw.fader = THREE.MathUtils.clamp((pc.console.worldToLocal(hit).x - sliderX) / sliderLen + 0.5, 0, 1);
    send('fader', hw.fader);
    return;
  }
  if (screenHold?.slider) {
    aim(e);
    const p = screenHit(true);
    if (p) act(soft, 'fader', (p.x - screenHold.x) / screenHold.w);
    return;
  }
  if (turning) { // 上へドラッグで右回し
    turning.h.set(THREE.MathUtils.clamp(turning.v + (turning.y - e.clientY) / 160, 0, 1));
    return;
  }
  if (dragging) {
    aim(e);
    const onDeck = ray.ray.clone().applyMatrix4(deck.matrixWorld.clone().invert());
    if (!onDeck.intersectPlane(tbarPlane, hit)) return;
    const local = hit.x - tbar.position.x;
    const angle = Math.asin(THREE.MathUtils.clamp(local / layout.fader.lever, -0.6, 0.6));
    setFader(THREE.MathUtils.clamp(0.5 + angle / (2 * swing), 0, 1));
    return;
  }
  if (e.target !== renderer.domElement || e.buttons) { showTip(e, null); return; }
  aim(e);
  const port = nearestPort(e, 22), plug = plugUnder(e);
  const part = hitPart([...buttons, ...knobs])?.userData ?? (padAt() ? { tip: 'entrancer: タッチパッド（なぞる）' } : (ray.intersectObject(slider, true).length ? { tip: 'コンソール: A/B スライダー' } : undefined));
  const onScreen = screenHit();
  if (onScreen?.area && powered('laptop')) {
    renderer.domElement.style.cursor = 'pointer';
    showTip(e, onScreen.area.tip);
    return;
  }
  const small = part || plug ? null : ocPick();
  if (small) {
    renderer.domElement.style.cursor = 'grab';
    showTip(e, `${doc.KINDS[small.kind].name}（ドラッグで並べる・ダブルクリックで回す）`);
    return;
  }
  const over2 = !part && !plug && onJog();
  if (over2) { renderer.domElement.style.cursor = 'grab'; showTip(e, `${over2.u.name}: ジョグ（上面でスクラッチ、外周で速さを微調整）`); return; }
  let over = part || plug ? null : ray.intersectObjects(takable())[0]?.object;
  while (over && !over.userData.id) over = over.parent;
  const page = part || plug || over ? null : binder.action(ray);
  renderer.domElement.style.cursor = plug || over ? 'grab' : part || page ? 'pointer' : '';
  showTip(e, (part && !plug ? null : port?.name) ?? (plug ? PLUG_NAME[plug.cable.ends[plug.i].connector] : part?.tip ?? (over ? `ディスク「${DISCS.find((d) => d.id === over.userData.id).title}」` : page?.tip)));
});
// 指の2回たたきは自分で数える（iOSの dblclick はあてにしない）
function doubleAt(e) {
  aim(e);
  const k = hitPart(knobs);
  if (k) { k.userData.knob.reset?.(); return; }
  const small = !placing && ocPick();
  if (small) doc.rotate(small, Math.PI / 8);
}
addEventListener('dblclick', (e) => { if (e.target === renderer.domElement && lastPointer?.pointerType !== 'touch') doubleAt(e); });
function release(e) {
  if (secondFinger(e)) return;
  if (e.pointerType === 'touch') showTip(e, null);
  dragging = false; turning = null; controls.enabled = true;
  if (moving) {
    const done = moving; moving = null;
    if (done.fromCase && (e.type === 'pointercancel' || overShelf(e))) { moving = done; putBack(); }
    else if (done.fromCase) { aim(e.pointerType === 'touch' ? { clientX: e.clientX, clientY: e.clientY - 40 } : e); putDown(done); }
    else if (overShelf(e)) { moveItem(done.item, done.from); intoCase({ name: done.item.name, item: done.item }); }
    else settle(done.item, done.from);
    showMark();
  }
  if (pjPull) { const p = pjPull; pjPull = false; if (overShelf(e)) intoCase({ name: p.name, projector: p }); }
  if (padDown) { padDown = false; kpx.lift(kp, now); }
  if (screenHold?.hold) act(soft, screenHold.act, false);
  screenHold = null;
  ocDrag = null;
  if (dvjHand) dvjHand.u.dvj.touch = false;
  dvjHand = null;
  if (pressed) { pressed.position.y += 0.05; pressed.userData.release?.(); pressed = null; }
  if (carried) dropDisc(e);
  if (!held) return;
  const { cable, i, snap } = held, end = cable.ends[i];
  // スーツケースはプラグだらけなので、指で軽くたたいたら（動かさなければ）ふたの中身を開く
  if (e.pointerType === 'touch' && held.onCase && Math.hypot(e.clientX - held.from.x, e.clientY - held.from.y) < 10) {
    tidy(cable); held = null; showTip(e, null); (placing ? closeCase : openCase)(); return;
  }
  if (snap) { end.port = snap.id; }
  else {
    const near = nearestPort(e, 30);
    // 端子の上で失敗したら元の置き場所へ戻す。端子の下に落とすと、挿さっているように見える
    if (near) say(near.connector !== end.connector ? '形が合わない' : 'ふさがっている');
    else {
      aim(e);
      if (ray.ray.intersectPlane(deskPlane, hit)) end.rest.copy(hit).clamp(V(DESK.x0, 0.1, DESK.z0), V(DESK.x1, 0.1, DESK.z1));
    }
  }
  tidy(cable);
  held = null;
  showTip(e, null);
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
// 押したままウィンドウを離れると「離した」が届かないので、そこで離したことにする
addEventListener('blur', () => { if (lastPointer) release(lastPointer); });
let lastPointer = null;

function updateRings() {
  for (const [id, ring] of rings) {
    const p = ports.get(id);
    ring.visible = !!held && facing(p) && canPlug(cables, held.cable.ends[held.i], p);
    if (!ring.visible) continue;
    ring.scale.setScalar(held.snap === p ? 1.35 : 1);
  }
}
if (import.meta.env.DEV) {
  window.__vj = {
    port: (id) => screenOf(ports.get(id).pos),
    end: (c, i) => { const p = endPose(cables[c], i); return screenOf(p.pos.clone().addScaledVector(p.dir, 0.12)); },
    wiring: () => cables.map((c) => c.ends.map((e) => e.port)),
    tbar: () => screenOf(gripPoint()),
    button: (tip) => screenOf([...buttons, ...knobs].find((b) => b.userData.tip.startsWith(tip)).getWorldPosition(V(0, 0, 0))),
    on: () => mixerSwitch,
    deck: () => [...deckState], p10, dvjs, p10Cv,
    on3d: (name, x, y, z) => screenOf(items.find((i) => i.name === name).root.localToWorld(V(x, y, z))),
    soft, hw, renderer, scene,
    pcPoint: (x, y) => screenOf(pcScreenMesh.localToWorld(V((x / SCREEN.w - 0.5) * pcLayout.laptop.screen[0] * MM, (0.5 - y / SCREEN.h) * pcLayout.laptop.screen[1] * MM, 0))),
    disc: (id) => screenOf(discs.find((m) => m.userData.id === id).position),
    place: (p) => screenOf(placeAt(p)),
    shelf, binder: binder.state,
    binderAt: (x, z) => screenOf(binder.body.localToWorld(V(x, 0.1, z))),
    item: (name) => screenOf(items.find((i) => i.name === name).root.position),
    where: (name) => items.find((i) => i.name === name).root.position.toArray(),
    overlapping: () => items.filter(blocked).map((i) => i.name),
    mounted: () => mounted(laptopItem),
    mixer: ms, kp, oc: ocStage, ocCv,
    ocAt: (x, y) => screenOf(ocGroup.localToWorld(V(x * MM, OC_SURFACE + 0.05, y * MM))),
    pad: (x, y) => screenOf(kpm.pad.localToWorld(V((x - 0.5) * kpm.padSize.w, (y - 0.5) * kpm.padSize.d, 0))),
  };
}

// 機材だけに使用感を付ける（机や部屋には付けない）
// 書画カメラは本体だけ。並べる小物はきれいなままにする
const gear = [...items.map((i) => (i.root === ocGroup ? ocm.body : i.root)), ...projectors.map((p) => p.root), suitcase];
gear.forEach(addWear);

// 本番（暗い）のときだけ、画面やランプの光をにじませる
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.3, 1.35)); // にじむのは映像の明るい所だけ（照らされた面はにじませない）
composer.addPass(new OutputPass());

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); // にじみの処理は重いので少し控える
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // 縦長の画面でも机の左右が切れないようにする
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(26)) * Math.min(2.2, Math.max(1, 1.9 / camera.aspect))));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
applyExample('full'); setLight('night'); setView('mixer'); // 開いたら、配線済みの本番から始まる
camera.position.copy(VIEWS.mixer.pos); controls.target.copy(VIEWS.mixer.target);

// 小さい部品（ねじ、ボタン、端子の穴）の影は見えないので落とさない
scene.updateMatrixWorld(true);
scene.traverse((o) => {
  if (!o.isMesh || !o.castShadow) return;
  o.geometry.computeBoundingSphere();
  if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 0.14) o.castShadow = false;
});
// 操作した直後と、何かが動いている間は影を描き直す。それ以外は1秒に1回
let shadowUntil = 0, shadowAt = -Infinity; // 最初のコマで必ず描く
const touched = () => { shadowUntil = now + 1.5; };
for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(type, touched, true);
function updateShadows(t) {
  if (t > shadowUntil && !moving && !held && !carried && !ocDrag && !dvjHand && t - shadowAt < 1) return;
  shadowAt = t; renderer.shadowMap.needsUpdate = true;
}

let lastT = 0, videoAt = -1;
renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  now = t;
  cables.forEach(updateCable);
  updateRings();
  // 映像はテレビ信号と同じ毎秒30コマ。画面の書き換えはこのときだけ
  const videoFrame = t - videoAt >= 1 / 30 - 0.004;
  if (videoFrame) {
    videoAt = t;
    updateDocumentCamera();
    drawVideo(t);
    updateEntrancer(t);
    dvjs.forEach((u) => updateDvj(u, t));
    projectors.forEach((p) => { p.tex.needsUpdate = true; }); monitorTex.needsUpdate = pcScreenTex.needsUpdate = true; srcTex.forEach((s) => { s.needsUpdate = true; });
  }
  updatePanel(t);
  players.forEach((d, i) => {
    const open = deckState[i] === 'open' ? -1.9 : 0;
    d.door.rotation.x += (open - d.door.rotation.x) * 0.18;
  });
  const dt = Math.min(0.05, t - lastT); lastT = t;
  binder.update(dt);
  holdBinder(dt);
  moveByKeys(dt);
  if (powered('laptop')) updateSoft(soft, dt);
  for (const u of dvjs) if (powered(u.id) && deckState[u.deck] === 'play') dvjx.update(u.dvj, dt);
  if (powered('p10')) p10x.update(p10, dt, t, grabP10);
  updateDiscs(t);
  turnBar.hidden = !(placing && chosen && !chosen.packed && !moving);
  if (!turnBar.hidden) {
    const at = screenOf(chosen.root.position.clone().setY(chosen.root.position.y + 1.2));
    turnBar.style.left = `${THREE.MathUtils.clamp(at.x - 62, 8, innerWidth - 132)}px`;
    turnBar.style.top = `${THREE.MathUtils.clamp(at.y - 56, 8, innerHeight - 200)}px`;
  }
  [[mixLed, 'mixer'], [monLed, 'monitor'], ...projectors.map((p) => [p.lamp, p.device])].forEach(([l, d]) => l.material.color.set(powered(d) ? '#5dff7a' : '#444'));
  if (fly) {
    camera.position.lerp(fly.pos, 0.12); controls.target.lerp(fly.target, 0.12);
    if (camera.position.distanceTo(fly.pos) < 0.01) fly = null;
  }
  controls.update();
  for (const p of projectors) {
    const on = p.root.visible && powered(p.device);
    p.glass.material.color.set(on ? '#cfe4ff' : '#2a3038');
    p.beam.visible = p.beam.userData.dark && on;
  }
  vspm.lamp.material.color.set(powered('vsp') ? '#5dff7a' : '#1d3a26');
  platters.forEach((p, i) => { p.rotation.y = -t * 3.5 - i; });
  // 浮かせたバインダーと、スタンドに載せたPCは机に接していない
  shadows.get(items.find((i) => i.root === binder.root)).visible = lift < 0.05;
  shadows.get(laptopItem).visible = !mounted(laptopItem);
  updateShadows(t);
  if (night) composer.render(); else renderer.render(scene, camera);
});
