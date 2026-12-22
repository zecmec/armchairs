// Turns an item's description into something solid. Descriptions are only data: whatever a file
// says, nothing here runs code from it, and anything unknown or oversized is refused.
import * as THREE from './lib/three.module.js';
import { Builder } from './chair.js';
import { withShading } from './tv.js';
import { SKINS } from './palette.js';
import { forge, FORGED, copiesOf } from './forge.js';

const PAINTS = ['cover', 'wood', 'brass', 'colour', 'glow'], SHAPES = [...FORGED, 'wingback'], KINDS = ['seat', 'block', 'made', 'media', 'part', 'table', 'bar', 'stage', 'light', 'deco'], DOES = ['picture', 'jukebox'], HANGS = ['wall', 'floor', 'ceiling'];
const OLD = ['box', 'cushion', 'cylinder', 'cone', 'ball', 'ring', 'ramp', 'wingback'];
export const MOST_PARTS = 48;
const MOST_FINE = 90, MOST_COPIES = 700, isFine = (paint) => paint === 'clear' || Object.hasOwn(SKINS, paint);
// Which times and places the toolkit knows. An item may belong to several.
export const STYLES = { newyork: 'Deco New York', london: 'Deco London', paris: 'Belle Époque Paris', spain: '18th-century Spain', italy: 'Renaissance Italy', georgian: 'Georgian England', moorish: 'Moorish Granada', japan: 'Edo Japan' };
const num = (v, a, b, or) => { const n = v === undefined ? or : Number(v); if (!Number.isFinite(n)) throw new Error('a number is missing or wrong'); return Math.min(b, Math.max(a, n)); };
const text = (v, most, or) => (typeof v === 'string' && v.trim() ? v.trim().replace(/[<>]/g, '').slice(0, most) : or);
const colour = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#ffffff');

