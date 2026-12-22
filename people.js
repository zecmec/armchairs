// Realistic seated people. Models: Microsoft Rocketbox (MIT licence, see people/LICENSE.txt),
// made smaller for the web. Each sits facing +z in the same space as a chair.
import * as THREE from './lib/three.module.js';

export const CHARACTERS = [
  { id: 'quill', name: 'Quill', lap: 0.125, knees: 0.15, feet: 0.13 },
  { id: 'sable', name: 'Sable', lap: 0.075, knees: 0.075, feet: 0.07 },
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

function picture(url, colour) {
  return new Promise((done, fail) => new THREE.TextureLoader().load(url, (t) => {
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; done(t);
  }, undefined, () => fail(new Error(`Could not load ${url}`))));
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

export async function makePerson(who, version) {
  const at = (f) => `people/${who.id}/${f}?v=${version}`;
  const [file, body, bodyBumps, head, headBumps, hair, hairShape] = await Promise.all([
    fetch(at('body.bin')).then((r) => { if (!r.ok) throw new Error('Character file missing'); return r.arrayBuffer(); }),
    picture(at('body.jpg'), true), picture(at('body-bumps.jpg')), picture(at('head.jpg'), true), picture(at('head-bumps.jpg')), picture(at('hair.jpg'), true), picture(at('hair-shape.jpg'))]);
  const size = new DataView(file).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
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
    opacity: settle(new THREE.MeshStandardMaterial({ map: hair, alphaMap: hairShape, roughness: 0.62, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true }), 0.4),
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

  // ---- Sitting down. Everything here is in the chair's space, before the group is moved.
  const where = (b) => b.getWorldPosition(V()), facing = (b) => b.getWorldQuaternion(new THREE.Quaternion());
  const setFacing = (b, q) => { b.quaternion.copy(facing(b.parent).invert().multiply(q)); b.updateMatrixWorld(true); };
  const turn = (b, by) => setFacing(b, by.clone().multiply(facing(b)));
  const point = (b, child, to) => turn(b, q1.setFromUnitVectors(where(child).sub(where(b)).normalize(), to.clone().sub(where(b)).normalize()));
  const reach = (a, b, c, to, pole) => { // shoulder-elbow-hand, or hip-knee-foot
    const A = where(a), l1 = A.distanceTo(where(b)), l2 = where(b).distanceTo(where(c)), d = to.clone().sub(A), D = clamp(d.length(), 0.05, (l1 + l2) * 0.999); d.normalize();
    const along = (l1 * l1 - l2 * l2 + D * D) / (2 * D), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    point(a, b, A.clone().addScaledVector(d, along).addScaledVector(side, out)); point(b, c, to);
  };
  const X = V(1), tilt = (b, a) => turn(b, new THREE.Quaternion().setFromAxisAngle(X, a));
  const flat = {}; for (const s of ['L', 'R']) for (const n of ['Foot', 'Toe0']) flat[s + n] = facing(B[`${s} ${n}`]);
  const hips = B.Pelvis, root = info.bones.findIndex((b) => b.p < 0);
  tilt(bones[root], -0.31);
  const from = where(hips); bones[root].position.add(V(0, 0.553, 0.02).sub(from)); mesh.updateMatrixWorld(true);
  tilt(B.Spine, 0.05); tilt(B.Spine1, 0.07); tilt(B.Neck, 0.12); tilt(B.Head, 0.06);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1, foot = B[`${s} Foot`], hand = B[`${s} Hand`], ankle = rest[bones.indexOf(foot)].elements[13];
    reach(B[`${s} Thigh`], B[`${s} Calf`], foot, V(k * who.feet, ankle + 0.004, 0.45), V(k * (who.knees - who.feet) * 1.2, 1, 0.8));
    setFacing(foot, new THREE.Quaternion().setFromAxisAngle(V(0, 1), k * 0.1).multiply(flat[s + 'Foot'])); setFacing(B[`${s} Toe0`], new THREE.Quaternion().setFromAxisAngle(V(0, 1), k * 0.1).multiply(flat[s + 'Toe0']));
    reach(B[`${s} UpperArm`], B[`${s} Forearm`], hand, V(k * who.lap, 0.655, 0.2), V(k * 0.9, -0.5, -0.6));
    // Palm down on the thigh. The forearm takes half of the twist, as a real one does.
    const basis = (f, across) => { f.normalize(); const n = f.clone().cross(across).normalize(); return new THREE.Quaternion().setFromRotationMatrix(m1.makeBasis(f, n, f.clone().cross(n))); };
    const now = basis(where(B[`${s} Finger2`]).sub(where(hand)), where(B[`${s} Finger1`]).sub(where(B[`${s} Finger4`])));
    const want = basis(V(-k * 0.12, -0.2, 1), V(-k, -0.12 , 0));
    const change = want.multiply(now.invert()), goal = change.clone().multiply(facing(hand));
    const axis = where(hand).sub(where(B[`${s} Forearm`])).normalize(), t = V(change.x, change.y, change.z).dot(axis);
    let twist = 2 * Math.atan2(t, change.w); if (twist > Math.PI) twist -= 2 * Math.PI; if (twist < -Math.PI) twist += 2 * Math.PI;
    turn(B[`${s} Forearm`], new THREE.Quaternion().setFromAxisAngle(axis, twist * 0.55)); setFacing(hand, goal);
  }

  // ---- Living details
  const start = new Map(); for (const n of ['Neck', 'Head', 'Spine1', 'Spine2', 'LEye', 'REye']) start.set(n, { q: B[n].quaternion.clone(), up: V(0, 1).applyQuaternion(facing(B[n]).invert()), side: X.clone().applyQuaternion(facing(B[n]).invert()) });
  const pose = (n, yaw, pitch) => { const s = start.get(n); B[n].quaternion.copy(s.q).multiply(q1.setFromAxisAngle(s.up, yaw)).multiply(q2.setFromAxisAngle(s.side, pitch)); };
  const lids = ['L', 'R'].map((s) => ({ top: B[`${s}EyeBlinkTop`], open: B[`${s}EyeBlinkTop`].position.clone(), shut: B[`${s}EyeBlinkTop`].position.clone().lerp(B[`${s}EyeBlinkBottom`].position, 0.62) }));
  const look = V(), eyes = where(B.LEye).add(where(B.REye)).multiplyScalar(0.5), gaze = { yaw: 0, pitch: 0 };
  let last = 0, blink = 1, glance = { yaw: 0, pitch: 0, next: 0 };
  return {
    group, bones: B,
    update(now, visitor, still) {
      const dt = clamp(now - last, 0, 0.1); last = now;
      look.copy(visitor); group.worldToLocal(look).sub(eyes);
      let yaw = Math.atan2(look.x, look.z), pitch = -Math.atan2(look.y, Math.hypot(look.x, look.z));
      if (Math.abs(yaw) > 1.7) yaw = pitch = 0; // behind: face forward again
      if (now > glance.next) glance = Math.random() < 0.3 ? { yaw: (Math.random() - 0.5) * 0.35, pitch: Math.random() * 0.12, next: now + 0.5 + Math.random() } : { yaw: 0, pitch: 0, next: now + 2 + Math.random() * 4 };
      if (still) glance.yaw = glance.pitch = 0;
      yaw = clamp(yaw, -1.05, 1.05); pitch = clamp(pitch, -0.4, 0.5);
      const e = 1 - Math.exp(-dt * 2.6), sway = still ? 0 : 1;
      gaze.yaw += (yaw * 0.8 - gaze.yaw) * e; gaze.pitch += (pitch * 0.7 - gaze.pitch) * e;
      const breath = sway * Math.sin(now * 1.45);
      pose('Spine1', gaze.yaw * 0.06, -0.006 * breath); pose('Spine2', gaze.yaw * 0.08, -0.009 * breath);
      pose('Neck', gaze.yaw * 0.36, gaze.pitch * 0.4 + 0.006 * breath + sway * 0.012 * Math.sin(now * 0.37));
      pose('Head', gaze.yaw * 0.5 + sway * 0.02 * Math.sin(now * 0.51), gaze.pitch * 0.6 + 0.009 * breath);
      for (const n of ['LEye', 'REye']) pose(n, clamp(yaw - gaze.yaw + glance.yaw, -0.42, 0.42), clamp(pitch - gaze.pitch + glance.pitch, -0.25, 0.25));
      if (now > blink + 0.2) blink = now + 1.8 + Math.random() * 4;
      const shut = still || now < blink ? 0 : Math.sin(clamp((now - blink) / 0.17, 0, 1) * Math.PI);
      for (const l of lids) l.top.position.lerpVectors(l.open, l.shut, shut);
    },
  };
}
