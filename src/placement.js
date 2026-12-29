// 机の上の置き場所の計算。3Dには依存しない。
// item: { x, z, ry, w, d, cz? }  w,d は底面の大きさ、cz は原点から底面の中心への前後のずれ

/** 向きを考えた、底面を囲む四角 */
export function bounds({ x, z, ry, w, d, cz = 0 }) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const mx = x + s * cz, mz = z + c * cz;
  const hx = (Math.abs(c) * w + Math.abs(s) * d) / 2, hz = (Math.abs(s) * w + Math.abs(c) * d) / 2;
  return { x0: mx - hx, x1: mx + hx, z0: mz - hz, z1: mz + hz };
}

export function overlaps(a, b, gap = 0.02) {
  const p = bounds(a), q = bounds(b);
  return p.x0 < q.x1 - gap && q.x0 < p.x1 - gap && p.z0 < q.z1 - gap && q.z0 < p.z1 - gap;
}

/** 机からはみ出さない位置 */
export function keepOn(item, desk) {
  const b = bounds(item);
  const push = (lo, hi, min, max) => (lo < min ? min - lo : hi > max ? max - hi : 0);
  return { x: item.x + push(b.x0, b.x1, desk.x0, desk.x1), z: item.z + push(b.z0, b.z1, desk.z0, desk.z1) };
}
