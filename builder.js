// The toolkit: adds, moves and changes the things in your own rooms, and remembers them on this device.
import * as THREE from './lib/three.module.js';
import { COVERS, Cover } from './covers.js';
import { WALLS, FLOORS, LIGHTS, HALF } from './surroundings.js';
import { checkItem, itemShapes, loadCatalogue, turnOf, MOST_PARTS } from './items.js';

const KEY = 'unimatrix-rooms', MOST_THINGS = 60, MOST_ROOMS = 2, MOST_DETAIL = 300000, GRID = 0.125, REACH = HALF - 0.4;
export const PAINTBOX = ['#f2efe8', '#a9a49c', '#2b2a2a', '#8c1f24', '#c9702e', '#e0b13c', '#3f7a4d', '#2f7f86', '#2d4c8f', '#6b3f86', '#d889a0', '#6d4629'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), copy = (o) => JSON.parse(JSON.stringify(o));

// ---------- What is remembered ----------
const store = { rooms: [], made: [], dressing: 'zebra' };
const pick = (v, from, or) => (Object.hasOwn(from, v) ? v : or);
function cleanRoom(r) {
  return { id: String(r.id).replace(/[^a-z0-9-]/g, '').slice(0, 40), name: String(r.name ?? 'My room').slice(0, 24), cover: pick(r.cover, COVERS, 'red'), walls: pick(r.walls, WALLS, 'none'), floor: pick(r.floor, FLOORS, 'none'), light: pick(r.light, LIGHTS, 'day'),
    things: (Array.isArray(r.things) ? r.things : []).slice(0, MOST_THINGS).map((t) => ({ item: String(t.item), x: +t.x || 0, y: clamp(+t.y || 0, 0, 4), z: +t.z || 0, turn: +t.turn || 0, size: clamp(+t.size || 1, 0.25, 4), look: typeof t.look === 'string' ? t.look : '' })) };
}
try {
  const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  for (const r of s.rooms ?? []) try { const room = cleanRoom(r); if (room.id && store.rooms.length < MOST_ROOMS) store.rooms.push(room); } catch { /* skip a damaged one */ }
  store.dressing = pick(s.dressing, COVERS, 'zebra');
  for (const m of s.made ?? []) try { store.made.push(checkItem(m)); } catch { /* skip a damaged one */ }
} catch { /* a private window, or nothing saved yet */ }
let canSave = true;
export function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); canSave = true; } catch { canSave = false; } }
export const memory = store;

