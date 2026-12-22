// The three music players: a lit-up jukebox, a horn gramophone and a cathedral wireless.
// In real metres, standing on y = 0 and facing +z. Each is built once and shared by every copy.
import * as THREE from './lib/three.module.js';
import { Builder } from './chair.js';
import { withShading, walnutGrain } from './tv.js';

const DARK = 0, VENEER = 1, GOLD = 2, CHROME = 3, INK = 4, IVORY = 5, TUBE = 6, KINDS = 7;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

export function boxes(B) { // a rounded board whose wood grain runs lengthways
  return (kind, part, [x, y, z], size, r = 0.004, grain = 1, mid = [2, 6, 2]) => {
    const g = B.groups[kind], first = g.pos.length / 3;
    B.cushion(part, size, r, mid, (p) => { p.x += x; p.y += y; p.z += z; }, kind);
    for (let i = first; i < g.pos.length / 3; i++) {
      const q = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], along = q[grain];
      g.uv[i * 2] = (q[0] + q[1] + q[2] - along) / 0.4 + part * 0.37; g.uv[i * 2 + 1] = along / 1.3 + part * 0.21;
    }
  };
}
// A round rod that follows a line of points. `flat` squashes it front to back.
function rod(B, kind, pts, r, sides = 10, closed = false, flat = 1) {
  const pos = [], uv = [], idx = [], t = V(0, 0), a = V(0, 0), b = V(0, 0), n = pts.length, many = closed ? n + 1 : n; let run = 0;
  for (let i = 0; i < many; i++) {
    const c = pts[i % n], next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)], last = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    t.subVectors(next, last).normalize(); b.set(0, 0, 1); if (Math.abs(t.z) > 0.9) b.set(0, 1, 0); a.crossVectors(b, t).normalize(); b.crossVectors(t, a).normalize(); if (i) run += c.distanceTo(pts[(i - 1) % n]);
    for (let j = 0; j <= sides; j++) { const q = j % sides / sides * Math.PI * 2, x = Math.cos(q) * r, y = Math.sin(q) * r * flat; pos.push(c.x + a.x * x + b.x * y, c.y + a.y * x + b.y * y, c.z + a.z * x + b.z * y); uv.push(j / sides, run); }
  }
  for (let i = 0; i < many - 1; i++) for (let j = 0; j < sides; j++) { const q = i * (sides + 1) + j; idx.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1); }
  if (!closed) for (const [i, turn] of [[0, 1], [many - 1, 0]]) { const m = pos.length / 3, c = pts[i % n], s = i * (sides + 1); pos.push(c.x, c.y, c.z); uv.push(0.5, 0); for (let j = 0; j < sides; j++) idx.push(m, s + j + turn, s + j + 1 - turn); }
  B.add(kind, 9, pos, uv, idx);
}
// A flat outline cut from a board, with softened edges and any holes in it.
function cut(B, kind, shape, z0, z1, bevel = 0.006, curve = 20) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0005, z1 - z0 - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve });
  const P = g.attributes.position, pos = [], uv = [], idx = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i) + z0 + bevel; pos.push(x, y, z); uv.push((x + z) / 0.4, y / 1.3); idx.push(i); }
  B.add(kind, 9, pos, uv, idx); g.dispose();
}
// Up one side, round an arch and down the other. `peak` above 1 makes it taller than a half circle.
const archLine = (w, low, spring, z, n = 24, peak = 1) => [V(-w, low, z), ...Array.from({ length: 5 }, (_, i) => V(-w, low + (spring - low) * (i + 1) / 6, z)), ...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return V(Math.cos(a) * w, spring + Math.sin(a) * w * peak, z); }), ...Array.from({ length: 5 }, (_, i) => V(w, spring - (spring - low) * (i + 1) / 6, z)), V(w, low, z)];
const shapeOf = (pts, holes = []) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y))); s.holes = holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(p.x, p.y)))); return s; };
const ring = (w, h, y, z, r = 0.02) => { const out = []; for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const q = (a + i / 4) * Math.PI / 2; out.push(V(sx * (w - r) + Math.cos(q) * r, y + sy * (h - r) + Math.sin(q) * r, z)); } return out; };
const knob = (B, kind, x, y, z, r, deep) => B.turned(kind, 9, [[r * 1.12, 0], [r * 1.12, deep * 0.12], [r, deep * 0.2], [r * 0.94, deep * 0.86], [r * 0.8, deep], [0, deep * 0.94]], 28, (p) => { const a = Math.atan2(p.x, p.z), d = Math.hypot(p.x, p.z), k = p.y > deep * 0.15 && p.y < deep * 0.9 ? 1 + 0.035 * Math.cos(a * 14) : 1; p.set(x + Math.sin(a) * d * k, y + Math.cos(a) * d * k, z + p.y); }, true);
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- Jukebox ----------
const YC = 1.05; // where the arch begins
function buildJukebox() {
  const B = new Builder(KINDS, 2), box = boxes(B);
  box(DARK, 0, [0, 0.055, -0.03], [0.86, 0.11, 0.56], 0.02, 0, [8, 1, 6]); box(CHROME, 0, [0, 0.055, 0.252], [0.8, 0.034, 0.012], 0.005, 0, [6, 1, 1]);
  const outside = archLine(0.41, 0.1, YC, 0, 36), front = archLine(0.4, 0.105, YC, 0, 36), sight = archLine(0.247, 0.9, YC, 0, 28);
  cut(B, VENEER, shapeOf(outside), -0.3, 0.02, 0.016); cut(B, DARK, shapeOf(front, [sight.slice().reverse()]), 0.02, 0.185, 0.012);
  // Bands of polished wood and metal that run over the back of the case
  for (const z of [-0.24, -0.14, -0.04]) rod(B, z === -0.14 ? CHROME : DARK, archLine(0.412, 0.12, YC, z, 36), z === -0.14 ? 0.007 : 0.011, 8);
  // The lit tubes, between bright metal strips
  rod(B, CHROME, archLine(0.394, 0.13, YC, 0.188, 40), 0.011, 8); rod(B, TUBE, archLine(0.351, 0.17, YC, 0.196, 48), 0.036, 14);
  rod(B, CHROME, archLine(0.309, 0.13, YC, 0.194, 40), 0.009, 8); rod(B, TUBE, archLine(0.285, 0.17, YC, 0.198, 44), 0.0165, 10); rod(B, CHROME, archLine(0.262, 0.13, YC, 0.194, 40), 0.008, 8);
  for (const s of [-1, 1]) { // collars that hold the tubes
    for (const [y, tall] of [[0.155, 0.06], [0.545, 0.022], [0.93, 0.03]]) { B.turned(CHROME, 9, [[0.037, 0], [0.043, 0.003], [0.043, tall * 0.3], [0.04, tall * 0.4], [0.04, tall * 0.6], [0.043, tall * 0.7], [0.043, tall - 0.003], [0.037, tall]], 20, (p) => { p.x += s * 0.351; p.y += y - tall / 2; p.z += 0.196; }); }
    box(CHROME, 0, [s * 0.285, 0.155, 0.2], [0.044, 0.05, 0.044], 0.01, 1, [1, 1, 1]);
    for (let i = 0; i < 4; i++) box(GOLD, 0, [s * (0.418 - i * 0.004), 0.2 + i * 0.05, -0.05], [0.012, 0.022, 0.34 - i * 0.05], 0.005, 2, [1, 1, 4]); // speed lines on the sides
  }
  for (let i = -3; i <= 3; i++) { const a = i * 0.075, h = 0.075 - Math.abs(i) * 0.013, r = 0.405; rod(B, i % 2 ? GOLD : CHROME, [V(Math.sin(a) * r, YC + Math.cos(a) * r - 0.01, 0.1), V(Math.sin(a) * (r + h), YC + Math.cos(a) * (r + h), 0.1)], 0.014, 10, false, 5); } // the crest
  // The control panel's frame
  rod(B, CHROME, ring(0.258, 0.166, 0.735, 0.2, 0.022), 0.0085, 8, true); rod(B, GOLD, ring(0.247, 0.156, 0.735, 0.205, 0.016), 0.0035, 6, true);
  // The grille: arches, rays and a medallion over glowing cloth
  rod(B, CHROME, ring(0.25, 0.187, 0.342, 0.198, 0.03), 0.0085, 8, true);
  for (const [r, k] of [[0.075, GOLD], [0.125, CHROME], [0.175, GOLD], [0.225, CHROME]]) rod(B, k, Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return V(Math.cos(a) * r, 0.2 + Math.sin(a) * r * 1.35, 0.202); }), k === GOLD ? 0.0045 : 0.006, 8);
  for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12, far = Math.min(0.24 / Math.max(0.01, Math.abs(Math.cos(a))), 0.31 / Math.sin(a)); rod(B, GOLD, [V(Math.cos(a) * 0.06, 0.2 + Math.sin(a) * 0.06, 0.197), V(Math.cos(a) * far, 0.2 + Math.sin(a) * far, 0.197)], 0.0035, 6); }
  for (const y of [0.172, 0.186]) rod(B, GOLD, [V(-0.24, y, 0.199), V(0.24, y, 0.199)], 0.004, 6);
  B.turned(GOLD, 9, [[0.06, 0], [0.06, 0.008], [0.052, 0.014], [0.046, 0.01], [0.04, 0.014], [0.028, 0.012], [0.018, 0.02], [0, 0.024]], 32, (p) => { const a = Math.atan2(p.x, p.z), d = Math.hypot(p.x, p.z) * (p.y < 0.012 ? 1 + 0.06 * Math.cos(a * 16) : 1); p.set(Math.sin(a) * d, 0.21 + Math.cos(a) * d, 0.2 + p.y); }, true);
  // Inside the window: the turntable, the arm and a row of waiting records
  const tilt = (p) => p.applyAxisAngle(V(1, 0, 0), 0.85).add(V(0, 1.0, 0.108));
  B.turned(CHROME, 9, [[0, -0.02], [0.03, -0.02], [0.03, -0.01], [0.118, -0.008], [0.121, -0.003], [0.118, 0.001], [0, 0.001]], 40, tilt); B.turned(GOLD, 9, [[0.009, 0.004], [0.009, 0.009], [0.003, 0.014], [0, 0.015]], 12, tilt);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) B.turned(INK, 9, [[0, 0], [0.062, 0], [0.062, 0.0025], [0, 0.0025]], 22, (p) => p.set(s * (0.132 + i * 0.0095) + p.y, 1.0 + p.x, 0.07 + p.z));
  for (const s of [-1, 1]) for (const y of [0.945, 0.965]) rod(B, CHROME, [V(s * 0.125, y, 0.115), V(s * 0.222, y, 0.115)], 0.004, 6);
  rod(B, CHROME, [V(0.115, 0.95, 0.09), V(0.118, 1.06, 0.075), V(0.1, 1.1, 0.085), V(0.06, 1.075, 0.115), V(0.045, 1.045, 0.137)], 0.006, 8); box(IVORY, 0, [0.043, 1.038, 0.14], [0.024, 0.026, 0.014], 0.005, 1, [1, 1, 1]);
  // Coin slot
  box(CHROME, 0, [0.351, 0.735, 0.24], [0.05, 0.09, 0.012], 0.005, 1, [1, 2, 1]); box(INK, 0, [0.351, 0.75, 0.2475], [0.006, 0.034, 0.003], 0.001, 1, [1, 1, 1]);
  return B.finish();
}
const satin = () => canvas(512, 420, (g, w, h) => { // pleated satin that fans out behind the turntable
  const k = g.createRadialGradient(w / 2, h * 0.75, 20, w / 2, h * 0.75, 380); k.addColorStop(0, '#ffd28a'); k.addColorStop(0.35, '#e0702c'); k.addColorStop(1, '#5a0d14'); g.fillStyle = k; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const a = Math.PI * (i / 45), x = w / 2 + Math.cos(a) * 600, y = h * 0.86 - Math.sin(a) * 600, b = a + 0.035; g.fillStyle = i % 2 ? 'rgba(70,0,8,.34)' : 'rgba(255,236,190,.2)'; g.beginPath(); g.moveTo(w / 2, h * 0.86); g.lineTo(x, y); g.lineTo(w / 2 + Math.cos(b) * 600, h * 0.86 - Math.sin(b) * 600); g.fill(); }
  g.fillStyle = 'rgba(40,4,8,.55)'; g.fillRect(0, h * 0.86, w, h);
});
const litCloth = () => canvas(512, 384, (g, w, h) => { // speaker cloth with lamps behind it
  g.fillStyle = '#6b0c12'; g.fillRect(0, 0, w, h); for (const [x, c, r] of [[w * 0.5, 'rgba(255,190,80,.95)', 250], [w * 0.12, 'rgba(255,90,30,.75)', 170], [w * 0.88, 'rgba(255,90,30,.75)', 170]]) { const k = g.createRadialGradient(x, h * 0.92, 8, x, h * 0.92, r); k.addColorStop(0, c); k.addColorStop(1, 'rgba(160,20,20,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
  for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(30,0,0,${y % 8 ? 0.2 : 0.07})`; g.fillRect(0, y, w, 2); } for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(255,220,150,${x % 8 ? 0.06 : 0.02})`; g.fillRect(x, 0, 2, h); }
});
const bubbles = () => { const t = canvas(64, 512, (g, w, h) => {
  for (let x = 0; x < w; x++) { const q = Math.cos((x / w - 0.25) * Math.PI * 2), v = Math.round(178 + 77 * Math.max(0, q)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); }
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const x = rnd() * w, y = 8 + rnd() * (h - 16), r = 1 + rnd() * 3.4; g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(x, y, r * 0.6, r * 2.1, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(120,120,120,.3)'; g.beginPath(); g.ellipse(x + r * 0.2, y + r * 0.6, r * 0.35, r * 1.2, 0, 0, 7); g.fill(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2.2); return t; };

// ---------- Gramophone ----------
export const SLOPE = -Math.PI / 4;
function buildGramophone() {
  const B = new Builder(KINDS, 2), box = boxes(B), P = V(0, 0), T = V(0, 0), side = V(0, 0), up = V(0, 0);
  // Cabinet: plinth on bun feet, twisted columns, raised panels, stepped top
  for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) B.turned(DARK, 9, [[0, 0], [0.03, 0.002], [0.042, 0.018], [0.042, 0.03], [0.028, 0.046], [0.032, 0.05]], 20, (p) => { p.x += x; p.z += z; });
  box(DARK, 0, [0, 0.075, 0], [0.64, 0.06, 0.64], 0.016, 0, [8, 1, 8]); box(DARK, 0, [0, 0.112, 0], [0.61, 0.022, 0.61], 0.01, 0, [8, 1, 8]); box(VENEER, 0, [0, 0.4, 0], [0.52, 0.58, 0.52], 0.004, 1, [8, 8, 8]);
  for (const x of [-0.264, 0.264]) for (const z of [-0.264, 0.264]) {
    B.turned(DARK, 9, Array.from({ length: 33 }, (_, i) => [0.024, 0.165 + i / 32 * 0.45]), 14, (p) => { const a = Math.atan2(p.x, p.z), r = 0.0215 + 0.0055 * Math.cos(2 * a - p.y * 46); p.set(x + Math.sin(a) * r, p.y, z + Math.cos(a) * r); });
    for (const y of [0.123, 0.61]) { box(DARK, 0, [x, y + 0.02, z], [0.062, 0.04, 0.062], 0.007, 1, [1, 1, 1]); B.turned(GOLD, 9, [[0.026, 0], [0.031, 0.004], [0.026, 0.008]], 18, (p) => { p.x += x; p.y += y + (y < 0.3 ? 0.04 : -0.008); p.z += z; }); }
  }
  for (const s of [-1, 1]) {
    box(DARK, 0, [s * 0.108, 0.4, 0.262], [0.2, 0.44, 0.016], 0.005, 1, [2, 6, 1]); box(VENEER, 1, [s * 0.108, 0.4, 0.272], [0.148, 0.386, 0.018], 0.0088, 1, [2, 6, 1]);
    rod(B, GOLD, ring(0.083, 0.202, 0.4, 0.27, 0.012).map((p) => V(p.x + s * 0.108, p.y, p.z)), 0.0032, 6, true);
    B.turned(GOLD, 9, [[0.014, 0], [0.006, 0.004], [0.006, 0.012], [0.013, 0.018], [0.01, 0.026], [0, 0.028]], 18, (p) => p.set(s * 0.02 + p.x, 0.42 + p.z, 0.272 + p.y), true);
    box(DARK, 0, [s * 0.262, 0.4, 0], [0.016, 0.44, 0.4], 0.005, 1, [1, 6, 4]); box(VENEER, 1, [s * 0.27, 0.4, 0], [0.018, 0.386, 0.34], 0.0088, 1, [1, 6, 4]);
  }
  box(DARK, 0, [0, 0.668, 0], [0.61, 0.024, 0.61], 0.01, 0, [8, 1, 8]); box(DARK, 0, [0, 0.695, 0], [0.655, 0.034, 0.655], 0.016, 0, [8, 1, 8]);
  // The sloping plate of buttons
  const c = Math.cos(SLOPE), s = Math.sin(SLOPE); box(DARK, 2, [0, 0.765, 0.14], [0.49, 0.1, 0.12], 0.006, 0, [6, 1, 2]);
  const lean = (p) => { const y = p.y, z = p.z; p.y = 0.832 + y * c - z * s; p.z = 0.176 + y * s + z * c; return p; };
  B.cushion(2, [0.54, 0.318, 0.03], 0.012, [8, 5, 1], (p) => { lean(p); }, DARK); rod(B, GOLD, ring(0.252, 0.142, 0, 0.0165, 0.012).map(lean), 0.0042, 6, true);
  // The motor box
  box(DARK, 1, [0, 0.728, -0.115], [0.45, 0.036, 0.4], 0.014, 0, [6, 1, 6]); box(VENEER, 1, [0, 0.82, -0.115], [0.4, 0.17, 0.35], 0.006, 0, [6, 3, 6]); box(DARK, 1, [0, 0.9, -0.115], [0.42, 0.014, 0.37], 0.006, 0, [6, 1, 6]); box(DARK, 1, [0, 0.913, -0.115], [0.44, 0.02, 0.39], 0.009, 0, [6, 1, 6]);
  for (const x of [-0.2, 0.2]) for (const z of [-0.29, 0.06]) B.turned(GOLD, 9, [[0.011, 0.745], [0.011, 0.752], [0.007, 0.756], [0.0075, 0.88], [0.011, 0.884], [0.011, 0.892]], 14, (p) => { p.x += x; p.z += z; });
  B.turned(GOLD, 9, [[0.15, 0], [0.154, 0.003], [0.154, 0.009], [0.15, 0.012], [0.147, 0.0125]], 48, (p) => p.set(p.x - 0.03, p.y + 0.922, p.z - 0.1)); B.turned(INK, 9, [[0.147, 0.0118], [0, 0.0118]], 48, (p) => p.set(p.x - 0.03, p.y + 0.922, p.z - 0.1)); B.turned(GOLD, 9, [[0.006, 0], [0.006, 0.01], [0.003, 0.014], [0, 0.015]], 12, (p) => p.set(p.x - 0.03, p.y + 0.936, p.z - 0.1));
  rod(B, GOLD, [V(0.19, 0.82, -0.1), V(0.262, 0.82, -0.1), V(0.27, 0.812, -0.1), V(0.272, 0.79, -0.1), V(0.272, 0.735, -0.1), V(0.276, 0.727, -0.1), V(0.29, 0.725, -0.1)], 0.006, 10); B.turned(DARK, 9, [[0, 0], [0.011, 0.002], [0.014, 0.02], [0.011, 0.05], [0, 0.052]], 16, (p) => p.set(0.286 + p.y, 0.725 + p.z, -0.1 + p.x));
  B.turned(GOLD, 9, [[0.02, 0], [0.02, 0.004], [0.012, 0.007], [0.009, 0.007]], 18, (p) => p.set(0.198 + p.y, 0.82 + p.z, -0.1 + p.x));
  // The horn: a tube that rises at the back, curls over and opens in eight petals, enamelled outside and gilded within
  const line = new THREE.CatmullRomCurve3([[0.155, 0.93, -0.25], [0.155, 1.05, -0.275], [0.13, 1.17, -0.3], [0.07, 1.29, -0.25], [0.02, 1.38, -0.12], [0, 1.43, 0.05]].map((p) => V(...p)));
  const wide = (t) => 0.013 + 0.055 * t * t + 0.075 * Math.pow(t, 5) + 0.15 * Math.pow(t, 14), rings = Array.from({ length: 23 }, (_, i) => 1 - Math.pow(1 - i / 22, 1.7));
  const flute = (t, a) => { const fold = Math.abs(Math.cos(a * 4)), k = smooth(0.35, 1, t); return [1 + k * (0.13 * Math.pow(fold, 0.55) - 0.05), smooth(0.86, 1, t) * 0.05 * (1 - Math.pow(fold, 0.7))]; };
  const onHorn = (t, a, r, out) => { const [k, back] = flute(t, a); line.getPoint(t, P); line.getTangent(t, T); side.set(1, 0, 0).addScaledVector(T, -T.x).normalize(); up.crossVectors(side, T); return out.copy(P).addScaledVector(side, Math.sin(a) * r * k).addScaledVector(up, Math.cos(a) * r * k).addScaledVector(T, -back); };
  for (const inner of [0, 1]) B.turned(inner ? GOLD : IVORY + 0, inner ? 8 : 7, rings.map((t) => [wide(t) - inner * 0.003, t]), 72, (p) => { onHorn(p.y, Math.atan2(p.x, p.z), Math.hypot(p.x, p.z), p); }, !!inner);
  rod(B, GOLD, Array.from({ length: 96 }, (_, i) => onHorn(1, i / 96 * Math.PI * 2, wide(1), V(0, 0))), 0.0045, 6, true); // the rolled lip
  for (let i = 0; i < 8; i++) rod(B, GOLD, Array.from({ length: 13 }, (_, j) => onHorn(0.42 + 0.58 * j / 12, (i + 0.5) / 8 * Math.PI * 2, wide(0.42 + 0.58 * j / 12) + 0.002, V(0, 0))), 0.0022, 5); // seams
  for (const [t, r] of [[0.02, 0.019], [0.36, 0.027]]) { const at = [-0.01, 0, 0.01].map((d) => line.getPoint(Math.max(0, t + d))); rod(B, GOLD, at, r, 18); }
  // The bracket, the arm, and the sound box with its needle
  B.turned(GOLD, 9, [[0.032, 0.922], [0.032, 0.928], [0.024, 0.934], [0.017, 0.94], [0.017, 0.955], [0.021, 0.96], [0.021, 0.972], [0.012, 0.98], [0, 0.982]], 24, (p) => p.set(p.x + 0.155, p.y, p.z - 0.25));
  rod(B, GOLD, new THREE.CatmullRomCurve3([V(0.155, 0.966, -0.25), V(0.15, 0.976, -0.18), V(0.115, 0.984, -0.11), V(0.075, 0.982, -0.07), V(0.055, 0.975, -0.055)]).getPoints(16), 0.0085, 12);
  B.turned(GOLD, 9, [[0, -0.008], [0.024, -0.008], [0.028, -0.004], [0.028, 0.004], [0.024, 0.008], [0.02, 0.006], [0.006, 0.006], [0.004, 0.01], [0, 0.011]], 28, (p) => { const x = p.x, y = p.y, z = p.z; p.set(0.047 + x * 0.55 + y * 0.83, 0.967 + z, -0.05 - x * 0.83 + y * 0.55); });
  rod(B, CHROME, [V(0.05, 0.945, -0.045), V(0.046, 0.9395, -0.04)], 0.0014, 6);
  return B.finish();
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const recordTop = () => canvas(512, 512, (g) => {
  g.fillStyle = '#100e0e'; g.fillRect(0, 0, 512, 512); for (let r = 94; r < 252; r += 2.5) { g.strokeStyle = `rgba(255,255,255,${0.035 + 0.05 * Math.abs(Math.sin(r * 0.7)) + (r % 40 < 3 ? 0.08 : 0)})`; g.lineWidth = 1; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  for (const a of [0.4, 3.54]) for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,240,220,.018)'; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 250, a + i * 0.02, a + 0.5 - i * 0.02); g.fill(); }
  g.fillStyle = '#7a1a1e'; g.beginPath(); g.arc(256, 256, 88, 0, 7); g.fill(); g.strokeStyle = '#d9b878'; g.lineWidth = 3; for (const r of [80, 74]) { g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  g.fillStyle = '#f0dcae'; g.textAlign = 'center'; g.font = '600 28px Georgia, serif'; g.fillText('Unimatrix', 256, 226); g.font = 'italic 18px Georgia, serif'; g.fillText('zero knowledge', 256, 300); g.fillText('78', 256, 322); g.fillStyle = '#c9b27c'; g.beginPath(); g.arc(256, 256, 7, 0, 7); g.fill();
});

// ---------- Wireless ----------
function buildWireless(lift) { // `lift`: how high its table is, or 0 to stand on a shelf
  const B = new Builder(KINDS, 2), box = boxes(B), up = (pts) => pts.map((p) => V(p.x, p.y + lift, p.z)), outline = (w, low, spring, peak, n = 32) => archLine(w, low, spring, 0, n, peak);
  if (lift) { // a little console table
    box(DARK, 0, [0, lift - 0.012, 0], [0.62, 0.024, 0.36], 0.011, 0, [8, 1, 4]); box(DARK, 0, [0, lift - 0.032, 0], [0.58, 0.018, 0.33], 0.008, 0, [8, 1, 4]); box(VENEER, 0, [0, lift - 0.085, 0], [0.54, 0.09, 0.29], 0.005, 0, [8, 2, 4]); box(DARK, 0, [0, lift - 0.085, 0.146], [0.3, 0.062, 0.012], 0.005, 0, [4, 1, 1]); knob(B, GOLD, 0, lift - 0.085, 0.151, 0.009, 0.018);
    for (const x of [-0.24, 0.24]) for (const z of [-0.115, 0.115]) { const h = lift - 0.13; B.turned(DARK, 9, [[0, 0], [0.012, 0.001], [0.018, 0.012], [0.012, 0.028], [0.013, 0.06], [0.022, h * 0.72], [0.014, h * 0.76], [0.024, h * 0.8], [0.024, h * 0.84], [0.016, h * 0.88], [0.024, h * 0.93], [0.024, h]], 20, (p) => { p.x += x; p.z += z; }); }
    box(DARK, 0, [0, 0.16, 0], [0.47, 0.016, 0.22], 0.007, 0, [6, 1, 3]);
  }
  box(DARK, 0, [0, lift + 0.014, 0.002], [0.52, 0.028, 0.29], 0.01, 0, [8, 1, 4]); box(DARK, 0, [0, lift + 0.033, 0.002], [0.5, 0.014, 0.272], 0.006, 0, [8, 1, 4]);
  const raise = (s) => shapeOf(up(s)); cut(B, VENEER, raise(outline(0.238, 0.036, 0.3, 1.08)), -0.12, 0.1, 0.012);
  const hole = up(outline(0.165, 0.292, 0.345, 0.98, 28)).reverse(); // the opening for the loudspeaker
  cut(B, DARK, shapeOf(up(outline(0.23, 0.036, 0.3, 1.075)), [hole]), 0.096, 0.122, 0.006);
  for (const z of [-0.06, 0.02]) rod(B, DARK, up(archLine(0.239, 0.04, 0.3, z, 32, 1.08)), 0.0075, 8);
  rod(B, DARK, up(archLine(0.234, 0.04, 0.3, 0.114, 36, 1.075)), 0.0115, 10); rod(B, GOLD, up(archLine(0.219, 0.28, 0.3, 0.123, 36, 1.075)), 0.0028, 6); rod(B, DARK, up([...archLine(0.169, 0.288, 0.345, 0.122, 30, 0.98)]), 0.0075, 8, true);
  // Fretwork: three pointed windows and a rose, like a chapel
  const top = (x) => 0.345 + 0.165 * 0.98 * Math.sqrt(Math.max(0, 1 - (x / 0.165) ** 2)), bar = (pts, r = 0.0058) => rod(B, DARK, up(pts), r, 8);
  for (const x of [-0.055, 0.055]) bar([V(x, 0.292, 0.116), V(x, top(x), 0.116)]);
  for (const x of [-0.11, 0, 0.11]) for (const s of [-1, 1]) bar(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(x + s * 0.052 * Math.cos(t * Math.PI / 2), 0.35 + 0.062 * Math.sin(t * Math.PI / 2) + 0.012 * t * t, 0.116); }));
  bar(Array.from({ length: 24 }, (_, i) => V(Math.sin(i / 24 * 6.2832) * 0.027, 0.458 + Math.cos(i / 24 * 6.2832) * 0.027, 0.117)).concat(V(0, 0.485, 0.117)), 0.0045); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; bar([V(0, 0.458, 0.117), V(Math.sin(a) * 0.026, 0.458 + Math.cos(a) * 0.026, 0.117)], 0.0025); }
  for (const s of [-1, 1]) { knob(B, INK, s * 0.198, lift + 0.3, 0.12, 0.0145, 0.018); B.turned(GOLD, 9, [[0.02, 0], [0.02, 0.003], [0.015, 0.004]], 20, (p) => p.set(s * 0.198 + p.x, lift + 0.3 + p.z, 0.121 + p.y), true); }
  rod(B, GOLD, up(ring(0.204, 0.107, 0.16, 0.123, 0.012)), 0.005, 8, true);
  return B.finish();
}
const goldCloth = () => canvas(256, 192, (g, w, h) => { g.fillStyle = '#a98346'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const k = ((x >> 2) + (y >> 2)) % 2, d = Math.sin(x * 0.2) * Math.sin(y * 0.2) > 0.3; g.fillStyle = d ? (k ? '#6e4a22' : '#80592b') : k ? '#c29a58' : '#8f6b36'; g.fillRect(x, y, 3, 3); } const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(25,12,4,.6)'); k.addColorStop(0.5, 'rgba(25,12,4,.12)'); g.fillStyle = k; g.fillRect(0, 0, w, h); });

// ---------- Putting them together ----------
// face: the picture of buttons — width, height, middle and backward lean. box: the space each one fills.
export const PLAYERS = {
  jukebox: { build: buildJukebox, face: { size: [0.478, 0.296], at: [0, 0.735, 0.2], lean: 0 }, box: [[-0.43, 0, -0.31], [0.43, 1.54, 0.27]] },
  gramophone: { build: buildGramophone, face: { size: [0.488, 0.268], at: [0, 0.8445, 0.1885], lean: SLOPE }, box: [[-0.33, 0, -0.42], [0.33, 1.66, 0.33]] },
  wireless: { build: () => buildWireless(0.66), face: { size: [0.396, 0.202], at: [0, 0.82, 0.1235], lean: 0 }, box: [[-0.31, 0, -0.18], [0.31, 1.22, 0.18]] },
  shelf: { build: () => buildWireless(0), face: { size: [0.396, 0.202], at: [0, 0.16, 0.1235], lean: 0 }, box: [[-0.26, 0, -0.14], [0.26, 0.56, 0.15]] },
};
let paints = null, moving = []; const made = new Map();
function palette(shaded) {
  if (paints) return paints; const wood = walnutGrain(), glow = bubbles(); moving = [glow];
  return (paints = { solid: [shaded({ map: wood, color: 0x5c2410, roughness: 0.26 }), shaded({ map: wood, color: 0xa04e22, roughness: 0.24 }), shaded({ color: 0xc89a4c, roughness: 0.24, metalness: 1 }), shaded({ color: 0xd8d8da, roughness: 0.14, metalness: 1 }), shaded({ color: 0x120f0f, roughness: 0.22 }), shaded({ color: 0xe9dcc0, roughness: 0.35 })], tube: new THREE.MeshBasicMaterial({ map: glow, vertexColors: true, toneMapped: false }), enamel: shaded({ color: 0x5a0f14, roughness: 0.2 }) });
}
const plain = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });
export function shapesFor(kind, shaded) { // what every copy shares
  if (made.has(kind)) return made.get(kind); const paint = palette(shaded), extra = [], list = [];
  PLAYERS[kind].build().forEach((g, i) => {
    if (!g.index.count) return; const P = g.attributes.position, N = g.attributes.normal; // undersides and low places get a little less light
    const dim = Float32Array.from({ length: P.count }, (_, j) => (kind === 'shelf' ? 0.9 : Math.min(1, 0.6 + 0.4 * Math.min(1, P.getY(j) / 0.35))) * (0.8 + 0.2 * Math.max(-1, N.getY(j)))), out = withShading(g, dim, dim);
    if (i === TUBE) { const c = new THREE.Color(), col = [], stops = [[0.1, '#ff3a1c'], [0.55, '#ff7a1e'], [1.0, '#ffb52e'], [1.45, '#ffe07a']].map(([y, h]) => [y, new THREE.Color(h)]); for (let j = 0; j < P.count; j++) { const y = P.getY(j), thin = Math.abs(Math.hypot(P.getX(j), Math.max(0, y - YC)) - 0.285) < 0.02; let k = 0; while (k < 2 && y > stops[k + 1][0]) k++; c.lerpColors(stops[k][1], stops[k + 1][1], Math.min(1, Math.max(0, (y - stops[k][0]) / (stops[k + 1][0] - stops[k][0])))); if (thin) c.set('#46d66a').lerp(new THREE.Color('#d8f27a'), Math.min(1, Math.max(0, (y - 0.3) / 1.1))); col.push(c.r, c.g, c.b); } out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
    out.computeBoundingBox(); list.push([out, i === TUBE ? paint.tube : kind === 'gramophone' && i === IVORY ? paint.enamel : paint.solid[i]]);
  });
  const sheet = (shape, z, map, [x0, y0, x1, y1]) => { const g = new THREE.ShapeGeometry(shape, 20), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0)); g.translate(0, 0, z); g.computeBoundingBox(); extra.push([g, plain(map)]); };
  if (kind === 'jukebox') { sheet(shapeOf(archLine(0.25, 0.89, YC, 0, 24)), 0.022, satin(), [-0.25, 0.89, 0.25, 1.31]); sheet(shapeOf(ring(0.25, 0.187, 0.342, 0, 0.03)), 0.19, litCloth(), [-0.25, 0.155, 0.25, 0.53]); }
  else if (kind !== 'gramophone') { const l = kind === 'shelf' ? 0 : 0.66; sheet(shapeOf(archLine(0.17, 0.288 + l, 0.345 + l, 0, 20)), 0.103, goldCloth(), [-0.17, 0.288 + l, 0.17, 0.52 + l]); }
  made.set(kind, [...list, ...extra]); return made.get(kind);
}
let discTop = null;
function record(r) { discTop ??= [new THREE.MeshStandardMaterial({ map: recordTop(), roughness: 0.32 }), new THREE.MeshStandardMaterial({ color: 0x121010, roughness: 0.45 })]; return new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.003, 48), [discTop[1], discTop[0], discTop[1]]); }
// One finished player. `material` is the picture of its buttons.
export function makePlayer(kind, shaded, material) {
  const group = new THREE.Group(), { face, box } = PLAYERS[kind]; for (const [g, m] of shapesFor(kind, shaded)) group.add(new THREE.Mesh(g, m));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material); screen.scale.set(...face.size, 1); screen.position.set(...face.at); screen.rotation.x = face.lean; group.add(screen);
  let disc = null; if (kind === 'gramophone') { disc = record(0.137); disc.position.set(-0.03, 0.9365, -0.1); } else if (kind === 'jukebox') { disc = record(0.112); disc.position.set(0, 1.002, 0.1108); disc.rotation.x = 0.85; }
  if (disc) { disc.userData.loose = true; group.add(disc); }
  return { group, screen, disc, box: new THREE.Box3(V(...box[0]), V(...box[1])), spin(by) { disc?.rotateY(-by); } };
}
export const bubble = (dt) => { for (const t of moving) t.offset.y -= dt * 0.11; }; // the bubbles rise in the jukebox's tubes
// Where on a player's buttons a straight line lands, from 0 to 1, or null
const back = new THREE.Matrix4(), line = new THREE.Ray();
export function faceHit(screen, ray, at) { line.copy(ray).applyMatrix4(back.copy(screen.matrixWorld).invert()); const o = line.origin, d = line.direction, t = -o.z / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (!(o.z > 0) || !(t > 0) || Math.abs(x) > 0.5 || Math.abs(y) > 0.5) return null; at?.set(x, y, 0).applyMatrix4(screen.matrixWorld); return { x: x + 0.5, y: y + 0.5 }; }
