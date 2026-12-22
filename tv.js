// The vintage television, its remote control, and the sound it makes.
import * as THREE from './lib/three.module.js';
import { Builder, bakeAmbient, bakeLamp, smooth } from './chair.js';
import { LINES, LENGTH } from './broadcast.js';

// ---------- The cabinet, in real metres: 67 cm wide, 91 cm tall, 47 cm deep ----------
const WALNUT = 0, PANEL = 1, GOLD = 2, MASK = 3, CLOTH = 4, KNOB = 5;
const BODY = [
  { c: [-0.32, 0.475, 0], h: [0.009, 0.41, 0.22], tilt: 0 },  // 0 left side
  { c: [0.32, 0.475, 0], h: [0.009, 0.41, 0.22], tilt: 0 },   // 1 right side
  { c: [0, 0.895, 0], h: [0.32, 0.009, 0.22], tilt: 0 },      // 2 top
  { c: [0, 0.47, -0.05], h: [0.3, 0.4, 0.17], tilt: 0 },      // 3 insides
  { c: [0, 0.03, 0], h: [0.3, 0.02, 0.2], tilt: 0 },          // 4 foot
];
const SCREEN = { y: 0.664, w: 0.252, h: 0.19, z: 0.178, bulge: 0.034 };

// A rounded-rectangle outline like an old picture tube.
function tube(angle, r) {
  const c = Math.cos(angle), s = Math.sin(angle), k = (Math.abs(c) ** 3.6 + Math.abs(s) ** 3.6) ** (-1 / 3.6);
  return [c * k * SCREEN.w * r, s * k * SCREEN.h * r];
}
const bulge = (x, y) => SCREEN.z + SCREEN.bulge * (1 - 0.5 * ((x / SCREEN.w) ** 2 + (y / SCREEN.h) ** 2));

