// The show: the television's picture lifts out of its glass and grows into a cinema screen
// while the room dims. It opens on a menu of the films listed in films.js.
import * as THREE from './lib/three.module.js';
import { FILMS } from './films.js';

export const SCREEN = { w: 8, h: 4.5, y: 3.2, z: -7 };   // metres, in the construct
export const GLASS = { w: 0.488, h: 0.368, x: 0, y: 0.664, z: -1.084, turn: 0 }; // just in front of the television's glass, wherever that stands
const PAGE = 12;                                          // films on one page of the menu
const OPENING = 5.5, CLOSING = 3.6;                       // seconds
const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

export function makeCinema(speaker, calm) {
  let films = FILMS, panners = []; // each film: title, length, a file and a poster (an address, or a finished picture)
  const uniforms = {
    film: { value: null }, wide: { value: 0 }, on: { value: 0 }, snow: { value: 1 }, now: { value: 0 }, filmShape: { value: 16 / 9 }, shape: { value: 4 / 3 },
    level: { value: 0 }, showLevel: { value: 0 }, held: { value: 0 },
    ready: { value: 0 }, menu: { value: null }, menuOn: { value: 1 },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D film, menu; uniform float ready, menuOn, wide, on, snow, now, filmShape, shape, level, showLevel, held; varying vec2 v;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec2 fit(float s) { float r = shape / s; return (v - 0.5) * mix(vec2(min(r, 1.0), min(1.0 / r, 1.0)), vec2(max(r, 1.0), max(1.0 / r, 1.0)), smoothstep(0.2, 0.6, wide)); }
      void main() {
        vec2 p = abs(v * 2.0 - 1.0); float e = mix(3.6, 80.0, smoothstep(0.0, 0.5, wide));
        if (pow(p.x, e) + pow(p.y, e) > 1.0) discard;                       // rounded like the old tube, then square
        vec2 q = fit(filmShape); // fill the old glass, but show the whole film on the big screen
        vec3 c = texture2D(film, q + 0.5).rgb * ready; if (max(abs(q.x), abs(q.y)) > 0.5) c = vec3(0.0);
        c *= 1.0 - 0.6 * held;
        vec4 m = texture2D(menu, fit(16.0 / 9.0) + 0.5); c = mix(c, m.rgb, m.a * menuOn);
        float grey = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(vec3(0.86, 1.0, 0.9) * grey * 1.05, c, smoothstep(0.25, 0.85, wide));  // black and white becomes colour
        vec2 cell = floor(v * vec2(200.0, 150.0)); float n = hash(cell + floor(now * 24.0));
        c = mix(c, vec3(0.75, 0.82, 0.78) * n, snow);
        c *= 1.0 - 0.22 * (1.0 - wide) * (0.5 + 0.5 * sin(v.y * 750.0));
        vec2 b = v * vec2(16.0, 9.0);
        vec2 l = vec2((b.x - 12.2) / 0.32, (b.y - 0.5) / 0.3);
        if (showLevel > 0.0 && l.x > 0.0 && l.x < 10.0 && l.y > 0.0 && l.y < 1.0 && fract(l.x) < 0.72) c = mix(c, floor(l.x) + 0.5 < level * 10.0 ? vec3(0.35, 0.95, 0.35) : vec3(0.12, 0.2, 0.12), showLevel);
        gl_FragColor = vec4(c * on, 1.0);
      }`,
  }));
  mesh.visible = false; mesh.renderOrder = 0;

  // ---------- The menu, and the buttons shown when a film is paused ----------
  const paper = document.createElement('canvas'); paper.width = 1280; paper.height = 720;
  const g = paper.getContext('2d'), sheet = new THREE.CanvasTexture(paper); sheet.colorSpace = THREE.NoColorSpace; sheet.anisotropy = 4; uniforms.menu.value = sheet;
  let film = -1, sheetNo = 0, hot = null, note = '', posters = null, places = [], drawn = '';
  const gold = '#e8c98a', cream = '#f3e6d0';
  function words(text, x, y, wide, font, colour) { g.font = font; g.fillStyle = colour; g.fillText(text, x, y, wide); }
  function button(id, text, x, y, w, h, size = 38) {
    const on = hot === id; places.push({ id, x: x - w / 2, y: y - h / 2, w, h });
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 12); g.fillStyle = on ? '#8a2026' : 'rgba(30,10,11,0.88)'; g.fill(); g.lineWidth = on ? 6 : 3; g.strokeStyle = gold; g.stroke();
    words(text, x, y + 2, w - 40, `600 ${size}px Georgia, serif`, cream);
  }
  function paint() {
    const state = film < 0 ? 'menu' : video?.paused && started ? 'paused' : !uniforms.ready.value ? 'wait' : 'none', key = [state, hot, note, film, sheetNo, posters?.filter((p) => p && p.complete !== false).length, films.length].join();
    if (key === drawn) return; drawn = key; places = []; g.clearRect(0, 0, 1280, 720); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (state === 'wait') { words(films[film].title, 640, 340, 1100, '600 60px Georgia, serif', cream); words('Loading…', 640, 420, 900, 'italic 34px Georgia, serif', gold); }
    if (state === 'paused') {
      words(films[film].title, 640, 110, 1100, '600 60px Georgia, serif', cream);
      g.beginPath(); g.moveTo(595, 250); g.lineTo(595, 430); g.lineTo(735, 340); g.closePath(); g.fillStyle = cream; g.fill();
      button('menu', 'All films', 420, 590, 320, 96); button('next', 'Next film', 860, 590, 320, 96);
    }
    if (state === 'menu') {
      const back = g.createRadialGradient(640, 330, 60, 640, 330, 800); back.addColorStop(0, '#5a171b'); back.addColorStop(1, '#170607'); g.fillStyle = back; g.fillRect(0, 0, 1280, 720);
      words(note || (films.length ? 'Choose a film' : 'No films yet'), 640, 52, 680, '600 46px Georgia, serif', cream);
      if (!films.length) { words('Open the toolkit, choose Art & media, then Cinema,', 640, 330, 1100, '400 38px Georgia, serif', cream); words('to add films of your own.', 640, 385, 1100, '400 38px Georgia, serif', cream); }
      const many = films.length > PAGE, from = many ? sheetNo * PAGE : 0, n = Math.min(PAGE, films.length - from), cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n === 9 ? 3 : 4, rows = Math.ceil(n / cols), tall = 610 / rows;
      const h = Math.min(tall - 76, (1200 / cols - 40) * 9 / 16), w = h * 16 / 9, pitch = Math.min(w + 130, 1200 / cols), size = cols > 2 ? 25 : 30;
      button('close', 'Back to the TV', 1125, 50, 250, 60, 26); if (many) button('more', 'More films', 155, 50, 250, 60, 26);
      films.slice(from, from + n).forEach((f, slot) => {
        const i = from + slot, row = Math.floor(slot / cols), inRow = Math.min(cols, n - row * cols), x = 640 + (slot % cols - (inRow - 1) / 2) * pitch, y = 96 + row * tall + Math.max(0, tall - h - 100) / 2, on = hot === i, p = posters?.[i];
        places.push({ id: i, x: x - w / 2 - 15, y: y - 6, w: w + 30, h: h + 70 });
        g.fillStyle = '#0b0404'; g.fillRect(x - w / 2, y, w, h);
        const pw = p?.naturalWidth ?? p?.width; if (pw && p.complete !== false) { const ph = p.naturalHeight ?? p.height, k = Math.min(w / pw, h / ph); g.drawImage(p, x - pw * k / 2, y + (h - ph * k) / 2, pw * k, ph * k); }
        g.lineWidth = on ? 9 : 3; g.strokeStyle = on ? '#ffe2a0' : '#8d6a3c'; g.strokeRect(x - w / 2, y, w, h);
        // the title, on two lines if it is long
        const font = `600 ${size}px Georgia, serif`, lines = ['']; g.font = font;
        for (const word of `${f.title}  · ${f.length}`.split(' ')) { const longer = (lines.at(-1) + ' ' + word).trim(); if (lines.length < 2 && g.measureText(longer).width > pitch - 14) lines.push(word); else lines[lines.length - 1] = longer; }
        lines.forEach((l, k) => words(l, x, y + h + 26 + k * size * 1.2, pitch - 10, font, on ? '#ffe2a0' : cream));
      });
    }
    sheet.needsUpdate = true;
  }
  const find = (uv) => { const x = uv.x * 1280, y = (1 - uv.y) * 720; return places.find((p) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h)?.id ?? null; };
  function choose(i) { // plays film number i; -1 goes back to the menu
    hot = null; note = ''; film = i; uniforms.ready.value = 0; resume = false;
    if (i < 0) { started = false; video.pause(); video.removeAttribute('src'); video.load(); aim.setRGB(0.1, 0.03, 0.03); }
    else { started = true; video.src = films[i].file.startsWith('blob:') ? films[i].file : `${films[i].file}?v=${document.documentElement.dataset.version}`; video.play().catch(() => { /* paused, skipped or missing: see onerror */ }); }
    paint(); api.changed?.();
  }

  // ---------- The film and its sound ----------
  let video = null, gain = null, muted = false, resume = false;
  const getPosters = () => { posters = films.map((f) => (typeof f.poster === 'string' ? Object.assign(new Image(), { src: f.poster }) : f.poster)); };
  function prepare() { // called from a click, which browsers insist on before playing sound
    speaker.ready();
    if (video) return;
    video = document.createElement('video');
    video.playsInline = true; video.preload = 'auto';
    video.onerror = () => { if (film >= 0) { choose(-1); note = 'Sorry, that film could not be played.'; } };
    video.onloadeddata = () => { uniforms.ready.value = 1; };
    getPosters();
    video.onloadedmetadata = () => { uniforms.filmShape.value = video.videoWidth / video.videoHeight || 16 / 9; };
    uniforms.film.value = new THREE.VideoTexture(video); uniforms.film.value.colorSpace = THREE.NoColorSpace;
    const ctx = speaker.ctx;
    if (ctx) { // left and right come from the two sides of the screen
      const from = ctx.createMediaElementSource(video), split = ctx.createChannelSplitter(2); gain = ctx.createGain(); gain.gain.value = 0;
      from.connect(gain); gain.channelCount = 2; gain.channelCountMode = 'explicit'; gain.connect(split);
      [-1, 1].forEach((side, i) => {
        const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 0.5;
        if (p.positionX) { p.positionX.value = side * SCREEN.w * 0.45; p.positionY.value = 2; p.positionZ.value = SCREEN.z; } else p.setPosition(side * SCREEN.w * 0.45, 2, SCREEN.z);
        panners.push([p, side]); split.connect(p, i); p.connect(ctx.destination);
      });
    }
  }

  // ---------- The light the picture throws into the room ----------
  const tiny = document.createElement('canvas'); tiny.width = 16; tiny.height = 9;
  const tinyDraw = tiny.getContext('2d', { willReadFrequently: true }), glow = new THREE.Color(0, 0, 0), aim = new THREE.Color(0, 0, 0);
  let looked = 0;
  function measure(now) {
    if (now - looked < 0.18 || film < 0 || !video || video.readyState < 2) return; looked = now;
    try {
      tinyDraw.drawImage(video, 0, 0, 16, 9); const d = tinyDraw.getImageData(0, 0, 16, 9).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4; aim.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
    } catch { aim.setRGB(0.2, 0.2, 0.2); }
  }

  let t = 0, going = 0, seenAt = -1, levelSeen = -10, started = false;
  const api = {
    mesh, glow, prepare, dark: 0, turn: 0, wide: 0, off: 0,
    get active() { return t > 0 || going > 0; }, get moving() { return going !== 0; }, get showing() { return going > 0 || (t > 0 && going === 0); },
    changed: null, close: null, get film() { return film; }, get muted() { return muted; }, get paused() { return !!video?.paused && started; },
    begin() { if (api.showing) return; prepare(); going = 1; if (!t) { muted = false; choose(-1); } },
    next() { if (api.wide < 0.9 || going < 0) return; if (films.length) choose((film + 1) % films.length); },
    // Which films this room shows, and how much space there is: a room with walls has a smaller screen.
    setFilms(list) { films = list; sheetNo = 0; drawn = ''; if (video) { if (api.active) choose(-1); getPosters(); } },
    fit(walled) { Object.assign(SCREEN, walled ? { w: 5.2, h: 2.925, y: 1.72, z: -4.88 } : { w: 8, h: 4.5, y: 3.2, z: -7 }); for (const [p, side] of panners) if (p.positionX) { p.positionX.value = side * SCREEN.w * 0.45; p.positionZ.value = SCREEN.z; } },
    // Pointing at the screen, and pressing on it. uv: where on the screen, 0 to 1. Returns true when a button is under the pointer.
    point(uv) { const was = hot; hot = uv ? find(uv) : null; if (hot !== was) paint(); return hot !== null; },
    press(uv) {
      if (going < 0) return; const id = find(uv);
      if (id === 'menu') choose(-1); else if (id === 'more') { sheetNo = (sheetNo + 1) % Math.ceil(films.length / PAGE); paint(); } else if (id === 'close') api.close?.(); else if (id === 'next') api.next(); else if (id !== null) choose(id); else api.pause();
    },

    finish() { if (t > 0) going = -1; },
    cut() { going = 0; t = 0; stop(); place(); },             // straight back to the lit room
    pause() { if (film < 0 || !started || going < 0) return; hot = null; if (video.paused) video.play().catch(() => {}); else video.pause(); },
    away(gone) { if (gone) { resume = started && !video.paused; if (resume) video.pause(); } else if (resume) { resume = false; video.play().catch(() => {}); } },
    mute() { muted = !muted; levelSeen = performance.now() / 1000; return muted; },
    louder() { levelSeen = performance.now() / 1000; },
    // Returns true while something is changing and the room must be redrawn smoothly.
    update(now, dt) {
      if (!api.active) return false;
      if (going) {
        t += going * dt / (calm ? 1.4 : going > 0 ? OPENING : CLOSING);
        if (t >= 1) { t = 1; going = 0; } else if (t <= 0) { t = 0; going = 0; stop(); }
      }
      if (started && video.ended && going >= 0) choose(-1); // back to the menu after each film
      if (video && video.readyState > 1 && video.currentTime !== seenAt) { seenAt = video.currentTime; uniforms.film.value.needsUpdate = true; }
      measure(now); glow.lerp(aim, 1 - Math.exp(-dt * 7));
      if (gain) gain.gain.setTargetAtTime(muted ? 0 : 2.2 * speaker.level * speaker.level * S(0.18, 0.4, t), speaker.ctx.currentTime, 0.05);
      const u = uniforms; u.now.value = now % 100; u.snow.value = 1 - S(0.24, 0.33, t); paint();
      u.held.value = api.paused && !video.ended ? 1 : 0;
      u.level.value = muted ? 0 : speaker.level; u.showLevel.value = Math.min(1, Math.max(0, (levelSeen + 2.5 - performance.now() / 1000) * 2));
      place();
      return going !== 0;
    },
  };
  function stop() { if (video) choose(-1); if (gain) gain.gain.setTargetAtTime(0, speaker.ctx.currentTime, 0.03); aim.setRGB(0, 0, 0); glow.setRGB(0, 0, 0); }
  function place() {
    api.dark = S(0, 0.45, t); api.turn = calm ? (t > 0.5 ? 1 : 0) : S(0.1, 0.6, t);
    const on = S(0.16, 0.24, t), k = calm ? (t > 0.5 ? 1 : 0) : S(0.36, 1, t);
    uniforms.on.value = calm ? Math.min(1, Math.abs(t - 0.5) * 4) * on : on; api.wide = uniforms.wide.value = k; api.off = on;
    mesh.visible = t > 0.16;
    // Up and out of the cabinet first, then away and larger.
    const lift = S(0, 0.35, k), far = S(0.2, 1, k), w = mix(mix(GLASS.w, 1.1, lift), SCREEN.w, far), shape = mix(GLASS.w / GLASS.h, SCREEN.w / SCREEN.h, lift);
    mesh.scale.set(w, w / shape, 1); uniforms.shape.value = shape;
    mesh.rotation.y = GLASS.turn * (1 - S(0, 0.6, k)); mesh.position.set(GLASS.x * (1 - far), mix(mix(GLASS.y, 1.75, lift), SCREEN.y, far), mix(GLASS.z, SCREEN.z, far));
  }
  return api;
}
