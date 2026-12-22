// Original stock characters: smartly dressed people with zebra heads.
// Each sits facing +z in the same space as a chair, so it can be placed on any of them.
import * as THREE from './lib/three.module.js';

export const CHARACTERS = [
  // A charcoal two-piece suit, white shirt, burgundy tie, black Oxfords
  { id: 'quill', name: 'Quill', jacket: 0x2e2d2d, trousers: 0x2e2d2d, accent: 0x4a0f1c, shirt: 0xf1efea, shoes: 0x0e0c0b, skin: 0x8a5a3c, legs: 0x000000, wrap: 0 },
  // A fitted navy jacket and skirt, ivory silk top, sheer tights, black court shoes, pearls
  { id: 'sable', name: 'Sable', jacket: 0x191d2b, trousers: 0x191d2b, accent: 0xb9a27a, shirt: 0xefe8da, shoes: 0x0c0a0a, skin: 0x9a6a4a, legs: 0x4a332a, wrap: 1 },
];

const hyp = Math.hypot, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
// Two building blocks: a limb with a thickness at each end, and an egg
const limb = (a, b, ra, rb) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l, 0, 1);
    return hyp(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - ra - (rb - ra) * t;
  };
};
const egg = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hyp(a, b, d);
  return k < 1e-6 ? -Math.min(...r) : k * (k - 1) / hyp(a / r[0], b / r[1], d / r[2]);
};
const join = (k, ...f) => (x, y, z) => { let d = 9; for (const g of f) d = blend(d, g(x, y, z), k); return d; };
const pair = (f) => [f(1), f(-1)];

function bodyParts(w) {
  const sh = w ? 0.128 : 0.155, thigh = w ? 0.079 : 0.087, knee = w ? 0.064 : 0.115, foot = w ? 0.06 : 0.118;
  const jacket = join(0.05,
    egg([0, 0.90, -0.095], w ? [0.15, 0.165, 0.108] : [0.182, 0.175, 0.116]),
    egg([0, 0.73, -0.09], w ? [0.118, 0.15, 0.092] : [0.150, 0.16, 0.108]),
    egg([0, 0.605, -0.08], w ? [0.163, 0.085, 0.13] : [0.172, 0.085, 0.132]),
    limb([-sh, 0.985, -0.108], [sh, 0.985, -0.108], w ? 0.05 : 0.06, w ? 0.05 : 0.06),
    ...(w ? pair((s) => egg([s * 0.056, 0.895, -0.022], [0.058, 0.055, 0.045])) : []));
  const sleeves = pair((s) => join(0.02,
    limb([s * (sh + 0.035), 0.975, -0.108], [s * (w ? 0.222 : 0.255), 0.765, -0.05], w ? 0.045 : 0.054, w ? 0.039 : 0.046),
    limb([s * (w ? 0.222 : 0.255), 0.765, -0.05], [s * (w ? 0.118 : 0.155), 0.722, 0.165], w ? 0.039 : 0.046, w ? 0.031 : 0.036)));
  const hands = pair((s) => {
    const x = s * (w ? 0.112 : 0.148), f = [];
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * (w ? 0.0155 : 0.0175), n = [0.046, 0.054, 0.052, 0.042][i];
      f.push(join(0.004, limb([x + o, 0.709, 0.235], [x + o * 1.15, 0.704, 0.235 + n * 0.55], 0.0092, 0.0085), limb([x + o * 1.15, 0.704, 0.235 + n * 0.55], [x + o * 1.2, 0.686, 0.238 + n], 0.0085, 0.0072)));
    }
    return join(0.012, limb([x, 0.717, 0.165], [x, 0.712, 0.19], 0.023, 0.024), limb([x - 0.012, 0.708, 0.2], [x - 0.014, 0.708, 0.232], 0.019, 0.016), limb([x + 0.012, 0.708, 0.2], [x + 0.014, 0.708, 0.232], 0.019, 0.016), limb([x - s * 0.02, 0.706, 0.19], [x - s * 0.043, 0.698, 0.236], 0.013, 0.0085), ...f.map((g) => g));
  });
  const legs = w ? [
    // Skirt to the knee, then slim legs
    (x, y, z) => Math.max(join(0.05, limb([0.075, 0.6, -0.09], [0.058, 0.6, 0.36], 0.083, 0.064), limb([-0.075, 0.6, -0.09], [-0.058, 0.6, 0.36], 0.083, 0.064), limb([0, 0.6, -0.08], [0, 0.6, 0.36], 0.08, 0.06))(x, y, z), z - 0.365 - 0.12 * (0.6 - y)),
  ] : pair((s) => join(0.008,
    limb([s * 0.088, 0.605, -0.09], [s * knee, 0.6, 0.375], thigh, 0.061),
    limb([s * knee, 0.6, 0.375], [s * foot, 0.15, 0.42], 0.061, 0.056)));
  const shins = w ? pair((s) => join(0.02,
    limb([s * 0.058, 0.597, 0.28], [s * 0.056, 0.595, 0.372], 0.05, 0.05), limb([s * 0.056, 0.595, 0.372], [s * 0.05, 0.40, 0.395], 0.049, 0.045),
    limb([s * 0.05, 0.40, 0.395], [s * 0.047, 0.125, 0.425], 0.045, 0.0275), limb([s * 0.047, 0.125, 0.425], [s * 0.047, 0.055, 0.51], 0.0275, 0.022))) : [];
  const shoes = pair((s) => w ? join(0.012,
    egg([s * 0.047, 0.028, 0.53], [0.031, 0.026, 0.058]), limb([s * 0.047, 0.078, 0.415], [s * 0.047, 0.03, 0.51], 0.0285, 0.025), limb([s * 0.047, 0.07, 0.4], [s * 0.047, 0.006, 0.393], 0.013, 0.0065))
    : join(0.025, egg([s * foot, 0.045, 0.43], [0.038, 0.05, 0.055]), egg([s * (foot + 0.004), 0.034, 0.52], [0.04, 0.033, 0.082])));
  const collar = limb([0, 0.99, -0.1], [0, w ? 1.0 : 1.05, -0.096], w ? 0.076 : 0.079, w ? 0.072 : 0.073);
  const knot = join(0.006, egg([0, 0.985, -0.003], [0.0165, 0.017, 0.0115]), limb([0, 0.972, 0.004], [0, 0.94, 0.013], 0.0085, 0.0105));
  return [[jacket, 0], ...sleeves.map((f) => [f, 0]), ...legs.map((f) => [f, 1]), [collar, 2], ...hands.map((f) => [f, 3]), ...shoes.map((f) => [f, 4]), ...shins.map((f) => [f, 13]), ...(w ? [] : [[knot, 12]])];
}

