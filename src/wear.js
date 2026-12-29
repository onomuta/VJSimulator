// 機材の使用感。傷・指紋・樹脂のざらつきをシェーダーで重ねる。
// モデルのUVに頼らず、部品の位置から3方向に投影して貼る（寸法は世界の単位）。
import * as THREE from 'three';

/** 赤=ざらつき、緑=傷、青=指紋 の1枚 */
function wearTexture() {
  const S = 1024;
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const g = cv.getContext('2d');
  let seed = 23;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';

  for (let i = 0; i < 26000; i++) {
    g.fillStyle = `rgba(255,0,0,${0.15 + r() * 0.6})`;
    g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 4, 0, 7); g.fill();
  }

  g.lineCap = 'round';
  for (let i = 0; i < 110; i++) { // 傷。長いものは少しだけ
    const long = r() < 0.05, len = long ? 100 + r() * 160 : 6 + r() * 32, a = r() * 7;
    g.strokeStyle = `rgba(0,255,0,${long ? 0.4 + r() * 0.4 : 0.2 + r() * 0.5})`;
    g.lineWidth = 0.6 + r();
    const x = r() * S, y = r() * S, bend = (r() - 0.5) * len * 0.25;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len / 2 - Math.sin(a) * bend, y + Math.sin(a) * len / 2 + Math.cos(a) * bend, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }

  for (let i = 0; i < 34; i++) { // 指紋。楕円の筋が重なった形
    const x = r() * S, y = r() * S, size = 24 + r() * 16, turn = r() * 7, alpha = 0.3 + r() * 0.5;
    const blot = g.createRadialGradient(x, y, 0, x, y, size);
    blot.addColorStop(0, `rgba(0,0,255,${alpha * 0.45})`); blot.addColorStop(1, 'rgba(0,0,255,0)');
    g.fillStyle = blot; g.beginPath(); g.arc(x, y, size, 0, 7); g.fill();
    g.strokeStyle = `rgba(0,0,255,${alpha})`; g.lineWidth = 2;
    for (let ring = 4; ring < size; ring += 4.5) {
      const from = r() * 2;
      g.beginPath(); g.ellipse(x, y, ring * 0.72, ring, turn, from, from + 3.5 + r() * 2.5); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const map = wearTexture();
const worn = new Map(); // 元の素材 → 使用感を付けた複製

const vertexHead = 'varying vec3 vWearPos;\nvarying vec3 vWearNormal;\n';
const vertexBody = `
  vec3 wearScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vWearPos = position * wearScale;
  vWearNormal = normal;
`;
const fragmentHead = `
uniform sampler2D wearMap;
uniform float wearAmount;
varying vec3 vWearPos;
varying vec3 vWearNormal;
vec3 wearAt(float scale) {
  vec3 w = pow(abs(normalize(vWearNormal)), vec3(6.0));
  w /= w.x + w.y + w.z;
  return texture2D(wearMap, vWearPos.yz * scale).rgb * w.x
    + texture2D(wearMap, vWearPos.zx * scale + 0.37).rgb * w.y
    + texture2D(wearMap, vWearPos.xy * scale + 0.71).rgb * w.z;
}
`;
// 傷は白っぽく光り、指紋はつやを曇らせる
const roughnessBody = `
  float wearGrain = wearAt(0.9).r;
  float wearScratch = wearAt(0.31).g * wearAmount;
  float wearPrint = wearAt(0.23).b * wearAmount;
  roughnessFactor = clamp(roughnessFactor + (wearGrain - 0.3) * 0.1- wearScratch * 0.25 + wearPrint * 0.3, 0.06, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45), wearScratch * 0.16);
  diffuseColor.rgb += vec3(0.02) * wearPrint;
`;
// 樹脂のシボ
const normalBody = `
  {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec2 dh = vec2(dFdx(wearGrain), dFdy(wearGrain)) * 0.0018 * wearAmount;
    normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
  }
`;

function wear(source) {
  if (source.userData.worn) return source;
  let m = worn.get(source);
  if (m) return m;
  m = source.clone();
  m.userData = { ...source.userData, worn: true };
  // 黒い樹脂ほど目立つので、明るい面は控えめにする
  const hsl = m.color.getHSL({});
  const amount = { value: m.map ? 0.55 : 1 - hsl.l * 0.45 };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wearMap: { value: map }, wearAmount: amount });
    shader.vertexShader = vertexHead + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${vertexBody}`);
    shader.fragmentShader = fragmentHead + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${roughnessBody}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${normalBody}`);
  };
  m.customProgramCacheKey = () => 'wear';
  worn.set(source, m);
  return m;
}

/** root の下の機材の素材に使用感を付ける。画面・印字・LEDは変えない */
export function addWear(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (m) => (m.isMeshStandardMaterial && !m.transparent ? wear(m) : m);
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
}