export function buildTelevision() {
  const B = new Builder(6, 2);
  const box = (kind, part, [x, y, z], size, r, mid, grain = 1) => {
    const g = B.groups[kind], first = g.pos.length / 3;
    B.cushion(part, size, r, mid, (p) => { p.x += x; p.y += y; p.z += z; }, kind);
    if (kind === CLOTH) for (let i = first; i < g.pos.length / 3; i++) { g.uv[i * 2] = g.pos[i * 3] / 0.03; g.uv[i * 2 + 1] = g.pos[i * 3 + 1] / 0.03; }
    else for (let i = first; i < g.pos.length / 3; i++) { // make the wood grain run lengthways
      const q = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], along = q[grain];
      g.uv[i * 2] = (q[0] + q[1] + q[2] - along) / 0.34 + part * 0.37; g.uv[i * 2 + 1] = along / 1.1 + part * 0.21;
    }
  };
  // Shell
  for (const s of [-1, 1]) box(WALNUT, s < 0 ? 0 : 1, [s * 0.321, 0.475, 0], [0.028, 0.862, 0.47], 0.004, [1, 16, 10]);
  box(WALNUT, 2, [0, 0.896, 0], [0.67, 0.028, 0.47], 0.005, [16, 1, 10], 0);
  box(PANEL, 3, [0, 0.475, -0.1], [0.62, 0.85, 0.24], 0.004, [6, 8, 3], 0);
  box(WALNUT, 4, [0, 0.036, -0.005], [0.64, 0.022, 0.45], 0.003, [10, 1, 8], 0);
  for (const s of [-1, 1]) for (const z of [-0.17, 0.17]) box(WALNUT, 4, [s * 0.255, 0.0135, z], [0.13, 0.027, 0.09], 0.004, [2, 1, 2], 0);
  // Front, from the bottom up
  box(WALNUT, 5, [0, 0.058, 0.2], [0.616, 0.026, 0.05], 0.005, [12, 1, 1], 0);
  box(CLOTH, 5, [0, 0.177, 0.175], [0.6, 0.214, 0.05], 0.003, [16, 8, 1]);
  box(WALNUT, 5, [0, 0.296, 0.2], [0.616, 0.026, 0.05], 0.005, [12, 1, 1], 0);
  box(PANEL, 5, [0, 0.361, 0.17], [0.606, 0.106, 0.05], 0.003, [16, 6, 1], 0);
  box(WALNUT, 5, [0, 0.427, 0.2], [0.616, 0.028, 0.056], 0.005, [12, 1, 1], 0);
  for (const [y, z] of [[0.0725, 0.2235], [0.2835, 0.2235], [0.3095, 0.2235], [0.4415, 0.227], [0.4125, 0.227]]) box(GOLD, 5, [0, y, z], [0.612, 0.0045, 0.006], 0.0015, [8, 1, 1]);
  box(GOLD, 5, [0, 0.361, 0.198], [0.23, 0.036, 0.007], 0.003, [6, 2, 1]);
  box(GOLD, 5, [0.17, 0.115, 0.203], [0.075, 0.005, 0.004], 0.0015, [2, 1, 1]);

  // Knobs: a gold dial, a dark red grip and a gold cap
  const turned = (kind, x, y, z, outline, n, wave = 0) => B.turned(kind, 5, outline, n, (p) => {
    const k = 1 + wave * Math.cos(Math.atan2(p.x, p.z) * 12);
    p.set(x + p.x * k, y + p.z * k, z + p.y);
  }, true);
  const knob = (x, y, z, R) => {
    turned(KNOB, x, y, z, [[R * 0.62, 0], [R * 0.6, 0.012], [R * 0.52, 0.016], [0, 0.017]], 48, 0.05);
    turned(GOLD, x, y, z + 0.016, [[R * 0.4, 0], [R * 0.38, 0.007], [R * 0.3, 0.01], [0, 0.0105]], 20);
  };
  for (const x of [-0.232, 0.232]) {
    turned(GOLD, x, 0.361, 0.194, [[0.043, 0], [0.043, 0.004], [0.039, 0.006], [0, 0.0062]], 36);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      turned(KNOB, x + Math.sin(a) * 0.0345, 0.361 + Math.cos(a) * 0.0345, 0.2, [[0.0019, 0], [0.0016, 0.0009], [0, 0.0011]], 6);
    }
    knob(x, 0.361, 0.2, 0.042);
  }
  for (const x of [-0.072, 0, 0.072]) knob(x, 0.361, 0.201, 0.024);

  // Deep, sloping surround that gives the picture its depth
  const pos = [], uv = [], idx = [], cav = [], N = 96, M = 7;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = i % N / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s));
    const [ix, iy] = tube(a, 0.985), t = j / M;
    const ox = c * k * 0.308, oy = s * k * 0.222;
    pos.push(ix + (ox - ix) * t, SCREEN.y + iy + (oy - iy) * t, SCREEN.z + 0.012 + 0.038 * smooth(0, 1, t));
    uv.push(0, 0); cav.push(0.45 + 0.55 * smooth(0, 0.3, t));
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; idx.push(q, q + N + 1, q + N + 2, q, q + N + 2, q + 1); }
  B.add(MASK, 5, pos, uv, idx, cav);

  // The glass
  const gp = [], gu = [], gi = [], R = 10;
  for (let j = 0; j <= R; j++) for (let i = 0; i <= 64; i++) {
    const [x, y] = tube(i % 64 / 64 * Math.PI * 2, j / R);
    gp.push(x, SCREEN.y + y, bulge(x, y)); gu.push(x / SCREEN.w * 0.5 + 0.5, y / SCREEN.h * 0.5 + 0.5);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < 64; i++) { const q = j * 65 + i; gi.push(q, q + 65, q + 66, q, q + 66, q + 1); }
  const glass = new THREE.BufferGeometry();
  glass.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  glass.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2));
  glass.setIndex(gi); glass.computeVertexNormals();
  return { shapes: B.finish(), glass };
}

