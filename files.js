// Your own photos, songs and films. They are kept by this browser, on this device, and are never sent anywhere.
const NAME = 'unimatrix-files', MB = 1048576;
export const LIMITS = { photo: { most: 200, size: 60 * MB, word: 'photo' }, song: { most: 200, size: 200 * MB, word: 'song' }, film: { most: 9, size: 2048 * MB, word: 'film' } };
export const ACCEPT = { photo: 'image/*', song: 'audio/*,.mp3,.m4a,.wav,.ogg,.flac', film: 'video/*' };
const all = [], links = new Map(); let base = null, opening = null, kept = true;

const ask = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
function open() {
  return opening ??= (async () => {
    try {
      const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' }); base = await ask(r);
      for (const f of await ask(base.transaction('files').objectStore('files').getAll())) if (LIMITS[f.kind] && f.blob instanceof Blob) all.push({ ...f, picture: await toCanvas(f.thumb).catch(() => null) });
      all.sort((a, b) => a.when - b.when);
    } catch { kept = false; } // a private window: files last until the page is closed
  })();
}
async function keep(f) {
  const { picture, ...plain } = f; if (!base) return;
  await new Promise((yes, no) => { const t = base.transaction('files', 'readwrite'); t.objectStore('files').put(plain); t.oncomplete = yes; t.onerror = t.onabort = () => no(t.error); });
}
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
async function toCanvas(blob) { const b = await createImageBitmap(blob), c = canvas(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); b.close(); return c; }
const toBlob = (c, q) => new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error('picture'))), 'image/jpeg', q));
function smaller(src, w, h, most) { const k = Math.min(1, most / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c; }

const wait = (e, name, ms = 20000) => new Promise((yes, no) => { const t = setTimeout(() => no(new Error('slow')), ms); e.addEventListener(name, () => { clearTimeout(t); yes(); }, { once: true }); e.addEventListener('error', () => { clearTimeout(t); no(new Error('cannot play')); }, { once: true }); });
const READ = {
  // A photo is copied at a sensible size. The copy leaves behind hidden details such as where it was taken.
  async photo(file) { const b = await createImageBitmap(file), c = smaller(b, b.width, b.height, 1600), t = smaller(b, b.width, b.height, 160); b.close(); return { blob: await toBlob(c, 0.88), thumb: await toBlob(t, 0.8), shape: c.width / c.height }; },
  async song(file) { const a = document.createElement('audio'), url = URL.createObjectURL(file); try { a.preload = 'metadata'; const ok = wait(a, 'loadedmetadata'); a.src = url; await ok; return { blob: file, secs: Number.isFinite(a.duration) ? a.duration : 0 }; } finally { a.removeAttribute('src'); URL.revokeObjectURL(url); } },
  async film(file) {
    const v = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto';
    try {
      const ok = wait(v, 'loadeddata'); v.src = url; await ok; if (!v.videoWidth) throw new Error('no picture');
      const secs = Number.isFinite(v.duration) ? v.duration : 0; try { const there = wait(v, 'seeked', 6000); v.currentTime = Math.min(20, secs * 0.15); await there; } catch { /* the first picture will do */ }
      return { blob: file, secs, thumb: await toBlob(smaller(v, v.videoWidth, v.videoHeight, 480), 0.8) };
    } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
  },
};
const title = (s) => s.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_<>]+/g, ' ').trim().slice(0, 60) || 'Untitled';

export const files = {
  open, list: (kind) => all.filter((f) => f.kind === kind), find: (id) => all.find((f) => f.id === id) ?? null, get kept() { return kept; },
  link(id) { if (!links.has(id)) { const f = files.find(id); if (!f) return ''; links.set(id, URL.createObjectURL(f.blob)); } return links.get(id); },
  // Returns what was added, and a sentence about anything that was not.
  async add(kind, chosen, progress) {
    await open(); navigator.storage?.persist?.().catch(() => {}); const limit = LIMITS[kind], added = [], bad = []; let note = '', n = 0;
    for (const file of chosen) {
      progress?.(++n, chosen.length);
      if (files.list(kind).length >= limit.most) { note = `You can keep up to ${limit.most} ${limit.word}s. Delete one to make space.`; break; }
      if (file.size > limit.size) { note = `“${title(file.name)}” is too big. The most is ${limit.size / MB} MB.`; continue; }
      let f; try { f = { id: `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, kind, name: title(file.name), when: Date.now() + n / 1000, ...(await READ[kind](file)) }; } catch { bad.push(title(file.name)); continue; }
      f.picture = f.thumb ? await toCanvas(f.thumb).catch(() => null) : null;
      try { await keep(f); } catch { note = 'There is not enough space left in this browser to keep that.'; break; }
      all.push(f); added.push(f);
    }
    if (bad.length) note = `This browser cannot open ${bad.length === 1 ? `“${bad[0]}”` : `${bad.length} of those files`}. ${{ photo: 'JPEG and PNG work', song: 'MP3 and M4A work', film: 'MP4 works' }[kind]} best.`;
    if (!kept && added.length && !note) note = 'This browser will not keep files, so they will be gone when you close the page.';
    return { added, note };
  },
  async remove(id) { const i = all.findIndex((f) => f.id === id); if (i < 0) return; all.splice(i, 1); if (links.has(id)) { URL.revokeObjectURL(links.get(id)); links.delete(id); } if (base) await ask(base.transaction('files', 'readwrite').objectStore('files').delete(id)); },
};
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
