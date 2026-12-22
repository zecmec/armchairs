// Makes solid shapes from the simple descriptions in the catalogues: turned legs, tubes, arches, drapes and leaves.
import * as THREE from './lib/three.module.js';
import { SKINS, FAMILIES, skinAt } from './palette.js';

export const FORGED = ['box', 'cushion', 'cylinder', 'cone', 'ball', 'ring', 'ramp', 'lathe', 'tube', 'plate', 'drape', 'leaf'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, RAD = Math.PI / 180;

// A list of triangles, three corners at a time: place, direction it faces, and where it lies on the picture (in metres).
class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  dot(p, n, u, v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
const AX = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
function box(o, [w, h, d], r, fit) { // a box whose edges catch the light
  const H = [w / 2, h / 2, d / 2], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, at = {}; r = Math.min(r, Math.min(w, h, d) * 0.45);
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) { // `u` runs across the grain and `v` along it
    let q = [0, 1, 2].filter((k) => k !== a), v = q.includes(long) ? long : q[1], u = q.find((k) => k !== v); if (fit) { u = a === 0 ? 2 : 0; v = a === 1 ? 2 : 1; }
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p = V(0, 0, 0); p.setComponent(a, s * H[a]); p.setComponent(u, x * (H[u] - r)); p.setComponent(v, y * (H[v] - r)); const flip = fit && ((a === 0 && s > 0) || (a === 2 && s < 0)) ? -1 : 1, turn = fit && a === 1 ? -1 : 1, id = o.dot(p, AX[a].clone().multiplyScalar(s), fit ? 0.5 + flip * x / 2 : p.getComponent(u) + a * 0.37, fit ? 0.5 + turn * y / 2 : p.getComponent(v) + a * 0.19 + s * 0.11); const g = [0, 0, 0]; g[a] = s; g[u] = x; g[v] = y; at[g.join() + a] = id; return id; });
    const right = V(0, 0, 0).crossVectors(AX[u], AX[v]).dot(AX[a]) * s > 0; if (right) o.quad(...ids); else o.quad(...ids.reverse());
  }
  if (r < 1e-4) return; const face = (a, b, c) => { const P = (i) => V(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]), n = V(0, 0, 0).crossVectors(P(b).sub(P(a)), P(c).sub(P(a))); o.i.push(...(n.dot(P(a).add(P(b)).add(P(c))) > 0 ? [a, b, c] : [a, c, b])); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [1, -1]) for (const t of [1, -1]) { const K = (e, f) => { const g = [0, 0, 0]; g[a] = e; g[b] = s; g[c] = t; return at[g.join() + f]; }; face(K(-1, b), K(1, b), K(1, c)); face(K(-1, b), K(1, c), K(-1, c)); } }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const g = [x, y, z].join(); face(at[g + 0], at[g + 1], at[g + 2]); }
}
function cushion(o, [w, h, d], r) { // a plump cushion
  const N = 7, H = [w / 2, h / 2, d / 2], thin = w <= h && w <= d ? 0 : h <= d ? 1 : 2; r = Math.min(r || H[thin] * 0.8, H[thin] * 0.98);
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, ids = []; const spread = (t) => Math.sin(t * Math.PI / 2 * 0.98);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const c = V(0, 0, 0); c.setComponent(a, s * H[a]); c.setComponent(u, spread(i / N * 2 - 1) * H[u]); c.setComponent(v, spread(j / N * 2 - 1) * H[v]); const core = V(...[0, 1, 2].map((k) => Math.max(-(H[k] - r), Math.min(H[k] - r, c.getComponent(k))))), n = c.clone().sub(core).normalize(), p = core.addScaledVector(n, r);
      const [e, f] = [0, 1, 2].filter((k) => k !== thin), puff = Math.max(0, 1 - (p.getComponent(e) / H[e]) ** 2) * Math.max(0, 1 - (p.getComponent(f) / H[f]) ** 2); p.setComponent(thin, p.getComponent(thin) * (1 + 0.3 * puff)); ids.push(o.dot(p, n, p.getComponent(u), p.getComponent(v))); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i, l = [ids[q], ids[q + 1], ids[q + N + 2], ids[q + N + 1]]; if (s > 0) o.quad(...l); else o.quad(...l.reverse()); }
  }
}
function spin(o, line, around, squash = 1, arc = TAU) { // turns an outline of [radius, height], keeping sharp corners sharp
  const seg = line.slice(1).map((b, i) => { const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), rows = []; let run = 0;
  line.forEach(([r, y], i) => { if (i) run += Math.hypot(r - line[i - 1][0], y - line[i - 1][1]); const a = seg[i - 1], b = seg[i]; if (a && b && a[0] * b[0] + a[1] * b[1] > 0.55) rows.push([r, y, a[0] + b[0], a[1] + b[1], run, true]); else { if (a) rows.push([r, y, ...a, run, false]); if (b) rows.push([r, y, ...b, run, true]); } });
  const wide = Math.max(...line.map((p) => p[0])), base = o.p.length / 3;
  for (const [r, y, nx, ny, t] of rows) for (let i = 0; i <= around; i++) { const a = i / around * arc, s = Math.sin(a), c = Math.cos(a); o.dot(V(s * r, y, c * r * squash), V(s * nx, ny, c * nx / squash).normalize(), a * wide, t); }
  rows.forEach((row, j) => { if (!row[5] || j === rows.length - 1) return; for (let i = 0; i < around; i++) { const q = base + j * (around + 1) + i; if (row[0] > 1e-5) o.i.push(q, q + 1, q + around + 2); if (rows[j + 1][0] > 1e-5) o.i.push(q, q + around + 2, q + around + 1); } });
}
function bent(o, pts, r, sides, closed) { // a tube that doubles back on itself is made in separate straight runs, or its corners would be squashed flat
  if (closed) return tube(o, pts, r, sides, closed); let from = 0; const way = (i) => V(0, 0, 0).subVectors(pts[i + 1], pts[i]).normalize();
  for (let i = 1; i < pts.length - 1; i++) if (way(i - 1).dot(way(i)) < -0.05) { tube(o, pts.slice(from, i + 1), r, sides, false); from = i; } tube(o, from ? pts.slice(from) : pts, r, sides, false);
}
function tube(o, pts, r, sides, closed) {
  const n = pts.length, last = closed ? n : n - 1; let run = 0; const t = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), base = o.p.length / 3; let up = null;
  for (let i = 0; i <= last; i++) { const c = pts[i % n], p = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], q = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)]; t.subVectors(q, p).normalize(); up ??= Math.abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0); a.copy(up).addScaledVector(t, -up.dot(t)).normalize(); up.copy(a); b.crossVectors(t, a); if (i) run += c.distanceTo(pts[(i - 1) % n]); const R = Array.isArray(r) ? r[0] + (r[1] - r[0]) * i / last : r;
    for (let j = 0; j <= sides; j++) { const g = j / sides * TAU, m = V(0, 0, 0).addScaledVector(a, Math.cos(g)).addScaledVector(b, Math.sin(g)); o.dot(c.clone().addScaledVector(m, R), m, g * R, run); } }
  for (let i = 0; i < last; i++) for (let j = 0; j < sides; j++) { const q = base + i * (sides + 1) + j; o.quad(q, q + sides + 1, q + sides + 2, q + 1); }
  if (!closed) for (const [i, s] of [[0, -1], [last, 1]]) { const c = pts[i], n = V(0, 0, 0).subVectors(pts[i], pts[i ? i - 1 : 1]).normalize(), m = o.dot(c, n, 0, 0), first = o.p.length / 3; for (let j = 0; j <= sides; j++) { const q = (base + i * (sides + 1) + j) * 3; o.dot(V(o.p[q], o.p[q + 1], o.p[q + 2]), n, 0, 0); } for (let j = 0; j < sides; j++) if (s > 0) o.i.push(m, first + j, first + j + 1); else o.i.push(m, first + j + 1, first + j); }
}
function plate(o, line, holes, deep, bend, fit) { // a flat outline with some thickness; `bend` bows it forward in the middle
  const two = line.map(([x, y]) => new THREE.Vector2(x, y)); if (THREE.ShapeUtils.isClockWise(two)) two.reverse(); const cuts = holes.map((h) => { const q = h.map(([x, y]) => new THREE.Vector2(x, y)); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; });
  const all = [two, ...cuts].flat(), faces = THREE.ShapeUtils.triangulateShape(two, cuts), xs = all.map((p) => p.x), ys = all.map((p) => p.y), x0 = Math.min(...xs), w = Math.max(...xs) - x0 || 1, y0 = Math.min(...ys), h = Math.max(...ys) - y0 || 1, bow = (x) => bend * (1 - ((x - x0) / w * 2 - 1) ** 2);
  for (const s of [1, -1]) { const first = o.p.length / 3; for (const p of all) o.dot(V(p.x, p.y, s * deep / 2 + bow(p.x)), V(0, 0, s), fit ? (s > 0 ? (p.x - x0) / w : 1 - (p.x - x0) / w) : p.x, fit ? (p.y - y0) / h : p.y); for (const [a, b, c] of faces) o.i.push(first + a, first + (s > 0 ? b : c), first + (s > 0 ? c : b)); }
  for (const ring of [two, ...cuts]) { const n = ring.length, side = ring.map((p, i) => { const q = ring[(i + 1) % n], l = p.distanceTo(q) || 1; return [(q.y - p.y) / l, (p.x - q.x) / l]; }); let run = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % n], me = side[i], soft = (k) => (side[k][0] * me[0] + side[k][1] * me[1] > 0.75 ? V(side[k][0] + me[0], side[k][1] + me[1], 0).normalize() : V(me[0], me[1], 0)), a = soft((i - 1 + n) % n), b = soft((i + 1) % n), l = p.distanceTo(q); const id = [o.dot(V(p.x, p.y, -deep / 2 + bow(p.x)), a, 0, run), o.dot(V(q.x, q.y, -deep / 2 + bow(q.x)), b, 0, run + l), o.dot(V(q.x, q.y, deep / 2 + bow(q.x)), b, deep, run + l), o.dot(V(p.x, p.y, deep / 2 + bow(p.x)), a, deep, run)]; run += l; o.quad(...id); }); }
}
function sheet(o, nu, nv, at, both = true) { // any curved cloth or leaf: at(u, v) gives a point, u and v from 0 to 1
  const first = o.p.length / 3, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv)); const get = (i, j) => P[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))].p;
  for (const s of both ? [1, -1] : [1]) { const base = o.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = P[j * (nu + 1) + i], n = V(0, 0, 0).crossVectors(get(i + 1, j).clone().sub(get(i - 1, j)), get(i, j + 1).clone().sub(get(i, j - 1))).normalize().multiplyScalar(s); o.dot(q.p.clone().addScaledVector(n, 0.0015), n, q.u, q.v); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i, l = [q, q + 1, q + nu + 2, q + nu + 1]; if (s > 0) o.quad(...l); else o.quad(...l.reverse()); } }
}
const arcs = (n, from, to, f) => Array.from({ length: n + 1 }, (_, i) => f(from + (to - from) * i / n));
const aroundFor = (r) => (r < 0.012 ? 8 : r < 0.035 ? 12 : r < 0.1 ? 16 : r < 0.3 ? 24 : 36);

