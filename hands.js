// A pair of hands, sculpted from simple shapes, with fingers that bend.
// The right hand is made palm down, fingers towards -z; the left is its mirror image.
import * as THREE from './lib/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// knuckle position, sideways angle, bone lengths, thicknesses
const FINGERS = [
  { at: [-0.0265, 0.000, -0.088], yaw: 0.10, len: [0.042, 0.025, 0.020], r: [0.0098, 0.0088, 0.0080, 0.0070] },
  { at: [-0.0055, 0.003, -0.092], yaw: 0.00, len: [0.046, 0.029, 0.021], r: [0.0100, 0.0090, 0.0081, 0.0071] },
  { at: [0.0150, 0.001, -0.087], yaw: -0.10, len: [0.042, 0.027, 0.020], r: [0.0095, 0.0085, 0.0077, 0.0068] },
  { at: [0.0325, -0.004, -0.077], yaw: -0.22, len: [0.033, 0.020, 0.018], r: [0.0083, 0.0075, 0.0068, 0.0060] },
];
const THUMB = { pts: [[-0.018, -0.008, -0.022], [-0.046, -0.015, -0.052], [-0.063, -0.019, -0.080], [-0.072, -0.021, -0.102]], r: [0.0150, 0.0118, 0.0104, 0.0088] };

function segments() {
  const palm = [], chains = [];
  FINGERS.forEach((f, i) => {
    const k = V(...f.at), dir = V(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
    palm.push({ a: V([-0.016, -0.005, 0.006, 0.016][i], 0, -0.006), b: k, ra: 0.0165, rb: f.r[0] + 0.0022 });
    let p = k; const chain = [];
    f.len.forEach((l, j) => { const q = p.clone().addScaledVector(dir, l); chain.push({ a: p, b: q, ra: f.r[j], rb: f.r[j + 1] }); p = q; });
    chains.push(chain);
  });
  const t = THUMB.pts.map((p) => V(...p));
  chains.push([0, 1, 2].map((j) => ({ a: t[j], b: t[j + 1], ra: THUMB.r[j], rb: THUMB.r[j + 1] })));
  palm.push({ a: V(0, 0, -0.004), b: V(0, 0.001, 0.06), ra: 0.0215, rb: 0.0225 });               // wrist
  palm.push({ a: V(-0.016, -0.007, -0.03), b: V(-0.027, -0.006, -0.066), ra: 0.0135, rb: 0.0085 }); // ball of the thumb
  palm.push({ a: V(0.022, -0.006, -0.02), b: V(0.030, -0.006, -0.055), ra: 0.0125, rb: 0.0105 });  // heel of the hand
  return { palm, chains };
}

const ab = V(0, 0, 0), ap = V(0, 0, 0);
function toSegment(p, s) {
  ab.subVectors(s.b, s.a); ap.subVectors(p, s.a);
  const t = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1);
  return ap.addScaledVector(ab, -t).length() - (s.ra + (s.rb - s.ra) * t);
}
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

