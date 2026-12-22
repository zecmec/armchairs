// Two leather armchairs in an endless white space.
// Everything runs inside the visitor's browser; nothing is sent anywhere.
import * as THREE from './lib/three.module.js';
import { buildChair, bakeAmbient, bakeLamp, leatherGrain } from './chair.js';
import { makeTelevision, withShading, walnutGrain, KEYS as REMOTE_KEYS } from './tv.js';
import { makeCinema, GLASS, SCREEN as BIG } from './cinema.js';
import { FILMS, CLASSICS } from './films.js';
import { files, clock, ACCEPT } from './files.js';
import { makeJukebox } from './jukebox.js';
import { makeHands } from './hands.js';
import { CHARACTERS, makePerson, reflected } from './people.js';
import { makeDressingRoom, MUSIC } from './dressing.js';
import { TIMES } from './deco.js';
import { EVENING } from './stock.js';
import { ROOMS } from './rooms.js';
import { Cover, COVERS, fur } from './covers.js';
import { lampsAt, lampPower, NEAR } from './palette.js';
import { makeSurroundings, HALF, surfaceArt } from './surroundings.js';
import { makeBuilder, memory, roomOf, save } from './builder.js';
import { lighter } from './items.js';
import { makePanel, makeBoard } from './toolkit.js';
import { makePanes, dragPanel } from './panes.js';
import { LAMP, lampDirections, buildRoom, paintShadows, shadowPainter, studioReflections } from './room.js';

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
// There are two places: the Wood between the Worlds, where you begin (called "dressing" in this code), and the room beyond its doors.
// `room` says which room that is. They share the chairs and the television; rooms.js says what else each one has.
const construct = new THREE.Group(); construct.visible = false; scene.add(construct);
let place = 'dressing', room = 'construct', nextRoom = room;
const mine = () => roomOf(room), hasCinema = () => !!mine()?.cinema, canBuild = () => place === 'construct';

// ---------- Chairs ----------
const lamp = new THREE.DirectionalLight(0xfff6ea, 2.1);
lamp.position.copy(LAMP).multiplyScalar(10);
scene.add(lamp);
const fill = new THREE.AmbientLight(0xffffff, 0); scene.add(fill); // the warm lamps of the Wood between the Worlds
scene.environment = studioReflections(renderer);
scene.environmentIntensity = 0.88;

const grain = leatherGrain();
// The two armchairs share one covering, and the Wood between the Worlds has its own.
const roomCover = new Cover('red'), dressingCover = new Cover(memory.dressing);
function shaded(settings, isLeather = false, cover = roomCover) {
  const m = new THREE.MeshStandardMaterial(settings);
  m.onBeforeCompile = (s) => {
    if (isLeather) { for (const k of ['zebra', 'stripes', 'dye', 'worn', 'coat']) s.uniforms[k] = cover[k]; s.uniforms.fur = fur; }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 bake; attribute vec2 hide; varying vec4 vBake; varying vec2 vHide; varying vec3 vNear; ${NEAR}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBake = bake; vNear = placed[0].w > 0.0 ? nearLamps((modelMatrix * vec4(position, 1.0)).xyz, normalize(mat3(modelMatrix) * normal)) * bake.x : vec3(0.0);
        vHide = hide;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBake; varying vec2 vHide; varying vec3 vNear;' + (isLeather ? ' uniform float zebra; uniform vec3 dye, worn, coat; uniform sampler2D stripes, fur;' : ''))
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vBake.x;
        reflectedLight.indirectSpecular *= vBake.x * vBake.x;
        reflectedLight.directDiffuse *= vBake.y;
        reflectedLight.directSpecular *= vBake.y; reflectedLight.indirectDiffuse += vNear * diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor);`);
    s.uniforms.placed = lampsAt; s.uniforms.lampPower = lampPower;
    if (isLeather) s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `
        float fade = texture2D(normalMap, vNormalMapUv * 0.43 + 0.17).a;
        float rubbed = smoothstep(0.42, 0.95, vBake.w * 0.8 + (fade - 0.45) * 0.9);
        vec3 red = dye * mix(0.45, 1.5, fade);
        red = mix(red, worn, rubbed * 0.6) * mix(0.4, 1.0, vBake.z);
        vec2 hairs = texture2D(fur, vHide * 8.0).rg;
        float field = texture2D(stripes, vHide).r - 0.5 + (hairs.r - 0.5) * 0.2 + (hairs.g - 0.5) * 0.08;
        float soft = max(fwidth(field) * 0.7, 0.05), pale = smoothstep(-soft, soft, field);
        vec3 dark = mix(vec3(0.010, 0.007, 0.006), vec3(0.060, 0.034, 0.022), hairs.r * hairs.r);
        vec3 light = mix(vec3(0.50, 0.40, 0.28), vec3(0.80, 0.735, 0.62), smoothstep(0.15, 0.7, hairs.r * 0.7 + hairs.g * 0.4));
        light = mix(light, light * vec3(0.80, 0.66, 0.50), smoothstep(0.24, 0.36, field) * 0.55); // faint brown "shadow stripes"
        light *= coat;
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
  construct.add(group);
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
  return { group, leather, side, inverse: group.matrixWorld.clone().invert(), turn: -side * Math.PI / 2, yaw: side * Math.PI / 2, eyes: SEATED_EYES, head: new THREE.Vector3(side * (1.15 - SEATED_HEAD_Z), 0, 0), front: new THREE.Vector3() };
});
const here = () => chairs.filter((c) => c.group.visible); // the toolkit can take the original pieces away
const BOX = new THREE.Box3(new THREE.Vector3(-0.47, 0, -0.52), new THREE.Vector3(0.47, 1.14, 0.42));

// ---------- Television ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const tv = makeTelevision(shaded, lampDirections(24), calm.matches);
construct.add(tv.group, tv.remote);
tv.group.updateMatrixWorld(true);
const tvInverse = tv.group.matrixWorld.clone().invert();
// The remote waits on the arm of the right-hand chair.
const remoteHome = new THREE.Vector3(1.05, 0.704, 0.392), remoteTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.62, 0));
tv.remote.position.copy(remoteHome); tv.remote.quaternion.copy(remoteTurn);

// ---------- The show ----------
const cinema = makeCinema(tv.speaker, calm.matches), jukebox = makeJukebox(tv.speaker), radio = makeJukebox(tv.speaker, EVENING);
construct.add(cinema.mesh);
// The chairs face each other, and turn towards the big screen for the show. amount: 0 to 1
const remoteLocal = remoteHome.clone().applyMatrix4(chairs[1].inverse), remoteLocalTurn = chairs[1].group.quaternion.clone().invert().multiply(remoteTurn), remoteOnTv = new THREE.Vector3(0, tv.box.max.y + 0.012, 0.02);
let turned = 0;
function homeForRemote() { // on the arm of an armchair, or on the television if there is none
  const c = chairs[1].group.visible ? chairs[1] : chairs[0], on = c.group.visible ? c.group : tv.group;
  remoteHome.copy(on === tv.group ? remoteOnTv : remoteLocal).applyMatrix4(on.matrixWorld); remoteTurn.copy(on.quaternion); if (on !== tv.group) remoteTurn.multiply(remoteLocalTurn);
  tv.remote.visible = tv.group.visible || (hasCinema() && on !== tv.group);
}
function turnChairs(amount) {
  turned = amount;
  for (const c of chairs) {
    const p = c.group.position, show = Math.atan2(-p.x, BIG.z - p.z), facing = c.turn + Math.atan2(Math.sin(show - c.turn), Math.cos(show - c.turn)) * amount;
    c.group.rotation.y = facing; c.group.updateMatrixWorld(true); c.inverse.copy(c.group.matrixWorld).invert();
    c.yaw = Math.atan2(-Math.sin(facing), -Math.cos(facing));
    const s = Math.sin(facing), k = Math.cos(facing); c.eyes = SEATED_EYES + p.y;
    c.head.set(p.x + s * SEATED_HEAD_Z, 0, p.z + k * SEATED_HEAD_Z); c.front.set(p.x + s * 0.77 + k * 0.35 * c.side, 0, p.z + k * 0.77 - s * 0.35 * c.side);
  }
  homeForRemote();
}
turnChairs(0);
const restRemote = () => { if (!flying && !hands.some((h) => h.remote)) { tv.remote.position.copy(remoteHome); tv.remote.quaternion.copy(remoteTurn); } };
// What has to follow when the toolkit moves an original piece.
function chairMoved(c, d) { c.turn = d.turn; turnChairs(turned); seatPeople(); restRemote(); }
function tvMoved() {
  tvInverse.copy(tv.group.matrixWorld).invert(); const at = new THREE.Vector3(0, 0.664, 0.216).applyMatrix4(tv.group.matrixWorld); Object.assign(GLASS, { x: at.x, y: at.y, z: at.z, turn: Math.atan2(Math.sin(tv.group.rotation.y), Math.cos(tv.group.rotation.y)) });
  tv.speaker.place.set(0, 0.2, 0.25).applyMatrix4(tv.group.matrixWorld); tv.speaker.move(); homeForRemote(); restRemote(); if (!tv.group.visible && tv.playing) switchTv();
}