// Four keys, front to back: mute, louder, quieter, change the chairs.
const KEY_Z = [-0.034, -0.016, 0.002, 0.020], KEY_TOP = 0.0195;
export const KEYS = { mute: 0, louder: 1, quieter: 2, chairs: 3 };
function buildRemote() {
  const make = (parts) => { // several boxes, each with its own colour, as one shape
    const B = new Builder(1, 3), g = B.groups[0], colours = [], c = new THREE.Color();
    for (const [hex, [x, y, z], size, r, mid] of parts) {
      const from = g.pos.length / 3;
      B.cushion(-1, size, r, mid, (p) => { p.x += x; p.y += y; p.z += z; }, 0);
      c.set(hex); for (let i = from; i < g.pos.length / 3; i++) colours.push(c.r, c.g, c.b);
    }
    const [s] = B.finish();
    s.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    return s;
  };
  const body = make([
    ['#17120f', [0, 0, 0], [0.044, 0.022, 0.142], 0.008, [2, 1, 4]],        // the business end points to -z
    ['#a98a55', [0, 0.0105, -0.002], [0.037, 0.003, 0.108], 0.0012, [1, 1, 1]],
    ['#7c1014', [0, 0, -0.0705], [0.03, 0.012, 0.006], 0.002, [1, 1, 1]],
  ]);
  const cap = (hex, ink, marks) => make([
    [hex, [0, -0.0045, 0], [0.032, 0.009, 0.0155], 0.0022, [1, 1, 1]],
    ...marks.map(([x, z, w, d]) => [ink, [x, 0, z], [w, 0.0007, d], 0.0003, [1, 1, 1]]),
  ]);
  return { body, caps: [
    cap('#9a1519', '#f3ece0', [[-0.004, 0, 0.0022, 0.007], [0.004, 0, 0.0022, 0.007]]),
    cap('#d8cfbd', '#1c1614', [[0, 0, 0.009, 0.0022], [0, 0, 0.0022, 0.009]]),
    cap('#d8cfbd', '#1c1614', [[0, 0, 0.009, 0.0022]]),
    cap('#d8cfbd', '#1c1614', [[-0.009, 0, 0.0028, 0.011], [-0.003, 0, 0.0028, 0.011], [0.003, 0, 0.0028, 0.011], [0.009, 0, 0.0028, 0.011]]),
  ] };
}

export function withShading(shape, ambient, lit) {
  const geo = new THREE.BufferGeometry(), n = shape.attributes.position.count, bake = new Float32Array(n * 4);
  for (const k of ['position', 'normal', 'uv', 'hide']) geo.setAttribute(k, shape.attributes[k]);
  geo.setIndex(shape.index);
  if (shape.attributes.color) geo.setAttribute('color', shape.attributes.color);
  for (let i = 0; i < n; i++) bake.set([ambient ? ambient[i] : 1, lit ? lit[i] : 1, shape.userData.cav[i], 0], i * 4);
  geo.setAttribute('bake', new THREE.BufferAttribute(bake, 4));
  return geo;
}

function picture(w, h, paint, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d', { willReadFrequently: true }), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
export const walnutGrain = () => picture(256, 512, (g, w, h) => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#b98a62'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * w, a = 2 + rnd() * 5, dark = rnd() < 0.62, k = Math.round(rnd() * 3);
    g.strokeStyle = dark ? `rgba(58,28,12,${0.08 + rnd() * 0.26})` : `rgba(232,182,132,${0.05 + rnd() * 0.16})`;
    g.lineWidth = 0.5 + rnd() * rnd() * 5;
    for (const off of [-w, 0, w]) {
      g.beginPath();
      for (let y = 0; y <= h; y += 16) g.lineTo(x + off + a * Math.sin(y / h * Math.PI * 2 * k + i) + 3 * Math.sin(y / h * Math.PI * 2), y);
      g.stroke();
    }
  }
});
const speakerCloth = () => picture(64, 64, (g) => {
  g.fillStyle = '#6d6150'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = (x + y) % 2 ? '#d3c4a4' : '#a99a7c'; g.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
    if ((x * 3 + y) % 5 === 0) { g.fillStyle = '#e6d196'; g.fillRect(x * 8 + 1, y * 8 + 3, 6, 2); }
  }
});