// Turns the "how far am I from the skin" recipe into a smooth surface.
function sculpt() {
  const { palm, chains } = segments();
  const skin = (p) => {
    let d = 1; for (const s of palm) d = blend(d, toSegment(p, s), 0.013);
    let best = d;
    chains.forEach((c, i) => {
      let f = 1; for (const s of c) f = blend(f, toSegment(p, s), 0.004);
      best = Math.min(best, blend(d, f, i === 4 ? 0.014 : 0.008));
    });
    return best;
  };
  const H = 0.004, lo = V(-0.098, -0.042, -0.2), n = [38, 18, 66], id = (i, j, k) => (k * (n[1] + 1) + j) * (n[0] + 1) + i;
  const field = new Float32Array((n[0] + 1) * (n[1] + 1) * (n[2] + 1)), p = V(0, 0, 0);
  for (let k = 0; k <= n[2]; k++) for (let j = 0; j <= n[1]; j++) for (let i = 0; i <= n[0]; i++) field[id(i, j, k)] = skin(p.set(lo.x + i * H, lo.y + j * H, lo.z + k * H));
  const cell = new Int32Array(field.length).fill(-1), pos = [], idx = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, c >> 1 & 1, c >> 2 & 1]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const A = corners[a], B = corners[a | bit], fa = field[id(i + A[0], j + A[1], k + A[2])], fb = field[id(i + B[0], j + B[1], k + B[2])];
      if ((fa < 0) === (fb < 0)) continue;
      const t = fa / (fa - fb); sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; m++;
    }
    if (m) { cell[id(i, j, k)] = pos.length / 3; pos.push(lo.x + (i + sx / m) * H, lo.y + (j + sy / m) * H, lo.z + (k + sz / m) * H); }
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) {
    const f = field[id(i, j, k)] < 0;
    const quad = (g, a, b, c, d) => { if (f === g < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
    quad(field[id(i + 1, j, k)], cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)]);
    quad(field[id(i, j + 1, k)], cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)]);
    quad(field[id(i, j, k + 1)], cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)]);
  }
  // Settle every point exactly on the skin, then work out facing, colour and which bones move it
  const nor = [], col = [], si = [], sw = [], e = 0.0008, g = V(0, 0, 0), q = V(0, 0, 0);
  const slope = () => g.set(
    skin(q.copy(p).setX(p.x + e)) - skin(q.copy(p).setX(p.x - e)), skin(q.copy(p).setY(p.y + e)) - skin(q.copy(p).setY(p.y - e)),
    skin(q.copy(p).setZ(p.z + e)) - skin(q.copy(p).setZ(p.z - e))).normalize();
  const base = new THREE.Color(0xb9825f), rosy = new THREE.Color(0xb56a52), nail = new THREE.Color(0xd9ab96), c = new THREE.Color();
  for (let i = 0; i < pos.length; i += 3) {
    p.fromArray(pos, i); slope(); p.addScaledVector(g, -skin(p)); slope();
    p.toArray(pos, i); nor.push(g.x, g.y, g.z);
    let own = 0, near = 1, palmD = 1;
    chains.forEach((ch, k) => { for (const s of ch) { const d = toSegment(p, s); if (d < near) { near = d; own = k; } } });
    for (const s of palm) palmD = Math.min(palmD, toSegment(p, s));
    const w = [[0, palmD], ...chains[own].map((s, j) => [1 + own * 3 + j, toSegment(p, s)])].map(([b, d]) => [b, 1 / (Math.max(d, 0) + 0.0016) ** 4]);
    const sum = w.reduce((a, x) => a + x[1], 0);
    for (const [b, v] of w) { si.push(b); sw.push(v / sum); }
    // Colour: rosier knuckles and fingertips, paler nails
    const last = chains[own][2], along = p.clone().sub(last.a).dot(last.b.clone().sub(last.a).normalize()) / last.a.distanceTo(last.b);
    const up = own === 4 ? V(-0.5, 0.85, 0) : V(0, 1, 0);
    c.copy(base).lerp(rosy, 0.45 * clamp(along, 0, 1) * (near < 0.004 ? 1 : 0) + (g.y < -0.3 ? 0.2 : 0));
    for (const ch of chains) for (const s of ch) c.lerp(rosy, 0.35 * Math.exp(-((p.distanceTo(s.a) / 0.012) ** 2)));
    if (near < 0.004 && along > 0.52 && along < 1.18 && g.dot(up) > 0.72) c.copy(nail);
    col.push(c.r, c.g, c.b);
  }
  return { pos, nor, col, idx, si, sw };
}

