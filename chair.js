// Builds one leather armchair out of simple shapes, in real metres.
// The chair stands on y = 0 and faces +z.
import * as THREE from './lib/three.module.js';

const LEATHER = 0, WOOD = 1, BRASS = 2;
const TILE = 0.25; // one repeat of the leather grain covers 25 cm
const ZEBRA_SIZE = 1.9; // metres of zebra hide, enough for the whole chair

// Invisible boxes standing in for the chair when working out its shading.
const BLOCKERS = [
  { c: [0, 0.235, 0], h: [0.34, 0.075, 0.34], tilt: 0 },        // 0 base
  { c: [0, 0.395, 0.055], h: [0.285, 0.07, 0.3], tilt: 0 },     // 1 seat
  { c: [-0.375, 0.36, 0], h: [0.06, 0.2, 0.345], tilt: 0 },     // 2 left arm
  { c: [0.375, 0.36, 0], h: [0.06, 0.2, 0.345], tilt: 0 },      // 3 right arm
  { c: [-0.388, 0.6, 0], h: [0.063, 0.063, 0.35], tilt: 0 },    // 4 left roll
  { c: [0.388, 0.6, 0], h: [0.063, 0.063, 0.35], tilt: 0 },     // 5 right roll
  { c: [0, 0.7, -0.31], h: [0.32, 0.4, 0.052], tilt: -0.16 },   // 6 back
  { c: [-0.385, 0.816, -0.268], h: [0.03, 0.26, 0.125], tilt: -0.16 }, // 7 left wing
  { c: [0.385, 0.816, -0.268], h: [0.03, 0.26, 0.125], tilt: -0.16 },  // 8 right wing
];

export class Builder {
  constructor(kinds = 3, corners = 4) { this.corners = corners; this.groups = Array.from({ length: kinds }, () => ({ pos: [], nor: [], uv: [], idx: [], part: [], cav: [], wear: [], hide: [] })); }