export function checkItem(r) { // returns a clean copy with only the things we understand
  if (!r || typeof r.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(r.id)) throw new Error('the item needs a simple id');
  if (r.player !== undefined) { // one of the built-in music players
    if (!['jukebox', 'gramophone', 'wireless'].includes(r.player)) throw new Error(`${r.id}: unknown player`);
    return { id: r.id, name: text(r.name, 40, 'Something'), kind: 'media', maker: text(r.maker, 40, 'Unknown'), does: 'jukebox', hang: false, player: r.player, parts: [] };
  }
  if (!KINDS.includes(r.kind)) throw new Error(`${r.id}: unknown kind`);
  const fine = Array.isArray(r.parts) && r.parts.some((p) => isFine(p.paint)), most = fine ? MOST_FINE : MOST_PARTS; let copies = 0;
  if (!Array.isArray(r.parts) || !r.parts.length || r.parts.length > most) throw new Error(`${r.id}: needs 1 to ${most} parts`);
  const out = { id: r.id, name: text(r.name, 40, 'Something'), kind: r.kind, maker: text(r.maker, 40, 'Unknown'), parts: r.parts.map((p) => {
    if (!SHAPES.includes(p.shape)) throw new Error(`${r.id}: unknown shape`);
    if (p.shape === 'wingback') return { shape: 'wingback' };
    const three = (a, lo, hi, or) => [0, 1, 2].map((i) => num(a?.[i], lo, hi, or));
    const flat = (l, least) => { if (!Array.isArray(l) || l.length < least || l.length > 80) throw new Error(`${r.id}: an outline is missing or too long`); return l.map((q) => [num(q?.[0], -6, 6), num(q?.[1], -6, 6)]); };
    const paint = PAINTS.includes(p.paint) || isFine(p.paint) ? p.paint : 'colour', part = { shape: p.shape, size: three(p.size, 0.001, 6, OLD.includes(p.shape) ? undefined : 1), at: three(p.at, -6, 6, 0), turn: three(p.turn, -360, 360, 0), paint, colour: colour(p.colour), round: num(p.round, 0, 0.2, 0) };
    if (p.shape === 'lathe') Object.assign(part, { line: flat(p.line, 2).map(([a, b]) => [Math.max(0, a), b]), squash: num(p.squash, 0.1, 10, 1), arc: num(p.arc, 5, 360, 360) });
    if (p.shape === 'plate') Object.assign(part, { line: flat(p.line, 3), holes: (Array.isArray(p.holes) ? p.holes : []).slice(0, 12).map((h) => flat(h, 3)), bend: num(p.bend, -2, 2, 0) });
    if (p.shape === 'tube') { if (!Array.isArray(p.path) || p.path.length < 2 || p.path.length > 60) throw new Error(`${r.id}: a path is missing or too long`); Object.assign(part, { path: p.path.map((q) => three(q, -6, 6, 0)), thick: num(p.thick, 0.001, 0.5, 0.01), smooth: p.smooth === true, closed: p.closed === true }); if (p.taper !== undefined) part.taper = num(p.taper, 0.0005, 0.5); }
    if (p.shape === 'drape') Object.assign(part, { folds: Math.round(num(p.folds, 1, 24, 8)), gather: num(p.gather, 0, 0.8, 0), swag: num(p.swag, 0, 2, 0) });
    if (p.shape === 'leaf') part.arch = num(p.arch, 1, 170, 60);
    if (p.fit === true) part.fit = true; if (p.mirror === true) part.mirror = true; if (p.spin !== undefined) part.spin = Math.round(num(p.spin, 1, 48)); if (p.row) part.row = [Math.round(num(p.row[0], 1, 60)), ...[1, 2, 3].map((i) => num(p.row[i], -4, 4, 0))];
    copies += (part.spin ?? 1) * (part.row?.[0] ?? 1); if (copies > MOST_COPIES) throw new Error(`${r.id}: too many pieces`); return part;
  }) };
  out.styles = (Array.isArray(r.styles) ? r.styles : []).filter((s) => Object.hasOwn(STYLES, s)); out.fine = fine; out.group = text(r.group, 24, '');
  out.families = [...new Set(out.parts.map((p) => SKINS[p.paint]?.family).filter((f) => f && f !== 'other'))]; if (out.parts.some((p) => p.paint === 'neon')) out.families = []; // a neon sign has no finish to choose
  if (typeof r.look === 'string' && /^[a-z-]{1,24}$/.test(r.look)) out.look = r.look;
  if (HANGS.includes(r.hangs)) { out.hang = r.kind !== 'media' || r.hangs !== 'ceiling'; out.hangs = r.hangs; }
  if (r.walk === true) out.walk = true; if (r.deck === true) out.deck = true; if (r.switch === true) out.switch = true;
  if (Array.isArray(r.light)) out.light = [num(r.light[0], -4, 4, 1), num(r.light[1], 0, 3, 1)];
  if (r.kind === 'media') { // things that show or play your own files; `screen` is where, and hanging things have their middle at 0 and their back at z = 0
    if (!DOES.includes(r.does)) throw new Error(`${r.id}: unknown use`);
    out.does = r.does; out.hang = r.hang === true; out.screen = { size: [num(r.screen?.size?.[0], 0.05, 4), num(r.screen?.size?.[1], 0.05, 3)], at: [0, 1, 2].map((i) => num(r.screen?.at?.[i], -3, 3, 0)) };
  }
  if (r.seat) out.seat = { eyes: num(r.seat.eyes, 0.7, 2.5, 1.17), at: [num(r.seat.at?.[0], -3, 3, 0), num(r.seat.at?.[1], -3, 3, 0)] };
  return out;
}

const RAD = Math.PI / 180, turnQ = new THREE.Quaternion(), turnE = new THREE.Euler();
export const turnOf = ([x, y, z]) => turnQ.setFromEuler(turnE.set(x * RAD, y * RAD, z * RAD, 'YXZ')).clone();
const circle = (n, from, to, f) => Array.from({ length: n + 1 }, (_, i) => f(from + (to - from) * i / n));

