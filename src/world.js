// Laddu Planet: islands, water, plants, rides. Everything is real 3D geometry.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadGLB } from './characters.js';

export const WATER_Y = -0.5, BED_Y = -1.3, EDGE = 57;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + (b - a) * rnd();
const tl = new THREE.TextureLoader();
function tex(n, rep = 1, srgb = true) {
  const t = tl.load(`assets/tex/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export const islands = [
  { x: 0, z: 0, r: 9.5, s: 1 }, { x: -17, z: -9, r: 7, s: 2 }, { x: 16, z: -13, r: 7.5, s: 3 }, { x: 17, z: 8, r: 6, s: 4 },
  { x: -15, z: 11, r: 6, s: 5 }, { x: 1, z: 20, r: 5.5, s: 6 }, { x: -1, z: -23, r: 5, s: 7 },
];
const edge = (i, a) => i.r * (1 + 0.07 * Math.sin(a * 2 + i.s) + 0.05 * Math.sin(a * 3 + i.s * 2.3) + 0.025 * Math.sin(a * 7 + i.s));
const shore = (a) => 41 + 2.2 * Math.sin(a * 3 + 1) + 1.4 * Math.sin(a * 5) + 0.6 * Math.sin(a * 11);
export const bridges = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [2, 6], [1, 6]].map(([a, b]) => {
  const A = islands[a], B = islands[b], d = new THREE.Vector2(B.x - A.x, B.z - A.z), L = d.length(); d.divideScalar(L);
  const s = edge(A, Math.atan2(d.y, d.x)) - 0.9, e = L - edge(B, Math.atan2(-d.y, -d.x)) + 0.9;
  return { x: A.x + d.x * s, z: A.z + d.y * s, dx: d.x, dz: d.y, len: e - s, w: 1.1 };
});
for (const [i, a] of [[1, Math.PI * 1.08], [3, 0.35]]) {        // out to the mainland
  const I = islands[i], dx = Math.cos(a), dz = Math.sin(a), s = edge(I, Math.atan2(dz, dx)) - 0.9; let e = s;
  while (Math.hypot(I.x + dx * e, I.z + dz * e) < shore(Math.atan2(I.z + dz * e, I.x + dx * e)) + 1) e += 0.1;
  bridges.push({ x: I.x + dx * s, z: I.z + dz * s, dx, dz, len: e - s, w: 1.1 });
}
export const colliders = [];                                     // {x,z,r}
const bump = (x, z) => 0.05 * Math.sin(x * 0.6) * Math.cos(z * 0.5) + 0.03 * Math.sin(x * 1.3 + z);

export function groundAt(x, z) {
  for (const b of bridges) { const px = x - b.x, pz = z - b.z, t = px * b.dx + pz * b.dz, o = Math.abs(-px * b.dz + pz * b.dx); if (t > 0 && t < b.len && o < b.w) return 0.1 + 0.32 * Math.sin(Math.PI * t / b.len); }
  for (const i of islands) { const dx = x - i.x, dz = z - i.z, d = Math.hypot(dx, dz), e = edge(i, Math.atan2(dz, dx)); if (d < e) return topH(d / e, x, z); }
  const R = Math.hypot(x, z), a = Math.atan2(z, x); if (R > shore(a)) return bump(x, z) * Math.min(1, R - shore(a));
  return BED_Y;
}
const topH = (k, x, z) => bump(x, z) * Math.min(1, (1 - k) * 5) - (k > 0.93 ? (k - 0.93) * 1.6 : 0);
export const onLand = (x, z, m = 0.5) => { for (const i of islands) { const d = Math.hypot(x - i.x, z - i.z); if (d < edge(i, Math.atan2(z - i.z, x - i.x)) - m) return true; } return Math.hypot(x, z) > shore(Math.atan2(z, x)) + m; };

const wind = { value: 0 };
function swaying(mat, amt, key) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = wind;
    s.vertexShader = 'uniform float uT;\nattribute float sway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wp0=(modelMatrix*vec4(position,1.)).xyz;
      #ifdef USE_INSTANCING
        wp0=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #endif
      float g=sin(uT*1.7+wp0.x*.45+wp0.z*.3)+.5*sin(uT*3.9+wp0.x*1.7+wp0.z*1.1); transformed.xz+=sway*g*${amt.toFixed(3)}; }`);
    // foliage is lit the same from both sides, otherwise back faces go black
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => key; return mat;
}

