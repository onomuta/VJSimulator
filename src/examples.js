// プリセットの3パターン。出す機材と置き場所（x, z）、配線をまとめて持つ。
// 置き場所が null の機材は、元の配置のまま。ここに無い機材は棚にしまう。
export const EXAMPLES = {
  dvd: {
    name: 'DVD2台', video: 1,
    gear: { ミキサー: null, 'DVD 1': null, 'DVD 2': null, モニター: null, 電源タップ: null, DVDバインダー: [-8.4, 0.4], 黒ガムテープ: [7, 2.8], ハイネケン: [7, 2.8] },
    wires: [
      ['dvd1.av', 'mixer.in1'], ['dvd2.av', 'mixer.in2'], ['mixer.out1', 'projector.in'], ['mixer.preview', 'monitor.in'],
      ['mixer.dc', 'tap.0'], ['monitor.ac', 'tap.1'], ['projector.ac', 'tap.2'],
    ],
  },
  dvj: {
    name: 'DVJ2台', video: 1,
    gear: { ミキサー: null, 'DVJ-1000 1': [-6.1, 0.4], 'DVJ-1000 2': [6.1, 0.4], モニター: [10.7, -1.1], 'P-10': [14.5, 0.5], entrancer: [-11.7, 0.5], DVDバインダー: [-16.5, 0.4], 電源タップ: null, 黒ガムテープ: [9.9, 2.8], ハイネケン: [9.9, 2.8] },
    wires: [
      ['dvj1.av', 'mixer.in1'], ['dvj2.av', 'mixer.in2'], ['p10.out', 'mixer.in3'],
      ['mixer.out1', 'kp.in'], ['kp.out', 'projector.in'], ['mixer.preview', 'monitor.in'],
      ['mixer.dc', 'tap.0'], ['monitor.ac', 'tap.1'], ['projector.ac', 'tap.2'], ['kp.dc', 'tap.3'], ['p10.dc', 'tap.4'], ['dvj1.dc', 'tap.5'], ['dvj2.dc', 'tap.6'],
    ],
  },
  // DVJ も DVD も1台ずつ。DVJ は P-10 を通してミキサーの入力1へ。機材は隙間を詰めて並べる
  full: {
    name: 'フルセット', video: 1,
    gear: {
      ミキサー: null, entrancer: [-3.95, 0.5], 'P-10': [-7.8, 0.5], 'DVJ-1000 1': [-12.4, 0.4], DVDバインダー: [-16.6, 0.4], 書画カメラ: [-24, 0.6],
      モニター: [3.9, 0.4], 変換器: [6.8, -1.2], 'DVD 2': [7.45, 1.05], PCスタンド: [11.6, -0.5], ノートPC: null, コンソール: [12.4, 3],
      電源タップ: [0.4, -2.78], '電源タップ 2': [-6.4, -2.78], 黒ガムテープ: [3.6, 2.85], ハイネケン: [3.6, 2.85],
    },
    wires: [
      ['p10.out', 'mixer.in1'], ['dvd2.av', 'mixer.in2'], ['conv.video', 'mixer.in3'], ['oc.out', 'mixer.in4'],
      ['dvj1.av', 'p10.in'], ['mixer.out1', 'kp.in'], ['kp.out', 'projector.in'], ['mixer.preview', 'monitor.in'],
      ['laptop.vga', 'conv.rgbin'], ['console.usb', 'laptop.usb'],
      ['mixer.dc', 'tap.0'], ['monitor.ac', 'tap.1'], ['projector.ac', 'tap.2'], ['conv.dc', 'tap.3'], ['laptop.ac', 'tap.4'], ['kp.dc', 'tap.5'],
      ['p10.dc', 'tap2.0'], ['dvj1.dc', 'tap2.1'], ['oc.dc', 'tap2.2'],
    ],
  },
};