function headParts(w) {
  const n = w ? 0.92 : 1;
  const face = join(0.045,
    limb([0, 1.0, -0.105], [0, 1.215, -0.06], 0.068 * n, 0.066 * n),          // neck
    egg([0, 1.262, -0.012], [0.071 * n, 0.078, 0.092]),                       // skull
    limb([0, 1.245, 0.03], [0, 1.135, 0.185], 0.061 * n, 0.041 * n),          // long nose
    egg([0, 1.116, 0.208], [0.047 * n, 0.041, 0.043]),                        // muzzle
    ...pair((s) => egg([s * 0.031, 1.196, 0.012], [0.038, 0.062, 0.06])),     // cheeks
    ...pair((s) => egg([s * 0.05 * n, 1.297, 0.046], [0.024, 0.014, 0.03]))); // brows
  const ears = pair((s) => join(0.01,
    egg([s * 0.066, 1.385, -0.045], [0.027, 0.062, 0.013]), limb([s * 0.047, 1.315, -0.04], [s * 0.06, 1.35, -0.044], 0.02, 0.02)));
  const crest = [];
  const line = [[1.345, 0.028], [1.372, -0.03], [1.35, -0.09], [1.285, -0.132], [1.205, -0.155], [1.12, -0.175], [1.05, -0.185]];
  for (let i = 1; i < line.length; i++) crest.push(limb([0, ...line[i - 1]], [0, ...line[i]], 0.029, 0.029));
  const mane = join(0.012, ...crest);
  return [[face, 5], [(x, y, z) => mane(x * 2.1, y, z) * 0.62, 6], ...ears.map((f) => [f, 7])];
}

