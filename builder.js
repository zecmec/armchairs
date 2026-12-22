// The toolkit: adds, moves and changes the things in your own rooms, and remembers them on this device.
import * as THREE from './lib/three.module.js';
import { COVERS, Cover } from './covers.js';
import { files } from './files.js';
import { CLASSICS } from './films.js';
import { ART, hang, plate } from './pictures.js';
import { disc } from './jukebox.js';
import { makePlayer, shapesFor, faceHit, bubble } from './models.js';
import { SONGS, PICTURES, SONG_SHELVES, PICTURE_SHELVES, stockSong } from './stock.js';
import { PICTURE_FOLDER } from './places.js';
import { WALLS, FLOORS, LIGHTS, CEILINGS, HALF, heightOf } from './surroundings.js';
import { LOOKS } from './looks.js';
import { makeFine, wearFinish, readFinish, writeFinish, readySkins, skinPicture, finishesOf, SKINS, SKIN_IDS, FAMILIES, FAMILY_NAMES, FABRICS, lampsAt } from './palette.js';
import { ROOMS } from './rooms.js';
import { cleanSettings, change, choices, summary, NOT_YET } from './settings.js';
import { checkItem, itemShapes, blockShape, loadCatalogue, turnOf, MOST_PARTS, STYLES } from './items.js';

const KEY = 'unimatrix-rooms', MOST_THINGS = 160, MOST_ROOMS = 2, MOST_DETAIL = 360000, GRID = 0.125, REACH = HALF - 0.4;
export const PAINTBOX = ['#f2efe8', '#a9a49c', '#2b2a2a', '#8c1f24', '#c9702e', '#e0b13c', '#3f7a4d', '#2f7f86', '#2d4c8f', '#6b3f86', '#d889a0', '#6d4629'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), copy = (o) => JSON.parse(JSON.stringify(o));

// ---------- What is remembered ----------
const store = { rooms: [], made: [], dressing: 'zebra', lounge: null };
// The two armchairs and the television that every room starts with. They can be moved or taken away.
const KIT = { left: { x: -1.15, z: 0, turn: Math.PI / 2 }, right: { x: 1.15, z: 0, turn: -Math.PI / 2 }, tv: { x: 0, z: -1.3, turn: 0 } };
const KIT_NAMES = { left: 'Left armchair', right: 'Right armchair', tv: 'Television' };
function cleanKit(kit) {
  const out = {}; for (const [k, d] of Object.entries(KIT)) { const v = kit?.[k] ?? d, num = (a, or) => (Number.isFinite(+a) ? +a : or); out[k] = { x: clamp(num(v.x, d.x), -REACH, REACH), y: clamp(num(v.y, 0), 0, 3), z: clamp(num(v.z, d.z), -REACH, REACH), turn: num(v.turn, d.turn), size: 1, gone: v.gone === true }; } return out;
}
const pick = (v, from, or) => (Object.hasOwn(from, v) ? v : or);
function cleanRoom(r) {
  return { id: String(r.id).replace(/[^a-z0-9-]/g, '').slice(0, 40), name: String(r.name ?? 'My room').slice(0, 24), cover: pick(r.cover, COVERS, 'red'), walls: pick(r.walls, WALLS, 'none'), floor: pick(r.floor, FLOORS, 'none'), ceiling: pick(r.ceiling, CEILINGS, 'match'), light: pick(r.light, LIGHTS, 'day'), settings: cleanSettings(r.settings), cinema: r.cinema === true, kit: cleanKit(r.kit),
    things: (Array.isArray(r.things) ? r.things : []).slice(0, MOST_THINGS).map((t) => ({ item: String(t.item), x: +t.x || 0, y: clamp(+t.y || 0, 0, 4.8), z: +t.z || 0, turn: +t.turn || 0, size: clamp(+t.size || 1, 0.25, 4), look: typeof t.look === 'string' ? t.look : '', ...(t.finish ? { finish: writeFinish(readFinish(t.finish)) } : {}) })) };
}
try {
  const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  for (const r of s.rooms ?? []) try { const room = cleanRoom(r); if (room.id && store.rooms.length < MOST_ROOMS) store.rooms.push(room); } catch { /* skip a damaged one */ }
  store.dressing = pick(s.dressing, COVERS, 'zebra');
  if (s.lounge) { store.lounge = { ...cleanRoom(s.lounge), id: 'lounge', changed: true }; }
  for (const m of s.made ?? []) try { store.made.push(checkItem(m)); } catch { /* skip a damaged one */ }
} catch { /* a private window, or nothing saved yet */ }
let canSave = true;
export function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...store, lounge: store.lounge?.changed ? store.lounge : null })); canSave = true; } catch { canSave = false; } }
export const memory = store;
export const freshLounge = () => (store.lounge = { ...cleanRoom({ ...ROOMS.lounge, name: 'The Zebra Lounge' }), id: 'lounge' });
export const roomOf = (id) => (id === 'lounge' ? store.lounge ?? freshLounge() : store.rooms.find((r) => r.id === id));

