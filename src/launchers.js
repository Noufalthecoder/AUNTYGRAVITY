// Five ways to drop something heavy on the empty seat and send Aunty up.
import * as THREE from 'three';
import { colliders } from './world.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), S = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b), C = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const M = (color, roughness = 0.5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const add = (p, g, m, x = 0, y = 0, z = 0, s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const bar = (p, a, b, r, m) => { const d = b.clone().sub(a), o = add(p, C(r, r, d.length(), 8), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };

export const SEAT = V(0, 0.95, 1.32), HANG = 4.6;
export const NAMES = ['Crane + Boulder', 'Balloon Elephant', 'Helicopter + Rickshaw', 'UFO + Giant Laddu', 'Space Meteor'];
export const CALL = ['Bring the crane', 'Bring the elephant', 'Call the helicopter', 'Call the UFO', 'Call the meteor'];

function crane(scene) {
  const g = new THREE.Group(), yel = M(0xf0b414, 0.4, 0.2), dark = M(0x2b2f34, 0.6, 0.4), glass = M(0x9fd0e0, 0.1, 0.3), jib = new THREE.Group(); g.position.set(-5.6, 0, 1.32); scene.add(g); colliders.push({ x: -5.6, z: 1.32, r: 1.0 });
  for (const s of [-0.75, 0.75]) { add(g, B(2.1, 0.5, 0.45), dark, 0, 0.25, s); for (const x of [-0.7, 0, 0.7]) { const w = add(g, C(0.2, 0.2, 0.5), yel, x, 0.24, s); w.rotation.x = Math.PI / 2; } } add(g, C(0.55, 0.6, 0.3), dark, 0, 0.62, 0);
  jib.position.y = 0.78; g.add(jib); add(jib, B(1.5, 0.9, 1.3), yel, -0.25, 0.45, 0); add(jib, B(0.75, 1.0, 0.7), yel, 0.35, 0.75, 0.55); add(jib, B(0.5, 0.55, 0.72), glass, 0.52, 0.92, 0.55); add(jib, B(0.6, 0.7, 1.2), dark, -1.1, 0.4, 0);
  const a = V(0.3, 0.8, 0), b = V(5.6, 5.6, 0); for (const [dy, dz] of [[0.14, 0.14], [0.14, -0.14], [-0.14, 0.14], [-0.14, -0.14]]) bar(jib, a.clone().add(V(0, dy, dz)), b.clone().add(V(0, dy * 0.5, dz * 0.5)), 0.035, yel); for (let i = 0; i < 14; i++) { const p = a.clone().lerp(b, i / 14), q = a.clone().lerp(b, (i + 1) / 14), s = i % 2 ? 1 : -1; bar(jib, p.add(V(0, 0.12 * s, 0.12)), q.add(V(0, -0.12 * s, -0.12)), 0.018, yel); } add(jib, C(0.2, 0.2, 0.2), dark, 5.6, 5.6, 0).rotation.x = Math.PI / 2;
  jib.rotation.y = 1.5; return { g, always: true, tip: V(0, 6.38, 0), move(k) { jib.rotation.y = 1.5 * (1 - k); }, rope: true };
}
function balloons(scene) {
  const g = new THREE.Group(), cols = [0xe8323c, 0xffc21a, 0x2f86e0, 0x35b25a, 0xe85aa8, 0xff7a22], str = M(0xffffff, 0.8); scene.add(g);
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.32 * Math.sqrt(i), p = V(Math.cos(a) * r, 2.7 - r * 0.45, Math.sin(a) * r); add(g, S(0.42), M(cols[i % 6], 0.15), p.x, p.y, p.z, [1, 1.2, 1]); bar(g, V(0, 0.75, 0), p.clone().add(V(0, -0.5, 0)), 0.008, str); } return { g, leave: 1 };
}
function heli(scene) {
  const g = new THREE.Group(), r = M(0xd42a2a, 0.3, 0.3), d = M(0x24272b, 0.5, 0.4), gl = M(0x9fd4e8, 0.08, 0.4), rot = new THREE.Group(), tail = new THREE.Group(); scene.add(g);
  add(g, S(0.95), r, 0, 2.6, 0, [0.85, 0.85, 1.35]); add(g, S(0.75), gl, 0, 2.68, 0.68, [0.9, 0.8, 1]); bar(g, V(0, 2.75, -1), V(0, 3.1, -3.4), 0.13, r); add(g, B(0.08, 0.8, 0.5), r, 0, 3.4, -3.4); for (const s of [-0.65, 0.65]) { bar(g, V(s, 1.6, -0.9), V(s, 1.6, 1.1), 0.05, d); bar(g, V(s, 1.6, -0.4), V(s * 0.6, 2.1, -0.4), 0.035, d); bar(g, V(s, 1.6, 0.6), V(s * 0.6, 2.1, 0.6), 0.035, d); }
  add(g, C(0.07, 0.07, 0.4), d, 0, 3.5, 0); rot.position.y = 3.7; g.add(rot); for (let i = 0; i < 2; i++) { const b = add(rot, B(6.2, 0.04, 0.22), d); b.rotation.y = i * Math.PI / 2; } tail.position.set(0.12, 3.1, -3.4); g.add(tail); for (let i = 0; i < 2; i++) { const b = add(tail, B(0.03, 1, 0.1), d); b.rotation.x = i * Math.PI / 2; }
  return { g, leave: 1, tip: V(0, 1.9, 0), rope: true, spin(t) { rot.rotation.y = t * 26; tail.rotation.x = t * 30; g.rotation.z = Math.sin(t * 2) * 0.05; } };
}
function ufo(scene) {
  const g = new THREE.Group(), m = M(0xb9c2cc, 0.2, 0.9), lights = new THREE.Group(); scene.add(g); add(g, S(1.7, 40), m, 0, 2.7, 0, [1, 0.24, 1]); add(g, S(0.75), M(0x7fe8c8, 0.05, 0.1, { emissive: 0x1a7a5a, emissiveIntensity: 0.6 }), 0, 2.95, 0, [1, 0.85, 1]); lights.position.y = 2.62; g.add(lights);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; add(lights, S(0.1, 10, 8), M(0xffffff, 0.3, 0, { emissive: [0xffd030, 0xff40a0, 0x40d0ff][i % 3], emissiveIntensity: 2 }), Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45); }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.9, 30, 1, true), new THREE.MeshBasicMaterial({ color: 0x9dffd8, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = 1.0; g.add(beam);
  return { g, leave: 1, spin(t) { lights.rotation.y = t * 2; g.position.y += Math.sin(t * 3) * 0.08; }, dropped(d) { beam.visible = !d; } };
}
const sky = (scene) => { const g = new THREE.Group(); scene.add(g); return { g, meteor: true }; };

function lump(r, amp, f, det = 5) { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(r); const n = Math.sin(v.x * f + 1) * Math.sin(v.y * f * 1.2 + 2) * Math.sin(v.z * f + 3) + 0.4 * Math.sin(v.x * f * 2.7) * Math.cos(v.y * f * 2.3 + v.z * f * 2); v.multiplyScalar(r * (1 + amp * n)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
const payloads = [
  () => { const g = new THREE.Group(), t = new THREE.TextureLoader().load('assets/tex/rock_face_03_diff.jpg'); t.colorSpace = THREE.SRGBColorSpace; add(g, lump(0.62, 0.17, 3.2), M(0xd8d0c4, 0.95, 0, { map: t })); for (const r of [0, Math.PI / 2]) { const o = add(g, new THREE.TorusGeometry(0.67, 0.025, 8, 40), M(0x8a6a3c, 0.9)); o.rotation.y = r; } return g; },
  () => { const g = new THREE.Group(), s = M(0x8f959e, 0.85), w = M(0xf6efe0, 0.4), k = M(0x101010, 0.2), red = M(0xc4243c, 0.6), gold = M(0xe8b030, 0.3, 0.6); add(g, S(0.6), s, 0, 0, -0.1, [0.92, 0.88, 1.12]); add(g, S(0.40), s, 0, 0.30, 0.66); for (const x of [-1, 1]) { const e = add(g, S(0.36), s, x * 0.48, 0.34, 0.52, [0.9, 1, 0.16]); e.rotation.y = x * -0.45; add(g, S(0.05, 10, 8), k, x * 0.2, 0.42, 1.0); const t = add(g, new THREE.ConeGeometry(0.05, 0.36, 12), w, x * 0.17, 0.05, 1.05); t.rotation.x = 2.0; for (const z of [-0.5, 0.35]) add(g, C(0.17, 0.19, 0.62), s, x * 0.3, -0.52, z); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.24, 0.98), V(0, -0.05, 1.22), V(0, -0.22, 1.38), V(0, -0.08, 1.6), V(0, 0.12, 1.62)]), 24, 0.10, 12), s); bar(g, V(0, 0.2, -0.72), V(0, -0.25, -0.85), 0.03, s); add(g, S(0.62), red, 0, 0.06, -0.1, [0.95, 0.86, 0.72]); const h = add(g, new THREE.TorusGeometry(0.57, 0.035, 8, 40), gold, 0, 0.02, 0.28); h.scale.y = 0.9; add(g, S(0.2), red, 0, 0.62, 0.68, [1, 0.5, 1]); return g; },
  () => { const g = new THREE.Group(), y = M(0xf2c21a, 0.35), gr = M(0x1f7a3c, 0.4), k = M(0x1d1d1f, 0.7), gl = M(0xa8d8e8, 0.1, 0.3); add(g, B(1.0, 0.45, 1.5), gr, 0, -0.18, -0.1); add(g, B(0.8, 0.5, 0.5), gr, 0, -0.12, 0.75); add(g, B(1.06, 0.12, 1.75), y, 0, 0.78, 0); add(g, S(0.52, 20, 10), y, 0, 0.80, 0, [1, 0.3, 1.6]); for (const x of [-0.48, 0.48]) { bar(g, V(x, 0, -0.8), V(x, 0.78, -0.8), 0.035, y); bar(g, V(x, 0, 0.5), V(x, 0.78, 0.72), 0.035, y); const w = add(g, C(0.22, 0.22, 0.13), k, x, -0.45, -0.55); w.rotation.z = Math.PI / 2; } add(g, B(0.9, 0.42, 0.03), gl, 0, 0.44, 0.62).rotation.x = -0.28; add(g, B(0.9, 0.7, 0.05), y, 0, 0.4, -0.82); add(g, B(0.85, 0.35, 0.4), k, 0, 0.12, -0.5); add(g, C(0.22, 0.22, 0.13), k, 0, -0.45, 0.85).rotation.z = Math.PI / 2; add(g, S(0.11), M(0xfffbe0, 0.2, 0, { emissive: 0xffe9a0, emissiveIntensity: 1 }), 0, 0, 1.01); return g; },
  () => { const g = new THREE.Group(), l = M(0xe8921a, 0.6), n = M(0x7a4a1e, 0.6), p = M(0x7cae3a, 0.6); add(g, lump(0.75, 0.035, 14, 7), l); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y); add(g, S(0.07, 8, 6), i % 2 ? n : p, Math.cos(a) * r * 0.74, y * 0.74, Math.sin(a) * r * 0.74, [1, 0.7, 1.3]); } return g; },
  () => { const g = new THREE.Group(); add(g, lump(0.75, 0.2, 3.6), M(0x3a2a24, 0.9, 0.1, { emissive: 0xff3a08, emissiveIntensity: 0.55 })); for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.85 - i * 0.12, 2.2 + i * 0.7, 20, 1, true), new THREE.MeshBasicMaterial({ color: [0xff3a08, 0xff6a10, 0xff9a20, 0xffc840, 0xfff0a0][i], transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); f.position.y = 1.1 + i * 0.35; f.name = 'fire'; g.add(f); } return g; },
];