export function partShape(p) { // one part, standing around its own middle
  const o = new Soup(), [w, h, d] = p.size ?? [1, 1, 1];
  if (p.shape === 'box') box(o, [w, h, d], p.round || Math.min(0.004, Math.min(w, h, d) * 0.2), p.fit);
  else if (p.shape === 'cushion') cushion(o, [w, h, d], p.round);
  else if (p.shape === 'ramp') plate(o, [[-d / 2, -h / 2], [d / 2, -h / 2], [d / 2, h / 2]], [], w, 0, false);
  else if (p.shape === 'cylinder' || p.shape === 'cone') { const R = w / 2, e = Math.min(p.round || 0.003, h * 0.3, R * 0.4); spin(o, p.shape === 'cone' ? [[0, -h / 2], [R, -h / 2], [0.002, h / 2]] : [[0, -h / 2], [R - e, -h / 2], [R, -h / 2 + e], [R, h / 2 - e], [R - e, h / 2], [0, h / 2]], aroundFor(R), d / w); }
  else if (p.shape === 'ball') spin(o, arcs(w < 0.05 ? 6 : 12, -Math.PI / 2, Math.PI / 2, (a) => [Math.cos(a) * w / 2, Math.sin(a) * h / 2]), w < 0.05 ? 10 : aroundFor(w / 2), d / w);
  else if (p.shape === 'ring') { const r = h / 2; tube(o, arcs(aroundFor(w / 2) - 1, 0, TAU * (1 - 1 / aroundFor(w / 2)), (a) => V(Math.sin(a) * (w / 2 - r), 0, Math.cos(a) * (d / 2 - r))), r, r < 0.01 ? 6 : 10, true); }
  else if (p.shape === 'lathe') { const R = Math.max(...p.line.map((q) => q[0])); spin(o, p.line, aroundFor(R), p.squash, p.arc * RAD); if (p.arc < 360) both(o); }
  else if (p.shape === 'tube') { let pts = p.path.map((q) => V(...q)); if (p.smooth && pts.length > 2) pts = new THREE.CatmullRomCurve3(pts, p.closed).getPoints(pts.length * 5 - (p.closed ? 1 : 0)); (p.taper === undefined ? bent : tube)(o, pts, p.taper === undefined ? p.thick : [p.thick, p.taper], p.thick < 0.006 ? 5 : p.thick < 0.02 ? 7 : 12, p.closed); }
  else if (p.shape === 'plate') plate(o, p.line, p.holes, d, p.bend, p.fit);
  else if (p.shape === 'drape') { const folds = p.folds, gather = p.gather; sheet(o, folds * 5, 10, (u, v) => { const y = (v - 0.5) * h, pinch = 1 - gather * Math.exp(-(((v - 0.36) / 0.17) ** 2)) , x = (u - 0.5) * w; return { p: V((gather ? -w / 2 + (x + w / 2) * pinch : x), y + (p.swag ? -p.swag * (1 - (2 * u - 1) ** 2) * (1 - v) : 0), Math.sin(u * folds * TAU) * d / 2 * (0.75 + 0.25 * (1 - v))), u: u * w * 1.35, v: y }; }); }
  else if (p.shape === 'leaf') sheet(o, 2, 7, (u, v) => { const half = w / 2 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)) ** 0.7 * (1 - v * 0.25), a = v * p.arch * RAD, r = h / Math.max(0.02, p.arch * RAD), s = u * 2 - 1; return { p: V(s * half, Math.sin(a) * r - Math.abs(s) * half * -0.25, (1 - Math.cos(a)) * r), u: s * half, v: v * h }; });
  return o;
}
function both(o) { const n = o.p.length / 3, m = o.i.length; for (let i = 0; i < n; i++) { o.p.push(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); o.n.push(-o.n[i * 3], -o.n[i * 3 + 1], -o.n[i * 3 + 2]); o.u.push(o.u[i * 2], o.u[i * 2 + 1]); } for (let i = 0; i < m; i += 3) o.i.push(o.i[i] + n, o.i[i + 2] + n, o.i[i + 1] + n); }

