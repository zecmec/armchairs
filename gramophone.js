// A horn gramophone on a mahogany cabinet. It stands in the dressing room and plays as you arrive.
// In real metres, standing on y = 0 and facing +z.
import * as THREE from './lib/three.module.js';
import { Builder } from './chair.js';

const DARK = 0, PANEL = 1, BRASS = 2;
export const FACE = { w: 0.5, h: 0.2778, y: 0.84, z: 0.183, tilt: -Math.PI / 4 }; // the sloping panel of buttons
export const BLOCKS = [{ c: [0, 0.36, 0], h: [0.26, 0.34, 0.26], tilt: 0 }, { c: [0, 0.82, -0.11], h: [0.19, 0.09, 0.17], tilt: 0 }, { c: [0, 0.79, 0.14], h: [0.24, 0.07, 0.06], tilt: 0 }];

export function buildGramophone(boxes) {
  const B = new Builder(4, 2), box = boxes(B), P = new THREE.Vector3(), T = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  box(DARK, 0, [0, 0.05, 0], [0.6, 0.1, 0.62], 0.012, 0, [8, 1, 8]); box(PANEL, 0, [0, 0.39, 0], [0.54, 0.6, 0.56], 0.004, 1, [8, 8, 8]);
  for (const s of [-1, 1]) {
    box(DARK, 0, [s * 0.258, 0.39, 0.27], [0.045, 0.6, 0.045], 0.012, 1, [1, 8, 1]); box(PANEL, 0, [s * 0.118, 0.39, 0.285], [0.224, 0.5, 0.02], 0.008, 1, [4, 8, 1]);
    B.turned(BRASS, 9, [[0.013, 0], [0.006, 0.004], [0.006, 0.012], [0.013, 0.018], [0.01, 0.026], [0, 0.028]], 14, (p) => p.set(s * 0.03 + p.x, 0.42 + p.z, 0.295 + p.y), true);
  }
  box(DARK, 0, [0, 0.705, 0], [0.62, 0.035, 0.64], 0.012, 0, [8, 1, 8]);
  // The sloping panel, and the wedge that holds it up
  const c = Math.cos(FACE.tilt), s = Math.sin(FACE.tilt); box(DARK, 2, [0, 0.765, 0.14], [0.48, 0.09, 0.12], 0.004, 0, [6, 1, 2]);
  B.cushion(2, [0.53, 0.31, 0.028], 0.008, [8, 5, 1], (p) => { const y = p.y, z = p.z; p.y = FACE.y - 0.012 + y * c - z * s; p.z = FACE.z - 0.012 + y * s + z * c; }, DARK);
  // The box that turns the record, with its crank
  box(DARK, 1, [0, 0.735, -0.11], [0.42, 0.03, 0.38], 0.01, 0, [6, 1, 6]); box(PANEL, 1, [0, 0.82, -0.11], [0.38, 0.17, 0.34], 0.006, 0, [6, 3, 6]); box(DARK, 1, [0, 0.911, -0.11], [0.41, 0.022, 0.37], 0.009, 0, [6, 1, 6]);
  B.turned(BRASS, 9, [[0.15, 0], [0.153, 0.004], [0.15, 0.009], [0, 0.009]], 40, (p) => p.set(p.x - 0.03, p.y + 0.921, p.z - 0.1));
  B.turned(BRASS, 9, [[0.005, 0], [0.005, 0.07]], 8, (p) => p.set(0.19 + p.y, 0.82 + p.z, -0.1 + p.x)); B.turned(BRASS, 9, [[0.005, -0.075], [0.005, 0.006]], 8, (p) => p.set(0.257 + p.x, 0.82 + p.y, -0.1 + p.z)); B.turned(DARK, 9, [[0, 0], [0.011, 0.002], [0.013, 0.02], [0.011, 0.045], [0, 0.047]], 12, (p) => p.set(0.257 + p.y, 0.745 + p.z, -0.1 + p.x));
  // The horn: a tube that rises at the back, curls over and opens like a flower
  const line = new THREE.CatmullRomCurve3([[0.155, 0.92, -0.245], [0.155, 1.05, -0.27], [0.125, 1.18, -0.285], [0.06, 1.31, -0.22], [0.01, 1.41, -0.08], [0, 1.46, 0.07]].map((p) => new THREE.Vector3(...p)));
  const wide = (t) => 0.012 + 0.05 * t * t + 0.21 * Math.pow(t, 6), rings = Array.from({ length: 27 }, (_, i) => 1 - Math.pow(1 - i / 26, 1.6));
  for (const inner of [0, 1]) B.turned(BRASS, 9, rings.map((t) => [wide(t) - inner * 0.0025, t]), 40, (p) => {
    const t = p.y, petal = 1 + 0.045 * t * t * t * t * Math.abs(Math.cos(Math.atan2(p.x, p.z) * 4)); line.getPoint(t, P); line.getTangent(t, T); side.set(1, 0, 0).addScaledVector(T, -T.x).normalize(); up.crossVectors(side, T); const x = p.x * petal, z = p.z * petal; p.copy(P).addScaledVector(side, x).addScaledVector(up, z);
  }, !!inner);
  // The arm that carries the needle
  const rod = (a, b, r) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()), l = D.length(); B.turned(BRASS, 9, [[0, 0], [r, 0.001], [r, l - 0.001], [0, l]], 12, (p) => p.applyQuaternion(q).add(A)); };
  rod([0.155, 0.965, -0.245], [0.045, 0.962, -0.08], 0.008); rod([0.045, 0.944, -0.084], [0.045, 0.972, -0.076], 0.02);
  B.turned(BRASS, 9, [[0.024, 0.921], [0.024, 0.93], [0.014, 0.938], [0.014, 0.975], [0, 0.98]], 16, (p) => p.set(p.x + 0.155, p.y, p.z - 0.245));
  return B.finish();
}

export function makeRecord() { // spins while the music plays
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#121010'; g.fillRect(0, 0, 512, 512); for (let r = 96; r < 250; r += 5) { g.strokeStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.abs(Math.sin(r))})`; g.lineWidth = 1.5; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  for (const a of [0.4, 3.54]) { const k = g.createRadialGradient(256, 256, 90, 256, 256, 250); k.addColorStop(0, 'rgba(255,240,220,.16)'); k.addColorStop(1, 'rgba(255,240,220,.05)'); g.fillStyle = k; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 250, a, a + 0.4); g.fill(); }
  g.fillStyle = '#7a1a1e'; g.beginPath(); g.arc(256, 256, 88, 0, 7); g.fill(); g.strokeStyle = '#d9b878'; g.lineWidth = 4; g.beginPath(); g.arc(256, 256, 78, 0, 7); g.stroke();
  g.fillStyle = '#f0dcae'; g.textAlign = 'center'; g.font = '600 30px Georgia, serif'; g.fillText('Unimatrix', 256, 224); g.font = '500 20px Georgia, serif'; g.fillText('zero knowledge', 256, 304); g.fillStyle = '#c9b27c'; g.beginPath(); g.arc(256, 256, 7, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.38 }), edge = new THREE.MeshStandardMaterial({ color: 0x121010, roughness: 0.5 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.004, 48), [edge, top, edge]); m.position.set(-0.03, 0.934, -0.1); return m;
}
