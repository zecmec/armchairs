// The materials that things can be made of: woods, metals, stones, fabrics and patterned pieces.
// Everything shares one material and one stack of small pictures, which keeps big rooms quick to draw.
// To add a finish, add a line to SKINS.
import * as THREE from './lib/three.module.js';
import { calacatta } from './deco.js';

const W = ['wood', 'Wood'], M = ['metal', 'Metal'], S = ['stone', 'Stone'], C = ['cloth', 'Fabric'], O = ['other', 'Other'];
export const FAMILIES = ['wood', 'metal', 'stone', 'cloth', 'other'], FAMILY_NAMES = { wood: 'Wood', metal: 'Metal', stone: 'Stone', cloth: 'Fabric', other: 'Other' };
// family, name, picture, colour, metal (0 to 1), rough (0 to 1), metres covered by one picture, how brightly it glows
const row = ([family], name, pic, colour, metal, rough, across = 0.6, glow = 0) => ({ family, name, pic, colour, metal, rough, across, glow });
export const SKINS = {
  walnut: row(W, 'Walnut', 'grain', '#7a4322', 0, 0.3),
  brass: row(M, 'Brass', 'brushed', '#c39a52', 1, 0.24),
  calacatta: row(S, 'White marble', 'calacatta', '#ffffff', 0, 0.14, 0.9),
  velvet: row(C, 'Velvet', 'velvet', '#ffffff', 0, 0.95, 0.4),
  black: row(O, 'Black', 'plain', '#0b0a0a', 0, 0.35),
  white: row(O, 'White', 'plain', '#f2efe8', 0, 0.4),
  lamp: row(O, 'Lamp glass', 'plain', '#ffd9a0', 0, 0.5, 1, 1.15),
};
export const SKIN_IDS = Object.keys(SKINS), skinAt = (id) => SKIN_IDS.indexOf(id);
export const FABRICS = ['#7a1420', '#5a1a3c', '#c8a04a', '#0f4a3a', '#1c3f78', '#1d6a70', '#d9cdb4', '#d39a94', '#6d4a86', '#8a3a1a', '#1a1818', '#e9e4da'];
const MAKES = { wood: ['walnut'], metal: ['brass'], stone: ['calacatta'], cloth: ['velvet'], other: ['black', 'white'] };
export const finishesOf = (family) => MAKES[family] ?? [];