// Finds the smooth surface of a shape inside a box, on a grid of small cells.
function surface(f, lo, hi, H) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / H)), sx = n[0] + 1, sy = n[1] + 1, id = (i, j, k) => (k * sy + j) * sx + i;
  const v = new Float32Array(sx * sy * (n[2] + 1)), cell = new Int32Array(v.length), pos = [], nor = [], idx = [], C = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, c >> 1 & 1, c >> 2 & 1]);
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) v[id(i, j, k)] = f(lo[0] + i * H, lo[1] + j * H, lo[2] + k * H);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let a = 0, b = 0, c = 0, m = 0;
    for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
      if (q & bit) continue;
      const A = C[q], B = C[q | bit], fa = v[id(i + A[0], j + A[1], k + A[2])], fb = v[id(i + B[0], j + B[1], k + B[2])];
      if ((fa < 0) === (fb < 0)) continue;
      const t = fa / (fa - fb); a += A[0] + (B[0] - A[0]) * t; b += A[1] + (B[1] - A[1]) * t; c += A[2] + (B[2] - A[2]) * t; m++;
    }
    if (!m) continue;
    cell[id(i, j, k)] = pos.length / 3;
    const p = [lo[0] + (i + a / m) * H, lo[1] + (j + b / m) * H, lo[2] + (k + c / m) * H], e = 0.0012;
    let g;
    for (let r = 0; r < 2; r++) {
      g = [0, 1, 2].map((x) => { const u = p.slice(), w = p.slice(); u[x] += e; w[x] -= e; return f(...u) - f(...w); });
      const l = hyp(...g) || 1; g = g.map((x) => x / l);
      if (!r) { const d = clamp(f(...p), -H, H); for (let x = 0; x < 3; x++) p[x] -= g[x] * d; }
    }
    pos.push(...p); nor.push(...g);
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const s = v[id(i, j, k)] < 0;
    const quad = (o, a, b, c, d) => { if (s === o < 0) return; if (s) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
    quad(v[id(i + 1, j, k)], cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)]);
    quad(v[id(i, j + 1, k)], cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)]);
    quad(v[id(i, j, k + 1)], cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)]);
  }
  return { pos, nor, idx };
}

// Boxes to search for each kind of part: [low corner, high corner, cell size]
const REACH = {
  0: [[-0.34, 0.5, -0.26], [0.34, 1.08, 0.23], 0.018], 1: [[-0.24, 0.1, -0.22], [0.24, 0.72, 0.5], 0.021], 2: [[-0.1, 0.9, -0.2], [0.1, 1.17, 0], 0.015],
  3: [[-0.24, 0.65, 0.12], [0.24, 0.76, 0.32], 0.0068], 4: [[-0.18, -0.02, 0.35], [0.18, 0.12, 0.62], 0.013],
  5: [[-0.13, 0.91, -0.2], [0.13, 1.37, 0.28], 0.0108], 6: [[-0.04, 1.0, -0.24], [0.04, 1.42, 0.08], 0.0105], 7: [[-0.11, 1.28, -0.08], [0.11, 1.46, 0], 0.0078],
  12: [[-0.03, 0.92, -0.03], [0.03, 1.015, 0.035], 0.0042], 13: [[-0.14, 0.02, 0.21], [0.14, 0.67, 0.56], 0.0115],
};