  // Adds a surface and gives it smooth normals, also across seams.
  add(kind, part, pos, uv, idx, cav, wear, lift) {
    const g = this.groups[kind], base = g.pos.length / 3, n = pos.length / 3;
    const sums = new Map(), keys = [];
    for (let i = 0; i < n; i++) {
      const k = Math.round(pos[i * 3] * 2e4) + ',' + Math.round(pos[i * 3 + 1] * 2e4) + ',' + Math.round(pos[i * 3 + 2] * 2e4);
      keys.push(k);
      if (!sums.has(k)) sums.set(k, new THREE.Vector3());
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < idx.length; i += 3) {
      a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3); c.fromArray(pos, idx[i + 2] * 3);
      b.sub(a); c.sub(a); b.cross(c);
      for (let j = 0; j < 3; j++) sums.get(keys[idx[i + j]]).add(b);
    }
    for (const v of sums.values()) v.normalize();
    for (let i = 0; i < n; i++) {
      const v = sums.get(keys[i]);
      g.nor.push(v.x, v.y, v.z);
      g.part.push(part);
      g.cav.push(cav ? cav[i] : 1);
      g.wear.push(wear ? wear[i] : 0);
      // Lay the zebra hide as it grows: stripes run down the back rest, forward over
      // the seat and down its front, and wrap around the arms and wings like limbs.
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2] - (lift ? lift[i] : 0);
      const limb = (part >= 2 && part <= 5) || part >= 7, side = Math.sign(x);
      const along = limb ? y + 0.35 * Math.abs(x) + 0.08 * side : y - z;
      const across = limb ? z + (part >= 7 ? 1.7 : 0.6) * Math.abs(x) - (part >= 7 ? 0.45 : 0) + 0.05 * side : x;
      g.hide.push(along / ZEBRA_SIZE + 0.2, across / ZEBRA_SIZE + 0.5);
    }
    for (const v of pos) g.pos.push(v);
    for (const v of uv) g.uv.push(v);
    for (const i of idx) g.idx.push(i + base);
  }

  // A padded box with rounded edges. `shape` may push points around.
  cushion(part, size, r, mid, shape, kind = LEATHER) {
    const half = size.map((s) => s / 2), K = this.corners;
    const lines = half.map((h, axis) => {
      const out = [], inner = h - r;
      for (let i = K; i > 0; i--) out.push([-inner, -r * Math.tan(Math.PI / 4 * i / K)]);
      for (let i = 0; i <= mid[axis]; i++) out.push([-inner + 2 * inner * i / mid[axis], 0]);
      for (let i = 1; i <= K; i++) out.push([inner, r * Math.tan(Math.PI / 4 * i / K)]);
      return out;
    });
    const pos = [], uv = [], idx = [], cav = [], wear = [], lift = [], p = new THREE.Vector3(), d = new THREE.Vector3();
    for (let w = 0; w < 3; w++) for (const sign of [1, -1]) {
      let u = (w + 1) % 3, v = (w + 2) % 3;
      if (sign < 0) [u, v] = [v, u];
      const start = pos.length / 3, nu = lines[u].length, nv = lines[v].length;
      for (const [vi, vo] of lines[v]) for (const [ui, uo] of lines[u]) {
        p.setComponent(u, ui); p.setComponent(v, vi); p.setComponent(w, sign * (half[w] - r));
        d.setComponent(u, uo); d.setComponent(v, vo); d.setComponent(w, sign * r);
        d.normalize(); p.addScaledVector(d, r);
        const edge = smooth(0.08, 0.3, 1 - Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)));
        const [shade, rub, raised = 0] = shape(p, d) ?? [1, 0];
        cav.push(shade); wear.push(Math.min(1, rub + 0.55 * edge)); lift.push(raised);
        pos.push(p.x, p.y, p.z);
        uv.push((ui + uo) / TILE, (vi + vo) / TILE);
      }
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
        const q = start + j * nu + i;
        idx.push(q, q + 1, q + nu + 1, q, q + nu + 1, q + nu);
      }
    }
    this.add(kind, part, pos, uv, idx, cav, wear, lift);
  }

  // Spins an outline of [radius, height] points; `place` puts it in the chair.
  turned(kind, part, outline, around, place, mirrored = false, rub = null) {
    const pos = [], uv = [], idx = [], wear = [], p = new THREE.Vector3();
    let run = 0;
    outline.forEach(([r, h], j) => {
      if (j) run += Math.hypot(r - outline[j - 1][0], h - outline[j - 1][1]);
      for (let i = 0; i <= around; i++) {
        const t = i % around / around * Math.PI * 2;
        place(p.set(Math.sin(t) * r, h, Math.cos(t) * r));
        pos.push(p.x, p.y, p.z);
        wear.push(rub ? rub(p.x, p.y) : 0);
        uv.push(i / around * 0.5 / TILE, run / TILE);
      }
    });
    const n = around + 1;
    for (let j = 0; j < outline.length - 1; j++) for (let i = 0; i < around; i++) {
      const q = j * n + i;
      if (mirrored) idx.push(q, q + n + 1, q + 1, q, q + n, q + n + 1);
      else idx.push(q, q + 1, q + n + 1, q, q + n + 1, q + n);
    }
    this.add(kind, part, pos, uv, idx, null, wear);
  }

  // The thin cord sewn along a cushion edge.
  cord(part, points, radius) {
    const pos = [], uv = [], idx = [], S = 6, n = points.length;
    const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const c = points[i % n];
      t.subVectors(points[(i + 1) % n], points[(i - 1 + n) % n]).normalize();
      a.set(0, 1, 0).addScaledVector(t, -t.y).normalize();
      b.crossVectors(t, a);
      for (let j = 0; j <= S; j++) {
        const q = j % S / S * Math.PI * 2, x = Math.cos(q) * radius, y = Math.sin(q) * radius;
        pos.push(c.x + a.x * x + b.x * y, c.y + a.y * x + b.y * y, c.z + a.z * x + b.z * y);
        uv.push(j / S * 0.1, i * 0.05);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) {
      const q = i * (S + 1) + j;
      idx.push(q, q + 1, q + S + 2, q, q + S + 2, q + S + 1);
    }
    this.add(LEATHER, part, pos, uv, idx);
  }

  // Hands over one finished shape per material.
  finish() {
    return this.groups.map((g) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
      geo.setAttribute('hide', new THREE.Float32BufferAttribute(g.hide, 2));
      geo.setIndex(g.idx);
      geo.userData = { part: g.part, cav: g.cav, wear: g.wear };
      return geo;
    });
  }
}

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildChair() {
  const B = new Builder();

  // Base under the seat
  B.cushion(0, [0.74, 0.17, 0.72], 0.022, [10, 4, 10], (p) => { p.y += 0.235; });

  // Loose seat cushion: plump, a little slumped and creased from years of use
  const SEAT = [0.605, 0.165, 0.63], SR = 0.045;
  const seatShape = (p) => {
    const x = p.x / 0.3025, z = p.z / 0.315, y = p.y / 0.0825;
    const puff = Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z), top = p.y > 0 ? y : 0;
    const creases = Math.sin(p.x * 31 + 2.2 * Math.sin(p.z * 17)) * Math.sin(p.z * 23 + 1.7 * Math.sin(p.x * 13 + 1));
    const sat = Math.exp(-((p.x * p.x + (p.z + 0.03) ** 2) / 0.022));
    p.y += top * (0.05 * Math.pow(puff, 0.55) - 0.016 * sat + 0.0035 * creases * Math.min(1, puff * 3));
    if (p.z > 0) p.z += Math.max(0, 1 - y * y) * z * (0.018 * Math.max(0, 1 - x * x) + 0.003 * Math.sin(p.x * 48));
    p.y += 0.395 - 0.008 * Math.cos(x * 2.4) * (top ? 0 : 1); p.z += 0.055;
    return [1, top * (0.35 + 0.5 * sat)];
  };
  B.cushion(1, SEAT, SR, [24, 4, 24], seatShape);
  for (const side of [1, -1]) {
    const pts = [], hx = SEAT[0] / 2 - SR, hz = SEAT[2] / 2 - SR, N = 18;
    for (let c = 0; c < 4; c++) {
      const cx = [1, -1, -1, 1][c] * hx, cz = [1, 1, -1, -1][c] * hz;
      const nx = [1, -1, -1, 1][(c + 1) % 4] * hx, nz = [1, 1, -1, -1][(c + 1) % 4] * hz;
      const at = (x, z, q) => {
        const p = new THREE.Vector3(x + Math.cos(q) * SR * 0.74, side * (SEAT[1] / 2 - SR * 0.26), z + Math.sin(q) * SR * 0.74);
        seatShape(p); pts.push(p);
      };
      const q0 = Math.PI / 4 + c * Math.PI / 2;
      for (let i = 0; i <= 4; i++) at(cx, cz, q0 - Math.PI / 4 + i * Math.PI / 8);
      for (let i = 1; i < N; i++) at(cx + (nx - cx) * i / N, cz + (nz - cz) * i / N, q0 + Math.PI / 4);
    }
    B.cord(1, pts, 0.005);
  }

  // Arms: upright panel, fat roll, and a carved wooden front with a lion's head
  const AX = 0.375, RX = 0.388, RY = 0.6;
  for (const s of [-1, 1]) {
    const part = s < 0 ? 2 : 3;
    B.cushion(part, [0.14, 0.46, 0.72], 0.02, [3, 12, 16], (p) => { p.x += s * AX; p.y += 0.38; });
    const outline = [[0, -0.365], [0.05, -0.36], [0.07, -0.345]];
    for (let i = 0; i <= 16; i++) outline.push([0.076 + 0.014 * i / 16, -0.33 + 0.67 * i / 16]);
    outline.push([0.0885, 0.353], [0.083, 0.363], [0.076, 0.367], [0.04, 0.368], [0, 0.368]);
    B.turned(LEATHER, part + 2, outline, 28, (p) => p.set(p.x + s * RX, p.z + RY, p.y), true, (x, y) => smooth(0.3, 1, (y - RY) / 0.085) * 0.75);

    const path = [], R = 0.077, q0 = -0.7;
    for (let y = 0.17; y < 0.54; y += 0.0165) path.push([s * AX - 0.0595, y, 0.361], [s * AX + 0.0595, y, 0.361]);
    for (let i = 0; i <= 20; i++) {
      const q = q0 + (Math.PI - 2 * q0) * i / 20;
      path.push([s * RX + Math.cos(q) * R, RY + Math.sin(q) * R, 0.367]);
    }
    for (const [x, y, z] of path) {
      B.turned(BRASS, part, [[0.0062, 0], [0.0046, 0.0028], [0, 0.004]], 6, (p) => p.set(x + p.x, y + p.z, z + p.y), true);
    }

    // Carved post: a plain block at the foot, flutes and mane above
    B.cushion(part, [0.094, 0.42, 0.05], 0.007, [22, 40, 1], (p, d) => {
      const y = p.y + 0.21, front = smooth(0.5, 0.95, d.z), x = p.x / 0.047;
      const flute = smooth(0.115, 0.13, y), beard = smooth(0.25, 0.36, y);
      p.z += front * (-0.0045 * flute * (1 - beard) * (0.5 + 0.5 * Math.cos(x * Math.PI * 3)) * smooth(1, 0.8, Math.abs(x))
        + beard * (0.012 * (1 - x * x) + 0.004 * Math.sin(x * 13 + Math.sin(y * 42) * 1.3))
        - 0.004 * Math.exp(-(((y - 0.122) / 0.005) ** 2))
        - 0.004 * smooth(0.012, 0.004, Math.abs(Math.max(Math.abs(p.x) - 0.03, Math.abs(y - 0.063) - 0.04)) * 2));
      p.x *= 1 - 0.13 * smooth(0.1, 0.26, y) * smooth(0.42, 0.3, y);
      p.x += s * AX; p.y += 0.36; p.z += 0.365;
    }, WOOD);
    carveLion(B, part + 2, s * RX, RY, 0.368);
  }

  // Tall back rest with buttoned diamonds and a scalloped top
  const HX = 0.345, HY = 0.415, SX = 0.158, SY = 0.19, LEAN = -0.16;
  const tilt = new THREE.Matrix4().makeRotationX(LEAN);
  const inside = (x, y) => smooth(HX - 0.025, HX - 0.085, Math.abs(x)) * smooth(HY - 0.02, HY - 0.09, y) * smooth(-0.27, -0.19, y);
  const backShape = (p, d) => {
    const front = d ? smooth(0.6, 0.95, d.z) : 1, x = p.x, y = p.y;
    let shade = 1, wear = 0, raised = 0;
    if (front > 0) {
      const a = x / SX + y / SY, b = x / SX - y / SY, f = inside(x, y) * front;
      const ridge = Math.pow(Math.abs(Math.sin(Math.PI * a) * Math.sin(Math.PI * b)), 0.42);
      const da = a - Math.round(a), db = b - Math.round(b), hole = Math.exp(-(da * da + db * db) / 0.012);
      raised = f * (0.038 * ridge - 0.014 - 0.013 * hole) + front * 0.014 * (1 - f);
      p.z += raised;
      shade = 1 - f * (0.5 * (1 - ridge) ** 2 + 0.2 * hole);
      wear = f * ridge ** 3 * 0.55;
    }
    const k = (x / HX) ** 2, top = smooth(0.12, HY, y);
    p.y += top * (0.04 - 0.085 * k + 0.014 * Math.abs(Math.cos(x / SX * Math.PI)));
    p.z += 0.02 * k;
    p.applyMatrix4(tilt); p.y += 0.7; p.z -= 0.31;
    return [shade, wear + top * (d ? smooth(0.3, 0.9, d.y) : 0) * 0.5, raised];
  };
  B.cushion(6, [HX * 2, HY * 2, 0.14], 0.05, [52, 60, 3], backShape);
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    if ((i + j) % 2) continue;
    const x = i * SX / 2, y = j * SY / 2;
    if (inside(x, y) < 0.4) continue;
    const at = new THREE.Vector3(x, y, 0.082);
    backShape(at);
    B.turned(LEATHER, 6, [[0.0125, -0.006], [0.0125, 0.001], [0.0108, 0.0045], [0.0065, 0.007], [0, 0.008]], 12, (p) => {
      p.set(p.x, p.z, p.y).applyMatrix4(tilt).add(at);
    }, true);
  }

  // Wings: narrow where they meet the arm, sweeping forward and outward above it
  for (const s of [-1, 1]) {
    B.cushion(s < 0 ? 7 : 8, [0.085, 0.6, 0.33], 0.036, [3, 22, 14], (p, d) => {
      const t = (p.y + 0.3) / 0.6, u = (p.z + 0.165) / 0.33;
      const reach = 0.6 + 0.42 * smooth(0.12, 0.72, t) - 0.16 * smooth(0.8, 1.05, t);
      p.z = -0.165 + (p.z + 0.165) * reach;
      p.x = s * (0.372 + 0.055 * u * u * smooth(0.1, 0.8, t)) + p.x * (1 + 0.15 * smooth(0.6, 1, u));
      p.y += -0.05 * u * u * smooth(0.6, 1, t) + 0.015 * Math.sin(u * Math.PI) * smooth(0.7, 1, t);
      p.y += 0.115; p.z += 0.075;
      p.applyMatrix4(tilt); p.y += 0.7; p.z -= 0.31;
      return [1, 0.75 * smooth(0.5, 0.95, d.z) * t + 0.4 * smooth(0.5, 1, d.y)];
    });
  }

  // Turned wooden feet, fancier at the front
  for (const x of [-0.355, 0.355]) for (const z of [-0.3, 0.32]) {
    const feet = z > 0
      ? [[0, 0], [0.014, 0], [0.018, 0.006], [0.018, 0.018], [0.0145, 0.024], [0.019, 0.05], [0.024, 0.062], [0.02, 0.068], [0.031, 0.082], [0.036, 0.098], [0.032, 0.114], [0.022, 0.123], [0.034, 0.13], [0.034, 0.155]]
      : [[0, 0], [0.015, 0], [0.018, 0.006], [0.027, 0.11], [0.03, 0.155]];
    B.turned(WOOD, -1, feet, 18, (p) => { p.x += x; p.z += z; });
  }

  return B.finish();
}