// ---------- What's on the screen ----------
// All the words are painted once into one tall picture; the screen just slides over it.
const PAGE = 4096, TOP = 384, LINE = 62, COLUMN = 1024;
function paintBroadcast() {
  const FONT = 'ui-monospace, Menlo, Consolas, "Roboto Mono", monospace';
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `500 43px ${FONT}`;
  const rows = [], spans = [];
  for (const { text } of LINES) {
    const from = rows.length; let row = '';
    for (const word of text.toUpperCase().split(' ')) {
      if (probe.measureText(row + word).width > 910 && row) { rows.push(row.trim()); row = ''; }
      row += word + ' ';
    }
    rows.push(row.trim()); spans.push([from, rows.length]); rows.push('');
  }
  const perColumn = Math.floor((PAGE - TOP) / LINE), columns = Math.ceil(rows.length / perColumn);
  const c = document.createElement('canvas'); c.width = COLUMN * columns; c.height = PAGE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, PAGE);
  g.fillStyle = g.strokeStyle = '#fff'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeRect(46, 26, 932, 108);                       // title box
  g.font = `500 50px ${FONT}`; g.fillText('./privacy', 78, 82); g.fillRect(78 + g.measureText('./privacy').width + 8, 54, 28, 52);
  g.font = `500 32px ${FONT}`; g.textAlign = 'right'; g.fillText('PUBLIC SERVICE No. 1', 950, 82);
  g.textAlign = 'left'; g.font = `600 38px ${FONT}`;
  g.fillText('[ SOUND OFF ]', 60, 192); g.fillText('[ SOUND ON ]', 60, 256);
  g.font = `500 52px ${FONT}`; g.textAlign = 'center';
  [...'01ZK$#アカサタナハマヤラワ'].slice(0, 16).forEach((ch, i) => g.fillText(ch, i * 64 + 32, 322));
  g.font = probe.font; g.textAlign = 'left';
  rows.forEach((r, i) => g.fillText(r, 58 + COLUMN * Math.floor(i / perColumn), TOP + (i % perColumn + 0.5) * LINE));
  const px = g.getImageData(0, 0, c.width, PAGE).data, data = new Uint8Array(c.width * PAGE);
  for (let i = 0; i < data.length; i++) data[i] = px[i * 4];
  const tex = new THREE.DataTexture(data, c.width, PAGE, THREE.RedFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, columns, perColumn, rows: rows.length, spans };
}

