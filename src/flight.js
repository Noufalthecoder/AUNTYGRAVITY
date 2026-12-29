// The big launch: heights, sky layers, parachute.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;

// Every bit of weight multiplies the height: 12 m when she starts, 120 km when she is full.
export const launchHeight = (size) => 12 * Math.pow(10, 4 * size);
// Aunty multiplies too: every bite makes her bigger by the same factor, 1.55 m at the start, 40 m when she is full.
export const auntyScale = (fat) => Math.pow(26, fat);
export const auntyHeight = (size) => { const h = 1.55 * auntyScale(size); return h.toFixed(h < 10 ? 2 : 1); };
export const weightText = (size) => { const w = 95 * Math.pow(auntyScale(size), 3) * (1 + size); return w < 1000 ? Math.round(w) + ' kg' : (w < 1e5 ? (w / 1000).toFixed(1) : Math.round(w / 1000).toLocaleString('en')) + ' tonnes'; };
export const auntyLaunch = launchHeight;                              // the falling weight throws her just as high: 12 m to 120 km
export const LEVELS = ['Garden Hop', 'Treetop Flyer', 'Cloud Buster', 'Aeroplane Chaser', 'Space Beta'];
export const levelOf = (size) => Math.min(4, Math.floor(size * 5 + 1e-6));
export const ZONES = [[8, 'Above the trees!'], [100, 'Taller than a tower!'], [1000, 'In the clouds!'], [10000, 'Aeroplane height!'], [100000, 'SPACE!']];
export const fmt = (m) => m < 1000 ? `${Math.max(0, Math.round(m))} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;
// Real height <-> scene height. True scale near the ground, squeezed higher up so the planet stays in view.
const K = 60, C = 90;
export const toScene = (m) => m < K ? m : K + C * Math.log10(m / K);
export const toMetres = (y) => y < K ? y : K * Math.pow(10, (y - K) / C);

function canvasTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function buildSky(scene) {
  const rnd = Math.random, R = 420, r0 = 100.5, high = new THREE.Group(); scene.add(high);
  // the rest of the little planet, joined to the edge of the playground
  const t0 = Math.asin(r0 / R), planet = new THREE.Mesh(new THREE.SphereGeometry(R, 200, 160, 0, Math.PI * 2, t0, Math.PI - t0), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, fog: false }));
  { const p = planet.geometry.attributes.position, n = V(0, 0, 0), c = new THREE.Color(), d = new THREE.Color(), col = []; for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).divideScalar(R); const w = (f, o) => Math.sin(n.x * f + o + 1.7 * Math.sin(n.z * f * 0.6 + o)) * Math.cos(n.z * f * 0.9 - o + 1.3 * Math.sin(n.y * f * 0.7)); const h = w(5, 1) + 0.5 * w(11, 2) + 0.28 * w(23, 4) + 0.15 * w(47, 1) + 3.2 * THREE.MathUtils.smoothstep(n.y, 0.90, 0.965); const m = THREE.MathUtils.smoothstep; c.set(0x1578a8).lerp(d.set(0x35b5c8), m(h, -0.35, 0.12)).lerp(d.set(0xd9c78a), m(h, 0.10, 0.16)).lerp(d.set(0x5d8f35), m(h, 0.18, 0.26)).lerp(d.set(0x3f6d28), 0.7 * m(h, 0.6, 1.1)).lerp(d.set(0x568a2c), m(n.y, 0.955, 0.969)); col.push(c.r, c.g, c.b); } planet.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  planet.position.y = 5.7 - Math.cos(t0) * R; high.add(planet);
  const puff = canvasTex(256, 256, (c) => { for (let i = 0; i < 26; i++) { const x = 60 + rnd() * 136, y = 105 + rnd() * 50, r = 25 + rnd() * 34, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); } });
  const cm = new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0, fog: false }), clouds = new THREE.Group();
  for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(cm), a = rnd() * 6.283, d = 14 + rnd() * 190, k = 26 + rnd() * 42; s.position.set(Math.cos(a) * d, 120 + rnd() * 75, Math.sin(a) * d); s.scale.set(k, k * 0.6, 1); clouds.add(s); } high.add(clouds);
  const sp = []; for (let i = 0; i < 2600; i++) { const v = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(1500); sp.push(v.x, v.y, v.z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const sm = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }), stars = new THREE.Points(sg, sm); stars.frustumCulled = false; high.add(stars);
  const M = (color, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness, side: THREE.DoubleSide, fog: false }), white = M(0xf4f6f8), red = M(0xd22d2d), blue = M(0x2356b8, 0.5);
  const part = (g, m, p, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  const plane = new THREE.Group(); part(new THREE.CapsuleGeometry(1.1, 10, 8, 20).rotateX(Math.PI / 2), white, plane, 0, 0, 0); part(new THREE.BoxGeometry(14, 0.2, 2.2), white, plane, 0, -0.2, 0); part(new THREE.BoxGeometry(5, 0.15, 1.2), red, plane, 0, 0.6, -5.2); part(new THREE.BoxGeometry(0.2, 2.6, 1.6), red, plane, 0, 1.7, -5.2); for (const s of [-3, 3]) part(new THREE.CylinderGeometry(0.45, 0.4, 1.6, 14).rotateX(Math.PI / 2), red, plane, s, -0.8, 0.5); high.add(plane);
  const sat = new THREE.Group(); part(new THREE.BoxGeometry(1.4, 1.4, 1.8), M(0xe0b040, 0.8), sat, 0, 0, 0); for (const s of [-3.2, 3.2]) part(new THREE.BoxGeometry(4.2, 0.08, 1.5), blue, sat, s, 0, 0); part(new THREE.SphereGeometry(0.7, 18, 10, 0, 6.3, 0, 1.3), white, sat, 0, 0.6, 0); high.add(sat);
  high.visible = false; const base = scene.backgroundIntensity, fog = [scene.fog.near, scene.fog.far];
  return (t, y, cam) => {
    high.visible = y > 14; const sp = THREE.MathUtils.smoothstep(y, 215, 345); scene.backgroundIntensity = base * (1 - 0.97 * sp); sm.opacity = sp; cm.opacity = 0.9 * THREE.MathUtils.smoothstep(y, 30, 80); stars.position.copy(cam.position);
    scene.fog.near = fog[0] + y * 4; scene.fog.far = fog[1] + y * 9;
    let a = t * 0.35; plane.position.set(Math.sin(a) * 26, toScene(10000), Math.cos(a) * 26); plane.rotation.set(0, a + Math.PI / 2, -0.3); a = t * 0.22 + 2; sat.position.set(Math.sin(a) * 17, toScene(90000), Math.cos(a) * 17); sat.rotation.set(0.4, a, 0.2);
    const n = cam.userData.close ? 0.09 : y > 25 ? 0.5 : 0.06, f = y > 14 ? 2500 : 400; if (cam.near !== n || cam.far !== f) { cam.near = n; cam.far = f; cam.updateProjectionMatrix(); }
  };
}

export function buildParachute(scene) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const map = canvasTex(512, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = ['#7a2a9c', '#ffc928', '#e8412f', '#fff6e2'][i % 4]; c.fillRect(i * 32, 0, 32, 32); } });
  const top = new THREE.SphereGeometry(2.1, 64, 14, 0, Math.PI * 2, 0, 1.25), p = top.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) * 0.75 - 0.10 * r * Math.abs(Math.cos(a * 8)) + 1.9); } top.computeVertexNormals();
  const m = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.7 })); m.castShadow = true; g.add(m);
  const l = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; l.push(Math.cos(a) * 1.98, 2.35, Math.sin(a) * 1.98, (i > 3 && i < 12 ? -0.2 : 0.2), 0, 0); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xf5efe0 }))); return g;
}
