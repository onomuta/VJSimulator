// 素材ディスク。中身の絵と、どのディスクがどこにあるか（3Dには依存しない）

const rect = (g, w, h, color) => { g.fillStyle = color; g.fillRect(0, 0, w, h); };

export const DISCS = [
  { id: 'geo', title: '幾何学 01', tint: '#cfd6e2', draw(g, t) {
    rect(g, 320, 240, '#08051a');
    for (let i = 14; i > 0; i--) {
      g.save(); g.translate(160, 120); g.rotate(t * 0.4 + i * 0.18);
      g.strokeStyle = `hsl(${i * 24 + t * 40},90%,60%)`; g.lineWidth = 3;
      const z = (i * 18 + t * 30) % 250; g.strokeRect(-z / 2, -z / 2, z, z); g.restore();
    }
  } },
  { id: 'city', title: '夜の街', tint: '#d8d2c4', draw(g, t) {
    rect(g, 320, 240, '#0a1024');
    for (let i = 0; i < 60; i++) {
      const x = ((i * 97) % 340 + t * (10 + (i % 5) * 14)) % 360 - 20;
      g.fillStyle = `hsla(${20 + ((i * 31) % 60)},100%,65%,.7)`;
      g.beginPath(); g.arc(x, 60 + ((i * 53) % 170), 3 + (i % 6), 0, 7); g.fill();
    }
  } },
  { id: 'tunnel', title: 'トンネル', tint: '#c9e0d4', draw(g, t) {
    rect(g, 320, 240, '#000');
    for (let i = 12; i >= 0; i--) {
      const k = (i + (t * 1.6) % 1) / 12, r = 4 + k * k * 210;
      g.strokeStyle = `hsl(${190 + i * 9},90%,${30 + k * 40}%)`; g.lineWidth = 1 + k * 16;
      g.beginPath(); g.arc(160 + Math.sin(t + i * 0.4) * 18 * (1 - k), 120 + Math.cos(t * 0.7 + i * 0.4) * 14 * (1 - k), r, 0, 7); g.stroke();
    }
  } },
  { id: 'wave', title: '波形', tint: '#e2cfdc', draw(g, t) {
    rect(g, 320, 240, '#12041c');
    for (let j = 0; j < 9; j++) {
      g.strokeStyle = `hsl(${280 + j * 16},95%,65%)`; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= 320; x += 8) {
        const y = 24 + j * 24 + Math.sin(x * 0.03 + t * 3 + j * 0.7) * 18 * Math.sin(t + j);
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
  } },
  // 黒い背景に白い人。LUMINANCE KEY で抜いて重ねる素材
  { id: 'dancer', title: '踊る人（黒バック）', tint: '#e4e4e4', draw(g, t) {
    rect(g, 320, 240, '#000');
    const beat = t * Math.PI * 2 * (128 / 60) / 2, sway = Math.sin(beat) * 16;
    const limb = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 16; g.lineCap = g.lineJoin = 'round';
    const hip = 160 - sway * 0.5, neck = 160 + sway;
    g.beginPath(); g.arc(neck + sway * 0.3, 52, 19, 0, 7); g.fill();
    limb(neck, 80, hip, 142);
    limb(neck, 90, neck - 40, 112 + Math.sin(beat) * 30, neck - 68, 84 + Math.sin(beat) * 56);
    limb(neck, 90, neck + 40, 112 - Math.sin(beat) * 30, neck + 68, 84 - Math.sin(beat) * 56);
    limb(hip, 142, hip - 26, 180, hip - 30, 222);
    limb(hip, 142, hip + 26, 180, hip + 30, 222);
  } },
  { id: 'type', title: '文字ループ', tint: '#e8dcae', draw(g, t) {
    const flip = Math.floor(t * (128 / 60)) % 2;
    rect(g, 320, 240, flip ? '#f2c500' : '#101010');
    g.fillStyle = flip ? '#101010' : '#f2c500'; g.font = 'italic 900 64px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let row = 0; row < 4; row++) {
      const x = ((t * (row % 2 ? 90 : -120)) % 340 + 340) % 340;
      for (let i = -1; i < 2; i++) g.fillText('VJ NIGHT', x + i * 340 - 40, 34 + row * 58);
    }
  } },
  { id: 'checker', title: '市松', tint: '#dcdcdc', draw(g, t) {
    rect(g, 320, 240, '#111');
    g.translate(160, 120); g.rotate(Math.sin(t * 0.5) * 0.5);
    const size = 30 + Math.sin(t * Math.PI * 128 / 60) * 8, shift = (t * 40) % (size * 2);
    g.fillStyle = `hsl(${t * 30},85%,58%)`;
    for (let y = -10; y < 10; y++) for (let x = -12; x < 12; x++) if ((x + y) & 1) g.fillRect(x * size + shift, y * size, size, size);
  } },
  { id: 'mosaic', title: 'モザイク', tint: '#dfd0c0', draw(g, t) {
    const beat = Math.floor(t * (128 / 60) * 2);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
      const n = (x * 73 + y * 151 + beat * 37) % 101;
      g.fillStyle = `hsl(${(n * 7) % 360},80%,${n % 3 ? 14 : 55}%)`; g.fillRect(x * 40, y * 40, 39, 39);
    }
  } },
  { id: 'stars', title: '星の海', tint: '#c8cfe8', draw(g, t) {
    rect(g, 320, 240, '#000208');
    for (let i = 0; i < 140; i++) {
      const z = 1 - ((i * 0.0617 + t * 0.35) % 1), a = i * 2.399, r = 8 + (i % 17) * 3;
      const x = 160 + Math.cos(a) * r / z, y = 120 + Math.sin(a) * r / z, len = (1 - z) * 14;
      g.strokeStyle = `hsl(${200 + (i % 5) * 20},70%,${90 - z * 45}%)`; g.lineWidth = 1 + (1 - z) * 2.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
  } },
  { id: 'globe', title: 'ワイヤー球', tint: '#cde6c8', draw(g, t) {
    rect(g, 320, 240, '#020c04');
    g.strokeStyle = '#4dff7a'; g.lineWidth = 1.5;
    const R = 96;
    g.translate(160, 120); g.rotate(0.3);
    for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(0, 0, Math.abs(Math.cos(t * 0.8 + i * Math.PI / 9)) * R, R, 0, 0, 7); g.stroke(); }
    for (let i = -4; i <= 4; i++) { const y = Math.sin(i * 0.32) * R, w = Math.cos(i * 0.32) * R; g.beginPath(); g.ellipse(0, y, w, w * 0.22, 0, 0, 7); g.stroke(); }
  } },
  { id: 'eq', title: 'イコライザー', tint: '#d0e4e8', draw(g, t) {
    rect(g, 320, 240, '#050505');
    const kick = Math.pow(1 - (t * 128 / 60) % 1, 3);
    for (let i = 0; i < 16; i++) {
      const n = Math.round((Math.abs(Math.sin(t * (2 + (i % 5) * 0.7) + i)) * 0.7 + kick * (i < 5 ? 0.5 : 0.15)) * 18);
      for (let j = 0; j < Math.min(n, 18); j++) { g.fillStyle = j > 14 ? '#ff4030' : j > 10 ? '#ffd020' : '#30e060'; g.fillRect(6 + i * 20, 226 - j * 12, 16, 9); }
    }
  } },
  { id: 'kaleido', title: '万華鏡', tint: '#e6cfe6', draw(g, t) {
    rect(g, 320, 240, '#0c0414');
    g.translate(160, 120); g.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 8; s++) {
      g.save(); g.rotate(s * Math.PI / 4 + t * 0.2); if (s % 2) g.scale(1, -1);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = `hsla(${i * 67 + t * 50},90%,55%,.55)`; const r = 24 + i * 26 + Math.sin(t * 1.3 + i) * 16;
        g.beginPath(); g.moveTo(r, 0); g.lineTo(r + 34, 10 + Math.sin(t * 2 + i) * 18); g.lineTo(r + 8, 30); g.fill();
      }
      g.restore();
    }
  } },
  { id: 'horizon', title: '地平線', tint: '#f0d2c0', draw(g, t) {
    rect(g, 320, 240, '#14042a');
    const sun = g.createLinearGradient(0, 40, 0, 130); sun.addColorStop(0, '#ffe040'); sun.addColorStop(1, '#ff2a88');
    g.fillStyle = sun; g.beginPath(); g.arc(160, 120, 62, Math.PI, 0); g.fill();
    g.fillStyle = '#14042a'; for (let i = 0; i < 5; i++) g.fillRect(90, 78 + i * 10, 140, 1 + i);
    g.strokeStyle = '#21e6ff'; g.lineWidth = 1.5; g.beginPath();
    for (let i = 0; i < 10; i++) { const k = (i + (t * 1.5) % 1) / 10, y = 120 + k * k * 120; g.moveTo(0, y); g.lineTo(320, y); }
    for (let i = -10; i <= 10; i++) { g.moveTo(160 + i * 10, 120); g.lineTo(160 + i * 62, 240); }
    g.stroke();
  } },
  { id: 'fountain', title: '光の噴水', tint: '#efe4b8', draw(g, t) {
    rect(g, 320, 240, '#020208');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 120; i++) {
      const life = (i * 0.0833 + t * 0.6) % 1, vx = ((i * 47) % 101 - 50) * 2.6, vy = 320 + (i * 29) % 110;
      g.fillStyle = `hsla(${30 + (i % 7) * 12},100%,60%,${1 - life})`;
      g.beginPath(); g.arc(160 + vx * life, 232 - vy * life + 380 * life * life, 2 + (i % 3), 0, 7); g.fill();
    }
  } },
  { id: 'ripple', title: '水の輪', tint: '#c4ddec', draw(g, t) {
    rect(g, 320, 240, '#031424');
    for (let k = 0; k < 4; k++) {
      const x = 60 + ((k * 89) % 220), y = 50 + ((k * 67) % 150);
      for (let i = 0; i < 4; i++) {
        const life = (t * 0.5 + k * 0.27 + i * 0.09) % 1;
        g.strokeStyle = `hsla(${190 + k * 12},90%,70%,${1 - life})`; g.lineWidth = 3;
        g.beginPath(); g.ellipse(x, y, life * 130, life * 80, 0, 0, 7); g.stroke();
      }
    }
  } },
  // 黒い背景に白い図形。LUMINANCE KEY で抜いて重ねる素材
  { id: 'shapes', title: '白い図形（黒バック）', tint: '#ececec', draw(g, t) {
    rect(g, 320, 240, '#000');
    const beat = t * 128 / 60, sides = 3 + (Math.floor(beat / 2) % 4), pop = 1 + Math.pow(1 - beat % 1, 3) * 0.35;
    g.translate(160, 120); g.rotate(t * 0.9); g.strokeStyle = '#fff'; g.lineJoin = 'round';
    for (const [r, w] of [[72, 14], [36, 7]]) {
      g.lineWidth = w; g.beginPath();
      for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2; g.lineTo(Math.cos(a) * r * pop, Math.sin(a) * r * pop); }
      g.closePath(); g.stroke();
    }
  } },
];

export const DECKS = ['dvd1', 'dvd2', 'dvj1', 'dvj2'];
export const POCKETS = Array.from({ length: 20 }, (_, i) => `case${i}`); // バインダーのポケット

/** ディスクid → 置き場所。最初は2枚がプレーヤーに入っていて、残りはケースの中 */
export const createShelf = () => Object.fromEntries(DISCS.map((d, i) => [d.id, i < DECKS.length ? DECKS[i] : `case${i}`]));

export const discAt = (shelf, place) => DISCS.find((d) => shelf[d.id] === place) ?? null;

/** バインダーに戻す。元のポケットが空いていればそこ、埋まっていれば最初の空き */
export function returnDisc(shelf, id) {
  const home = `case${DISCS.findIndex((d) => d.id === id)}`;
  shelf[id] = [home, ...POCKETS].find((p) => !discAt(shelf, p) || discAt(shelf, p).id === id);
}

/** 置けたら true。ほかのディスクがある場所には置けない */
export function moveDisc(shelf, id, place) {
  const there = discAt(shelf, place);
  if (there && there.id !== id) return false;
  shelf[id] = place;
  return true;
}
