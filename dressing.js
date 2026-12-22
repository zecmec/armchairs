// The Wood between the Worlds, which you pass through first: mahogany wardrobes, leather and a tall mirror, in
// the art deco hall made by deco.js. Choose who you are here, then go through one of the doors into a room.
import * as THREE from './lib/three.module.js';
import { Builder, bakeAmbient, bakeLamp } from './chair.js';
import { withShading, walnutGrain } from './tv.js';
import { ROOMS } from './rooms.js';
import { boxes, makePlayer, faceHit } from './models.js';
import { makeHall, HALL } from './deco.js';

// In real metres. The wardrobes stand along the back; a wing leans forward at each end.
const DARK = 0, PANEL = 1, BRASS = 2, LEATHER = 3;
const FRONT = -1.3, BACK = -1.86, MID = -1.58, DEEP = 0.56, TOP = 2.12, BASE = 0.12, BAY = 1.42, WIDE = 1.5, PITCH = 1.46 / 6, FIRST = 6;
const GLASS = { w: 0.45, h: 0.93, y: 1.13, z: -1.4 }; // half the mirror's width and height, and its middle
const WING = { x: 2.63, z: -1.07, turn: 0.7, w: 1.06 }, DOOR = { w: 0.832, h: 2.106 };
const OUTER = { turn: 1.2 }; OUTER.x = WING.x + WING.w / 2 * (Math.cos(WING.turn) + Math.cos(OUTER.turn)); OUTER.z = WING.z + WING.w / 2 * (Math.sin(WING.turn) + Math.sin(OUTER.turn));
const MOTTO = { y: 2.45, z: -1.27 };
const STOOL = { x: -1.12, z: -0.1 };
// The wireless stands on a worktop built in between the mirror and the right-hand wardrobe.
const NOOK = { x: 0.945, w: 0.54, top: 0.98, shelf: 1.64, side: 1.235 };
export const MUSIC = { x: NOOK.x, z: FRONT - 0.15 };
const PACKED = 0.172; // the outfits beside it hang a little closer together
const RUN = [
  ...[-2.2, -0.65, 0.65, NOOK.side, 2.2].map((x) => ({ c: [x, 1.1, MID], h: [0.02, 1.0, 0.27], tilt: 0 })),
  { c: [0, 1.1, BACK + 0.01], h: [2.2, 1.0, 0.01], tilt: 0 }, { c: [0, BASE, MID], h: [2.2, 0.012, 0.27], tilt: 0 }, { c: [0, 2.16, MID], h: [2.2, 0.05, 0.27], tilt: 0 },
];
const COLUMNS = 6, ROWS = 2; // how the outfits and portraits are arranged in their two pictures

// Deep-buttoned leather, facing +z: soft diamonds with a brass stud at each corner.
function buttoned(B, part, [x, y, z], w, h, across, down) {
  const a = w / across, b = h / down, depth = 0.028;
  B.cushion(part, [w, h, 0.07], 0.02, [across * 6, down * 6, 1], (p, d) => {
    const u = (p.x + w / 2) / a, v = (p.y + h / 2) / b, s = Math.abs(Math.sin((u + v) * Math.PI / 2)), t = Math.abs(Math.sin((u - v) * Math.PI / 2)), puff = Math.sqrt(s * t);
    if (d.z > 0.3) p.z -= depth * (1 - puff); p.x += x; p.y += y; p.z += z; return d.z > 0.3 ? [0.5 + 0.5 * Math.min(1, puff * 1.6), 0.25 * puff] : [1, 0];
  }, LEATHER);
  for (let i = 1; i < across; i++) for (let j = 1; j < down; j++) if ((i + j) % 2 === 0) B.turned(BRASS, part, [[0.008, 0], [0.006, 0.004], [0, 0.006]], 8, (p) => p.set(x - w / 2 + i * a + p.x, y - h / 2 + j * b + p.z, z + 0.01 + p.y), true);
}