// A small lion's head, pushed and pulled out of a dome.
function carveLion(B, part, cx, cy, cz) {
  const blob = (x, y, bx, by, w, h) => Math.exp(-(((x - bx) / w) ** 2) - (((y - by) / h) ** 2));
  const rings = 26, around = 52, pos = [], uv = [], idx = [], cav = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= around; i++) {
    const r = j / rings, q = i % around / around * Math.PI * 2;
    let x = Math.sin(q) * r, y = Math.cos(q) * r;
    const ax = Math.abs(x), mane = smooth(0.5, 0.72, r);
    let z = 0.036 * Math.sqrt(Math.max(0, 1 - r * r));
    z += (1 - mane) * (0.017 * blob(ax, y, 0.1, -0.24, 0.2, 0.17)      // muzzle
      + 0.011 * blob(x, y, 0, 0.02, 0.1, 0.3) + 0.006 * blob(x, y, 0, -0.12, 0.12, 0.06) // nose
      + 0.009 * blob(ax, y, 0.25, 0.27, 0.16, 0.07)                     // brow
      - 0.011 * blob(ax, y, 0.24, 0.12, 0.09, 0.06)                     // eyes
      + 0.007 * blob(ax, y, 0.4, -0.02, 0.13, 0.16)                     // cheeks
      - 0.012 * blob(x, y, 0, -0.42, 0.2, 0.035)                        // mouth
      + 0.007 * blob(x, y, 0, -0.54, 0.13, 0.08));                      // chin
    const lock = Math.sin(q * 15 + r * 9 * Math.sin(q)) ;
    z += mane * (0.011 * smooth(1, 0.8, r) + 0.0045 * lock * smooth(1.02, 0.85, r));
    const R = 0.066 * (1 + 0.05 * mane * lock);
    pos.push(cx + x * R, cy + y * R * 1.04, cz + z);
    uv.push(x, y);
    cav.push(1 - 0.45 * mane * smooth(0.2, -0.9, lock) - 0.5 * (1 - mane) * Math.min(1, blob(ax, y, 0.24, 0.12, 0.09, 0.06) + blob(x, y, 0, -0.42, 0.2, 0.04)));
  }
  const n = around + 1;
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) {
    const q = j * n + i;
    idx.push(q, q + n + 1, q + n, q, q + 1, q + n + 1);
  }
  B.add(WOOD, part, pos, uv, idx, cav);
}

