// Two faces for the toolkit: a panel on the page, and a floating board in VR. Both show the same buttons.
import * as THREE from './lib/three.module.js';

export function makePanel(root, builder) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const button = (b, cls) => { const e = el('button', cls); e.type = 'button'; e.dataset.id = b.id; e.disabled = !!b.off; if (b.on !== undefined) e.setAttribute('aria-pressed', b.on ? 'true' : 'false'); e.onclick = () => builder.press(b.id); return e; };
  const name = el('input'); name.maxLength = 24; name.setAttribute('aria-label', 'Name of this room'); name.onchange = () => builder.rename(name.value); name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') name.blur(); };
  const title = el('p', 'title'), tabs = el('div', 'tabs'), styles = el('select', 'styles'), help = el('p', 'help'), warn = el('p', 'warn'), tiles = el('div', 'tiles'), tools = el('div', 'tools'); help.setAttribute('role', 'status');
  styles.dataset.id = 'styles'; styles.setAttribute('aria-label', 'Time and place'); styles.onchange = () => builder.press(styles.value);
  root.append(name, title, tabs, styles, warn, help, tiles, tools);
  return () => {
    root.hidden = !builder.open; if (!builder.open) return;
    const m = builder.menu(), focus = root.contains(document.activeElement) ? document.activeElement.dataset.id : null, scroll = tiles.scrollTop;
    name.hidden = !m.named; title.hidden = m.named; title.textContent = m.title; if (document.activeElement !== name) name.value = m.title;
    help.textContent = m.help; help.hidden = !m.help; warn.textContent = m.warn; warn.hidden = !m.warn;
    tabs.replaceChildren(...m.tabs.map((b) => { const e = button(b, 'tab'); e.textContent = b.label; return e; }));
    styles.hidden = !m.styles; if (m.styles) styles.replaceChildren(...m.styles.map((b) => { const e = el('option', '', b.id === 'style:all' ? 'Every time and place' : b.label); e.value = b.id; e.selected = b.on; return e; }));
    tiles.classList.toggle('dots', m.tiles.length > 0 && m.tiles.every((b) => !b.label));
    let group; tiles.replaceChildren(...m.tiles.flatMap((b) => {
      const e = button(b, b.words ? 'tile words' : 'tile'), face = el('span', 'face'); if (b.picture) { const c = el('canvas'); c.width = b.picture.width; c.height = b.picture.height; c.getContext('2d').drawImage(b.picture, 0, 0); face.append(c); } else if (b.show) face.style.background = b.show;
      if (!b.words) e.append(face); if (b.label) e.append(el('span', '', b.label)); else e.setAttribute('aria-label', b.name);
      const head = b.group && b.group !== group ? [el('h3', '', b.group)] : []; group = b.group; return [...head, e];
    }));
    tools.replaceChildren(...m.tools.map((b) => { const e = button(b, b.id === 'close' ? 'tool main' : b.id === 'remove' || b.id === 'delete' ? 'tool danger' : 'tool'); e.textContent = b.label; return e; }));
    tiles.scrollTop = scroll; if (focus) root.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus();
  };
}