function buildRun() {
  const B = new Builder(4, 2), box = boxes(B);
  [-2.2, -0.65, 0.65, 2.2].forEach((x, i) => {
    box(DARK, i, [x, 1.12, MID], [0.05, TOP - BASE + 0.04, DEEP], 0.004, 1, [1, 16, 8]);
    box(DARK, 9, [x, 1.12, FRONT + 0.012], [0.09, TOP - BASE, 0.03], 0.008, 1, [2, 10, 1]); // flat columns
    box(PANEL, 9, [x, 1.12, FRONT + 0.03], [0.045, TOP - BASE - 0.26, 0.012], 0.005, 1, [1, 10, 1]);
  });
  box(PANEL, 4, [0, 1.12, BACK + 0.008], [4.4, TOP - BASE, 0.016], 0.003, 1, [36, 14, 1]);
  box(PANEL, 5, [0, BASE, MID], [4.4, 0.026, DEEP - 0.02], 0.004, 0, [36, 1, 6]);
  box(DARK, 9, [0, 0.055, MID + 0.012], [4.5, 0.11, DEEP + 0.03], 0.012, 0, [24, 1, 5]);
  box(DARK, 6, [0, 2.17, MID], [4.46, 0.1, DEEP + 0.02], 0.004, 0, [36, 2, 6]);
  box(DARK, 9, [0, 2.232, MID + 0.012], [4.54, 0.03, DEEP + 0.07], 0.012, 0, [24, 1, 5]);
  box(DARK, 9, [0, 2.262, MID + 0.022], [4.62, 0.034, DEEP + 0.13], 0.015, 0, [24, 1, 5]);
  // Over the mirror: a stepped, brass-edged panel that carries the motto
  for (const [w, y, tall, back] of [[2.74, 2.44, 0.33, 0.03], [2.2, 2.47, 0.39, 0.02], [1.0, 2.49, 0.43, 0.01]]) box(DARK, 7, [0, y, MOTTO.z - 0.03 - back], [w, tall, 0.05], 0.008, 0, [16, 3, 1]);
  box(PANEL, 7, [0, MOTTO.y, MOTTO.z - 0.02], [2.5, 0.31, 0.03], 0.006, 0, [16, 3, 1]);
  for (const s of [-1, 1]) {
    box(BRASS, 9, [0, MOTTO.y + s * 0.152, MOTTO.z - 0.002], [2.5, 0.008, 0.012], 0.003, 0, [6, 1, 1]); box(BRASS, 9, [s * 1.246, MOTTO.y, MOTTO.z - 0.002], [0.008, 0.31, 0.012], 0.003, 1, [1, 4, 1]);
    for (let i = 0; i < 3; i++) box(DARK, 9, [s * (1.275 + i * 0.03), 2.435, MOTTO.z - 0.02], [0.018, 0.29 - i * 0.05, 0.03], 0.007, 1, [1, 6, 1]); // reeding at each end
  }
  // The middle: a wall for the mirror, with its frame
  box(PANEL, 9, [0, 1.12, GLASS.z - 0.02], [1.26, TOP - BASE, 0.03], 0.003, 1, [8, 12, 1]);
  for (const s of [-1, 1]) { box(BRASS, 9, [s * (GLASS.w + 0.011), GLASS.y, GLASS.z + 0.006], [0.024, GLASS.h * 2 + 0.046, 0.026], 0.007, 1, [1, 6, 1]); box(BRASS, 9, [0, GLASS.y + s * (GLASS.h + 0.011), GLASS.z + 0.006], [GLASS.w * 2 + 0.046, 0.024, 0.026], 0.007, 0, [6, 1, 1]); }
  for (const s of [-1, 1]) { const half = s < 0 ? 0.72 : (2.17 - NOOK.side) / 2 - 0.02, mid = s < 0 ? -BAY : (2.17 + NOOK.side) / 2; B.turned(BRASS, 9, [[0.012, -half], [0.012, half]], 14, (p) => p.set(mid + p.y, 1.79 - p.x, MID + p.z)); }
  // The nook for the wireless: a cupboard, a polished worktop and a shelf above
  { const { x, w, top, shelf, side } = NOOK, back = -1.66, deep = FRONT - back;
    box(DARK, 9, [side, 1.12, MID], [0.036, TOP - BASE + 0.04, DEEP], 0.004, 1, [1, 16, 8]); box(DARK, 9, [side, 1.12, FRONT + 0.008], [0.056, TOP - BASE, 0.022], 0.007, 1, [2, 10, 1]);
    box(PANEL, 9, [x, 1.12, back], [w, TOP - BASE, 0.016], 0.003, 1, [6, 14, 1]);
    box(DARK, 9, [x, top - 0.018, back + deep / 2 + 0.03], [w + 0.03, 0.036, deep + 0.05], 0.014, 0, [8, 1, 5]); box(DARK, 9, [x, top - 0.05, back + deep / 2 + 0.012], [w, 0.03, deep + 0.03], 0.01, 0, [8, 1, 4]); box(BRASS, 9, [x, top - 0.066, FRONT + 0.012], [w, 0.005, 0.008], 0.002, 0, [4, 1, 1]);
    box(DARK, 9, [x, (top + BASE) / 2 - 0.03, FRONT - 0.02], [w, top - BASE - 0.06, 0.03], 0.004, 1, [4, 8, 1]);
    for (const s of [-1, 1]) { box(PANEL, 9, [x + s * 0.13, 0.5, FRONT - 0.002], [0.22, 0.6, 0.02], 0.009, 1, [3, 6, 1]); B.turned(BRASS, 9, [[0.014, 0], [0.006, 0.004], [0.006, 0.012], [0.013, 0.018], [0.01, 0.026], [0, 0.028]], 14, (p) => p.set(x + s * 0.032 + p.x, 0.56 + p.z, FRONT + 0.006 + p.y), true); }
    box(PANEL, 9, [x, 0.86, FRONT - 0.002], [0.48, 0.09, 0.02], 0.008, 0, [4, 1, 1]); B.turned(BRASS, 9, [[0.014, 0], [0.006, 0.004], [0.006, 0.012], [0.013, 0.018], [0.01, 0.026], [0, 0.028]], 14, (p) => p.set(x + p.x, 0.86 + p.z, FRONT + 0.006 + p.y), true);
    box(DARK, 9, [x, shelf, back + deep / 2], [w, 0.026, deep - 0.01], 0.008, 0, [8, 1, 5]); box(BRASS, 9, [x, shelf, FRONT - 0.002], [w, 0.005, 0.006], 0.002, 0, [4, 1, 1]);
    // A hat box and a few old books on the shelf
    B.turned(LEATHER, 9, [[0, shelf + 0.013], [0.118, shelf + 0.013], [0.12, shelf + 0.018], [0.12, shelf + 0.12]], 32, (p) => { p.x += x - 0.11; p.z += -1.48; }); B.turned(DARK, 9, [[0.12, shelf + 0.118], [0.126, shelf + 0.12], [0.126, shelf + 0.158], [0.12, shelf + 0.166], [0, shelf + 0.17]], 32, (p) => { p.x += x - 0.11; p.z += -1.48; }); B.turned(BRASS, 9, [[0.1205, shelf + 0.06], [0.1225, shelf + 0.062], [0.1225, shelf + 0.068], [0.1205, shelf + 0.07]], 32, (p) => { p.x += x - 0.11; p.z += -1.48; });
    [[0.06, 0.2, 0.034, DARK], [0.1, 0.225, 0.04, PANEL], [0.139, 0.19, 0.032, DARK], [0.18, 0.21, 0.044, PANEL], [0.222, 0.215, 0.034, DARK]].forEach(([at, tall, thick, k]) => { box(k, 9, [x + at, shelf + 0.013 + tall / 2, -1.44], [thick, tall, 0.15], 0.007, 1, [1, 2, 1]); for (const q of [0.2, 0.78]) box(BRASS, 9, [x + at, shelf + 0.013 + tall * q, -1.3645], [thick * 0.86, 0.006, 0.002], 0.0008, 0, [1, 1, 1]); });
  }
  // A low drawer front under each rail
  for (const [x, w] of [[-BAY - 0.365, 0.7], [-BAY + 0.365, 0.7], [1.485, 0.43], [1.935, 0.43]]) { box(PANEL, 9, [x, 0.205, FRONT - 0.03], [w, 0.13, 0.024], 0.006, 0, [6, 2, 1]); B.turned(BRASS, 9, [[0.016, 0], [0.007, 0.004], [0.007, 0.012], [0.015, 0.018], [0.012, 0.026], [0, 0.028]], 14, (p) => p.set(x + p.x, 0.205 + p.z, FRONT - 0.018 + p.y), true); }
  return B.finish();
}

