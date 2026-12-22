// Walls, floors and light for people's own rooms. The plain construct uses none of them.
import * as THREE from './lib/three.module.js';
import { HALLS, HALL_FLOORS, FLOOR_NAMES, CEILINGS, HALF, TALL, hallFor, flooring } from './halls.js';
import { makeHall } from './deco.js';
import { lampsAt, lampPower, NEAR } from './palette.js';

export { CEILINGS, HALF }; // a walled room is 10 metres square
export const LOW = 3.3; // the simple walls; the tall halls are in halls.js
export const WALLS = { none: { name: 'Endless white', show: '#f3f2f0' }, ...HALLS, club: { name: 'Club panelling', show: 'linear-gradient(#173c2c 0 62%,#4a1f10 62%)' }, brick: { name: 'Old brick', show: '#8d4a35' }, plaster: { name: 'Plain plaster', show: '#ddd3c0' } };
export const FLOORS = { none: { name: 'White floor', show: '#f3f2f0' }, ...Object.fromEntries(Object.entries(FLOOR_NAMES).map(([k, [name, show]]) => [k, { name, show }])), parquet: { name: 'Parquet', show: '#8a5630' }, marble: { name: 'Marble tiles', show: 'conic-gradient(#1c1b1b 25%,#ece6da 0 50%,#1c1b1b 0 75%,#ece6da 0) 0 0/18px 18px' }, carpet: { name: 'Burgundy carpet', show: '#54141b' } };
export const LIGHTS = {
  cycle: { name: 'Day into night', show: 'linear-gradient(90deg,#ffffff,#d99a55 50%,#1b2440)' },
  day: { name: 'Bright day', show: '#ffffff', tint: [1, 1, 1], lamp: 2.1, colour: 0xfff6ea, sky: 0.88, power: 0.12, hall: 'day' },
  evening: { name: 'Warm evening', show: '#d99a55', tint: [0.50, 0.36, 0.24], lamp: 1.25, colour: 0xffc587, sky: 0.36, power: 0.6, hall: 'sunset' },
  night: { name: 'Night', show: '#1b2440', tint: [0.030, 0.038, 0.066], lamp: 0.42, colour: 0xa9bcff, sky: 0.10, power: 1, hall: 'night' },
};
export const heightOf = (walls) => (HALLS[walls] ? TALL : LOW);

