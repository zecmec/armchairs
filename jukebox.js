// The jukebox plays songs kept on this device. Every jukebox in a room shows, and plays, the same thing.
import * as THREE from './lib/three.module.js';
import { files, clock } from './files.js';
import { SONGS, stockSong } from './stock.js';

const W = 660, H = 400;
const songOf = (id) => files.find(id) ?? stockSong(id), linkTo = (f) => f.file ?? files.link(f.id);
// evening: the list of songs for the gramophone in the dressing room, which has a face of its own
export function makeJukebox(speaker, evening) {
  const paper = document.createElement('canvas'); paper.width = W; paper.height = H; const g = paper.getContext('2d');
  const map = new THREE.CanvasTexture(paper); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  let audio = null, gain = null, pan = null, song = null, wanted = false, level = evening ? 0.5 : 0.6, hot = null, drawn = '', spots = [], note = '';
  const songs = () => { if (evening) return evening; const now = stockSong(song), own = files.list('song'); return now ? SONGS.filter((s) => s.shelf === now.shelf) : own.length ? own : SONGS.filter((s) => s.shelf === 'classical'); };
  // Old records are noisier and some pianists quieter, so each song is brought to about the same loudness.
  const loud = () => { const b = songOf(song)?.boost ?? 1; return Math.min(1.6 * level * level * b, b * 1.1); };
  const setLoud = (t = 0.05) => { if (gain) { const now = speaker.ctx.currentTime; gain.gain.cancelScheduledValues(now); gain.gain.setTargetAtTime(loud(), now, t); } else if (audio) audio.volume = level; };
  function prepare() { // called from a click, which browsers insist on before playing sound
    speaker.ready(); if (audio) return; audio = document.createElement('audio'); audio.preload = 'auto';
    audio.onended = () => step(1); audio.onerror = () => { if (song) { note = 'That song could not be played.'; wanted = false; api.changed?.(); } };
    const ctx = speaker.ctx; if (!ctx) return;
    gain = ctx.createGain(); pan = ctx.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 2.2; pan.rolloffFactor = 0.7;
    ctx.createMediaElementSource(audio).connect(gain); gain.connect(pan); pan.connect(ctx.destination);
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
  function draw() {
    const f = songOf(song), n = songs().length, at = f && audio ? Math.floor(audio.currentTime) : 0, key = [song, wanted, at, n, level, hot, note].join(); if (key === drawn) return false; drawn = key; spots = [];
    const k = g.createLinearGradient(0, 0, 0, H); k.addColorStop(0, '#ffe9b8'); k.addColorStop(1, '#f2b866'); g.fillStyle = k; g.fillRect(0, 0, W, H); g.strokeStyle = '#7a1a1e'; g.lineWidth = 10; g.strokeRect(9, 9, W - 18, H - 18);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const line = (s, y, font, c = '#4e0d0f') => { g.font = font; g.fillStyle = c; g.fillText(s, W / 2, y, W - 70); };
    if (!n) { line('No songs yet', 140, '600 58px Georgia, serif'); line('Open the toolkit and choose this', 230, '500 32px system-ui, sans-serif'); line('jukebox to add your own.', 275, '500 32px system-ui, sans-serif'); }
    else {
      line(note || (wanted ? 'Now playing' : f ? 'Paused' : 'Ready to play'), 52, '500 28px system-ui, sans-serif', '#7a4a20'); let s = f?.name ?? `${n} ${n === 1 ? 'song' : 'songs'}`; if (s.length > 34) s = s.slice(0, 33) + '…'; line(s, 112, '600 46px Georgia, serif');
      if (f) line(`${f.by ? f.by + '  ·  ' : ''}${clock(at)} of ${clock(f.secs)}`, 166, '500 26px system-ui, sans-serif', '#7a4a20');
      const keys = evening ? ['quieter', 'back', 'again', 'play', 'next', 'louder'] : ['quieter', 'back', 'play', 'next', 'louder']; keys.forEach((id, i) => { const w = evening ? 90 : 108, x = 40 + i * (evening ? 98 : 117), y = 205; spots.push({ id, x, y, w, h: 110 }); g.beginPath(); g.roundRect(x, y, w, 110, 16); g.fillStyle = hot === id ? '#b3262e' : '#7a1a1e'; g.fill(); g.fillStyle = '#ffe9b8'; g.strokeStyle = '#ffe9b8'; const cx = x + w / 2, cy = y + 55, tri = (x, d) => { g.beginPath(); g.moveTo(x - 13 * d, cy - 22); g.lineTo(x + 17 * d, cy); g.lineTo(x - 13 * d, cy + 22); g.fill(); };
        if (id === 'again') { g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 19, -0.9, 4.2); g.stroke(); g.beginPath(); g.moveTo(cx + 2, cy - 24); g.lineTo(cx + 26, cy - 25); g.lineTo(cx + 18, cy - 3); g.fill(); } else if (id === 'play' && wanted && evening) g.fillRect(cx - 18, cy - 18, 36, 36); else if (id === 'play' && wanted) { g.fillRect(cx - 19, cy - 24, 13, 48); g.fillRect(cx + 6, cy - 24, 13, 48); } else if (id === 'play') tri(cx, 1.3); else if (id === 'next') { tri(cx - 6, 1); g.fillRect(cx + 14, cy - 22, 7, 44); } else if (id === 'back') { tri(cx + 6, -1); g.fillRect(cx - 21, cy - 22, 7, 44); } else { g.fillRect(cx - 20, cy - 4, 40, 8); if (id === 'louder') g.fillRect(cx - 4, cy - 20, 8, 40); } });
      for (let i = 0; i < 10; i++) { g.fillStyle = i < level * 10 - 0.01 ? '#7a1a1e' : 'rgba(122,26,30,.22)'; g.fillRect(W / 2 - 145 + i * 29, 346, 21, 14); }
    }
    map.needsUpdate = true; return true;
  }
  const spot = (uv) => { const x = uv.x * W, y = (1 - uv.y) * H; return spots.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)?.id ?? null; };
  const api = {
    material, prepare, play, pause, draw, changed: null, starting: null, get song() { return song; }, get playing() { return wanted; },
    size: [0.66, 0.4],
    point(uv) { hot = uv ? spot(uv) : null; }, press(uv) { const id = uv ? spot(uv) : 'play'; if (id && songs().length) { ACTS[id](); api.changed?.(); } },
    hush() { if (gain) gain.gain.setTargetAtTime(0, speaker.ctx.currentTime, 0.12); }, // fades as you walk away
    gone(id) { if (song !== id) return; pause(); song = null; if (audio) { audio.removeAttribute('src'); audio.load(); } },
    at(p) { if (!pan) return; if (pan.positionX) { pan.positionX.value = p.x; pan.positionY.value = 1; pan.positionZ.value = p.z; } else pan.setPosition(p.x, 1, p.z); },
  };
  draw(); return api;
}
// A record with its own coloured label, to stand for a song in the toolkit.
const discs = new Map();
export function disc(f) {
  if (discs.has(f.id)) return discs.get(f.id); const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); let n = 0; for (const ch of f.name) n = (n * 31 + ch.charCodeAt(0)) % 360;
  g.fillStyle = '#171414'; g.beginPath(); g.arc(48, 48, 45, 0, 7); g.fill(); g.strokeStyle = '#3a3433'; g.lineWidth = 1; for (const r of [40, 35, 30, 25]) { g.beginPath(); g.arc(48, 48, r, 0, 7); g.stroke(); } g.fillStyle = `hsl(${n} 60% 48%)`; g.beginPath(); g.arc(48, 48, 18, 0, 7); g.fill(); g.fillStyle = '#f4efe3'; g.beginPath(); g.arc(48, 48, 3.5, 0, 7); g.fill(); discs.set(f.id, c); return c;
}