function toGeometry(d, mirror) {
  const s = mirror ? -1 : 1, geo = new THREE.BufferGeometry();
  const flip = (a) => a.map((v, i) => (i % 3 ? v : v * s));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(flip(d.pos), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(flip(d.nor), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(d.col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(d.si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(d.sw, 4));
  const idx = d.idx.slice();
  if (mirror) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  geo.setIndex(idx);
  return geo;
}

// Each bone points along its own -z, and bends by turning about its x.
function makeBones(mirror) {
  const s = mirror ? -1 : 1, root = new THREE.Bone(), bones = [root], rest = [new THREE.Quaternion()];
  const add = (parent, parentQ, parentP, p, q) => {
    const b = new THREE.Bone(), inv = parentQ.clone().invert();
    b.position.copy(p).sub(parentP).applyQuaternion(inv); b.quaternion.copy(inv).multiply(q);
    parent.add(b); bones.push(b); rest.push(b.quaternion.clone());
    return b;
  };
  const { chains } = segments(), m = new THREE.Matrix4();
  chains.forEach((c, i) => {
    let parent = root, pq = new THREE.Quaternion(), pp = V(0, 0, 0);
    for (const seg of c) {
      const a = seg.a.clone(), b = seg.b.clone(), up = i === 4 ? V(-0.5, 0.85, 0) : V(0, 1, 0);
      a.x *= s; b.x *= s; up.x *= s;
      const q = new THREE.Quaternion().setFromRotationMatrix(m.lookAt(a, b, up));
      parent = add(parent, pq, pp, a, q); pq = q; pp = a;
    }
  });
  return { root, bones, rest };
}

// ---------- Poses ----------
const TIP = THUMB.pts.map((p) => V(...p)), LAST = TIP[2].distanceTo(TIP[3]);
const turnE = new THREE.Euler(), turnQ = new THREE.Quaternion();
function bend(h, bone, x, y = 0, z = 0) {
  h.bones[bone].quaternion.copy(h.rest[bone]).multiply(turnQ.setFromEuler(turnE.set(-x, y * h.side, z * h.side)));
}
function setThumb(h, t) { bend(h, 13, t[0], t[1], t[2]); bend(h, 14, t[3]); bend(h, 15, t[4]); }

// How the hand sits around the remote: palm below and to one side, thumb over the top.
export const HOLD = { roll: -2.35, yaw: 0.62, pitch: 0.10, centre: V(-0.012, -0.0265, -0.067) };
const EMPTY = { roll: -1.35, yaw: 0.0, pitch: 0.12, centre: V(0, -0.028, -0.07) };
function seat(h, how) {
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), how.roll * h.side)
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), how.yaw * h.side))
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), how.pitch));
  h.root.quaternion.copy(q);
  h.root.position.copy(how.centre).setX(how.centre.x * h.side).applyQuaternion(q).negate();
}

// Finds a comfortable thumb position that touches a given spot on the remote.
function reachFor(h, spot) {
  const tip = V(0, 0, 0), low = [-0.6, -1.2, -1.1, -0.15, -0.1], high = [1.1, 1.2, 1.1, 1.25, 1.35], easy = [0.1, 0, 0, 0.25, 0.3];
  const cost = (t) => {
    setThumb(h, t); h.root.updateWorldMatrix(false, true);
    tip.set(0, 0, -LAST).applyMatrix4(h.bones[15].matrixWorld);
    let c = tip.distanceToSquared(spot) * 4e4; t.forEach((v, i) => { c += 0.02 * (v - easy[i]) ** 2; });
    return c;
  };
  let t = easy.slice(), best = cost(t);
  for (let step = 0.4; step > 0.003; step *= 0.6) for (let pass = 0, better = true; better && pass < 12; pass++) {
    better = false;
    for (let i = 0; i < 5; i++) for (const d of [step, -step]) {
      const u = t.slice(); u[i] = clamp(u[i] + d, low[i], high[i]);
      const c = cost(u); if (c < best - 1e-7) { best = c; t = u; better = true; }
    }
  }
  cost(t);
  return { pose: t, miss: tip.distanceTo(spot) };
}