function screenMaterial(page) {
  return new THREE.ShaderMaterial({
    uniforms: { page: { value: page.tex }, row: { value: 0 }, now: { value: 0 }, live: { value: new THREE.Vector2() }, sound: { value: 0 }, calm: { value: 0 }, glow: { value: 0 }, off: { value: 0 }, level: { value: 0 }, showLevel: { value: 0 } },
    vertexShader: `varying vec2 v; varying vec3 n, e; void main() { v = uv; vec4 p = modelViewMatrix * vec4(position, 1.0);
      n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `
      uniform sampler2D page; uniform float row, now, sound, calm, glow, off, level, showLevel; uniform vec2 live;
      varying vec2 v; varying vec3 n, e;
      const float COLS = ${page.columns.toFixed(1)}, PER = ${page.perColumn.toFixed(1)}, ROWS = ${page.rows.toFixed(1)};
      float ink(vec2 px, vec2 dx, vec2 dy) { vec2 s = vec2(COLS * 1024.0, 4096.0); return textureGrad(page, px / s, dx / s, dy / s).r; }
      float hash(float a) { return fract(sin(a * 91.345) * 47453.5453); }
      void main() {
        // 1024 x 772 "dots", measured from the top left, with a safe margin for the round corners
        vec2 p = (vec2(v.x, 1.0 - v.y) - 0.5) * 1.2 + 0.5; p *= vec2(1024.0, 772.0);
        vec2 dx = dFdx(p), dy = dFdy(p);
        float words = 0.0, dim = 0.0;
        if (p.y < 160.0) words = ink(p, dx, dy) * step(0.0, p.y);
        else if (p.y > 696.0) words = ink(vec2(p.x, p.y - 696.0 + (sound > 0.5 ? 224.0 : 160.0)), dx, dy) * step(p.y, 758.0) * (sound > 0.5 ? 1.0 : 0.55 + 0.45 * step(0.5, fract(now * 0.8)));
        else {
          float y = (p.y - 430.0) / ${LINE.toFixed(1)} + row;
          if (y > 0.0 && y < ROWS) {
            float col = floor(y / PER);
            float t = ink(vec2(clamp(p.x, 0.0, 1023.0) + col * 1024.0, ${TOP.toFixed(1)} + (y - col * PER) * ${LINE.toFixed(1)}), dx, dy);
            words = t * mix(0.42, 1.0, step(live.x, y) * step(y, live.y));
          }
          words *= smoothstep(160.0, 215.0, p.y) * smoothstep(696.0, 640.0, p.y);
          // Faint falling code behind the words
          vec2 cell = floor(p / vec2(34.0, 40.0)), in_ = fract(p / vec2(34.0, 40.0));
          float speed = 2.0 + 5.0 * hash(cell.x), head = fract((cell.y + hash(cell.x + 7.0) * 40.0 - now * speed) / 26.0);
          float g = floor(hash(cell.x * 13.1 + cell.y * 7.7 + floor(now * 1.5 + hash(cell.y))) * 16.0);
          dim = ink(vec2(g * 64.0 + in_.x * 64.0, 288.0 + in_.y * 64.0), dx * 1.8, dy * 1.6) * pow(head, 5.0) * 0.16 * (1.0 - calm);
        }
        // Volume: ten blocks at the bottom right, shown while it is being changed
        vec2 b = vec2((p.x - 560.0) / 38.0, (p.y - 712.0) / 32.0);
        if (showLevel > 0.0 && b.x > 0.0 && b.x < 10.0 && b.y > 0.0 && b.y < 1.0)
          words = showLevel * step(fract(b.x), 0.72) * (floor(b.x) + 0.5 < level * 10.0 ? 1.0 : 0.16);
        float light = words + dim;
        vec3 c = mix(vec3(0.05, 0.55, 0.04), vec3(0.20, 0.86, 0.09), words) * light + vec3(0.001, 0.011, 0.002);
        float lines = 0.86 + 0.14 * sin(p.y * 2.0944);
        c *= mix(lines, 1.0, clamp(fwidth(p.y) * 0.5, 0.0, 1.0));         // scan lines, fading out with distance
        c *= 1.0 + 0.05 * sin(now * 3.0 - p.y * 0.012) * (1.0 - calm);
        vec2 q = v - 0.5; c *= 1.0 - 1.1 * dot(q, q);
        vec3 N = normalize(n), E = normalize(e), R = reflect(-E, N);
        float shine = smoothstep(0.55, 0.95, dot(R, normalize((viewMatrix * vec4(-0.35, 0.75, 0.62, 0.0)).xyz)));
        c += vec3(0.022, 0.026, 0.024) * (0.2 + 1.2 * shine) + 0.10 * pow(1.0 - max(dot(N, E), 0.0), 4.0) + glow * vec3(0.01, 0.05, 0.01);
        gl_FragColor = vec4(c * (1.0 - 0.97 * off), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// ---------- The announcer ----------
function makeSpeaker() {
  let ctx = null, voice, panner, volume, level = 0.7, speaking = false;
  const loudness = () => 3 * level * level; // ears hear in curves, not straight lines
  const place = new THREE.Vector3();
  function ready() { // must be started by a click, which browsers insist on
    if (ctx) { ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    voice = new Audio(`broadcast.m4a?v=${document.documentElement.dataset.version}`); voice.preload = 'auto'; voice.loop = true;
    const add = (node, set) => { for (const k in set) node[k].value !== undefined ? node[k].value = set[k] : node[k] = set[k]; return node; };
    const low = add(ctx.createBiquadFilter(), { frequency: 330, Q: 0.8 }); low.type = 'highpass';
    const body = add(ctx.createBiquadFilter(), { frequency: 1500, Q: 0.9, gain: 6 }); body.type = 'peaking';
    const high = add(ctx.createBiquadFilter(), { frequency: 3500, Q: 0.7 }); high.type = 'lowpass';
    const warm = ctx.createWaveShaper(); // a touch of valve distortion
    warm.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2));
    const hiss = ctx.createBufferSource(), buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) * 0.02 + (Math.random() < 0.00006 ? (Math.random() - 0.5) * 0.7 : 0);
    hiss.buffer = buf; hiss.loop = true;
    volume = ctx.createGain(); volume.gain.value = 0;
    panner = ctx.createPanner();
    panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse'; panner.refDistance = 1.6; panner.rolloffFactor = 0.8;
    if (panner.positionX) { panner.positionX.value = place.x; panner.positionY.value = place.y; panner.positionZ.value = place.z; } else panner.setPosition(place.x, place.y, place.z);
    ctx.createMediaElementSource(voice).connect(low); hiss.connect(low);
    low.connect(body).connect(warm).connect(high).connect(volume).connect(panner).connect(ctx.destination);
    hiss.start(); ctx.resume();
  }
  const f = new THREE.Vector3(), u = new THREE.Vector3();
  return {
    ready, place, get ctx() { return ctx; },
    move() { if (panner?.positionX) { panner.positionX.value = place.x; panner.positionY.value = place.y; panner.positionZ.value = place.z; } }, // after changing `place`
    time: () => (voice && !voice.paused && voice.readyState > 2 && !voice.seeking ? voice.currentTime : null),
    async on(at) {
      ready(); if (!ctx) return false;
      try { voice.currentTime = at; } catch { /* not loaded yet; it starts from the top */ }
      volume.gain.cancelScheduledValues(ctx.currentTime); speaking = true; volume.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.12);
      try { await voice.play(); return true; } catch { return false; }
    },
    get level() { return level; },
    set level(v) {
      level = Math.min(1, Math.max(0, v));
      if (ctx && speaking) { volume.gain.cancelScheduledValues(ctx.currentTime); volume.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.04); }
    },
    off() { if (!ctx) return; speaking = false; volume.gain.cancelScheduledValues(ctx.currentTime); volume.gain.setTargetAtTime(0, ctx.currentTime, 0.03); voice.pause(); },
    listen(p, q) {
      if (!ctx) return;
      const l = ctx.listener; f.set(0, 0, -1).applyQuaternion(q); u.set(0, 1, 0).applyQuaternion(q);
      if (l.positionX) {
        l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
        l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z;
      } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    },
  };
}

// ---------- Putting it together ----------
export function makeTelevision(shaded, lampDirs, calm) {
  const group = new THREE.Group();
  group.position.set(0, 0, -1.3);
  const wood = walnutGrain();
  const paints = [
    shaded({ map: wood, color: 0x8a5230, roughness: 0.4 }), shaded({ map: wood, color: 0x40200f, roughness: 0.36 }),
    shaded({ color: 0xb08d55, roughness: 0.32, metalness: 1 }), shaded({ color: 0x8d8791, roughness: 0.45 }),
    shaded({ map: speakerCloth(), color: 0xb5aa94, roughness: 0.95 }), shaded({ color: 0x3f0f10, roughness: 0.3 }),
  ];
  const { shapes, glass } = buildTelevision(), solid = [];
  shapes.forEach((s, i) => {
    const m = new THREE.Mesh(withShading(s, bakeAmbient(s, BODY), bakeLamp(s, lampDirs.map((d) => d.toArray()), BODY)), paints[i]);
    group.add(m); solid.push(m);
  });
  const page = paintBroadcast(), screen = screenMaterial(page);
  screen.uniforms.calm.value = calm ? 1 : 0;
  group.add(new THREE.Mesh(glass, screen));

  const remote = new THREE.Group(), made = buildRemote();
  const plastic = shaded({ vertexColors: true, roughness: 0.42 });
  plastic.emissive.set(0x3d7a2c); plastic.emissiveIntensity = 0;
  remote.add(new THREE.Mesh(withShading(made.body), plastic));
  const caps = made.caps.map((s, i) => {
    const m = new THREE.Mesh(withShading(s), plastic);
    m.position.set(0, KEY_TOP, KEY_Z[i]); remote.add(m);
    return m;
  });

  const speaker = makeSpeaker();
  speaker.place.set(0, 0.2, -1.05);
  let start = performance.now() / 1000, playing = false, levelSeen = -10;
  const clock = () => ((performance.now() / 1000 - start) % LENGTH + LENGTH) % LENGTH;

  // Which row of the text belongs in the middle of the screen at a given second.
  const keysAt = [[0, -5]];
  LINES.forEach((l, i) => { keysAt.push([l.from, page.spans[i][0] + 0.5], [l.to, page.spans[i][1] - 0.5]); });
  keysAt.push([LENGTH, page.rows + 6]);
  function rowAt(t) {
    let i = 1; while (i < keysAt.length - 1 && keysAt[i][0] < t) i++;
    const [t0, r0] = keysAt[i - 1], [t1, r1] = keysAt[i];
    return r0 + (r1 - r0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  }

  return {
    group, solid, remote, speaker,
    box: new THREE.Box3(new THREE.Vector3(-0.35, 0, -0.25), new THREE.Vector3(0.35, 0.92, 0.27)),
    get playing() { return playing; },
    async setSound(on) {
      if (on === playing) return playing;
      if (on) {
        const t = clock(), line = LINES.find((l) => l.to > t) ?? LINES[0], at = Math.max(0, line.from - 0.15); // start of the sentence
        start = performance.now() / 1000 - at;
        playing = true;
        if (!(await speaker.on(at))) playing = false;
      } else { const t = speaker.time(); if (t !== null) start = performance.now() / 1000 - t; playing = false; speaker.off(); }
      return playing;
    },
    changeLevel(by) { speaker.level += by; levelSeen = performance.now() / 1000; },
    glow(v) { plastic.emissiveIntensity = v; },
    pressKey(which, amount) { caps.forEach((c, i) => { c.position.y = KEY_TOP - (i === which ? 0.003 * amount : 0); }); },
    switchedOff(v) { screen.uniforms.off.value = v; }, // its picture has left for the big screen
    pointAt(on) { screen.uniforms.glow.value = on ? 1 : 0; },
    update(seconds) {
      let t = clock();
      if (playing) { const s = speaker.time(); if (s !== null) { if (Math.abs(s - t) > 0.12) start = performance.now() / 1000 - s; t = s; } }
      const i = LINES.findIndex((l) => t >= l.from - 0.1 && t < l.to + 0.3), u = screen.uniforms;
      u.row.value = rowAt(t);
      if (i < 0) u.live.value.set(-1, -1); else u.live.value.set(page.spans[i][0], page.spans[i][1]);
      u.now.value = seconds % 600; u.sound.value = playing ? 1 : 0;
      u.level.value = speaker.level; u.showLevel.value = Math.min(1, Math.max(0, (levelSeen + 2.5 - performance.now() / 1000) * 2));
    },
  };
}
