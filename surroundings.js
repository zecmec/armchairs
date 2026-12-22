// Walls, floors and light for people's own rooms. The plain construct uses none of them.
import * as THREE from './lib/three.module.js';

export const HALF = 5, HEIGHT = 3.3; // a walled room is 10 metres square
export const WALLS = { none: { name: 'Endless white', show: '#f3f2f0' }, club: { name: 'Club panelling', show: 'linear-gradient(#173c2c 0 62%,#4a1f10 62%)' }, brick: { name: 'Old brick', show: '#8d4a35' }, plaster: { name: 'Plain plaster', show: '#ddd3c0' } };
export const FLOORS = { none: { name: 'White floor', show: '#f3f2f0' }, parquet: { name: 'Parquet', show: '#8a5630' }, marble: { name: 'Marble tiles', show: 'conic-gradient(#1c1b1b 25%,#ece6da 0 50%,#1c1b1b 0 75%,#ece6da 0) 0 0/18px 18px' }, carpet: { name: 'Burgundy carpet', show: '#54141b' } };
export const LIGHTS = {
  day: { name: 'Bright day', show: '#ffffff', tint: [1, 1, 1], lamp: 2.1, colour: 0xfff6ea, sky: 0.88 },
  evening: { name: 'Warm evening', show: '#d99a55', tint: [0.50, 0.36, 0.24], lamp: 1.25, colour: 0xffc587, sky: 0.36 },
  night: { name: 'Night', show: '#1b2440', tint: [0.030, 0.038, 0.066], lamp: 0.42, colour: 0xa9bcff, sky: 0.10 },
};

