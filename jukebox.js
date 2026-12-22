// The music player behind the jukebox, the gramophone and the wireless. Every player in a room plays the same thing;
// each kind shows it on a face of its own.
import * as THREE from './lib/three.module.js';
import { files, clock } from './files.js';
import { SONGS, stockSong } from './stock.js';

const songOf = (id) => files.find(id) ?? stockSong(id), linkTo = (f) => f.file ?? files.link(f.id);
const SHOW = { jukebox: [712, 441], gramophone: [712, 391], wireless: [712, 363] }; // how big each face is painted
const KEYS = ['quieter', 'back', 'again', 'play', 'next', 'louder'];
// evening: the list of songs for the wireless in the Wood between the Worlds
export function makeJukebox(speaker, evening) {
  let audio = null, even = null, gain = null, pan = null, song = null, wanted = false, level = 0.7, note = '', lead = '';
  const songs = () => { if (evening) return evening; const now = stockSong(song), own = files.list('song'); return now ? SONGS.filter((s) => s.shelf === now.shelf) : own.length ? own : SONGS.filter((s) => s.shelf === 'classical'); };
  // Old records are noisier and some pianists quieter, so each song is brought to about the same loudness.
  // The limiter after it lets everything play loud without crackling.
  const loud = () => 0.92 * Math.pow(level, 1.7), push = () => 7 * (songOf(song)?.boost ?? 0.45);
  const setLoud = (t = 0.05) => { if (gain) { const now = speaker.ctx.currentTime; even.gain.setTargetAtTime(push(), now, 0.02); gain.gain.cancelScheduledValues(now); gain.gain.setTargetAtTime(loud(), now, t); } else if (audio) audio.volume = level; };
  function prepare() { // called from a click, which browsers insist on before playing sound
    speaker.ready(); if (audio) return; audio = document.createElement('audio'); audio.preload = 'auto';
    audio.onended = () => step(1); audio.onerror = () => { if (song) { note = 'That song could not be played.'; wanted = false; api.changed?.(); } };
    const ctx = speaker.ctx; if (!ctx) return;
    gain = ctx.createGain(); pan = ctx.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 3; pan.rolloffFactor = 0.5;
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -12; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.22;
    const lift = ctx.createGain(), guard = ctx.createDynamicsCompressor(); lift.gain.value = 2.1; guard.threshold.value = -4; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = 0.001; guard.release.value = 0.1;
    even = ctx.createGain(); even.gain.value = push(); gain.gain.value = 0; ctx.createMediaElementSource(audio).connect(even); even.connect(limit); limit.connect(lift); lift.connect(guard); guard.connect(gain); gain.connect(pan); pan.connect(ctx.destination); api.out = pan;
  }
  function play(id) {
    const f = songOf(id) ?? songs()[0]; if (!f) return; prepare(); note = '';
    if (song !== f.id) { song = f.id; audio.src = linkTo(f); }
    wanted = true; api.starting?.(); setLoud();
    audio.play().catch((e) => { if (e.name === 'NotAllowedError') { wanted = false; note = 'Press play once more.'; } }); api.changed?.();
  }
  function pause() { if (!wanted) return; wanted = false; audio.pause(); api.changed?.(); }
  function step(by) { const l = songs(); if (!l.length) return; const i = l.findIndex((f) => f.id === song); play(l[(i + by + l.length) % l.length].id); }
  function louder(by) { level = Math.min(1, Math.max(0, Math.round((level + by) * 10) / 10)); setLoud(); }
  const ACTS = { back: () => step(-1), next: () => step(1), play: () => (wanted ? pause() : play(song)), quieter: () => louder(-0.1), louder: () => louder(0.1), again: () => { if (audio && song) audio.currentTime = 0; play(song); } };

  // ---------- The faces ----------
  const faces = {};
  function makeFace(style) {
    const [W, H] = SHOW[style], paper = document.createElement('canvas'); paper.width = W; paper.height = H; const g = paper.getContext('2d');
    const map = new THREE.CanvasTexture(paper); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    let hot = null, drawn = '', spots = [];
    const line = (s, x, y, wide, font, colour, cut) => { g.font = font; g.fillStyle = colour; if (cut) { g.save(); g.fillStyle = cut; g.fillText(s, x, y + 1.6, wide); g.restore(); g.fillStyle = colour; } g.fillText(s, x, y, wide); };
    const fade = (x0, y0, x1, y1, ...c) => { const k = g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => k.addColorStop(i / (c.length - 1), v)); return k; };
    const block = (x, y, w, h, r, fill, edge, lw = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = lw; g.stroke(); } };
    function icon(id, cx, cy, c, k = 1) {
      g.save(); g.translate(cx, cy); g.scale(k, k); g.fillStyle = g.strokeStyle = c; const tri = (x, d) => { g.beginPath(); g.moveTo(x - 13 * d, -22); g.lineTo(x + 17 * d, 0); g.lineTo(x - 13 * d, 22); g.fill(); };
      if (id === 'again') { g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 19, -0.9, 4.2); g.stroke(); g.beginPath(); g.moveTo(2, -24); g.lineTo(26, -25); g.lineTo(18, -3); g.fill(); }
      else if (id === 'play' && wanted) { g.fillRect(-19, -22, 13, 44); g.fillRect(6, -22, 13, 44); } else if (id === 'play') tri(0, 1.3); else if (id === 'next') { tri(-6, 1); g.fillRect(14, -22, 7, 44); } else if (id === 'back') { tri(6, -1); g.fillRect(-21, -22, 7, 44); }
      else { g.fillRect(-20, -4, 40, 8); if (id === 'louder') g.fillRect(-4, -20, 8, 40); } g.restore();
    }
    const says = (f, n) => ({ top: note || (!n ? '' : wanted ? 'Now playing' : f ? 'Paused' : 'Ready to play'), name: ((s) => (s.length > 34 ? s.slice(0, 33) + '…' : s))(f?.name ?? (n ? `${n} ${n === 1 ? 'song' : 'songs'}` : 'No songs yet')), by: f ? `${f.by ? f.by + '  ·  ' : ''}${clock(audio ? Math.floor(audio.currentTime) : 0)} of ${clock(f.secs)}` : '' });
    const keys = (x, y, w, h, gap, draw) => KEYS.forEach((id, i) => { const at = x + i * (w + gap); spots.push({ id, x: at - gap / 2, y: y - 8, w: w + gap, h: h + 16 }); draw(id, at, y, w, h, hot === id); });
    const lamps = (y, on, off, w = 26, h = 11) => { for (let i = 0; i < 10; i++) { g.fillStyle = i < level * 10 - 0.01 ? on : off; g.beginPath(); g.roundRect(W / 2 - 5 * (w + 7) + i * (w + 7), y, w, h, 3); g.fill(); } };
    const PAINT = {
      jukebox(t) { // lit glass with title cards, and a row of chrome push buttons
        g.fillStyle = fade(0, 0, 0, H, '#fff3cf', '#ffd98a', '#f0a648'); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 36; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(180,70,10,.06)'; g.fillRect(i * W / 36, 0, W / 36, H); }
        const list = songs(), at = Math.max(0, list.findIndex((s) => s.id === song)); // a few titles from the shelf, on paper strips
        for (let i = 0; i < 6; i++) { const s = list.length ? list[(at + i + (i ? 0 : 0)) % list.length] : null, x = 22 + (i % 2) * 340, y = 172 + (i >> 1) * 40; if (i >= list.length && i) break; block(x, y, 328, 34, 4, '#fbf6e8', 'rgba(110,40,10,.45)', 1.5); g.fillStyle = i === 0 && song ? '#c0202a' : '#d98a8e'; g.fillRect(x + 2, y + 2, 34, 30); g.textAlign = 'center'; line('ABCDEF'[i], x + 19, y + 18, 28, '700 20px Georgia, serif', '#fff8ea'); g.textAlign = 'left'; line(s?.name ?? '', x + 46, y + 18, 272, '600 19px "American Typewriter", "Courier New", monospace', '#3a2018'); }
        block(22, 18, W - 44, 140, 12, fade(0, 18, 0, 158, '#8c1620', '#5a0a10'), '#f4dba0', 4); block(31, 27, W - 62, 122, 7, null, 'rgba(244,219,160,.5)', 1.5); g.textAlign = 'center';
        line(t.top.toUpperCase(), W / 2, 48, W - 90, '600 19px Georgia, serif', '#f1c874'); line(t.name, W / 2, 88, W - 90, '600 44px Georgia, serif', '#fff1cf', 'rgba(0,0,0,.5)'); line(t.by || 'Choose from the toolkit', W / 2, 129, W - 90, 'italic 23px Georgia, serif', '#f4d9a4');
        keys(24, 306, 101, 88, 12, (id, x, y, w, h, on) => { block(x + 1, y + 4, w, h, 18, 'rgba(70,25,5,.45)'); block(x, y, w, h, 18, on ? fade(0, y, 0, y + h, '#ffe6b8', '#e0a33e', '#fff0cc') : fade(0, y, 0, y + h, '#ffffff', '#b9bcc2', '#8b8f96', '#e8eaee'), '#4b4d52', 2); block(x + 8, y + 8, w - 16, h - 16, 12, fade(0, y + 8, 0, y + h - 8, '#c3242e', '#7a0f17'), 'rgba(40,0,0,.6)', 2); icon(id, x + w / 2, y + h / 2, '#fff1d6', 0.92); });
        lamps(412, '#c0202a', 'rgba(120,40,10,.25)');
      },
      gramophone(t) { // an engraved brass plate with ivory buttons
        g.fillStyle = fade(0, 0, W, H, '#8d6a30', '#e9cb84', '#b68d47', '#f1d899', '#9a7437'); g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(${y % 4 ? '255,240,200' : '70,40,5'},${0.05 + 0.05 * Math.abs(Math.sin(y * 1.7))})`; g.fillRect(0, y, W, 1); }
        for (const [m, w] of [[14, 3], [22, 1.2]]) block(m, m, W - 2 * m, H - 2 * m, 14, null, 'rgba(58,32,8,.75)', w);
        for (const [x, sx] of [[52, 1], [W - 52, -1]]) for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(58,32,8,.7)'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 9; a += 0.2) g.lineTo(x + sx * (Math.cos(a) * (18 - a * 2) + i * 9), 84 + (i - 1) * 24 + Math.sin(a) * (18 - a * 2) * 0.6); g.stroke(); } // scrolls
        g.textAlign = 'center'; line(t.top, W / 2, 54, 420, 'italic 26px Georgia, serif', '#3d2208', 'rgba(255,244,205,.7)'); line(t.name, W / 2, 104, W - 220, '600 44px Georgia, serif', '#2c1704', 'rgba(255,244,205,.75)'); line(t.by || 'Choose from the toolkit', W / 2, 152, W - 160, '500 24px Georgia, serif', '#3d2208', 'rgba(255,244,205,.7)');
        keys(44, 194, 90, 112, 16.8, (id, x, y, w, h, on) => { const cx = x + w / 2, cy = y + h / 2; g.beginPath(); g.arc(cx, cy + 3, 49, 0, 7); g.fillStyle = 'rgba(50,25,0,.45)'; g.fill(); g.beginPath(); g.arc(cx, cy, 48, 0, 7); g.fillStyle = fade(0, cy - 48, 0, cy + 48, '#fff0bd', '#8a6428'); g.fill(); g.beginPath(); g.arc(cx, cy, 40, 0, 7); const k = g.createRadialGradient(cx - 12, cy - 16, 4, cx, cy, 42); k.addColorStop(0, on ? '#fff' : '#fffaf0'); k.addColorStop(1, on ? '#ffcf8a' : '#d9c7a0'); g.fillStyle = k; g.fill(); g.strokeStyle = 'rgba(60,30,5,.6)'; g.lineWidth = 2; g.stroke(); icon(id, cx, cy, '#5a0f14', 0.86); });
        lamps(332, '#5a0f14', 'rgba(60,30,5,.28)');
      },
      wireless(t, f) { // a lit tuning dial over a row of piano keys
        g.fillStyle = '#2a1207'; g.fillRect(0, 0, W, H); block(10, 10, W - 20, 214, 10, fade(0, 10, 0, 224, '#ffe9ae', '#ffc964', '#e8973a'), '#120702', 5); const shade = g.createRadialGradient(W / 2, 120, 120, W / 2, 120, 420); shade.addColorStop(0, 'rgba(120,40,0,0)'); shade.addColorStop(1, 'rgba(90,25,0,.62)'); block(10, 10, W - 20, 214, 10, shade);
        const x0 = 46, x1 = W - 46, names = ['Athlone', 'Paris', 'London', 'Vienna', 'Luxembourg', 'Hilversum', 'Oslo']; g.strokeStyle = g.fillStyle = '#4a1a08'; g.textAlign = 'center';
        for (let i = 0; i <= 60; i++) { const x = x0 + (x1 - x0) * i / 60, big = i % 5 === 0; g.fillRect(x - (big ? 1.5 : 0.75), 178 - (big ? 0 : 0), big ? 3 : 1.5, big ? 18 : 10); } g.fillRect(x0, 176, x1 - x0, 2);
        names.forEach((s, i) => line(s, x0 + (x1 - x0) * (i + 0.5) / names.length, 208, 84, '600 15px Georgia, serif', '#5a2410'));
        line(t.top.toUpperCase(), W / 2, 40, 460, '600 19px Georgia, serif', '#8a3512'); line(t.name, W / 2, 86, W - 100, '600 46px Georgia, serif', '#3a1204'); line(t.by || 'Choose from the toolkit', W / 2, 134, W - 100, 'italic 26px Georgia, serif', '#6b2a10');
        const x = x0 + (x1 - x0) * (f && audio ? Math.min(1, audio.currentTime / f.secs) : 0); g.fillStyle = 'rgba(80,0,0,.25)'; g.fillRect(x + 2, 160, 4, 40); g.fillStyle = '#c0141c'; g.fillRect(x - 2, 158, 4, 42); // the needle creeps along as the song plays
        keys(14, 240, 106, 88, 9.6, (id, kx, y, w, h, on) => { block(kx, y + 4, w, h, 9, '#0c0502'); block(kx, y, w, h - 2, 9, on ? fade(0, y, 0, y + h, '#fff', '#ffd79a') : fade(0, y, 0, y + h, '#fffaf0', '#efe2c4', '#cdb98f'), '#1c0c04', 2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(kx + 8, y + 6, w - 16, 4); icon(id, kx + w / 2, y + h / 2 + 2, '#4a1a08', 0.9); });
        lamps(342, '#ffb648', 'rgba(255,190,90,.16)', 28, 12);
      },
    };
    const spot = (uv) => { const x = uv.x * W, y = (1 - uv.y) * H; return spots.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)?.id ?? null; };
    return {
      material: new THREE.MeshBasicMaterial({ map, toneMapped: false }), spot, point(uv) { hot = uv ? spot(uv) : null; },
      draw() {
        const f = songOf(song), n = songs().length, at = f && audio ? Math.floor(audio.currentTime) : 0, key = [song, wanted, at, n, level, hot, note].join(); if (key === drawn) return false; drawn = key; spots = [];
        g.textBaseline = 'middle'; PAINT[style](says(f, n), f); map.needsUpdate = true; return true;
      },
    };
  }
  const face = (style) => (faces[style] ??= ((f) => { f.draw(); return f; })(makeFace(style)));
  const api = {
    prepare, play, pause, changed: null, starting: null, out: null, get song() { return song; }, get playing() { return wanted; }, get level() { return level; }, get lead() { return lead; },
    material: (style) => face(style).material, draw: (style) => face(style).draw(),
    point(uv, style) { for (const [k, f] of Object.entries(faces)) f.point(uv && (!style || k === style) ? uv : null); },
    press(uv, style = Object.keys(faces)[0]) { const id = uv ? face(style).spot(uv) : 'play'; if (id && songs().length) { lead = style; ACTS[id](); api.changed?.(); } },
    hush() { if (gain) gain.gain.setTargetAtTime(0, speaker.ctx.currentTime, 0.12); }, // fades as you walk away
    gone(id) { if (song !== id) return; pause(); song = null; if (audio) { audio.removeAttribute('src'); audio.load(); } },
    at(p) { if (!pan) return; if (pan.positionX) { pan.positionX.value = p.x; pan.positionY.value = 1.2; pan.positionZ.value = p.z; } else pan.setPosition(p.x, 1.2, p.z); },
  };
  return api;
}
// A record with its own coloured label, to stand for a song in the toolkit.
const discs = new Map();
export function disc(f) {
  if (discs.has(f.id)) return discs.get(f.id); const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); let n = 0; for (const ch of f.name) n = (n * 31 + ch.charCodeAt(0)) % 360;
  g.fillStyle = '#171414'; g.beginPath(); g.arc(48, 48, 45, 0, 7); g.fill(); g.strokeStyle = '#3a3433'; g.lineWidth = 1; for (const r of [40, 35, 30, 25]) { g.beginPath(); g.arc(48, 48, r, 0, 7); g.stroke(); } g.fillStyle = `hsl(${n} 60% 48%)`; g.beginPath(); g.arc(48, 48, 18, 0, 7); g.fill(); g.fillStyle = '#f4efe3'; g.beginPath(); g.arc(48, 48, 3.5, 0, 7); g.fill(); discs.set(f.id, c); return c;
}
