// Lets floating panes be picked up with a controller, carried about and thrown, always turning to face you.
import * as THREE from './lib/three.module.js';

export function makePanes() {
  const inverse = new THREE.Matrix4(), line = new THREE.Ray(), flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), goal = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), was = new THREE.Vector3();
  let held = null; const speed = new Map();
  function face(mesh, eyes) { mesh.rotation.set(0, Math.atan2(eyes.x - mesh.position.x, eyes.z - mesh.position.z), 0); mesh.updateMatrixWorld(true); }
  function keepNear(p, eyes) { // never lost: within reach of the beam, and off the floor
    const dx = p.x - eyes.x, dz = p.z - eyes.z, d = Math.hypot(dx, dz) || 0.01, far = Math.min(4, Math.max(0.7, d));
    p.x = eyes.x + dx / d * far; p.z = eyes.z + dz / d * far; p.y = Math.min(2.7, Math.max(0.6, p.y)); return far !== d;
  }
  return {
    look(mesh, ray) { // where a straight line meets a pane, in the pane's own measurements
      if (!mesh.visible) return null; line.copy(ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert()); const { width, height } = mesh.geometry.parameters;
      return line.origin.z > 0 && line.intersectPlane(flat, hit) && Math.abs(hit.x) < width / 2 && Math.abs(hit.y) < height / 2 ? hit.clone() : null;
    },
    grab(mesh, ray) { const spot = this.look(mesh, ray); if (!spot) return false; speed.delete(mesh); held = { mesh, spot, far: spot.clone().applyMatrix4(mesh.matrixWorld).distanceTo(ray.origin), v: new THREE.Vector3() }; return true; },
    carry(ray, push, eyes, dt) { // push: the thumbstick, to send it further off or bring it closer
      if (!held || !dt) return; const { mesh, spot, v } = held; held.far = Math.min(4, Math.max(0.5, held.far - push * dt * 2)); was.copy(mesh.position);
      goal.copy(spot).applyAxisAngle(UP, mesh.rotation.y).negate().addScaledVector(ray.direction, held.far).add(ray.origin);
      mesh.position.lerp(goal, 1 - Math.exp(-dt * 22)); keepNear(mesh.position, eyes); face(mesh, eyes);
      v.lerp(was.subVectors(mesh.position, was).divideScalar(dt), 1 - Math.exp(-dt * 14));
    },
    release() { if (held && held.v.length() > 0.9) speed.set(held.mesh, held.v.clampLength(0, 6)); held = null; },
    tick(eyes, dt) { for (const [mesh, v] of speed) { mesh.position.addScaledVector(v, dt); v.multiplyScalar(Math.exp(-dt * 5)); if (keepNear(mesh.position, eyes)) v.multiplyScalar(0.7); face(mesh, eyes); if (v.length() < 0.05 || !mesh.visible) speed.delete(mesh); } },
    get holding() { return held?.mesh ?? null; },
  };
}

// The same for the toolkit panel on the page: drag it by any empty part. Phones keep it docked at the bottom.
export function dragPanel(root, moved) {
  let hold = null, x = 0, y = 0, vx = 0, vy = 0, going = 0;
  const put = () => { const r = root.getBoundingClientRect(), left = r.left - x, top = r.top - y; x = Math.min(innerWidth - 8 - r.width - left, Math.max(8 - left, x)); y = Math.min(innerHeight - 60 - top, Math.max(-top, y)); root.style.translate = `${x}px ${y}px`; };
  const home = () => { cancelAnimationFrame(going); x = y = vx = vy = 0; root.style.translate = ''; moved(false); };
  root.addEventListener('pointerdown', (e) => {
    if (e.button || innerWidth <= 700 || e.target.closest('button, input') || (e.target.classList.contains('tiles') && e.offsetX > e.target.clientWidth)) return;
    cancelAnimationFrame(going); hold = { x: e.clientX, y: e.clientY, t: performance.now() }; vx = vy = 0; root.setPointerCapture(e.pointerId); root.classList.add('held'); e.preventDefault();
  });
  root.addEventListener('pointermove', (e) => { if (!hold) return; const now = performance.now(), dt = Math.max(4, now - hold.t), dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!dx && !dy) return; x += dx; y += dy; vx += (dx / dt - vx) * 0.4; vy += (dy / dt - vy) * 0.4; hold.x = e.clientX; hold.y = e.clientY; hold.t = now; put(); moved(true); });
  const drop = () => {
    if (!hold) return; if (performance.now() - hold.t > 90) vx = vy = 0; hold = null; root.classList.remove('held'); let last = performance.now();
    const slide = (now) => { const dt = Math.min(40, now - last); last = now; x += vx * dt; y += vy * dt; put(); const k = Math.exp(-dt * 0.006); vx *= k; vy *= k; if (Math.hypot(vx, vy) > 0.02) going = requestAnimationFrame(slide); }; if (Math.hypot(vx, vy) > 0.3) going = requestAnimationFrame(slide);
  };
  root.addEventListener('pointerup', drop); root.addEventListener('pointercancel', drop); addEventListener('resize', () => { if (innerWidth <= 700 && (x || y)) home(); });
}