// ---- Shading worked out once, at load time, so the headset doesn't have to ----

const spread = (n) => Array.from({ length: n }, (_, i) => {
  const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

function blocked(px, py, pz, d, skip, boxes) {
  for (let i = 0; i < boxes.length; i++) {
    if (i === skip) continue;
    const { c, h, tilt } = boxes[i];
    let ox = px - c[0], oy = py - c[1], oz = pz - c[2], dx = d[0], dy = d[1], dz = d[2];
    if (tilt) {
      const cs = Math.cos(tilt), sn = Math.sin(tilt);
      [oy, oz] = [oy * cs + oz * sn, oz * cs - oy * sn];
      [dy, dz] = [dy * cs + dz * sn, dz * cs - dy * sn];
    }
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    const ax = Math.abs(ix) * h[0], ay = Math.abs(iy) * h[1], az = Math.abs(iz) * h[2];
    const near = Math.max(-ox * ix - ax, -oy * iy - ay, -oz * iz - az);
    const far = Math.min(-ox * ix + ax, -oy * iy + ay, -oz * iz + az);
    if (far > Math.max(near, 0)) return true;
  }
  return false;
}

// How much of the surrounding light reaches each point.
export function bakeAmbient(geo, boxes = BLOCKERS) {
  const dirs = spread(150), P = geo.attributes.position.array, N = geo.attributes.normal.array;
  const { part, cav } = geo.userData, out = new Float32Array(part.length);
  for (let i = 0; i < out.length; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    let sum = 0, total = 0;
    for (const d of dirs) {
      const w = nx * d[0] + ny * d[1] + nz * d[2];
      if (w <= 0) continue;
      total += w;
      if (blocked(x, y, z, d, part[i], boxes)) { sum += w * 0.06; continue; }
      if (d[1] < 0) { // looking at the floor, which is dark underneath the chair
        const t = -y / d[1], fx = Math.abs(x + d[0] * t), fz = Math.abs(z + d[2] * t);
        sum += w * (0.12 + 0.88 * smooth(-0.15, 0.35, Math.max(fx - 0.42, fz - 0.4)));
      } else sum += w;
    }
    out[i] = sum / total * cav[i];
  }
  return out;
}

// How much of the main lamp reaches each point. `lamp` is in the chair's own directions.
export function bakeLamp(geo, lamp, boxes = BLOCKERS) {
  const P = geo.attributes.position.array, { part, cav } = geo.userData, out = new Float32Array(part.length);
  for (let i = 0; i < out.length; i++) {
    let lit = 0;
    for (const d of lamp) if (!blocked(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], d, part[i], boxes)) lit++;
    out[i] = lit / lamp.length * cav[i];
  }
  return out;
}

// One repeating picture holds the pebbled, cracked surface (as bumps) and,
// in its fourth channel, the blotchy fading of old leather.
export function leatherGrain() {
  const S = 512, height = new Float32Array(S * S), fade = new Float32Array(S * S);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells = (C) => {
    const pts = Array.from({ length: C * C }, () => [rnd(), rnd()]);
    return (x, y) => {
      const fx = ((x / S) % 1 + 1) % 1 * C, fy = ((y / S) % 1 + 1) % 1 * C, cx = Math.floor(fx), cy = Math.floor(fy);
      let f1 = 9, f2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const p = pts[((cy + j + C) % C) * C + (cx + i + C) % C];
        const d = Math.hypot(cx + i + p[0] - fx, cy + j + p[1] - fy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      return f2 - f1;
    };
  };
  const clouds = (C) => {
    const v = Array.from({ length: C * C }, rnd), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const fx = x / S * C, fy = y / S * C, a = Math.floor(fx), b = Math.floor(fy), u = s(fx - a), w = s(fy - b);
      const g = (i, j) => v[((b + j) % C) * C + (a + i) % C];
      return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - w) + (g(0, 1) * (1 - u) + g(1, 1) * u) * w;
    };
  };
  const pebble = cells(66), crack = cells(27), c1 = clouds(4), c2 = clouds(9), c3 = clouds(23), c4 = clouds(60);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, big = c1(x, y), mid = c2(x, y), small = c3(x, y);
    const wx = x + (small - 0.5) * 24, wy = y + (mid - 0.5) * 50;       // wobble the crack lines
    const line = smooth(0.11, 0.0, crack(wx, wy)) * smooth(0.35, 0.65, mid);
    height[i] = Math.min(1, pebble(x, y) * 2.2) + 1.1 * mid + 0.6 * small - 2.2 * line;
    fade[i] = Math.min(1, Math.max(0, 0.42 * big + 0.3 * mid + 0.2 * small + 0.16 * c4(x, y) - 0.32 * line));
  }
  const data = new Uint8Array(S * S * 4), v = new THREE.Vector3();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const at = (i, j) => height[((y + j + S) % S) * S + (x + i + S) % S];
    v.set(at(-1, 0) - at(1, 0), at(0, -1) - at(0, 1), 1.6).normalize();
    const o = (y * S + x) * 4;
    data[o] = v.x * 127 + 128; data[o + 1] = v.y * 127 + 128; data[o + 2] = v.z * 127 + 128; data[o + 3] = fade[y * S + x] * 255;
  }
  const tex = new THREE.DataTexture(data, S, S);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// Zebra stripes that waver, change width and fork like the real thing.