// One finished shape per paint, with nothing for the paints that are not used.
export function itemShapes(recipe) {
  const plain = (p) => PAINTS.includes(p.paint) && !(recipe.fine && p.paint === 'brass'); // brass belongs to both sets of materials
  const old = recipe.parts.filter(plain), B = new Builder(PAINTS.length, recipe.fine ? 2 : 3), tint = new THREE.Color(), tints = [];
  const every = old.flatMap((p) => (p.row || p.spin || p.mirror ? copiesOf(p).map((m) => { const at = new THREE.Vector3(...p.at).applyMatrix4(m), over = m.determinant() < 0, r = new THREE.Quaternion().setFromRotationMatrix(over ? new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m) : m).multiply(turnOf(p.turn)); if (over) r.set(r.x, -r.y, -r.z, r.w); const e = new THREE.Euler().setFromQuaternion(r, 'YXZ'); return { ...p, at: at.toArray(), turn: [e.x, e.y, e.z].map((a) => a / RAD) }; }) : [p]));
  every.forEach((p, i) => {
    if (p.shape === 'wingback' || (!OLD.includes(p.shape) && p.shape !== 'lathe')) return;
    const k = PAINTS.indexOf(p.paint), [w, h, d] = p.size, q = turnOf(p.turn), at = new THREE.Vector3(...p.at), first = B.groups[k].pos.length / 3;
    const place = (v) => v.applyQuaternion(q).add(at), least = Math.min(w, h, d);
    if (p.shape === 'box' || p.shape === 'ramp' || p.shape === 'cushion') {
      const soft = p.shape === 'cushion', r = Math.min(least * 0.48, p.round || (soft ? least * 0.34 : 0.008));
      B.cushion(1, p.size, r, soft ? [8, 2, 6] : [1, 1, 1], (v) => {
        if (soft) { const s = 1 - (2 * v.x / w) ** 2, t = 1 - (2 * v.z / d) ** 2, u = 1 - (2 * v.y / h) ** 2; if (h <= d) v.y += Math.sign(v.y) * 0.13 * h * Math.max(0, s) * Math.max(0, t); else v.z += Math.sign(v.z) * 0.16 * d * Math.max(0, s) * Math.max(0, u); }
        if (p.shape === 'ramp') v.y = -h / 2 + (v.y + h / 2) * Math.max(0.03, 0.5 - v.z / d);
        place(v); return [1, 0];
      }, k);
    } else {
      const e = Math.min(p.round || 0.006, h * 0.45, w * 0.2), R = 0.5 - e / Math.max(w, d);
      const line = p.shape === 'lathe' ? p.line : p.shape === 'ball' ? circle(14, -Math.PI / 2, Math.PI / 2, (a) => [Math.cos(a) / 2, Math.sin(a) * h / 2])
        : p.shape === 'cone' ? [[0, -h / 2], [R, -h / 2], [0.5, -h / 2 + e], [0.012, h / 2 - 0.002], [0, h / 2]]
        : p.shape === 'ring' ? circle(12, 0, Math.PI * 2, (a) => [0.5 - h / 2 / w + Math.cos(a) * h / 2 / w, Math.sin(a) * h / 2])
        : [[0, -h / 2], [R, -h / 2], ...(e > 0.02 ? [[0.5 - (0.5 - R) * 0.3, -h / 2 + e * 0.3]] : []), [0.5, -h / 2 + e], [0.5, h / 2 - e], ...(e > 0.02 ? [[0.5 - (0.5 - R) * 0.3, h / 2 - e * 0.3]] : []), [R, h / 2], [0, h / 2]];
      B.turned(k, 1, line, p.shape === 'ball' || p.shape === 'ring' ? 28 : 24, (v) => { v.x *= w; v.z *= d * (p.squash ?? 1); return place(v); });
    }
    tint.set(p.colour); for (let j = first; j < B.groups[k].pos.length / 3; j++) (tints[k] ??= []).push(tint.r, tint.g, tint.b);
  });
  const fine = recipe.parts.filter((p) => !plain(p)), solid = fine.filter((p) => p.paint !== 'clear'), clear = fine.filter((p) => p.paint === 'clear');
  return [...B.finish(), ...[solid, clear].map((l) => (l.length ? forge(l, turnOf, recipe.hang) : null))].map((g, k) => {
    if (!g || k >= PAINTS.length) return g; if (!g.index.count) return null;
    if (tints[k]) g.setAttribute('color', new THREE.Float32BufferAttribute(tints[k], 3));
    // undersides and low places get a little less light
    const P = g.attributes.position, N = g.attributes.normal, dim = Float32Array.from({ length: P.count }, (_, i) => (recipe.hang ? 0.9 : Math.min(1, 0.62 + 0.38 * Math.min(1, P.getY(i) / 0.35))) * (0.8 + 0.2 * Math.max(-1, N.getY(i))));
    const out = withShading(g, dim, dim); out.computeBoundingBox(); return out;
  });
}

