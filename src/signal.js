// 配線の意味だけを扱う。3Dには依存しない。
// ports: Map<id, { id, device, connector, role }>  cables: [{ ends: [{ connector, port }] }]

export const canPlug = (cables, end, port) =>
  end.connector === port.connector && !cables.some((c) => c.ends.some((e) => e !== end && e.port === port.id));

/** ケーブルの反対側が挿さっている端子。なければ null */
export function peer(cables, ports, portId) {
  for (const c of cables) {
    const i = c.ends.findIndex((e) => e.port === portId);
    if (i >= 0) return ports.get(c.ends[1 - i].port) ?? null;
  }
  return null;
}

/** 電源端子がコンセントにつながっているか */
export function isPowered(cables, ports, device) {
  for (const p of ports.values()) {
    if (p.device === device && p.role === 'power') return peer(cables, ports, p.id)?.role === 'supply';
  }
  return false;
}

/** 映像入力に届いている出力端子。出力同士やイヤホン端子の扱いは呼ぶ側で決める */
export function source(cables, ports, inputId) {
  const p = peer(cables, ports, inputId);
  return p && (p.role === 'out' || p.role === 'phones') ? p : null;
}

/** ダウンスキャンコンバーターがPCの画面を映像にできる状態か */
export const converting = (cables, ports) =>
  source(cables, ports, 'conv.rgbin')?.id === 'laptop.vga' && isPowered(cables, ports, 'conv') && isPowered(cables, ports, 'laptop');

/** コンソールがUSBでPCにつながり、PCの電源が入っているか */
export const consoleReady = (cables, ports) =>
  peer(cables, ports, 'console.usb')?.id === 'laptop.usb' && isPowered(cables, ports, 'laptop');