// ---------- The pictures ----------
const Z = 512, TAU = Math.PI * 2;
const speck = (g, rnd, n, a, light = '255,255,255', dark = '0,0,0', big = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? dark : light},${rnd() * a})`; g.fillRect(rnd() * Z, rnd() * Z, 1 + rnd() * big, 1 + rnd() * big); } };
const wash = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, Z, Z); };
const wrap = (draw, x, y, r) => { for (const a of [0, Z, -Z]) for (const b of [0, Z, -Z]) if (x + a > -r && x + a < Z + r && y + b > -r && y + b < Z + r) draw(x + a, y + b); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const flower = (g, x, y, r, petals, ink, eye) => { g.fillStyle = ink; for (let i = 0; i < petals; i++) { const a = i / petals * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.3, a, 0, 7); g.fill(); } g.fillStyle = eye; g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill(); };
const pomegranate = (g, x, y, s, ink, line) => { g.fillStyle = ink; g.strokeStyle = line; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(x, y - s); g.bezierCurveTo(x + s * 0.8, y - s * 0.5, x + s * 0.7, y + s * 0.6, x, y + s * 0.9); g.bezierCurveTo(x - s * 0.7, y + s * 0.6, x - s * 0.8, y - s * 0.5, x, y - s); g.fill(); for (const k of [0.72, 0.44]) { g.beginPath(); g.ellipse(x, y, s * 0.55 * k, s * 0.8 * k, 0, 0, 7); g.stroke(); } for (const m of [-1, 1]) { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x + m * s, y + s * 1.1, x + m * s * 1.25, y + s * 0.3, x + m * s * 0.95, y - s * 0.1); g.bezierCurveTo(x + m * s * 0.95, y + s * 0.5, x + m * s * 0.5, y + s * 0.75, x, y + s * 0.9); g.fill(); } };
const star8 = (g, x, y, r, inner = 0.76, turn = Math.PI / 8) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + turn, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
const PICS = {
  plain: (g) => wash(g, '#fff'),
  brushed: (g, rnd) => { wash(g, '#f4f4f4'); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,120,120' : '255,255,255'},.10)`; g.fillRect(0, rnd() * Z, Z, 1); } },
  grain: (g, rnd) => { wash(g, '#c9c9c9'); for (let i = 0; i < 260; i++) { const x = rnd() * Z, dark = rnd() < 0.55, w = 0.7 + rnd() ** 3 * 9, k = 1 + Math.floor(rnd() * 2), a = 3 + rnd() * 9, p = rnd() * 7; g.strokeStyle = dark ? `rgba(20,10,5,${0.06 + rnd() * 0.24})` : `rgba(255,250,240,${0.05 + rnd() * 0.2})`; g.lineWidth = w; for (const o of [-Z, 0, Z]) { g.beginPath(); for (let j = 0; j <= 24; j++) g.lineTo(o + x + Math.sin(j / 24 * TAU * k + p) * a, j / 24 * Z); g.stroke(); } } },
  calacatta: (g, rnd) => calacatta(g, 0, 0, Z, rnd),
  velvet: (g, rnd) => { wash(g, '#dedede'); for (let i = 0; i < 90; i++) { const r = 20 + rnd() * 60; g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; wrap((x, y) => { g.beginPath(); g.ellipse(x, y, r, r * 0.5, i, 0, 7); g.fill(); }, rnd() * Z, rnd() * Z, r); } speck(g, rnd, 26000, 0.14, '255,255,255', '0,0,0', 1); },
};
const PIC_IDS = Object.keys(PICS);
function draw(name) { const c = document.createElement('canvas'); c.width = c.height = Z; let seed = 7 + PIC_IDS.indexOf(name) * 131; const g = c.getContext('2d', { willReadFrequently: true }); PICS[name](g, () => (seed = (seed * 16807) % 2147483647) / 2147483647); return c; }
let stack = null; const ready = new Set(), swatch = new Map();
function pictures() { if (!stack) { stack = new THREE.DataArrayTexture(new Uint8Array(Z * Z * 4 * PIC_IDS.length).fill(200), Z, Z, PIC_IDS.length); stack.colorSpace = THREE.SRGBColorSpace; stack.wrapS = stack.wrapT = THREE.RepeatWrapping; stack.magFilter = THREE.LinearFilter; stack.minFilter = THREE.LinearMipmapLinearFilter; stack.generateMipmaps = true; stack.anisotropy = 4; } return stack; }
// Paints the pictures these finishes need, if they are not there yet.
export function readySkins(ids) {
  let fresh = false; for (const id of ids) { const pic = SKINS[id]?.pic; if (!pic || ready.has(pic)) continue; ready.add(pic); const c = draw(pic), px = c.getContext('2d').getImageData(0, 0, Z, Z).data, row = Z * 4, at = PIC_IDS.indexOf(pic) * Z * row, t = pictures(); for (let y = 0; y < Z; y++) t.image.data.set(px.subarray(y * row, (y + 1) * row), at + (Z - 1 - y) * row); fresh = true; }
  if (fresh) pictures().needsUpdate = true;
}
export function skinPicture(id) { // a small square of a finish, for its button
  if (!swatch.has(id)) { const s = SKINS[id], c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.drawImage(draw(s.pic), 0, 0, 300, 300, 0, 0, 96, 96); g.globalCompositeOperation = 'multiply'; g.fillStyle = s.colour; g.fillRect(0, 0, 96, 96); if (s.metal > 0.5 || s.rough < 0.13) { g.globalCompositeOperation = 'source-over'; const b = g.createLinearGradient(0, 0, 96, 96); for (const [k, a] of [[0, 0], [0.3, s.metal ? 0.55 : 0.28], [0.45, 0], [0.75, s.metal ? 0.3 : 0.1], [1, 0]]) b.addColorStop(k, `rgba(255,255,255,${a})`); g.fillStyle = b; g.fillRect(0, 0, 96, 96); } swatch.set(id, c); }
  return swatch.get(id);
}
let table = null;
function facts() { if (table) return table; const n = SKIN_IDS.length, d = new Float32Array(n * 8), c = new THREE.Color(); SKIN_IDS.forEach((id, i) => { const s = SKINS[id]; c.set(s.colour); d.set([c.r, c.g, c.b, PIC_IDS.indexOf(s.pic)], i * 4); d.set([s.metal, s.rough, 1 / s.across, s.glow], (n + i) * 4); }); table = new THREE.DataTexture(d, n, 2, THREE.RGBAFormat, THREE.FloatType); table.needsUpdate = true; return table; }