// ---------- The Wood between the Worlds ----------
const dressing = makeDressingRoom(shaded, shaded({ color: 0x4e0d0f, roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) }, true, dressingCover), lampDirections(24), CHARACTERS, document.documentElement.dataset.version, calm.matches, radio.material('wireless'));
scene.add(dressing.group);
const showDoors = () => { dressing.setRooms(memory.rooms); [0, 1].forEach((i) => { $('own' + i).textContent = 'Enter ' + (memory.rooms[i]?.name ?? ''); }); };
showDoors();
const shadows = { dressing: paintShadows(renderer, dressing.solid), construct: paintShadows(renderer, [...chairs.flatMap((c) => c.group.children), ...tv.solid]) };
turnChairs(1); shadows.show = paintShadows(renderer, [...chairs.flatMap((c) => c.group.children), ...tv.solid]); turnChairs(0);
const followVisitor = buildRoom(scene, shadows.dressing); followVisitor.show(false); dressing.deco.floor.shadow = shadows.dressing;

// ---------- Marker on the floor ----------
const markerPaint = new THREE.MeshBasicMaterial({ color: 0x7a1a1e, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
const marker = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.2, 40).rotateX(-Math.PI / 2), markerPaint);
const markerDot = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), markerPaint);
marker.add(markerDot); marker.renderOrder = 5; markerDot.renderOrder = 5; marker.visible = false;
scene.add(marker);

let glowing = null, level = 0;
function highlight(chair) {
  if (chair === glowing) return;
  if (glowing?.leather) glowing.leather.emissiveIntensity = 0;
  if (chair?.leather) chair.leather.emissiveIntensity = 0.22;
  glowing = chair;
  wake();
}

// Keep people from standing inside a chair.
function pushOut(p) {
  if (place === 'dressing') return dressing.pushOut(p);
  if (cinema.active) p.z = Math.max(p.z, BIG.z + 1.5); // not through the big screen
  builder.pushOut(p); if (surroundings.walled) { const far = HALF - 0.35; p.x = clamp(p.x, -far, far); p.z = clamp(p.z, -far, far); }
  for (const { group, R } of [...chairs.map((c) => ({ group: c.group, R: 0.72 })), { group: tv.group, R: 0.62 }]) {
    if (!group.visible || group === builder.chosen?.group) continue;
    const dx = p.x - group.position.x, dz = p.z - group.position.z, d = Math.hypot(dx, dz);
    if (d < R) {
      if (d < 1e-3) p.z += R;
      else { p.x += dx / d * (R - d); p.z += dz / d * (R - d); }
    }
  }
  return p;
}

// ---------- Changing the leather ----------
function wear(id) { // dresses the two armchairs
  roomCover.set(id); $('leather').textContent = id === 'zebra' ? 'Red leather' : 'Zebra hide'; wake(900);
}
// The Wood starts in zebra hide, and follows the last covering you chose or walked into.
function matchDressing(id) { if (memory.dressing === id) return; memory.dressing = id; dressingCover.set(id, place !== 'dressing'); save(); }
function switchLeather() {
  const id = roomCover.id === 'zebra' ? 'red' : 'zebra';
  if (builder.room) builder.press(`cover:${id}`); else { wear(id); matchDressing(id); }
}
const redGlow = new THREE.Color(0x7a1a1a), hideGlow = new THREE.Color(0x4a443c);
function blendLeather(dt) {
  if (roomCover.blend(dt)) wake(120); if (dressingCover.blend(dt) | builder.blend(dt)) wake(120);
  for (const c of chairs) c.leather.emissive.lerpColors(redGlow, hideGlow, roomCover.id === 'red' ? 0 : 1);
}
$('leather').onclick = switchLeather;

// ---------- Television sound ----------
async function switchSound() {
  jukebox.pause(); if (cinema.active) { $('sound').textContent = cinema.mute() ? 'Sound on' : 'Mute'; wake(); return; }
  await switchTv();
}
async function switchTv() {
  const on = await tv.setSound(!tv.playing);
  $('sound').textContent = on ? 'Mute TV' : 'TV sound on';
  wake();
}
$('sound').onclick = switchSound;
document.addEventListener('visibilitychange', () => { // hush when the page is put away
  if (inVR()) return;
  if (document.hidden) { jukebox.pause(); radio.pause(); } else startMusic(); if (cinema.active) cinema.away(document.hidden); else if (document.hidden && tv.playing) switchSound();
});

// ---------- Music in the Wood ----------
// It plays as you arrive. Browsers hold back all sound until you first click, tap or press a key, so it may wait for that.
let musicOff = false; // you turned it off yourself
function startMusic() { if (place !== 'dressing' || musicOff || passing || jump || radio.playing || document.hidden || tv.speaker.ctx?.state !== 'running') return; radio.play(radio.song); }
function firstTouch() { tv.speaker.ready(); if (tv.speaker.ctx?.state === 'running') startMusic(); else tv.speaker.ctx?.addEventListener('statechange', startMusic, { once: true }); }
for (const e of ['click', 'keydown']) addEventListener(e, () => { if (!radio.playing) firstTouch(); });
function useMusic(uv) { radio.press(uv, 'wireless'); musicOff = !radio.playing; showButtons(); wake(300); }
radio.changed = () => { showButtons(); wake(300); };
$('music').onclick = () => useMusic(null);
function updateMusic() { if (radio.draw('wireless')) wake(60); }

// ---------- Characters ----------
// Each character has a favourite chair, and moves to the other one if you take it.
const COMPANY = CHARACTERS.filter((c) => c.id === 'quill' || c.id === 'sable');
const CHOICES = [{ label: 'none', who: [] }, ...COMPANY.map((c) => ({ label: c.name, who: [c] })), { label: 'both', who: COMPANY }];
let chosen = 0, people = [];
const made = new Map(), visitor = new THREE.Vector3();
function seatPeople() {
  const all = here(), free = all.filter((c) => c !== seat);
  people.forEach((p, i) => {
    const c = people.length > 1 && all.length > 1 ? all[i] : i ? null : free[0];
    p.group.visible = !!c && c !== seat; if (!c) return; // your own chair is yours
    p.group.position.copy(c.group.position); p.group.quaternion.copy(c.group.quaternion); p.group.updateMatrixWorld(true);
  });
}
const updatePeople = (now, eyes) => { if (place === 'construct') for (const p of people) if (p.group.visible) p.update(now, cinema.wide > 0.3 ? cinema.mesh.position : eyes, calm.matches); };
async function nextCharacter() {
  chosen = (chosen + 1) % CHOICES.length;
  const choice = CHOICES[chosen], button = $('character');
  button.textContent = `Company: ${choice.label}`;
  try {
    const ready = await Promise.all(choice.who.map((w) => {
      if (!made.has(w.id)) made.set(w.id, makePerson(w, document.documentElement.dataset.version));
      return made.get(w.id);
    }));
    if (CHOICES[chosen] !== choice) return; // the button was pressed again meanwhile
    for (const p of people) construct.remove(p.group);
    people = ready;
    for (const p of people) { p.arrive(); construct.add(p.group); }
    seatPeople(); wake(600);
  } catch (e) {
    console.warn(e); for (const w of choice.who) made.delete(w.id);
    $('hint').textContent = 'That character could not be loaded. Please check the connection and try again.';
  }
}
$('character').onclick = nextCharacter;