export function buildLaunchers(scene) {
  const car = [crane, balloons, heli, ufo, sky].map((f) => f(scene)), pay = payloads.map((f) => { const g = f(); g.visible = false; scene.add(g); return g; });
  const rope = new THREE.Mesh(C(0.02, 0.02, 1, 6), M(0x333333)); rope.visible = false; scene.add(rope);
  const dust = [], dm = new THREE.SpriteMaterial({ color: 0xd8c79a, transparent: true, opacity: 0, depthWrite: false, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })() }); for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(dm); s.visible = false; scene.add(s); dust.push(s); } let dt0 = 9; const dp = V(0, 0, 0);
  car.forEach((c) => { if (!c.always) c.g.visible = false; });
  const smooth = (x) => THREE.MathUtils.smoothstep(x, 0, 1), up = V(0, 1, 0), tmp = V(0, 0, 0);
  return {
    puff(p, s = 1) { dt0 = 0; dp.copy(p); dust.s = s; },
    // r: { kind, phase, t, swing } or null
    update(t, dt, r, size) {
      dt0 += dt; const live = dt0 < 0.9; dust.forEach((s, i) => { s.visible = live; const a = i / 18 * 6.283, k = 1 - Math.exp(-dt0 * 4); s.position.set(dp.x + Math.cos(a) * k * 2 * (dust.s ?? 1), dp.y + 0.15 + k * 0.5 * (i % 3), dp.z + Math.sin(a) * k * 2 * (dust.s ?? 1)); s.scale.setScalar((0.6 + k * 1.3) * Math.max(1, (dust.s ?? 1) * 0.55)); }); dm.opacity = live ? 0.75 * (1 - dt0 / 0.9) : 0;
      rope.visible = false; const sc = 0.85 + 1.0 * size;
      car.forEach((c, i) => { if (!r || r.kind !== i) { if (c.always) { c.k = Math.max(0, (c.k ?? 0) - dt * 0.8); c.move(smooth(c.k)); } else c.g.visible = false; pay[i].visible = false; } }); if (!r) return;
      const c = car[r.kind], p = pay[r.kind]; p.visible = true; p.scale.setScalar(sc); c.g.visible = true;
      const k = r.phase === 'bring' ? smooth(Math.min(1, r.t / 1.3)) : 1, out = r.phase === 'bring' ? 0 : (r.phase === 'fall' ? r.t : r.ia + 0.42), hang = SEAT.y + HANG;
      if (c.always) { c.k = k; c.move(k); if (out > 1) c.move(1 - smooth((out - 1) / 1.5)); }
      else if (!c.meteor) { c.g.position.set((1 - k) * -13, hang + (1 - k) * 7 + (c.leave && out ? out * out * 2.2 : 0) + 0.35 * (sc - 0.85), SEAT.z + (r.phase === 'bring' ? r.swing * 0.9 : (r.sw0 ?? 0) * 0.9)); c.spin?.(t); c.dropped?.(out > 0); }
      if (r.phase === 'bring') {
        if (c.meteor) { p.position.set(-7 * (1 - k * 0.75), hang + 10 - 8.6 * k + 0.3 * Math.sin(t * 9), SEAT.z + r.swing * 1.2); p.rotation.set(0, t * 2, 0); }
        else if (c.always) { const a = 1.5 * (1 - k); p.position.set(-5.6 + Math.cos(a) * 5.6, hang - 0.3, 1.32 - Math.sin(a) * 5.6 + r.swing * 0.9); p.rotation.set(r.swing * 0.25, 0, 0); }
        else { p.position.copy(c.g.position); p.rotation.set(r.swing * 0.2, 0, 0); }
        r.p0 = p.position.clone();
      } else if (r.phase === 'fall') { const u = Math.min(1, r.t / 0.42); p.position.lerpVectors(r.p0, tmp.copy(SEAT).add(V(0, 0.55 * sc, 0)), u * u); if (r.kind !== 4) p.rotation.x *= 1 - u; }
      else { const u = Math.min(1, r.ia / 1.5); p.position.set(-4.4 * u, Math.max(0.55 * sc, SEAT.y + 0.55 * sc + 2.6 * 4 * u * (1 - u) * 0.55 - 0.9 * u), SEAT.z + 2.6 * u); p.rotation.set(u * 5, 0, u * 7); p.scale.setScalar(sc * (u > 0.8 ? Math.max(0.001, (1 - u) * 5) : 1)); if (u === 1) p.visible = false; }
      if (r.kind === 4) p.children.forEach((f) => { if (f.name === 'fire') { f.visible = r.phase !== 'air'; f.scale.setScalar(0.9 + 0.2 * Math.random()); } });
      if (c.rope && r.phase === 'bring') { const a = c.always ? V(p.position.x, 6.4, 1.32 + (p.position.z - 1.32) * 0) : c.g.position.clone().add(c.tip); if (c.always) { const q = 1.5 * (1 - k); a.set(-5.6 + Math.cos(q) * 5.6, 6.38, 1.32 - Math.sin(q) * 5.6); } const b = p.position.clone().add(V(0, 0.5 * sc, 0)), d = a.clone().sub(b); rope.visible = true; rope.position.copy(b).addScaledVector(d, 0.5); rope.scale.set(1, d.length(), 1); rope.quaternion.setFromUnitVectors(up, d.normalize()); }
    },
  };
}