// Lamps that people have placed, so that what is near them is lit. xyz: where, w: how strong.
export const lampsAt = { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, lampPower = { value: 0 };
export const NEAR = `uniform vec4 placed[8]; uniform float lampPower;
  vec3 nearLamps(vec3 p, vec3 n) { vec3 c = vec3(0.0); for (int i = 0; i < 8; i++) if (placed[i].w > 0.0) { vec3 q = placed[i].xyz - p; float far = dot(q, q); c += vec3(1.0, 0.70, 0.40) * placed[i].w * (0.45 + 0.55 * dot(n, q / sqrt(far + 0.01))) * 0.62 / (0.35 + far); } return max(c, vec3(0.0)) * lampPower; }`;

// One finish for a whole thing. `swap` exchanges one wood for another, and so on; -1 leaves it alone.
export function makeFine(shaded, seeThrough = false) {
  const m = shaded(seeThrough ? { roughness: 0.04, transparent: true, opacity: 0.28, depthWrite: false } : { roughness: 1, metalness: 1 }), before = m.onBeforeCompile;
  m.swap = { value: [-1, -1, -1, -1, -1] }; m.every = { value: -1 }; m.dye = { value: new THREE.Vector4(1, 1, 1, 0) };
  m.onBeforeCompile = (s) => {
    before(s); Object.assign(s.uniforms, { skins: { value: pictures() }, facts: { value: facts() }, swap: m.swap, every: m.every, dye: m.dye });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 skin; attribute vec2 lay; attribute vec3 tone; uniform highp sampler2D facts; uniform float swap[5], every; uniform vec4 dye;
      varying vec2 vLay; varying vec3 vTone; flat varying vec4 vFacts;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      int fam = int(skin.y + 0.5); float other = every >= 0.0 && fam < 6 ? every : fam < 5 ? swap[fam] : -1.0; int id = int((other >= 0.0 ? other : skin.x) + 0.5);
      vec4 fa = texelFetch(facts, ivec2(id, 0), 0), fb = texelFetch(facts, ivec2(id, 1), 0);
      vLay = lay * (skin.x > -0.5 && fam < 6 ? fb.z : 1.0); vTone = fa.rgb * (fam == 3 && dye.w > 0.5 && every < 0.0 ? dye.rgb : other >= 0.0 && fam != 3 ? vec3(1.0) : tone); vFacts = vec4(fa.w, fb.x, fb.y, fb.w);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray skins; varying vec2 vLay; varying vec3 vTone; flat varying vec4 vFacts;')
      .replace('#include <map_fragment>', seeThrough ? 'diffuseColor.rgb = vTone;' : 'diffuseColor.rgb = texture(skins, vec3(vLay, floor(vFacts.x + 0.5))).rgb * vTone;')
      .replace('#include <roughnessmap_fragment>', seeThrough ? 'float roughnessFactor = roughness;' : 'float roughnessFactor = vFacts.z;').replace('#include <metalnessmap_fragment>', seeThrough ? 'float metalnessFactor = 0.0;' : 'float metalnessFactor = vFacts.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFacts.w;');
  };
  m.customProgramCacheKey = () => (seeThrough ? 'clear' : 'fine'); return m;
}
// "wood=ebony,metal=chrome,dye=#112233" as data, with anything unknown left out
export function readFinish(text) {
  const out = {}; for (const bit of String(text ?? '').split(',').slice(0, 8)) { const [k, v] = bit.split('='); if (k === 'dye' ? /^#[0-9a-f]{6}$/i.test(v) : (k === 'every' || FAMILIES.includes(k)) && Object.hasOwn(SKINS, v ?? '')) out[k] = v; } return out;
}
export const writeFinish = (f) => Object.entries(f).map(([k, v]) => `${k}=${v}`).join();
const dyeTone = new THREE.Color();
export function wearFinish(m, finish) { const f = readFinish(finish); readySkins(Object.values(f).filter((v) => !v.startsWith('#'))); FAMILIES.forEach((k, i) => { m.swap.value[i] = f[k] ? skinAt(f[k]) : -1; }); m.every.value = f.every ? skinAt(f.every) : -1; if (f.dye) { dyeTone.set(f.dye); m.dye.value.set(dyeTone.r, dyeTone.g, dyeTone.b, 1); } else m.dye.value.set(1, 1, 1, 0); }