// ---------- Who you are ----------
// Chosen in the Wood. For now only the mirror shows it; later it is how the other person sees you.
let me3d = null, body = { yaw: 0 }, canSkip = false;
const START = { dressing: { x: 0, z: 3.9, yaw: 0, pitch: 0.02 }, construct: { x: 0, z: 3.6, yaw: 0, pitch: -0.16 } };
const VR_START = { dressing: { x: 0, z: 1.2, yaw: 0 }, construct: { x: 0, z: 2.6, yaw: 0 } };
if (innerWidth < innerHeight) { START.dressing.z = 4.4; START.construct.z = 4.6; }
const trouble = (e) => { console.warn(e); canSkip = true; $('hint').textContent = 'The characters could not be loaded. Please check the connection. You can still go in without one.'; };
dressing.load().then(() => wake(300), trouble);
async function become(i) {
  dressing.choose(i); showButtons(); wake(900);
  try {
    const p = await makePerson(CHARACTERS[i], document.documentElement.dataset.version);
    if (dressing.chosen !== i) return; // someone else was chosen meanwhile
    if (me3d) { scene.remove(me3d.group); me3d.mesh.geometry.dispose(); me3d.mesh.skeleton.dispose(); for (const m of me3d.mesh.material) m.dispose(); }
    p.mesh.material = p.groups.map((g) => reflected(p.looks[g.k], dressing.mirror)); p.mesh.renderOrder = 3; p.group.visible = false;
    scene.add(p.group); me3d = p; wake(600);
  } catch (e) { trouble(e); }
}
// Going from one place to the other, hidden by a blink of white.
let passing = null;
function arrive(where) {
  if (cinema.active) { cinema.cut(); lightTheRoom(); showWasOn = false; }
  jukebox.pause(); if (where !== 'dressing') radio.pause(); if (where === 'dressing') { builder.leave(); surroundings.set({}); showDoors(); }
  place = where; const there = where === 'construct'; if (there) furnish(nextRoom); fill.intensity = 0; surroundings.showing(there); document.body.classList.remove('dark');
  construct.visible = there; dressing.group.visible = !there; dressing.leave(null); dressing.hover(null);
  if (me3d) me3d.group.visible = false;
  shadeFloor(shadows[where]); seat = null; seatPeople(); highlight(null); marker.visible = false;
  if (!there && tv.playing) switchSound();
  showButtons(); wake(800); if (!there) setTimeout(startMusic, 900);
}
const ownFilms = () => files.list('film').map((f) => ({ title: f.name, length: clock(f.secs), file: files.link(f.id), poster: f.picture })).concat(CLASSICS);
function readyCinema() { // every cinema shows the films on this device, then the classics; the Lounge has some of its own as well
  ticket.card.visible = hasCinema(); sign.move(hasCinema() ? -0.17 : 0); cinema.fit((mine()?.walls ?? 'none') !== 'none'); cinema.setFilms(room === 'lounge' ? [...loungeFilms, ...ownFilms()] : ownFilms()); if (room === 'lounge') checkFilms(); homeForRemote();
}
let loungeFilms = FILMS, checked = false;
async function checkFilms() { // leaves out any film that has not been uploaded
  if (checked) return; checked = true; const there = await Promise.all(FILMS.map((f) => fetch(f.file, { method: 'HEAD' }).then((r) => r.status !== 404, () => true)));
  if (there.includes(false)) { loungeFilms = FILMS.filter((_, i) => there[i]); if (room === 'lounge' && !cinema.active) readyCinema(); }
}
function furnish(id) { // puts in, or takes away, what belongs to one room only
  room = id; ownReady = false; const mine = roomOf(id); readyCinema();
  const cover = mine?.cover ?? ROOMS[id].cover; roomCover.set(cover, true); wear(cover);
  if (id !== 'construct') matchDressing(cover); // the plain construct's red only counts once you choose it
  surroundings.set(mine ?? {}); if (painter) { painter.stop(); painter = null; }
  builder.enter(mine ? id : null).then((ok) => { if (ok && mine) { surroundings.clear(builder.spaces); paintLater(0); showButtons(); wake(600); } }, () => { $('hint').textContent = 'The things in this room could not be loaded. Please check the connection and come in again.'; });
}
function goTo(where, which = 'construct') {
  if (passing || jump || where === place) return;
  if (where === 'construct' && dressing.chosen < 0 && !canSkip) { $('hint').textContent = 'Choose an outfit first. That is who you will be inside.'; dressing.hover({ door: which }); wake(600); return; }
  if (where === 'construct') { nextRoom = which; dressing.leave(which); radio.hush(); } else if (seat) seat = null;
  if (inVR()) jumpTo(VR_START[where], null, where);
  else { passing = { to: where, start: performance.now() }; glide = null; wake(1600); }
}
const mirrorAt = dressing.mirror.placeIn.value.elements;
// eyes: where the visitor's head is. yaw, pitch: where it looks.
function updateDressing(now, dt, eyes, yaw, pitch, tracked) {
  if (place !== 'dressing') return;
  if (dressing.update(dt, now)) wake(120); updateMusic();
  dressing.deco.shine(lamp, fill, scene); const late = dressing.deco.night > 0.3; if (late !== document.body.classList.contains('dark')) document.body.classList.toggle('dark', late);
  if (!me3d) return;
  const show = eyes.z - mirrorAt[14] > 0.1;
  me3d.group.visible = show; dressing.mirror.person.value.set(show ? eyes.x : 0, 0, show ? eyes.z : 99);
  if (!show) return;
  // The body turns after the head, as ours do.
  let gap = Math.atan2(Math.sin(yaw - body.yaw), Math.cos(yaw - body.yaw)); if (Math.abs(gap) > 1.6) { body.yaw = yaw; gap = 0; }
  body.yaw += gap * (1 - Math.exp(-dt * (Math.abs(gap) > 0.5 ? 6 : 1.5)));
  me3d.group.position.set(eyes.x, 0, eyes.z); me3d.group.rotation.y = body.yaw + Math.PI;
  const stepping = me3d.standUp(now, { eyes: eyes.y, yaw: Math.atan2(Math.sin(yaw - body.yaw), Math.cos(yaw - body.yaw)), pitch: -pitch, hands: tracked }); me3d.under.forEach((f, i) => dressing.mirror.feet.value[i].copy(f)); if (stepping) wake(120);
}
function trackedHands() { // where the controllers are, for the arms in the mirror
  const out = {};
  for (const h of hands) {
    if (!h.source || h.source.hand || !h.grip.visible) continue;
    const left = h.source.handedness === 'left', q = h.aim.getWorldQuaternion(new THREE.Quaternion()), fingers = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    out[left ? 'L' : 'R'] = { at: h.grip.getWorldPosition(new THREE.Vector3()).addScaledVector(fingers, -0.07), fingers, back: new THREE.Vector3(left ? -1 : 1, 0, 0).applyQuaternion(q) };
  }
  return out;
}
function setHour(id) { const d = dressing.deco; if (id) d.mode = id; else d.next(); $('hour').textContent = `Light: ${d.name.toLowerCase()}`; try { localStorage.setItem('unimatrix-hour', d.mode); } catch { /* a private window */ } wake(3000); }
$('hour').onclick = () => setHour(); queueMicrotask(() => { let kept = null; try { kept = localStorage.getItem('unimatrix-hour'); } catch { /* a private window */ } setHour(TIMES.some(([id]) => id === kept) ? kept : 'auto'); });
// p: what was pointed at in the Wood between the Worlds
function useDressing(p) { if (p.light !== undefined) setHour(TIMES[p.light][0]); else if (p.music) { // from across the room, step up to it first
    if (p.far < (inVR() ? 2 : 1.7)) useMusic(p.uv); else { const x = MUSIC.x, z = MUSIC.z + 0.98; if (inVR()) jumpTo({ x, z, yaw: 0 }, null); else glideTo({ x, z, yaw: 0, pitch: -0.56 }); }
  } else if (p.slot >= 0) become(p.slot); else if (p.door) goTo('construct', p.door);
  else if (p.mirror) { if (inVR()) jumpTo({ x: 0, z: 0.1, yaw: 0 }, null); else glideTo({ x: 0, z: 0.55, yaw: 0, pitch: -0.12 }); } // a closer look
}
$('enter').onclick = () => goTo('construct');
$('lounge').onclick = () => goTo('construct', 'lounge');
for (const i of [0, 1]) $('own' + i).onclick = () => goTo('construct', memory.rooms[i].id);

// ---------- The toolkit ----------
const surroundings = makeSurroundings(construct, followVisitor, lamp, scene, fill, calm.matches);
const grown = ambient.map((a, i) => withShading(shapes[i], a, a.map((v) => Math.sqrt(v)))); // an armchair that may face any way
const builder = makeBuilder({ parent: construct, shaded, grain, woodMap: (() => { const t = walnutGrain(); t.repeat.set(0.62, 0.2); return t; })(), wingback: grown.map((g, i) => lighter(g, i === 2 ? 0.005 : 0.013)), changed: toolkitChanged, jukebox, moved: () => wake(300), portrait,
  kit: { left: { group: chairs[0].group, box: BOX, moved: (d) => chairMoved(chairs[0], d) }, right: { group: chairs[1].group, box: BOX, moved: (d) => chairMoved(chairs[1], d) }, tv: { group: tv.group, box: tv.box, meshes: tv.solid, moved: tvMoved } } });
builder.inVR = () => inVR(); builder.watch = () => { builder.toggle(false); toggleShow(); };
builder.filesChanged = (kind) => { if (kind === 'film') readyCinema(); wake(600); };
builder.askFiles = (kind) => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = ACCEPT[kind]; i.onchange = () => builder.addFiles(kind, [...i.files]); i.click(); };
jukebox.changed = () => { wake(300); if (builder.open) { drawPanel(); board.draw(); } }; jukebox.starting = () => { if (tv.playing) switchTv(); };
files.open().then(() => { if (place === 'construct') { readyCinema(); wake(600); } });
const drawPanel = makePanel($('toolkit'), builder), board = makeBoard(scene, builder), panes = makePanes();
let floating = false; dragPanel($('toolkit'), (yes) => { if (floating !== yes) { floating = yes; resize(); } }); // once moved, the panel no longer pushes the room aside
builder.startCover = () => roomCover.id;