function build(parts, shadeWith) {
  const pos = [], nor = [], part = [], ao = [], idx = [];
  const all = (x, y, z) => { let d = 9; for (const [f] of shadeWith) d = Math.min(d, f(x, y, z)); return d; };
  for (const [f, kind] of parts) {
    const [lo, hi, H] = REACH[kind], s = surface(f, lo, hi, H), base = pos.length / 3;
    for (let i = 0; i < s.pos.length; i += 3) {
      const [x, y, z] = s.pos.slice(i, i + 3), [a, b, c] = s.nor.slice(i, i + 3);
      let shade = 1; // how much open space is there in front of this point?
      for (const d of [0.012, 0.03, 0.06, 0.11]) shade -= 0.3 * Math.max(0, d - all(x + a * d, y + b * d, z + c * d)) / d;
      if (kind === 7) shade = 0.6 + 0.4 * shade;
      if (kind < 5) shade *= z < 0.36 ? 0.4 + 0.6 * smooth(0.5, 0.64, y) : 1;    // pressed into the seat
      shade *= 0.55 + 0.45 * smooth(-0.26, -0.1, z); shade *= 0.72 + 0.28 * smooth(-0.6, 0.6, b);
      ao.push(clamp(shade, 0.12, 1)); part.push(kind);
    }
    for (const v of s.pos) pos.push(v); for (const v of s.nor) nor.push(v); for (const i of s.idx) idx.push(i + base);
  }
  return { pos, nor, part, ao, idx };
}
function addSolid(d, geo, kind) { // small ready-made shapes: eyes, lashes, earrings
  const base = d.pos.length / 3, P = geo.attributes.position, N = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) { d.pos.push(P.getX(i), P.getY(i), P.getZ(i)); d.nor.push(N.getX(i), N.getY(i), N.getZ(i)); d.part.push(kind); d.ao.push(1); }
  for (const i of geo.index.array) d.idx.push(i + base);
}
function finish(d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(d.part, 1)); g.setAttribute('ao', new THREE.Float32BufferAttribute(d.ao, 1));
  g.setIndex(d.idx);
  return g;
}

