// Realistic seated people. Models: Microsoft Rocketbox (MIT licence, see people/LICENSE.txt),
// made smaller for the web. Each sits facing +z in the same space as a chair.
import * as THREE from './lib/three.module.js';

// How each kind of body sits in these chairs, and the recorded movements it uses.
const MAN = { moves: 'm', forward: 0.1, heel: 0.45, up: 0.02, crosses: true }, WOMAN = { moves: 'f', forward: 0.115, heel: 0.43, up: 0.035, crosses: false };
export const CHARACTERS = [
  { id: 'quill', name: 'Quill', ...MAN }, { id: 'ash', name: 'Ash', ...MAN }, { id: 'rook', name: 'Rook', ...MAN }, { id: 'flint', name: 'Flint', ...MAN },
  { id: 'wren', name: 'Wren', ...MAN }, { id: 'slate', name: 'Slate', ...MAN }, { id: 'birch', name: 'Birch', ...MAN },
  { id: 'sable', name: 'Sable', ...WOMAN }, { id: 'juno', name: 'Juno', ...WOMAN, forward: 0.14, heel: 0.48 }, { id: 'opal', name: 'Opal', ...WOMAN, forward: 0.14, heel: 0.48 }, { id: 'iris', name: 'Iris', ...WOMAN, forward: 0.14, heel: 0.48 },
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

const pictures = new Map(); // shared, so a character in the chair and in the mirror use the same pictures
function picture(url, colour) {
  if (!pictures.has(url)) pictures.set(url, new Promise((done, fail) => new THREE.TextureLoader().load(url, (t) => {
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; done(t);
  }, undefined, () => { pictures.delete(url); fail(new Error(`Could not load ${url}`)); })));
  return pictures.get(url);
}

// Darkens the places where the body meets the chair, which the room's soft light cannot reach.
const settle = (material, shine = 1) => {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeat;')
      .replace('#include <project_vertex>', 'vSeat = (modelMatrix * vec4(transformed, 1.0)).xyz; vSeat.x = abs(vSeat.x) - 1.15; vSeat.y = transformed.y;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeat;')
      .replace('#include <aomap_fragment>', `
        float seatShade = mix(1.0, 0.38 + 0.62 * smoothstep(0.46, 0.66, vSeat.y), smoothstep(-0.42, -0.2, vSeat.x));
        seatShade *= mix(1.0, 0.55, smoothstep(0.08, 0.24, vSeat.x) * smoothstep(1.25, 1.0, vSeat.y));
        seatShade *= 0.6 + 0.4 * smoothstep(0.0, 0.35, vSeat.y);
        reflectedLight.indirectDiffuse *= seatShade; reflectedLight.indirectSpecular *= seatShade * seatShade * ${shine.toFixed(2)}; reflectedLight.directSpecular *= ${shine.toFixed(2)}; reflectedLight.directDiffuse *= 0.35 + 0.65 * seatShade;`);
  };
  material.customProgramCacheKey = () => `seated ${shine}`;
  return material;
};

// The same materials, drawn as a reflection. Each point is flipped to the far side of the mirror and then
// pulled along the line of sight to lie just in front of the glass, so the cupboard door cannot hide it.
export function reflected(material, mirror) {
  const m = material.clone(), flip = material.side === THREE.DoubleSide ? '-' : '';
  if (!flip) m.side = THREE.BackSide;
  m.onBeforeCompile = (s) => {
    material.onBeforeCompile(s); s.uniforms.mirror = mirror.placeIn; s.uniforms.person = mirror.person;
    s.vertexShader = s.vertexShader.replace('varying vec3 vSeat;', 'varying vec3 vSeat; varying vec3 vGlass; uniform mat4 mirror; uniform vec3 person;')
      .replace('#include <normal_vertex>', `
        vec3 faceOut = mirror[2].xyz, wn = normalize(mat3(modelMatrix) * objectNormal); wn -= 2.0 * dot(wn, faceOut) * faceOut;
        transformedNormal = ${flip}(viewMatrix * vec4(wn, 0.0)).xyz;
        #include <normal_vertex>`)
      .replace('#include <project_vertex>', `
        vec4 mw = modelMatrix * vec4(transformed, 1.0); float off = dot(mw.xyz - mirror[3].xyz, faceOut); mw.xyz -= 2.0 * off * faceOut;
        vec4 mvPosition = viewMatrix * mw; vSeat = vec3(-1.0, transformed.y, 0.0);
        float eye = dot(cameraPosition - mirror[3].xyz, faceOut), t = eye / (eye + max(off, 0.001));
        vec3 onGlass = cameraPosition + (mw.xyz - cameraPosition) * t; vGlass = (transpose(mat3(mirror)) * (onGlass - mirror[3].xyz)); vGlass.z = min(eye, off);
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + (onGlass - cameraPosition) * (0.9955 + 0.004 * clamp((off - dot(person - mirror[3].xyz, faceOut)) * 0.6 + 0.5, 0.0, 1.0)), 1.0);`);
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vSeat;', 'varying vec3 vSeat; varying vec3 vGlass;')
      .replace('#include <clipping_planes_fragment>', `if (abs(vGlass.x) > ${mirror.w.toFixed(3)} || abs(vGlass.y) > ${mirror.h.toFixed(3)} || vGlass.z < 0.01) discard;
#include <clipping_planes_fragment>`);
  };
  m.customProgramCacheKey = () => material.customProgramCacheKey() + ' reflected ' + flip;
  return m;
}