builder.plain = () => ({ cover: roomCover.id, walls: 'none', floor: 'none', light: 'day', cinema: false });
builder.choseCover = matchDressing;
builder.surface = (id) => { // a small picture of a wall, a floor or a ceiling
  const [kind, key] = id.split(':'), c = document.createElement('canvas'); c.width = 160; c.height = 120; const g = c.getContext('2d'), p = surfaceArt(kind, key); if (!p) { g.fillStyle = '#f3f2f0'; g.fillRect(0, 0, 160, 120); return c; }
  g.imageSmoothingQuality = 'high'; g.fillStyle = '#cfe3ea'; g.fillRect(0, 0, 160, 120); const { image, wide, tall } = p, k = 120 / p.view; for (let y = 0; y < 120; y += k * tall) for (let x = 0; x < 160; x += k * wide) g.drawImage(image, x, y, k * wide + 0.5, k * tall + 0.5); return c;
};
builder.blocked = (x, z) => { const q = pushOut(new THREE.Vector3(x, 0, z)); return Math.hypot(q.x - x, q.z - z) > 0.01; };
builder.viewpoint = () => { // a spot on the floor a little ahead of you, and the way to face you
  let x = me.x, z = me.z, yaw = me.yaw; if (inVR()) { headWorld(at); x = at.x; z = at.z; yaw = rig.rotation.y + head.yaw; }
  const far = inVR() ? 1.6 : 2.3; return { x: x - Math.sin(yaw) * far, z: z - Math.cos(yaw) * far, facing: yaw, ex: x, ez: z };
};
function toolkitChanged(what) {
  if (what === 'new') { room = builder.room.id; showDoors(); }
  if (what === 'new' || what === 'look') { const r = builder.room; if (r) { if (roomCover.id !== r.cover) wear(r.cover); surroundings.set(r); lightTheRoom(); readyCinema(); showButtons(); } }
  if (what !== 'open') surroundings.clear(builder.spaces);
  if (what === 'named') showDoors();
  if (what === 'deleted') { showDoors(); goTo('dressing'); }
  if (what === 'things') { if (seat && !allSeats().includes(seat)) { if (inVR()) seat = null; else standUp(); } else if (seat && !inVR() && Math.hypot(seat.head.x - me.x, seat.head.z - me.z) > 0.01) sit(seat); seatPeople(); showButtons(); paintLater(350); }
  if (what === 'open') { document.body.classList.toggle('building', builder.open); if (!builder.open) board.hide(); else if (inVR()) { headWorld(at); board.put(at.x, at.y, at.z, rig.rotation.y + head.yaw); } showButtons(); }
  drawPanel(); board.draw(); if (what === 'open') resize(); wake(400);
}
$('build').onclick = () => { if (canOpen()) builder.toggle(true); }; const canOpen = () => canBuild() && !cinema.active;
const allSeats = () => [...here(), ...builder.seats];
// The soft shadows are painted again whenever something has moved, a little in each picture.
let painter = null, paintAt = 0, ownShadow = null, ownReady = false;
function paintLater(ms) { paintAt = performance.now() + ms; wake(ms + 700); }
function paintSome(now) {
  if (paintAt && now >= paintAt && !builder.holding && !builder.sliding) { paintAt = 0; painter?.stop(); painter = canBuild() ? shadowPainter(renderer, [...here().flatMap((c) => c.group.children), ...(tv.group.visible ? tv.solid : []), ...builder.meshes]) : null; }
  if (painter) { wake(200); if (painter.step(inVR() ? 8 : 32)) { ownShadow?.free(); ownShadow = painter; ownReady = true; shadeFloor(painter.picture); painter = null; } }
  else if (builder.open && !builder.holding && builder.paintNext()) { drawPanel(); board.draw(); wake(200); }
}
// A small picture of an item for the toolkit.
function portrait(group, box) {
  const S = 128, target = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), studio = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, 1, 0.01, 60), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  studio.environment = scene.environment; studio.environmentIntensity = 1; const l = new THREE.DirectionalLight(0xfff6ea, 2.2); l.position.copy(LAMP); studio.add(l, group);
  eye.position.copy(mid).add(new THREE.Vector3(0.62, 0.42, 1).normalize().multiplyScalar(size.length() * 2.5)); eye.lookAt(mid);
  const was = renderer.getRenderTarget(), vr = renderer.xr.enabled, clear = renderer.getClearAlpha(); renderer.xr.enabled = false; renderer.setClearAlpha(0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(studio, eye);
  const px = new Uint8Array(S * S * 4); renderer.readRenderTargetPixels(target, 0, 0, S, S, px); renderer.setRenderTarget(was); renderer.xr.enabled = vr; renderer.setClearAlpha(clear); target.dispose(); studio.remove(group);
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), out = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, j = ((S - 1 - y) * S + x) * 4; for (let k = 0; k < 3; k++) out.data[i + k] = 255 * Math.pow(px[j + k] / 255, 1 / 2.2); out.data[i + 3] = px[j + 3]; }
  g.putImageData(out, 0, 0); return c;
}
$('back').onclick = () => goTo('dressing');

function shadeFloor(picture) { followVisitor.shadow(picture); surroundings.shadow = picture; } // whichever floor is showing gets the soft shadows
// ---------- The manifesto ----------
// We link to it and never copy it. Nothing contacts the other site until someone chooses the link.
const sign = makeCard(-0.17, 'Read the manifesto', 'opens on another website'), ticket = makeCard(0.17, 'Cinema', 'choose a film to watch');
function makeCard(x, title, note) { // a small card standing on the television
  const c = document.createElement('canvas'); c.width = 768; c.height = 320;
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  const write = (title, note) => {
  g.fillStyle = '#f4efe3'; g.fillRect(0, 0, 768, 320); g.strokeStyle = '#4e0d0f'; g.lineWidth = 10; g.strokeRect(16, 16, 736, 288);
  g.fillStyle = '#4e0d0f'; g.textAlign = 'center';
  g.font = '600 62px Georgia, serif'; g.fillText(title, 384, 145, 690);
  g.font = '400 38px Georgia, serif'; g.fillText(note, 384, 222, 690); t.needsUpdate = true;
  };
  write(title, note); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.121, 0.006), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 4 ? { map: t, roughness: 0.9 } : { color: 0xd8cfbd, roughness: 0.9 })));
  card.position.set(x, tv.box.max.y + 0.055, 0.1); card.rotation.x = -0.2; tv.group.add(card); // positions here are measured from the television
  const box = new THREE.Box3(), move = (x) => { card.position.x = x; box.min.set(x - 0.16, tv.box.max.y - 0.005, -0.08); box.max.set(x + 0.16, tv.box.max.y + 0.15, 0.22); };
  move(x); return { card, write, box, move };
}
function readManifesto() {
  if (session) { // a headset cannot show another website inside the room, so step out first
    session.addEventListener('end', () => setTimeout(() => { $('hint').textContent = 'Choose “Read A Cypherpunk’s Manifesto” below, then Enter VR to come back.'; $('read').focus(); }, 80), { once: true });
    session.end();
  } else window.open($('read').href, '_blank', 'noopener,noreferrer');
}

// ---------- Running the show ----------
let showWasOn = false;
async function toggleShow() {
  if (place !== 'construct' || !hasCinema() || jump || passing) return;
  if (cinema.showing) { cinema.finish(); face(0); }
  else {
    if (tv.playing) await switchSound(); jukebox.pause();
    cinema.begin();
    face(1);
  }
  announceShow(); wake(6000);
}
const towards = (c) => Math.atan2(c.head.x, c.head.z - BIG.z), facingOf = (c) => (c.side === undefined && cinema.showing ? towards(c) : c.yaw), atRest = (c) => (c.side === undefined ? c.yaw : c.turn + Math.PI); // seats you have added do not turn, but you do
// Gives the visitor a good view, or turns them back again.
function face(amount) {
  if (inVR()) { if (seat) jumpTo(null, seat, null, amount); return; } // turned behind a blink, which is kinder to the stomach
  if (seat) glideTo({ yaw: amount ? towards(seat) : atRest(seat), pitch: amount ? (seat.side === undefined ? 0.1 : 0.16) : -0.1 }, 2600);
  else if (amount) glideTo({ ...START.construct, z: START.construct.z + 0.4, pitch: innerWidth < innerHeight ? 0.02 : 0.05 }, 2600);
  else glideTo({ pitch: START.construct.pitch }, 2600);
}
function announceShow() {
  const on = cinema.showing; if (on !== showWasOn) { showWasOn = on; ticket.write(on ? 'Back to the TV' : 'Cinema', on ? 'and turn on the lights' : 'choose a film to watch'); }
  $('sound').textContent = on ? (cinema.muted ? 'Sound on' : 'Mute') : tv.playing ? 'Mute TV' : 'TV sound on'; showButtons();
}
$('show').onclick = toggleShow;
$('next').onclick = () => { cinema.next(); wake(); };
cinema.close = toggleShow;
cinema.changed = () => { showButtons(); wake(300); };
const fromScreen = new THREE.Vector3(0, 4.5, -9), white = new THREE.Color(0xf3f2f0), black = new THREE.Color(0x040404), ink = new THREE.Color(0x7a1a1e), chalk = new THREE.Color(0xe0a49c);
function lightTheRoom() { // the lamp fades, and the big screen takes over as the light in the room
  const d = cinema.dark, g = cinema.glow, bright = Math.max(g.r, g.g, g.b, 0.001), usual = surroundings.now; surroundings.dim(d); fill.intensity = usual.fill * (1 - d);
  lamp.position.copy(LAMP).multiplyScalar(10).lerp(fromScreen, S(0.5, 0.95, d));
  lamp.intensity = usual.lamp * (1 - S(0, 0.7, d)) + 1.5 * bright * cinema.wide * S(0.7, 1, d);
  lamp.color.copy(usual.colour); if (d > 0.7) lamp.color.lerp(point3.setRGB(g.r / bright, g.g / bright, g.b / bright), S(0.7, 1, d));
  scene.environmentIntensity = usual.sky * (1 - d) + d * (0.035 + 0.1 * bright * cinema.wide);
  builder.makeWay(cinema.turn > 0.5 ? BIG : null);
  followVisitor.dark.value = d; followVisitor.glow.value.copy(g).multiplyScalar(cinema.wide);
  if (!(inVR() && seat) && turned !== cinema.turn) { turnChairs(cinema.turn); seatPeople(); if (builder.room && (turned === 0 || turned === 1)) paintLater(0); restRemote(); }
  followVisitor.shade.value = Math.abs(turned * 2 - 1); if (place === 'construct') shadeFloor(builder.room && ownReady ? ownShadow.picture : turned > 0.5 ? shadows.show : shadows.construct);
  tv.switchedOff(cinema.off);
  blink.material.color.lerpColors(white, black, d); markerPaint.color.lerpColors(ink, chalk, d); arc.material.color.copy(markerPaint.color); for (const h of hands) h.ray.material.color.copy(markerPaint.color);
  document.body.classList.toggle('dark', d > 0.5);
}
const point3 = new THREE.Color(), S = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function updateShow(now, dt) {
  if (!cinema.active) return;
  if (cinema.update(now, dt)) wake(120);
  if (showWasOn && !cinema.showing) { face(0); announceShow(); }
  lightTheRoom();
  if (!cinema.active) announceShow();
}