// A lighter copy of a detailed shape: points closer together than `cell` metres become one.
export function lighter(geo, cell) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, H = geo.attributes.hide, first = new Map(), to = new Uint32Array(P.count), cells = new Map(), home = new Uint32Array(P.count), src = geo.index.array, index = [];
  for (let i = 0; i < P.count; i++) {
    const spot = [P.getX(i) / cell, P.getY(i) / cell, P.getZ(i) / cell].map(Math.round).join(); if (!cells.has(spot)) cells.set(spot, i); home[i] = cells.get(spot); // everything in one spot moves together, so no gaps open up
    const key = home[i] + ':' + [N.getX(i) * 1.3, N.getY(i) * 1.3, N.getZ(i) * 1.3, U.getX(i) * 1.5, U.getY(i) * 1.5, H.getX(i) * 3, H.getY(i) * 3].map(Math.round).join();
    if (!first.has(key)) first.set(key, i); to[i] = first.get(key);
  }
  for (let i = 0; i < src.length; i += 3) { const [a, b, c] = [src[i], src[i + 1], src[i + 2]]; if (home[a] !== home[b] && home[b] !== home[c] && home[a] !== home[c]) index.push(to[a], to[b], to[c]); }
  const used = new Map(), out = new THREE.BufferGeometry(), order = []; const next = index.map((i) => { if (!used.has(i)) { used.set(i, order.length); order.push(i); } return used.get(i); });
  for (const k in geo.attributes) { const a = geo.attributes[k], n = a.itemSize, d = new Float32Array(order.length * n); order.forEach((i, j) => { for (let q = 0; q < n; q++) d[j * n + q] = a.array[(k === 'position' ? home[i] : i) * n + q]; }); out.setAttribute(k, new THREE.BufferAttribute(d, n)); }
  out.setIndex(next); return out;
}

// The same blocks, for wearing any finish: a shape with every corner told where it lies on the picture.
export const blockShape = (recipe) => forge(recipe.parts.filter((p) => p.paint === 'colour').map((p) => ({ ...p, paint: 'white', round: p.round || 0.006 })), turnOf, false);

export async function loadCatalogue() { // items, and ready-made groups of them
  const files = await Promise.all(['catalogue.json', 'styles.json'].map(async (f) => { const r = await fetch(f); if (!r.ok) throw new Error('catalogue'); return r.json(); })), good = [], sets = [];
  for (const f of files) {
    for (const i of f.items ?? []) try { good.push(checkItem(i)); } catch (e) { console.warn('Left out of the toolkit:', e.message); }
    for (const s of f.sets ?? []) if (typeof s.id === 'string' && Array.isArray(s.things)) sets.push({ id: s.id, name: text(s.name, 40, 'Group'), styles: (s.styles ?? []).filter((k) => Object.hasOwn(STYLES, k)), things: s.things.slice(0, 24).map((t) => ({ item: String(t.item), x: num(t.x, -5, 5, 0), y: num(t.y, 0, 4, 0), z: num(t.z, -5, 5, 0), turn: num(t.turn, -360, 360, 0) * RAD, look: text(t.look, 24, ''), finish: text(t.finish, 120, '') })) });
  }
  return { items: good, sets };
}