function ground(scene) {
  const grassTex = canvas(1024, 1024, (c, w, h) => {
    c.fillStyle = '#4c7a26'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = rr(30, 120); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, rnd() < 0.5 ? 'rgba(108,150,48,.16)' : 'rgba(38,78,20,.17)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } }
    for (let i = 0; i < 52000; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, l = rr(4, 13); c.strokeStyle = `hsla(${rr(76, 108)},${rr(42, 66)}%,${rr(16, 44)}%,.6)`; c.lineWidth = rr(0.7, 1.7); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  const top = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, vertexColors: true });
  const rock = new THREE.MeshStandardMaterial({ map: tex('rock_face_03_diff'), normalMap: tex('rock_face_03_nor', 1, false), roughness: 0.9, color: 0xe6cfae });
  const build = (N, M, pt) => {                                  // grass skin
    const p = [], u = [], c = [], ix = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const [x, y, z, k] = pt(i / N * Math.PI * 2, j / M); p.push(x, y, z); u.push(x / 5, z / 5); const s = k > 0.95 ? 0.78 : 1; c.push(s, s, s); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const cliff = (N, ring, R, inward) => {
    const p = [], u = [], ix = [], prof = [[1.012, 0.0], [1.02, -0.10], [0.985, -0.16], [0.97, -0.45], [0.99, -0.8], [1.03, -1.45]];
    prof.forEach(([k, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, [cx, cz, e] = ring(a), w = j > 1 ? 0.10 * Math.sin(a * 23 + j * 2) + 0.06 * Math.sin(a * 51 + j) : 0, d = inward ? e - (k - 1) * 9 - w : e * k + w; p.push(cx + Math.cos(a) * d, y - 0.10, cz + Math.sin(a) * d); u.push(a * R / 2.6, y / 2.6); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; inward ? ix.push(a, b, a + 1, b, b + 1, a + 1) : ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = m === rock; scene.add(o); };
  top.side = rock.side = THREE.DoubleSide;
  for (const i of islands) {
    add(build(90, 14, (a, t) => { const k = t, e = edge(i, a) * 1.012, x = i.x + Math.cos(a) * e * k, z = i.z + Math.sin(a) * e * k; return [x, topH(k, x, z), z, k]; }), top);
    add(cliff(120, (a) => [i.x, i.z, edge(i, a)], i.r), rock);
  }
  add(build(200, 12, (a, t) => { const e = shore(a) + t * (101 - shore(a)), x = Math.cos(a) * e, z = Math.sin(a) * e; return [x, bump(x, z) * Math.min(1, t * 60) + (t > 0.35 ? (t - 0.35) * 9 : 0), z, 0]; }), top);
  add(cliff(260, (a) => [0, 0, shore(a)], 41, true), rock);
  const bed = new THREE.Mesh(new THREE.CircleGeometry(48, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex('sand_01_diff', 14), color: 0x8fe6e0, roughness: 1 })); bed.position.y = BED_Y; scene.add(bed);
}

function grass(scene, count) {
  const g = new THREE.BufferGeometry(), h = 0.2;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, -0.009, h * 0.55, 0.018, 0.009, h * 0.55, 0.018, 0, h, 0.065], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0.15]).flat(), 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute([0, 0, 0.35, 0.35, 1], 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute([0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1.2, 1.2, 1.05], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const mat = swaying(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, vertexColors: true }), 0.03, 'grass');
  const tot = islands.reduce((a, i) => a + i.r * i.r, 0), group = new THREE.Group(), o = new THREE.Object3D(), col = new THREE.Color();
  for (const i of islands) {
    const n = Math.floor(count * i.r * i.r / tot), m = new THREE.InstancedMesh(g, mat, n); let k = 0;
    for (let q = 0; q < n * 3 && k < n; q++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * edge(i, a) * 0.985, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d;
      if (i.s === 1 && Math.abs(x) < 0.55 && Math.abs(z) < 0.9) continue;
      const patch = Math.sin(x * 0.9 + i.s) * Math.cos(z * 0.8) * 0.5 + 0.5; if (rnd() > 0.45 + patch) continue;
      o.position.set(x, topH(d / edge(i, a), x, z) - 0.01, z); o.rotation.set(0, rnd() * 6.283, 0); o.scale.set(rr(0.8, 1.3), rr(0.45, 1.05) * (0.6 + patch * 0.6), 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
      m.setColorAt(k++, col.setHSL(rr(0.21, 0.29), rr(0.55, 0.75), rr(0.24, 0.36)));
    }
    m.count = k; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
  }
  scene.add(group); return group;
}

function leafy() {                                              // broadleaf tree
  const leaf = canvas(256, 256, (c) => { for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 100, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d; c.save(); c.translate(x, y); c.rotate(rnd() * 6.283); const L = rr(17, 27); c.fillStyle = `hsl(${rr(78, 112)},${rr(45, 62)}%,${rr(20, 40)}%)`; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(0, -L * 0.55, L, 0); c.quadraticCurveTo(0, L * 0.55, -L, 0); c.fill(); c.strokeStyle = 'rgba(210,230,130,.35)'; c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke(); c.restore(); } });
  const parts = [], tr = []; const blobs = [[0, 3.6, 0, 1.45], [1.1, 3.1, 0.3, 1.05], [-1.0, 3.2, 0.5, 1.1], [0.2, 3.0, -1.1, 1.1], [0.1, 4.5, 0.1, 1.0], [-0.3, 2.9, 1.1, 0.95]];
  const o = new THREE.Object3D(), n = new THREE.Vector3();
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < 70 * br; i++) {
    n.set(rr(-1, 1), rr(-0.75, 1), rr(-1, 1)).normalize(); const q = new THREE.PlaneGeometry(0.95, 0.95); o.position.set(bx, by, bz).addScaledVector(n, br * rr(0.72, 1)); o.lookAt(o.position.clone().add(n).add(new THREE.Vector3(rr(-0.8, 0.8), rr(-0.8, 0.8), rr(-0.8, 0.8)))); o.rotateZ(rnd() * 6.28); o.updateMatrix(); q.applyMatrix4(o.matrix);
    const N = q.attributes.normal, Pn = q.attributes.position, C = []; for (let k = 0; k < 4; k++) { n.set(Pn.getX(k) * 0.8, Pn.getY(k) - 2.7, Pn.getZ(k) * 0.8).normalize(); N.setXYZ(k, n.x, n.y, n.z); const s = 0.55 + 0.5 * THREE.MathUtils.clamp((Pn.getY(k) - 2.2) / 2.6, 0, 1); C.push(s, s, s); }
    q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setAttribute('sway', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1)); parts.push(q);
  }
  const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 3); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); tr.push(g); };
  const f = new THREE.Vector3(0.05, 1.9, 0); limb(new THREE.Vector3(0, -0.2, 0), f, 0.25, 0.16); for (const [x, y, z] of blobs.slice(0, 4)) limb(f, new THREE.Vector3(x * 0.8, y, z * 0.8), 0.12, 0.05);
  return { leaves: mergeGeometries(parts), trunk: mergeGeometries(tr), leafMat: swaying(new THREE.MeshStandardMaterial({ map: leaf, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 }), 0.025, 'leaf') };
}
function palm() {
  const bend = (t) => new THREE.Vector3(0.9 * t * t, 5 * t, 0.15 * Math.sin(t * 3)), tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(bend)), 40, 0.15, 10), P = tg.attributes.position;
  for (let i = 0; i <= 40; i++) { const c = bend(i / 40), s = (1.35 - 0.55 * i / 40) * (i % 3 ? 1 : 1.13); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; P.setXYZ(k, c.x + (P.getX(k) - c.x) * s, P.getY(k), c.z + (P.getZ(k) - c.z) * s); } } tg.computeVertexNormals();
  const ft = canvas(512, 128, (c, w, h) => { for (let i = 0; i < 74; i++) { const x = 8 + i * 6.7, L = (h / 2 - 3) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + i / 80)), 0.6); for (const s of [-1, 1]) { c.strokeStyle = `hsl(${rr(80, 105)},${rr(45, 60)}%,${rr(24, 40)}%)`; c.lineWidth = 4.3; c.beginPath(); c.moveTo(x, h / 2); c.quadraticCurveTo(x + 10, h / 2 + s * L * 0.5, x + 24, h / 2 + s * L); c.stroke(); } } c.strokeStyle = '#a8a857'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w - 10, h / 2); c.stroke(); });
  const fr = [], top = bend(1);
  for (let f = 0; f < 17; f++) {
    const a = f / 17 * 6.283 * 2.02, up = f < 6 ? 0.95 : f < 12 ? 0.5 : 0.05, L = rr(2.1, 2.7), g = new THREE.PlaneGeometry(1, 1, 12, 2), p = g.attributes.position, sw = [], col = [];
    for (let k = 0; k < p.count; k++) { const t = p.getX(k) + 0.5, v = p.getY(k), x = t * L * (0.95 - 0.12 * up), y = up * t * 1.5 - 2.0 * t * t - Math.abs(v) * 0.5 * (0.3 + t); p.setXYZ(k, x, y, v * 0.95); sw.push(t * 2.5); const s = 0.7 + 0.35 * t; col.push(s, s, s); }
    g.setAttribute('sway', new THREE.Float32BufferAttribute(sw, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.rotateY(a); g.translate(top.x, top.y, top.z); { const N = g.attributes.normal, Q = g.attributes.position; for (let k = 0; k < N.count; k++) { const n = v(Q.getX(k) - top.x, 2.2, Q.getZ(k) - top.z).normalize(); N.setXYZ(k, n.x, n.y, n.z); } } fr.push(g);
  }
  return { trunk: tg, leaves: mergeGeometries(fr), leafMat: swaying(new THREE.MeshStandardMaterial({ map: ft, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.6 }), 0.035, 'palm') };
}
function plant(scene, kind, bark, spots) {
  const o = new THREE.Object3D(), A = new THREE.InstancedMesh(kind.trunk, bark, spots.length), B = new THREE.InstancedMesh(kind.leaves, kind.leafMat, spots.length), c = new THREE.Color();
  spots.forEach(([x, z, s], i) => { o.position.set(x, groundAt(x, z) - 0.05, z); o.rotation.y = rnd() * 6.283; o.scale.setScalar(s); o.updateMatrix(); A.setMatrixAt(i, o.matrix); B.setMatrixAt(i, o.matrix); B.setColorAt(i, c.setHSL(rr(0.15, 0.24), 0.3, rr(0.78, 0.95))); if (Math.hypot(x, z) < EDGE + 1) colliders.push({ x, z, r: 0.32 * s }); });
  for (const m of [A, B]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
}

const mats = new Map(), std = (color, roughness = 0.5, metalness = 0) => { const k = [color, roughness, metalness].join(); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness })); return mats.get(k); };
// Merge every plain mesh under `root` into one mesh per material: far fewer draw calls.
function bake(root, skip = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), gone = [];
  const visit = (o) => { if (skip.includes(o)) return; if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, { m: o.material, cast: o.castShadow, g: [] }); const s = o.geometry, g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = s.attributes[n]; if (!a) { g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(s.attributes.position.count * 2), 2)); continue; } const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } const c = s.attributes.position.count; g.setIndex(s.index ? Array.from(s.index.array) : Array.from({ length: c }, (_, i) => i)); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); by.get(k).g.push(g); gone.push(o); } o.children.forEach(visit); };
  root.children.forEach(visit); gone.forEach((o) => o.removeFromParent());
  for (const { m, cast, g } of by.values()) { const o = new THREE.Mesh(mergeGeometries(g), m); o.castShadow = cast; o.receiveShadow = true; root.add(o); }
}
const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const rod = (a, b, r, m, p) => { const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function buildBridges(scene, wood) {
  for (const b of bridges) {
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = Math.atan2(b.dx, b.dz); scene.add(g);
    const n = Math.round(b.len / 0.27), H = (t) => 0.32 * Math.sin(Math.PI * t), pl = new THREE.InstancedMesh(new THREE.BoxGeometry(b.w * 2, 0.07, 0.24), wood, n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; o.position.set(rr(-0.03, 0.03), 0.065 + H(t), t * b.len); o.rotation.set(-0.32 * Math.PI / b.len * Math.cos(Math.PI * t), rr(-0.02, 0.02), 0); o.updateMatrix(); pl.setMatrixAt(i, o.matrix); pl.setColorAt(i, c.setScalar(rr(0.75, 1.1))); }
    pl.castShadow = pl.receiveShadow = true; g.add(pl);
    const rope = std(0xb89a6a, 0.9);
    for (const s of [-1, 1]) { const k = Math.max(2, Math.round(b.len / 1.7)), pts = []; for (let i = 0; i <= k; i++) { const t = i / k, y = H(t); rod(v(s * b.w, y - 0.5, t * b.len), v(s * b.w, y + 0.95, t * b.len), 0.05, wood, g); pts.push(v(s * b.w, y + 0.88, t * b.len)); if (i < k) pts.push(v(s * b.w, H(t + 0.5 / k) + 0.72, (t + 0.5 / k) * b.len)); } const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 5, 0.025, 6), rope); r.castShadow = true; g.add(r); }
  }
}
function stall(scene, x, z, ry, wood) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const red = std(0xb3201c, 0.45), cream = std(0xf4e6c8, 0.6), steel = std(0xcfd4d8, 0.25, 0.9), dark = std(0x24201e, 0.6);
  box(3.2, 0.85, 1.4, red, 0, 0.78, 0, g); box(3.4, 0.07, 1.65, steel, 0, 1.24, 0.05, g); box(3.22, 0.1, 1.42, std(0xe8b23a, 0.4), 0, 0.42, 0, g);
  const sign = canvas(1024, 220, (c, w, h) => { c.fillStyle = '#f7d14a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b3201c'; c.lineWidth = 16; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#8c1420'; c.font = '900 118px Georgia'; c.textAlign = 'center'; c.fillText("AUNTY'S CHAAT", w / 2, 150); });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.62), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 })); sg.position.set(0, 0.84, 0.706); g.add(sg);
  for (const sx of [-1.5, 1.5]) for (const sz of [-0.6, 0.75]) rod(v(sx, 1.2, sz), v(sx, 2.75 - (sz > 0 ? 0.3 : 0), sz), 0.035, steel, g);
  const at = canvas(512, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fbf3e2' : '#c5221f'; c.fillRect(i * 32, 0, 32, h); } });
  const am = new THREE.MeshStandardMaterial({ map: at, side: THREE.DoubleSide, roughness: 0.75 }), ag = new THREE.PlaneGeometry(3.9, 2.3, 64, 20), p = ag.attributes.position;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), t = 0.5 - p.getY(i) / 2.3, sc = Math.abs(Math.sin((X + 1.95) / 3.9 * Math.PI * 16)); t < 0.86 ? p.setXYZ(i, X, 2.95 - t * 0.62 + 0.10 * Math.sin(t * 3.4), -0.95 + t * 2.3) : p.setXYZ(i, X, 2.45 - (t - 0.86) * (1.1 + sc * 1.0), 1.03); }
  ag.computeVertexNormals(); const aw = new THREE.Mesh(ag, am); aw.castShadow = aw.receiveShadow = true; g.add(aw);
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.72, 0.72]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.055, 10, 28), dark); w.position.set(sx, 0.38, sz); w.castShadow = true; g.add(w); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; rod(v(sx + Math.cos(a) * 0.32, 0.38 + Math.sin(a) * 0.32, sz), v(sx - Math.cos(a) * 0.32, 0.38 - Math.sin(a) * 0.32, sz), 0.012, steel, g); } }
  const ball = new THREE.SphereGeometry(0.075, 18, 14), lad = std(0xe89a1e, 0.55), pl = new THREE.CylinderGeometry(0.33, 0.27, 0.05, 28);
  [[-1.15, lad], [-0.35, std(0xfaf4ea, 0.3)], [0.45, std(0xd9973e, 0.6)], [1.2, std(0x7a3416, 0.3)]].forEach(([x, m]) => { const d = new THREE.Mesh(pl, steel); d.position.set(x, 1.30, 0.4); d.castShadow = true; g.add(d); let y = 1.385; for (const [n, r] of [[7, 0.19], [4, 0.10], [1, 0]]) { for (let k = 0; k < n; k++) { const b = new THREE.Mesh(ball, m); b.position.set(x + Math.cos(k / n * 6.283) * r, y, 0.4 + Math.sin(k / n * 6.283) * r); b.castShadow = true; g.add(b); } y += 0.105; } });
  for (const k of [-1.2, 0, 1.2]) colliders.push({ x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, r: 0.95 });
}
function slide(scene, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const steel = std(0xd8dde2, 0.3, 0.8), yel = std(0xf2b51d, 0.35), top = 5.2;
  const path = new THREE.CatmullRomCurve3([v(0, top, 0.6), v(0, top - 0.15, 1.5), v(0.2, 4.0, 3.0), v(0.9, 3.0, 4.6), v(0.5, 2.3, 6.2), v(-0.5, 1.4, 7.7), v(-0.4, 0.45, 9.3), v(0, 0.05, 10.8), v(0, -0.1, 11.6)]);
  const N = 120, pts = path.getSpacedPoints(N), prof = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16; prof.push([Math.cos(a) * 0.62, 0.42 - Math.sin(a) * 0.5]); } prof.unshift([0.70, 0.45]); prof.push([-0.70, 0.45]);
  const P = [], I = [], K = prof.length; pts.forEach((p, i) => { const t = path.getTangentAt(i / N), r = v(t.z, 0, -t.x).normalize(), u = t.clone().cross(r); prof.forEach(([a, b]) => { const q = p.clone().addScaledVector(r, a).addScaledVector(u, b); P.push(q.x, q.y, q.z); }); });
  for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k; I.push(a, a + K, a + 1, a + 1, a + K, a + K + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setIndex(I); sg.computeVertexNormals();
  const s = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ color: 0xf0641e, roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide })); s.castShadow = s.receiveShadow = true; g.add(s);
  for (const e of [0, K - 1]) { const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((_, i) => v(P[(i * K + e) * 3], P[(i * K + e) * 3 + 1], P[(i * K + e) * 3 + 2]))), 160, 0.05, 8), yel); r.castShadow = true; g.add(r); }
  for (const i of [28, 52, 76, 96]) { const p = pts[i]; for (const sx of [-0.55, 0.55]) rod(v(p.x + sx, BED_Y, p.z), v(p.x + sx * 0.8, p.y - 0.02, p.z), 0.05, steel, g); }
  box(1.7, 0.1, 1.7, yel, 0, top, -0.2, g); for (const sx of [-0.8, 0.8]) for (const sz of [-1.0, 0.6]) { rod(v(sx, -0.1, sz), v(sx, top + 1.0, sz), 0.06, steel, g); } rod(v(-0.8, top + 0.95, -1), v(-0.8, top + 0.95, 0.6), 0.04, yel, g); rod(v(0.8, top + 0.95, -1), v(0.8, top + 0.95, 0.6), 0.04, yel, g);
  for (const sx of [-0.4, 0.4]) rod(v(sx, 0, -2.3), v(sx, top + 0.8, -1.0), 0.045, yel, g); for (let k = 1; k < 16; k++) { const t = k / 17; rod(v(-0.4, t * (top + 0.8), -2.3 + 1.3 * t), v(0.4, t * (top + 0.8), -2.3 + 1.3 * t), 0.028, steel, g); }
  colliders.push({ x, z, r: 1.3 });
}
function wheel(scene, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const R = 8.5, cy = 10.2, w = std(0xf3f4f6, 0.35, 0.5), red = std(0xc8283a, 0.4, 0.3), sp = new THREE.Group(); sp.position.y = cy; g.add(sp);
  for (const zz of [-0.9, 0.9]) { for (const [r, m, t] of [[R, red, 0.12], [R * 0.72, w, 0.07]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 80), m); o.position.z = zz; o.castShadow = true; sp.add(o); } for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rod(v(0, 0, zz), v(Math.cos(a) * R, Math.sin(a) * R, zz), 0.05, w, sp); } for (const s of [-1, 1]) rod(v(s * 4.6, -0.3, zz * 2.2), v(0, cy, zz * 1.4), 0.17, w, g); }
  rod(v(0, cy, -1.6), v(0, cy, 1.6), 0.35, red, g);
  const cabs = [], cols = [0xe8412f, 0xf6b21b, 0x2f9e5b, 0x2a78d0, 0x8d3fb8, 0xf07a1f];
  for (let i = 0; i < 12; i++) { const c = new THREE.Group(), m = std(cols[i % 6], 0.35); const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.6, 0.75, 20), m), roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.5, 20), m); tub.position.y = -1.6; roof.position.y = -0.25; tub.castShadow = roof.castShadow = true; c.add(tub, roof); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; rod(v(Math.cos(a) * 0.68, -1.3, Math.sin(a) * 0.68), v(Math.cos(a) * 0.68, -0.4, Math.sin(a) * 0.68), 0.03, w, c); } rod(v(0, 0, -0.9), v(0, 0, 0.9), 0.05, w, c); bake(c); sp.add(c); cabs.push(c); }
  bake(sp, cabs); bake(g, [sp]);
  return (t) => { sp.rotation.z = t * 0.12; cabs.forEach((c, i) => { const a = i * Math.PI / 6; c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); c.rotation.z = -sp.rotation.z + 0.04 * Math.sin(t + i); }); };
}