// ---------- Mouse, touch and keyboard ----------
const me = { ...START.dressing, eyes: STANDING_EYES };
let seat = null, glide = null, awakeUntil = 0, owed = 0;
// Keep drawing for a moment, and always at least a few pictures however slow the device.
const wake = (ms = 250) => { owed = 4; awakeUntil = Math.max(awakeUntil, performance.now() + ms); };
const inVR = () => renderer.xr.isPresenting;
const touchScreen = matchMedia('(pointer: coarse)').matches;

function glideTo(to, time) {
  const from = { ...me };
  if (to.yaw !== undefined) to.yaw = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const far = Math.hypot((to.x ?? me.x) - me.x, (to.z ?? me.z) - me.z);
  glide = { from, to, start: performance.now(), time: calm.matches ? 1 : time ?? (place === 'dressing' ? clamp(500 + far * 480, 600, 2600) : clamp(500 + far * 220, 600, 1500)) }; // at walking pace where you can see yourself
  wake(glide.time + 250);
}
function sit(chair) {
  seat = chair; highlight(null); marker.visible = false;
  seatPeople();
  glideTo({ x: chair.head.x, z: chair.head.z, eyes: chair.eyes ?? SEATED_EYES, yaw: facingOf(chair), pitch: cinema.showing ? 0.16 : -0.1 });
  showButtons();
}
function walkTo(p) {
  seat = null;
  const t = pushOut(new THREE.Vector3(p.x, 0, p.z));
  glideTo({ x: t.x, z: t.z, eyes: STANDING_EYES });
  showButtons();
}
const inFrontOf = (c) => c.front.clone();
function standUp() { if (seat) walkTo(inFrontOf(seat)); }
function showButtons() {
  $('stand').hidden = !seat;
  const here = place === 'dressing';
  $('enter').hidden = $('music').hidden = $('hour').hidden = !here; $('music').textContent = radio.playing ? 'Music off' : 'Music on'; $('lounge').hidden = !here || ROOMS.lounge.settings.see !== 'everyone'; for (const b of ['back', 'leather', 'character', 'sound', 'show']) $(b).hidden = here || (cinema.showing && (b === 'leather' || b === 'character'));
  if (!hasCinema()) $('show').hidden = true; if (!tv.group.visible && !cinema.showing) $('sound').hidden = true; if (!chairs.some((c) => c.group.visible)) $('leather').hidden = $('character').hidden = true; $('build').hidden = !canOpen();
  for (const i of [0, 1]) $('own' + i).hidden = !here || !memory.rooms[i];
  $('next').hidden = here || !cinema.showing || cinema.film < 0;
  $('show').textContent = cinema.showing ? 'Back to the TV' : 'Cinema';
  if (here) {
    $('hint').textContent = dressing.chosen < 0 ? (touchScreen ? 'Tap' : 'Click') + ' an outfit to choose who you are.'
      : `You are ${CHARACTERS[dressing.chosen].name}. ${touchScreen ? 'Tap' : 'Click'} the mirror for a closer look, pick someone else, or go through a door.`;
    return;
  }
  if (cinema.showing) { $('hint').textContent = (touchScreen ? 'Tap' : 'Click') + (cinema.film < 0 ? ' a film to watch it, or a chair for the best seat.' : ' the screen to pause or change film, or a chair for the best seat.'); return; }
  $('hint').textContent = seat
    ? 'Drag to look around. ' + (touchScreen ? 'Tap' : 'Click') + ' the other chair or the floor to move.'
    : (touchScreen ? 'Drag to look around. Tap' : 'Drag to look around. Click') + ' the floor to walk, a chair to sit' + (tv.group.visible ? ', or the TV to hear it.' : '.') + (hasCinema() ? (tv.group.visible ? ' Its remote opens the cinema.' : ' The Cinema button opens the big screen.') : room === 'construct' ? ' Open the toolkit to make a room of your own.' : '');
}

