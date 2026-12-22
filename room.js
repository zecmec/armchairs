// The endless white space, the lamp, and the soft shadows on the floor.
import * as THREE from './lib/three.module.js';
import { lampsAt, lampPower, NEAR } from './palette.js';

export const LAMP = new THREE.Vector3(-0.35, 1, 0.62).normalize();

// A handful of directions spread over the lamp's soft, wide face.
export function lampDirections(n, size = 0.34) {
  const side = new THREE.Vector3(0, 1, 0).cross(LAMP).normalize(), up = LAMP.clone().cross(side);
  return Array.from({ length: n }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / n) * size, a = i * 2.399963;
    return LAMP.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
  });
}

const HORIZON = 'vec3(0.885, 0.880, 0.868)';
const DITHER = `float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += n / 255.0;`;
const AREA = 11; // metres of floor covered by the shadow picture

export function buildRoom(scene, shadow) {
  // dark: how far the room has dimmed. glow: the light from the cinema screen. shade: how strong the shadows are.
  const dark = { value: 0 }, shade = { value: 1 }, glow = { value: new THREE.Color(0, 0, 0) }, screen = { value: new THREE.Vector3(4, -7, 0) };
  // For people's own rooms. tint: the colour of the daylight. laid: whether there is a floor covering, and ground: its picture.
  const tint = { value: new THREE.Color(1, 1, 1) }, laid = { value: 0 }, walled = { value: 0 }, tile = { value: 1 }, blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const ground = { value: blank };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { dark, tint },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float dark; uniform vec3 tint; varying vec3 d; void main() {
      vec3 c = mix(${HORIZON}, vec3(0.985), smoothstep(0.0, 0.75, normalize(d).y)) * mix(1.0, 0.007, dark) * tint;
      ${DITHER} }`,
  }));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(190, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { shadow: { value: shadow }, dark, shade, glow, screen, tint, laid, walled, tile, ground, placed: lampsAt, lampPower },
    vertexShader: 'varying vec2 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D shadow, ground; uniform float dark, shade, laid, walled, tile; uniform vec3 glow, screen, tint; varying vec2 w; ${NEAR} void main() {
      float r = length(w);
      vec3 c = mix(vec3(0.955, 0.952, 0.945), ${HORIZON}, smoothstep(0.5, 13.0, r));
      vec3 cloth = texture2D(ground, w / tile).rgb;
      c = mix(c, cloth, laid * max(walled, 1.0 - smoothstep(4.6, 7.0, r)));
      float light = texture2D(shadow, w / ${AREA.toFixed(1)} + 0.5).r;
      light = mix(1.0, light, shade); light = mix(light, 1.0, smoothstep(${(AREA * 0.36).toFixed(2)}, ${(AREA * 0.49).toFixed(2)}, r));
      c *= mix(vec3(0.10, 0.078, 0.074), vec3(1.0), light) * mix(1.0, 0.007, dark) * (tint + nearLamps(vec3(w.x, 0.0, w.y), vec3(0.0, 1.0, 0.0)) * mix(0.5, 1.0, light));
      vec2 away = vec2(max(abs(w.x) - screen.x, 0.0), w.y - screen.y);
      c += glow * light * dark * 0.34 / (1.0 + 0.11 * dot(away, away)) * smoothstep(-0.2, 1.2, away.y);
      ${DITHER} }`,
  }));
  for (const m of [sky, floor]) { m.frustumCulled = false; scene.add(m); }
  floor.renderOrder = 1; sky.renderOrder = 2; // chairs first, so hidden pixels are skipped
  // Both follow the visitor, so there is never an edge to reach.
  const follow = (x, z) => { sky.position.set(x, 0, z); floor.position.set(x, 0, z); };
  follow.shadow = (picture) => { floor.material.uniforms.shadow.value = picture; };
  follow.show = (yes) => { sky.visible = floor.visible = yes; }; // the Wood between the Worlds has walls and a floor of its own
  Object.assign(follow, { dark, shade, glow, floor: { tint, laid, walled, tile, ground } });
  return follow;
}

