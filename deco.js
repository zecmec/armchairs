// The Wood between the Worlds: a 1920s hall of marble, walnut, brass and glass around the wardrobes, with a city
// outside. The light moves from day, through sunset, to a neon night, or stays where you set it.
import * as THREE from './lib/three.module.js';
import { walnutGrain } from './tv.js';

export const HALL = { x: 4.2, back: -2.1, front: 4.9, high: 4.8 };     // metres
const BAY = 1.4, DADO = 2.28, SILL = 2.74, HEAD = 4.5, SIDE = 0.7;      // one tall window to each bay; SIDE: where a window falls on the side walls
const MIDDLE = 1.4;                                                     // the big light hangs here, over the middle of the floor
const HIGH = 4.8; // every hall is as tall as the Wood
export const TIMES = [['auto', 'Day into night'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']];

// ---------- Painting ----------
export function painted(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; let seed = 23;
  draw(c.getContext('2d'), w, h, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// One vein: a line that wanders, thins out and sometimes forks.
function vein(g, rnd, x, y, a, long, wide, colour, fork = 2) {
  let w = wide * 0.5; const step = 9; w = Math.max(0.6, w); const least = Math.max(0.6, wide * 0.22);
  for (let i = 0; i < long / step; i++) {
    a += (rnd() - 0.5) * 0.42; const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step; w = Math.min(wide, Math.max(least, w * (0.93 + rnd() * 0.14)));
    g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    if (fork && rnd() < 0.045) vein(g, rnd, nx, ny, a + (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.6), long * 0.4, w * 0.6, colour, fork - 1);
    x = nx; y = ny;
  }
}
// Draws a set of veins on their own sheet first, then lays them softly on the stone, so that crossings stay smooth.
function veins(g, x, y, s, t, ink, strength, soft, draw) {
  const c = document.createElement("canvas"); c.width = s; c.height = t; const q = c.getContext("2d"); q.lineCap = q.lineJoin = "round"; draw((rnd, a, long, wide, fork) => { const side = rnd() < 0.5; vein(q, rnd, side ? -20 : rnd() * s, side ? rnd() * t : -20, a, long, wide, ink, fork); });
  g.save(); g.beginPath(); g.rect(x, y, s, t); g.clip(); g.globalAlpha = strength; if (soft) g.filter = `blur(${soft}px)`; g.drawImage(c, x, y); g.restore();
}
export function calacatta(g, x, y, s, rnd) { // white marble with broad grey veins and a little gold
  g.fillStyle = `hsl(42 22% ${92 + rnd() * 3}%)`; g.fillRect(x, y, s, s); const a = 0.45 + rnd() * 0.7;
  veins(g, x, y, s, s, "#80848e", 0.16, 16, (v) => { for (let i = 0; i < 5; i++) v(rnd, a, s * 1.9, 46 + rnd() * 40, 1); });
  veins(g, x, y, s, s, "#6e727c", 0.34, 3, (v) => { for (let i = 0; i < 3; i++) v(rnd, a + rnd() * 0.3, s * 1.9, 12 + rnd() * 9, 2); });
  veins(g, x, y, s, s, "#b98c46", 0.30, 1.5, (v) => { for (let i = 0; i < 2; i++) v(rnd, a + rnd() * 0.3, s * 1.9, 5, 1); });
  veins(g, x, y, s, s, "#5f636d", 0.42, 0.5, (v) => { for (let i = 0; i < 5; i++) v(rnd, a + (rnd() - 0.5) * 0.7, s * 1.6, 2, 1); });
}
export function marquina(g, x, y, s, rnd, t = s, bold = 1) { // black marble with crisp white veins
  g.fillStyle = "#0d0c0e"; g.fillRect(x, y, s, t); const a = 0.4 + rnd() * 0.8;
  veins(g, x, y, s, t, "#8a868c", 0.13 * bold, 12, (v) => { for (let i = 0; i < 4; i++) v(rnd, a, s * 1.9, 30, 1); });
  veins(g, x, y, s, t, "#efebe4", 0.72 * bold, 0.6, (v) => { for (let i = 0; i < 2; i++) v(rnd, a + rnd() * 0.4, s * 1.9, 5 + rnd() * 3, 2); });
  veins(g, x, y, s, t, "#e2dcd4", 0.40 * bold, 0.4, (v) => { for (let i = 0; i < 5; i++) v(rnd, a + (rnd() - 0.5) * 1.1, s * 1.3, 1.7, 1); });
}
const TILE = 2.4; // metres of floor in one picture: four tiles by four
export const marbleFloor = () => painted(2048, 2048, (g, w, h, rnd) => {
  const s = w / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { if ((i + j) % 2) calacatta(g, i * s, j * s, s, rnd); else marquina(g, i * s, j * s, s, rnd); }
  g.strokeStyle = '#8d7446'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } // hair-thin brass between the tiles
});

const brassInk = (g, y0, y1) => { const b = g.createLinearGradient(0, y0, 0, y1); b.addColorStop(0, '#e2bf7c'); b.addColorStop(0.45, '#a87c3c'); b.addColorStop(0.55, '#6d4c20'); b.addColorStop(1, '#c79a55'); return b; };
// One bay of wall from the floor to the ceiling, with a window in the middle. Where it is see-through there is glass.
const wallPicture = () => painted(768, 2560, (g, w, h, rnd) => {
  const X = (m) => m / BAY * w, Y = (m) => h - m / HIGH * h, gold = brassInk(g, 0, h / 40), rect = (x, y0, y1, wide, ink) => { g.fillStyle = ink; g.fillRect(X(x), Y(y1), X(wide), Y(y0) - Y(y1)); }, mid = BAY / 2;
  // Walnut, laid like the pages of an open book so that the grain mirrors itself
  const veneer = (x, y0, y1, wide) => { for (const s of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(s < 0 ? x : x + wide / 2), Y(y1), X(wide / 2), Y(y0) - Y(y1)); g.clip(); g.translate(X(x + wide / 2), 0); g.scale(s, 1); let keep = 9; const r = () => (keep = (keep * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#6b3413'; g.fillRect(0, Y(y1), X(wide), Y(y0) - Y(y1));
    for (let i = 0; i < 230; i++) { const q = r() * X(wide * 0.62), dark = r() < 0.6, bend = 26 + q * 0.42; g.strokeStyle = dark ? `rgba(34,12,3,${0.05 + r() * 0.2})` : `rgba(226,150,84,${0.04 + r() * 0.13})`; g.lineWidth = 0.7 + r() * r() * 7; g.beginPath(); for (let k = 0; k <= 24; k++) { const y = Y(y1) + (Y(y0) - Y(y1)) * k / 24; g.lineTo(q + bend * Math.sin(k / 24 * Math.PI) ** 2 * Math.sin(k * 0.33 + 0.6) + 3 * Math.sin(k + i), y); } g.stroke(); }
    g.restore(); } };
  const ebony = (x, y0, y1, wide) => { rect(x, y0, y1, wide, '#1a0e09'); for (let i = 0; i < wide * 170; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '96,52,24' : '0,0,0'},${rnd() * 0.34})`; g.fillRect(X(x + rnd() * wide), Y(y1), 1 + rnd() * 3, Y(y0) - Y(y1)); } };
  ebony(0, 0.16, DADO, BAY);
  for (const x of [0.93, -0.47]) { const wide = 0.94; veneer(x, 0.3, 2.14, wide); // the panel between two windows runs across the edge of the picture
    g.lineWidth = X(0.009); g.strokeStyle = gold; const l = X(x + 0.05), r = X(x + wide - 0.05), t = Y(2.08), b = Y(0.36), c = X(0.05); g.beginPath(); // brass inlay with stepped corners
    for (const [p, q] of [[l + 2 * c, t], [r - 2 * c, t], [r - 2 * c, t + c], [r - c, t + c], [r - c, t + 2 * c], [r, t + 2 * c], [r, b - 2 * c], [r - c, b - 2 * c], [r - c, b - c], [r - 2 * c, b - c], [r - 2 * c, b], [l + 2 * c, b], [l + 2 * c, b - c], [l + c, b - c], [l + c, b - 2 * c], [l, b - 2 * c], [l, t + 2 * c], [l + c, t + 2 * c], [l + c, t + c], [l + 2 * c, t + c]]) g.lineTo(p, q);
    g.closePath(); g.stroke(); const cx = X(x + wide / 2), cy = Y(1.12); g.lineWidth = X(0.006); // a sunrise in the middle of each
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12, far = X(i % 2 ? 0.17 : 0.235); g.beginPath(); g.moveTo(cx + Math.cos(a) * X(0.075), cy - Math.sin(a) * X(0.075)); g.lineTo(cx + Math.cos(a) * far, cy - Math.sin(a) * far); g.stroke(); }
    for (const q of [0.055, 0.075]) { g.beginPath(); g.arc(cx, cy, X(q), Math.PI, 0); g.stroke(); } for (const [q, y] of [[0.27, 0], [0.19, 0.022], [0.11, 0.044]]) { g.beginPath(); g.moveTo(cx - X(q), cy + X(y)); g.lineTo(cx + X(q), cy + X(y)); g.stroke(); }
  }
  ebony(mid - 0.19, 0.16, DADO, 0.38); for (let i = -3; i <= 3; i++) { rect(mid + i * 0.044 - 0.013, 0.24, 2.2, 0.026, 'rgba(120,66,32,.5)'); rect(mid + i * 0.044 + 0.011, 0.24, 2.2, 0.005, 'rgba(0,0,0,.7)'); } for (const s of [-1, 1]) rect(mid + s * 0.185 - 0.004, 0.16, DADO, 0.008, gold); // a fluted column
  marquina(g, 0, Y(0.16), w, rnd, Y(0) - Y(0.16)); rect(0, 0.158, 0.172, BAY, gold);
  // Black marble above the panelling, with a run of brass fans
  marquina(g, 0, Y(SILL), w, rnd, Y(DADO) - Y(SILL), 0.3); g.strokeStyle = gold; g.lineWidth = X(0.0055);
  for (let i = 0; i < 7; i++) { const cx = X(BAY * (i + 0.5) / 7), cy = Y(2.415); for (const r of [0.03, 0.055, 0.08]) { g.beginPath(); g.arc(cx, cy, X(r), Math.PI, 0); g.stroke(); } for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * X(0.03), cy - Math.sin(a) * X(0.03)); g.lineTo(cx + Math.cos(a) * X(0.08), cy - Math.sin(a) * X(0.08)); g.stroke(); } }
  for (const y of [2.36, 2.4, 2.56, 2.6]) rect(0, y, y + 0.008, BAY, gold);
  // Glass bricks and window bars
  g.clearRect(0, Y(HEAD), w, Y(SILL) - Y(HEAD)); const BR = 0.176;
  for (let i = 0; i <= 10; i++) rect(0, SILL + i * BR - 0.006, SILL + i * BR + 0.006, BAY, '#a9a59c'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rect(mid + s * (0.26 + i * BR) - 0.006, SILL, HEAD, 0.012, '#a9a59c');
  g.clearRect(X(mid - 0.255), Y(HEAD), X(0.51), Y(SILL) - Y(HEAD));
  for (const s of [-1, 1]) { rect(mid + s * 0.235 - 0.026, SILL, HEAD, 0.052, '#2a1b0e'); rect(mid + s * 0.215 - 0.006, SILL, HEAD, 0.012, gold); rect(mid + s * 0.075 - 0.0045, SILL, 4.2, 0.009, '#7d5a2b'); }
  rect(mid - 0.0045, 3.55, HEAD, 0.009, '#7d5a2b'); g.strokeStyle = '#7d5a2b'; g.lineWidth = X(0.009);
  for (const y of [2.95, 3.0, 3.42]) rect(mid - 0.21, y, y + 0.009, 0.42, '#7d5a2b'); for (const y of [3.55, 3.68, 3.81, 4.2, 4.33]) { g.beginPath(); g.moveTo(X(mid - 0.21), Y(y - 0.13)); g.lineTo(X(mid), Y(y)); g.lineTo(X(mid + 0.21), Y(y - 0.13)); g.stroke(); }
  // Plaster steps up to the ceiling
  rect(0, HEAD, HIGH, BAY, '#e9dcc0'); for (const [y, t, ink] of [[4.5, 0.03, '#3a2716'], [4.53, 0.012, gold], [4.6, 0.012, 'rgba(90,64,34,.5)'], [4.7, 0.012, 'rgba(90,64,34,.4)'], [4.785, 0.015, gold]]) rect(0, y, y + t, BAY, ink);
});

// The city: red says where buildings are, green which windows are lit, blue where there is neon.
const city = () => { const t = painted(3072, 768, (g, w, h, rnd) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const towers = [];
  for (const [n, low, high, r] of [[26, 0.42, 0.74, 105], [20, 0.26, 0.6, 175], [16, 0.16, 0.42, 255]]) for (let i = 0; i < n; i++) towers.push({ x: (i + rnd() * 0.7) / n * w, wide: w / n * (0.45 + rnd() * 0.4), tall: h * (low + rnd() * (high - low)), r });
  g.globalCompositeOperation = 'source-over';
  for (const { x, wide, tall, r } of towers) { const steps = 2 + Math.floor(rnd() * 3); let y = 0, ww = wide;
    for (let k = 0; k < steps; k++) { const t = tall * (k === steps - 1 ? 1 : 0.5 + 0.38 * k / steps), top = h - t; g.fillStyle = `rgb(${r},0,0)`; g.fillRect(x - ww / 2, top, ww, h - top - y);
      for (let q = x - ww / 2 + 5; q < x + ww / 2 - 6; q += 11) for (let v = top + 9; v < h - y; v += 15) if (rnd() < 0.36) { g.fillStyle = `rgb(${r},${70 + Math.floor(rnd() * 185)},0)`; g.fillRect(q, v, 5, 8); }
      y = 0; ww *= 0.62; }
    if (rnd() < 0.6) { g.fillStyle = `rgb(${r},0,0)`; g.fillRect(x - 2, h - tall * 1.18, 4, tall * 0.2); g.fillStyle = `rgb(${r},0,255)`; g.beginPath(); g.arc(x, h - tall * 1.18, 4, 0, 7); g.fill(); }
    if (r === 255 || rnd() < 0.35) { g.fillStyle = `rgb(${r},0,235)`; for (const s of [-1, 1]) g.fillRect(x + s * (wide / 2 - 4) - 2, h - tall * 0.52, 4, tall * 0.5); g.fillRect(x - wide / 2 + 4, h - tall * 0.52, wide - 8, 4); }
  }
  const down = (word, x, y, size) => { g.font = `700 ${size}px Futura, "Century Gothic", sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgb(255,0,0)'; g.fillRect(x - size * 0.6, y - size * 1.1, size * 1.2, word.length * size + size * 0.5); g.strokeStyle = 'rgb(255,0,255)'; g.lineWidth = 4; g.strokeRect(x - size * 0.6, y - size * 1.1, size * 1.2, word.length * size + size * 0.5); g.fillStyle = 'rgb(255,0,255)'; [...word].forEach((l, i) => g.fillText(l, x, y + i * size)); };
  down('ZEBRA', w * 0.5 + 224, h * 0.555, 44); down('JAZZ', w * 0.5 - 224, h * 0.58, 44); down('HOTEL', w * 0.14, h * 0.5, 40); down('DANCE', w * 0.87, h * 0.48, 40);
}, false); t.wrapT = THREE.ClampToEdgeWrapping; return t; };

// ---------- How everything is lit ----------
// Each time of day: the sky above and at the horizon, the sun and where it is, the light in the room, and how brightly lamps, city and neon burn.
const LOOK = {
  day: { top: [0.30, 0.52, 0.86], low: [0.86, 0.93, 1.0], sun: [1.0, 0.93, 0.80], from: [-0.78, 0.60, 0.20], amb: [0.92, 0.90, 0.86], lamps: 0.30, night: 0, neon: 0, key: [2.0, 1, 0.965, 0.91], sky: 0.82, fill: [0.15, 1, 0.94, 0.85] },
  sunset: { top: [0.20, 0.17, 0.42], low: [1.0, 0.46, 0.16], sun: [1.0, 0.44, 0.13], from: [-0.42, 0.24, -0.88], amb: [0.62, 0.40, 0.28], lamps: 0.62, night: 0.35, neon: 0.18, key: [1.5, 1, 0.66, 0.40], sky: 0.42, fill: [0.55, 1, 0.66, 0.42] },
  night: { top: [0.010, 0.012, 0.045], low: [0.085, 0.045, 0.14], sun: [0, 0, 0], from: [-0.2, 0.1, -0.97], amb: [0.15, 0.10, 0.115], lamps: 1, night: 1, neon: 1, key: [0.75, 1, 0.70, 0.44], sky: 0.22, fill: [0.75, 1, 0.62, 0.40] },
};
const DAYS = [[0, 'day'], [0.14, 'day'], [0.36, 'sunset'], [0.42, 'sunset'], [0.60, 'night'], [0.90, 'night'], [1, 'day']], ROUND = 420; // one whole day lasts seven minutes

// H: which hall this is. The Wood is one of them; the walls people can choose for their own rooms are others.
const WOOD = { x: HALL.x, back: HALL.back, front: HALL.front, bay: BAY, side: SIDE, sill: SILL, head: HEAD, middle: MIDDLE, bricks: true, wardrobes: true, own: true, relief: true, tint: [1, 0.66, 0.34], across: [-2.8, -1.4, 0, 1.4, 2.8], along: [-0.7, 0.7, 2.1, 3.5], tile: TILE, gloss: 1, tubes: true };
const optics = (HALL, { bay, side: SIDE, sill: SILL, head: HEAD, middle: MIDDLE, tile: TILE, bricks, wardrobes, tubes, lid } = HALL) => `
  uniform sampler2D town, walls, stone; uniform vec3 top, low, sun, from, amb, lampTint; uniform float lamps, night, neon, clock;
  uniform sampler2D lidArt; uniform vec4 placed[8]; uniform vec3 townTint; uniform float dusk;
  const vec3 A = vec3(${HALL.x === 4.2 ? -4.2 : (-HALL.x).toFixed(3)}, 0.0, ${HALL.back.toFixed(3)}), B = vec3(${HALL.x.toFixed(3)}, ${HIGH}, ${HALL.front.toFixed(3)}), MID = vec3(0.0, 3.9, ${MIDDLE.toFixed(3)});
  vec3 nearLamps(vec3 p) { vec3 c = vec3(0.0); for (int i = 0; i < 8; i++) if (placed[i].w > 0.0) { vec3 q = placed[i].xyz - p; c += lampTint * placed[i].w * 0.62 / (0.35 + dot(q, q)); } return c * (0.35 + 0.65 * lamps); }
  vec3 tubes(float s) { return mix(vec3(1.0, 0.10, 0.36), vec3(0.04, 0.70, 0.95), 0.5 + 0.5 * sin(s * 0.85 + clock * 0.12)); }
  vec3 outside(vec3 d, float blur) { // the sky and the city, in one direction
    float e = d.y / max(length(d.xz), 0.05), u = atan(d.x, -d.z) / 3.14159265;
    vec3 c = mix(low, top, smoothstep(0.0, 1.15, e)); float s = max(dot(d, from), 0.0); c += sun * (0.35 * pow(s, 8.0) + 1.5 * pow(s, 220.0));
    vec3 t = textureLod(town, vec2(u + 0.5, e / 0.95), blur).rgb;
    vec3 stoneWork = mix(low * townTint, vec3(0.016, 0.015, 0.034), night) * (1.25 - 0.45 * t.r);
    c = mix(c, stoneWork, smoothstep(0.12, 0.38, t.r) * (0.55 + 0.45 * t.r));
    c += t.g * vec3(1.0, 0.70, 0.34) * night * 0.95; vec3 h = 0.5 + 0.5 * cos(6.2832 * (floor(u * 9.0) * 0.37 + vec3(0.0, 0.36, 0.62)));
    return c + t.b * mix(vec3(1.0, 0.12, 0.30), h, 0.7) * neon * 1.5;
  }
  vec3 wall(vec4 t, vec3 p, vec3 d, vec3 along, float s, float own) { // own: this wall has lamps of its own
    float off = (fract(s / ${bay.toFixed(4)} + 0.5) - 0.5) * ${BAY}, y = p.y;
    vec3 light = amb * (0.50 + 0.30 * smoothstep(0.0, 3.0, y));
    light += lampTint * lamps * (own * 1.5 * exp(-off * off / 0.085 - (y - 2.12) * (y - 2.12) / 0.22) + 0.24 + 0.5 * smoothstep(4.3, 4.8, y));
    ${tubes ? 'light += tubes(s) * neon * (0.95 * exp(-abs(y - 4.56) * 5.0) + 0.05);' : ''} ${wardrobes ? '' : 'light += nearLamps(p);'}
    vec3 solid = t.rgb * light; if (t.a > 0.99) return solid;
    vec3 c; float a = abs(off);
    if (${bricks ? 'a < 0.258' : 'true'}) c = outside(d, 0.0) * 0.97;
    else { // a glass brick bends what is behind it, and glows
      vec2 cell = vec2(a - 0.26, y - ${SILL}) / 0.176, q = fract(cell) * 2.0 - 1.0; float edge = max(abs(q.x), abs(q.y)), rnd = fract(sin(dot(floor(cell) + floor(s / ${bay.toFixed(4)} + 0.5) * 7.0, vec2(12.99, 78.23))) * 4375.5);
      vec2 n = q * abs(q) * 0.75 + 0.035 * sin(q.yx * 5.0 + rnd * 6.0); n.x *= sign(off);
      c = outside(normalize(d + along * n.x + vec3(0.0, n.y * 0.7, 0.0)), 6.3) * (0.80 + 0.22 * rnd);
      c += tubes(s * 1.6 + y * 0.8) * neon * (0.20 + 0.16 * rnd) * (1.15 - 0.5 * edge);
      c *= mix(1.0, 0.66, smoothstep(0.62, 0.98, edge)); c += (0.10 * low + 0.03) * smoothstep(0.30, 0.0, length(q - vec2(-0.45, 0.5)));
    }
    return mix(c, solid, t.a);
  }
  ${lid ? `vec3 plaster(vec3 p) { return texture2D(lidArt, p.xz / ${lid.toFixed(3)}).rgb * (amb * 0.72 + lampTint * lamps * 0.26 + ${tubes ? 'tubes(p.x + p.z) * neon * 0.08 + ' : ''}nearLamps(p)); }
  vec3 unused` : 'vec3 plaster'}(vec3 p) { // the ceiling: stepped rings and rays around the big light
    vec2 q = p.xz - MID.xz; float r = length(q), a = atan(q.y, q.x), w = fwidth(r) + 0.004; vec3 c = vec3(0.80, 0.70, 0.52);
    for (int i = 0; i < 4; i++) { float at = 0.75 + float(i) * 0.62; c = mix(c, vec3(0.50, 0.33, 0.12), smoothstep(w + 0.012, 0.012, abs(r - at))); c *= 1.0 - 0.16 * smoothstep(at, at + 0.05, r) * smoothstep(at + 0.30, at + 0.05, r); }
    float ray = abs(fract(a / 6.2832 * 16.0) - 0.5) / 16.0 * 6.2832 * r; c = mix(c, vec3(0.50, 0.33, 0.12), smoothstep(w + 0.008, 0.008, ray) * step(0.75, r) * step(r, 2.61));
    return c * (amb * 0.72 + lampTint * lamps * (1.15 / (1.0 + 1.6 * r * r) + 0.14) + tubes(p.x + p.z) * neon * 0.10);
  }
  vec3 hall(vec3 o, vec3 d, float blur) { // what a line meets inside the room, for the mirror and the polished floor
    vec3 t3 = (mix(A, B, step(0.0, d)) - o) / (d + step(abs(d), vec3(1e-5)) * 1e-5); float t = min(t3.x, min(t3.y, t3.z)); vec3 p = o + d * t; float lod = blur + log2(1.0 + t * 0.4);
    if (t == t3.y) {
      if (d.y > 0.0) return plaster(p);
      return pow(textureLod(stone, p.xz / ${TILE.toFixed(3)}, lod).rgb, vec3(1.0)) * (amb * 0.80 + lampTint * lamps * 0.5);
    }
    if (${wardrobes ? 'true' : 'false'} && d.z < 0.0) { float b = (-1.3 - o.z) / d.z; vec3 k = o + d * b; if (b > 0.0 && b < t && k.y < 2.27 && abs(k.x) < 2.3) return vec3(0.085, 0.026, 0.011) * (amb + lampTint * lamps * 0.7) * (0.75 + 0.5 * step(0.5, abs(k.x))) * (1.0 + 0.2 * sin(k.x * 25.0)); }
    bool side = t == t3.x; float s = side ? p.z - ${SIDE.toFixed(3)} : p.x;
    return wall(textureLod(walls, vec2(s / ${bay.toFixed(4)} + 0.5, p.y / ${HIGH}), lod), p, d, side ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), s, ${HALL.own ? 'side || d.z > 0.0 ? 1.0 : 0.0' : '0.0'});
  }`;
const PLACE = 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';

export function makeHall(calm, HALL = WOOD) {
  const { bay: BAY, side: SIDE, sill: SILL, head: HEAD, middle: MIDDLE, tile: TILE } = HALL, OPTICS = optics(HALL), group = new THREE.Group(), C = () => ({ value: new THREE.Vector3() }), N = (v = 0) => ({ value: v });
  const u = { placed: { value: HALL.placed ?? Array.from({ length: 8 }, () => new THREE.Vector4()) }, townTint: { value: new THREE.Vector3(...(HALL.townTint ?? [0.56, 0.60, 0.68])) }, dusk: { value: 1 }, lidArt: { value: HALL.lidArt ?? null }, town: { value: (HALL.town ?? city)() }, walls: { value: (HALL.picture ?? wallPicture)() }, stone: { value: (HALL.stone ?? marbleFloor)() }, top: C(), low: C(), sun: C(), from: C(), amb: C(), lampTint: { value: new THREE.Vector3(...HALL.tint) }, lamps: N(), night: N(), neon: N(), clock: N() };
  const shadow = { value: null }, paint = (code, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...u, ...more }, vertexShader: PLACE, fragmentShader: `varying vec3 w; ${OPTICS} ${code}` });
  const DONE = 'gl_FragColor = vec4(c * dusk, 1.0);\n#include <colorspace_fragment>\n';
  const add = (geo, m, order) => { const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = order; group.add(mesh); return mesh; };
  const wide = HALL.x * 2, deep = HALL.front - HALL.back, mid = (HALL.front + HALL.back) / 2;
  const wallPaint = (side, own) => paint(`void main() { float s = ${side ? `w.z - ${SIDE.toFixed(3)}` : 'w.x'}; vec3 c = wall(texture2D(walls, vec2(s / ${BAY.toFixed(4)} + 0.5, w.y / ${HIGH})), w, normalize(w - cameraPosition), ${side ? 'vec3(0.0, 0.0, 1.0)' : 'vec3(1.0, 0.0, 0.0)'}, s, ${own}); ${DONE} }`);
  const lit = HALL.own ? '1.0' : '0.0', sides = wallPaint(true, lit), ends = [wallPaint(false, '0.0'), wallPaint(false, lit)];
  const flat = (w, h, x, z, turn, m) => { const p = add(new THREE.PlaneGeometry(w, h), m, 1); p.position.set(x, h / 2, z); p.rotation.y = turn; };
  flat(wide, HIGH, 0, HALL.back, 0, ends[0]); flat(wide, HIGH, 0, HALL.front, Math.PI, ends[1]); flat(deep, HIGH, -HALL.x, mid, Math.PI / 2, sides); flat(deep, HIGH, HALL.x, mid, -Math.PI / 2, sides);
  const lid = add(new THREE.PlaneGeometry(wide, deep), paint(`void main() { vec3 c = plaster(w); ${DONE} }`), 1); lid.rotation.x = Math.PI / 2; lid.position.set(0, HIGH, mid);
  const floor = add(new THREE.PlaneGeometry(wide, deep), paint(`uniform sampler2D shadow; void main() {
    vec3 stoneAt = texture2D(stone, w.xz / ${TILE.toFixed(3)}).rgb, d = normalize(w - cameraPosition); float r = length(w.xz - MID.xz), shade = texture2D(shadow, w.xz / 11.0 + 0.5).r;
    vec3 light = amb * 0.80 * mix(0.22, 1.0, shade) + lampTint * lamps * (0.75 / (1.0 + 0.16 * r * r)) * mix(0.35, 1.0, shade) + ${HALL.tubes ? 'tubes(w.x) * neon * 0.05' : 'vec3(0.0)'}${HALL.wardrobes ? '' : ' + nearLamps(w) * mix(0.5, 1.0, shade)'};
    if (from.y > 0.05 && night < 0.95) { // sunlight falls through the windows and lies across the floor
      vec3 t3 = (mix(A, B, step(0.0, from)) - w) / from; bool side = t3.x < t3.z; vec3 p = w + from * min(t3.x, t3.z); float s = side ? p.z - ${SIDE.toFixed(3)} : p.x;
      if (p.y > ${SILL.toFixed(3)} && p.y < ${HEAD.toFixed(3)}) { float open = 1.0 - textureLod(walls, vec2(s / ${BAY.toFixed(4)} + 0.5, p.y / ${HIGH}), 2.6).a, off = abs(fract(s / ${BAY.toFixed(4)} + 0.5) - 0.5) * ${BAY.toFixed(4)}; light += sun * (1.0 - night) * open * ${HALL.bricks ? 'mix(0.95, 0.34, smoothstep(0.20, 0.30, off))' : '0.95'} * smoothstep(0.3, 0.8, shade); }
    }
    vec3 c = stoneAt * light; ${HALL.gloss > 0 ? `vec3 back = hall(vec3(w.x, 0.002, w.z), vec3(d.x, -d.y, d.z), 1.6); // polished, so the room shows in it
    c += back * (0.045 + 0.62 * pow(1.0 + d.y, 4.0)) * mix(0.55, 1.0, shade) * ${HALL.gloss.toFixed(3)};` : ''} ${DONE} }`, { shadow }), 1); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, mid);

  // ---------- Brass, black marble and frosted glass that stand out from the walls ----------
  const kinds = { brass: [], dark: [], glass: [], tube: [] };
  const sconces = []; let sconce = null; // each small wall lamp, so that one can go when something is hung in its place
  const box = (kind, x, y, z, w, h, d, turn = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (kind === 'glass') fade(g, h); if (turn) g.rotateY(turn); g.translate(x, y, z); if (sconce) { g.computeBoundingBox(); sconce.box.union(g.boundingBox); sconce.bits.push([kind, g]); } kinds[kind].push(g); };
  function fade(g, h) { const P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = 0.72 + 0.28 * (0.5 - P.getY(i) / h) + (Math.abs(g.attributes.normal.getX(i)) > 0.5 ? -0.14 : 0); c.set([k, k * (0.9 + 0.1 * k), k * (0.72 + 0.28 * k)], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const spun = (kind, line, x, y, z, around = 40) => { const g = new THREE.LatheGeometry(line.map(([r, h]) => new THREE.Vector2(r, h)), around); if (kind === 'glass') { g.computeBoundingBox(); fade(g, g.boundingBox.max.y - g.boundingBox.min.y || 1); } g.translate(x, y, z); kinds[kind].push(g); };
  // On a wall: `s` runs along it and `out` comes away from it.
  const WALLS = [{ at: (s, o) => [s, HALL.back + o], side: false, windows: HALL.across, long: wide, c: 0 }, { at: (s, o) => [s, HALL.front - o], side: false, windows: HALL.across, long: wide, c: 0, lit: true }, { at: (s, o) => [-HALL.x + o, s], side: true, windows: HALL.along, long: deep, c: mid, lit: true }, { at: (s, o) => [HALL.x - o, s], side: true, windows: HALL.along, long: deep, c: mid, lit: true }];
  if (HALL.trim) for (const W of WALLS) HALL.trim((kind, s, y, o, wide, tall, thick) => { const [x, z] = W.at(s, o); box(kind, x, y, z, W.side ? thick : wide, tall, W.side ? wide : thick); }, W, HALL);
  if (HALL.relief) for (const W of WALLS) {
    const on = (kind, s, y, o, wide, tall, thick) => { const [x, z] = W.at(s, o); box(kind, x, y, z, W.side ? thick : wide, tall, W.side ? wide : thick); };
    on('dark', W.c, 0.08, 0.02, W.long, 0.16, 0.04); on('dark', W.c, DADO + 0.03, 0.035, W.long, 0.05, 0.07); on('brass', W.c, DADO + 0.062, 0.03, W.long, 0.014, 0.06);
    on('dark', W.c, SILL - 0.02, 0.04, W.long, 0.05, 0.08); on('brass', W.c, SILL + 0.012, 0.035, W.long, 0.014, 0.07); on('dark', W.c, HEAD + 0.04, 0.05, W.long, 0.07, 0.10); on('brass', W.c, HEAD + 0.082, 0.05, W.long, 0.014, 0.10); on('tube', W.c, HEAD + 0.105, 0.075, W.long - 0.3, 0.022, 0.022);
    on('dark', W.c, 4.76, 0.06, W.long, 0.08, 0.12); on('brass', W.c, 4.715, 0.05, W.long, 0.012, 0.10);
    for (const s of W.windows) {
      for (const k of [-1, 1]) { on('dark', s + k * 0.238, (SILL + HEAD) / 2, 0.025, 0.046, HEAD - SILL, 0.05); on('brass', s + k * 0.212, (SILL + HEAD) / 2, 0.022, 0.009, HEAD - SILL, 0.045); }
      on('brass', s, HEAD + 0.03, 0.105, 0.16, 0.16, 0.02); on('brass', s, HEAD + 0.05, 0.115, 0.08, 0.24, 0.02); // a stepped keystone
      if (HALL.wardrobes && (!W.lit || (W.side && s < 0))) continue; // a fan-shaped lamp under each window
      sconces.push(sconce = { box: new THREE.Box3(), bits: [], gone: false }); on('brass', s, 1.80, 0.05, 0.10, 0.05, 0.10); on('brass', s, 1.755, 0.04, 0.055, 0.05, 0.07); on('brass', s, 1.72, 0.03, 0.02, 0.04, 0.04);
      for (const [k, tall, o] of [[0, 0.34, 0.075], [1, 0.27, 0.066], [2, 0.19, 0.057]]) for (const q of k ? [-1, 1] : [0]) { on('glass', s + q * k * 0.048, 1.826 + tall / 2, o, 0.042, tall, 0.05); on('brass', s + q * (k * 0.048 + 0.0235), 1.826 + tall * 0.42, o, 0.004, tall * 0.84, 0.054); }
      sconce = null;
    }
  }
  if (HALL.relief) for (const x of [-1, 1]) for (const z of [HALL.back, HALL.front]) { const s = z < 0 ? 1 : -1, px = x * (HALL.x - 0.17), pz = z + s * 0.17; // a pier in every corner hides the join
    box('dark', px, 2.4, pz, 0.34, 4.8, 0.34); for (const k of [-1, 0, 1]) { box('brass', px - x * 0.171, 2.6, pz + k * 0.075, 0.008, 4.0, 0.014); box('brass', px + k * 0.075, 2.6, pz + s * 0.171, 0.014, 4.0, 0.008); } }
  if (HALL.wardrobes) for (const x of [-1.76, 1.76]) { let y = 2.285; for (const [r, tall] of [[0.24, 0.13], [0.18, 0.12], [0.12, 0.13], [0.06, 0.11]]) { box('brass', x, y + 0.008, -1.5, r + 0.03, 0.016, r + 0.03); box('glass', x, y + 0.016 + tall / 2, -1.5, r, tall, r); for (const k of [-1, 1]) box('brass', x + k * r / 2, y + tall / 2, -1.5 + r / 2, 0.012, tall, 0.012); y += tall + 0.016; } box('brass', x, y + 0.04, -1.5, 0.012, 0.08, 0.012); } // two little skyscrapers on the wardrobes
  // The big light: three tiers of frosted glass, held by brass
  if (HALL.wardrobes) { let y = 3.62; const z = MIDDLE; spun('brass', [[0, -0.09], [0.02, -0.08], [0.03, -0.05], [0.055, -0.02], [0.05, 0]], 0, y, z, 20);
    for (const [r, tall] of [[0.20, 0.09], [0.36, 0.09], [0.56, 0.10]]) { spun('brass', [[r - 0.03, 0], [r + 0.012, 0], [r + 0.012, 0.016], [r, 0.018]], 0, y, z, 48); spun('glass', [[0, 0.002], [r - 0.01, 0.004], [r, 0.02], [r, tall], [0.02, tall + 0.012]], 0, y, z, 48); y += tall + 0.012; }
    spun('brass', [[0.57, 0], [0.575, 0.008], [0.57, 0.016], [0.3, 0.04], [0.03, 0.055]], 0, y, z, 48); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; spun('brass', [[0.008, 0], [0.008, HIGH - y]], Math.cos(a) * 0.34, y, z + Math.sin(a) * 0.34, 8); }
    spun('brass', [[0.012, 0], [0.012, HIGH - y]], 0, y, z, 10); spun('brass', [[0.42, 0.06], [0.42, 0.03], [0.30, 0.02], [0.28, 0], [0, -0.01]], 0, HIGH - 0.06, z, 48);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; box('brass', Math.cos(a) * 0.565, 3.875, z + Math.sin(a) * 0.565, 0.012, 0.11, 0.012, -a); } }
  const merge = (list) => { const out = new THREE.BufferGeometry(), names = Object.keys(list[0].attributes); let n = 0; const idx = []; for (const g of list) { g.first = n; for (const i of g.index.array) idx.push(i + n); n += g.attributes.position.count; }
    for (const k of names) { const s = list[0].attributes[k].itemSize, a = new Float32Array(n * s); let at = 0; for (const g of list) { a.set(g.attributes[k].array, at); at += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); } out.setIndex(idx); return out; };
  const grain = walnutGrain(); grain.repeat.set(1, 1);
  const metal = new THREE.MeshStandardMaterial({ color: HALL.metal ?? 0xc29a55, roughness: 0.26, metalness: 1 }), dark = new THREE.MeshStandardMaterial({ color: HALL.dark ?? 0x120d0c, roughness: HALL.relief ? 0.16 : 0.6 });
  const frosted = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), gas = new THREE.MeshBasicMaterial({ toneMapped: false });
  for (const [list, m] of [[kinds.brass, metal], [kinds.dark, dark], [kinds.glass, frosted], [kinds.tube, gas]]) if (list.length) { const mesh = add(merge(list), m, 0); for (const s of sconces) for (const b of s.bits) if (list.includes(b[1])) b[2] = mesh.geometry.attributes.position; }

  // ---------- The switch: four small pictures in a brass frame beside the mirror ----------
  const SWITCH = { x: -0.553, y: 1.32, z: -1.396, w: 0.118, h: 0.42 }, sheet = document.createElement('canvas'); sheet.width = 256; sheet.height = 912; const g = sheet.getContext('2d'), face = new THREE.CanvasTexture(sheet); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(SWITCH.w, SWITCH.h), new THREE.MeshBasicMaterial({ map: face, toneMapped: false })); plate.position.set(SWITCH.x, SWITCH.y, SWITCH.z); if (HALL.wardrobes) group.add(plate);
  let mode = 'auto', time = 0, over = -1, was = '';
  function drawSwitch() {
    const key = mode + over; if (key === was) return; was = key; const b = g.createLinearGradient(0, 0, 256, 912); b.addColorStop(0, '#e6c98d'); b.addColorStop(0.5, '#a98247'); b.addColorStop(1, '#d9b774'); g.fillStyle = b; g.fillRect(0, 0, 256, 912);
    TIMES.forEach(([id, name], i) => { const y = 14 + i * 222, on = mode === id, cx = 128, cy = y + 88; g.fillStyle = on ? '#5c1216' : over === i ? '#4a2a14' : '#20120b'; g.beginPath(); g.roundRect(16, y, 224, 210, 14); g.fill(); g.strokeStyle = g.fillStyle = on || over === i ? '#ffe9bd' : '#d9b774'; g.lineWidth = 7;
      if (id === 'day' || id === 'auto') { const x = id === 'auto' ? cx - 34 : cx; g.beginPath(); g.arc(x, cy, 26, 0, 7); g.fill(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; g.beginPath(); g.moveTo(x + Math.cos(a) * 36, cy + Math.sin(a) * 36); g.lineTo(x + Math.cos(a) * 50, cy + Math.sin(a) * 50); g.stroke(); } }
      if (id === 'sunset') { g.beginPath(); g.arc(cx, cy + 26, 34, Math.PI, 0); g.fill(); for (let k = 0; k <= 6; k++) { const a = Math.PI + k * Math.PI / 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * 45, cy + 26 + Math.sin(a) * 45); g.lineTo(cx + Math.cos(a) * 64, cy + 26 + Math.sin(a) * 64); g.stroke(); } g.fillRect(cx - 74, cy + 32, 148, 7); }
      if (id === 'night' || id === 'auto') { const x = id === 'auto' ? cx + 44 : cx, r = id === 'auto' ? 28 : 42; g.beginPath(); g.arc(x, cy, r, 0.9, Math.PI * 2 - 0.9); g.arc(x + r * 0.62, cy, r * 0.79, Math.PI * 2 - 1.75, 1.75, true); g.fill(); }
      g.font = '600 32px Georgia, serif'; g.textAlign = 'center'; g.fillText(name, 128, y + 184, 206); });
    face.needsUpdate = true;
  }
  const flatFace = new THREE.Plane(new THREE.Vector3(0, 0, 1), -SWITCH.z), hit = new THREE.Vector3();
  const now = { key: [2, 1, 1, 1], fill: [0, 1, 1, 1], sky: 0.88 }, mix = (a, b, k) => a + (b - a) * k; let blended = null;
  function lookAt(t) { // blends the two nearest times of day
    let i = 1; while (i < DAYS.length - 1 && DAYS[i][0] < t) i++; const [t0, a] = DAYS[i - 1], [t1, b] = DAYS[i], q = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), k = q * q * (3 - 2 * q), out = {};
    for (const n in LOOK.day) out[n] = Array.isArray(LOOK[a][n]) ? LOOK[a][n].map((v, j) => mix(v, LOOK[b][n][j], k)) : mix(LOOK[a][n], LOOK[b][n], k); return out;
  }
  return {
    group, uniforms: u, optics: OPTICS, floor: { set shadow(v) { shadow.value = v; } }, meshes: [], soft: new THREE.Color(), get night() { return u.night.value; }, get mode() { return mode; }, get name() { return TIMES.find(([id]) => id === mode)[1]; },
    set mode(id) { if (TIMES.some(([t]) => t === id)) { if (id === 'auto' && mode !== 'auto') time = { day: 0, sunset: 0.36, night: 0.60 }[mode]; mode = id; drawSwitch(); } },
    next() { const i = TIMES.findIndex(([id]) => id === mode); this.mode = TIMES[(i + 1) % TIMES.length][0]; },
    begin() { time = 0; blended = null; },   // arrive by day
    clear(spaces) { for (const s of sconces) { const gone = spaces.some((b) => b.intersectsBox(s.box)); if (gone === s.gone) continue; s.gone = gone; for (const [, g, to] of s.bits) { const from = g.attributes.position.array; if (gone) to.array.fill(0, g.first * 3, g.first * 3 + from.length); else to.array.set(from, g.first * 3); to.needsUpdate = true; } } },
    dim(k) { u.dusk.value = k; for (const m of [frosted, gas]) m.color.multiplyScalar(k); metal.color.set(HALL.metal ?? 0xc29a55).multiplyScalar(0.03 + 0.97 * k); }, get now() { return now; },
    free() { group.removeFromParent(); group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); for (const k of ['town', 'walls', 'stone', 'lidArt']) u[k].value?.dispose(); face.dispose(); },
    point(i) { over = i ?? -1; drawSwitch(); },
    look(ray) { if (!ray.intersectPlane(flatFace, hit)) return null; const x = Math.abs(hit.x - SWITCH.x), y = (hit.y - SWITCH.y) / SWITCH.h; if (x > SWITCH.w / 2 + 0.012 || Math.abs(y) > 0.51) return null; return { light: Math.min(3, Math.max(0, Math.floor((0.5 - y) * 4))), at: hit.clone(), far: hit.distanceTo(ray.origin) }; },
    update(dt, seconds) {
      if (mode === 'auto') time = (time + dt / ROUND) % 1; const goal = lookAt(mode === 'auto' ? time : { day: 0, sunset: 0.39, night: 0.75 }[mode]);
      const k = blended ? 1 - Math.exp(-dt * (mode === 'auto' ? 3 : 1.4)) : 1; blended ??= goal; for (const n in goal) blended[n] = Array.isArray(goal[n]) ? blended[n].map((v, j) => mix(v, goal[n][j], k)) : mix(blended[n], goal[n], k);
      for (const n of ['top', 'low', 'sun', 'amb']) u[n].value.fromArray(blended[n]); u.from.value.fromArray(blended.from).normalize(); for (const n of ['lamps', 'night', 'neon']) u[n].value = blended[n];
      if (!calm) u.clock.value = seconds % 628; const l = blended.lamps, h = 0.5 + 0.5 * Math.sin(u.clock.value * 0.12), n = blended.neon;
      frosted.color.setRGB(mix(0.86, 1.25, l), mix(0.80, 1.0, l), mix(0.68, 0.66, l)); gas.color.setRGB(mix(0.80, mix(1.6, 0.25, h), n), mix(0.80, mix(0.35, 1.15, h), n), mix(0.78, mix(0.75, 1.5, h), n));
      this.soft.setRGB(Math.min(1, blended.amb[0] + l * 0.42), Math.min(1, blended.amb[1] + l * 0.33), Math.min(1, blended.amb[2] + l * 0.24)); plate.material.color.copy(this.soft);
      now.key = blended.key; now.fill = blended.fill; now.sky = blended.sky; drawSwitch();
    },
    shine(lamp, fill, scene) { const { key, fill: f } = now; lamp.intensity = key[0]; lamp.color.setRGB(key[1], key[2], key[3]); fill.intensity = f[0]; fill.color.setRGB(f[1], f[2], f[3]); scene.environmentIntensity = now.sky; },
  };
}