const caster = new THREE.Raycaster(), localRay = new THREE.Ray(), hit = new THREE.Vector3();
const ground = new THREE.Plane(UP, 0);
function pick(e) {
  const r = canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  caster.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  let best = null, near = Infinity;
  if (place === 'dressing') {
    const found = dressing.look(caster.ray); if (found) return { dressing: true, ...found };
  } else {
  for (const c of allSeats()) {
    if (c === seat) continue;
    localRay.copy(caster.ray).applyMatrix4(c.inverse);
    if (!localRay.intersectBox(c.box ?? BOX, hit)) continue;
    const d = hit.distanceTo(localRay.origin) * (c.data?.size ?? 1);
    if (d < near) { near = d; best = { chair: c }; }
  }
  localRay.copy(caster.ray).applyMatrix4(tvInverse);
  if (tv.group.visible) {
    if (localRay.intersectBox(tv.box, hit) && hit.distanceTo(localRay.origin) < near) { near = hit.distanceTo(localRay.origin); best = { tv: true }; }
    if (localRay.intersectBox(sign.box, hit) && hit.distanceTo(localRay.origin) < near + 0.3) best = { read: true };
    if (hasCinema() && localRay.intersectBox(ticket.box, hit) && hit.distanceTo(localRay.origin) < near + 0.3) best = { show: true };
  }
  if (cinema.wide > 0.9 && !best) { const on = caster.intersectObject(cinema.mesh)[0]; if (on) best = { film: true, uv: on.uv }; }
  if (tv.remote.visible && caster.ray.distanceToPoint(tv.remote.position) < 0.07 && tv.remote.position.distanceTo(caster.ray.origin) < near + 0.6) best = { tv: true, remote: true };
  }
  if (place === 'construct') { const thing = builder.look(caster.ray, near, false); if (thing?.thing.recipe.switch && !cinema.active) return { flick: true }; if (thing?.thing.recipe.deck && !best) return { floor: thing.at.clone() }; if (thing?.thing.does === 'jukebox' && !cinema.active) return { juke: true, style: thing.thing.recipe.player, uv: builder.faceAt(thing.thing, caster.ray) }; if (thing && !best && (!thing.thing.hung || thing.thing.stands) && !thing.thing.recipe.walk) return null; } // a block is in the way
  if (best) return best;
  if (caster.ray.intersectPlane(ground, hit) && hit.distanceTo(caster.ray.origin) < 25) return { floor: hit.clone() };
  return null;
}
function hover(e) {
  const p = pick(e);
  highlight(p?.chair ?? null); cinema.point(p?.film && p.uv); jukebox.point(p?.juke && p.uv, p?.style); radio.point(p?.music && p.uv);
  dressing.hover(p);
  tv.pointAt(p?.tv && !p.remote); tv.glow(p?.remote ? 0.5 : 0);
  canvas.classList.toggle('over-chair', !!(p?.chair || p?.tv || p?.read || p?.show || p?.film || p?.juke || p?.flick || p?.music || p?.light >= 0 || p?.slot >= 0 || p?.door || p?.mirror));
  marker.visible = !!p?.floor;
  if (p?.floor) { marker.position.copy(pushOut(p.floor)); marker.position.y = 0.004 + (place === 'construct' ? builder.floorAt(marker.position.x, marker.position.z) : 0); }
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
  if (builder.open && fingers.size === 1) { pick(e); const found = builder.look(caster.ray); if (found && !(seat && found.thing.group === seat.group)) { builder.lift(found.thing, caster.ray); drawPanel(); wake(); } }
  if (fingers.size === 2) { multi = true; pinch = spreadOf(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (inVR()) return;
  const f = fingers.get(e.pointerId);
  if (!f) { if (e.pointerType === 'mouse' && !glide) hover(e); return; }
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  f.x = e.clientX; f.y = e.clientY;
  if (builder.holding) { travelled += Math.abs(dx) + Math.abs(dy); if (travelled > 6) { canvas.classList.add('dragging'); marker.visible = false; pick(e); builder.carry(caster.ray); } return; }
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
  if (builder.holding) { builder.release(); return; }
  if (e.type !== 'pointerup' || travelled >= 7 || multi || inVR()) return;
  const p = pick(e);
  if (builder.open) { if (builder.chosen) builder.choose(null); if (p?.floor) walkTo(p.floor); return; }
  if (p?.juke) jukebox.press(p.uv, p.style); else if (p?.flick) builder.nextLight(); else if (p?.read) readManifesto(); else if (p?.show) toggleShow(); else if (p?.film) cinema.press(p.uv); else if (p?.dressing) useDressing(p); else if (p?.remote && hasCinema()) toggleShow(); else if (p?.tv) switchSound(); else if (p?.chair) sit(p.chair); else if (p?.floor) walkTo(p.floor);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { dressing.hover(null); marker.visible = false; highlight(null); tv.pointAt(false); tv.glow(0); wake(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!inVR()) step(clamp(-e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * 0.003, 0);
}, { passive: false });

const held = new Set();
const KEYS = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (builder.open && !inVR()) {
    if (e.code === 'KeyZ' && (e.metaKey || e.ctrlKey)) { builder.press('undo'); e.preventDefault(); return; }
    if (e.code === 'Escape') { builder.toggle(false); return; }
    const act = { Delete: 'remove', Backspace: 'remove', KeyR: 'left', KeyE: 'right' }[e.code]; if (act && !e.metaKey && !e.ctrlKey) { builder.press(act); e.preventDefault(); return; }
  }
  if (inVR() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEYS[e.code]) { held.add(e.code); wake(); e.preventDefault(); }
  if (e.code === 'Enter' && e.target === document.body && place === 'dressing') goTo('construct');
  if (place === 'construct') {
    if (e.code === 'KeyB' && !e.repeat && canOpen()) builder.toggle();
    if (builder.open) return;
    const c = { Digit1: chairs[0], Digit2: chairs[1] }[e.code]; if (c?.group.visible) sit(c);
    if (e.code === 'KeyZ' && !e.repeat) switchLeather();
    if (e.code === 'KeyC' && !e.repeat) nextCharacter();
    if (e.code === 'KeyM' && !e.repeat) switchSound();
    if (e.code === 'KeyF' && !e.repeat) toggleShow();
    if (e.code === 'KeyN' && !e.repeat && cinema.active) { cinema.next(); wake(); }
    if (e.code === 'Space' && cinema.active && e.target === document.body) { cinema.pause(); wake(); e.preventDefault(); }
  }
  else if (e.code === 'KeyM' && !e.repeat) useMusic(null);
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
  const t = $('toolkit'); // the room moves over to make space for the toolkit
  if (!t.hidden) { if (floating) camera.clearViewOffset(); else if (t.offsetWidth < w * 0.6) camera.setViewOffset(w, h, (w - t.offsetLeft) / 2, 0, w, h); else camera.setViewOffset(w, h, 0, t.offsetHeight / 2, w, h); } else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  wake();
}
addEventListener("resize", resize);
addEventListener("pageshow", () => wake());
document.addEventListener("visibilitychange", () => wake());
// If the device drops the 3D picture (after a long sleep, say), start afresh.
canvas.addEventListener("webglcontextrestored", () => location.reload());

let drawn = 0, mirrorSeen = 0;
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
  if (passing) {
    const t = (now - passing.start) / (calm.matches ? 150 : 450);
    if (t >= 1 && !passing.moved) { passing.moved = true; Object.assign(me, START[passing.to], { eyes: STANDING_EYES }); arrive(passing.to); }
    blink.material.opacity = clamp(t < 1 ? t : 2.2 - t, 0, 1); blink.visible = t < 2.2; if (t >= 2.2) passing = null; wake();
  }
  if (place === 'construct' && !seat) { const up = builder.floorAt(me.x, me.z); if (Math.abs(up - level) > 0.002) { level += (up - level) * 0.2; wake(60); } else level = up; } else level = 0; // up on the stage
  rig.position.set(me.x, level, me.z); rig.rotation.y = 0;
  camera.position.set(0, me.eyes, 0); camera.rotation.set(me.pitch, me.yaw, 0);
  if (passing) blink.position.set(me.x, me.eyes + level, me.z);
  followVisitor(me.x, me.z);
  // Full speed while moving; otherwise about 30 pictures a second, enough for the television.
  if (now < awakeUntil || owed > 0 || now - drawn > 31) {
    owed--; drawn = now;
    if (place === 'construct') { tv.update(now / 1000); updateShow(now / 1000, Math.min(0.1, (now - mirrorSeen) / 1000)); if (surroundings.update(Math.min(0.1, (now - mirrorSeen) / 1000), now / 1000)) lightTheRoom(); }
    updatePeople(now / 1000, camera.getWorldPosition(visitor));
    updateDressing(now / 1000, Math.min(0.1, (now - mirrorSeen) / 1000), visitor, me.yaw, me.pitch); mirrorSeen = now;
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
  aim.addEventListener('disconnected', () => { if (h.remote) putBack(h); letGo(h); h.source = null; h.trigger = h.stick = false; });
  aim.addEventListener('selectstart', () => { if (h.remote || (h.source?.hand && canReach(h))) switchSound(); else if (!h.holding) { h.trigger = true; h.grab = place === 'dressing' || !jump ? within(h, builder.open, true) : null; } });
  aim.addEventListener('squeezestart', () => {
    if (h.holding) return; const g = within(h, true); // the remote comes first, unless you are building
    if (canReach(h) && (!builder.open || !g)) pickUp(h); else if (g) hold(h, g, 'grip');
  });
  aim.addEventListener('squeezeend', () => { if (h.by === 'grip') letGo(h); if (h.remote) putBack(h); });
  aim.addEventListener('selectend', () => { if (h.by === 'trigger') letGo(h); else if (h.trigger && aiming === h) land(); h.trigger = false; h.grab = null; });
  return h;
});
let aiming = null, target = null;
// ---------- Picking things up ----------
// What a hand could pick up: a pane, or one of the things you have added.
function within(h, things, trigger) { // the instructions card only answers to the grip, as you may be aiming past it
  const ray = straight(h);
  for (const mesh of trigger ? [board.mesh] : [board.mesh, card]) if (panes.look(mesh, ray) && panes.holding !== mesh) return { pane: mesh, ray: ray.clone(), button: mesh === board.mesh && !!board.look(ray)?.id };
  if (!things || !canBuild() || builder.holding) return null;
  const found = builder.look(ray, 8); return found && !(seat && found.thing.group === seat.group) ? { thing: found.thing, ray: ray.clone() } : null;
}
function hold(h, g, by) {
  if (g.pane ? panes.holding : builder.holding) return;
  if (g.pane) { if (!panes.grab(g.pane, g.ray)) return; h.holding = 'pane'; } else { builder.lift(g.thing, g.ray); h.holding = 'thing'; board.draw(); }
  h.by = by; h.trigger = false; h.grab = null; if (aiming === h) aiming = null;
}
function letGo(h) { if (h.holding === 'pane') panes.release(); else if (h.holding) builder.release(); h.holding = false; h.by = null; }
function straight(h) { h.aim.updateWorldMatrix(true, false); farRay.origin.setFromMatrixPosition(h.aim.matrixWorld); farRay.direction.set(0, 0, -1).transformDirection(h.aim.matrixWorld); return farRay; }

// ---------- Remote control in VR ----------
const reach = new THREE.Vector3(), point = new THREE.Vector3(), turn = new THREE.Quaternion();
let flying = null;
// Close enough to grab, or pointed at from anywhere nearby.
function canReach(h) {
  if (place !== 'construct' || !tv.remote.visible || hands.some((o) => o.remote)) return false;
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
  construct.attach(tv.remote);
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
const GREETING = {
  dressing: ['Welcome to The Wood between the Worlds.', 'First, choose who you are: hold the trigger,', 'point at an outfit and let go. Point at the floor to move.', 'Then point at a door: the construct is on the right,', 'and the Zebra Lounge is on the left.', 'The wireless plays the music, and the brass switch', 'to the left of the mirror turns day into night.'],
  construct: ['Hold the trigger and point at the floor or a chair.', 'Let go to move there, or to sit down.', 'Push a thumbstick sideways to turn. Press it in for the toolkit.', 'Press A or X to switch the chairs.', 'Squeeze the grip to hold the TV remote.', 'Trigger for sound, thumbstick for volume.', 'In the toolkit, hold the trigger to drag or flick things.', 'Hold B or Y for The Wood between the Worlds.'],
  lounge: ['Hold the trigger and point at the floor or a chair.', 'Let go to move there, or to sit down.', 'Push a thumbstick sideways to turn. Press it in for the toolkit.', 'Press A or X to switch the chairs.', 'Squeeze the grip to pick up the TV remote. With it:', 'trigger for sound, thumbstick for volume, A or X for the cinema.', 'Hold B or Y for The Wood between the Worlds.'],
};
const card = (() => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 710; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.901), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.visible = false; m.renderOrder = 6; scene.add(m);
  m.write = (where) => {
    g.clearRect(0, 0, 1024, 710); g.fillStyle = 'rgba(247,241,230,.95)'; g.beginPath(); g.roundRect(6, 6, 1012, 698, 26); g.fill(); g.strokeStyle = '#a58450'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#4a2c22'; g.textAlign = 'center'; g.font = '600 46px system-ui, sans-serif';
    const lines = GREETING[where]; const gap = Math.min(80, 545 / (lines.length - 1)); lines.forEach((l, i) => g.fillText(l, 512, 82 + i * gap, 960));
    g.font = '500 34px system-ui, sans-serif'; g.fillText(`Version ${document.documentElement.dataset.version}`, 512, 678); t.needsUpdate = true;
  };
  return m;
})();
const greeted = new Set();
function welcome({ x, z, yaw = 0 }) { // once for each place
  if (cinema.active || builder.open) return;
  const here = place === 'dressing' ? place : room === 'lounge' ? room : 'construct'; if (greeted.has(here)) return; greeted.add(here); card.write(here);
  // in the Wood it hangs to the left, clear of the mirror
  const turn = yaw + (place === 'dressing' ? 0.75 : 0), far = 1.7;
  card.position.set(x - Math.sin(turn) * far, seat ? 1.68 : 1.82, z - Math.cos(turn) * far); card.rotation.y = turn; card.visible = true;
}

