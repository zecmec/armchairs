// Opens the room, first making sure that this browser has the newest files.
// Browsers keep copies of files for a while. "no-cache" means: ask the website whether
// each copy is still current, and download it again only if it has changed.
// The version number lives in index.html. Raise it with every update.
const FILES = ['./', 'main.js', 'tv.js', 'cinema.js', 'films.js', 'hands.js', 'people.js', 'dressing.js', 'deco.js', 'rooms.js', 'covers.js', 'surroundings.js', 'halls.js', 'looks.js', 'palette.js', 'forge.js', 'items.js', 'builder.js', 'toolkit.js', 'panes.js', 'settings.js', 'files.js', 'pictures.js', 'jukebox.js', 'stock.js', 'places.js', 'models.js', 'catalogue.json', 'styles.json', 'chair.js', 'room.js', 'broadcast.js', 'style.css'];
const page = document.documentElement;

async function refresh() {
  const [home] = await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(f);
    return r.text();
  }));
  return home.match(/data-version="([^"]+)"/)?.[1];
}

let newest;
try { // if the check fails or is slow, open with the files at hand
  newest = await Promise.race([refresh(), new Promise((done) => setTimeout(done, 6000))]);
} catch { /* offline, or the website is busy */ }

const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
if (newest && newest !== page.dataset.version && !reloaded) location.reload(); // the page itself was an old copy
else {
  document.getElementById('version').textContent = `Version ${page.dataset.version}`;
  await import('./main.js');
}