export function makeBoard(scene, builder) {
  const W = 1280, H = 960, WIDE = 1.2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, WIDE * H / W), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); mesh.visible = false; scene.add(mesh);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.008, 16), new THREE.MeshBasicMaterial({ color: 0xb3262e, toneMapped: false, depthTest: false })); dot.position.z = 0.004; dot.renderOrder = 8; dot.visible = false; mesh.add(dot);
  let spots = [], over = null, page = 0, pages = 1, lastTab = '';
  const plain = (show) => /^#/.test(show ?? '') ? show : null;
  function face(b, x, y, w, h) { // the page's patterns, drawn simply
    if (b.picture) { const s = Math.min(w, h); g.drawImage(b.picture, x + (w - s) / 2, y + (h - s) / 2, s, s); return; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const colours = (b.show ?? '#ddd').match(/#[0-9a-f]{6}|#[0-9a-f]{3}\b/gi) ?? ['#ddd'];
    if (plain(b.show)) { g.fillStyle = b.show; g.fillRect(x, y, w, h); }
    else if (/zebra/.test(b.id)) { g.fillStyle = colours[0]; g.fillRect(x, y, w, h); g.fillStyle = colours[1]; for (let i = -h; i < w; i += 26) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + 12, y); g.lineTo(x + i + 26, y + h); g.lineTo(x + i + 14, y + h); g.fill(); } }
    else if (/cow|leopard/.test(b.id)) { g.fillStyle = colours.at(-1); g.fillRect(x, y, w, h); g.fillStyle = colours[0]; const cow = /cow/.test(b.id); for (let i = 0; i < (cow ? 5 : 40); i++) { g.beginPath(); g.ellipse(x + (i * 0.7549 % 1) * w, y + (i * 0.5698 % 1) * h, cow ? 26 : 5, cow ? 17 : 5, i, 0, 7); g.fill(); } }
    else if (/marble/.test(b.id)) for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) { g.fillStyle = colours[(i + j) % 2]; g.fillRect(x + i * h / 4, y + j * h / 4, h / 4, h / 4); }
    else { g.fillStyle = colours[0]; g.fillRect(x, y, w, h * 0.62); g.fillStyle = colours[1] ?? colours[0]; g.fillRect(x, y + h * 0.62, w, h); }
    g.restore();
  }
  const line = (s, x, y, w, font, colour = '#3b2f2c', align = 'center') => { g.font = font; g.fillStyle = colour; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, w); };
  function box(b, x, y, w, h, main) { const hot = over === b.id && !b.off; g.fillStyle = b.on || main ? '#5c1216' : b.id === 'remove' || b.id === 'delete' ? '#f6cfcf' : hot ? '#f3dcdc' : '#fff'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill(); g.strokeStyle = b.off ? '#d8cfca' : '#5c1216'; g.lineWidth = hot ? 5 : 2; g.stroke(); if (!b.off) spots.push({ id: b.id, x, y, w, h }); return b.on || main ? '#fff' : b.off ? '#a89e99' : '#5c1216'; }
  function draw() {
    if (!mesh.visible) return; const m = builder.menu(), key = (m.tabs.find((b) => b.on)?.id ?? 'chosen') + (m.styles?.find((b) => b.on)?.id ?? ''); if (key !== lastTab) { page = 0; lastTab = key; }
    spots = []; g.fillStyle = '#f7f3ee'; g.fillRect(0, 0, W, H); g.strokeStyle = '#a58450'; g.lineWidth = 8; g.strokeRect(6, 6, W - 12, H - 12);
    line(m.title, 40, 46, 700, '600 36px Georgia, serif', '#4e0d0f', 'left'); line(`${m.count} of ${m.most} things`, W - 40, 46, 400, '400 28px system-ui, sans-serif', '#6b6361', 'right');
    const half = Math.ceil(m.tabs.length / 2), tw = (W - 80) / half; m.tabs.forEach((b, i) => { const x = 40 + (i % half) * tw, y = 80 + Math.floor(i / half) * 62, ink = box(b, x + 4, y, tw - 8, 56); line(b.label, x + tw / 2, y + 29, tw - 18, '600 26px system-ui, sans-serif', ink); });
    if (m.styles) { const sw = (W - 80) / m.styles.length; m.styles.forEach((b, i) => { const x = 40 + i * sw, ink = box(b, x + 3, 208, sw - 6, 44); line(b.label.replace(/^Deco |^Belle Époque |^18th-century |^Renaissance |^Georgian |^Moorish |^Edo /, ''), x + sw / 2, 231, sw - 14, '500 23px system-ui, sans-serif', ink); }); }
    if (m.warn) { line(m.warn, W / 2, 218, W - 90, '600 24px system-ui, sans-serif', '#8c1f24'); line(m.help, W / 2, 246, W - 90, '400 24px system-ui, sans-serif'); }
    else if (m.help && !m.styles) line(m.help, W / 2, 232, W - 90, '400 27px system-ui, sans-serif'); else if (m.help) line(m.help, W / 2, 272, W - 90, '400 23px system-ui, sans-serif');
    if (m.tiles[0]?.words) { // a line for each question
      const names = [...new Set(m.tiles.map((b) => b.group))]; pages = Math.ceil(names.length / 5); page = Math.min(page, pages - 1);
      names.slice(page * 5, page * 5 + 5).forEach((n, j) => { const y = 272 + j * 94, row = m.tiles.filter((b) => b.group === n), w = 860 / Math.max(3, row.length); line(n.replace(/ \(.*/, ''), 44, y + 40, 320, '600 30px Georgia, serif', '#4e0d0f', 'left'); row.forEach((b, i) => { const ink = box(b, 380 + i * w + 5, y, w - 10, 80); line(b.label, 380 + (i + 0.5) * w, y + 41, w - 26, '500 27px system-ui, sans-serif', ink); }); });
    } else {
    const cols = m.styles || m.tiles.length > 12 || m.tiles.every((b) => !b.label) ? 6 : 5, rows = 3, per = cols * rows; pages = Math.ceil(m.tiles.length / per) || 1; page = Math.min(page, pages - 1);
    const cw = (W - 80) / cols, ch = 156; m.tiles.slice(page * per, page * per + per).forEach((b, i) => { const x = 40 + (i % cols) * cw + 6, y = 290 + Math.floor(i / cols) * ch, hot = over === b.id; g.fillStyle = hot ? '#f3dcdc' : '#fff'; g.beginPath(); g.roundRect(x, y, cw - 12, ch - 10, 12); g.fill(); g.strokeStyle = b.on ? '#b3262e' : '#d8c9bd'; g.lineWidth = b.on || hot ? 6 : 2; g.stroke(); face(b, x + 12, y + 10, cw - 36, b.label ? ch - 60 : ch - 30); if (b.label) line(b.label, x + (cw - 12) / 2, y + ch - 32, cw - 24, '500 25px system-ui, sans-serif'); spots.push({ id: b.id, x, y, w: cw - 12, h: ch - 10 }); });
    }
    const tools = [...(pages > 1 ? [{ id: 'page', label: `More (${page + 1} of ${pages})` }] : []), ...m.tools], n = tools.length > 6 ? Math.ceil(tools.length / 2) : tools.length, w = (W - 80) / n, two = tools.length > 6;
    tools.forEach((b, i) => { const x = 40 + (i % n) * w + 5, y = two ? 768 + Math.floor(i / n) * 88 : 800, ink = box(b, x, y, w - 10, 78, b.id === 'close'); line(b.label, x + (w - 10) / 2, y + 40, w - 24, '600 30px system-ui, sans-serif', ink); });
    t.needsUpdate = true;
  }
  const inverse = new THREE.Matrix4(), ray = new THREE.Ray(), flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  return {
    mesh, draw,
    put(x, y, z, yaw) { const turn = yaw + 0.45; mesh.position.set(x - Math.sin(turn) * 1.25, Math.max(0.95, y - 0.2), z - Math.cos(turn) * 1.25); mesh.rotation.set(0, turn, 0); mesh.updateMatrixWorld(true); mesh.visible = true; draw(); },
    hide() { mesh.visible = false; dot.visible = false; over = null; },
    look(line) { // where a straight line meets the board, or null
      if (!mesh.visible) return null; inverse.copy(mesh.matrixWorld).invert(); ray.copy(line).applyMatrix4(inverse); const high = WIDE * H / W;
      if (ray.origin.z < 0 || !ray.intersectPlane(flat, hit) || Math.abs(hit.x) > WIDE / 2 || Math.abs(hit.y) > high / 2) return null;
      const x = (hit.x / WIDE + 0.5) * W, y = (0.5 - hit.y / high) * H, s = spots.find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
      return { id: s?.id ?? null, x: hit.x, y: hit.y, at: hit.clone().applyMatrix4(mesh.matrixWorld) };
    },
    point(p) { dot.visible = !!p; if (p) { dot.position.x = p.x; dot.position.y = p.y; } const id = p?.id ?? null; if (id !== over) { over = id; draw(); } },
    press(id) { if (id === 'page') { page++; if (page >= pages) page = 0; draw(); } else if (id) builder.press(id); },
  };
}