// Puts the visitor's real head at a spot. Omit `yaw` to keep their direction;
// give `eyes` to set eye height (sitting), or leave it out to stand on the floor.
function put({ x, z, yaw, eyes }) {
  if (yaw !== undefined) rig.rotation.y = yaw - head.yaw;
  const s = Math.sin(rig.rotation.y), c = Math.cos(rig.rotation.y);
  rig.position.set(x - (c * head.x + s * head.z), eyes === undefined ? (place === 'construct' ? builder.floorAt(x, z) : 0) : eyes - head.y, z - (c * head.z - s * head.x));
  rig.updateMatrixWorld(true);
  oddHeight = 0;
}
const headWorld = (v) => v.set(head.x, head.y, head.z).applyMatrix4(rig.matrixWorld);
const seatSpot = (c) => ({ x: c.head.x, z: c.head.z, yaw: facingOf(c), eyes: c.eyes ?? SEATED_EYES });
function jumpTo(spot, chair, where, turnTo) { // turnTo: turn the chairs during the blink
  jump = { spot, chair, where, turnTo, start: performance.now(), moved: false };
  card.visible = false;
}
function land() {
  if (!target || jump) return;
  if (target.board !== undefined) { board.press(target.board); return; }
  if (target.thing) { builder.choose(target.thing); return; }
  if (target.flick) { builder.nextLight(); return; }
  if (target.read) { readManifesto(); return; }
  if (target.show) { card.visible = false; toggleShow(); return; }
  if (target.juke) { jukebox.press(target.uv, target.style); return; }
  if (target.film) { cinema.press(target.uv); return; }
  if (target.dressing) { card.visible = false; useDressing(target); return; }
  if (target.tv) { switchSound(); return; }
  if (target.chair) jumpTo(seatSpot(target.chair), target.chair);
  else jumpTo({ x: target.floor.x, z: target.floor.z }, null);
}

const from = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3(), local = new THREE.Vector3(), quat = new THREE.Quaternion();
const dot = new THREE.Matrix4(), path = [], farRay = new THREE.Ray();
function aimArc(h) {
  h.aim.getWorldPosition(from);
  dir.set(0, 0, -1).applyQuaternion(h.aim.getWorldQuaternion(quat)).multiplyScalar(6.2);
  target = null; path.length = 0;
  if (builder.open) { // the board and the things around you are pointed at in a straight line
    straight(h); const p = board.look(farRay), found = p ? null : builder.look(farRay, 8);
    if (p) target = { board: p.id, spot: p }; else if (found) target = { thing: found.thing };
    if (target) { const end = p?.at ?? found.at; path.push(from.x, from.y, from.z, end.x, end.y, end.z); }
  }
  if (place === 'construct' && !builder.open && !cinema.active) { // so is a jukebox, whose buttons are small
    const found = builder.look(straight(h), 5); if (found?.thing.recipe.switch) { target = { flick: true }; path.push(from.x, from.y, from.z, found.at.x, found.at.y, found.at.z); } else if (found?.thing.does === 'jukebox') { target = { juke: true, style: found.thing.recipe.player, uv: builder.faceAt(found.thing, farRay) }; path.push(from.x, from.y, from.z, found.at.x, found.at.y, found.at.z); }
  }
  if (place === 'dressing') { const m = dressing.musicAt(straight(h)); if (m && m.far < 5) { target = { dressing: true, ...m }; path.push(from.x, from.y, from.z, m.at.x, m.at.y, m.at.z); } }
  // The big screen is further away than the curved beam can reach, so there the beam runs straight.
  if (place === 'construct' && cinema.wide > 0.9) {
    farRay.origin.copy(from); farRay.direction.copy(dir).normalize();
    const film = at.copy(farRay.direction).multiplyScalar((BIG.z - from.z) / farRay.direction.z).add(from);
    if (farRay.direction.z < 0 && Math.abs(film.x) < BIG.w / 2 && Math.abs(film.y - BIG.y) < BIG.h / 2) {
      const near = localRay.copy(farRay).applyMatrix4(tvInverse), on = (b) => tv.group.visible && near.intersectBox(b, local);
      target = on(ticket.box) ? { show: true } : on(sign.box) ? { read: true } : { film: true, uv: { x: film.x / BIG.w + 0.5, y: (film.y - BIG.y) / BIG.h + 0.5 } };
      if (!target.film) film.copy(local).applyMatrix4(tv.group.matrixWorld);
      path.push(from.x, from.y, from.z, film.x, film.y, film.z);
    }
  }
  const STEP = 0.02;
  for (let i = 0; i < 110 && !target; i++) {
    const t = i * STEP;
    at.copy(from).addScaledVector(dir, t); at.y -= 4.9 * t * t;
    path.push(at.x, at.y, at.z);
    if (place === 'dressing') { const d = dressing.touch(at); if (d) target = { dressing: true, ...d }; } else {
    for (const c of allSeats()) if (!builder.open && c !== seat && (c.box ?? BOX).containsPoint(local.copy(at).applyMatrix4(c.inverse))) target = { chair: c };
    if (!target) { const deck = builder.decks.find((o) => o.space.containsPoint(at)); if (deck) { target = { floor: at.clone().setY(deck.space.max.y) }; break; } }
    if (!target && builder.things.some((o) => (!o.hung || o.stands) && !o.kit && !o.recipe.walk && !o.recipe.deck && o.space.containsPoint(at))) break; // a block is in the way
    if (!target && tv.group.visible) {
      local.copy(at).applyMatrix4(tvInverse);
      target = sign.box.containsPoint(local) ? { read: true } : hasCinema() && ticket.box.containsPoint(local) ? { show: true } : tv.box.containsPoint(local) ? { tv: true } : null;
    }
    }
    if (!target && at.y <= 0) target = { floor: pushOut(at.clone().setY(0)) };
  }
  dots();
  tv.pointAt(!!target?.tv); cinema.point(target?.film && target.uv); jukebox.point(target?.juke && target.uv, target?.style); radio.point(target?.music && target.uv); board.point(target?.spot);
  dressing.hover(target?.dressing ? target : null);
  highlight(target?.chair ?? null);
  marker.visible = !!target?.floor;
  if (target?.floor) { marker.position.copy(target.floor); marker.position.y += 0.004; }
}
function dots() { // the dotted beam
  const n = path.length / 3;
  for (let i = 0; i < DOTS; i++) {
    const f = (i + 1) / DOTS * (n - 1), a = Math.floor(f), b = Math.min(n - 1, a + 1), k = f - a;
    dot.makeTranslation(path[a * 3] + (path[b * 3] - path[a * 3]) * k, path[a * 3 + 1] + (path[b * 3 + 1] - path[a * 3 + 1]) * k, path[a * 3 + 2] + (path[b * 3 + 2] - path[a * 3 + 2]) * k);
    arc.setMatrixAt(i, dot);
  }
  arc.instanceMatrix.needsUpdate = true;
  arc.visible = true;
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
    put(pending);
    if (pending.welcome) welcome(pending);
    pending = null;
  }

  for (const h of hands) {
    const pad = h.source?.gamepad, x = pad?.axes[2] ?? 0, y = pad?.axes[3] ?? 0;
    const press = !!pad?.buttons[3]?.pressed; // pressing a thumbstick in opens or closes the toolkit
    if (press && !h.press && canOpen() && !jump && !h.holding) { builder.toggle(); h.stick = false; card.visible = false; } h.press = press;
    if (h.trigger && h.grab && straight(h).direction.angleTo(h.grab.ray.direction) > (h.grab.button ? 0.11 : 0.05)) hold(h, h.grab, 'trigger'); // held and moved: a drag, not a click
    if (h.holding === 'pane') { headWorld(at); panes.carry(straight(h), Math.abs(y) > 0.2 ? y : 0, at, dt); h.turned = true; continue; }
    if (h.holding) { // the thumbstick turns what you are holding, or changes its size
      if (pad?.buttons[5]?.pressed) { h.holding = false; h.by = null; h.home = true; builder.press('remove'); continue; } // B or Y removes it
      builder.carry(straight(h)); const far = Math.hypot(x, y); if (far > 0.7 && !h.nudged) { h.nudged = true; builder.nudge(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y < 0 ? 'bigger' : 'smaller'); } else if (far < 0.3) h.nudged = false;
      h.turned = true; continue;
    }
    if (h.remote) { // the hand with the remote changes the volume instead of moving
      if (Math.abs(y) > 0.25 && Math.abs(y) > Math.abs(x)) {
        tv.changeLevel(-y * dt * 0.55); cinema.louder();
        if (y < 0 && !h.volume && (cinema.active ? cinema.muted : !tv.playing)) switchSound(); // turning it up also un-mutes
        h.volume = true;
      } else if (Math.hypot(x, y) < 0.2) h.volume = false;
    } else if (h.volume) h.volume = Math.hypot(x, y) > 0.2; // let the stick settle before it moves you again
    else if (!h.stick && y < -0.7 && Math.abs(x) < 0.5) h.stick = true;
    else if (h.stick && Math.hypot(x, y) < 0.3) { if (aiming === h) land(); h.stick = false; }
    if (!h.stick && !h.volume && !h.turned && Math.abs(x) > 0.7) {
      h.turned = true;
      headWorld(at);
      const eyes = seat ? at.y : undefined;
      put({ x: at.x, z: at.z, yaw: rig.rotation.y + head.yaw - Math.sign(x) * Math.PI / 6, eyes });
    } else if (h.turned && Math.abs(x) < 0.3) h.turned = false;
    const home = !!pad?.buttons[5]?.pressed; // B or Y: a press goes back to the start, holding it goes back to the Wood
    if (home) { if (h.home !== true) { h.home = (h.home || 0) + dt; if (h.home > 0.9) { h.home = true; goTo('dressing'); } } }
    else { if (h.home && h.home !== true && !jump) jumpTo(VR_START[place], null); h.home = false; }
    const swap = !!pad?.buttons[4]?.pressed; // A or X: change the leather
    if (place === 'construct') {
      if (swap && !h.swap) h.pressed = cinema.showing ? 0 : -1; // -1: this press has done its work
      if (swap && !h.swap && !cinema.showing) { if (h.remote && hasCinema()) toggleShow(); else switchLeather(); } // the remote turns the cinema on
      if (cinema.showing && h.pressed >= 0) { // in the cinema a press skips to the next film, and holding goes back to the television
        if (swap) { h.pressed += dt; if (h.pressed > 0.9) { h.pressed = -1; toggleShow(); } } else if (h.swap) { h.pressed = -1; cinema.next(); }
      }
    }
    h.swap = swap;
  }
  if (!aiming || !(aiming.trigger || aiming.stick)) aiming = hands.find((h) => h.source && (h.trigger || h.stick)) ?? null;
  headWorld(at); panes.tick(at, dt);
  const busy = hands.find((h) => h.holding === 'thing');
  if (busy) { // a beam from the hand to what it is holding
    straight(busy); path.length = 0; const o = builder.chosen; if (o) { o.space.getCenter(at); path.push(...farRay.origin.toArray(), ...at.toArray()); dots(); } marker.visible = false; board.point(null);
  } else if (aiming && !jump) aimArc(aiming);
  else { board.point(null); cinema.point(null); jukebox.point(null); radio.point(null); arc.visible = marker.visible = false; target = null; highlight(null); tv.pointAt(false); dressing.hover(null); }
  for (const h of hands) h.ray.visible = !!h.source && h !== aiming && !h.remote;
  flyHome(now);
  moveHands(dt);
  if (!hands.some((h) => h.remote)) tv.glow(hands.some((h) => h.source && canReach(h)) ? 0.6 : 0);

  if (jump) {
    const t = (now - jump.start) / (jump.where ? 350 : 110); // slower when leaving a place, so the door can open
    if (t >= 1 && !jump.moved) { if (jump.where) arrive(jump.where);
      if (jump.turnTo !== undefined) { turnChairs(jump.turnTo); jump.spot = seatSpot(jump.chair); restRemote(); }
      put(jump.spot); seat = jump.chair; seatPeople(); jump.moved = true; if (jump.where) welcome(jump.spot); showButtons(); }
    blink.material.opacity = clamp(t < 1 ? t : 2.2 - t, 0, 1);
    if (t > 2.2) jump = null;
  }
  blink.visible = !!jump;
  headWorld(at);
  blink.position.copy(at);
  followVisitor(at.x, at.z);

  // If someone really sits down or stands up while in a chair, follow along.
  if (seat && !jump && head.ready) {
    const up = (seat.eyes ?? SEATED_EYES) - SEATED_EYES; oddHeight = at.y < 0.85 || at.y > 1.55 + up ? oddHeight + dt : 0;
    if (oddHeight > 0.5) {
      if (at.y < 0.85) jumpTo({ x: at.x, z: at.z, eyes: seat.eyes ?? SEATED_EYES }, seat);
      else jumpTo(inFrontOf(seat), null);
    }
  }
  if (place === 'construct') { tv.update(now / 1000); updateShow(now / 1000, dt); if (surroundings.update(dt, now / 1000)) lightTheRoom(); }
  updatePeople(now / 1000, at);
  euler.setFromQuaternion(headTurn, 'YXZ'); updateDressing(now / 1000, dt, at, rig.rotation.y + euler.y, euler.x, trackedHands());
  tv.speaker.listen(at, quat.multiplyQuaternions(rig.quaternion, headTurn));
  renderer.render(scene, camera);
}