export function makeHands(keyTops) {
  const shape = sculpt();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.5, side: THREE.DoubleSide });
  const cuff = new THREE.LatheGeometry([[0.0275, 0], [0.0300, 0.001], [0.0305, 0.004], [0.0345, 0.055], [0.0385, 0.12], [0.0, 0.121]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
    .rotateX(Math.PI / 2).scale(1, 0.86, 1).translate(0, 0, 0.012);
  let thumbs = null;
  return [1, -1].map((side) => {
    const h = { side, ...makeBones(side < 0) };
    const group = new THREE.Group(), mesh = new THREE.SkinnedMesh(toGeometry(shape, side < 0), skin);
    mesh.add(h.root); mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(h.bones)); mesh.frustumCulled = false;
    h.root.add(new THREE.Mesh(cuff, cloth));
    group.add(mesh);
    if (!thumbs) { // work out the thumb once; the other hand mirrors it
      seat(h, HOLD);
      const pad = THUMB.r[3];
      thumbs = keyTops.map((k) => ({ over: reachFor(h, k.clone().add(V(0, pad + 0.006, 0))), down: reachFor(h, k.clone().add(V(0, pad - 0.0025, 0))) }));
      const mid = keyTops[1].clone().lerp(keyTops[2], 0.5);
      thumbs.rest = reachFor(h, mid.add(V(0.003, pad + 0.009, 0)));
    }
    const now = { curl: FINGERS.map(() => 0.3), thumb: thumbs.rest.pose.slice(), press: 0, key: -1, until: 0 };
    let holding = null;
    return {
      group, thumbs,
      // trigger & squeeze: 0..1 from the controller. key: which remote key is wanted (-1 for none).
      update(dt, { hold, trigger, squeeze, key, thumbDown }) {
        if (hold !== holding) { holding = hold; seat(h, hold ? HOLD : EMPTY); }
        const ease = 1 - Math.exp(-dt * 22), quick = 1 - Math.exp(-dt * 30);
        const want = hold ? [0.86 + 0.08 * trigger, 0.95, 0.98, 1.02] : [0.22 + 0.75 * trigger, 0.42 + 0.55 * squeeze, 0.48 + 0.5 * squeeze, 0.54 + 0.45 * squeeze];
        want.forEach((w, i) => {
          now.curl[i] += (w - now.curl[i]) * ease;
          const c = now.curl[i], b = 1 + i * 3;
          if (hold) { bend(h, b, 0.62 * c, [-0.02, 0, 0.02, 0.05][i]); bend(h, b + 1, 1.30 * c); bend(h, b + 2, 0.75 * c); }
          else { bend(h, b, 1.25 * c, [0.02, 0, 0, 0.06][i]); bend(h, b + 1, 1.55 * c); bend(h, b + 2, 0.95 * c); }
        });
        // The thumb goes to the key first, then presses
        const clock = performance.now();
        if (key >= 0) { if (key !== now.key) { now.key = key; now.press = 0; } now.until = clock + 170; }
        else if (clock > now.until) now.key = -1;
        let goal, close = 0;
        if (!hold) { goal = thumbDown ? [0.45, 0.25, 0, 0.5, 0.55] : [0.05, 0.1, 0, 0.15, 0.2]; now.key = -1; }
        else if (now.key < 0) goal = thumbs.rest.pose;
        else {
          const { over, down } = thumbs[now.key];
          const off = Math.max(...over.pose.map((v, i) => Math.abs(v - now.thumb[i])));
          if (off < 0.22 || now.press > 0) now.press = Math.min(1, now.press + dt * 14);
          goal = over.pose.map((v, i) => v + (down.pose[i] - v) * now.press); close = now.press;
        }
        goal.forEach((v, i) => { now.thumb[i] += (v - now.thumb[i]) * quick; });
        setThumb(h, now.thumb);
        return { key: now.key, press: close };
      },
    };
  });
}