const library = new Map(); // recorded movements, shared by everyone who uses them
function movesFor(kind, version) {
  if (!library.has(kind)) library.set(kind, fetch(`people/moves-${kind}.bin?v=${version}`).then((r) => { if (!r.ok) throw new Error('Movements missing'); return r.arrayBuffer(); }).then((buf) => {
    const view = new DataView(buf), n = view.getUint32(0, true);
    return { view, at: 4 + n, ...JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) };
  }).catch((e) => { library.delete(kind); throw e; }));
  return library.get(kind);
}

export async function makePerson(who, version) {
  const at = (f) => `people/${who.id}/${f}?v=${version}`;
  const [moves, file] = await Promise.all([movesFor(who.moves, version), fetch(at('body.bin')).then((r) => { if (!r.ok) throw new Error('Character file missing'); return r.arrayBuffer(); })]);
  const size = new DataView(file).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
  const has = (k) => info.groups.some((g) => g.k === k); // some have no separate hair, one wears glasses
  const [body, bodyBumps, head, headBumps, hair, hairShape, specs, specsShape] = await Promise.all([picture(at('body.jpg'), true), picture(at('body-bumps.jpg')), picture(at('head.jpg'), true), picture(at('head-bumps.jpg')),
    ...(has('opacity') ? [picture(at('hair.jpg'), true), picture(at('hair-shape.jpg'))] : [null, null]),
    ...(has("glasses") ? [picture(at("glasses.jpg"), true), picture(at("glasses-shape.jpg"))] : [])]);
  let p = 4 + size; const take = (T, n) => { const a = new T(file, p, n); p += a.byteLength; return a; };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, info.v * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, info.v * 4), 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, info.v * 2), 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, info.v * 4), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, info.v * 4), 4, true));
  geo.setIndex(new THREE.BufferAttribute(take(Uint16Array, info.i), 1));
  const looks = {
    body: settle(new THREE.MeshStandardMaterial({ map: body, color: new THREE.Color(1, 0.96, 1.06), normalMap: bodyBumps, roughness: 0.82 })),
    head: settle(new THREE.MeshStandardMaterial({ map: head, normalMap: headBumps, roughness: 0.56 })),
    opacity: hair && settle(new THREE.MeshStandardMaterial({ map: hair, alphaMap: hairShape, roughness: 0.62, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true }), 0.4),
    glasses: specs && settle(new THREE.MeshStandardMaterial({ map: specs, alphaMap: specsShape, transparent: true, depthWrite: false, roughness: 0.25, side: THREE.DoubleSide })),
  };
  info.groups.forEach((g, i) => geo.addGroup(g.s, g.c, i));

  // Skeleton, standing as the model was made
  const bones = [], B = {}, rest = [];
  info.bones.forEach((b, i) => {
    const bone = new THREE.Bone(), world = new THREE.Matrix4().fromArray(b.m); bone.name = b.n; rest.push(world);
    m1.copy(world); if (b.p >= 0) { m1.premultiply(rest[b.p].clone().invert()); bones[b.p].add(bone); }
    m1.decompose(bone.position, bone.quaternion, bone.scale); bones.push(bone); B[b.n] = bone;
  });
  const mesh = new THREE.SkinnedMesh(geo, info.groups.map((g) => looks[g.k]));
  mesh.frustumCulled = false;
  bones.forEach((b, i) => { if (info.bones[i].p < 0) mesh.add(b); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones, rest.map((m) => m.clone().invert())), new THREE.Matrix4());
  const group = new THREE.Group(); group.add(mesh);

  // ---- Sitting. Recorded movements of real people (also from Rocketbox) play one after another;
  // each starts and ends in the same pose, so they join up without a jump.
  const clips = moves.clips, joints = moves.bones.map((n) => B[n]), stride = 12 + joints.length * 8;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const sample = (clip, time) => { // a smooth curve through the recorded poses, not straight lines between them
    const f = clamp(time * 10, 0, clip.f - 1), i = Math.floor(f), k = f - i, d = moves.view, r = B.Root.position;
    const o = [-1, 0, 1, 2].map((s) => moves.at + clip.o + clamp(i + s, 0, clip.f - 1) * stride), k2 = k * k, k3 = k2 * k;
    const w = [(-k3 + 2 * k2 - k) / 2, (3 * k3 - 5 * k2 + 2) / 2, (-3 * k3 + 4 * k2 + k) / 2, (k3 - k2) / 2];
    const mix = (at, get) => w[0] * d[get](o[0] + at, true) + w[1] * d[get](o[1] + at, true) + w[2] * d[get](o[2] + at, true) + w[3] * d[get](o[3] + at, true);
    r.set(mix(0, 'getFloat32'), mix(4, 'getFloat32'), mix(8, 'getFloat32'));
    for (let j = 0, p = 12; j < joints.length; j++, p += 8) joints[j].quaternion.set(mix(p, 'getInt16'), mix(p + 2, 'getInt16'), mix(p + 4, 'getInt16'), mix(p + 6, 'getInt16')).normalize();
  };
  const tmp = V(), face = new THREE.Quaternion(), UP = V(0, 1), X = V(1);
  const where = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), bare = new THREE.Matrix4(), facing = (b) => new THREE.Quaternion().setFromRotationMatrix(bare.extractRotation(b.matrixWorld)); // whatever its size
  const setFacing = (b, q) => { b.quaternion.copy(facing(b.parent).invert().multiply(q)); b.updateMatrixWorld(true); };
  const turn = (b, by) => setFacing(b, by.multiply(facing(b)));
  const spin = (axis, a) => new THREE.Quaternion().setFromAxisAngle(tmp.copy(axis).applyQuaternion(face), a); // turns about the chair's own directions
  const inChair = (x, y, z) => V(x, y, z).applyMatrix4(group.matrixWorld), ease = (t) => t * t * (3 - 2 * t);
  // Elbows and knees are hinges: they only fold one way and never quite lock straight.
  // a, b, c: shoulder, elbow, hand (or hip, knee, foot). toward: where the elbow or knee should point.
  const bend = new THREE.Euler();
  const limb = (a, b, c, to, toward) => {
    const A = where(a), l1 = A.distanceTo(where(b)), l2 = where(b).distanceTo(where(c)), D = to.distanceTo(A);
    const fold = clamp(Math.acos(clamp((D * D - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)), 0.3, 2.5);
    bend.setFromQuaternion(b.quaternion, 'ZYX'); bend.z = fold * Math.sign(bend.z || -1); bend.y = 0; b.quaternion.setFromEuler(bend); a.updateMatrixWorld(true);
    const d = to.clone().sub(A).normalize(); turn(a, new THREE.Quaternion().setFromUnitVectors(where(c).sub(A).normalize(), d));
    const now = where(b).sub(A), want = toward.clone().sub(A); now.addScaledVector(d, -now.dot(d)).normalize(); want.addScaledVector(d, -want.dot(d)).normalize();
    turn(a, new THREE.Quaternion().setFromAxisAngle(d, Math.atan2(tmp.crossVectors(now, want).dot(d), now.dot(want))));
  };
  const flat = {}, front = V(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(rest[bones.indexOf(B.Head)]).invert());
  for (const s of ['L', 'R']) flat[s] = new THREE.Quaternion().setFromRotationMatrix(rest[bones.indexOf(B[`${s} Foot`])]);
  for (const s of ['L', 'R']) flat[`${s}y`] = rest[bones.indexOf(B[`${s} Foot`])].elements[13];
  const turnOf = (b) => new THREE.Quaternion().setFromRotationMatrix(rest[bones.indexOf(b)]), ankleRest = {};
  for (const s of ['L', 'R']) ankleRest[s] = turnOf(B[`${s} Calf`]).invert().multiply(new THREE.Quaternion().setFromAxisAngle(X, 0.35)).multiply(flat[s]);

  // Points spread over the front of the thighs (or skirt), used to keep hands on top of the lap
  const lap = [];
  {
    const g = mesh.geometry, at = g.attributes.position, nm = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, used = new Set();
    const legBone = bones.map((b) => /Thigh/.test(Object.keys(B).find((n) => B[n] === b) ?? '')), hip = rest[bones.indexOf(B['L Thigh'])].elements[13], knee = rest[bones.indexOf(B['L Calf'])].elements[13];
    for (let i = 0; i < at.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (legBone[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      if (w < 0.55 || nm.getZ(i) < 0.1 || at.getY(i) > hip + 0.02 || at.getY(i) < knee - 0.04) continue;
      const cell = `${Math.round(at.getX(i) / 0.025)},${Math.round(at.getY(i) / 0.035)}`; if (!used.has(cell)) { used.add(cell); lap.push({ i, p: V() }); }
    }
  }
  const handPoints = ['L', 'R'].map((s) => ({ s, lift: 0, points: [['Hand', 0.022], ...[1, 2, 3, 4].flatMap((f) => [[`Finger${f}`, 0.017], [`Finger${f}1`, 0.013], [`Finger${f}2`, 0.011]]), ['Finger0', 0.016], ['Finger01', 0.013], ['Finger02', 0.012]].filter(([n]) => B[`${s} ${n}`]).map(([n, r]) => ({ b: B[`${s} ${n}`], r })) }));
  const handsOnLap = (dt) => {
    mesh.skeleton.update(); let any = false;
    for (const h of handPoints) { const y = tmp.setFromMatrixPosition(h.points[0].b.matrixWorld).y; h.near = y < 0.95 && y > 0.4; any ||= h.near; }
    if (any) for (const l of lap) { mesh.getVertexPosition(l.i, l.p); l.p.applyMatrix4(mesh.matrixWorld); }
    for (const h of handPoints) {
      let need = h.near ? -1 : 0;
      if (h.near) for (const { b, r } of h.points) {
        const e = b.matrixWorld.elements; let top = -1;
        for (const { p } of lap) { const dx = p.x - e[12], dz = p.z - e[14], y = p.y - 24 * (dx * dx + dz * dz); if (y > top) top = y; }
        need = Math.max(need, top + r - e[13]);
      }
      if (need < 0) need *= 1 - ease(clamp((-need - 0.05) / 0.06, 0, 1)); // just above the lap: settle down onto it
      need = Math.min(need, 0.24); h.lift += (need - h.lift) * (dt ? 1 - Math.exp(-dt / (need > h.lift ? 0.05 : 0.22)) : 1);
      if (Math.abs(h.lift) < 0.001) continue;
      const hand = B[`${h.s} Hand`], q = facing(hand), elbow = where(B[`${h.s} Forearm`]); limb(B[`${h.s} UpperArm`], B[`${h.s} Forearm`], hand, where(hand).add(V(0, h.lift, 0)), elbow); setFacing(hand, q);
    }
  };
  // The recordings were made on a chair with open space under the seat; these have a solid front.
  const softMax = (a, b) => { const d = a - b, w = 0.03; return d > w ? a : d < -w ? b : b + (d + w) * (d + w) / (4 * w); };
  const clearChair = () => {
    for (const s of ['L', 'R']) {
      const foot = B[`${s} Foot`], back = q1.copy(face).invert(), at = where(foot).sub(group.getWorldPosition(tmp)).applyQuaternion(back);
      const knee = where(B[`${s} Calf`]), q = facing(foot), z = softMax(at.z, who.heel);
      at.z = z; at.y -= who.up; // feet stay on the floor
      limb(B[`${s} Thigh`], B[`${s} Calf`], foot, inChair(at.x, at.y, at.z), knee); setFacing(foot, q);
    }
  };
  // Lay a resting hand on the upper leg: k2 = how far along the thigh, across = how much the fingers point over it
  const palm = {}; for (const s of ['L', 'R']) {
    const f = B[`${s} Finger2`].position.clone().normalize(), a = B[`${s} Finger1`].position.clone().sub(B[`${s} Finger4`].position), n = f.clone().cross(a).normalize().multiplyScalar(s === 'L' ? -1 : 1);
    palm[s] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n))).invert();
  }
  const restHand = (h, s, along, across, w) => {
    const hand = B[`${h} Hand`], hip = where(B[`${s} Thigh`]), leg = where(B[`${s} Calf`]).sub(hip), k = s === 'L' ? 1 : -1;
    const side = V(-k, 0, 0).applyQuaternion(face), dir = leg.clone().normalize(), up = V(0, 1).addScaledVector(dir, -dir.y).normalize();
    const f = dir.clone().addScaledVector(side, across).normalize(); f.addScaledVector(up, -f.dot(up)).normalize();
    const to = hip.addScaledVector(leg, along).addScaledVector(up, 0.085).addScaledVector(f, -0.075);
    const goal = new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(f, up, f.clone().cross(up))).multiply(palm[h]), q = facing(hand), elbow = where(B[`${h} Forearm`]);
    limb(B[`${h} UpperArm`], B[`${h} Forearm`], hand, where(hand).lerp(to, w), elbow); setFacing(hand, q.slerp(goal, w));
  };
  // Cross one leg over the other. c runs from 0 (as recorded) to 1 (crossed).
  const resting = { L: 1, R: 1 };
  const cross = (s, c, dt) => {
    if (c <= 0) return;
    // hands that lie in the lap move onto the crossed leg; a raised hand carries on
    for (const h of ['L', 'R']) { const a = where(B[`${h} Thigh`]), b = where(B[`${h} Calf`]); resting[h] += (clamp((0.27 - (where(B[`${h} Hand`]).y - (a.y + b.y) / 2)) / 0.12, 0, 1) - resting[h]) * (1 - Math.exp(-dt / 0.22)); }
    const k = s === 'L' ? 1 : -1, o = s === 'L' ? 'R' : 'L', e = ease(c), up = Math.sin(Math.PI * c), m = ease(Math.min(1, c * 2.2));
    const other = B[`${o} Foot`], q = facing(other), kneeO = where(B[`${o} Calf`]);
    limb(B[`${o} Thigh`], B[`${o} Calf`], other, where(other).lerp(inChair(-k * 0.085, 0.097, 0.45), m), kneeO.lerp(inChair(-k * 0.09, 0.52, 0.49), m));
    setFacing(other, q.slerp(face.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, -k * 0.12)).multiply(flat[o]), m));
    const foot = B[`${s} Foot`], fq = facing(foot), knee = where(B[`${s} Calf`]), ankle = where(foot);
    knee.lerp(inChair(-k * 0.035, 0.67, 0.42), e); knee.y += up * 0.05; ankle.lerp(inChair(-k * 0.19, 0.32, 0.6), e); ankle.y += up * 0.07; ankle.add(tmp.set(0, 0, up * 0.08).applyQuaternion(face));
    limb(B[`${s} Thigh`], B[`${s} Calf`], foot, ankle, knee);
    const hang = facing(B[`${s} Calf`]).multiply(ankleRest[s]);
    setFacing(foot, fq.slerp(hang, e));
    restHand(s, s, 0.5, 0.15, e * ease(resting[s])); restHand(o, s, 0.74, -0.9, e * ease(resting[o]));
  };

  // What to do next: mostly sit calmly, now and then fidget. Yawns and coughs are rare.
  const calm = clips.filter((c) => /breathe|relaxed|neutral|waiting/.test(c.n)), fidgets = clips.filter((c) => !calm.includes(c)), any = (list) => list[Math.floor(Math.random() * list.length)];
  let clip = clips.find((c) => /breathe/.test(c.n)), time = 0, before = null, fidgeted = false, rare = -120;
  const next = (now) => {
    before = clip; let pick;
    do {
      pick = !fidgeted && Math.random() < 0.4 ? any(fidgets) : any(calm);
      if (/yawn|cough/.test(pick.n) && (now < rare || Math.random() < 0.6)) pick = before;
    } while (pick === before);
    if (/yawn|cough/.test(pick.n)) rare = now + 240;
    fidgeted = fidgets.includes(pick); clip = pick; time = 0;
  };
  const legs = { side: 'R', c: 0, goal: 0, until: 0 };

  // ---- Living details
  const eyeRest = ['LEye', 'REye'].map((n) => { const inv = new THREE.Quaternion().setFromRotationMatrix(rest[bones.indexOf(B[n])]).invert(); return { b: B[n], q: B[n].quaternion.clone(), up: UP.clone().applyQuaternion(inv), side: X.clone().applyQuaternion(inv) }; });
  const lids = ['L', 'R'].map((s) => ({ top: B[`${s}EyeBlinkTop`], open: B[`${s}EyeBlinkTop`].position.clone(), shut: B[`${s}EyeBlinkTop`].position.clone().lerp(B[`${s}EyeBlinkBottom`].position, 0.62) }));
  const asMade = bones.map((b) => [b.quaternion.clone(), b.position.clone()]);
  sample(clip, 0); const level = new Map([B.Neck, B.Head].map((b) => [b, b.quaternion.clone()])), watch = { on: 1, free: 0.7, behind: false };
  const look = V(), ahead = V(), gaze = { yaw: 0, pitch: 0, fy: 0, fp: 0, ty: 0, tp: 0, start: 0, takes: 0 }, attention = { goal: 1, next: 6 };
  let last = null, blink = 1, glance = { yaw: 0, pitch: 0, next: 0 };
  // ---- Standing, for the mirror. The person copies the visitor's head, and their hands in VR.
  const upright = bones.map((b, i) => ({ b, q: asMade[i][0], p: asMade[i][1] }));
  const eyesAt = V(...['LEye', 'REye'].map((n) => rest[bones.indexOf(B[n])].elements).reduce((a, e) => [a[0] + e[12] / 2, a[1] + e[13] / 2, a[2] + e[14] / 2], [0, 0, 0]));
  // Feet stay where they are put. When the body has moved on, they step after it, one at a time.
  const feet = { L: { at: V(0, 0, 0), yaw: 0, t: 1 }, R: { at: V(0, 0, 0), yaw: 0, t: 1 } }, was = V(0, 0, 0), pace = V(0, 0, 0), under = [V(0, 0, 0), V(0, 0, 0)]; let stood = null;
  function step(now, size) {
    const dt = stood === null ? 1 : now - stood, here = group.position, heading = group.rotation.y, lead = V(0, 0, 0); stood = now;
    const home = (s, by) => inChair((s === 'L' ? 1 : -1) * 0.1, 0, -eyesAt.z + (s === 'L' ? 0.02 : -0.02)).add(by), gapOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    if (dt > 0.5 || here.distanceTo(was) > 0.6) { for (const s of ['L', 'R']) Object.assign(feet[s], { at: home(s, lead), yaw: heading, t: 1 }); pace.set(0, 0, 0); was.copy(here); return false; } // just arrived
    if (dt > 0) pace.lerp(tmp.copy(here).sub(was).divideScalar(dt).setY(0), 1 - Math.exp(-dt * 12)); was.copy(here);
    const speed = Math.min(pace.length(), 3), takes = clamp(0.44 - 0.09 * speed, 0.2, 0.44);
    for (const s of ['L', 'R']) { const f = feet[s]; if (f.t >= 1) continue; f.t = Math.min(1, f.t + dt / takes); const to = home(s, lead.copy(pace).multiplyScalar(takes * (1.5 - f.t))), e = ease(f.t); f.at.lerpVectors(f.from, to, e); f.at.y = Math.sin(f.t * Math.PI) * (0.035 + 0.035 * speed) * size; f.yaw = f.yaw0 + gapOf(heading, f.yaw0) * e; }
    if (feet.L.t >= 1 && feet.R.t >= 1) {
      const late = (s) => Math.hypot(feet[s].at.x - home(s, lead.set(0, 0, 0)).x, feet[s].at.z - home(s, lead).z) / (speed < 0.08 ? 0.09 : 0.13) + Math.abs(gapOf(heading, feet[s].yaw)) / 0.4, l = late('L'), r = late('R');
      if (Math.max(l, r) > 1) { const f = feet[l > r ? 'L' : 'R']; f.from = f.at.clone(); f.yaw0 = f.yaw; f.t = 0; }
    }
    return feet.L.t < 1 || feet.R.t < 1 || speed > 0.02;
  }
  const standUp = (now, { eyes, yaw, pitch, hands }) => { // group: on the floor below the visitor, turned as their body
    for (const u of upright) { u.b.quaternion.copy(u.q); u.b.position.copy(u.p); }
    const size = clamp(eyes / eyesAt.y, 1, 1.2); group.scale.setScalar(size); // as tall as the visitor; shorter ones bend their knees
    group.updateMatrixWorld(); face.setFromRotationMatrix(bare.extractRotation(group.matrixWorld)); const moving = step(now, size);
    const drop = clamp(eyes / size - eyesAt.y, -0.75, 0), bow = clamp(-drop - 0.1, 0, 0.5);
    B.Root.position.y += drop; B.Root.position.z -= eyesAt.z + bow * 0.2; mesh.updateMatrixWorld(true);
    const stand = {}; let dip = 0;
    for (const s of ['L', 'R']) { // where each ankle goes. The heel comes up as a foot is left behind, and the hips sink enough for both legs to reach
      const f = feet[s], local = group.worldToLocal(f.at.clone()), back = local.z + eyesAt.z, tip = clamp((-back - 0.1) * 2.2, 0, 0.65), to = f.at.clone(); to.y += (flat[`${s}y`] + Math.sin(tip) * 0.155) * size;
      const hip = where(B[`${s} Thigh`]), knee = where(B[`${s} Calf`]), l1 = hip.distanceTo(knee), l2 = knee.distanceTo(where(B[`${s} Foot`])), long = l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(0.31), aside = (to.x - hip.x) ** 2 + (to.z - hip.z) ** 2;
      dip = Math.max(dip, hip.y - to.y - Math.sqrt(Math.max(long - aside, 0.09))); stand[s] = { to, tip, back }; under[s === 'L' ? 0 : 1].copy(f.at);
    }
    B.Root.position.y -= dip / size; mesh.updateMatrixWorld(true);
    const breath = Math.sin(now * 1.45), sway = Math.sin(now * 0.43) * 0.008;
    turn(B.Spine, spin(X, bow * 0.5)); turn(B.Spine1, spin(X, -0.008 * breath)); turn(B.Spine2, spin(X, -0.01 * breath).multiply(spin(UP, sway)));
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1, foot = B[`${s} Foot`], knee = where(B[`${s} Calf`]);
      limb(B[`${s} Thigh`], B[`${s} Calf`], foot, stand[s].to, knee.add(tmp.set(k * 0.05, 0, 0.6).applyQuaternion(face)));
      setFacing(foot, new THREE.Quaternion().setFromAxisAngle(UP, feet[s].yaw + k * 0.14).multiply(new THREE.Quaternion().setFromAxisAngle(X, stand[s].tip)).multiply(flat[s]));
      const hand = B[`${s} Hand`], arm = B[`${s} UpperArm`], h = hands?.[s];
      const to = h ? h.at.clone() : inChair(k * (0.27 + 0.004 * breath), 0.83 + drop - dip / size, -eyesAt.z + 0.05 + clamp(stand[s === 'L' ? 'R' : 'L'].back * 0.5, -0.2, 0.2)); // arms swing with the opposite leg
      const elbow = h ? where(arm).add(tmp.set(k * 0.25, -0.45, -0.25).applyQuaternion(face)) : where(arm).add(tmp.set(k * 0.12, -0.3, -0.5).applyQuaternion(face));
      const f = h ? h.fingers : V(-k * 0.05, -1, 0.12).applyQuaternion(face), back = h ? h.back : V(k, 0, 0.25).applyQuaternion(face);
      f.normalize(); back.addScaledVector(f, -back.dot(f)).normalize();
      limb(arm, B[`${s} Forearm`], hand, to, elbow); setFacing(hand, new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(f, back, f.clone().cross(back))).multiply(palm[s]));
    }
    for (const [b, k] of [[B.Neck, 0.4], [B.Head, 0.6]]) turn(b, spin(UP, clamp(yaw, -1.2, 1.2) * k).multiply(spin(X, (pitch - bow * 0.5) * k)));
    for (const i of eyeRest) i.b.quaternion.copy(i.q);
    if (now > blink + 0.2) blink = now + 1.8 + Math.random() * 4;
    const shut = now < blink ? 0 : Math.sin(clamp((now - blink) / 0.17, 0, 1) * Math.PI);
    for (const l of lids) l.top.position.lerpVectors(l.open, l.shut, shut);
    B.Root.updateMatrixWorld(true); return moving;
  };
  return {
    group, bones: B, legs,
    get doing() { return clip.n; },
    play(name) { clip = clips.find((c) => c.n.endsWith(name)); time = 0; },
    arrive() { last = null; },
    standUp, under, mesh, looks, groups: info.groups,
    update(now, visitor, still) {
      if (last === null) { last = now; legs.c = legs.goal = 0; legs.until = now + 9 + Math.random() * 14; clip = clips.find((c) => /breathe/.test(c.n)); time = 0; fidgeted = false; }
      const dt = clamp(now - last, 0, 0.1); last = now;
      if (!still) { time += dt; if (time * 10 >= clip.f - 1) next(now); } else time = 0;
      group.updateMatrixWorld(); face.setFromRotationMatrix(group.matrixWorld);
      sample(clip, time); B.Root.position.y += who.up; B.Root.position.z += who.forward;
      const busy = /touch|scratch|thoughtful|yawn|cough|dust|nail|roll|look/.test(clip.n) && time > 0.3 && time * 10 < clip.f - 8, soon = 1 - Math.exp(-dt * 3);
      watch.on += ((attention.goal && !busy && !watch.behind ? 1 : 0) - watch.on) * soon; watch.free += ((busy ? 1 : 0.7) - watch.free) * soon;
      const own = still ? 0 : watch.free + (0.3 - watch.free) * watch.on; // how much of the recorded head movement to keep
      for (const b of [B.Neck, B.Head]) b.quaternion.slerpQuaternions(level.get(b), b.quaternion.clone(), own);
      mesh.updateMatrixWorld(true);
      clearChair();
      if (who.crosses && !still) {
        if (now > legs.until && legs.c === legs.goal) {
          if (!legs.goal && /breathe|neutral|waiting/.test(clip.n)) { legs.side = Math.random() < 0.6 ? 'R' : 'L'; legs.goal = 1; legs.until = now + 25 + Math.random() * 40; }
          else if (legs.goal) { legs.goal = 0; legs.until = now + 20 + Math.random() * 35; }
        }
        legs.c = legs.goal > legs.c ? Math.min(1, legs.c + dt / 1.7) : Math.max(0, legs.c - dt / 1.5);
        cross(legs.side, legs.c, dt);
      }
      handsOnLap(still ? 0 : dt);

      // Eye contact for a while, then a natural look elsewhere. Never while a hand is at the face.
      if (now > attention.next) { attention.goal = attention.goal ? 0 : 1; attention.next = now + (attention.goal ? 6 + Math.random() * 9 : 2 + Math.random() * 4); }
      look.copy(visitor).sub(where(B.LEye).add(where(B.REye)).multiplyScalar(0.5)).applyQuaternion(q1.copy(face).invert());
      let yaw = Math.atan2(look.x, look.z), pitch = -Math.atan2(look.y, Math.hypot(look.x, look.z)); const behind = Math.abs(yaw) > 1.8;
      yaw = clamp(yaw, -1.1, 1.1); pitch = clamp(pitch, -0.45, 0.5);
      watch.behind = behind; const on = still ? 1 : watch.on, aim = !behind && (still || (attention.goal && !busy)) ? 1 : 0;
      const ty = aim ? yaw * 0.7 : 0, tp = aim ? pitch * 0.55 : 0;
      if (Math.abs(ty - gaze.ty) + Math.abs(tp - gaze.tp) > 0.14 && now > gaze.start + gaze.takes) { gaze.fy = gaze.yaw; gaze.fp = gaze.pitch; gaze.ty = ty; gaze.tp = tp; gaze.start = now; gaze.takes = 0.55 + 0.6 * Math.abs(ty - gaze.fy); }
      const g = ease(clamp((now - gaze.start) / gaze.takes, 0, 1)); gaze.yaw = gaze.fy + (gaze.ty - gaze.fy) * g; gaze.pitch = gaze.fp + (gaze.tp - gaze.fp) * g;
      for (const [b, k] of [[B.Neck, 0.4], [B.Head, 0.6]]) turn(b, spin(UP, gaze.yaw * k).multiply(spin(X, gaze.pitch * k)));
      ahead.copy(front).applyQuaternion(facing(B.Head)).applyQuaternion(q1.copy(face).invert());
      const headYaw = Math.atan2(ahead.x, ahead.z), headPitch = -Math.asin(clamp(ahead.y, -1, 1));
      if (now > glance.next) glance = Math.random() < 0.35 ? { yaw: (Math.random() - 0.5) * 0.4, pitch: Math.random() * 0.14, next: now + 0.4 + Math.random() } : { yaw: 0, pitch: 0, next: now + 1.5 + Math.random() * 3.5 };
      const off = still ? 0 : 1, ey = clamp((yaw - headYaw) * on + glance.yaw * off, -0.42, 0.42), ep = clamp((pitch - headPitch) * on + glance.pitch * off, -0.25, 0.25);
      for (const i of eyeRest) { i.b.quaternion.copy(i.q).multiply(qa.setFromAxisAngle(i.up, ey)).multiply(qb.setFromAxisAngle(i.side, ep)); }
      if (now > blink + 0.2) blink = now + 1.8 + Math.random() * 4;
      const shut = still || now < blink ? 0 : Math.sin(clamp((now - blink) / 0.17, 0, 1) * Math.PI);
      for (const l of lids) l.top.position.lerpVectors(l.open, l.shut, shut);
      B.Head.updateMatrixWorld(true);
    },
  };
}