const vr = $('vr');
let session = null, busy = false;
async function enterVR() {
  cinema.prepare(); jukebox.prepare(); radio.prepare(); // this click is our chance to unlock sound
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
    s.addEventListener('end', leftVR); builder.toggle(false);
    glide = null; if (passing && !passing.moved) arrive(passing.to); passing = null; greeted.clear(); held.clear(); fingers.clear();
    head.ready = false; jump = null; aiming = null;
    pending = { ...(seat ? seatSpot(seat) : Math.abs(me.x) < 0.01 && me.z === START[place].z ? { ...VR_START[place], yaw: me.yaw } : { x: me.x, z: me.z, yaw: me.yaw }), welcome: true };
    await renderer.xr.setSession(s);
    resetSpace = renderer.xr.getReferenceSpace();
    resetSpace?.addEventListener?.('reset', () => { if (seat) pending = seatSpot(seat); });
    if (s.supportedFrameRates && [...s.supportedFrameRates].includes(72)) s.updateTargetFrameRate(72).catch(() => {});
    vr.textContent = 'Leave VR'; startMusic();
  } catch (e) {
    console.warn(e);
    if (session) session.end().catch(() => {});
    $('hint').textContent = 'VR did not start. Please press Enter VR again, and choose Allow if the headset asks.';
  } finally { busy = false; }
}
function leftVR() {
  session = null; for (const h of hands) letGo(h); builder.toggle(false);
  vr.textContent = 'Enter VR';
  rig.updateMatrixWorld(true);
  if (head.ready) { headWorld(at); me.x = at.x; me.z = at.z; me.yaw = rig.rotation.y + head.yaw; }
  if (seat) { me.x = seat.head.x; me.z = seat.head.z; }
  me.pitch = -0.1; me.eyes = seat ? seat.eyes ?? SEATED_EYES : STANDING_EYES;
  for (const h of hands) { if (h.remote) putBack(h); h.holder.visible = false; h.trigger = h.stick = false; h.ray.visible = false; }
  arc.visible = marker.visible = blink.visible = card.visible = false;
  flying = null; tv.remote.position.copy(remoteHome); tv.remote.quaternion.copy(remoteTurn); tv.glow(0); tv.pointAt(false);
  jump = pending = aiming = target = null; highlight(null);
  showButtons();
  setTimeout(resize, 50); // the 3D library restores its own size first
}
vr.onclick = enterVR;

// ---------- Pictures and music ----------
const pictureLight = new THREE.Color(), SHINE = { day: [1, 1, 1], evening: [0.86, 0.72, 0.55], night: [0.34, 0.36, 0.46] }; // picture frames have a little light of their own
function showPictures(now) {
  if (place !== 'construct') return; pictureLight.setRGB(...(SHINE[mine()?.light] ?? SHINE.day)).multiplyScalar(1 - 0.94 * cinema.dark);
  if (builder.refresh(now, pictureLight)) wake(60);
}

// ---------- Go ----------
radio.at(MUSIC); radio.prepare(); radio.at(MUSIC); firstTouch(); // some browsers let it play at once
for (const h of hands) h.ray.visible = false;
resize();
showButtons();
$('message').remove();
$('panel').hidden = false;
let last = performance.now();
renderer.setAnimationLoop((time, frame) => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  blendLeather(dt); showPictures(now / 1000);
  if (builder.tick(dt)) wake(200);
  if (place === 'construct' && jukebox.playing && !calm.matches && builder.spin(dt)) wake(60);
  paintSome(now);
  if (inVR()) vrFrame(now, dt, frame); else screenFrame(now, dt);
});