// kit: the original pieces, each with its group, its box, and `moved`, which is told when it has been put somewhere else
export function makeBuilder({ parent, shaded, grain, woodMap, wingback, jukebox, changed, moved, portrait, kit }) {
  let catalogue = [], sets = [], style = 'all', knitted = [], ready = null, room = null, things = [], chosen = null, tab = 'seat', open = false, note = '', sure = false, past = [], page = 0;
  const cache = new Map(), pictures = new Map(), all = () => [...catalogue, ...store.made], find = (id) => all().find((i) => i.id === id);
  const wood = shaded({ map: woodMap, color: 0x93401f, roughness: 0.4 }), brass = shaded({ color: 0xb08d55, roughness: 0.3, metalness: 1 }), glow = new THREE.MeshBasicMaterial({ color: 0xffe2ad, toneMapped: false });
  const leatherFor = (cover) => { const m = shaded({ roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) }, true, cover); m.emissive.set(0x4a443c); m.emissiveIntensity = 0; return m; };
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xb3262e, toneMapped: false, depthTest: false })); outline.visible = false; outline.renderOrder = 7; parent.add(outline);

  const shapesOf = (recipe) => { if (recipe.player) return shapesFor(recipe.player, shaded).map(([g]) => g); if (!cache.has(recipe.id)) cache.set(recipe.id, recipe.parts[0].shape === 'wingback' ? wingback : itemShapes(recipe)); return cache.get(recipe.id); };
  const blockFor = (recipe) => { const k = recipe.id + '|fine'; if (!cache.has(k)) cache.set(k, blockShape(recipe)); return cache.get(k); };
  function dress(recipe, look, finish) { // the meshes of one item, in its own cover, colour or finish
    if (recipe.player) { const player = makePlayer(recipe.player, shaded, jukebox.material(recipe.player)); return { group: player.group, cover: null, leather: null, paint: null, usesCover: false, usesColour: false, screen: player.screen, player }; }
    const g_ = shapesOf(recipe), group = new THREE.Group(), every = !!g_[3] && readFinish(finish).every, g = every ? [...g_.slice(0, 3), null, g_[4], blockFor(recipe), g_[6]] : g_, usesCover = !!g[0], usesColour = !!g_[3], cover = usesCover ? new Cover(look) : null;
    const leather = cover && leatherFor(cover), paint = usesColour && shaded({ vertexColors: true, roughness: 0.62, color: /^#/.test(look) ? look : recipe.kind === 'made' ? '#ffffff' : PAINTBOX[0] });
    const fine = g[5] || g[6] ? makeFine(shaded) : null, glass = g[6] ? makeFine(shaded, true) : null; if (fine) { readySkins(recipe.parts.map((p) => p.paint)); wearFinish(fine, finish); }
    [leather, wood, brass, paint, glow, fine, glass].forEach((m, i) => { if (g[i]) { const mesh = new THREE.Mesh(g[i], m); if (i === 5) mesh.userData.fine = true; if (i === 6) mesh.renderOrder = 4; group.add(mesh); } });
    let screen = null;
    if (recipe.does) { screen = plate(); screen.userData.flat = true; screen.scale.set(...recipe.screen.size, 1); screen.position.fromArray(recipe.screen.at); group.add(screen); }
    return { group, cover, leather, paint, usesCover, usesColour, screen, fine, glass };
  }
  const local = new THREE.Box3(), size = new THREE.Vector3(), middle = new THREE.Vector3();
  function settle(o) { // puts the meshes where the data says, and works out the space they fill
    const d = o.data, hangs = o.recipe.hangs; if (hangs === 'floor') d.y = Math.max(0, -o.box.min.y * d.size); else if (hangs === 'ceiling') d.y = Math.max(0, topOf() - o.box.max.y * d.size); o.group.position.set(d.x, d.y, d.z); o.group.rotation.y = d.turn; o.group.scale.setScalar(d.size); o.group.updateMatrixWorld(true);
    o.inverse.copy(o.group.matrixWorld).invert(); o.space.copy(o.box).applyMatrix4(o.group.matrixWorld);
    if (o.seat) { const s = o.recipe.seat, h = o.head.set(s.at[0], 0, s.at[1]).applyMatrix4(o.group.matrixWorld); h.y = 0; o.yaw = d.turn + Math.PI; o.eyes = d.y + s.eyes * (0.4 + 0.6 * d.size); o.front.set(h.x + Math.sin(d.turn) * 0.95, 0, h.z + Math.cos(d.turn) * 0.95); }
    if (o.kit) kit[o.kit].moved(d); if (o === chosen) mark(); if (o.recipe.light) relight();
  }
  const topOf = () => heightOf(room?.walls ?? 'none');
  function relight() { // tells everything where the lamps are. Only the eight strongest cast light
    const l = things.filter((o) => o.recipe.light).map((o) => { const d = o.data, out = o.recipe.hangs === 'wall' ? 0.22 : 0; return [d.x + Math.sin(d.turn) * out, d.y + o.recipe.light[0] * d.size, d.z + Math.cos(d.turn) * out, o.recipe.light[1] * d.size]; }).sort((a, b) => b[3] - a[3]); lampsAt.value.forEach((v, i) => { if (l[i]) v.set(...l[i]); else v.set(0, 0, 0, 0); });
  }
  // During a film, whatever stands between the armchairs and the big screen is out of sight: curtains, a piano, pictures on that wall.
  let aside = [], showing = false;
  function makeWay(screen) {
    if (showing === !!screen) return; showing = !!screen; for (const o of aside) o.group.visible = true; aside = [];
    if (screen) { const way = new THREE.Box3(new THREE.Vector3(-screen.w / 2, screen.y - screen.h / 2 + 0.35, screen.z - 0.3), new THREE.Vector3(screen.w / 2, screen.y + screen.h / 2, -1.45)); aside = things.filter((o) => !o.kit && o.space.intersectsBox(way)); for (const o of aside) o.group.visible = false; }
    knit();
  }
  // While nobody is building, everything that shares the one material is joined into a few big pieces, which a headset draws much faster.
  function unknit() { for (const m of knitted) { parent.remove(m); m.geometry.dispose(); } if (knitted.length) { knitted[0].material.dispose(); for (const o of things) for (const m of o.group.children) if (m.userData.fine) m.visible = true; } knitted = []; }
  function knit() {
    unknit(); if (open || held || sliding) return; const corners = [[], [], [], []]; for (const o of things) if (!aside.includes(o)) for (const m of o.group.children) if (m.userData.fine) corners[(o.data.x > 0 ? 1 : 0) + (o.data.z > 0 ? 2 : 0)].push([o, m]);
    if (corners.flat().length < 3) return; const material = makeFine(shaded), v = new THREE.Vector3(), n = new THREE.Matrix3();
    for (const list of corners) { if (!list.length) continue; let points = 0, count = 0; for (const [, m] of list) { points += m.geometry.attributes.position.count; count += m.geometry.index.count; }
      const out = {}, sizes = { position: 3, normal: 3, lay: 2, skin: 2, tone: 3, bake: 4 }; for (const k in sizes) out[k] = new Float32Array(points * sizes[k]); const index = new Uint32Array(count); let at = 0, to = 0;
      for (const [o, m] of list) { const a = m.geometry.attributes, c = a.position.count, w = m.matrixWorld, f = o.fine; n.getNormalMatrix(w); for (const k of ['lay', 'bake', 'skin', 'tone']) out[k].set(a[k].array, at * sizes[k]);
        for (let i = 0; i < c; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(w).toArray(out.position, (at + i) * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(n).normalize().toArray(out.normal, (at + i) * 3);
          const j = at + i, fam = out.skin[j * 2 + 1], every = f.every.value, other = every >= 0 && fam < 6 ? every : fam < 5 ? f.swap.value[fam] : -1; if (other >= 0) out.skin[j * 2] = other; if (fam === 3 && f.dye.value.w > 0.5 && every < 0) out.tone.set([f.dye.value.x, f.dye.value.y, f.dye.value.z], j * 3); else if (other >= 0 && fam !== 3) out.tone.set([1, 1, 1], j * 3); }
        const src = m.geometry.index.array; for (let i = 0; i < src.length; i++) index[to++] = src[i] + at; at += c; m.visible = false; }
      const g = new THREE.BufferGeometry(); for (const k in sizes) g.setAttribute(k, new THREE.BufferAttribute(out[k], sizes[k])); g.setIndex(new THREE.BufferAttribute(index, 1)); const mesh = new THREE.Mesh(g, material); parent.add(mesh); knitted.push(mesh); }
  }

  function addKit(key, data) { // an original piece: it is already in the room, so it is only shown and put in its place
    const { group, box } = kit[key], o = { data, kit: key, group, recipe: { id: `kit-${key}`, name: KIT_NAMES[key], kind: 'kit', parts: [] }, inverse: new THREE.Matrix4(), space: new THREE.Box3(), box: box.clone(), hung: false, seat: false };
    group.visible = !data.gone; if (data.gone) { kit[key].moved(data); return null; } things.push(o); settle(o); return o;
  }
  function showKit(k) { things = things.filter((o) => !o.kit); const all = k ?? cleanKit(); for (const key in KIT) addKit(key, all[key]); }
  function mark() { outline.visible = open && !!chosen; if (!outline.visible) return; chosen.box.getSize(size); chosen.box.getCenter(middle); outline.scale.copy(size).multiplyScalar(chosen.data.size * 1.02); outline.position.copy(middle).applyMatrix4(chosen.group.matrixWorld); outline.rotation.y = chosen.data.turn; }
  function add(data) {
    const recipe = find(data.item); if (!recipe) return null;
    const o = { data, recipe, ...dress(recipe, data.look, data.finish), stands: recipe.hangs === 'floor', inverse: new THREE.Matrix4(), space: new THREE.Box3(), box: new THREE.Box3(), hung: !!recipe.hang, does: recipe.does, seat: !!recipe.seat, head: new THREE.Vector3(), front: new THREE.Vector3(), yaw: 0, eyes: 1.17 };
    if (o.player) o.box.copy(o.player.box); else for (const m of o.group.children) { if (m === o.screen) continue; m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); o.box.union(m.geometry.boundingBox); }
    parent.add(o.group); things.push(o); settle(o); return o;
  }
  const isJuke = (o) => o?.does === 'jukebox', standing = () => things.filter((o) => !o.hung || o.stands), snaps = (o) => ['block', 'made', 'part'].includes(o.recipe.kind) && !o.kit, walled = () => (room?.walls ?? 'none') !== 'none';
  function drop(o) { if (o.kit) { o.group.visible = false; kit[o.kit].moved(o.data); things = things.filter((t) => t !== o); return; } parent.remove(o.group); o.leather?.dispose(); o.fine?.dispose(); o.glass?.dispose(); if (o.paint) o.paint.dispose(); if (o.screen) { o.screen.geometry.dispose(); if (!isJuke(o)) o.screen.material.dispose(); } things = things.filter((t) => t !== o); }
  const added = () => things.filter((o) => !o.kit);
  let absent = []; // things in this room that this edition of the toolkit does not have. They are not shown, but they are not forgotten either
  const contents = () => [...added().map((o) => o.data), ...absent];
  function show(r) { unknit(); for (const o of added()) drop(o); chosen = null; absent = ready && catalogue.length ? (r?.things ?? []).filter((d) => !find(d.item)) : []; showKit(r?.kit); for (const d of r?.things ?? []) if (!absent.includes(d)) add(d); if (r) r.things = contents(); mark(); relight(); }
  // How far something may go: right up to the walls, but not through them.
  const inside = (o, x, z) => { if (!walled()) return [clamp(x, -REACH, REACH), clamp(z, -REACH, REACH)]; const d = o.data, s = o.space, L = HALF - 0.01, fit = (v, lo, hi) => (lo > hi ? 0 : clamp(v, lo, hi)); return [fit(x, d.x - s.min.x - L, d.x - s.max.x + L), fit(z, d.z - s.min.z - L, d.z - s.max.z + L)]; };

  // ---------- Changes ----------
  // The plain construct always stays plain: the first change there starts a room of your own.
  function own() {
    if (room) return true;
    if (store.rooms.length >= MOST_ROOMS) { note = 'You already have two rooms. Go into one to change it, or delete one first.'; changed('note'); return false; }
    const n = store.rooms.some((r) => r.name === 'My room') ? 'My second room' : 'My room';
    room = cleanRoom({ id: 'own-' + Date.now().toString(36), name: n, cover: api.startCover(), things: [] }); store.rooms.push(room); past = []; for (const o of things) if (o.kit) room.kit[o.kit] = o.data;
    note = `This is now “${n}”. It has its own door in The Wood between the Worlds.`; changed('new'); return true;
  }
  const remember = () => { past.push(JSON.stringify(room)); if (past.length > 40) past.shift(); };
  function done(what = 'things') { room.things = contents(); for (const o of things) if (o.kit) room.kit[o.kit] = o.data; if (room.id === 'lounge') room.changed = true; relight(); save(); if (!canSave) note = 'This browser will not let the page save. Your room will be lost when you close it.'; changed(what); }
  const tall = (o) => o.space.max.y - o.space.min.y;
  function freeSpot(at, me) { // near where you are looking, but not inside something else
    const w = (me.space.max.x - me.space.min.x) / 2 + 0.08, h = (me.space.max.z - me.space.min.z) / 2 + 0.08, others = standing().filter((o) => o !== me);
    const p = { x: clamp(at.x, -REACH, REACH), z: clamp(at.z, -REACH, REACH) };
    for (let i = 0; i < 90; i++) { const r = 0.27 * Math.sqrt(i), a = i * 2.4, x = clamp(p.x + Math.cos(a) * r, -REACH, REACH), z = clamp(p.z + Math.sin(a) * r, -REACH, REACH); if (![[0, 0], [w, h], [-w, h], [w, -h], [-w, -h]].some(([a, b]) => api.blocked(x + a, z + b)) && !others.some((o) => x + w > o.space.min.x && x - w < o.space.max.x && z + h > o.space.min.z && z - h < o.space.max.z)) return { x, z }; }
    return p;
  }
  // Small headsets can only draw so much at once.
  const detail = (o) => o.kit ? 0 : o.group.children.reduce((s, m) => s + m.geometry.index.count / 3, 0);
  function full(extra) { if (added().length < MOST_THINGS && things.reduce((s, o) => s + detail(o), 0) + extra <= MOST_DETAIL) return false; note = 'This room is full for now, so that it stays smooth in the headset. Remove something to make space.'; changed('note'); return true; }
  const snap = (v) => Math.round(v / GRID) * GRID;
  function place(id) {
    const recipe = find(id); if (!recipe || !own()) return; unknit();
    if (full(shapesOf(recipe).reduce((s, g) => s + (g ? g.index.count / 3 : 0), 0))) return;
    remember(); const v = api.viewpoint(), seat = recipe.kind === 'seat', step = recipe.kind === 'part' ? Math.PI / 2 : Math.PI / 12;
    const o = add({ item: id, x: 0, y: 0, z: 0, turn: seat || recipe.fine ? Math.round(v.facing / step) * step : 0, size: 1, look: seat || usesCoverOf(recipe) ? pick(recipe.look, COVERS, room.cover) : recipe.does === 'picture' ? (PICTURES['starry-night'] ? 'art:starry-night' : 'art:zebra') : recipe.kind === 'made' || recipe.does || recipe.fine ? '' : lastColour });
    if (recipe.hangs === 'ceiling') { const s = aloft(v, o); [o.data.x, o.data.z] = inside(o, s.x, s.z); settle(o); note = 'It hangs from the ceiling. Point at it and drag to move it.'; chosen = o; mark(); return done(); }
    if (o.hung) { hangNew(o, v); note = ''; chosen = o; mark(); return done(); } if (recipe.does) o.data.turn = Math.round(v.facing / (Math.PI / 12)) * Math.PI / 12;
    const s = freeSpot(v, o); [o.data.x, o.data.z] = inside(o, snap(s.x), snap(s.z)); settle(o); note = ''; chosen = o; mark(); done();
  }
  const usesCoverOf = (r) => r.parts.some((p) => p.paint === 'cover');
  const aloft = (v, o) => { for (let i = 0; i < 40; i++) { const r = 0.5 * Math.sqrt(i), a = i * 2.4, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (!things.some((p) => p !== o && p.recipe.hangs === 'ceiling' && Math.hypot(p.data.x - x, p.data.z - z) < 0.9)) return { x, z }; } return v; };
  function placeSet(id) { // several things at once, arranged in front of you or against the wall you are looking at
    const s = sets.find((s) => s.id === id); if (!s || !own()) return; unknit(); const recipes = s.things.map((t) => find(t.item)).filter(Boolean);
    if (added().length + recipes.length > MOST_THINGS || full(recipes.reduce((n, r) => n + shapesOf(r).reduce((m, g) => m + (g ? g.index.count / 3 : 0), 0), 0))) { note ||= 'There is not enough space left in this room for all of that.'; return changed('note'); }
    remember(); const v = api.viewpoint(), turn = Math.round(v.facing / (Math.PI / 2)) * Math.PI / 2, c = Math.cos(turn), q = Math.sin(turn), far = walled() ? 0 : 2.6; let bx = v.ex - q * far, bz = v.ez - c * far;
    if (walled()) { bx = Math.abs(q) > 0.5 ? -Math.sign(q) * HALF : clamp(v.ex, -2.5, 2.5); bz = Math.abs(c) > 0.5 ? -Math.sign(c) * HALF : clamp(v.ez, -2.5, 2.5); }
    for (const t of s.things) { const r = find(t.item); if (!r) continue; const o = add({ item: t.item, x: bx + t.x * c + t.z * q, y: t.y, z: bz - t.x * q + t.z * c, turn: turn + t.turn, size: 1, look: pick(t.look, COVERS, pick(r.look, COVERS, usesCoverOf(r) ? room.cover : r.fine ? '' : lastColour)), ...(t.finish ? { finish: writeFinish(readFinish(t.finish)) } : {}) }); if (o && !o.hung) { [o.data.x, o.data.z] = inside(o, o.data.x, o.data.z); settle(o); } }
    note = `${s.name} added. Each piece can be moved by itself. Undo takes it all away again.`; choose(null); done();
  }
  function wearLook(id) { const l = LOOKS[id]; if (!l || !own()) return; remember(); for (const k of ['walls', 'floor', 'ceiling', 'light', 'cover']) room[k] = l[k]; api.choseCover(l.cover); if (l.style !== '') style = l.style ?? id; note = l.style === '' ? 'Plain white again. The things you added are still here.' : `${l.name}. The other tabs now show things to match.`; for (const o of things) if (o.recipe.hangs) settle(o); done('look'); }
  // ---------- Hanging things on walls ----------
  const flatRay = new THREE.Ray(), span = (o, k) => (o.box.max[k] - o.box.min[k]) / 2 * o.data.size;
  function wallAt(ray, o) { // where a straight line meets a wall, a block or a screen you have built
    let best = null, least = 30; const w = span(o, 'x'), h = span(o, 'y');
    if (walled()) for (let i = 0; i < 4; i++) {
      const turn = i * Math.PI / 2, nx = Math.sin(turn), nz = Math.cos(turn), d = ray.direction.x * nx + ray.direction.z * nz; if (d > -0.001) continue; // the wall faces along (nx, nz)
      const far = (-HALF - (ray.origin.x * nx + ray.origin.z * nz)) / d; if (far <= 0 || far >= least) continue; least = far;
      const x = ray.origin.x + ray.direction.x * far, z = ray.origin.z + ray.direction.z * far, along = clamp(x * nz - z * nx, w - HALF, HALF - w);
      best = { x: along * nz - nx * (HALF - 0.004), z: -along * nx - nz * (HALF - 0.004), y: clamp(ray.origin.y + ray.direction.y * far, h + 0.04, topOf() - h - 0.04), turn, wall: true };
    }
    for (const p of things) { if (p === o || p.hung || p.seat || p.does || p.kit) continue; flatRay.copy(ray).applyMatrix4(p.inverse); if (!flatRay.intersectBox(p.box, hit)) continue;
      const lx = hit.x, lz = hit.z, b = p.box, side = [[b.max.z - lz, 0], [lx - b.min.x, -Math.PI / 2], [lz - b.min.z, Math.PI], [b.max.x - lx, Math.PI / 2]].sort((a, c) => a[0] - c[0])[0]; if (side[0] > 0.002) continue;
      hit.applyMatrix4(p.group.matrixWorld); const far = hit.distanceTo(ray.origin); if (far >= least) continue; least = far; const turn = p.data.turn + side[1]; best = { x: hit.x + Math.sin(turn) * 0.004, y: hit.y, z: hit.z + Math.cos(turn) * 0.004, turn }; }
    return best;
  }
  function hangNew(o, v) { // on the wall in front of you, or in the air if there is none, beside anything already there
    const ray = new THREE.Ray(new THREE.Vector3(v.ex, 1.5, v.ez), new THREE.Vector3(-Math.sin(v.facing), 0, -Math.cos(v.facing))), d = o.data, base = wallAt(ray, o) ?? { x: v.ex - Math.sin(v.facing) * 2.2, y: 1.5, z: v.ez - Math.cos(v.facing) * 2.2, turn: v.facing };
    for (let i = 0; i < 60; i++) { const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12, w = span(o, 'x'), most = HALF - w; d.turn = base.turn; d.y = base.y; d.x = base.x + Math.cos(d.turn) * s; d.z = base.z - Math.sin(d.turn) * s; if (base.wall && Math.abs(d.x * Math.cos(d.turn) - d.z * Math.sin(d.turn)) > most) continue; settle(o); if (!things.some((p) => p !== o && p.hung && p.space.clone().expandByScalar(0.05).intersectsBox(o.space))) return; }
    Object.assign(d, { x: base.x, y: base.y, z: base.z }); settle(o);
  }
  function carryAloft(ray) { // along the ceiling
    const { o } = held, d = o.data, up = ray.direction.y; if (up < 0.03) return; const flat = Math.hypot(ray.direction.x, ray.direction.z), t = Math.min((held.high - ray.origin.y) / up, 9 / Math.max(flat, 0.01)); if (t <= 0) return;
    const [x, z] = inside(o, ray.origin.x + ray.direction.x * t + held.dx, ray.origin.z + ray.direction.z * t + held.dz); if (Math.abs(x - d.x) + Math.abs(z - d.z) < 0.003) return; d.x = x; d.z = z; held.moved = true; settle(o); moved();
  }
  function carryHung(ray) {
    if (held.o.recipe.hangs === 'ceiling') return carryAloft(ray);
    const { o } = held, d = o.data, spot = wallAt(ray, o); let to = spot;
    if (!to) { const flat = Math.hypot(ray.direction.x, ray.direction.z) || 0.01, x = ray.origin.x + ray.direction.x / flat * held.far, z = ray.origin.z + ray.direction.z / flat * held.far; to = { x, z, y: clamp(ray.origin.y + ray.direction.y / flat * held.far, 0.3, 3.2), turn: Math.atan2(ray.origin.x - x, ray.origin.z - z) }; }
    const c = Math.cos(to.turn), s = Math.sin(to.turn), h = span(o, 'y'); let x = to.x - c * held.side, z = to.z + s * held.side, y = to.y - held.up;
    if (to.wall) { const w = span(o, 'x'), along = clamp(x * c - z * s, w - HALF, HALF - w); x = along * c - s * (HALF - 0.004); z = -along * s - c * (HALF - 0.004); y = clamp(y, h + 0.04, topOf() - h - 0.04); } else y = clamp(y, h, 3.5);
    if (Math.abs(x - d.x) + Math.abs(y - d.y) + Math.abs(z - d.z) < 0.003) return;
    Object.assign(d, { x, y, z, turn: to.turn }); held.moved = true; settle(o); moved();
  }
  let lastColour = PAINTBOX[0];
  function join() { // the chosen block and everything touching it become one new item
    const all = things.filter((o) => (o.usesColour || o.recipe.kind === 'made') && !o.seat && !o.usesCover && !o.does && !o.kit), group = [chosen], near = (a, b) => a.space.clone().expandByScalar(0.02).intersectsBox(b.space);
    if (!all.includes(chosen)) { note = 'Only blocks can be joined.'; return changed('note'); }
    for (let i = 0; i < group.length; i++) for (const o of all) if (!group.includes(o) && near(group[i], o)) group.push(o);
    if (group.length < 2) { note = 'Put some blocks so that they touch, then choose Join.'; return changed('note'); }
    const whole = new THREE.Box3(); for (const o of group) whole.union(o.space); whole.getCenter(middle);
    const parts = group.flatMap((o) => { const q = o.group.quaternion, tint = new THREE.Color(o.paint ? o.paint.color : 0xffffff); return o.recipe.parts.map((p) => {
      const at = new THREE.Vector3(...p.at).applyMatrix4(o.group.matrixWorld), e = new THREE.Euler().setFromQuaternion(q.clone().multiply(turnOf(p.turn)), 'YXZ');
      const worn = p.paint === 'colour' && readFinish(o.data.finish).every; return { ...p, ...(worn ? { paint: worn } : {}), size: p.size.map((s) => s * o.data.size), round: (p.round || 0) * o.data.size, at: [at.x - middle.x, at.y - whole.min.y, at.z - middle.z], turn: [e.x, e.y, e.z].map((a) => a * 180 / Math.PI), colour: '#' + new THREE.Color(p.colour).multiply(tint).getHexString(), ...(worn ? { colour: '#ffffff' } : {}) };
    }); });
    if (parts.length > MOST_PARTS) { note = `That is ${parts.length} pieces. One item can have up to ${MOST_PARTS}.`; return changed('note'); }
    remember(); const recipe = checkItem({ id: 'made-' + Date.now().toString(36), name: `My item ${store.made.length + 1}`, kind: 'made', maker: 'You', parts }), at = { x: middle.x, y: whole.min.y, z: middle.z };
    store.made.push(recipe); for (const o of group) drop(o); chosen = add({ item: recipe.id, ...at, turn: 0, size: 1, look: '' }); note = `Joined ${group.length} pieces. You will also find it under “My items”.`; mark(); done();
  }
  const ACTIONS = {
    left: () => { chosen.data.turn += Math.PI / 12; }, right: () => { chosen.data.turn -= Math.PI / 12; },
    bigger: () => { chosen.data.size = Math.min(4, chosen.data.size * 1.25); }, smaller: () => { chosen.data.size = Math.max(0.25, chosen.data.size / 1.25); },
    nearer: () => { chosen.data.x += Math.sin(chosen.data.turn) * 0.25; chosen.data.z += Math.cos(chosen.data.turn) * 0.25; }, farther: () => { chosen.data.x -= Math.sin(chosen.data.turn) * 0.25; chosen.data.z -= Math.cos(chosen.data.turn) * 0.25; },
    higher: () => { chosen.data.y = Math.min(3, chosen.data.y + GRID); }, lower: () => { chosen.data.y = Math.max(0, chosen.data.y - GRID); },
  };
  function act(id) {
    if (id !== 'delete' && id !== 'forget') sure = false; note = ''; if (sliding) stop(); if (id === 'remove') held = null;
    if (id === 'close') return api.toggle(false);
    if (id === 'back') { if (tab === 'cinema') tab = 'media'; choose(null); return changed('note'); }
    if (id === 'undo') { const last = past.pop(); if (last && room) { const was = cleanRoom(JSON.parse(last)); Object.assign(room, was); show(room); if (room.id === 'lounge') room.changed = true; save(); changed('look'); changed('things'); } return; }
    if (id === 'delete' && room?.id === 'lounge') { if (!sure) { sure = true; note = 'Put the Zebra Lounge back as it was at the start? Everything you changed here will be lost.'; return changed('note'); } sure = false; past = []; room = freshLounge(); show(room); save(); note = 'The Zebra Lounge is back as it was.'; changed('look'); return changed('things'); }
    if (id === 'delete') { if (!room) return; if (!sure) { sure = true; note = `Delete “${room.name}” and everything in it? This cannot be undone.`; return changed('note'); } const r = room; sure = false; store.rooms = store.rooms.filter((o) => o !== r); show(null); room = null; past = []; save(); return changed('deleted'); }
    if (id.startsWith('files-')) { const kind = id.slice(6); if (api.inVR()) { note = `Leave VR to add your ${kind}s: the headset has to show you its own list of files.`; return changed('note'); } return api.askFiles(kind); }
    if (id === 'forget') return forget();
    if (id === 'no-cinema') { if (!room) return; remember(); room.cinema = false; tab = 'media'; return done('look'); }
    if (id === 'watch') return api.watch();
    if (!chosen) return;
    if (id === 'join') return join();
    if (chosen.kit && ['copy', 'bigger', 'smaller'].includes(id)) return;
    if (id === 'copy') { if (full(detail(chosen))) return; remember(); const d = copy(chosen.data); if (chosen.hung) { const w = span(chosen, 'x') * 2 + 0.08; d.x += Math.cos(d.turn) * w; d.z -= Math.sin(d.turn) * w; } else d.x = clamp(d.x + snap(Math.max(GRID, chosen.space.max.x - chosen.space.min.x)), -REACH, REACH); choose(add(d)); return done(); }
    if ((id === 'remove' || ACTIONS[id]) && !own()) return; // moving an original piece in the plain construct starts a room of your own
    if (id === 'remove') { remember(); const o = chosen; chosen = null; if (o.kit) o.data.gone = true; drop(o); mark(); return done(); }
    if (ACTIONS[id]) { remember(); ACTIONS[id](); settle(chosen); done(); }
  }
  // ---------- Your own files ----------
  const shownPhoto = () => (chosen?.does === 'picture' && chosen.data.look.startsWith('photo:') ? chosen.data.look.slice(6) : null);
  const current = () => files.find(isJuke(chosen) ? jukebox.song : tab === 'cinema' && !chosen ? film : shownPhoto());
  let film = null, adding = false;
  async function forget() { // deletes one of your own files from this device
    const f = current(); if (!f) return; if (sure !== f.id) { sure = f.id; note = `Delete “${f.name}” from this browser? It will go from all your rooms. Your original file is not touched.`; return changed('note'); }
    sure = false; if (f.kind === 'song') jukebox.gone(f.id); await files.remove(f.id); if (chosen?.data.look === `photo:${f.id}`) { chosen.data.look = 'art:zebra'; done('note'); } api.filesChanged(f.kind); note = 'Deleted.'; changed('note');
  }
  async function addFiles(kind, list) {
    if (!list.length || adding) return; adding = true; if (kind !== 'film') shelf[kind === 'song' ? 'song' : 'picture'] = 'mine'; const into = chosen; let r;
    try { r = await files.add(kind, list, (n, of) => { note = `Adding ${n} of ${of}…`; changed('note'); }); } finally { adding = false; }
    note = r.note || (r.added.length === 1 ? `Added “${r.added[0].name}”.` : `Added ${r.added.length} ${kind}s.`); const f = r.added[0];
    if (f && kind === 'photo' && into?.does === 'picture' && things.includes(into)) { remember(); into.data.look = `photo:${f.id}`; done('note'); } if (f && kind === 'film') film = f.id;
    api.filesChanged(kind); changed('note');
  }
  function choose(o) { if (o !== chosen) { shelf.picture = shelf.song = null; } chosen = o; page = 0; mark(); }

  // ---------- Moving things about ----------
  const hit = new THREE.Vector3(), best = new THREE.Vector3(), plane = new THREE.Plane(), UP = new THREE.Vector3(0, 1, 0), near = new THREE.Ray();
  let held = null, sliding = null;
  function look(ray, far = 25, withKit = open) { // which thing a straight line meets first. The original pieces only answer while the toolkit is open
    let found = null, least = far;
    for (const o of things) { if (o.kit && !withKit) continue; near.copy(ray).applyMatrix4(o.inverse); if (!near.intersectBox(o.box, hit)) continue; hit.applyMatrix4(o.group.matrixWorld); const d = hit.distanceTo(ray.origin); if (d < least) { least = d; found = o; best.copy(hit); } }
    return found && { thing: found, at: best.clone(), far: least };
  }
  function lift(o, ray) { if (sliding) stop(); unknit(); const l = look(ray), y = l?.thing === o ? l.at.y - o.data.y : 0; choose(o); held = { o, y, high: l?.at.y ?? topOf(), dx: l ? o.data.x - l.at.x : 0, dz: l ? o.data.z - l.at.z : 0, before: JSON.stringify(room), moved: false, side: o.hung && l?.thing === o ? (l.at.x - o.data.x) * Math.cos(o.data.turn) - (l.at.z - o.data.z) * Math.sin(o.data.turn) : 0, up: o.hung ? y : 0, far: l ? Math.max(0.6, Math.hypot(l.at.x - ray.origin.x, l.at.z - ray.origin.z)) : 2, x: null, z: null, vx: 0, vz: 0, when: 0 }; }
  const under = (o) => { let y = 0; for (const p of standing()) if (p !== o && p.space.max.y <= o.data.y + 0.03 && p.space.min.x < o.data.x && p.space.max.x > o.data.x && p.space.min.z < o.data.z && p.space.max.z > o.data.z) y = Math.max(y, p.space.max.y); return y; };
  function stop() { // a thrown thing has come to rest
    const { o, before } = sliding, d = o.data; sliding = null; if (snaps(o)) [d.x, d.z] = inside(o, snap(d.x), snap(d.z)); d.y = under(o); settle(o); past.push(before); done(); knit();
  }
  function tick(dt) { // slides a thrown thing along until it slows down or meets something
    if (!sliding) return false; const { o } = sliding, d = o.data, x = d.x, z = d.z, k = Math.exp(-dt * 3.2);
    const bump = () => api.fixed().some((b) => !sliding.touching.has(b) && b.max.y > d.y + 0.04 && b.intersectsBox(o.space)) || standing().some((p) => p !== o && p.space.max.y > d.y + 0.04 && p.space.min.y < o.space.max.y - 0.04 && !sliding.touching.has(p) && p.space.intersectsBox(o.space));
    const wantX = x + sliding.vx * dt, wantZ = z + sliding.vz * dt, [okX, okZ] = inside(o, wantX, wantZ), atX = okX !== wantX, atZ = okZ !== wantZ; d.x = okX; settle(o); if (bump()) { d.x = x; sliding.vx *= -0.25; }
    d.z = okZ; settle(o); if (bump()) { d.z = z; sliding.vz *= -0.25; }
    if (atX) sliding.vx *= -0.25; if (atZ) sliding.vz *= -0.25; sliding.vx *= k; sliding.vz *= k;
    const floor = under(o); if (d.y > floor) { sliding.fall += 9.8 * dt; d.y = Math.max(floor, d.y - sliding.fall * dt); } else sliding.fall = 0;
    settle(o); moved(); if (Math.hypot(sliding.vx, sliding.vz) < 0.06 && d.y <= floor) stop(); return true;
  }
  function carry(ray) {
    if (!held) return; if (held.o.hung) return carryHung(ray); const now = performance.now(), dt = held.when ? Math.min(0.1, (now - held.when) / 1000) : 0; held.when = now; const { o } = held, d = o.data; let y = null, x, z, least = 30;
    for (const other of standing()) { // resting on top of, or beside, something else
      if (other === o || !ray.intersectBox(other.space, hit)) continue; const far = hit.distanceTo(ray.origin); if (far >= least) continue; least = far;
      const s = other.space, hx = (o.space.max.x - o.space.min.x) / 2, hz = (o.space.max.z - o.space.min.z) / 2;
      if (hit.y > s.max.y - 0.01) { x = hit.x; z = hit.z; y = s.max.y; }
      else { y = s.min.y; const e = [[Math.abs(hit.x - s.max.x), s.max.x + hx, hit.z], [Math.abs(hit.x - s.min.x), s.min.x - hx, hit.z], [Math.abs(hit.z - s.max.z), hit.x, s.max.z + hz], [Math.abs(hit.z - s.min.z), hit.x, s.min.z - hz]].sort((a, b) => a[0] - b[0])[0]; x = e[1]; z = e[2]; }
    }
    plane.setFromNormalAndCoplanarPoint(UP, best.set(0, held.y, 0));
    // Pointing at or above the horizon sends it to the far end rather than nowhere.
    const flat = Math.hypot(ray.direction.x, ray.direction.z) || 0.01, down = ray.origin.y - held.y, far = ray.direction.y < -0.001 && down > 0 ? Math.min(8, down / -ray.direction.y * flat) : 8;
    if (Math.hypot(far, down) < least) { x = ray.origin.x + ray.direction.x / flat * far + held.dx; z = ray.origin.z + ray.direction.z / flat * far + held.dz; y = 0; }
    if (y === null || y > 3) return;
    [x, z] = inside(o, x, z); // smoothed, so that a shaky hand does not show
    if (held.x === null) { held.x = d.x; held.z = d.z; }
    if (dt) { const k = 1 - Math.exp(-dt * 25), px = held.x, pz = held.z, q = 1 - Math.exp(-dt * 14); held.x += (x - px) * k; held.z += (z - pz) * k; held.vx += ((held.x - px) / dt - held.vx) * q; held.vz += ((held.z - pz) / dt - held.vz) * q; if (y === 0) { x = held.x; z = held.z; } }
    const block = snaps(o), [nx, nz] = inside(o, block ? snap(x) : x, block ? snap(z) : z);
    if (Math.abs(nx - d.x) + Math.abs(nz - d.z) + Math.abs(y - d.y) < 0.004) return;
    if (!room) { if (!own()) { held = null; return; } held.before = JSON.stringify(room); }
    d.x = nx; d.y = y; d.z = nz; held.moved = true; settle(o); moved();
  }
  function release() {
    if (!held) return; const h = held, v = performance.now() - h.when < 120 ? Math.hypot(h.vx, h.vz) : 0; held = null; if (!open) chosen = null;
    if (h.moved && v > 1.3) { const s = Math.min(1.4, 8 / v); sliding = { o: h.o, vx: h.vx * s, vz: h.vz * s, fall: 0, before: h.before, touching: new Set([...things.filter((p) => p !== h.o && p.space.intersectsBox(h.o.space)), ...api.fixed().filter((b) => b.intersectsBox(h.o.space))]) }; moved(); return; }
    if (h.moved) { past.push(h.before); done(); } else changed('note'); knit(); }

  // ---------- What the toolkit shows ----------
  // The same list of buttons is drawn on the page and on the board in VR.
  const TABS = [['looks', 'Whole looks'], ['room', 'Walls & floors'], ['part', 'Building'], ['seat', 'Seats'], ['table', 'Tables'], ['bar', 'Bar'], ['stage', 'Stage'], ['light', 'Lighting'], ['deco', 'Decoration'], ['media', 'Art & media'], ['cover', 'Armchairs'], ['made', 'My items'], ['here', 'What’s here'], ['privacy', 'Privacy']];
  // A shelf with nothing on it is not shown. Some editions of the toolkit hold more than others.
  const stocked = (id) => (id === 'looks' ? Object.keys(LOOKS).length > 1 || sets.length > 0 : !['table', 'bar', 'stage', 'light', 'deco'].includes(id) || all().some((i) => i.kind === id));
  const SHELVED = ['part', 'seat', 'table', 'bar', 'stage', 'light', 'deco'], FABRIC_NAMES = ['Crimson', 'Plum', 'Gold', 'Emerald', 'Sapphire', 'Teal', 'Cream', 'Rose', 'Violet', 'Rust', 'Black', 'White'];
  // The things on one shelf, those for the chosen time and place first come, under headings when everything is shown.
  function shelfOf(kind) {
    const all_ = all().filter((i) => i.kind === kind), tile = (i, group) => ({ id: `add:${i.id}`, group, label: i.name, picture: pictures.get(i.id) }), heads = (l, f) => { const m = new Map(); for (const i of l) { const h = f(i); if (!m.has(h)) m.set(h, []); m.get(h).push(tile(i, h)); } return [...m.values()].flat(); };
    const plain = kind === 'part' ? all().filter((i) => i.kind === 'block').map((i) => tile(i, 'Plain blocks')) : [];
    return style === 'all' ? [...heads(all_, (i) => STYLES[i.styles[0]] ?? 'Everyday'), ...plain] : [...heads(all_.filter((i) => i.styles.includes(style)), (i) => i.group || STYLES[style]), ...plain];
  }
  // Every finish that suits what is chosen
  function finishTiles(o) {
    const f = readFinish(o.data.finish), out = [], one = (key, id, group) => ({ id: `fin:${key}=${id}`, group, label: SKINS[id].name, picture: skinPicture(id), on: f[key] === id });
    if (o.usesColour) { if (!f.every) out.push(...PAINTBOX.map((c, i) => ({ id: `look:${c}`, group: 'Paint', label: ['White', 'Grey', 'Black', 'Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Brown'][i], show: c, on: o.data.look === c }))); else out.push({ id: 'fin:every=', group: 'Paint', label: 'Plain paint', show: '#f2efe8' }); for (const k of FAMILIES) out.push(...finishesOf(k).map((id) => one('every', id, FAMILY_NAMES[k]))); return out; }
    for (const k of o.recipe.families) { out.push({ id: `fin:${k}=`, group: FAMILY_NAMES[k], label: 'As made', show: '#efe6da', on: !f[k] }, ...finishesOf(k).map((id) => one(k, id, FAMILY_NAMES[k]))); if (k === 'cloth') out.push(...FABRICS.map((c, i) => ({ id: `fin:dye=${c}`, group: 'Fabric colour', label: FABRIC_NAMES[i], show: c, on: f.dye === c }))); }
    return out;
  }
  const swatches = (kind, from, on) => Object.entries(from).map(([k, v]) => ({ id: `${kind}:${k}`, group: { walls: 'Walls', floor: 'Floor', ceiling: 'Ceiling', light: 'Light' }[kind], label: v.name, show: v.show, on: k === on }));
  // The library: what comes with the page, on shelves beside your own.
  const shelf = { picture: null, song: null };
  const picShelf = () => shelf.picture ?? (() => { const l = chosen.data.look; return l.startsWith('tour:') ? l.slice(5) : l === 'all' || l.startsWith('photo:') ? 'mine' : PICTURES[l.slice(4)]?.shelf ?? PICTURE_SHELVES[1]?.[0] ?? 'mine'; })();
  const songShelf = () => shelf.song ?? stockSong(jukebox.song)?.shelf ?? (files.list('song').length ? 'mine' : SONG_SHELVES[1]?.[0] ?? 'mine');
  const onShelf = (s) => Object.entries(PICTURES).filter(([, p]) => p.shelf === s).map(([k]) => k);
  const several = (s) => sketch('several' + s, (g) => { onShelf(s).slice(0, 4).forEach((k, i) => { const p = new Image(); p.onload = () => { g.drawImage(p, 0, 0, p.width, p.height * 0.75, (i % 2) * 81, (i >> 1) * 61, 79, 59); clearTimeout(soon); soon = setTimeout(() => { if (open) changed('note'); }, 120); }; p.src = `${PICTURE_FOLDER}small/${k}.jpg`; }); });
  const about = (o) => { const p = PICTURES[o.data.look.slice(4)]; return o.data.look.startsWith('art:') && p ? `${p.name}, by ${p.by}.` : ''; };
  function menu() {
    const r = room ?? api.plain(); let tiles, tools = [{ id: 'undo', label: 'Undo', off: !past.length }];
    const own = (kind, on, id = 'use') => files.list(kind).map((f) => ({ id: `${id}:${f.id}`, label: f.name.length > 26 ? f.name.slice(0, 25) + '…' : f.name, name: f.name, picture: kind === 'song' ? disc(f) : f.picture, on: on === f.id }));
    const forgetTool = (word) => (current() ? [['forget', sure === current().id ? "Yes, delete" : `Delete this ${word}`]] : []), plainTools = (l) => l.map(([id, label]) => ({ id, label, off: id === 'undo' && !past.length }));
    const missing = (keys) => keys.filter((k) => r.kit?.[k].gone).map((k) => ({ id: `kit:${k}`, label: `Put back the ${KIT_NAMES[k].toLowerCase()}`, picture: kitPicture(k) }));
    if (chosen?.kit) {
      const chair = chosen.kit !== 'tv'; tiles = chair ? swatches('cover', COVERS, r.cover) : [];
      tools = plainTools([['remove', 'Remove this'], ['left', 'Turn left'], ['right', 'Turn right'], ...(chair ? [] : [['higher', 'Higher'], ['lower', 'Lower']]), ['undo', 'Undo'], ['back', 'All items']]);
    } else if (chosen?.does === 'picture') {
      const look = chosen.data.look, s = picShelf(); tiles = s !== 'mine' ? [{ id: `use:tour:${s}`, label: 'Change through these', picture: several(s), on: look === `tour:${s}` }, ...onShelf(s).map((k) => ({ id: `use:art:${k}`, label: PICTURES[k].name, picture: small(k), on: look === `art:${k}` }))] : [...(files.list('photo').length > 1 ? [{ id: 'use:all', label: 'Change through all', picture: many(), on: look === 'all' }] : []), ...own('photo', shownPhoto()), ...Object.entries(ART).map(([k, a]) => ({ id: `use:art:${k}`, label: a.name, picture: small(k), on: look === `art:${k}` }))];
      tools = plainTools([['files-photo', 'Add photos'], ['remove', 'Remove this'], ['bigger', 'Bigger'], ['smaller', 'Smaller'], ...(walled() ? [] : [['nearer', 'Nearer'], ['farther', 'Farther'], ['left', 'Turn left'], ['right', 'Turn right']]), ['higher', 'Higher'], ['lower', 'Lower'], ['copy', 'Copy'], ...forgetTool('photo'), ['undo', 'Undo'], ['back', 'All items']]);
    } else if (isJuke(chosen)) {
      const s = songShelf(); tiles = s === 'mine' ? own('song', jukebox.song) : SONGS.filter((f) => f.shelf === s).map((f) => ({ id: `use:${f.id}`, label: f.name, name: f.name, picture: disc(f), on: jukebox.song === f.id }));
      tools = plainTools([['files-song', 'Add songs'], ['remove', 'Remove this'], ['left', 'Turn left'], ['right', 'Turn right'], ['bigger', 'Bigger'], ['smaller', 'Smaller'], ...forgetTool('song'), ['undo', 'Undo'], ['back', 'All items']]);
    } else if (tab === 'cinema' && !chosen) {
      tiles = own('film', film); tools = plainTools([['files-film', 'Add films'], ...(room?.cinema ? [['watch', 'Open the cinema'], ['no-cinema', 'Remove cinema']] : []), ...forgetTool('film'), ['undo', 'Undo'], ['back', 'All items']]);
    } else if (chosen) {
      tiles = [...(chosen.usesCover ? swatches('look', COVERS, chosen.data.look).map((b) => ({ ...b, group: 'Covering' })) : []), ...finishTiles(chosen)];
      tools = [['remove', 'Remove this'], ['left', 'Turn left'], ['right', 'Turn right'], ['bigger', 'Bigger'], ['smaller', 'Smaller'], ['higher', 'Higher'], ['lower', 'Lower'], ['copy', 'Copy'], ...(chosen.usesColour || chosen.recipe.kind === 'made' ? [['join', 'Join']] : []), ['undo', 'Undo'], ['back', 'All items']].map(([id, label]) => ({ id, label, off: id === 'undo' && !past.length }));
    } else if (tab === 'cover') tiles = swatches('cover', COVERS, r.cover);
    else if (tab === 'looks') tiles = [...Object.entries(LOOKS).map(([k, l]) => ({ id: `outfit:${k}`, group: 'Walls, floor, ceiling and light together', label: l.name, picture: lookPicture(l), on: ['walls', 'floor', 'ceiling', 'light'].every((q) => (r[q] ?? 'match') === l[q]) })), ...sets.map((s) => ({ id: `set:${s.id}`, group: 'Ready-made corners', label: s.name, picture: pictures.get('set:' + s.id) }))];
    else if (tab === 'room') tiles = [...swatches('walls', WALLS, r.walls), ...swatches('floor', FLOORS, r.floor), ...(r.walls in WALLS && WALLS[r.walls].ceiling ? Object.entries(CEILINGS).map(([k, v]) => ({ id: `ceiling:${k}`, group: 'Ceiling', label: v.name, picture: ceilingPicture(k), show: '#efe6d2', on: (r.ceiling ?? 'match') === k })) : []), ...swatches('light', LIGHTS, r.light)].map((b) => (/^(walls|floor):/.test(b.id) ? { ...b, picture: surfacePicture(b.id) } : b));
    else if (tab === 'privacy') tiles = choices(cleanSettings(r.settings));
    else if (tab === 'media') tiles = [{ id: 'cinema:open', label: r.cinema ? 'Cinema (added)' : 'Cinema', picture: screenPicture(), on: !!r.cinema }, ...missing(['tv']), ...all().filter((i) => i.kind === 'media').map((i) => ({ id: `add:${i.id}`, label: i.name, picture: pictures.get(i.id) }))];
    else if (tab === 'here') tiles = [...(r.cinema ? [{ id: 'cinema:open', label: 'Cinema', picture: screenPicture() }] : []), ...things.map((o, i) => ({ id: `pick:${i}`, label: o.recipe.name, picture: o.kit ? kitPicture(o.kit) : pictures.get(o.recipe.id) })), ...missing(Object.keys(KIT))];
    else if (SHELVED.includes(tab)) tiles = [...(tab === 'seat' ? missing(['left', 'right']).map((b) => ({ ...b, group: 'Original pieces' })) : []), ...shelfOf(tab)];
    else tiles = all().filter((i) => i.kind === tab).map((i) => ({ id: `add:${i.id}`, label: i.name, picture: pictures.get(i.id) }));
    if (!chosen && room && tab === 'room') tools.push({ id: 'delete', label: room.id === 'lounge' ? (sure ? 'Yes, put it back' : 'Put the Lounge back') : sure ? 'Yes, delete it all' : 'Delete whole room' });
    tools.push({ id: 'close', label: 'Done' });
    const help = note || (chosen?.does === 'picture' ? about(chosen) || (picShelf() === 'mine' ? 'Your own photos stay in this browser, on this device.' : 'Choose what to hang.') : isJuke(chosen) ? (songShelf() !== 'mine' ? 'Choose a song to play it. When it ends, the next one follows.' : files.list('song').length ? 'Choose a song to play it. Your songs stay in this browser, on this device.' : 'Add songs from this device. They stay in this browser and are never sent anywhere.') : tab === 'cinema' && !chosen ? (files.list('film').length ? `The television opens into a cinema showing these films${CLASSICS.length ? ', then the classics' : ''}. Yours stay on this device.` : CLASSICS.length ? 'The television now opens into a cinema with classic films ready to watch. You can add your own from this device: MP4 works best.' : 'The television now opens into a cinema. Add films from this device: MP4 works best.') : chosen?.kit === 'left' || chosen?.kit === 'right' ? `${chosen.recipe.name}. Hold and drag to move it. The two original armchairs share one covering.` : chosen ? `${chosen.recipe.name}. Hold and drag to move it, or flick to throw it.` : tab === 'here' ? (things.length || r.cinema ? 'Choose something to change or remove it.' : 'Nothing has been added yet.') : tab === 'made' && !tiles.length ? 'Choose a block that touches others, then Join. Your new item will appear here.' : tab === 'cover' ? 'For the two armchairs. Choose any other seat to change its own.' : tab === 'looks' ? 'One choice dresses the whole room. Undo puts it back.' : tab === 'room' ? '' : tab === 'privacy' ? summary(cleanSettings(r.settings)) : 'Choose something to add.');
    return { title: room ? room.name : 'The construct', named: !!room && room.id !== 'lounge', tabs: TABS.filter(([id]) => stocked(id)).map(([id, label]) => ({ id: `tab:${id}`, label, on: !chosen && (tab === id || (id === 'media' && tab === 'cinema')) })), tiles, tools, help, warn: !chosen && tab === 'privacy' ? NOT_YET : '', count: things.length, most: MOST_THINGS, styles: !chosen && SHELVED.includes(tab) && catalogue.some((i) => i.styles?.length) ? [['all', 'Everything'], ...Object.entries(STYLES)].map(([id, label]) => ({ id: `style:${id}`, label, on: style === id })) : null, ...(chosen?.does === 'picture' || isJuke(chosen) ? { tabs: (isJuke(chosen) ? SONG_SHELVES : PICTURE_SHELVES).map(([id, label]) => ({ id: `shelf:${id}`, label, on: (isJuke(chosen) ? songShelf() : picShelf()) === id })) } : {}) };
  }
  // Small pictures of walls, floors and ceilings, made one at a time by paintNext
  const surfacePicture = (id) => pictures.get(id), ceilingPicture = (k) => pictures.get(`ceiling:${k}`), lookPicture = (l) => pictures.get(`walls:${l.walls}`) && pictures.get(`floor:${l.floor}`) ? sketch('look' + l.name, (g) => { g.drawImage(pictures.get(`walls:${l.walls}`), 0, 0, 160, 84); g.drawImage(pictures.get(`floor:${l.floor}`), 0, 84, 160, 36); const c = COVERS[l.cover]; g.fillStyle = (c.show.match(/#[0-9a-f]{6}/i) ?? ['#6a1518'])[0]; g.beginPath(); g.roundRect(56, 62, 48, 40, 8); g.fill(); g.strokeStyle = '#fff8'; g.stroke(); if (l.light !== 'day') { g.fillStyle = { night: 'rgba(12,14,40,.5)', evening: 'rgba(200,110,30,.24)', cycle: 'rgba(120,70,60,.12)' }[l.light]; g.fillRect(0, 0, 160, 120); } }) : undefined;
  const kitPicture = (k) => pictures.get(k === 'tv' ? 'kit-tv' : 'armchair');
  const little = new Map(), sketch = (key, draw) => { if (!little.has(key)) { const c = document.createElement('canvas'); c.width = 160; c.height = 120; draw(c.getContext('2d')); little.set(key, c); } return little.get(key); };
  let soon = 0; // small pictures arrive a few at a time; the toolkit is drawn again when they are here
  const small = (k) => sketch('art' + k, (g) => { if (PICTURES[k]) { g.fillStyle = '#ece4da'; g.fillRect(0, 0, 160, 120); const i = new Image(); i.onload = () => { const s = Math.min(160 / i.width, 120 / i.height); g.clearRect(0, 0, 160, 120); g.drawImage(i, 80 - i.width * s / 2, 60 - i.height * s / 2, i.width * s, i.height * s); clearTimeout(soon); soon = setTimeout(() => { if (open) changed('note'); }, 120); }; i.onerror = () => little.delete('art' + k); i.src = `${PICTURE_FOLDER}small/${k}.jpg`; return; } const a = ART[k].make(), s = Math.min(160 / a.width, 120 / a.height); g.drawImage(a, 80 - a.width * s / 2, 60 - a.height * s / 2, a.width * s, a.height * s); });
  const many = () => { const l = files.list('photo').slice(0, 4); return sketch('many' + l.map((f) => f.id).join(), (g) => l.forEach((f, i) => { if (f.picture) g.drawImage(f.picture, (i % 2) * 81, (i >> 1) * 61, 79, 59); })); };
  const screenPicture = () => sketch('cinema', (g) => { g.fillStyle = '#2a0d0f'; g.fillRect(0, 0, 160, 120); g.fillStyle = '#7a1a1e'; for (let i = 0; i < 5; i++) { g.fillRect(i * 5, 0, 3, 120); g.fillRect(157 - i * 5, 0, 3, 120); } g.fillStyle = '#f3e6d0'; g.fillRect(32, 22, 96, 54); g.fillStyle = '#7a1a1e'; g.beginPath(); g.moveTo(70, 35); g.lineTo(94, 49); g.lineTo(70, 63); g.fill(); g.fillStyle = '#120506'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(20 + i * 24, 112, 11, 0, 7); g.fill(); } });
  function press(id) {
    const at = id.indexOf(':'), kind = at < 0 ? '' : id.slice(0, at), what = id.slice(at + 1);
    if (!kind) return act(id); sure = false; note = '';
    if (kind === 'tab') { tab = what; choose(null); changed('note'); }
    else if (kind === 'style') { style = Object.hasOwn(STYLES, what) ? what : 'all'; changed('note'); }
    else if (kind === 'outfit') wearLook(what);
    else if (kind === 'set') { const s = what.includes('=') ? null : what; if (s) return placeSet(s); const [key, value] = what.split('='), old = cleanSettings(room?.settings), next = change(old, key, value);
      if (JSON.stringify(next.settings) !== JSON.stringify(old) && own()) { remember(); room.settings = next.settings; done('note'); }
      if (next.note) note = next.note; changed('note'); }
    else if (kind === 'fin' && chosen) { const [k, v] = what.split('='), f = readFinish(chosen.data.finish); if (v) f[k] = v; else delete f[k]; if (k === 'cloth' && !v) delete f.dye; remember(); chosen.data.finish = writeFinish(f); if (k === 'every') { const d = chosen.data; drop(chosen); chosen = add(d); mark(); } else for (const m of [chosen.fine, chosen.glass]) if (m) wearFinish(m, chosen.data.finish); done('note'); }
    else if (kind === 'add') place(what);
    else if (kind === 'cinema') { if (!(room ?? api.plain()).cinema) { if (!own()) return; remember(); room.cinema = true; choose(null); tab = 'cinema'; return done('look'); } choose(null); tab = 'cinema'; changed('note'); }
    else if (kind === 'use') {
      if (chosen?.does === 'picture') { remember(); chosen.data.look = what === 'all' || /^(art|tour):/.test(what) ? what : `photo:${what}`; done('note'); }
      else if (isJuke(chosen)) { if (jukebox.song === what && jukebox.playing) jukebox.pause(); else jukebox.play(what); changed('note'); }
      else if (tab === 'cinema') { film = what; changed('note'); }
    }
    else if (kind === 'shelf' && chosen) { shelf[isJuke(chosen) ? 'song' : 'picture'] = what; changed('note'); }
    else if (kind === 'kit' && KIT[what]) { // back to where it began
      if (!room || !room.kit[what].gone) return changed('note'); remember(); room.kit[what] = cleanKit()[what]; choose(addKit(what, room.kit[what])); done(); }
    else if (kind === 'pick' && things[+what]) { choose(things[+what]); changed('note'); }
    else if (kind === 'look' && chosen) { remember(); chosen.data.look = what; if (chosen.cover) chosen.cover.set(what); else if (chosen.paint) { chosen.paint.color.set(what); lastColour = what; } done('note'); }

    else if (kind === 'cover') { api.choseCover(what); if ((room ?? api.plain()).cover !== what && own()) { remember(); room.cover = what; done('look'); } else changed('note'); }
    else if (['walls', 'floor', 'light', 'ceiling'].includes(kind)) { if ((room ?? api.plain())[kind] !== what && own()) { remember(); room[kind] = what; if (kind === 'walls') for (const o of things) if (o.recipe.hangs) settle(o); done('look'); } else changed('note'); }
  }

  const api = {
    startCover: () => 'red', plain: () => ({ cover: 'red', walls: 'none', floor: 'none', light: 'day', cinema: false }), blocked: () => false, inVR: () => false, askFiles: () => {}, watch: () => {}, filesChanged: () => {}, addFiles, fixed: () => [], viewpoint: () => ({ x: 0, z: 1, facing: 0 }), choseCover: () => {},
    load: () => (ready ??= loadCatalogue().then((c) => { catalogue = c.items; sets = c.sets; }).catch((e) => { ready = null; throw e; })),
    async enter(id) { room = roomOf(id) ?? null; past = []; note = ''; sure = false; tab = 'seat'; style = 'all'; show(null); showKit(room?.kit); const r = room; if (r) { await api.load(); if (room === r) { tab = stocked('looks') ? 'looks' : 'seat'; show(r); knit(); return true; } } return !!r; },
    leave() { held = null; if (sliding) stop(); api.toggle(false); show(null); room = null; },
    toggle(on = !open) { if (on === open) return; open = on; release(); sure = false; note = ''; if (!on) chosen = null; mark(); if (on) unknit(); else knit(); changed('open'); if (on) api.load().then(() => changed('note'), () => { note = 'The toolkit could not be loaded. Please check the connection.'; changed('note'); }); },
    rename(name) { if (!room || room.id === 'lounge') return; room.name = name.replace(/[<>]/g, '').trim().slice(0, 24) || 'My room'; save(); changed('named'); },
    paintNext() { // makes one missing picture; true if it did
      if (!pictures.has('kit-tv')) { const g = new THREE.Group(); for (const m of kit.tv.meshes) g.add(m.clone()); pictures.set('kit-tv', portrait(g, kit.tv.box.clone())); return true; }
      if (!catalogue.length) return false; const wanted = menu().tiles.filter((b) => !b.picture).map((b) => b.id); // what is on show first
      if (!chosen && (tab === 'looks' || tab === 'room')) for (const k of [...Object.keys(WALLS).map((k) => 'walls:' + k), ...Object.keys(FLOORS).map((k) => 'floor:' + k), ...(tab === 'room' ? Object.keys(CEILINGS).map((k) => 'ceiling:' + k) : [])]) if (!pictures.has(k)) { pictures.set(k, api.surface(k)); return true; }
      const s = sets.find((s) => !pictures.has('set:' + s.id) && wanted.includes('set:' + s.id)); if (s) { const g = new THREE.Group(), whole = new THREE.Box3(), used = []; for (const t of s.things) { const r = find(t.item); if (!r || r.player) continue; const d = dress(r, usesCoverOf(r) ? pick(t.look, COVERS, pick(r.look, COVERS, 'red')) : '#c9c2b4', t.finish), b = new THREE.Box3(); for (const m of d.group.children) if (m !== d.screen) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } d.group.position.set(t.x, r.hangs === 'floor' ? -b.min.y : r.hangs === 'ceiling' ? 3.6 - b.max.y : t.y, t.z); d.group.rotation.y = t.turn; d.group.updateMatrixWorld(true); whole.union(b.applyMatrix4(d.group.matrixWorld)); g.add(d.group); used.push(d); } pictures.set('set:' + s.id, portrait(g, whole)); for (const d of used) for (const m of [d.leather, d.fine, d.glass, d.paint]) if (m?.dispose) m.dispose(); return true; }
      const i = all().find((i) => !pictures.has(i.id) && (wanted.includes('add:' + i.id) || tab === 'here')); if (!i) return false;
      const d = dress(i, i.does ? '' : i.kind === 'seat' || usesCoverOf(i) ? pick(i.look, COVERS, 'red') : i.kind === 'made' ? '' : '#c9c2b4'), box = new THREE.Box3(); if (i.does === 'picture') hang([{ look: 'art:hills', mesh: d.screen, size: i.screen.size }], 0, new THREE.Color(1, 1, 1)); if (d.player) box.copy(d.player.box); else for (const m of d.group.children) { if (m === d.screen) continue; m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
      pictures.set(i.id, portrait(d.group, box)); d.leather?.dispose(); d.fine?.dispose(); d.glass?.dispose(); if (d.paint) d.paint.dispose(); return true;
    },
    blend(dt) { let busy = false; for (const o of things) if (o.cover?.blend(dt)) busy = true; return busy; },
    pushOut(p) { // people walk round things, not through them
      for (const o of standing()) { if (o.kit || o.recipe.walk || o.recipe.deck) continue; const s = o.space, m = 0.24; if (s.min.y > 1.5 || tall(o) < 0.06) continue; const a = p.x - s.min.x + m, b = s.max.x + m - p.x, c = p.z - s.min.z + m, d = s.max.z + m - p.z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue; const l = Math.min(a, b, c, d); if (l === a) p.x -= a; else if (l === b) p.x += b; else if (l === c) p.z -= c; else p.z += d; }
      return p;
    },
    floorAt(x, z) { let y = 0; for (const o of things) if (o.recipe.deck) { const s = o.space; if (x > s.min.x && x < s.max.x && z > s.min.z && z < s.max.z) y = Math.max(y, s.max.y); } return y; }, // the top of a stage or a step
    get decks() { return things.filter((o) => o.recipe.deck); },
    nextLight() { if (!room) return; const l = Object.keys(LIGHTS); remember(); room.light = l[(l.indexOf(room.light) + 1) % l.length]; done('look'); return LIGHTS[room.light].name; },
    get knitted() { return knitted; }, get spaces() { return things.map((o) => o.space); }, makeWay,
    look, lift, carry, release, tick, choose(o) { choose(o); changed('note'); }, menu, press,
    // The pictures in the frames and the face of the jukebox. Returns true if something changed.
    refresh(now, light) {
      const frames = things.filter((o) => o.does === 'picture').map((o) => Object.assign(o.shown ??= { mesh: o.screen, size: o.recipe.screen.size }, { look: o.data.look })), jukes = things.filter(isJuke), juke = jukes.find((o) => o.recipe.player === jukebox.lead) ?? jukes[0];
      if (juke) jukebox.at(juke.data); else if (jukebox.playing) jukebox.pause(); const a = frames.length > 0 && hang(frames, now, light), b = jukes.map((o) => jukebox.draw(o.recipe.player)).some(Boolean); return a || b;
    },
    spin(dt) { let any = false; for (const o of things) if (o.player) { any = true; o.player.spin(dt * 8.2); } if (any) bubble(dt); return any; }, // the records turn while a song plays
    faceAt(o, ray) { // where on a jukebox's face a straight line lands, from 0 to 1, or null
      return faceHit(o.screen, ray);
    },
    nudge(id) { if (chosen?.kit && (id === 'bigger' || id === 'smaller' || !own())) return; if (chosen?.hung && held) { if (walled()) { if (id === 'left' || id === 'right') return; } else if (id === 'bigger' || id === 'smaller') { held.far = clamp(held.far * (id === 'bigger' ? 1.2 : 1 / 1.2), 0.6, 8); return; } else return; } if (chosen && ACTIONS[id]) { ACTIONS[id](); settle(chosen); if (held) held.moved = true; moved(); } },
    get open() { return open; }, get room() { return room; }, get chosen() { return chosen; }, get holding() { return !!held; }, get sliding() { return !!sliding; },
    get seats() { return things.filter((o) => o.seat); }, get things() { return things; }, get meshes() { return standing().filter((o) => !o.kit).flatMap((o) => o.group.children.filter((m) => m !== o.screen)); }, saved: () => canSave,
  };
  return api;
}