const PAINT = `
  vec3 P = vPlace, N = normalize(vFacing); float k = floor(vPart + 0.5), side = abs(P.x), rough = 0.85;
  float aa = max(fwidth(P.x) + fwidth(P.y), 0.0006);
  #define LESS(a, b) smoothstep(aa, -aa, (a) - (b))
  vec3 c = vec3(0.5);
  if (k < 0.5) {                                              // jacket
    c = cJacket;
    float front = smoothstep(0.05, 0.25, N.z) * step(P.z, 0.075) * step(side, 0.17);
    float low = wrap > 0.5 ? 0.765 : 0.745, open = (P.y - low) * (wrap > 0.5 ? 0.34 : 0.27) * step(low, P.y);
    float inside = LESS(side, open) * step(low, P.y) * front;
    float notch = wrap > 0.5 ? 0.0 : 0.022 * smoothstep(0.003, 0.0, abs(P.y - 0.928 + (side - open) * 0.45));
    float wide = (wrap > 0.5 ? 0.030 : 0.043) * smoothstep(low, low + 0.11, P.y), lapel = LESS(side, open + wide - notch) * front * step(low, P.y);
    c = mix(c, cJacket * 1.22, lapel);
    c *= 1.0 - 0.6 * front * step(low, P.y) * LESS(abs(side - open - wide + notch), 0.0012);     // edge of the lapel
    c *= 1.0 - 0.6 * front * LESS(abs(P.x - 0.006), 0.0011) * step(P.y, low);                    // where the jacket closes
    vec3 under = cShirt;
    if (wrap < 0.5) {
      float tie = 0.0105 + 0.0085 * smoothstep(0.97, 0.78, P.y);
      under = mix(under * (0.8 + 0.2 * smoothstep(tie, tie + 0.012, side)), cAccent * (0.92 + 0.16 * step(0.5, fract((P.y + P.x) * 90.0))), LESS(side, tie));
      for (int i = 0; i < 2; i++) c = mix(c, vec3(0.012), LESS(length(P.xy - vec2(0.013, 0.725 - 0.062 * float(i))), 0.0062) * front);
      c = mix(c, cShirt, LESS(abs(P.x - 0.094), 0.019) * LESS(abs(P.y - 0.914 - 0.12 * (P.x - 0.094)), 0.0045) * front);
    } else c = mix(c, vec3(0.012, 0.015, 0.03), LESS(length(P.xy - vec2(0.012, 0.748)), 0.0068) * front);
    c = mix(c, under * (0.72 + 0.28 * smoothstep(0.0, 0.014, open - side)), inside); rough = mix(0.88, 0.55, inside);
    float cuff = smoothstep(-aa, aa, P.z - (wrap > 0.5 ? 0.187 : 0.184)) * step(P.y, 0.80) * (1.0 - wrap);
    c = mix(c, cShirt, cuff);
  } else if (k < 1.5) c = cTrousers * (1.0 + 0.35 * (1.0 - wrap) * smoothstep(0.003, 0.0, abs(side - 0.116)) * step(0.2, N.z + N.y));
  else if (k < 2.5) { c = cShirt; c *= 1.0 - 0.5 * (1.0 - wrap) * LESS(abs(side - (1.045 - P.y) * 0.62), 0.0012) * step(0.0, N.z); rough = 0.6; }
  else if (k < 3.5) { c = cSkin; rough = 0.6; }
  else if (k < 4.5) { c = mix(cShoes, vec3(0.03), step(P.y, 0.012)); rough = 0.32; }
  else if (k < 7.5) {                                         // zebra: rings on the neck, slim lines down the nose, bands on the cheeks
    float wob = 0.35 * sin(P.y * 47.0 + P.z * 21.0) + 0.22 * sin(P.z * 83.0 + side * 60.0);
    float neck = smoothstep(1.215, 1.15, P.y + max(P.z, 0.0) * 1.4), nose = smoothstep(0.62, 0.30, abs(N.x)) * step(0.0, N.z + N.y);
    float cheek = (P.z * 0.95 - (P.y - 1.24) * 0.62) / 0.033, top = side / 0.0165 + 0.25;
    float phase = mix(mix(cheek, top, nose), (P.y + 0.45 * P.z) / 0.042, neck);
    if (k > 5.5 && k < 6.5) phase = (P.y - 0.3 * P.z) / 0.042;
    float s = sin(6.2832 * phase + wob), pale = smoothstep(-0.12, 0.12, s + 0.08);
    vec3 dark = vec3(0.017, 0.013, 0.012), light = vec3(0.80, 0.75, 0.66) * (0.93 + 0.07 * sin(P.y * 1400.0) * sin(P.z * 1100.0 + P.x * 700.0));
    if (k > 6.5) { float inner = smoothstep(0.2, 0.6, N.z); pale = mix(step(P.y, 1.41) * pale, 1.0, inner); light = mix(light, vec3(0.62, 0.47, 0.41), inner * smoothstep(0.024, 0.0, abs(side - 0.066)) * 0.8); pale *= smoothstep(1.442, 1.434, P.y); }
    c = mix(dark, light, pale);
    if (k > 5.5 && k < 6.5) c *= 0.75 + 0.25 * sin(P.z * 900.0 + P.y * 500.0);
    if (k < 5.5) {
      c = mix(c, vec3(0.045, 0.034, 0.032), smoothstep(0.150, 0.190, P.z - (P.y - 1.12) * 0.35));
      vec3 e = vec3(side - 0.060 * (wrap > 0.5 ? 0.94 : 1.0), P.y - 1.262, (P.z - 0.052) * 0.8);
      c = mix(c, dark, smoothstep(0.030, 0.026, length(e)));
      c = mix(c, vec3(0.004), smoothstep(0.011, 0.007, length(vec3(side - 0.022, (P.y - 1.128) * 0.8, P.z - 0.243))));
      c *= 1.0 - 0.75 * smoothstep(0.0032, 0.0012, abs(P.y - 1.100 + (P.z - 0.24) * 0.22)) * step(0.13, P.z);
    }
  }
  else if (k < 8.5) { float iris = length(vec3(side - 0.0725 * (wrap > 0.5 ? 0.94 : 1.0), P.y - 1.262, P.z - 0.068)); c = mix(vec3(0.004), vec3(0.20, 0.085, 0.025), smoothstep(0.0062, 0.0075, iris)); c = mix(c, vec3(0.012, 0.007, 0.005), smoothstep(0.0125, 0.0145, iris)); rough = 0.08; }
  else if (k < 9.5) c = vec3(0.012);
  else if (k < 10.5) { c = vec3(0.80, 0.55, 0.20); rough = 0.25; }
  else if (k < 11.5) c = vec3(1.0);
  else if (k < 12.5) { c = cAccent * (0.92 + 0.16 * step(0.5, fract((P.y + P.x) * 90.0))); rough = 0.5; }
  else if (k < 13.5) { c = cLegs * (0.75 + 0.5 * clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0)); rough = 0.55; }
  else { c = vec3(0.86, 0.82, 0.76); rough = 0.18; }
  diffuseColor.rgb = c;`;