export function buildSeesaw(scene) {
  const g = new THREE.Group(); scene.add(g);
  const steel = std(0x4a4f55, 0.45, 0.85), bolt = std(0x9aa0a6, 0.3, 1), yel = std(0xe8b012, 0.4, 0.1), PY = 0.72;
  const wood = canvas(512, 2048, (c, w, h) => { c.fillStyle = '#a81f1b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '70,8,8' : '205,60,45'},${rr(0.04, 0.16)})`; c.lineWidth = rr(0.6, 2.4); const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + rr(-4, 4), y + 90, x + rr(-4, 4), y + 160, x + rr(-6, 6), y + rr(180, 420)); c.stroke(); }
    for (let i = 0; i < 130; i++) { const x = rnd() < 0.55 ? (rnd() < 0.5 ? rr(0, 34) : w - rr(0, 34)) : rnd() * w, y = rnd() * h; c.fillStyle = `rgba(${rr(150, 185) | 0},${rr(112, 135) | 0},${rr(80, 96) | 0},.8)`; c.beginPath(); for (let k = 0; k < 9; k++) c.lineTo(x + Math.cos(k * 0.7) * rr(1, 9), y + Math.sin(k * 0.7) * rr(4, 34)); c.fill(); }
    for (const x of [w / 3, 2 * w / 3]) { c.fillStyle = 'rgba(40,4,4,.75)'; c.fillRect(x - 2.5, 0, 5, h); c.fillStyle = 'rgba(255,150,130,.22)'; c.fillRect(x + 3, 0, 2, h); } });
  const plank = new THREE.Group(); plank.position.y = PY; g.add(plank);
  const pm = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 }), side = std(0x86201a, 0.65), pg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 3.8), [side, side, pm, side, side, side]); pg.position.y = 0.09; pg.castShadow = pg.receiveShadow = true; plank.add(pg);
  box(0.34, 0.07, 0.55, steel, 0, 0.02, 0, plank);
  rod(v(-0.48, PY, 0), v(0.48, PY, 0), 0.05, bolt, g);
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-0.42, 0); sh.lineTo(0.42, 0); sh.lineTo(0.13, 0.74); sh.absarc(0, 0.72, 0.13, 0, Math.PI); sh.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), steel); m.rotation.y = Math.PI / 2; m.position.x = s * 0.36 - 0.025; m.castShadow = m.receiveShadow = true; g.add(m); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 6), bolt); b.rotation.z = Math.PI / 2; b.position.set(s * 0.46, PY, 0); g.add(b); }
  box(1.1, 0.06, 1.0, steel, 0, 0.02, 0, g);
  const handle = () => { const h = new THREE.Group(); plank.add(h); h.userData.set = (y, z, w, b = 0.1) => { h.children.forEach((o) => o.geometry.dispose()); h.clear(); const pts = [v(-w, y, z)], c = 0.06; rod(v(-w, y, z), v(w, y, z), 0.018, yel, h); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), yel); e.position.set(s * w, y, z); h.add(e); } rod(v(0, b, z), v(0, y, z), 0.024, yel, h); }; return h; };
  colliders.push({ x: 0, z: 0, r: 0.6 });
  for (const z of [-1.35, -0.9, 0.9, 1.35]) colliders.push({ x: 0, z, r: 0.42, seesaw: true });
  return { group: g, plank, playerHandle: handle(), auntyHandle: handle(), pivotY: PY, topY: 0.1325 };
}