// Every copy of a part: `row` repeats it along a line, `spin` repeats it round the middle of the thing, and `mirror` puts it on both sides.
export function copiesOf(p) {
  const out = [], [n, x, y, z] = p.row ?? [1, 0, 0, 0], round = p.spin ?? 1; for (let r = 0; r < round; r++) for (let i = 0; i < n; i++) out.push(new THREE.Matrix4().makeRotationY(r / round * TAU).multiply(new THREE.Matrix4().makeTranslation(x * i, y * i, z * i))); if (p.mirror) for (const m of [...out]) out.push(new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m)); // the same again on the other side
  return out;
}
const tint = new THREE.Color(), q3 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v3 = new THREE.Vector3(), one = V(1, 1, 1);
// Joins parts into one shape, with everything the shared material needs to know about each corner.
export function forge(parts, turnOf, hung) {
  let points = 0, corners = 0; const bits = parts.flatMap((p) => { const s = partShape(p), home = new THREE.Matrix4().compose(V(...p.at), turnOf(p.turn), one); return copiesOf(p).map((m) => { points += s.p.length / 3; corners += s.i.length; return [p, s, m.multiply(home)]; }); });
  const P = new Float32Array(points * 3), N = new Float32Array(points * 3), L = new Float32Array(points * 2), K = new Float32Array(points * 2), T = new Float32Array(points * 3), B = new Float32Array(points * 4), I = new Uint32Array(corners); let at = 0, to = 0;
  for (const [p, s, m] of bits) {
    n3.getNormalMatrix(m); tint.set(p.colour); const id = skinAt(p.paint), fam = p.fit ? 6 : FAMILIES.indexOf(SKINS[p.paint]?.family ?? 'other'), n = s.p.length / 3;
    for (let i = 0; i < n; i++) { const j = at + i; v3.fromArray(s.p, i * 3).applyMatrix4(m).toArray(P, j * 3); const y = v3.y; v3.fromArray(s.n, i * 3).applyMatrix3(n3).normalize().toArray(N, j * 3); L[j * 2] = s.u[i * 2]; L[j * 2 + 1] = s.u[i * 2 + 1]; K[j * 2] = id; K[j * 2 + 1] = fam; T[j * 3] = tint.r; T[j * 3 + 1] = tint.g; T[j * 3 + 2] = tint.b;
      const dim = (hung ? 0.92 : Math.min(1, 0.6 + 0.4 * Math.min(1, y / 0.3))) * (0.78 + 0.22 * Math.max(-1, v3.y)); B[j * 4] = dim; B[j * 4 + 1] = Math.max(0.55, dim); B[j * 4 + 2] = 1; }
    if (m.determinant() < 0) for (let i = 0; i < s.i.length; i += 3) { I[to++] = s.i[i] + at; I[to++] = s.i[i + 2] + at; I[to++] = s.i[i + 1] + at; } else for (const i of s.i) I[to++] = i + at; at += n;
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['lay', L, 2], ['skin', K, 2], ['tone', T, 3], ['bake', B, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); return g;
}
