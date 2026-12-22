// Two leather armchairs in an endless white space.
// Everything runs inside the visitor's browser; nothing is sent anywhere.
import * as THREE from './lib/three.module.js';
import { buildChair, bakeAmbient, bakeLamp, leatherGrain, zebraStripes, hideHair } from './chair.js';
import { makeTelevision, KEYS as REMOTE_KEYS } from './tv.js';
import { makeHands } from './hands.js';
import { CHARACTERS, makePerson } from './people.js';
import { LAMP, lampDirections, buildRoom, paintShadows, studioReflections } from './room.js';

const STANDING_EYES = 1.62, SEATED_EYES = 1.17;
const SEATED_HEAD_Z = -0.02;          // head position, measured along the chair
const UP = new THREE.Vector3(0, 1, 0);
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('message').textContent = 'This browser could not start 3D graphics. Please try an up-to-date Chrome, Safari or Firefox.';
  throw e;
}
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.xr.enabled = true;
renderer.xr.setFoveation(1);          // draw the edges of vision more cheaply in VR

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
const rig = new THREE.Group();        // the visitor: moves the head and hands together
rig.add(camera);
scene.add(rig);

// ---------- Chairs ----------
const lamp = new THREE.DirectionalLight(0xfff6ea, 2.1);
lamp.position.copy(LAMP).multiplyScalar(10);
scene.add(lamp);
scene.environment = studioReflections(renderer);
scene.environmentIntensity = 0.88;