function picture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; let seed = 11;
  paint(c.getContext('2d'), w, h, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function plank(g, x, y, w, h, hue, light, rnd, across) { // a piece of wood with some grain
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = `hsl(${hue} 52% ${light}%)`; g.fillRect(x, y, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = rnd() < 0.6 ? `rgba(30,10,2,${0.06 + rnd() * 0.16})` : `rgba(255,200,140,${0.03 + rnd() * 0.07})`; const t = 1 + rnd() * 3; if (across) g.fillRect(x, y + rnd() * h, w, t); else g.fillRect(x + rnd() * w, y, t, h); }
  g.restore();
}
const WALL_ART = { // each picture is 1.25 m wide and as tall as the wall
  club: (g, w, h, rnd) => {
    g.fillStyle = '#173c2c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,170,110,.34)'; g.lineWidth = 2.5; // a small repeating fan, printed on green paper
    for (let y = 0; y < h * 0.64; y += 64) for (let x = 0; x <= w; x += 64) for (const r of [12, 21, 30]) { g.beginPath(); g.arc(x + ((y / 64) % 2 ? 32 : 0), y + 50, r, Math.PI, 0); g.stroke(); }
    const top = h * 0.63; plank(g, 0, top, w, h - top, 14, 17, rnd, false);
    const board = (x, y, bw, bh) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y, bw, bh); plank(g, x + 5, y + 5, bw - 8, bh - 8, 16, 21, rnd, false); g.fillStyle = 'rgba(255,190,130,.20)'; g.fillRect(x + 5, y + bh - 6, bw - 8, 3); g.fillRect(x + bw - 6, y + 5, 3, bh - 8); };
    for (const x of [28, w / 2 + 14]) board(x, top + 44, w / 2 - 42, h * 0.27);
    plank(g, 0, top - 10, w, 26, 15, 25, rnd, true); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, top + 16, w, 5); plank(g, 0, h - 44, w, 44, 14, 14, rnd, true); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h - 47, w, 3);
    plank(g, 0, 0, w, 34, 15, 20, rnd, true); g.fillStyle = '#a58450'; g.fillRect(0, 34, w, 4);
  },
  brick: (g, w, h, rnd) => {
    g.fillStyle = '#a59a8c'; g.fillRect(0, 0, w, h); const bw = w / 5, bh = h / 44;
    for (let j = 0; j < 44; j++) for (let i = -1; i < 5; i++) { const x = (i + (j % 2) / 2) * bw, s = Math.sin(((i + 5) % 5) * 12.99 + j * 78.23) * 4375.85, k = s - Math.floor(s), l = 31 + k * 13, hue = 9 + (k * 71 % 1) * 9; g.fillStyle = `hsl(${hue} 38% ${l}%)`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 4); if (i === -1 && j % 2) g.fillRect(x + w + 2, j * bh + 2, bw - 4, bh - 4); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '30,15,8' : '240,215,190'},${rnd() * 0.14})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 1 + rnd() * 3); }
  },
  plaster: (g, w, h, rnd) => { g.fillStyle = '#ddd3c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,95,65' : '255,250,240'},.035)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 50, 5 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); } g.fillStyle = '#efe8da'; g.fillRect(0, h - 40, w, 40); g.fillRect(0, 0, w, 30); g.fillStyle = 'rgba(80,60,40,.35)'; g.fillRect(0, h - 42, w, 3); g.fillRect(0, 30, w, 3); },
};
const FLOOR_ART = { // [metres across, picture]
  parquet: [1.6, (g, w, h, rnd) => { // blocks laid in alternating squares
    const n = 4, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const across = (i + j) % 2, d = s / 5; if (across) plank(g, i * s + 1, j * s + k * d + 1, s - 2, d - 2, 24, 27 + rnd() * 10, rnd, true); else plank(g, i * s + k * d + 1, j * s + 1, d - 2, s - 2, 24, 27 + rnd() * 10, rnd, false); }
  }],
  marble: [1.6, (g, w, h, rnd) => {
    const s = w / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const pale = (i + j) % 2; g.save(); g.beginPath(); g.rect(i * s, j * s, s, s); g.clip(); g.fillStyle = pale ? '#e6dfd1' : '#1b1919'; g.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 7; k++) { g.strokeStyle = pale ? `rgba(120,105,85,${0.1 + rnd() * 0.25})` : `rgba(225,215,200,${0.06 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 2; let x = (i + rnd()) * s, y = (j + rnd()) * s; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) g.lineTo(x += (rnd() - 0.3) * s * 0.35, y += (rnd() - 0.4) * s * 0.35); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s); g.restore(); }
  }],
  carpet: [0.8, (g, w, h, rnd) => { g.fillStyle = '#4c1018'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '20,2,5' : '190,80,85'},.12)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } g.strokeStyle = 'rgba(196,150,86,.5)'; g.lineWidth = 3; const s = w / 2; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = i * s, y = j * s; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 26, y); g.lineTo(x, y + 26); g.lineTo(x - 26, y); g.closePath(); g.stroke(); } }],
};

export function makeSurroundings(parent, follow, lamp, scene, fill, calm) { // follow: the shared floor and sky
  const { floor } = follow, cache = {}, art = (key, make) => cache[key] ??= make();
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.75 }), ceiling = new THREE.MeshBasicMaterial({ toneMapped: false });
  paint.onBeforeCompile = (s) => { // lamps light the walls beside them
    s.uniforms.placed = lampsAt; s.uniforms.lampPower = lampPower; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vOut; ${NEAR}`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += nearLamps(vAt, normalize(vOut)) * diffuseColor.rgb;');
  };
  const box = new THREE.Group(); box.visible = false; parent.add(box);
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(HALF * 2, LOW), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * 8); const m = new THREE.Mesh(g, paint); m.rotation.y = i * Math.PI / 2; m.position.set(-Math.sin(i * Math.PI / 2) * HALF, LOW / 2, -Math.cos(i * Math.PI / 2) * HALF); box.add(m); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(Math.PI / 2), ceiling); top.position.y = LOW; box.add(top);
  let hall = null, built = '', walls = 'none', light = 'day', time = 0, dark = 0, shadow = null, mixed = null; const now = { tint: [1, 1, 1], lamp: 2.1, colour: new THREE.Color(0xfff6ea), sky: 0.88, fill: 0 }, other = new THREE.Color();
  const blend = (a, b, k) => { now.tint = a.tint.map((v, i) => v + (b.tint[i] - v) * k); now.lamp = a.lamp + (b.lamp - a.lamp) * k; now.sky = a.sky + (b.sky - a.sky) * k; now.colour.set(a.colour).lerp(other.set(b.colour), k); now.fill = 0; lampPower.value = a.power + (b.power - a.power) * k; mixed = k > 0 ? 1 : null; };
  function timeOfDay() { // the same slow day as in the Wood: one round lasts seven minutes
    const D = [[0, 'day'], [0.14, 'day'], [0.36, 'evening'], [0.42, 'evening'], [0.6, 'night'], [0.9, 'night'], [1, 'day']]; let i = 1; while (i < D.length - 1 && D[i][0] < time) i++; const q = Math.min(1, Math.max(0, (time - D[i - 1][0]) / (D[i][0] - D[i - 1][0]))); blend(LIGHTS[D[i - 1][1]], LIGHTS[D[i][1]], q * q * (3 - 2 * q));
  }
  function show() { // puts the light we have worked out into the room
    const k = 1 - 0.985 * dark, s = now.tint; floor.tint.value.setRGB(...s); ceiling.color.setRGB(s[0] * 0.80 * k, s[1] * 0.76 * k, s[2] * 0.68 * k); paint.emissive.setRGB(...s).multiplyScalar(0.3 * k);
    if (hall) hall.dim(1 - 0.97 * dark); if (dark === 0) { lamp.intensity = now.lamp; lamp.color.copy(now.colour); scene.environmentIntensity = now.sky; fill.intensity = now.fill; } else lampPower.value *= 1 - 0.9 * dark;
  }
  return {
    now, dim(d) { dark = d; }, // for the cinema
    get walled() { return walls !== 'none'; }, get tall() { return heightOf(walls); }, get hall() { return hall; },
    clear(spaces) { hall?.clear(spaces); }, // wall lamps make way for whatever hangs there
    set shadow(v) { shadow = v; if (hall) hall.floor.shadow = v; }, showing(yes) { follow.show(!yes ? false : !hall); },
    set(r) {
      const { floor: ground = 'none', ceiling: lid = 'match' } = r; walls = r.walls ?? 'none'; const was = light; light = LIGHTS[r.light] ? r.light : 'day'; if (light === 'cycle' && was !== 'cycle') time = { day: 0.02, evening: 0.38, night: 0.6 }[was] ?? 0;
      const f = FLOOR_ART[ground], h = HALL_FLOORS[ground], want = HALLS[walls] ? [walls, lid, ground].join() : '';
      const laid = () => art('f' + ground, () => (h ? flooring(ground)() : picture(1024, 1024, f[1])));
      if (want !== built) { hall?.free(); hall = null; built = want; if (want) { hall = makeHall(calm, hallFor(walls, lid, { make: h ? flooring(ground) : f ? () => picture(1024, 1024, f[1]) : () => picture(64, 64, (g) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, 64, 64); }), across: h?.[0] ?? f?.[0] ?? 1, gloss: h?.[2] ?? (ground === 'carpet' ? 0 : ground === 'none' ? 0.35 : 0.5) }, lampsAt.value)); parent.add(hall.group); if (shadow) hall.floor.shadow = shadow; hall.mode = { cycle: 'auto' }[light] ?? LIGHTS[light].hall; hall.begin(); } }
      if (hall) hall.mode = light === 'cycle' ? 'auto' : LIGHTS[light].hall;
      box.visible = !!WALL_ART[walls]; if (box.visible) { paint.map = art('w' + walls, () => picture(512, 1024, WALL_ART[walls])); paint.emissiveMap = paint.map; paint.needsUpdate = true; }
      floor.walled.value = box.visible ? 1 : 0; floor.laid.value = !hall && (f || h) ? 1 : 0; if (!hall && (f || h)) { floor.ground.value = laid(); floor.tile.value = h?.[0] ?? f[0]; }
      if (parent.visible) follow.show(!hall); if (light === 'cycle') timeOfDay(); else blend(LIGHTS[light], LIGHTS[light], 0); this.update(0.001, 0); show();
    },
    update(dt, seconds) { // true while the light is moving
      if (hall) { hall.update(dt, seconds); const n = hall.now; now.lamp = n.key[0]; now.colour.setRGB(n.key[1], n.key[2], n.key[3]); now.sky = n.sky; now.fill = n.fill[0]; fill.color.setRGB(n.fill[1], n.fill[2], n.fill[3]); now.tint = hall.soft.toArray(); lampPower.value = 0.12 + 0.88 * hall.uniforms.lamps.value * hall.uniforms.lamps.value; show(); return light === 'cycle' || hall.night > 0.02 || dt < 0.01; }
      if (light === 'cycle') { time = (time + dt / 420) % 1; timeOfDay(); show(); return true; } if (dark > 0) show(); return false;
    },
  };
}
export function surfaceArt(kind, key) { // the picture of a wall, floor or ceiling and how big it is, for its button
  if (kind === 'walls') { const h = HALLS[key]; if (key === 'newyork') return { image: walnutArt().image, wide: 10 / 7, tall: TALL, view: TALL }; if (h?.picture) return { image: h.picture().image, wide: 10 / 7, tall: TALL, view: TALL }; const old = WALL_ART[key]; return old ? { image: picture(256, 512, (g, w, ...more) => { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; old(c.getContext('2d'), 512, 1024, ...more.slice(1)); g.drawImage(c, 0, 0, 256, 512); }).image, wide: 1.25, tall: LOW, view: LOW } : null; }
  if (kind === 'floor') { const f = FLOOR_ART[key], h = HALL_FLOORS[key]; return h ? { image: flooring(key)().image, wide: h[0], tall: h[0], view: 2 } : f ? { image: picture(1024, 1024, f[1]).image, wide: f[0], tall: f[0], view: 2 } : null; }
  const c = CEILINGS[key]; return c?.art ? { image: c.art().image, wide: c.across, tall: c.across, view: 2.5 } : null;
}
const walnutArt = () => picture(320, 1075, (g, w, h, rnd) => { // walnut below, glass bricks and a tall window above
  g.fillStyle = '#b9d3d2'; g.fillRect(0, 0, w, h * 0.43); for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(172 26% ${74 + rnd() * 16}%)`; g.fillRect(i * w / 8 + 2, j * 42 + 2, w / 8 - 4, 38); }
  g.fillStyle = '#17110f'; g.fillRect(w * 0.28, 0, w * 0.44, h * 0.43); g.fillStyle = '#e4eff0'; g.fillRect(w * 0.32, 20, w * 0.36, h * 0.4); g.fillStyle = '#c39a52'; for (const x of [0.44, 0.56]) g.fillRect(w * x, 20, 5, h * 0.4); for (let y = 60; y < h * 0.4; y += 80) g.fillRect(w * 0.32, y, w * 0.36, 5);
  plank(g, 0, h * 0.43, w, h * 0.57, 20, 24, rnd, false); for (const x of [w * 0.06, w * 0.54]) { plank(g, x, h * 0.5, w * 0.4, h * 0.26, 24, 33, rnd, false); plank(g, x, h * 0.8, w * 0.4, h * 0.14, 24, 33, rnd, false); } g.fillStyle = '#c39a52'; for (const y of [0.43, 0.45, 0.775, 0.96]) g.fillRect(0, h * y, w, 7);
});
