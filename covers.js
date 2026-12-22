// The leathers and hides that seats can wear. To add one, add a line here.
// dye: the colour of the leather. worn: the paler colour where it has rubbed thin.
// hide: which pattern of hair it has. coat: the tint of the pale hair.
import * as THREE from './lib/three.module.js';
import { zebraStripes, hideHair } from './chair.js';

const tintFor = (hex) => { const c = new THREE.Color(hex); return [c.r / 0.60, c.g / 0.52, c.b / 0.41]; }; // evens out the warm colour of the hair
export const COVERS = {
  red: { name: 'Red leather', dye: '#4e0d0f', worn: [0.30, 0.085, 0.05], show: '#6a1518' },
  tan: { name: 'Tan leather', dye: '#7a3f1a', worn: [0.50, 0.27, 0.13], show: '#94552a' },
  black: { name: 'Black leather', dye: '#141212', worn: [0.10, 0.085, 0.075], show: '#262222' },
  green: { name: 'Club green leather', dye: '#0f3322', worn: [0.13, 0.20, 0.11], show: '#1c4a34' },
  navy: { name: 'Navy leather', dye: '#111f40', worn: [0.12, 0.16, 0.26], show: '#1d3160' },
  cream: { name: 'Cream leather', dye: '#b59f7c', worn: [0.70, 0.60, 0.45], show: '#d8c6a4' },
  zebra: { name: 'Zebra hide', hide: 'zebra', coat: [1, 1, 1], show: 'repeating-linear-gradient(100deg,#e9dfc9 0 7px,#1c1512 7px 13px)' },
  cow: { name: 'Cow hide', hide: 'cow', coat: [1.1, 1.08, 1.05], show: 'radial-gradient(circle at 30% 35%,#1c1512 0 28%,transparent 30%),radial-gradient(circle at 75% 70%,#1c1512 0 24%,transparent 26%),#efe6d4' },
  leopard: { name: 'Leopard print', hide: 'leopard', coat: [1.02, 0.66, 0.34], show: 'radial-gradient(circle,#2a1a10 0 3px,transparent 4px) 0 0/11px 11px,#c98f4c' },
};

const SIZE = 512, METRES = 1.9; // one picture of hide covers this much
function pattern(at) {
  const data = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data[y * SIZE + x] = Math.min(185, Math.max(30, 128 + 90 * at(x / SIZE * METRES, y / SIZE * METRES)));
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const PATTERNS = {
  zebra: zebraStripes, velvet: () => pattern(() => 1.5),
  cow: () => pattern((u, v) => 4 * (0.24 + Math.sin(u * 7.3 + 1.7 * Math.sin(v * 4.1)) * Math.sin(v * 6.7 + 1.9 * Math.sin(u * 3.7 + 1)) + 0.35 * Math.sin(u * 19 + 2 * Math.sin(v * 13)) * Math.sin(v * 17))),
  leopard: () => {
    const CELL = 0.075, rnd = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5; return s - Math.floor(s); };
    return pattern((u, v) => {
      let best = 1; const ci = Math.floor(u / CELL), cj = Math.floor(v / CELL);
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const x = u - (i + 0.25 + 0.5 * rnd(i, j, 1)) * CELL, y = v - (j + 0.25 + 0.5 * rnd(i, j, 2)) * CELL, a = Math.atan2(y, x);
        const r = Math.hypot(x, y * (0.8 + 0.4 * rnd(i, j, 3))) / CELL, ring = Math.abs(r - 0.27 - 0.04 * Math.sin(3 * a + i)) - 0.085 - 0.05 * Math.sin(2 * a + 6 * rnd(i, j, 4));
        best = Math.min(best, ring);
      }
      return best * 14;
    });
  },
};
const drawn = {}, texture = (name) => { if (!drawn[name]) { const t = drawn[name] = PATTERNS[name](); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; } return drawn[name]; };
export const fur = { value: hideHair() };

// One covering that can be worn by many seats and changed at any time.
export class Cover {
  constructor(id) {
    this.zebra = { value: 0 }; this.stripes = { value: texture('zebra') }; this.dye = { value: new THREE.Color() }; this.worn = { value: new THREE.Color() }; this.coat = { value: new THREE.Color(1, 1, 1) };
    this.goalDye = new THREE.Color(); this.goalWorn = new THREE.Color(); this.id = ''; this.set(id, true);
  }
  set(id, atOnce) {
    const c = COVERS[id] ?? COVERS.red; this.id = COVERS[id] ? id : 'red'; this.goal = c.hide ? 1 : 0;
    if (c.hide) { this.stripes.value = texture(c.hide); this.coat.value.setRGB(...c.coat); }
    else { this.goalDye.set(c.dye); this.goalWorn.setRGB(...c.worn); if (atOnce || this.zebra.value > 0.99) { this.dye.value.copy(this.goalDye); this.worn.value.copy(this.goalWorn); } }
    if (atOnce) this.zebra.value = this.goal;
  }
  blend(dt) { // fades from one covering to the next; true while it is changing
    const d = this.goal - this.zebra.value, far = !this.goal && Math.abs(this.dye.value.r - this.goalDye.r) + Math.abs(this.dye.value.g - this.goalDye.g) + Math.abs(this.dye.value.b - this.goalDye.b) > 0.002;
    if (d) this.zebra.value = Math.abs(d) < 0.01 ? this.goal : this.zebra.value + Math.sign(d) * Math.min(Math.abs(d), dt * 2.2);
    if (far) { const k = 1 - Math.exp(-dt * 7); this.dye.value.lerp(this.goalDye, k); this.worn.value.lerp(this.goalWorn, k); }
    return !!d || far;
  }
}