function buildWing() { // stands on y = 0 and faces +z
  const B = new Builder(4, 2), box = boxes(B), w = WING.w / 2;
  for (const s of [-1, 1]) box(DARK, 1, [s * (w - 0.055), 1.06, 0], [0.11, 2.12, 0.09], 0.006, 1, [2, 14, 2]);
  box(DARK, 1, [0, 2.17, 0], [WING.w, 0.1, 0.1], 0.005, 0, [10, 2, 2]);
  box(DARK, 1, [0, 2.232, 0.004], [WING.w + 0.05, 0.03, 0.15], 0.012, 0, [8, 1, 2]); box(DARK, 1, [0, 2.262, 0.008], [WING.w + 0.1, 0.034, 0.19], 0.015, 0, [8, 1, 2]);
  return B.finish();
}

function buildDoor() { // hung on x = 0, reaching towards +x
  const B = new Builder(4, 2), box = boxes(B), { w, h } = DOOR, mid = w / 2;
  for (const x of [0.055, w - 0.055]) box(DARK, 1, [x, h / 2, 0], [0.11, h, 0.045], 0.006, 1, [1, 12, 1]);
  for (const [y, tall] of [[0.12, 0.24], [0.86, 0.13], [h - 0.06, 0.12]]) box(DARK, 1, [mid, y, 0], [w - 0.21, tall, 0.044], 0.006, 0, [6, 1, 1]);
  box(PANEL, 1, [mid, 1, -0.006], [w - 0.2, h - 0.04, 0.02], 0.003, 1, [5, 10, 1]);
  buttoned(B, 2, [mid, 1.455, 0], w - 0.215, 0.98, 3, 5);
  box(PANEL, 2, [mid, 0.515, 0.01], [w - 0.32, 0.45, 0.018], 0.008, 1, [4, 4, 1]);
  B.turned(BRASS, 3, [[0.026, 0], [0.026, 0.004], [0.01, 0.008], [0.01, 0.026], [0.024, 0.036], [0.028, 0.047], [0.02, 0.058], [0, 0.061]], 24, (p) => p.set(w - 0.06 + p.x, 0.98 + p.z, 0.0225 + p.y), true);
  return B.finish();
}