// Covers the whole chair once, so it never visibly repeats.
export function zebraStripes() {
  const S = 512, data = new Uint8Array(S * S);
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const forks = Array.from({ length: 34 }, (_, i) => [rnd() * ZEBRA_SIZE, rnd() * ZEBRA_SIZE, i % 2 ? 1 : -1]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * ZEBRA_SIZE, v = y / S * ZEBRA_SIZE;
    let phase = v * 2 * Math.PI / 0.084 + 1.1 * Math.sin(v * 9.1 + 1.4 * Math.sin(u * 2.7)) + 1.3 * Math.sin(u * 5.1 + 1.3 * Math.sin(v * 4.3)) + 0.8 * Math.sin(u * 11.3 + v * 6.1) + 0.25 * Math.sin(u * 37 + v * 21);
    for (const [a, b, sign] of forks) phase += sign * Math.atan2(v - b, u - a);
    const width = 0.1 + 0.42 * Math.sin(u * 7.7 + 2 * Math.sin(v * 5.9)) * Math.sin(v * 8.3 + 1);
    data[y * S + x] = Math.min(255, Math.max(0, 128 + 90 * (Math.sin(phase) + width)));
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RedFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// Short, dense hairs lying across the stripes. Red = single hairs, green = soft tufts.
export function hideHair() {
  const S = 512, hair = new Float32Array(S * S).fill(0.5), tuft = new Float32Array(S * S);
  let seed = 97;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 26000; n++) {
    let x = rnd() * S, y = rnd() * S;
    const long = 14 + rnd() * 30, shade = rnd(), lean = (rnd() - 0.5) * 0.5 + 0.25 * Math.sin(y / S * 2 * Math.PI) * Math.sin(x / S * 4 * Math.PI);
    for (let i = 0; i < long; i++) {
      const o = ((y | 0) % S) * S + ((x | 0) + S) % S, k = 0.75 * Math.sin((i + 0.5) / long * Math.PI);
      hair[o] += (shade - hair[o]) * k;
      x += lean; y += 1;
      if (x < 0) x += S; if (x >= S) x -= S;
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = x / S * 2 * Math.PI, b = y / S * 2 * Math.PI;
    tuft[y * S + x] = 0.5 + 0.2 * Math.sin(5 * a + 1.6 * Math.sin(2 * b)) * Math.sin(3 * b + 1.2 * Math.sin(3 * a)) + 0.18 * Math.sin(13 * a + 2 * Math.sin(3 * b)) * Math.sin(4 * b + 1.5 * Math.sin(7 * a));
  }
  const data = new Uint8Array(S * S * 2);
  for (let i = 0; i < S * S; i++) { data[i * 2] = hair[i] * 255; data[i * 2 + 1] = tuft[i] * 255; }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}