// Flattens the chairs onto the floor from hundreds of light directions and averages
// the result: true soft shadows, painted once into a picture.
export function paintShadows(renderer, meshes) { const p = shadowPainter(renderer, meshes); while (!p.step(1000)); return p.picture; }
// The same, a little at a time, so that nothing stutters. step(n) does n directions and says whether it has finished.
export function shadowPainter(renderer, meshes) {
  const SIZE = 1024, plain = { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const one = new THREE.WebGLRenderTarget(SIZE, SIZE, plain);
  const sum = new THREE.WebGLRenderTarget(SIZE, SIZE, { ...plain, type: THREE.HalfFloatType });
  const soft = new THREE.WebGLRenderTarget(SIZE, SIZE, { ...plain, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const cam = new THREE.Camera(), casters = new THREE.Scene(), quadScene = new THREE.Scene();

  const flat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { l: { value: new THREE.Vector3() } },
    vertexShader: `uniform vec3 l; void main() { vec4 p = modelMatrix * vec4(position, 1.0);
      gl_Position = vec4((p.xz - l.xz / l.y * p.y) / ${(AREA / 2).toFixed(2)}, 0.0, 1.0); }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
  });
  for (const m of meshes) {
    const c = new THREE.Mesh(m.geometry, flat);
    c.matrixAutoUpdate = false; m.updateWorldMatrix(true, false); c.matrix.copy(m.matrixWorld);
    c.frustumCulled = false; casters.add(c);
  }
  const vs = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const add = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: one.texture }, w: { value: 0 } },
    vertexShader: vs, fragmentShader: 'uniform sampler2D t; uniform float w; varying vec2 v; void main() { gl_FragColor = texture2D(t, v) * w; }',
  });
  const finish = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { t: { value: sum.texture } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D t; varying vec2 v; void main() {
      float s = 0.0, k = 0.0;
      for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
        float g = exp(-float(x * x + y * y) / 5.0);
        s += g * texture2D(t, v + vec2(x, y) * 1.3 / ${SIZE}.0).r; k += g; }
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(vec3(1.0 - s / k + n / 255.0), 1.0); }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), add);
  quad.frustumCulled = false; quadScene.add(quad);

  const lights = lampDirections(72).map((d) => [d, 0.4 / 72]);
  for (let i = 0; i < 240; i++) { // light arriving from the whole white sky
    const r = Math.sqrt((i + 0.5) / 240) * 0.985, a = i * 2.399963;
    lights.push([new THREE.Vector3(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r), 0.6 / 240]);
  }

  let next = 0; const old = new THREE.Color();
  return { picture: soft.texture, free: () => soft.dispose(), stop() { if (next <= lights.length) { next = Infinity; one.dispose(); sum.dispose(); soft.dispose(); } }, step(count) {
  if (next > lights.length) return true;
  const oldAuto = renderer.autoClear, target = renderer.getRenderTarget(), vr = renderer.xr.enabled, clear = renderer.getClearAlpha(); renderer.getClearColor(old);
  renderer.xr.enabled = false; renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);
  if (!next) { renderer.setRenderTarget(sum); renderer.clear(); }
  const some = lights.slice(next, next + count); next += count;
  for (const [dir, w] of some) {
    flat.uniforms.l.value.copy(dir); add.uniforms.w.value = w;
    renderer.setRenderTarget(one); renderer.clear(); renderer.render(casters, cam);
    renderer.setRenderTarget(sum); renderer.render(quadScene, cam);
  }
  const over = next >= lights.length;
  if (over) { quad.material = finish; renderer.setRenderTarget(soft); renderer.render(quadScene, cam); next = Infinity; }
  renderer.setRenderTarget(target); renderer.setClearColor(old, clear);
  renderer.autoClear = oldAuto; renderer.xr.enabled = vr;
  if (over) { one.dispose(); sum.dispose(); flat.dispose(); add.dispose(); finish.dispose(); quad.geometry.dispose(); }
  return over;
  } };
}

// A little photo studio that only the leather "sees", to give it a gentle sheen.
export function studioReflections(renderer) {
  const s = new THREE.Scene(), glow = (v, side) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), glow(0.5, THREE.BackSide)));
  const panel = (w, h, v, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(v, THREE.DoubleSide));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(12, 8, 4.5, -3, 9, 5);
  panel(4, 9, 2.6, 11, 4, -3);
  panel(4, 9, 2.2, -11, 4, -5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19, 24).rotateX(-Math.PI / 2), glow(0.42, THREE.DoubleSide));
  ground.position.y = -3; s.add(ground);
  const gen = new THREE.PMREMGenerator(renderer), tex = gen.fromScene(s, 0.03).texture;
  gen.dispose();
  return tex;
}