export function makeBuilder({ parent, shaded, grain, woodMap, wingback, changed, moved, portrait }) {
  let catalogue = [], ready = null, room = null, things = [], chosen = null, tab = 'seat', open = false, note = '', sure = false, past = [], page = 0;
  const cache = new Map(), pictures = new Map(), all = () => [...catalogue, ...store.made], find = (id) => all().find((i) => i.id === id);
  const wood = shaded({ map: woodMap, color: 0x93401f, roughness: 0.4 }), brass = shaded({ color: 0xb08d55, roughness: 0.3, metalness: 1 }), glow = new THREE.MeshBasicMaterial({ color: 0xffe2ad, toneMapped: false });
  const leatherFor = (cover) => { const m = shaded({ roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) }, true, cover); m.emissive.set(0x4a443c); m.emissiveIntensity = 0; return m; };
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xb3262e, toneMapped: false, depthTest: false })); outline.visible = false; outline.renderOrder = 7; parent.add(outline);

  const shapesOf = (recipe) => { if (!cache.has(recipe.id)) cache.set(recipe.id, recipe.parts[0].shape === 'wingback' ? wingback : itemShapes(recipe)); return cache.get(recipe.id); };
  function dress(recipe, look) { // the meshes of one item, in its own cover or colour
    const group = new THREE.Group(), g = shapesOf(recipe), usesCover = !!g[0], usesColour = !!g[3], cover = usesCover ? new Cover(look) : null;
    const leather = cover && leatherFor(cover), paint = usesColour && shaded({ vertexColors: true, roughness: 0.62, color: /^#/.test(look) ? look : recipe.kind === 'made' ? '#ffffff' : PAINTBOX[0] });
    [leather, wood, brass, paint, glow].forEach((m, i) => { if (g[i]) group.add(new THREE.Mesh(g[i], m)); });
    return { group, cover, leather, paint, usesCover, usesColour };
  }
  const local = new THREE.Box3(), size = new THREE.Vector3(), middle = new THREE.Vector3();
  function settle(o) { // puts the meshes where the data says, and works out the space they fill
    const d = o.data; o.group.position.set(d.x, d.y, d.z); o.group.rotation.y = d.turn; o.group.scale.setScalar(d.size); o.group.updateMatrixWorld(true);
    o.inverse.copy(o.group.matrixWorld).invert(); o.space.copy(o.box).applyMatrix4(o.group.matrixWorld);
    if (o.seat) { const s = o.recipe.seat, h = o.head.set(s.at[0], 0, s.at[1]).applyMatrix4(o.group.matrixWorld); h.y = 0; o.yaw = d.turn + Math.PI; o.eyes = d.y + s.eyes * (0.4 + 0.6 * d.size); o.front.set(h.x + Math.sin(d.turn) * 0.95, 0, h.z + Math.cos(d.turn) * 0.95); }
    if (o === chosen) mark();
  }
  function mark() { outline.visible = open && !!chosen; if (!outline.visible) return; chosen.box.getSize(size); chosen.box.getCenter(middle); outline.scale.copy(size).multiplyScalar(chosen.data.size * 1.02); outline.position.copy(middle).applyMatrix4(chosen.group.matrixWorld); outline.rotation.y = chosen.data.turn; }
  function add(data) {
    const recipe = find(data.item); if (!recipe) return null;
    const o = { data, recipe, ...dress(recipe, data.look), inverse: new THREE.Matrix4(), space: new THREE.Box3(), box: new THREE.Box3(), seat: !!recipe.seat, head: new THREE.Vector3(), front: new THREE.Vector3(), yaw: 0, eyes: 1.17 };
    for (const m of o.group.children) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); o.box.union(m.geometry.boundingBox); }
    parent.add(o.group); things.push(o); settle(o); return o;
  }
  function drop(o) { parent.remove(o.group); o.leather?.dispose(); if (o.paint) o.paint.dispose(); things = things.filter((t) => t !== o); }
  function show(r) { while (things.length) drop(things[0]); chosen = null; for (const d of r?.things ?? []) add(d); if (r) r.things = things.map((o) => o.data); mark(); }

  // ---------- Changes ----------
  // The plain construct always stays plain: the first change there starts a room of your own.
  function own() {
    if (room) return true;
    if (store.rooms.length >= MOST_ROOMS) { note = 'You already have two rooms. Go into one to change it, or delete one first.'; changed('note'); return false; }
    const n = store.rooms.some((r) => r.name === 'My room') ? 'My second room' : 'My room';
    room = cleanRoom({ id: 'own-' + Date.now().toString(36), name: n, cover: api.startCover(), things: [] }); store.rooms.push(room); past = [];
    note = `This is now “${n}”. It has its own door in the dressing room.`; changed('new'); return true;
  }
  const remember = () => { past.push(JSON.stringify(room)); if (past.length > 40) past.shift(); };
  function done(what = 'things') { room.things = things.map((o) => o.data); save(); if (!canSave) note = 'This browser will not let the page save. Your room will be lost when you close it.'; changed(what); }
  const tall = (o) => o.space.max.y - o.space.min.y;
  function freeSpot(at, me) { // near where you are looking, but not inside something else
    const w = (me.space.max.x - me.space.min.x) / 2 + 0.08, h = (me.space.max.z - me.space.min.z) / 2 + 0.08, others = things.filter((o) => o !== me);
    const p = { x: clamp(at.x, -REACH, REACH), z: clamp(at.z, -REACH, REACH) };
    for (let i = 0; i < 90; i++) { const r = 0.27 * Math.sqrt(i), a = i * 2.4, x = clamp(p.x + Math.cos(a) * r, -REACH, REACH), z = clamp(p.z + Math.sin(a) * r, -REACH, REACH); if (![[0, 0], [w, h], [-w, h], [w, -h], [-w, -h]].some(([a, b]) => api.blocked(x + a, z + b)) && !others.some((o) => x + w > o.space.min.x && x - w < o.space.max.x && z + h > o.space.min.z && z - h < o.space.max.z)) return { x, z }; }
    return p;
  }
  // Small headsets can only draw so much at once.
  const detail = (o) => o.group.children.reduce((s, m) => s + m.geometry.index.count / 3, 0);
  function full(extra) { if (things.length < MOST_THINGS && things.reduce((s, o) => s + detail(o), 0) + extra <= MOST_DETAIL) return false; note = 'This room is full for now, so that it stays smooth in the headset. Remove something to make space.'; changed('note'); return true; }
  const snap = (v) => Math.round(v / GRID) * GRID;
  function place(id) {
    const recipe = find(id); if (!recipe || !own()) return;
    if (full(shapesOf(recipe).reduce((s, g) => s + (g ? g.index.count / 3 : 0), 0))) return;
    remember(); const v = api.viewpoint(), seat = recipe.kind === 'seat';
    const o = add({ item: id, x: 0, y: 0, z: 0, turn: seat ? Math.round(v.facing / (Math.PI / 12)) * Math.PI / 12 : 0, size: 1, look: seat ? room.cover : recipe.kind === 'made' ? '' : lastColour });
    const s = freeSpot(v, o); o.data.x = snap(s.x); o.data.z = snap(s.z); settle(o); note = ''; chosen = o; mark(); done();
  }
  let lastColour = PAINTBOX[0];
  function join() { // the chosen block and everything touching it become one new item
    const all = things.filter((o) => !o.seat && !o.usesCover), group = [chosen], near = (a, b) => a.space.clone().expandByScalar(0.02).intersectsBox(b.space);
    if (!all.includes(chosen)) { note = 'Only blocks can be joined.'; return changed('note'); }
    for (let i = 0; i < group.length; i++) for (const o of all) if (!group.includes(o) && near(group[i], o)) group.push(o);
    if (group.length < 2) { note = 'Put some blocks so that they touch, then choose Join.'; return changed('note'); }
    const whole = new THREE.Box3(); for (const o of group) whole.union(o.space); whole.getCenter(middle);
    const parts = group.flatMap((o) => { const q = o.group.quaternion, tint = new THREE.Color(o.paint ? o.paint.color : 0xffffff); return o.recipe.parts.map((p) => {
      const at = new THREE.Vector3(...p.at).applyMatrix4(o.group.matrixWorld), e = new THREE.Euler().setFromQuaternion(q.clone().multiply(turnOf(p.turn)), 'YXZ');
      return { ...p, size: p.size.map((s) => s * o.data.size), round: (p.round || 0) * o.data.size, at: [at.x - middle.x, at.y - whole.min.y, at.z - middle.z], turn: [e.x, e.y, e.z].map((a) => a * 180 / Math.PI), colour: '#' + new THREE.Color(p.colour).multiply(tint).getHexString() };
    }); });
    if (parts.length > MOST_PARTS) { note = `That is ${parts.length} pieces. One item can have up to ${MOST_PARTS}.`; return changed('note'); }
    remember(); const recipe = checkItem({ id: 'made-' + Date.now().toString(36), name: `My item ${store.made.length + 1}`, kind: 'made', maker: 'You', parts }), at = { x: middle.x, y: whole.min.y, z: middle.z };
    store.made.push(recipe); for (const o of group) drop(o); chosen = add({ item: recipe.id, ...at, turn: 0, size: 1, look: '' }); note = `Joined ${group.length} pieces. You will also find it under “My items”.`; mark(); done();
  }
  const ACTIONS = {
    left: () => { chosen.data.turn += Math.PI / 12; }, right: () => { chosen.data.turn -= Math.PI / 12; },
    bigger: () => { chosen.data.size = Math.min(4, chosen.data.size * 1.25); }, smaller: () => { chosen.data.size = Math.max(0.25, chosen.data.size / 1.25); },
    higher: () => { chosen.data.y = Math.min(3, chosen.data.y + GRID); }, lower: () => { chosen.data.y = Math.max(0, chosen.data.y - GRID); },
  };
  function act(id) {
    if (id !== 'delete') sure = false; note = ''; if (sliding) stop(); if (id === 'remove') held = null;
    if (id === 'close') return api.toggle(false);
    if (id === 'back') { choose(null); return changed('note'); }
    if (id === 'undo') { const last = past.pop(); if (last && room) { const was = cleanRoom(JSON.parse(last)); Object.assign(room, was); show(room); save(); changed('look'); changed('things'); } return; }
    if (id === 'delete') { if (!room) return; if (!sure) { sure = true; note = `Delete “${room.name}” and everything in it? This cannot be undone.`; return changed('note'); } const r = room; sure = false; store.rooms = store.rooms.filter((o) => o !== r); show(null); room = null; past = []; save(); return changed('deleted'); }
    if (!chosen) return;
    if (id === 'join') return join();
    if (id === 'copy') { if (full(detail(chosen))) return; remember(); const d = copy(chosen.data); d.x = clamp(d.x + snap(Math.max(GRID, chosen.space.max.x - chosen.space.min.x)), -REACH, REACH); choose(add(d)); return done(); }
    if (id === 'remove') { remember(); const o = chosen; chosen = null; drop(o); mark(); return done(); }
    if (ACTIONS[id]) { remember(); ACTIONS[id](); settle(chosen); done(); }
  }
  function choose(o) { chosen = o; page = 0; mark(); }

  // ---------- Moving things about ----------
  const hit = new THREE.Vector3(), best = new THREE.Vector3(), plane = new THREE.Plane(), UP = new THREE.Vector3(0, 1, 0), near = new THREE.Ray();
  let held = null, sliding = null;
  function look(ray, far = 25) { // which thing a straight line meets first
    let found = null, least = far;
    for (const o of things) { near.copy(ray).applyMatrix4(o.inverse); if (!near.intersectBox(o.box, hit)) continue; hit.applyMatrix4(o.group.matrixWorld); const d = hit.distanceTo(ray.origin); if (d < least) { least = d; found = o; best.copy(hit); } }
    return found && { thing: found, at: best.clone(), far: least };
  }
  function lift(o, ray) { if (sliding) stop(); const l = look(ray), y = l?.thing === o ? l.at.y - o.data.y : 0; choose(o); held = { o, y, dx: l ? o.data.x - l.at.x : 0, dz: l ? o.data.z - l.at.z : 0, before: JSON.stringify(room), moved: false, x: null, z: null, vx: 0, vz: 0, when: 0 }; }
  const under = (o) => { let y = 0; for (const p of things) if (p !== o && p.space.max.y <= o.data.y + 0.03 && p.space.min.x < o.data.x && p.space.max.x > o.data.x && p.space.min.z < o.data.z && p.space.max.z > o.data.z) y = Math.max(y, p.space.max.y); return y; };
  function stop() { // a thrown thing has come to rest
    const { o, before } = sliding, d = o.data; sliding = null; if (o.recipe.kind !== 'seat') { d.x = snap(d.x); d.z = snap(d.z); } d.y = under(o); settle(o); past.push(before); done();
  }
  function tick(dt) { // slides a thrown thing along until it slows down or meets something
    if (!sliding) return false; const { o } = sliding, d = o.data, x = d.x, z = d.z, k = Math.exp(-dt * 3.2);
    const bump = () => api.fixed().some((b) => !sliding.touching.has(b) && b.max.y > d.y + 0.04 && b.intersectsBox(o.space)) || things.some((p) => p !== o && p.space.max.y > d.y + 0.04 && p.space.min.y < o.space.max.y - 0.04 && !sliding.touching.has(p) && p.space.intersectsBox(o.space));
    d.x = clamp(x + sliding.vx * dt, -REACH, REACH); settle(o); if (bump()) { d.x = x; sliding.vx *= -0.25; }
    d.z = clamp(z + sliding.vz * dt, -REACH, REACH); settle(o); if (bump()) { d.z = z; sliding.vz *= -0.25; }
    if (Math.abs(d.x) >= REACH) sliding.vx *= -0.25; if (Math.abs(d.z) >= REACH) sliding.vz *= -0.25; sliding.vx *= k; sliding.vz *= k;
    const floor = under(o); if (d.y > floor) { sliding.fall += 9.8 * dt; d.y = Math.max(floor, d.y - sliding.fall * dt); } else sliding.fall = 0;
    settle(o); moved(); if (Math.hypot(sliding.vx, sliding.vz) < 0.06 && d.y <= floor) stop(); return true;
  }
  function carry(ray) {
    if (!held) return; const now = performance.now(), dt = held.when ? Math.min(0.1, (now - held.when) / 1000) : 0; held.when = now; const { o } = held, d = o.data; let y = null, x, z, least = 30;
    for (const other of things) { // resting on top of, or beside, something else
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
    x = clamp(x, -REACH, REACH); z = clamp(z, -REACH, REACH); // smoothed, so that a shaky hand does not show
    if (held.x === null) { held.x = d.x; held.z = d.z; }
    if (dt) { const k = 1 - Math.exp(-dt * 25), px = held.x, pz = held.z, q = 1 - Math.exp(-dt * 14); held.x += (x - px) * k; held.z += (z - pz) * k; held.vx += ((held.x - px) / dt - held.vx) * q; held.vz += ((held.z - pz) / dt - held.vz) * q; if (y === 0) { x = held.x; z = held.z; } }
    const block = o.recipe.kind !== 'seat', nx = clamp(block ? snap(x) : x, -REACH, REACH), nz = clamp(block ? snap(z) : z, -REACH, REACH);
    if (Math.abs(nx - d.x) + Math.abs(nz - d.z) + Math.abs(y - d.y) < 0.004) return;
    d.x = nx; d.y = y; d.z = nz; held.moved = true; settle(o); moved();
  }
  function release() {
    if (!held) return; const h = held, v = performance.now() - h.when < 120 ? Math.hypot(h.vx, h.vz) : 0; held = null; if (!open) chosen = null;
    if (h.moved && v > 1.3) { const s = Math.min(1.4, 8 / v); sliding = { o: h.o, vx: h.vx * s, vz: h.vz * s, fall: 0, before: h.before, touching: new Set([...things.filter((p) => p !== h.o && p.space.intersectsBox(h.o.space)), ...api.fixed().filter((b) => b.intersectsBox(h.o.space))]) }; moved(); return; }
    if (h.moved) { past.push(h.before); done(); } else changed('note'); }

  // ---------- What the toolkit shows ----------
  // The same list of buttons is drawn on the page and on the board in VR.
  const TABS = [['seat', 'Seats'], ['block', 'Blocks'], ['made', 'My items'], ['cover', 'Leather'], ['here', 'What’s here'], ['room', 'Room']];
  const swatches = (kind, from, on) => Object.entries(from).map(([k, v]) => ({ id: `${kind}:${k}`, group: { walls: 'Walls', floor: 'Floor', light: 'Light' }[kind], label: v.name, show: v.show, on: k === on }));
  function menu() {
    const r = room ?? api.plain(); let tiles, tools = [{ id: 'undo', label: 'Undo', off: !past.length }];
    if (chosen) {
      tiles = chosen.usesCover ? swatches('look', COVERS, chosen.data.look) : chosen.usesColour ? PAINTBOX.map((c) => ({ id: `look:${c}`, label: '', name: `Colour ${c}`, show: c, on: chosen.data.look === c })) : [];
      tools = [['remove', 'Remove this'], ['left', 'Turn left'], ['right', 'Turn right'], ['bigger', 'Bigger'], ['smaller', 'Smaller'], ['higher', 'Higher'], ['lower', 'Lower'], ['copy', 'Copy'], ...(chosen.seat || chosen.usesCover ? [] : [['join', 'Join']]), ['undo', 'Undo'], ['back', 'All items']].map(([id, label]) => ({ id, label, off: id === 'undo' && !past.length }));
    } else if (tab === 'cover') tiles = swatches('cover', COVERS, r.cover);
    else if (tab === 'room') tiles = [...swatches('walls', WALLS, r.walls), ...swatches('floor', FLOORS, r.floor), ...swatches('light', LIGHTS, r.light)];
    else if (tab === 'here') tiles = things.map((o, i) => ({ id: `pick:${i}`, label: o.recipe.name, picture: pictures.get(o.recipe.id) }));
    else tiles = all().filter((i) => i.kind === tab).map((i) => ({ id: `add:${i.id}`, label: i.name, picture: pictures.get(i.id) }));
    if (!chosen && room && tab === 'room') tools.push({ id: 'delete', label: sure ? 'Yes, delete it all' : 'Delete whole room' });
    tools.push({ id: 'close', label: 'Done' });
    const help = note || (chosen ? `${chosen.recipe.name}. Hold and drag to move it, or flick to throw it.` : tab === 'here' ? (things.length ? 'Choose something to change or remove it.' : 'Nothing has been added yet.') : tab === 'made' && !tiles.length ? 'Choose a block that touches others, then Join. Your new item will appear here.' : tab === 'cover' ? 'For the two armchairs. Choose any other seat to change its own.' : tab === 'room' ? '' : 'Choose something to add.');
    return { title: room ? room.name : 'The construct', named: !!room, tabs: TABS.map(([id, label]) => ({ id: `tab:${id}`, label, on: !chosen && tab === id })), tiles, tools, help, count: things.length };
  }
  function press(id) {
    const at = id.indexOf(':'), kind = at < 0 ? '' : id.slice(0, at), what = id.slice(at + 1);
    if (!kind) return act(id); sure = false; note = '';
    if (kind === 'tab') { tab = what; choose(null); changed('note'); }
    else if (kind === 'add') place(what);
    else if (kind === 'pick' && things[+what]) { choose(things[+what]); changed('note'); }
    else if (kind === 'look' && chosen) { remember(); chosen.data.look = what; if (chosen.cover) chosen.cover.set(what); else if (chosen.paint) { chosen.paint.color.set(what); lastColour = what; } done('note'); }
    else if (kind === 'cover') { api.choseCover(what); if ((room ?? api.plain()).cover !== what && own()) { remember(); room.cover = what; done('look'); } else changed('note'); }
    else if (['walls', 'floor', 'light'].includes(kind)) { if ((room ?? api.plain())[kind] !== what && own()) { remember(); room[kind] = what; done('look'); } else changed('note'); }
  }

  const api = {
    startCover: () => 'red', plain: () => ({ cover: 'red', walls: 'none', floor: 'none', light: 'day' }), blocked: () => false, fixed: () => [], viewpoint: () => ({ x: 0, z: 1, facing: 0 }), choseCover: () => {},
    load: () => (ready ??= loadCatalogue().then((c) => { catalogue = c; }).catch((e) => { ready = null; throw e; })),
    async enter(id) { room = store.rooms.find((r) => r.id === id) ?? null; past = []; note = ''; sure = false; tab = 'seat'; show(null); const r = room; if (r) { await api.load(); if (room === r) { show(r); return true; } } return !!r; },
    leave() { held = null; if (sliding) stop(); api.toggle(false); show(null); room = null; },
    toggle(on = !open) { if (on === open) return; open = on; release(); sure = false; note = ''; if (!on) chosen = null; mark(); changed('open'); if (on) api.load().then(() => changed('note'), () => { note = 'The toolkit could not be loaded. Please check the connection.'; changed('note'); }); },
    rename(name) { if (!room) return; room.name = name.replace(/[<>]/g, '').trim().slice(0, 24) || 'My room'; save(); changed('named'); },
    paintNext() { // makes one missing picture; true if it did
      if (!catalogue.length) return false; const i = all().find((i) => !pictures.has(i.id)); if (!i) return false;
      const d = dress(i, i.kind === 'seat' ? 'red' : i.kind === 'made' ? '' : '#c9c2b4'), box = new THREE.Box3(); for (const m of d.group.children) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
      pictures.set(i.id, portrait(d.group, box)); d.leather?.dispose(); if (d.paint) d.paint.dispose(); return true;
    },
    blend(dt) { let busy = false; for (const o of things) if (o.cover?.blend(dt)) busy = true; return busy; },
    pushOut(p) { // people walk round things, not through them
      for (const o of things) { const s = o.space, m = 0.24; if (s.min.y > 1.5 || tall(o) < 0.06) continue; const a = p.x - s.min.x + m, b = s.max.x + m - p.x, c = p.z - s.min.z + m, d = s.max.z + m - p.z; if (a <= 0 || b <= 0 || c <= 0 || d <= 0) continue; const l = Math.min(a, b, c, d); if (l === a) p.x -= a; else if (l === b) p.x += b; else if (l === c) p.z -= c; else p.z += d; }
      return p;
    },
    look, lift, carry, release, tick, choose(o) { choose(o); changed('note'); }, menu, press,
    nudge(id) { if (chosen && ACTIONS[id]) { ACTIONS[id](); settle(chosen); if (held) held.moved = true; moved(); } },
    get open() { return open; }, get room() { return room; }, get chosen() { return chosen; }, get holding() { return !!held; }, get sliding() { return !!sliding; },
    get seats() { return things.filter((o) => o.seat); }, get things() { return things; }, get meshes() { return things.flatMap((o) => o.group.children); }, saved: () => canSave,
  };
  return api;
}
