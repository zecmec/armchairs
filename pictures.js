// What hangs in the picture frames: three paintings of our own, or your photos.
import * as THREE from './lib/three.module.js';
import { files } from './files.js';
import { PICTURES } from './stock.js';
import { PICTURE_FOLDER } from './places.js';

const EACH = 12; // seconds for each photo when a frame goes through them all
const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; let s = 7; draw(c.getContext('2d'), w, h, () => (s = (s * 16807) % 2147483647) / 2147483647); return c; };
export const ART = {
  zebra: { name: 'Stripes', make: () => paint(768, 576, (g, w, h) => { g.fillStyle = '#efe6d3'; g.fillRect(0, 0, w, h); g.fillStyle = '#17110f'; for (let i = -1; i < 13; i++) { const x = i * 66; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 12) g.lineTo(x + Math.sin(y / 92 + i * 0.7) * 34 + y * 0.1, y); for (let y = h; y >= 0; y -= 12) g.lineTo(x + 15 + 17 * Math.abs(Math.sin(y / 130 + i)) + Math.sin(y / 92 + i * 0.7) * 34 + y * 0.1, y); g.fill(); } g.fillStyle = '#b3262e'; g.beginPath(); g.arc(w * 0.72, h * 0.3, 58, 0, 7); g.fill(); }) },
  hills: { name: 'Evening hills', make: () => paint(768, 576, (g, w, h, r) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#24324f'); k.addColorStop(0.45, '#c9785a'); k.addColorStop(0.62, '#f0c78a'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = '#fbe6b4'; g.beginPath(); g.arc(w * 0.64, h * 0.47, 30, 0, 7); g.fill(); ['#8a5a62', '#5f4257', '#3a3046', '#1e1d2c'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.55 + i * 0.1) + Math.sin(x / (150 - i * 22) + i * 2) * 26 + Math.sin(x / 47 + i) * 7); g.lineTo(w, h); g.fill(); }); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,235,210,${r() * 0.07})`; g.fillRect(r() * w, r() * h, 2 + r() * 9, 1.5); } }) },
  shapes: { name: 'Three circles', make: () => paint(576, 768, (g, w, h) => { g.fillStyle = '#e8dcc3'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'multiply'; [['#c8452f', 0.4, 0.33, 0.3], ['#2f6f78', 0.62, 0.52, 0.28], ['#e0a93a', 0.38, 0.68, 0.22]].forEach(([c, x, y, r]) => { g.fillStyle = c; g.beginPath(); g.arc(x * w, y * h, r * w, 0, 7); g.fill(); }); g.fillStyle = '#231d1b'; g.fillRect(w * 0.12, h * 0.86, w * 0.76, 7); }) },
};
const kept = new Map(); // pictures in use: key → { map, shape, ready }
function get(key) {
  if (kept.has(key)) return kept.get(key); const e = { map: null, shape: 1, ready: false }; kept.set(key, e);
  const put = (c) => { if (kept.get(key) !== e) return; e.map = new THREE.CanvasTexture(c); e.map.colorSpace = THREE.SRGBColorSpace; e.map.anisotropy = 8; e.shape = c.width / c.height; e.ready = true; };
  const stock = key.startsWith('art:') && PICTURES[key.slice(4)] ? key.slice(4) : null;
  if (stock) fetch(`${PICTURE_FOLDER}${stock}.jpg`).then((r) => { if (!r.ok) throw new Error(stock); return r.blob(); }).then((b) => createImageBitmap(b)).then((b) => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); b.close(); put(c); }).catch(() => put(ART.hills.make())); // no connection
  else if (key.startsWith('art:')) put((ART[key.slice(4)] ?? ART.zebra).make());
  else { const f = files.find(key.slice(6)); if (f) createImageBitmap(f.blob).then((b) => { const k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); put(c); }, () => {}); }
  return e;
}
// Which picture a frame should show now. A photo that has been deleted gives way to a painting.
function keyFor(look, now, turn) {
  if (look === 'all') { const l = files.list('photo'); return l.length ? `photo:${l[(Math.floor(now / EACH) + turn) % l.length].id}` : 'art:zebra'; }
  if (look.startsWith('tour:')) { const l = Object.keys(PICTURES).filter((k) => PICTURES[k].shelf === look.slice(5)); return l.length ? `art:${l[(Math.floor(now / EACH) + turn * 5) % l.length]}` : 'art:zebra'; }
  if (look.startsWith('photo:')) return files.find(look.slice(6)) ? look : 'art:hills'; return look.startsWith('art:') ? look : 'art:zebra';
}
// frames: [{ look, mesh, size: [w, h] }]. Returns true if any of them changed.
export function hang(frames, now, light) {
  let changed = false; const used = new Set();
  frames.forEach((f, i) => {
    const key = keyFor(f.look, now, i), e = get(key); used.add(key); if (f.key) used.add(f.key);
    if (!f.mesh.material.color.equals(light)) f.mesh.material.color.copy(light);
    if (key !== f.key && e.ready) { f.key = key; used.add(key); f.mesh.material.map = e.map; f.mesh.material.needsUpdate = true; const [w, h] = f.size, wide = Math.min(w, h * e.shape); f.mesh.scale.set(wide, wide / e.shape, 1); f.mesh.visible = true; changed = true; }
  });
  for (const [k, e] of kept) if (!used.has(k) && e.ready) { e.map.dispose(); kept.delete(k); }
  return changed;
}
export const plate = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false })); m.visible = false; m.userData.flat = true; return m; };