function buildStool() {
  const B = new Builder(4, 3);
  B.cushion(1, [0.86, 0.15, 0.56], 0.05, [24, 2, 16], (p, d) => {
    const s = Math.abs(Math.sin((p.x / 0.143 + p.z / 0.14) * Math.PI / 2)), t = Math.abs(Math.sin((p.x / 0.143 - p.z / 0.14) * Math.PI / 2)), puff = Math.sqrt(s * t), top = d.y > 0.5;
    if (top) p.y += 0.022 * Math.cos(p.x / 0.43 * 1.3) * Math.cos(p.z / 0.28 * 1.3) - 0.02 * (1 - puff); p.y += 0.375; return top ? [0.55 + 0.45 * Math.min(1, puff * 1.6), 0.3 * puff] : [1, 0.1];
  }, LEATHER);
  boxes(B)(DARK, 2, [0, 0.275, 0], [0.82, 0.055, 0.52], 0.008, 0, [8, 1, 6]);
  for (const x of [-0.35, 0.35]) for (const z of [-0.2, 0.2]) B.turned(DARK, 3, [[0, 0], [0.013, 0.001], [0.016, 0.02], [0.014, 0.05], [0.026, 0.17], [0.022, 0.19], [0.03, 0.21], [0.03, 0.26]], 16, (p) => { p.x += x; p.z += z; });
  return B.finish();
}
const STOOL_BLOCKS = [{ c: [0, 0.375, 0], h: [0.4, 0.06, 0.25], tilt: 0 }, { c: [0, 0.375, 0], h: [0.4, 0.06, 0.25], tilt: 0 }, { c: [0, 0.275, 0], h: [0.4, 0.02, 0.25], tilt: 0 }];