const grain = leatherGrain();
const style = { value: 0 };           // 0 = old red leather, 1 = zebra hide
const stripes = { value: zebraStripes() };
const fur = { value: hideHair() };
function shaded(settings, isLeather = false) {
  const m = new THREE.MeshStandardMaterial(settings);
  m.onBeforeCompile = (s) => {
    s.uniforms.zebra = style; s.uniforms.stripes = stripes; s.uniforms.fur = fur;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake; attribute vec2 hide; varying vec4 vBake; varying vec2 vHide;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBake = bake;
        vHide = hide;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBake; varying vec2 vHide; uniform float zebra; uniform sampler2D stripes, fur;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vBake.x;
        reflectedLight.indirectSpecular *= vBake.x * vBake.x;
        reflectedLight.directDiffuse *= vBake.y;
        reflectedLight.directSpecular *= vBake.y;`);
    if (isLeather) s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `
        float fade = texture2D(normalMap, vNormalMapUv * 0.43 + 0.17).a;
        float rubbed = smoothstep(0.42, 0.95, vBake.w * 0.8 + (fade - 0.45) * 0.9);
        vec3 red = diffuseColor.rgb * mix(0.45, 1.5, fade);
        red = mix(red, vec3(0.30, 0.085, 0.05), rubbed * 0.6) * mix(0.4, 1.0, vBake.z);
        vec2 hairs = texture2D(fur, vHide * 8.0).rg;
        float field = texture2D(stripes, vHide).r - 0.5 + (hairs.r - 0.5) * 0.2 + (hairs.g - 0.5) * 0.08;
        float soft = max(fwidth(field) * 0.7, 0.05), pale = smoothstep(-soft, soft, field);
        vec3 dark = mix(vec3(0.010, 0.007, 0.006), vec3(0.060, 0.034, 0.022), hairs.r * hairs.r);
        vec3 light = mix(vec3(0.50, 0.40, 0.28), vec3(0.80, 0.735, 0.62), smoothstep(0.15, 0.7, hairs.r * 0.7 + hairs.g * 0.4));
        light = mix(light, light * vec3(0.80, 0.66, 0.50), smoothstep(0.24, 0.36, field) * 0.55); // faint brown "shadow stripes"
        vec3 hide = mix(dark, light, pale) * mix(0.8, 1.1, fade);
        diffuseColor.rgb = mix(red, hide * mix(0.55, 1.0, vBake.z), zebra);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + 0.2 * (0.5 - fade) + 0.14 * rubbed, 0.25, 1.0); roughnessFactor = mix(roughnessFactor, 1.0, zebra);')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale * (1.0 - 0.9 * zebra);
        mapN.xy += zebra * vec2(hairs.r - 0.5, hairs.g - 0.5) * vec2(0.55, 0.5);
        normal = normalize(tbn * mapN);`)
      .replace('reflectedLight.directSpecular *= vBake.y;', `reflectedLight.directSpecular *= vBake.y;
        // Hide has almost no shine, only a soft velvety glow where it curves away.
        float shine = mix(1.0, 0.1, zebra);
        reflectedLight.directSpecular *= shine; reflectedLight.indirectSpecular *= shine;
        float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
        reflectedLight.indirectDiffuse += zebra * edge * vBake.x * (0.35 * diffuseColor.rgb + vec3(0.035, 0.030, 0.025));`);
  };
  m.customProgramCacheKey = () => (isLeather ? 'leather' : 'baked');
  return m;
}
const wood = shaded({ color: 0x1d0f0a, roughness: 0.4 });
const brass = shaded({ color: 0x8a6a3c, roughness: 0.42, metalness: 1 });
const shapes = buildChair();
const ambient = shapes.map(bakeAmbient);

const chairs = [-1, 1].map((side) => {
  const group = new THREE.Group();
  group.position.set(side * 1.15, 0, 0);
  group.rotation.y = -side * Math.PI / 2; // face the middle
  scene.add(group);
  const leather = shaded({ color: 0x4e0d0f, roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) }, true);
  leather.emissive.set(0x7a1a1a); leather.emissiveIntensity = 0;
  const localLamp = lampDirections(24).map((d) => d.applyAxisAngle(UP, -group.rotation.y).toArray());
  shapes.forEach((shape, i) => {
    const geo = new THREE.BufferGeometry(); // shares the shape, has its own shading
    for (const k of ['position', 'normal', 'uv', 'hide']) geo.setAttribute(k, shape.attributes[k]);
    geo.setIndex(shape.index);
    const lit = bakeLamp(shape, localLamp), { cav, wear } = shape.userData, bake = new Float32Array(lit.length * 4);
    lit.forEach((v, j) => { bake.set([ambient[i][j], v, cav[j], wear[j]], j * 4); });
    geo.setAttribute('bake', new THREE.BufferAttribute(bake, 4));
    group.add(new THREE.Mesh(geo, [leather, wood, brass][i]));
  });
  group.updateMatrixWorld(true);
  return { group, leather, side, inverse: group.matrixWorld.clone().invert(), yaw: side * Math.PI / 2, head: new THREE.Vector3(side * (1.15 - SEATED_HEAD_Z), 0, 0) };
});
const BOX = new THREE.Box3(new THREE.Vector3(-0.47, 0, -0.52), new THREE.Vector3(0.47, 1.14, 0.42));

// ---------- Television ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const tv = makeTelevision(shaded, lampDirections(24), calm.matches);
scene.add(tv.group, tv.remote);
tv.group.updateMatrixWorld(true);
const tvInverse = tv.group.matrixWorld.clone().invert();
// The remote waits on the arm of the right-hand chair.
const remoteHome = new THREE.Vector3(1.05, 0.704, 0.392), remoteTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.62, 0));
tv.remote.position.copy(remoteHome); tv.remote.quaternion.copy(remoteTurn);

const followVisitor = buildRoom(scene, paintShadows(renderer, [...chairs.flatMap((c) => c.group.children), ...tv.solid]));

// ---------- Marker on the floor ----------
const markerPaint = new THREE.MeshBasicMaterial({ color: 0x7a1a1e, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
const marker = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.2, 40).rotateX(-Math.PI / 2), markerPaint);
const markerDot = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), markerPaint);
marker.add(markerDot); marker.renderOrder = 5; markerDot.renderOrder = 5; marker.visible = false;
scene.add(marker);

let glowing = null;
function highlight(chair) {
  if (chair === glowing) return;
  if (glowing) glowing.leather.emissiveIntensity = 0;
  if (chair) chair.leather.emissiveIntensity = 0.22;
  glowing = chair;
  wake();
}

// Keep people from standing inside a chair.
function pushOut(p) {
  for (const { group, R } of [...chairs.map((c) => ({ group: c.group, R: 0.72 })), { group: tv.group, R: 0.62 }]) {
    const dx = p.x - group.position.x, dz = p.z - group.position.z, d = Math.hypot(dx, dz);
    if (d < R) {
      if (d < 1e-3) p.z += R;
      else { p.x += dx / d * (R - d); p.z += dz / d * (R - d); }
    }
  }
  return p;
}

// ---------- Changing the leather ----------
let zebraOn = false;
function switchLeather() {
  zebraOn = !zebraOn;
  $('leather').textContent = zebraOn ? 'Red leather' : 'Zebra hide';
  wake(900);
}
const redGlow = new THREE.Color(0x7a1a1a), hideGlow = new THREE.Color(0x4a443c);
function blendLeather(dt) {
  const goal = zebraOn ? 1 : 0, d = goal - style.value;
  if (d) {
    style.value = Math.abs(d) < 0.01 ? goal : style.value + Math.sign(d) * Math.min(Math.abs(d), dt * 2.2);
    for (const c of chairs) c.leather.emissive.lerpColors(redGlow, hideGlow, style.value);
  }
}
$('leather').onclick = switchLeather;

// ---------- Television sound ----------
async function switchSound() {
  const on = await tv.setSound(!tv.playing);
  $('sound').textContent = on ? 'Mute TV' : 'TV sound on';
  wake();
}
$('sound').onclick = switchSound;
document.addEventListener('visibilitychange', () => { // hush when the page is put away
  if (document.hidden && !inVR() && tv.playing) switchSound();
});

// ---------- Characters ----------
// Each character has a favourite chair, and moves to the other one if you take it.
const CHOICES = [{ label: 'none', who: [] }, ...CHARACTERS.map((c) => ({ label: c.name, who: [c] })), { label: 'both', who: CHARACTERS }];
let chosen = 0, people = [];
const made = new Map(), visitor = new THREE.Vector3();
function seatPeople() {
  const free = chairs.filter((c) => c !== seat);
  people.forEach((p, i) => {
    const c = people.length > 1 ? chairs[i] : free[0];
    p.group.visible = c !== seat; // your own chair is yours
    p.group.position.copy(c.group.position); p.group.quaternion.copy(c.group.quaternion); p.group.updateMatrixWorld(true);
  });
}
const updatePeople = (now, eyes) => { for (const p of people) if (p.group.visible) p.update(now, eyes, calm.matches); };
async function nextCharacter() {
  chosen = (chosen + 1) % CHOICES.length;
  const choice = CHOICES[chosen], button = $('character');
  button.textContent = `Character: ${choice.label}`;
  try {
    const ready = await Promise.all(choice.who.map((w) => {
      if (!made.has(w.id)) made.set(w.id, makePerson(w, document.documentElement.dataset.version));
      return made.get(w.id);
    }));
    if (CHOICES[chosen] !== choice) return; // the button was pressed again meanwhile
    for (const p of people) scene.remove(p.group);
    people = ready;
    for (const p of people) { p.arrive(); scene.add(p.group); }
    seatPeople(); wake(600);
  } catch (e) {
    console.warn(e); for (const w of choice.who) made.delete(w.id);
    $('hint').textContent = 'That character could not be loaded. Please check the connection and try again.';
  }
}
$('character').onclick = nextCharacter;

// ---------- The manifesto ----------
// We link to it and never copy it. Nothing contacts the other site until someone chooses the link.
const sign = (() => {
  const c = document.createElement('canvas'); c.width = 768; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#f4efe3'; g.fillRect(0, 0, 768, 320); g.strokeStyle = '#4e0d0f'; g.lineWidth = 10; g.strokeRect(16, 16, 736, 288);
  g.fillStyle = '#4e0d0f'; g.textAlign = 'center';
  g.font = '600 62px Georgia, serif'; g.fillText('Read the manifesto', 384, 145, 690);
  g.font = '400 38px Georgia, serif'; g.fillText('opens on another website', 384, 222, 690);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.121, 0.006), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 4 ? { map: t, roughness: 0.9 } : { color: 0xd8cfbd, roughness: 0.9 })));
  card.position.set(0, tv.box.max.y + 0.055, -1.2); card.rotation.x = -0.2; scene.add(card);
  return { card, box: new THREE.Box3(new THREE.Vector3(-0.17, tv.box.max.y - 0.005, -1.38), new THREE.Vector3(0.17, tv.box.max.y + 0.15, -1.08)) };
})();
function readManifesto() {
  if (session) { // a headset cannot show another website inside the room, so step out first
    session.addEventListener('end', () => setTimeout(() => { $('hint').textContent = 'Choose “Read A Cypherpunk’s Manifesto” below, then Enter VR to come back.'; $('read').focus(); }, 80), { once: true });
    session.end();
  } else window.open($('read').href, '_blank', 'noopener,noreferrer');
}

// ---------- Mouse, touch and keyboard ----------
const me = { x: 0, z: 3.6, eyes: STANDING_EYES, yaw: 0, pitch: -0.16 };
let seat = null, glide = null, awakeUntil = 0, owed = 0;
// Keep drawing for a moment, and always at least a few pictures however slow the device.
const wake = (ms = 250) => { owed = 4; awakeUntil = Math.max(awakeUntil, performance.now() + ms); };
const inVR = () => renderer.xr.isPresenting;
const touchScreen = matchMedia('(pointer: coarse)').matches;

function glideTo(to) {
  const from = { ...me };
  if (to.yaw !== undefined) to.yaw = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const far = Math.hypot((to.x ?? me.x) - me.x, (to.z ?? me.z) - me.z);
  glide = { from, to, start: performance.now(), time: calm.matches ? 1 : clamp(500 + far * 220, 600, 1500) };
  wake(glide.time + 250);
}
function sit(chair) {
  seat = chair; highlight(null); marker.visible = false;
  seatPeople();
  glideTo({ x: chair.head.x, z: chair.head.z, eyes: SEATED_EYES, yaw: chair.yaw, pitch: -0.1 });
  showButtons();
}
function walkTo(p) {
  seat = null;
  const t = pushOut(new THREE.Vector3(p.x, 0, p.z));
  glideTo({ x: t.x, z: t.z, eyes: STANDING_EYES });
  showButtons();
}
const inFrontOf = (c) => new THREE.Vector3(c.side * 0.38, 0, 0.35);
function standUp() { if (seat) walkTo(inFrontOf(seat)); }
function showButtons() {
  $('stand').hidden = !seat;
  $('hint').textContent = seat
    ? 'Drag to look around. ' + (touchScreen ? 'Tap' : 'Click') + ' the other chair or the floor to move.'
    : touchScreen ? 'Drag to look around. Tap the floor to walk there, or tap a chair to sit in it.'
      : 'Drag to look around. Click the floor to walk there, or click a chair to sit in it.';
}

const caster = new THREE.Raycaster(), localRay = new THREE.Ray(), hit = new THREE.Vector3();
const ground = new THREE.Plane(UP, 0);
function pick(e) {
  const r = canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  caster.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  let best = null, near = Infinity;
  for (const c of chairs) {
    if (c === seat) continue;
    localRay.copy(caster.ray).applyMatrix4(c.inverse);
    if (!localRay.intersectBox(BOX, hit)) continue;
    const d = hit.distanceTo(localRay.origin);
    if (d < near) { near = d; best = { chair: c }; }
  }
  localRay.copy(caster.ray).applyMatrix4(tvInverse);
  if (localRay.intersectBox(tv.box, hit) && hit.distanceTo(localRay.origin) < near) { near = hit.distanceTo(localRay.origin); best = { tv: true }; }
  if (caster.ray.intersectBox(sign.box, hit) && hit.distanceTo(caster.ray.origin) < near + 0.3) best = { read: true };
  if (caster.ray.distanceToPoint(tv.remote.position) < 0.07 && tv.remote.position.distanceTo(caster.ray.origin) < near + 0.6) best = { tv: true, remote: true };
  if (best) return best;
  if (caster.ray.intersectPlane(ground, hit) && hit.distanceTo(caster.ray.origin) < 25) return { floor: hit.clone() };
  return null;
}
function hover(e) {
  const p = pick(e);
  highlight(p?.chair ?? null);
  tv.pointAt(p?.tv && !p.remote); tv.glow(p?.remote ? 0.5 : 0);
  canvas.classList.toggle('over-chair', !!(p?.chair || p?.tv || p?.read));
  marker.visible = !!p?.floor;
  if (p?.floor) marker.position.copy(pushOut(p.floor)).setY(0.004);
  wake();
}
function step(forward, sideways) {
  if (seat) { if (Math.abs(forward) + Math.abs(sideways) > 0.02) standUp(); return; }
  if (glide) return;
  const s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  const p = pushOut(new THREE.Vector3(me.x - s * forward + c * sideways, 0, me.z - c * forward - s * sideways));
  me.x = p.x; me.z = p.z;
  wake();
}

const fingers = new Map();
let travelled = 0, pinch = 0, multi = false;
const spreadOf = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointerdown', (e) => {
  if (inVR() || (e.pointerType === 'mouse' && e.button !== 0)) return;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  if (!fingers.size) { travelled = 0; multi = false; }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 2) { multi = true; pinch = spreadOf(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (inVR()) return;
  const f = fingers.get(e.pointerId);
  if (!f) { if (e.pointerType === 'mouse' && !glide) hover(e); return; }
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 2) { const now = spreadOf(); step((now - pinch) * 0.008, 0); pinch = now; return; }
  travelled += Math.abs(dx) + Math.abs(dy);
  if (travelled < 7 || multi) return;
  canvas.classList.add('dragging');
  marker.visible = false; highlight(null);
  if (glide) { delete glide.to.yaw; delete glide.to.pitch; }
  const turn = camera.fov * Math.PI / 180 / canvas.clientHeight * 1.25;
  me.yaw += dx * turn;
  me.pitch = clamp(me.pitch + dy * turn, -1.45, 1.45);
  wake();
});
const lift = (e) => {
  if (!fingers.delete(e.pointerId)) return;
  if (!fingers.size) canvas.classList.remove('dragging');
  if (e.type !== 'pointerup' || travelled >= 7 || multi || inVR()) return;
  const p = pick(e);
  if (p?.read) readManifesto(); else if (p?.tv) switchSound(); else if (p?.chair) sit(p.chair); else if (p?.floor) walkTo(p.floor);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { marker.visible = false; highlight(null); tv.pointAt(false); tv.glow(0); wake(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!inVR()) step(clamp(-e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * 0.003, 0);
}, { passive: false });

const held = new Set();
const KEYS = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };
addEventListener('keydown', (e) => {
  if (inVR() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.code]) { held.add(e.code); wake(); e.preventDefault(); }
  if (e.code === 'Digit1') sit(chairs[0]);
  if (e.code === 'Digit2') sit(chairs[1]);
  if (e.code === 'KeyZ' && !e.repeat) switchLeather();
  if (e.code === 'KeyC' && !e.repeat) nextCharacter();
  if (e.code === 'KeyM' && !e.repeat) switchSound();
  if (e.code === 'Escape') standUp();
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
$('stand').onclick = standUp;

function resize() {
  if (inVR()) return;
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Tall phone screens get a taller view so both chairs still fit.
  camera.fov = clamp(2 * Math.atan(Math.tan(0.56) / camera.aspect) * 180 / Math.PI, 48, 80);
  camera.near = 0.05; camera.far = 500; camera.zoom = 1;
  camera.updateProjectionMatrix();
  wake();
}
addEventListener("resize", resize);
addEventListener("pageshow", () => wake());
document.addEventListener("visibilitychange", () => wake());
// If the device drops the 3D picture (after a long sleep, say), start afresh.
canvas.addEventListener("webglcontextrestored", () => location.reload());

let drawn = 0;
const ears = new THREE.Vector3(), earsTurn = new THREE.Quaternion();
function screenFrame(now, dt) {
  if (held.size) {
    let f = 0, s = 0;
    for (const k of held) { f += KEYS[k][0]; s += KEYS[k][1]; }
    const l = Math.hypot(f, s) || 1;
    step(f / l * dt * 1.8, s / l * dt * 1.8); wake();
  }
  if (glide) {
    const t = clamp((now - glide.start) / glide.time, 0, 1), k = t * t * (3 - 2 * t);
    for (const key in glide.to) me[key] = glide.from[key] + (glide.to[key] - glide.from[key]) * k;
    if (t === 1) { glide = null; seatPeople(); }
  }
  rig.position.set(me.x, 0, me.z); rig.rotation.y = 0;
  camera.position.set(0, me.eyes, 0); camera.rotation.set(me.pitch, me.yaw, 0);
  followVisitor(me.x, me.z);
  // Full speed while moving; otherwise about 30 pictures a second, enough for the television.
  if (now < awakeUntil || owed > 0 || now - drawn > 31) {
    owed--; drawn = now;
    tv.update(now / 1000);
    updatePeople(now / 1000, camera.getWorldPosition(visitor));
    renderer.render(scene, camera);
    tv.speaker.listen(camera.getWorldPosition(ears), camera.getWorldQuaternion(earsTurn));
  }
}

// ---------- VR ----------
const head = { x: 0, y: 0, z: 0, yaw: 0, ready: false };
let pending = null;    // where to put the visitor as soon as we know where their head is
let oddHeight = 0, resetSpace = null;

// White blink that hides each jump, which is gentler on the stomach.
const blink = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf3f2f0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
blink.renderOrder = 100; blink.visible = false; blink.frustumCulled = false;
scene.add(blink);
let jump = null;

const DOTS = 26;
const arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7a1a1e, toneMapped: false }), DOTS);
arc.frustumCulled = false; arc.visible = false;
scene.add(arc);

const bodies = makeHands(); // right, left
const hands = [0, 1].map((i) => {
  const aim = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i);
  const holder = new THREE.Group(); holder.visible = false; // sits in the palm, pointing where the controller points
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0022, 0.35, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.24), new THREE.MeshBasicMaterial({ color: 0x7a1a1e, transparent: true, opacity: 0.45, toneMapped: false }));
  aim.add(ray);
  rig.add(aim, grip, holder);
  const h = { aim, grip, ray, holder, body: null, source: null, trigger: false, stick: false, turned: false, home: false, swap: false, remote: false, volume: false };
  aim.addEventListener('connected', (e) => { h.source = e.data;
    if (h.body) holder.remove(h.body.group);
    h.body = e.data.hand ? null : bodies[e.data.handedness === 'left' ? 1 : 0]; // bare-hand tracking has no controller to follow
    if (h.body) holder.add(h.body.group);
  });
  aim.addEventListener('disconnected', () => { if (h.remote) putBack(h); h.source = null; h.trigger = h.stick = false; });
  aim.addEventListener('selectstart', () => { if (h.remote || (h.source?.hand && canReach(h))) switchSound(); else h.trigger = true; });
  aim.addEventListener('squeezestart', () => { if (canReach(h)) pickUp(h); });
  aim.addEventListener('squeezeend', () => { if (h.remote) putBack(h); });
  aim.addEventListener('selectend', () => { if (h.trigger && aiming === h) land(); h.trigger = false; });
  return h;
});
let aiming = null, target = null;

// ---------- Remote control in VR ----------
const reach = new THREE.Vector3(), point = new THREE.Vector3(), turn = new THREE.Quaternion();
let flying = null;
// Close enough to grab, or pointed at from anywhere nearby.
function canReach(h) {
  if (hands.some((o) => o.remote)) return false;
  h.aim.getWorldPosition(reach);
  point.copy(tv.remote.position).sub(reach);
  const far = point.length();
  if (far < 0.28) return true;
  reach.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(turn));
  return far < 4 && point.normalize().dot(reach) > 0.985;
}
function pickUp(h) {
  h.remote = true; h.stick = h.trigger = false; flying = null; tv.glow(0);
  h.holder.add(tv.remote);
  tv.remote.position.set(0, 0, 0); tv.remote.quaternion.identity();
}
function putBack(h) {
  h.remote = false; tv.pressKey(-1, 0);
  scene.attach(tv.remote);
  flying = { from: tv.remote.position.clone(), turn: tv.remote.quaternion.clone(), start: performance.now() };
}
function flyHome(now) {
  if (!flying) return;
  const t = clamp((now - flying.start) / 450, 0, 1), k = t * t * (3 - 2 * t);
  tv.remote.position.lerpVectors(flying.from, remoteHome, k); tv.remote.position.y += 0.15 * Math.sin(Math.PI * k);
  tv.remote.quaternion.slerpQuaternions(flying.turn, remoteTurn, k);
  if (t === 1) flying = null;
}

// Moves each hand with its controller, and its fingers with the buttons.
function moveHands(dt) {
  for (const h of hands) {
    h.holder.visible = !!h.source && h.grip.visible;
    if (!h.source) continue;
    h.holder.position.copy(h.grip.position); h.holder.quaternion.copy(h.aim.quaternion);
    if (!h.body) continue;
    const pad = h.source.gamepad, b = pad?.buttons ?? [], x = pad?.axes[2] ?? 0, y = pad?.axes[3] ?? 0;
    const trigger = b[0]?.value ?? 0, squeeze = b[1]?.value ?? 0;
    let key = -1;
    if (h.remote) {
      if (Math.abs(y) > 0.25 && Math.abs(y) > Math.abs(x)) key = y < 0 ? REMOTE_KEYS.louder : REMOTE_KEYS.quieter;
      else if (trigger > 0.35) key = REMOTE_KEYS.mute;
      else if (b[4]?.pressed) key = REMOTE_KEYS.chairs;
    }
    const thumbDown = !!(b[3]?.touched || b[4]?.touched || b[5]?.touched || b[3]?.pressed || b[4]?.pressed || b[5]?.pressed || Math.hypot(x, y) > 0.2);
    const now = h.body.update(dt, { hold: h.remote, trigger, squeeze, key, thumbDown });
    if (h.remote) tv.pressKey(now.key, now.press);
  }
}

// A short written welcome, shown until the first jump.
const card = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 620;
  const g = c.getContext('2d');
  g.fillStyle = '#5a4a48'; g.textAlign = 'center'; g.font = '600 46px system-ui, sans-serif';
  ['Hold the trigger and point at the floor or a chair.', 'Let go to move there, or to sit down.', 'Push a thumbstick left or right to turn.', 'Press A or X to switch the chairs.', 'Squeeze the grip to hold the TV remote.', 'Trigger for sound, thumbstick for volume.'].forEach((t, i) => g.fillText(t, 512, 85 + i * 80, 1000));
  g.font = "500 34px system-ui, sans-serif"; g.fillText(`Version ${document.documentElement.dataset.version}`, 512, 575);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.787), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.visible = false; m.renderOrder = 6; scene.add(m);
  return m;
})();

// Puts the visitor's real head at a spot. Omit `yaw` to keep their direction;
// give `eyes` to set eye height (sitting), or leave it out to stand on the floor.
function place({ x, z, yaw, eyes }) {
  if (yaw !== undefined) rig.rotation.y = yaw - head.yaw;
  const s = Math.sin(rig.rotation.y), c = Math.cos(rig.rotation.y);
  rig.position.set(x - (c * head.x + s * head.z), eyes === undefined ? 0 : eyes - head.y, z - (c * head.z - s * head.x));
  rig.updateMatrixWorld(true);
  oddHeight = 0;
}
const headWorld = (v) => v.set(head.x, head.y, head.z).applyMatrix4(rig.matrixWorld);
const seatSpot = (c) => ({ x: c.head.x, z: c.head.z, yaw: c.yaw, eyes: SEATED_EYES });
function jumpTo(spot, chair) {
  jump = { spot, chair, start: performance.now(), moved: false };
  card.visible = false;
}
function land() {
  if (!target || jump) return;
  if (target.read) { readManifesto(); return; }
  if (target.tv) { switchSound(); return; }
  if (target.chair) jumpTo(seatSpot(target.chair), target.chair);
  else jumpTo({ x: target.floor.x, z: target.floor.z }, null);
}

const from = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3(), local = new THREE.Vector3(), quat = new THREE.Quaternion();
const dot = new THREE.Matrix4(), path = [];
function aimArc(h) {
  h.aim.getWorldPosition(from);
  dir.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(quat)).multiplyScalar(6.2);
  target = null; path.length = 0;
  const STEP = 0.02;
  for (let i = 0; i < 110 && !target; i++) {
    const t = i * STEP;
    at.copy(from).addScaledVector(dir, t); at.y -= 4.9 * t * t;
    path.push(at.x, at.y, at.z);
    for (const c of chairs) if (c !== seat && BOX.containsPoint(local.copy(at).applyMatrix4(c.inverse))) target = { chair: c };
    if (!target && sign.box.containsPoint(at)) target = { read: true };
    if (!target && tv.box.containsPoint(local.copy(at).applyMatrix4(tvInverse))) target = { tv: true };
    if (!target && at.y <= 0) target = { floor: pushOut(at.clone().setY(0)) };
  }
  const n = path.length / 3;
  for (let i = 0; i < DOTS; i++) {
    const f = (i + 1) / DOTS * (n - 1), a = Math.floor(f), b = Math.min(n - 1, a + 1), k = f - a;
    dot.makeTranslation(path[a * 3] + (path[b * 3] - path[a * 3]) * k, path[a * 3 + 1] + (path[b * 3 + 1] - path[a * 3 + 1]) * k, path[a * 3 + 2] + (path[b * 3 + 2] - path[a * 3 + 2]) * k);
    arc.setMatrixAt(i, dot);
  }
  arc.instanceMatrix.needsUpdate = true;
  arc.visible = true;
  tv.pointAt(!!target?.tv);
  highlight(target?.chair ?? null);
  marker.visible = !!target?.floor;
  if (target?.floor) marker.position.copy(target.floor).setY(0.004);
}

const euler = new THREE.Euler(), headTurn = new THREE.Quaternion();
function readHead(frame) {
  const pose = frame?.getViewerPose(renderer.xr.getReferenceSpace());
  if (!pose) return;
  const { position: p, orientation: o } = pose.transform;
  head.x = p.x; head.y = p.y; head.z = p.z;
  quat.set(o.x, o.y, o.z, o.w);
  headTurn.copy(quat);
  head.yaw = euler.setFromQuaternion(quat, 'YXZ').y;
  head.ready = true;
}

function vrFrame(now, dt, frame) {
  readHead(frame);
  if (head.ready && pending) {
    place(pending);
    if (pending.welcome) {
      card.position.set(pending.x - Math.sin(pending.yaw) * 1.7, seat ? 1.62 : 1.7, pending.z - Math.cos(pending.yaw) * 1.7);
      card.rotation.y = pending.yaw;
      card.visible = true;
    }
    pending = null;
  }

  for (const h of hands) {
    const pad = h.source?.gamepad, x = pad?.axes[2] ?? 0, y = pad?.axes[3] ?? 0;
    if (h.remote) { // the hand with the remote changes the volume instead of moving
      if (Math.abs(y) > 0.25 && Math.abs(y) > Math.abs(x)) {
        tv.changeLevel(-y * dt * 0.55);
        if (y < 0 && !h.volume && !tv.playing) switchSound(); // turning it up also un-mutes
        h.volume = true;
      } else if (Math.hypot(x, y) < 0.2) h.volume = false;
    } else if (h.volume) h.volume = Math.hypot(x, y) > 0.2; // let the stick settle before it moves you again
    else if (!h.stick && y < -0.7 && Math.abs(x) < 0.5) h.stick = true;
    else if (h.stick && Math.hypot(x, y) < 0.3) { if (aiming === h) land(); h.stick = false; }
    if (!h.stick && !h.volume && !h.turned && Math.abs(x) > 0.7) {
      h.turned = true;
      headWorld(at);
      const eyes = seat ? at.y : undefined;
      place({ x: at.x, z: at.z, yaw: rig.rotation.y + head.yaw - Math.sign(x) * Math.PI / 6, eyes });
    } else if (h.turned && Math.abs(x) < 0.3) h.turned = false;
    const home = !!pad?.buttons[5]?.pressed; // B or Y: back to the start
    if (home && !h.home && !jump) jumpTo({ x: 0, z: 2.6, yaw: 0 }, null);
    h.home = home;
    const swap = !!pad?.buttons[4]?.pressed; // A or X: change the leather
    if (swap && !h.swap) switchLeather();
    h.swap = swap;
  }
  if (!aiming || !(aiming.trigger || aiming.stick)) aiming = hands.find((h) => h.source && (h.trigger || h.stick)) ?? null;
  if (aiming && !jump) aimArc(aiming);
  else { arc.visible = marker.visible = false; target = null; highlight(null); tv.pointAt(false); }
  for (const h of hands) h.ray.visible = !!h.source && h !== aiming && !h.remote;
  flyHome(now);
  moveHands(dt);
  if (!hands.some((h) => h.remote)) tv.glow(hands.some((h) => h.source && canReach(h)) ? 0.6 : 0);

  if (jump) {
    const t = (now - jump.start) / 110;
    if (t >= 1 && !jump.moved) { place(jump.spot); seat = jump.chair; seatPeople(); jump.moved = true; }
    blink.material.opacity = clamp(t < 1 ? t : 2.2 - t, 0, 1);
    if (t > 2.2) jump = null;
  }
  blink.visible = !!jump;
  headWorld(at);
  blink.position.copy(at);
  followVisitor(at.x, at.z);

  // If someone really sits down or stands up while in a chair, follow along.
  if (seat && !jump && head.ready) {
    oddHeight = at.y < 0.85 || at.y > 1.55 ? oddHeight + dt : 0;
    if (oddHeight > 0.5) {
      if (at.y < 0.85) jumpTo({ x: at.x, z: at.z, eyes: SEATED_EYES }, seat);
      else jumpTo(inFrontOf(seat), null);
    }
  }
  tv.update(now / 1000);
  updatePeople(now / 1000, at);
  tv.speaker.listen(at, quat.multiplyQuaternions(rig.quaternion, headTurn));
  renderer.render(scene, camera);
}

const vr = $('vr');
let session = null, busy = false;
async function enterVR() {
  tv.speaker.ready(); // this click is our chance to unlock sound
  if (busy) return;
  if (session) { session.end(); return; }
  if (!window.isSecureContext) { $('hint').textContent = 'VR only works when the page address starts with https://'; return; }
  busy = true;
  try {
    if (!navigator.xr || !(await navigator.xr.isSessionSupported('immersive-vr'))) {
      $('hint').textContent = 'No VR headset found on this device. Open this same page in the Meta Quest Browser, then press Enter VR.';
      return;
    }
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
    session = s;
    s.addEventListener('end', leftVR);
    glide = null; held.clear(); fingers.clear();
    head.ready = false; jump = null; aiming = null;
    pending = { ...(seat ? seatSpot(seat) : { x: me.x, z: Math.abs(me.x) < 0.01 && me.z === 3.6 ? 2.6 : me.z, yaw: me.yaw }), welcome: true };
    await renderer.xr.setSession(s);
    resetSpace = renderer.xr.getReferenceSpace();
    resetSpace?.addEventListener?.('reset', () => { if (seat) pending = seatSpot(seat); });
    if (s.supportedFrameRates && [...s.supportedFrameRates].includes(72)) s.updateTargetFrameRate(72).catch(() => {});
    vr.textContent = 'Leave VR';
  } catch (e) {
    console.warn(e);
    if (session) session.end().catch(() => {});
    $('hint').textContent = 'VR did not start. Please press Enter VR again, and choose Allow if the headset asks.';
  } finally { busy = false; }
}
function leftVR() {
  session = null;
  vr.textContent = 'Enter VR';
  rig.updateMatrixWorld(true);
  if (head.ready) { headWorld(at); me.x = at.x; me.z = at.z; me.yaw = rig.rotation.y + head.yaw; }
  if (seat) { me.x = seat.head.x; me.z = seat.head.z; }
  me.pitch = -0.1; me.eyes = seat ? SEATED_EYES : STANDING_EYES;
  for (const h of hands) { if (h.remote) putBack(h); h.holder.visible = false; h.trigger = h.stick = false; h.ray.visible = false; }
  arc.visible = marker.visible = blink.visible = card.visible = false;
  flying = null; tv.remote.position.copy(remoteHome); tv.remote.quaternion.copy(remoteTurn); tv.glow(0); tv.pointAt(false);
  jump = pending = aiming = target = null; highlight(null);
  showButtons();
  setTimeout(resize, 50); // the 3D library restores its own size first
}
vr.onclick = enterVR;

// ---------- Go ----------
for (const h of hands) h.ray.visible = false;
if (innerWidth < innerHeight) me.z = 4.6;
resize();
showButtons();
$('message').remove();
$('panel').hidden = false;
let last = performance.now();
renderer.setAnimationLoop((time, frame) => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  blendLeather(dt);
  if (inVR()) vrFrame(now, dt, frame); else screenFrame(now, dt);
});