export function makeAvatar(who) {
  const w = who.wrap, body = bodyParts(w), top = headParts(w);
  const breath = { value: 0 }, paint = {};
  for (const [name, key] of [['cJacket', 'jacket'], ['cTrousers', 'trousers'], ['cAccent', 'accent'], ['cShirt', 'shirt'], ['cShoes', 'shoes'], ['cSkin', 'skin'], ['cLegs', 'legs']]) paint[name] = { value: new THREE.Color(who[key]) };
  const cloth = new THREE.MeshStandardMaterial({ roughness: 1 });
  cloth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, paint, { breath, wrap: { value: w } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part, ao; uniform float breath; varying float vPart, vAo; varying vec3 vPlace, vFacing;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPart = part; vAo = ao; vPlace = position; vFacing = normal;
        if (part < 0.5) transformed += normal * breath * smoothstep(0.70, 0.88, position.y) * smoothstep(0.17, 0.10, abs(position.x));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPart, vAo; varying vec3 vPlace, vFacing; uniform vec3 cJacket, cTrousers, cAccent, cShirt, cShoes, cSkin, cLegs; uniform float wrap;')
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo;
        reflectedLight.directDiffuse *= smoothstep(0.1, 0.8, vAo); reflectedLight.directSpecular *= vAo * vAo;`);
  };
  const h = build(top, [...body, ...top]), n = w ? 0.94 : 1;
  for (const s of [1, -1]) {
    addSolid(h, new THREE.SphereGeometry(0.0205, 18, 12).translate(s * 0.0565 * n, 1.262, 0.056), 8);
    addSolid(h, new THREE.SphereGeometry(0.0042, 8, 6).translate(s * 0.0665 * n, 1.2705, 0.0715), 11); // glint
    if (w) {
      for (let i = 0; i < 6; i++) { // lashes
        const a = -0.7 + i * 0.28;
        addSolid(h, new THREE.ConeGeometry(0.0014, 0.017, 5).translate(0, 0.0085, 0).rotateX(0.9).rotateY(s * (0.75 - a)).translate(s * (0.0565 * n + Math.cos(a) * 0.0145), 1.277 - 0.004 * Math.abs(a), 0.056 + Math.sin(a) * 0.014), 9);
      }
      addSolid(h, new THREE.SphereGeometry(0.0072, 12, 9).translate(s * 0.066, 1.338, -0.022), 14); // pearl earring
    }
  }
  const b = build(body, [...body, ...top]);
  if (w) for (let i = 0; i < 30; i++) { // a string of pearls
    const a = i / 30 * 2 * Math.PI;
    addSolid(b, new THREE.SphereGeometry(0.0068, 9, 6).translate(Math.sin(a) * 0.0725, 1.062 - 0.016 * Math.cos(a), -0.094 + Math.cos(a) * 0.0725), 14);
  }
  const group = new THREE.Group(), neck = new THREE.Group(), PIVOT = new THREE.Vector3(0, 1.075, -0.1);
  neck.position.copy(PIVOT);
  const headMesh = new THREE.Mesh(finish(h).translate(0, 0, 0), cloth); headMesh.position.copy(PIVOT).negate();
  neck.add(headMesh); group.add(new THREE.Mesh(finish(b), cloth), neck);
  const look = new THREE.Vector3(); let last = 0; const turn = { yaw: 0, pitch: 0 };
  return {
    group,
    // Breathes, and turns its head towards the visitor within a comfortable range.
    update(now, visitor, still) {
      const dt = Math.min(0.1, now - last); last = now;
      look.copy(visitor); group.worldToLocal(look); look.y -= 1.25; look.z += 0.05;
      let yaw = Math.atan2(look.x, look.z), pitch = -Math.atan2(look.y, hyp(look.x, look.z));
      if (Math.abs(yaw) > 1.9) yaw = pitch = 0; // behind: face forward again
      if (!still) { yaw += 0.05 * Math.sin(now * 0.43) + 0.03 * Math.sin(now * 1.1); pitch += 0.03 * Math.sin(now * 0.61); breath.value = 0.0032 * (1 + Math.sin(now * 1.5)); }
      const e = 1 - Math.exp(-dt * 3.5);
      turn.yaw += (clamp(yaw, -0.85, 0.85) - turn.yaw) * e; turn.pitch += (clamp(pitch, -0.3, 0.35) - turn.pitch) * e;
      neck.rotation.set(turn.pitch, turn.yaw, 0.04 * turn.yaw, 'YXZ');
    },
  };
}