function hangerShape() {
  const B = new Builder(1, 2);
  B.cushion(0, [0.36, 0.022, 0.016], 0.007, [10, 1, 1], (p) => { p.y += -0.055 - 1.3 * p.x * p.x; });
  B.turned(0, 0, [[0.003, -0.05], [0.003, 0.03]], 8, (p) => p);
  return B.finish()[0];
}

const words = (w, h) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { g: c.getContext('2d'), t, w, h };
};

export function makeDressingRoom(shaded, leather, lampDirs, characters, version, still, buttons) {
  const group = new THREE.Group(), deco = makeHall(still); group.add(deco.group);
  const UP = new THREE.Vector3(0, 1, 0), solid = [], wood = walnutGrain();
  const paints = [shaded({ map: wood, color: 0x7a3219, roughness: 0.34 }), shaded({ map: wood, color: 0x93401f, roughness: 0.32 }), shaded({ color: 0xb08d55, roughness: 0.32, metalness: 1 }), leather];
  const build = (shapes, home, blocks) => {
    group.updateMatrixWorld(true); const lamp = lampDirs.map((d) => d.clone().applyAxisAngle(UP, -home.rotation.y).toArray());
    shapes.forEach((s, i) => { if (!s.index.count) return; const m = new THREE.Mesh(withShading(s, blocks && bakeAmbient(s, blocks), blocks && bakeLamp(s, lamp, blocks)), paints[i]); home.add(m); solid.push(m); });
  };
  const run = new THREE.Group(); group.add(run); build(buildRun(), run, RUN);
  const wings = [-1, 1].map((side) => { const g = new THREE.Group(); g.position.set(side * WING.x, 0, WING.z); g.rotation.y = -side * WING.turn; group.add(g); build(buildWing(), g); return g; });
  const hang = (id, name, wing, own) => { const hinge = new THREE.Group(); hinge.position.set(-DOOR.w / 2, 0.01, 0); wing.add(hinge); build(buildDoor(), hinge); return { id, name, wing, hinge, ajar: 0, own }; };
  // A room that comes with the page has a door only if its settings let everyone see it.
  const doors = Object.entries(ROOMS).filter(([, r]) => !r.settings || r.settings.see === 'everyone').map(([id, r]) => hang(id, r.name, wings[r.door === 'left' ? 0 : 1]));
  // Two more doors, further round, wait out of sight until you make rooms of your own.
  for (const side of [1, -1]) {
    const g = new THREE.Group(); g.position.set(side * OUTER.x, 0, OUTER.z); g.rotation.y = -side * OUTER.turn; g.visible = false; group.add(g); build(buildWing(), g); doors.push(hang('', '', g, true));
  }
  const shown = () => doors.filter((d) => d.wing.visible);
  const stool = new THREE.Group(); stool.position.set(STOOL.x, 0, STOOL.z); stool.rotation.y = 0.5; group.add(stool); build(buildStool(), stool, STOOL_BLOCKS);
  const music = makePlayer('shelf', shaded, buttons); music.group.position.set(MUSIC.x, NOOK.top, MUSIC.z); group.add(music.group); for (const m of music.group.children) if (m !== music.screen) solid.push(m);
  group.updateMatrixWorld(true); const musicBox = music.box.clone().applyMatrix4(music.group.matrixWorld);
  for (const d of doors) d.within = d.wing.matrixWorld.clone().invert();

  // The mirror glass reflects the hall behind you; the person is drawn over it separately.
  const mirror = { w: GLASS.w, h: GLASS.h, placeIn: { value: new THREE.Matrix4().makeTranslation(0, GLASS.y, GLASS.z) }, person: { value: new THREE.Vector3(0, 0, 99) }, feet: { value: [new THREE.Vector3(0, 0, 99), new THREE.Vector3(0, 0, 99)] }, glass: null };
  mirror.glass = new THREE.Mesh(new THREE.PlaneGeometry(GLASS.w * 2, GLASS.h * 2), new THREE.ShaderMaterial({
    uniforms: { ...deco.uniforms, person: mirror.person, feet: mirror.feet, mirror: mirror.placeIn },
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform vec3 person, feet[2]; uniform mat4 mirror; ${deco.optics} void main() {
      vec3 d = reflect(normalize(w - cameraPosition), mirror[2].xyz);
      vec3 c = hall(w, d, 0.0);
      if (d.y < 0.0) { vec2 f = w.xz - d.xz * w.y / d.y; c *= 1.0 - 0.45 * exp(-9.0 * dot(f - person.xz, f - person.xz));
        for (int i = 0; i < 2; i++) { vec2 q = f - feet[i].xz; c *= 1.0 - 0.72 * exp(-55.0 * dot(q, q)) * clamp(1.0 - feet[i].y * 6.0, 0.2, 1.0); } } // a dark patch under each shoe
      vec2 e = (transpose(mat3(mirror)) * (w - mirror[3].xyz)).xy; float edge = max(abs(e.x) - ${(GLASS.w - 0.018).toFixed(3)}, abs(e.y) - ${(GLASS.h - 0.018).toFixed(3)});
      c *= edge > 0.0 ? 0.86 : 0.95; // a bevelled edge
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  mirror.glass.position.set(0, GLASS.y, GLASS.z); group.add(mirror.glass);

  // Outfits on the two rails, each with its owner's portrait above
  const slotX = (i) => (i < FIRST ? -BAY + (i - 2.5) * PITCH : 1.715 + (i - FIRST - (characters.length - FIRST - 1) / 2) * PACKED);
  const cell = (geo, i) => { const uv = geo.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, (i % COLUMNS + uv.getX(j)) / COLUMNS, 1 - (Math.floor(i / COLUMNS) + 1 - uv.getY(j)) / ROWS); return geo; };
  const cloth = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }), faces = new THREE.MeshBasicMaterial({ toneMapped: false });
  const metal = shaded({ color: 0x3a2415, roughness: 0.5 }), hanger = withShading(hangerShape()), inside = new THREE.Group(); inside.visible = false; group.add(inside);
  const items = characters.map((c, i) => {
    const hook = new THREE.Group(); hook.position.set(slotX(i), 1.775, MID);
    const sheet = cell(new THREE.PlaneGeometry(0.62, 1.5, 8, 1), i), P = sheet.attributes.position; // gently curved, like cloth over shoulders
    for (let j = 0; j < P.count; j++) P.setZ(j, 0.05 * Math.cos(P.getX(j) / 0.31 * Math.PI / 2));
    const outfit = new THREE.Mesh(sheet, cloth); outfit.position.y = -0.79; hook.add(outfit, new THREE.Mesh(hanger, metal));
    const face = new THREE.Mesh(cell(new THREE.PlaneGeometry(0.18, 0.225), i), faces); face.position.set(slotX(i), 1.985, FRONT - 0.04);
    inside.add(hook, face); return { hook, face, out: 0, size: i < FIRST ? 1 : 0.88, turn: i < FIRST ? 0.82 : 1.02 };
  });

  // The motto, in raised brass. It appears once its two pictures have loaded.
  const load = (n) => new THREE.TextureLoader().loadAsync(`${n}.webp?v=${version}`).then((t) => { t.anisotropy = 8; return t; });
  Promise.all([load('motto'), load('motto-shape')]).then(([map, normalMap]) => {
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshStandardMaterial({ map, normalMap, metalness: 1, roughness: 0.3, transparent: true, depthWrite: false }));
    m.position.set(0, MOTTO.y, MOTTO.z + 0.002); group.add(m);
  }).catch(() => { /* the panel stays plain */ });

  // Painted name boards: one over the mirror, one over each door
  const unlit = [cloth, faces]; // these take their light from the hour, not from the lamp
  const plate = (w, home, x, y, z) => { const b = words(1024, 144), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 144 / 1024), new THREE.MeshBasicMaterial({ map: b.t, toneMapped: false })); unlit.push(m.material); m.position.set(x, y, z); home.add(m); let said = '';
    return (text) => {
      if (text === said) return; said = text; const { g, w, h } = b;
      g.fillStyle = '#2a1409'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a58450'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#ecd9ae'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 70px Georgia, serif'; g.fillText(text, w / 2, h / 2 + 4, w - 60); b.t.needsUpdate = true;
    }; };
  const say = plate(0.66, group, 0, 2.17, FRONT + 0.0085);
  for (const d of doors) d.say = plate(0.66, d.wing, 0, 2.17, 0.0515);

  let hovered = -1, atDoor = null, leaving = null, chosen = -1, loading = null;
  const describe = () => { say(hovered >= 0 ? characters[hovered].name : chosen >= 0 ? `You are ${characters[chosen].name}` : 'Choose who you are'); for (const d of doors) d.say(atDoor === d.id && chosen < 0 ? 'Choose an outfit first' : `Enter ${d.name}`); };
  describe();
  const hitAt = new THREE.Vector3(), inner = new THREE.Ray(), front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -FRONT), door = new THREE.Box3(new THREE.Vector3(-DOOR.w / 2 - 0.1, 0, -0.1), new THREE.Vector3(DOOR.w / 2 + 0.1, 2.28, 0.15)), away = new THREE.Vector3();
  const slot = (p) => { if (p.y < 0.28 || p.y > 2.11) return -1; const i = characters.findIndex((c, j) => Math.abs(p.x - slotX(j)) <= (j < FIRST ? PITCH : PACKED) / 2); return i; };
  const musicAt = (ray) => { // the light switch, or the wireless and which spot on its buttons a line of sight meets
    const light = deco.look(ray); if (light) return light; if (!ray.intersectBox(musicBox, hitAt)) return null; const at = hitAt.clone(), uv = faceHit(music.screen, ray, at); return { music: true, uv, at, far: at.distanceTo(ray.origin) };
  };
  return {
    group, mirror, musicAt, deco, get solid() { return solid.filter((m) => { for (let p = m; p; p = p.parent) if (p !== group && !p.visible) return false; return true; }); },
    setRooms(list) { doors.filter((d) => d.own).forEach((d, i) => { const r = list[i]; d.id = r?.id ?? ''; d.name = r?.name ?? ''; d.wing.visible = !!r; }); describe(); }, // your own rooms
    get chosen() { return chosen; },
    load() { return loading ??= Promise.all([['outfits', cloth], ['portraits', faces]].map(([n, m]) => new THREE.TextureLoader().loadAsync(`people/${n}.webp?v=${version}`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.needsUpdate = true; }))).then(() => { inside.visible = true; }).catch((e) => { loading = null; throw e; }); },
    hover(what) { deco.point(what?.light); const s = what?.slot ?? -1, d = what?.door ?? null; if (s === hovered && d === atDoor) return; hovered = s; atDoor = d; describe(); },
    choose(i) { chosen = i; describe(); },
    leave(id) { leaving = id; if (!id) for (const d of doors) d.ajar = 0; }, // which door is being used
    look(ray) { // what a line of sight meets
      const m = musicAt(ray); if (m) return m;
      for (const d of shown()) if (inner.copy(ray).applyMatrix4(d.within).intersectBox(door, hitAt)) return { door: d.id };
      if (ray.intersectPlane(front, hitAt)) { const s = slot(hitAt); if (s >= 0) return { slot: s }; if (Math.abs(hitAt.x) < 0.5 && hitAt.y > 0.15 && hitAt.y < 2.1) return { mirror: true }; if (Math.abs(hitAt.x) < 2.3 && hitAt.y > 0 && hitAt.y < 2.3) return { wall: true }; }
      return null;
    },
    touch(p) {
      for (const d of shown()) if (door.containsPoint(away.copy(p).applyMatrix4(d.within))) return { door: d.id };
      if (p.z < FRONT && Math.abs(p.x) < 2.3 && p.y < 2.3) { const s = slot(p); return s >= 0 ? { slot: s } : Math.abs(p.x) < 0.5 ? { mirror: true } : { wall: true }; }
      return null;
    },
    pushOut(p) { // keep visitors in front of the furniture
      const s = Math.hypot(p.x - STOOL.x, p.z - STOOL.z); if (s < 0.68) { if (s < 1e-3) p.z += 0.68; else { p.x += (p.x - STOOL.x) / s * (0.68 - s); p.z += (p.z - STOOL.z) / s * (0.68 - s); } }
      for (const side of [-1, 1]) { const nx = -side * Math.sin(WING.turn), nz = Math.cos(WING.turn), d = (p.x - side * WING.x) * nx + (p.z - WING.z) * nz; if (d < 0.45) { p.x += nx * (0.45 - d); p.z += nz * (0.45 - d); } }
      for (const d of doors) if (d.own && d.wing.visible) { const side = Math.sign(d.wing.position.x), nx = -side * Math.sin(OUTER.turn), nz = Math.cos(OUTER.turn), far = (p.x - d.wing.position.x) * nx + (p.z - d.wing.position.z) * nz; if (far < 0.45 && Math.abs((p.x - d.wing.position.x) * nz - (p.z - d.wing.position.z) * nx) < 0.75) { p.x += nx * (0.45 - far); p.z += nz * (0.45 - far); } }
      p.x = Math.min(HALL.x - 0.5, Math.max(0.5 - HALL.x, p.x)); p.z = Math.min(HALL.front - 0.45, Math.max(p.z, -0.72)); return p;
    },
    update(dt, seconds) {
      let busy = false; deco.update(dt, seconds); for (const m of unlit) m.color.copy(deco.soft);
      for (const d of doors) {
        const goal = leaving === d.id ? 1.35 : atDoor === d.id && chosen >= 0 ? 0.3 : 0, by = goal - d.ajar;
        if (Math.abs(by) > 0.002) { d.ajar += still ? by : by * (1 - Math.exp(-dt * (leaving ? 5 : 7))); busy = true; } else d.ajar = goal;
        d.hinge.rotation.y = d.ajar;
      }
      items.forEach((it, i) => {
        const to = i === hovered ? 1 : i === chosen ? 0.6 : 0, d = to - it.out; if (Math.abs(d) > 0.002) { it.out += still ? d : d * (1 - Math.exp(-dt * 9)); busy = true; } else it.out = to;
        it.hook.rotation.y = it.turn - 0.7 * it.out; it.hook.position.z = MID + 0.13 * it.out; it.face.scale.setScalar(it.size * (1 + 0.12 * it.out)); it.face.position.z = FRONT - 0.04 + 0.03 * it.out;
      });
      return busy;
    },
  };
}