export async function buildWorld(scene, q) {
  const hdr = await new HDRLoader().loadAsync('assets/sky.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = hdr; scene.environment = hdr; scene.environmentIntensity = 0.62; scene.backgroundIntensity = 0.95; scene.fog = new THREE.Fog(0xc4dcee, 60, 340);
  // aim the light the same way as the sun in the sky image
  let best = -1, bi = 0; const d = hdr.image.data, w = hdr.image.width, h = hdr.image.height, half = d instanceof Uint16Array;
  for (let i = 0; i < w * h; i++) { const l = half ? THREE.DataUtils.fromHalfFloat(d[i * 4]) : d[i * 4]; if (l > best) { best = l; bi = i; } }
  const uu = (bi % w + 0.5) / w, vv = (Math.floor(bi / w) + 0.5) / h, th = hdr.flipY ? vv * Math.PI : (1 - vv) * Math.PI, ph = (uu - 0.5) * 2 * Math.PI;
  const sunDir = v(Math.cos(ph) * Math.sin(th), Math.abs(Math.cos(th)), Math.sin(ph) * Math.sin(th)), spin = Math.atan2(sunDir.x, sunDir.z) - 0.75; // sun over the shoulder of the seated player
  scene.backgroundRotation.y = scene.environmentRotation.y = -spin; sunDir.applyAxisAngle(v(0, 1, 0), -spin);
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.1); sun.castShadow = true; sun.shadow.mapSize.setScalar(q.shadow); const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 90; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; scene.add(sun, sun.target);

  ground(scene); const gr = grass(scene, q.grass);
  const wood = new THREE.MeshStandardMaterial({ map: tex('wood_planks_diff'), normalMap: tex('wood_planks_nor', 1, false), roughness: 0.8 }), bark = std(0x7a5c42, 0.95), pbark = std(0x9c8262, 0.95);
  const fixed = new THREE.Group(); scene.add(fixed); buildBridges(fixed, wood); stall(fixed, -17.5, -10.5, 0.75, wood); slide(fixed, 19, -15.5, -0.95); const spinWheel = wheel(scene, -20, -47, 0.4);
  const L = leafy(), Pm = palm(), t1 = [[-5.6, -5.6, 1], [-21.5, -5.5, 1.1], [20, 10.5, 1.05], [-17, 14, 1.1], [3.5, 22.8, 0.95], [12, -9, 0.75]], t2 = [[6.6, -5, 1], [-13, -13, 1.05], [-2.6, -25, 1], [1.8, -25.2, 0.85], [15.5, 11.5, 1], [-18.5, 9.5, 0.95], [-2.2, 22.5, 1], [21.5, -9.5, 1]];
  for (let i = 0; i < 74; i++) { const a = i / 74 * 6.283 + rr(-0.03, 0.03), R = shore(a) + rr(3, 26), x = Math.cos(a) * R, z = Math.sin(a) * R; if (Math.hypot(x + 20, z + 47) < 11) continue; (rnd() < 0.36 ? t2 : t1).push([x, z, rr(1.1, 1.9)]); }
  plant(scene, L, bark, t1); plant(scene, Pm, pbark, t2);
  // boundary wall
  const wm = std(0xe9e0cf, 0.9), cap = std(0xb9583a, 0.8), S = 96, wall = new THREE.InstancedMesh(new THREE.BoxGeometry(3.95, 1.9, 0.25), wm, S), cp = new THREE.InstancedMesh(new THREE.BoxGeometry(4.0, 0.14, 0.42), cap, S), o = new THREE.Object3D();
  for (let i = 0; i < S; i++) { const a = i / S * 6.283; o.position.set(Math.cos(a) * 60, 0.95, Math.sin(a) * 60); o.rotation.y = -a + Math.PI / 2; o.updateMatrix(); wall.setMatrixAt(i, o.matrix); o.position.y = 1.95; o.updateMatrix(); cp.setMatrixAt(i, o.matrix); } wall.receiveShadow = true; scene.add(wall, cp);
  // scanned props
  const [table, sh4, sh3, fern, flo, rk] = await Promise.all(['wooden_picnic_table', 'shrub_04', 'shrub_03', 'fern_02', 'flower_gazania', 'rock_moss_set_01'].map((n) => loadGLB(`assets/models/${n}/${n}.gltf`)));
  const small = new THREE.Group(); scene.add(small);
  const put = (src, x, z, s = 1, y = 0, par = small) => { const m = src.clone(); const b = new THREE.Box3().setFromObject(m), ce = b.getCenter(v(0, 0, 0)), gg = new THREE.Group(); m.position.sub(v(ce.x, b.min.y, ce.z)); gg.add(m); gg.position.set(x, groundAt(x, z) + y, z); gg.rotation.y = rnd() * 6.283; gg.scale.setScalar(s); gg.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const t = o.material; t.metalness = 0; t.metalnessMap = null; if (par === small) { o.castShadow = false; if (!/rock/i.test(o.material.name)) { if (!t.userData.leaf) { t.userData.leaf = true; t.vertexColors = false; t.side = THREE.DoubleSide; t.color.setScalar(1.5); t.normalMap = t.roughnessMap = t.aoMap = null; t.roughness = 0.8; t.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; t.customProgramCacheKey = () => 'plant'; } } } if (t.transparent) { t.transparent = false; t.alphaTest = 0.4; } } }); par.add(gg); return gg; };
  for (const [x, z] of [[15, -10.5], [16.5, 6.5], [-14, 8.8], [-13.6, -7]]) { put(table.scene, x, z, 1, 0, fixed); colliders.push({ x, z, r: 1.05 }); }
  const bits = (gl) => { const r = []; gl.scene.children.forEach((c) => (c.children.length && !c.isMesh ? r.push(...c.children) : r.push(c))); return r.length ? r : [gl.scene]; };
  const sets = [[bits(sh4), 1.5, 26], [bits(sh3), 1.4, 16], [bits(fern), 1.0, 20], [bits(flo), 1.5, 44]];
  for (const [arr, s, n] of sets) for (let k = 0, t = 0; k < n && t < 400; t++) { const i = islands[Math.floor(rnd() * islands.length)], a = rnd() * 6.283, dd = edge(i, a) * rr(0.62, 0.9), x = i.x + Math.cos(a) * dd, z = i.z + Math.sin(a) * dd; if (!onLand(x, z, 0.5) || bridges.some((b) => { const p = (x - b.x) * b.dx + (z - b.z) * b.dz, q = Math.abs(-(x - b.x) * b.dz + (z - b.z) * b.dx); return p > -2 && p < b.len + 2 && q < 1.7; }) || colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.4)) continue; put(arr[Math.floor(rnd() * arr.length)], x, z, s * rr(0.8, 1.25)); k++; }
  const rocks = bits(rk); for (let k = 0; k < 16; k++) { const i = islands[k % islands.length], a = rnd() * 6.283, dd = edge(i, a) + rr(0.1, 0.6); put(rocks[k % rocks.length], i.x + Math.cos(a) * dd, i.z + Math.sin(a) * dd, rr(0.5, 0.9), 0); }
  // pool floats
  const floats = []; for (const [x, z, a, b] of [[8, -8.5, 0xff5a4e, 0xffffff], [-9, 4, 0xffc21a, 0xffffff], [10.5, 14, 0x2aa7e0, 0xffffff], [-7, -15, 0xe84a9a, 0xffffff]]) { const f = new THREE.Group(); for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.17, 14, 10, Math.PI / 4), std(k % 2 ? a : b, 0.3)); m.rotation.z = k * Math.PI / 4; f.add(m); m.castShadow = true; } f.rotation.x = Math.PI / 2; bake(f); f.position.set(x, WATER_Y + 0.05, z); scene.add(f); floats.push(f); }

  const water = new Water(new THREE.CircleGeometry(47, 64), { textureWidth: q.refl, textureHeight: q.refl, waterNormals: tl.load('assets/tex/waternormals.jpg', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; }), sunDirection: sunDir.clone().normalize(), sunColor: 0xfff0d8, waterColor: 0x22c3d2, distortionScale: 0.8, alpha: 0.80, fog: true });
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; water.material.transparent = true; water.material.fragmentShader = water.material.fragmentShader.replace('vec3 scatter = theta * waterColor;', 'vec3 scatter = ( 0.45 + 0.55 * theta ) * waterColor; reflectance *= 0.75;'); water.material.uniforms.size.value = 5; scene.add(water);
  const obr = water.onBeforeRender; let odd = 0; water.onBeforeRender = (...a) => { if (odd++ % q.reflEvery) return; gr.visible = small.visible = false; obr.apply(water, a); gr.visible = small.visible = true; };
  bake(fixed); bake(small); small.children.forEach((o) => { if (o.material?.userData.leaf) { const n = o.geometry.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } }); scene.updateMatrixWorld(true); small.traverse((o) => { o.matrixAutoUpdate = false; });
  return { sun, sunDir, water, grass: gr, small, update(t, dt, focus) { wind.value = t; water.material.uniforms.time.value += dt * 0.45; spinWheel(t); floats.forEach((f, i) => { f.position.y = WATER_Y + 0.05 + 0.03 * Math.sin(t * 1.5 + i * 2); f.rotation.z = t * 0.1 + i; }); sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 42); } };
}