function picture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; let seed = 11;
  paint(c.getContext('2d'), w, h, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function plank(g, x, y, w, h, hue, light, rnd, across) { // a piece of wood with some grain
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = `hsl(${hue} 52% ${light}%)`; g.fillRect(x, y, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = rnd() < 0.6 ? `rgba(30,10,2,${0.06 + rnd() * 0.16})` : `rgba(255,200,140,${0.03 + rnd() * 0.07})`; const t = 1 + rnd() * 3; if (across) g.fillRect(x, y + rnd() * h, w, t); else g.fillRect(x + rnd() * w, y, t, h); }
  g.restore();
}
const WALL_ART = { // each picture is 1.25 m wide and as tall as the wall
  club: (g, w, h, rnd) => {
    g.fillStyle = '#173c2c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,170,110,.34)'; g.lineWidth = 2.5; // a small repeating fan, printed on green paper
    for (let y = 0; y < h * 0.64; y += 64) for (let x = 0; x <= w; x += 64) for (const r of [12, 21, 30]) { g.beginPath(); g.arc(x + ((y / 64) % 2 ? 32 : 0), y + 50, r, Math.PI, 0); g.stroke(); }
    const top = h * 0.63; plank(g, 0, top, w, h - top, 14, 17, rnd, false);
    const board = (x, y, bw, bh) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y, bw, bh); plank(g, x + 5, y + 5, bw - 8, bh - 8, 16, 21, rnd, false); g.fillStyle = 'rgba(255,190,130,.20)'; g.fillRect(x + 5, y + bh - 6, bw - 8, 3); g.fillRect(x + bw - 6, y + 5, 3, bh - 8); };
    for (const x of [28, w / 2 + 14]) board(x, top + 44, w / 2 - 42, h * 0.27);
    plank(g, 0, top - 10, w, 26, 15, 25, rnd, true); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, top + 16, w, 5); plank(g, 0, h - 44, w, 44, 14, 14, rnd, true); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h - 47, w, 3);
    plank(g, 0, 0, w, 34, 15, 20, rnd, true); g.fillStyle = '#a58450'; g.fillRect(0, 34, w, 4);
  },
  brick: (g, w, h, rnd) => {
    g.fillStyle = '#a59a8c'; g.fillRect(0, 0, w, h); const bw = w / 5, bh = h / 44;
    for (let j = 0; j < 44; j++) for (let i = -1; i < 5; i++) { const x = (i + (j % 2) / 2) * bw, s = Math.sin(((i + 5) % 5) * 12.99 + j * 78.23) * 4375.85, k = s - Math.floor(s), l = 31 + k * 13, hue = 9 + (k * 71 % 1) * 9; g.fillStyle = `hsl(${hue} 38% ${l}%)`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4); if (i === -1 && j % 2) g.fillRect(x + w + 2, j * bh + 2, bw - 4, bh - 4); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,15,8' : '240,215,190'},${rnd() * 0.14})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 1 + rnd() * 3); }
  },
  plaster: (g, w, h, rnd) => { g.fillStyle = '#ddd3c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,95,65' : '255,250,240'},.035)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 50, 5 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); } g.fillStyle = '#efe8da'; g.fillRect(0, h - 40, w, 40); g.fillRect(0, 0, w, 30); g.fillStyle = 'rgba(80,60,40,.35)'; g.fillRect(0, h - 42, w, 3); g.fillRect(0, 30, w, 3); },
};
const FLOOR_ART = { // [metres across, picture]
  parquet: [1.6, (g, w, h, rnd) => { // blocks laid in alternating squares
    const n = 4, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const across = (i + j) % 2, d = s / 5; if (across) plank(g, i * s + 1, j * s + k * d + 1, s - 2, d - 2, 24, 27 + rnd() * 10, rnd, true); else plank(g, i * s + k * d + 1, j * s + 1, d - 2, s - 2, 24, 27 + rnd() * 10, rnd, false); }
  }],
  marble: [1.6, (g, w, h, rnd) => {
    const s = w / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const pale = (i + j) % 2; g.save(); g.beginPath(); g.rect(i * s, j * s, s, s); g.clip(); g.fillStyle = pale ? '#e6dfd1' : '#1b1919'; g.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 7; k++) { g.strokeStyle = pale ? `rgba(120,105,85,${0.1 + rnd() * 0.25})` : `rgba(225,215,200,${0.06 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 2; let x = (i + rnd()) * s, y = (j + rnd()) * s; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) g.lineTo(x += (rnd() - 0.3) * s * 0.35, y += (rnd() - 0.4) * s * 0.35); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s); g.restore(); }
  }],
  carpet: [0.8, (g, w, h, rnd) => { g.fillStyle = '#4c1018'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '20,2,5' : '190,80,85'},.12)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } g.strokeStyle = 'rgba(196,150,86,.5)'; g.lineWidth = 3; const s = w / 2; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = i * s, y = j * s; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 26, y); g.lineTo(x, y + 26); g.lineTo(x - 26, y); g.closePath(); g.stroke(); } }],
};

export function makeSurroundings(parent, floor, lamp, scene) { // floor: the shared floor's settings
  const cache = {}, art = (key, make) => cache[key] ??= make();
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.75 }), ceiling = new THREE.MeshBasicMaterial({ toneMapped: false });
  const box = new THREE.Group(); box.visible = false; parent.add(box);
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(HALF * 2, HEIGHT), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * 8); const m = new THREE.Mesh(g, paint); m.rotation.y = i * Math.PI / 2; m.position.set(-Math.sin(i * Math.PI / 2) * HALF, HEIGHT / 2, -Math.cos(i * Math.PI / 2) * HALF); box.add(m); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(Math.PI / 2), ceiling); top.position.y = HEIGHT; box.add(top);
  let shade = [1, 1, 1];
  const dim = (k) => { ceiling.color.setRGB(shade[0] * 0.80 * k, shade[1] * 0.76 * k, shade[2] * 0.68 * k); paint.emissive.setRGB(...shade).multiplyScalar(0.3 * k); };
  return {
    dim(dark) { dim(1 - 0.985 * dark); }, // for the cinema
    get walled() { return box.visible; },
    set({ walls = 'none', floor: ground = 'none', light = 'day' }) {
      box.visible = !!WALL_ART[walls];
      if (box.visible) { paint.map = art('w' + walls, () => picture(512, 1024, WALL_ART[walls])); paint.emissiveMap = paint.map; paint.needsUpdate = true; }
      floor.walled.value = box.visible ? 1 : 0; const f = FLOOR_ART[ground]; floor.laid.value = f ? 1 : 0;
      if (f) { floor.ground.value = art('f' + ground, () => picture(1024, 1024, f[1])); floor.tile.value = f[0]; }
      const l = LIGHTS[light] ?? LIGHTS.day; floor.tint.value.setRGB(...l.tint); lamp.intensity = l.lamp; lamp.color.set(l.colour); scene.environmentIntensity = l.sky; shade = l.tint; dim(1);
    },
  };
}
