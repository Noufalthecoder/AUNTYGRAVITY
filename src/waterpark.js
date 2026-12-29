// Danger Water Park: a 62 m tower with three slides. Each slide is one curve; its banking, the rider's speed
// and the G-forces all come from the same physics, so the flume leans exactly where the water would push you.
import * as THREE from 'three';
import { waterKit } from './realwater.js';
import { deadTree, grave } from './haunt.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
export const PARK = V(84, 5.8, -136), TOP = 60;
const G = 9.8, DRAG = 0.0095, RUB = 0.03, DS = 0.35;

// "No Return": one entrance, a lava cave, then one of three ways out, chosen while you slide
const IN = [[0.5, 61.6, 4.5], [0.9, 61.1, 7.5], [2.6, 58, 14], [9, 51, 23], [20, 41.5, 30], [30, 28, 34], [35, 14, 34], [36, 2, 32.5], [35, -12, 29.5], [31, -25, 23], [23, -34, 15.5], [13, -37, 9.5], [5, -37.3, 5.6]];
const NR = { name: 'No Return', info: 'Underground. A different way out every time', fear: 6, R: 1.9, color: 0x9c1420, trim: 0x2a0608, pool: [10, -46], end: 'dark', mouth: 3, cave: 12, drag: 0.0042, fire: 1 };
const WAYS = [
  { ...NR, way: 'geyser', pts: [...IN, [-6, -38, 1], [-14, -39, -6], [-16, -40, -16], [-8, -41, -25], [6, -41, -29], [20, -40, -28], [31, -37, -27], [36, -26, -26], [36.5, -8, -26], [36.6, 5, -26.2], [36.8, 20, -27.5], [35, 29, -32], [30, 27.5, -38], [24.5, 15, -43], [19, 4, -45.6], [14.5, 1.75, -46], [8, 1.6, -46.3], [0, 1.55, -46.5]],
    level: 22, out: 22, air: [22, 28], boost: [[13, 19, 35], [19, 22, 28]], spin: [14, 18], shoot: 19, poolAt: 28, stop: 3.6 },
  { ...NR, way: 'backwards', pts: [...IN, [-6, -37, -1], [-14, -33, -9], [-20, -24, -18], [-23, -16.5, -27], [-24, -16, -32], [-21.5, -23, -36.5], [-15, -36, -38.5], [-3, -43, -37], [9, -42, -35], [21, -34, -33.5], [30, -21, -35], [34, -6, -39], [31.5, 4.5, -43], [27, 7.2, -45], [21.5, 4.2, -45.9], [15.5, 1.75, -46], [9, 1.6, -46.3], [1, 1.55, -46.5]],
    level: 25, out: 25, air: [25, 28], slowK: 3, boost: [[20, 24, 26]], slow: [15, 17, 2.6], off: [16, 18], back: [17, 24], poolAt: 28, stop: 3.6 },
  { ...NR, way: 'deadend', pts: [...IN, [-6, -36.4, 5], [-14, -36, 11], [-20, -36, 18], [-21.3, -37, 20.6], [-22, -47, 22.2], [-19, -53.5, 27], [-12, -55, 34], [-5.5, -48, 41], [-3.5, -30, 45], [-3.5, -8, 45.5], [-3.5, 8, 45], [-3.4, 15, 42], [-3.2, 13.5, 37], [-3.1, 6.5, 31.5], [-3, 1.95, 28], [-3, 1.65, 26], [-3, 1.55, 23.6]],
    level: 23, out: 23, air: [23, 27], boost: [[18, 22, 25]], slowK: 2.1, slow: [13, 16, 1.7], trap: 16, spin: [18, 21], poolAt: 27, stop: 5 },
];
// points: the path; marks: control-point numbers where something happens
export const RIDES = [
  { name: 'Cobra Coil', info: 'Fast circles, then the slide is missing', fear: 3, R: 1.15, color: 0xffb212, trim: 0xd8261c, pool: [-43, 14], end: 'open',
    pts: (() => { const p = [[4.3, 61.4, -2.3], [6.6, 60.9, -3.5], [11, 59.6, -5.6]], n = 28; for (let i = 0; i <= n; i++) { const u = i / n, a = -Math.PI / 2 + u * 3.5 * 2 * Math.PI, r = 9.5 - 2.5 * u; p.push([18 + r * Math.cos(a), 58.4 - 37 * Math.pow(u, 1.08), 3 + r * Math.sin(a)]); } return p.concat([[11, 18.6, 10.8], [4.5, 10, 12], [-2, 4.4, 12.8], [-7.5, 4.2, 13.3], [-12, 6.2, 13.6], [-18, 7.6, 13.8], [-24, 6.2, 14], [-29.5, 3.5, 14], [-35, 1.85, 14], [-41, 1.6, 14], [-50, 1.55, 14]]); })(),
    gap: [35, 37], level: 31, poolAt: 39 },
  { name: 'Black Hole', info: 'Giant dark tunnel. Do not trust it', fear: 5, R: 2.3, color: 0x3a1466, trim: 0x1c0a33, pool: [-3, 27], end: 'dark',
    pts: [[-4.3, 62.5, 0], [-7, 61.9, -0.4], [-10.8, 60, -1.2], [-17, 56.5, -3.5], [-24.5, 53.6, -10], [-27, 50.8, -19.5], [-21.5, 48.6, -28], [-12, 47.4, -31], [-5, 47.1, -31], [1, 46.9, -30.4], [5.6, 45.2, -29.6], [8, 40.5, -29], [8.6, 32, -28.6], [8.9, 25, -28.4], [10.2, 16.5, -28], [14.2, 10.6, -26.8], [20.5, 10.6, -23.6], [26, 16.5, -19.6], [30.5, 19.4, -14.5], [33.8, 16, -8.6], [35.4, 8.6, -2], [35.4, 4.6, 6], [32.4, 3.9, 14.5], [25.5, 3.3, 21.5], [16, 2.95, 25.8], [8, 2.8, 27], [0, 2.72, 27], [-10, 2.7, 27]],
    slow: [6, 9, 2.1], lightsOff: 7, eyes: 9, plunge: 10, spin: [14, 19], poolAt: 25 },
  { name: 'Death Drop', info: 'Trapdoor, 50 m straight down, then a loop', fear: 4, R: 1.2, color: 0x18b6d8, trim: 0xf2f6fa, pool: [-43, -15.5], end: 'glass',
    pts: [[0, 61.4, -5.2], [0, 56, -5.2], [-0.1, 46, -5.2], [-0.3, 34, -5.2], [-1, 21, -5.3], [-3.8, 10.6, -5.6], [-10, 4.6, -6.2], [-18, 3, -7], [-24.6, 6.2, -8], [-26.6, 12, -9], [-23.4, 17.6, -10], [-18, 19.4, -11], [-12.6, 17.6, -12], [-9.4, 12, -13], [-11.4, 6.2, -14], [-18, 3, -15], [-26, 2.5, -15.5], [-34, 1.8, -15.5], [-41, 1.6, -15.5], [-50, 1.55, -15.5]],
    hold: true, loop: 8, poolAt: 17 },
  WAYS[0],
];

// Even samples along a curve with speed, banking ("up") and heading at each.
export function track(def) {
  const c = new THREE.CatmullRomCurve3(def.pts.map((p) => V(...p)), false, 'centripetal'), M = def.pts.length * 90, raw = [], len = [0];
  for (let i = 0; i <= M; i++) { raw.push(c.getPoint(i / M)); if (i) len.push(len[i - 1] + raw[i].distanceTo(raw[i - 1])); }
  const L = len[M], n = Math.ceil(L / DS), P = [], T = [], U = [], W = [], k = [], at = def.pts.map((_, i) => len[Math.round(i / (def.pts.length - 1) * M)]);
  for (let i = 0, j = 0; i <= n; i++) { const s = i / n * L; while (j < M - 1 && len[j + 1] < s) j++; P.push(raw[j].clone().lerp(raw[j + 1], clamp((s - len[j]) / (len[j + 1] - len[j] || 1), 0, 1))); }
  for (let i = 0; i <= n; i++) T.push(P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  for (let i = 0; i <= n; i++) k.push(T[Math.min(n, i + 2)].clone().sub(T[Math.max(0, i - 2)]).divideScalar(L / n * (Math.min(n, i + 2) - Math.max(0, i - 2))));
  const gaps = def.gap ? [[at[def.gap[0]], at[def.gap[1]]]] : []; if (def.cave) { const c = P[Math.round(at[def.cave] / L * n)], near = P.map((p, i) => [i, p.distanceTo(c)]).filter((x) => x[1] < 9); gaps.push([near[0][0] * L / n, near.at(-1)[0] * L / n], [at[def.air[0]], at[def.air[1]]]); }
  const o = { def, L, n, ds: L / n, P, T, U, W, k, at, gaps }; let v = def.hold ? 0.5 : 2.5, up = V(0, 1, 0); if (Math.abs(T[0].y) > 0.9) up = V(1, 0, 0);
  for (let i = 0; i <= n; i++) {                                 // the same forces as the ride itself
    v = Math.max(1.5, v + accel(o, i * o.ds, v) * o.ds / Math.max(v, 1.5)); W.push(v);
    const lev = def.level && i * o.ds > at[def.level], a = V(0, -G, 0).addScaledVector(k[i], lev ? 0 : -v * v); a.addScaledVector(T[i], -a.dot(T[i])); const f = a.length();
    up.addScaledVector(T[i], -up.dot(T[i])).normalize(); if (f > 0.5) up.addScaledVector(a, -Math.min(1, o.ds / 2.4) * Math.min(1, f / 6) / f).addScaledVector(T[i], -up.dot(T[i])).normalize(); U.push(up.clone());
  }
  o.U0 = U.map((u) => u.clone()); o.base = def.base ?? PARK;
  for (const [a, b, turns] of def.rolls ?? []) for (let i = 0; i <= n; i++) { const u = clamp((i * o.ds - at[a]) / (at[b] - at[a]), 0, 1), w = Math.PI * 2 * turns * (u - 0.16 * Math.sin(Math.PI * 2 * u)); if (u > 0) U[i].applyAxisAngle(T[i], w); }
  return o;
}
const idx = (o, s) => clamp(s / o.ds, 0, o.n - 1e-3);
function accel(o, s, v) {
  if (o.def.pace) { if (s > o.at[o.def.poolAt]) return -Math.max(0.6, 1.3 * v); let w = 2; for (const [c, x] of o.def.pace) if (s >= o.at[c]) w = x; return clamp((w - v) * 1.3 - G * 0.25 * o.T[Math.floor(idx(o, s))].y, -17, 13); }
  const i = Math.floor(idx(o, s)), d = o.def, g = o.gaps.some((q) => s > q[0] && s < q[1]); let a = -G * o.T[i].y - (g ? 0.001 : d.drag ?? DRAG) * v * v - (g ? 0 : RUB * G);
  if (d.slow && s > o.at[d.slow[0]] && s < o.at[d.slow[1]] && v > d.slow[2]) a = Math.min(a, -(v - d.slow[2]) * (d.slowK ?? 1.4) - 0.2);
  if (d.boost) for (const [i, j, t] of d.boost) if (s > o.at[i] && s < o.at[j]) a = Math.max(a, clamp((t - v) * 3, 0, 32));
  if (s > o.at[d.poolAt]) a = Math.min(a, -(d.stop ?? 1.15) * v); else if (v < 2.4) a = Math.max(a, 1.6);     // the water always carries you
  return a;
}
export function sample(o, s, out) { const x = idx(o, s), i = Math.floor(x), f = x - i; out.p.lerpVectors(o.P[i], o.P[i + 1], f); out.t.lerpVectors(o.T[i], o.T[i + 1], f).normalize(); out.u.lerpVectors(o.U[i], o.U[i + 1], f).normalize(); out.k.lerpVectors(o.k[i], o.k[i + 1], f); return out; }

// a strip of tube wall between two angles (0 = the bottom); uv = (angle, metres)
export function sweep(o, i0, i1, R, a0, a1, na, step = 1) {
  const pos = [], nor = [], uv = [], ix = [], p = V(), s = V(), d = V(); let row = 0; const list = []; for (let i = i0; i < i1; i += step) list.push(i); list.push(i1);
  for (const i of list) { s.crossVectors(o.T[i], o.U[i]); for (let j = 0; j <= na; j++) { const a = a0 + (a1 - a0) * j / na; d.copy(o.U[i]).multiplyScalar(-Math.cos(a)).addScaledVector(s, Math.sin(a)); p.copy(o.P[i]).addScaledVector(d, R); pos.push(p.x, p.y, p.z); nor.push(-d.x, -d.y, -d.z); uv.push(a / 6.2832, i * o.ds); } if (row++) { const b = (row - 1) * (na + 1), c = b - na - 1; for (let j = 0; j < na; j++) ix.push(c + j, c + j + 1, b + j, b + j, c + j + 1, b + j + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
const VERT = 'varying vec2 vU; varying float vD; void main(){vU=uv; vec4 m=modelViewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m;}';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function buildPark(scene, sunDir, touch) {
  const g = new THREE.Group(); g.position.copy(PARK); scene.add(g);
  const std = (color, roughness = 0.5, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o }), steel = std(0xdfe5ea, 0.35, 0.6), dark = std(0x2a2f38, 0.6, 0.4), white = std(0xf4f6f8, 0.5), parts = new Map();
  const add = (geo, m, x = 0, y = 0, z = 0, q) => { const k = geo.index ? geo.toNonIndexed() : geo; if (q) k.applyQuaternion(q); k.translate(x, y, z); if (!parts.has(m)) parts.set(m, []); parts.get(m).push(k); };
  const rod = (a, b, r, m, n = 10) => { const d = b.clone().sub(a), l = d.length(), c = a.clone().add(b).multiplyScalar(0.5); add(new THREE.CylinderGeometry(r, r, l, n), m, c.x, c.y, c.z, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); };
  const uT = { value: 0 }, tracks = [...RIDES.slice(0, 3), ...WAYS].map(track);

  // ground: a round paved plaza
  const pave = canvas(512, 512, (c) => { c.fillStyle = '#d9c9a4'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const l = 68 + Math.random() * 12; c.fillStyle = `hsl(38 ${28 + Math.random() * 12}% ${l}%)`; c.fillRect(x * 64 - (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); } }); pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(34, 34);
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(56, 44, 60, 72, 1, true), std(0xb9a27a, 0.95)); m.position.y = -29.9; m.receiveShadow = true; g.add(m);
    const top = new THREE.Shape(); top.absarc(0, 0, 56, 0, Math.PI * 2); const seen = []; for (const o of tracks) for (let i = 1; i <= o.n; i++) if ((o.P[i].y > 0.1) !== (o.P[i - 1].y > 0.1)) { const p = o.P[i], r = (o.def.R + 0.1) / Math.max(0.6, Math.abs(o.T[i].y)); if (seen.some((q) => q.distanceTo(p) < 1)) continue; seen.push(p); const h = new THREE.Path(); h.absarc(p.x, -p.z, r, 0, Math.PI * 2, true); top.holes.push(h); }
    pave.repeat.set(0.3, 0.3); const f = new THREE.Mesh(new THREE.ShapeGeometry(top, 72).rotateX(-Math.PI / 2), std(0xffffff, 0.9, 0, { map: pave })); f.position.y = 0.1; f.receiveShadow = true; g.add(f); }

  // tower: lattice, floors, start platform
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) rod(V(x, 0, z), V(x, TOP, z), 0.2, steel);
  for (let y = 0; y < TOP - 1; y += 5) for (const [a, b] of [[[-2.5, -2.5], [2.5, -2.5]], [[2.5, -2.5], [2.5, 2.5]], [[2.5, 2.5], [-2.5, 2.5]], [[-2.5, 2.5], [-2.5, -2.5]]]) { rod(V(a[0], y, a[1]), V(b[0], y + 5, b[1]), 0.07, steel, 6); rod(V(b[0], y, b[1]), V(a[0], y + 5, a[1]), 0.07, steel, 6); rod(V(a[0], y + 5, a[1]), V(b[0], y + 5, b[1]), 0.09, steel, 6); }
  for (let i = 0; i < 240; i++) { const y = i * 0.25, a = i * 0.36; add(new THREE.BoxGeometry(1.5, 0.06, 0.42), dark, Math.cos(a) * 1.15, y, Math.sin(a) * 1.15, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a)); } rod(V(0, 0, 0), V(0, TOP, 0), 0.3, steel);
  add(new THREE.CylinderGeometry(4.3, 4.3, 0.3, 40), std(0x2f6f8f, 0.7), 0, TOP - 0.15, 0);
  for (let i = 0; i < 40; i++) { const a = (i + 0.5) / 40 * 6.2832, b = (i + 1.5) / 40 * 6.2832, p = V(Math.cos(a) * 4.2, TOP, Math.sin(a) * 4.2), q = V(Math.cos(b) * 4.2, TOP, Math.sin(b) * 4.2); if ([[1, -0.55], [-1, 0], [0, -1], [0.1, 1], [-0.62, 1]].some(([x, z]) => (p.x * x + p.z * z) / 4.2 / Math.hypot(x, z) > 0.93)) continue; rod(p, p.clone().setY(TOP + 1.05), 0.03, steel, 6); for (const h of [0.55, 1.05]) rod(p.clone().setY(TOP + h), q.clone().setY(TOP + h), 0.025, steel, 6); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) rod(V(x * 2.4, TOP, z * 2.4), V(x * 2.4, TOP + 4, z * 2.4), 0.08, steel); add(new THREE.ConeGeometry(5, 2.4, 12), std(0xd8261c, 0.5), 0, TOP + 5.2, 0); rod(V(0, TOP + 6, 0), V(0, TOP + 10, 0), 0.05, steel);

  // slides
  const glass = std(0x8fe6ff, 0.08, 0, { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }), tunnel = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT, uS: { value: 0 }, uOn: { value: 1 }, uSpin: { value: 0 }, uL: { value: new THREE.Vector2(0, 1) }, uFire: { value: 0 } }, vertexShader: VERT,
    fragmentShader: `uniform float uT,uS,uOn,uSpin,uFire; uniform vec2 uL; varying vec2 vU; varying float vD; ${NOISE} void main(){ float s=vU.y, a=vU.x*6.2832, d=abs(s-uS);
      float wet=.55*n(vec2(a*5.,s*1.1-uT*3.))+.45*n(vec2(a*16.,s*.5-uT*6.)); float seam=smoothstep(.06,.0,abs(fract(s/3.)-.5)*3.-.0);
      vec3 hue=.5+.5*cos(vec3(0.,2.1,4.2)+s*.045+uT*.25); float r=abs(fract(s/7.)-.5)*7.; float ring=exp(-r*r*38.)+.16*exp(-r*1.5);
      float sp=pow(.5+.5*sin(a*3.+s*.62-uT*5.),14.); vec3 c=vec3(.004,.006,.012)*(1.+4.*wet)+hue*ring*uOn*(1.-uSpin)*(1.3+1.1*wet)+vec3(1.6,.05,.02)*sp*uSpin*(.6+.8*wet); c-=.003*seam; float cr=n(vec2(a*2.6,s*.42))+.5*n(vec2(a*7.,s*1.3)); c+=vec3(2.2,.42,.05)*smoothstep(.10,.0,abs(cr-.78))*uFire*(.55+.45*sin(uT*3.+s*.5))*(.35+.65*uOn);
      c*=exp(-max(0.,vD)*.028); float day=exp(-(s-uL.x)*.16)+exp(-(uL.y-s)*.075); c+=vec3(.55,.75,.9)*day*(.35+.5*wet)*.8; gl_FragColor=vec4(c,1.);${END}` });
  const kit = waterKit(scene, sunDir, uT, touch), water = kit.slide(1), waterDark = kit.slide(0.045);
  const trims = [], rot = std(0x171214, 1), stone = std(0x6f7476, 0.95), spots = [];
  const fires = WAYS.map(() => { const m = tunnel.clone(); m.uniforms.uT = uT; m.uniforms.uFire.value = 1; return m; });
  tracks.forEach((o, no) => {
    const d = o.def, at = (c) => Math.round(o.at[c] / o.ds), pool = at(d.poolAt), way = d.way ? no - 3 : 0, spans = d.gap ? [[0, at(d.gap[0])], [at(d.gap[1]), pool]] : [[0, pool]], mat = std(d.color, 0.22, 0, { side: THREE.DoubleSide }), trim = new THREE.MeshStandardMaterial({ color: d.trim, roughness: 0.3, emissive: [0xff4a10, 0x8a1cff, 0x00b8ff, 0xff1428, 0xff1428, 0xff1428][no], emissiveIntensity: 0 }); trims.push(trim);
    for (const [a, b] of spans) {
      const mesh = (geo, m, sh = true) => { const x = new THREE.Mesh(geo, m); x.castShadow = x.receiveShadow = sh; g.add(x); return x; };
      if (d.way) {   // the shared entrance is built once, each way out separately
        const [q0, q1] = o.gaps[0].map((s) => Math.round(s / o.ds)), out = at(d.out), m0 = at(d.mouth), tun = o.tun = fires[way]; tun.uniforms.uL.value.set(o.at[d.mouth], o.at[d.out]); o.inside = [o.at[d.mouth], o.at[d.out]];
        if (!way) { mesh(sweep(o, 0, m0, d.R, -1.7, 1.7, 22), mat); mesh(sweep(o, 0, m0, d.R - 0.05, -0.98, 0.98, 16), water, false); for (const sd of [-1.7, 1.7]) mesh(sweep(o, 0, m0, d.R, sd - 0.06, sd + 0.06, 1), trim); }
        o.entry = mesh(sweep(o, m0, q0, d.R, -Math.PI, Math.PI, 36), tun, false); o.entry.visible = !way; o.exit = mesh(sweep(o, q1, out, d.R, -Math.PI, Math.PI, 36), tun, false); mesh(sweep(o, q1, out, d.R - 0.05, -0.98, 0.98, 14), waterDark, false); if (!way) mesh(sweep(o, m0, q0, d.R - 0.05, -0.98, 0.98, 14), waterDark, false);
        const up = (i) => o.P[i].y > -3; let e0 = m0; while (e0 < q0 && up(e0)) e0++; if (!way) mesh(sweep(o, m0, e0, d.R + 0.14, -Math.PI, Math.PI, 24, 2), mat); let e1 = out; while (e1 > q1 && up(e1)) e1--; mesh(sweep(o, e1, out, d.R + 0.14, -Math.PI, Math.PI, 24, 2), mat); for (const i of [out, ...(way ? [] : [m0])]) { const r = mesh(new THREE.TorusGeometry(d.R + 0.08, 0.2, 10, 32), trim); r.position.copy(o.P[i]); r.quaternion.setFromUnitVectors(V(0, 0, 1), o.T[i]); }
      }
      else if (d.end === 'dark') { o.tun = tunnel; const m0 = at(2); mesh(sweep(o, 0, m0, d.R, -1.7, 1.7, 22), mat); mesh(sweep(o, m0, b, d.R + 0.14, -Math.PI, Math.PI, 26, 2), mat); mesh(sweep(o, m0, b, d.R, -Math.PI, Math.PI, 40), tunnel, false); tunnel.uniforms.uL.value.set(o.at[2], b * o.ds); o.inside = [o.at[2], b * o.ds]; for (const [q, w] of [[0, m0, water], [m0, b, waterDark]].map(([i, j, w]) => [[i, j], w])) mesh(sweep(o, q[0], q[1], d.R - 0.05, -0.98, 0.98, 16), w, false); }
      else if (d.end === 'glass') { mesh(sweep(o, a, b, d.R, -Math.PI, Math.PI, 24), glass, false); mesh(sweep(o, a, b, d.R + 0.01, -0.9, 0.9, 12), mat); mesh(sweep(o, a, b, d.R - 0.04, -0.98, 0.98, 16), water, false); for (let i = a; i < b; i += 9) mesh(new THREE.TorusGeometry(d.R + 0.05, 0.06, 8, 28), trim).position.copy(o.P[i]) && g.children.at(-1).quaternion.setFromUnitVectors(V(0, 0, 1), o.T[i]); }
      else { mesh(sweep(o, a, b, d.R, -1.75, 1.75, 22), mat); mesh(sweep(o, a, b, d.R - 0.04, -0.98, 0.98, 16), water, false); for (const sd of [-1.75, 1.75]) mesh(sweep(o, a, b, d.R, sd - 0.05, sd + 0.05, 1), trim); }
    }
    // supports: straight poles to the ground wherever nothing is in the way
    for (let i = 14; i < pool - 6; i += 24) { if (way && i < at(13)) continue; if (d.way && i > at(d.out) - 4) continue; if (d.gap && i > at(d.gap[0]) - 2 && i < at(d.gap[1]) + 2) continue; const p = o.P[i], low = p.y - (d.R + 0.2); if (low < 1.5 || Math.hypot(p.x, p.z) < 4.6 || Math.abs(o.T[i].y) > 0.75) continue; if (tracks.some((q) => q.P.some((w) => w.y > -2 && w.y < p.y - 2.2 && Math.hypot(w.x - p.x, w.z - p.z) < q.def.R + 0.55))) continue; rod(V(p.x, 0, p.z), V(p.x, low + 0.1 - 0.35 * Math.abs(o.T[i].y), p.z), 0.17, steel); add(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 14), dark, p.x, 0.12, p.z); }
  });

  // the monster mouth at the tunnel entrance, and the eyes waiting in the dark
  const H = tracks[1], eyeM = new THREE.MeshBasicMaterial({ color: 0xff2408, toneMapped: false }), hole = new THREE.Group(), eyes = new THREE.Group();
  { const i = Math.round(H.at[2] / H.ds); hole.position.copy(H.P[i]); hole.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(H.T[i].clone().cross(H.U[i]), H.U[i], H.T[i].clone().negate())); g.add(hole); const skin = std(0x2c7a3a, 0.55), tooth = std(0xf6efdc, 0.35), put = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; hole.add(o); return o; };
    put(new THREE.TorusGeometry(2.75, 0.62, 18, 44), skin, 0, 0, 0.1); for (let k = 0; k < 15; k++) { const a = k / 14 * Math.PI; for (const s of [1, -1]) if (s > 0 || Math.abs(Math.cos(a)) > 0.55) put(new THREE.ConeGeometry(0.2, s > 0 ? 0.95 : 0.6, 8), tooth, Math.cos(a) * 2.3, Math.sin(a) * 2.3 * s, 0.35, 0, a * s + Math.PI / 2); }
    for (const s of [-1, 1]) { put(new THREE.SphereGeometry(0.85, 24, 16), skin, s * 1.5, 3.1, 0); put(new THREE.SphereGeometry(0.62, 24, 16), std(0xffe23a, 0.2, 0, { emissive: 0x8a6a00 }), s * 1.5, 3.2, 0.36); put(new THREE.BoxGeometry(0.13, 0.95, 0.2), dark, s * 1.5, 3.2, 0.93); } }
  { const i = Math.round((H.at[9] + 5) / H.ds), t = V(1, 0, 0.15).normalize(); eyes.position.copy(H.P[i]).addScaledVector(t, 0.5).add(V(0, 0.75, 0)); eyes.lookAt(eyes.position.clone().sub(t)); eyes.position.add(PARK); eyes.lookAt(eyes.position.clone().sub(t)); eyes.position.sub(PARK); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), eyeM); e.scale.set(1.5, 0.75, 0.4); e.rotation.z = s * 0.38; e.position.x = s * 0.62; eyes.add(e); } for (let k = 0; k < 11; k++) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 6), eyeM); e.position.set((k - 5) * 0.21, -0.75 + Math.pow((k - 5) / 5, 2) * 0.32, 0); e.rotation.z = k % 2 ? Math.PI : 0; eyes.add(e); } g.add(eyes); eyes.visible = false; }

  // the lava cave: a hollow rock with one way in and three ways out
  const N0 = tracks[3], cc = N0.P[Math.round(N0.at[12] / N0.ds)].clone(), mouths = [N0.P[Math.round(N0.gaps[0][0] / N0.ds)], ...tracks.slice(3).map((o) => o.P[Math.round(o.gaps[0][1] / o.ds)])].map((p) => p.clone().sub(cc)), caveM = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uT, uH: { value: mouths } }, vertexShader: 'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT; uniform vec3 uH[4]; varying vec3 vP; ${NOISE} void main(){ float rim=0.; for(int i=0;i<4;i++){ vec3 d=normalize(uH[i]); float r=length(vP-d*dot(vP,d)); if(dot(vP,d)>0.){ if(r<1.95) discard; rim+=exp(-(r-1.95)*2.6);} } vec2 q=vP.xz*.35+vP.y*.21; float f=n(q*2.)+.5*n(q*5.)+.25*n(q*13.); float low=smoothstep(-2.,-6.5,vP.y+f*1.2); vec3 c=vec3(.030,.016,.012)*(.4+f)+vec3(1.,.22,.03)*exp(-(vP.y+9.)*.32)*.45*f; vec2 l=vP.xz*.5+vec2(uT*.25,uT*.12); float lv=n(l)+.5*n(l*2.7-uT*.3); c=mix(c,mix(vec3(.35,.02,.0),vec3(3.2,1.1,.12),smoothstep(.45,1.05,lv)),low); c+=vec3(.25,.9,1.1)*rim*.28; gl_FragColor=vec4(c,1.);${END}` });
  { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(9.3, 6), caveM); s.position.copy(cc); g.add(s); }
  const wall = new THREE.Group(); { const o = tracks[5], i = Math.round((o.at[16] + 0.9) / o.ds), t = canvas(256, 256, (c) => { c.fillStyle = '#1a0c08'; c.fillRect(0, 0, 256, 256); for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${40 + Math.random() * 30 | 0},25,.25)`; c.fillRect(Math.random() * 256, Math.random() * 256, 26, 9); } c.textAlign = 'center'; c.fillStyle = '#ff3a1a'; c.font = '900 46px "Trebuchet MS",sans-serif'; c.fillText('DEAD', 128, 168); c.fillText('END', 128, 212); }), h = o.T[Math.round((o.at[15]) / o.ds)].clone().setY(0).normalize(); const m = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ map: t })); wall.add(m); wall.position.copy(o.P[Math.round(o.at[16] / o.ds)]).addScaledVector(h, 1.75).add(V(0, 0.5, 0)); wall.rotation.y = Math.atan2(-h.x, -h.z); g.add(wall); }

  // pools
  const rim = std(0xf2f5f7, 0.5), tile = std(0x2a86c8, 0.4), pw = kit.pool;
  for (const { pool: [x, z] } of RIDES.slice(0, 4)) { const w = 20, d = 8; for (const s of [-1, 1]) { add(new THREE.BoxGeometry(w + 1, 0.85, 0.5), rim, x, 0.42, z + s * (d / 2 + 0.25)); add(new THREE.BoxGeometry(0.5, s > 0 ? 0.3 : 0.85, d), rim, x + s * (w / 2 + 0.25), s > 0 ? 0.15 : 0.42, z); } add(new THREE.BoxGeometry(w, 0.05, d), tile, x, 0.13, z); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), pw); m.position.set(x, 0.66, z); g.add(m); }

  // umbrellas, loungers, flags, sign
  const cols = [0xe8323c, 0xffc21a, 0x2f86e0, 0x35b25a].map((c) => std(c, 0.7)); let k = 0;
  for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 20 + 31 * Math.sqrt((i + 0.5) / 46), x = Math.cos(a) * r, z = Math.sin(a) * r; if (RIDES.slice(0, 4).some((q) => Math.abs(x - q.pool[0]) < 13 && Math.abs(z - q.pool[1]) < 6.5) || tracks.some((q) => q.P.some((w) => w.y < 7 && w.y > -3 && Math.hypot(w.x - x, w.z - z) < 3.4))) continue; if (i % 5 !== 0) { if (i % 2) { const t = deadTree(i % 7 + 1); t.rotateY(i); t.scale(1.5, 1.5 + (i % 3) * 0.3, 1.5); add(t, rot, x, 0, z); } else for (let j = 0; j < 4; j++) { const q = grave(); q.rotateY(i + j * 0.4); q.rotateZ(0.12 * Math.sin(i * 3 + j)); add(q, stone, x + (j % 2) * 1.6 - 0.8, 0, z + (j >> 1) * 1.7 - 0.8); } spots.push([x, z, i]); continue; }
    const m = cols[k++ % 4]; rod(V(x, 0, z), V(x, 2.6, z), 0.04, white, 6); add(new THREE.ConeGeometry(1.5, 0.6, 10, 1), m, x, 2.6, z); for (const s of [-0.7, 0.7]) { add(new THREE.BoxGeometry(0.6, 0.1, 1.5), white, x + s, 0.38, z + 0.2); add(new THREE.BoxGeometry(0.6, 0.09, 0.75), m, x + s, 0.62, z - 0.8, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.8)); for (const l of [-0.4, 0.7]) add(new THREE.BoxGeometry(0.5, 0.36, 0.06), white, x + s, 0.2, z + l); } }
  { const t = canvas(1024, 320, (c) => { c.fillStyle = '#16102c'; c.fillRect(0, 0, 1024, 320); c.strokeStyle = '#ffc928'; c.lineWidth = 14; c.strokeRect(12, 12, 1000, 296); c.textAlign = 'center'; c.fillStyle = '#ffc928'; c.font = '900 italic 118px "Trebuchet MS",sans-serif'; c.fillText('DANGER', 512, 140); c.fillStyle = '#5fe3ff'; c.font = '900 italic 92px "Trebuchet MS",sans-serif'; c.fillText('WATER PARK', 512, 250); }), sm = new THREE.MeshBasicMaterial({ map: t }); for (const [x, z, r] of [[-3.05, 0, -Math.PI / 2], [0, 3.05, 0]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), sm); s.position.set(x * 1.02, 30, z * 1.02); s.rotation.y = r; g.add(s); } }
  for (const [m, l] of parts) { const o = new THREE.Mesh(mergeGeometries(l.map((q) => { q.deleteAttribute('uv'); return q; })), m); o.castShadow = o.receiveShadow = true; g.add(o); }

  // spray
  const sg = new THREE.Group(); sg.position.copy(PARK); sg.add(kit.spray); scene.add(sg); const emit = kit.emit;
  return {
    group: g, tracks, tunnel, eyes, wall, water, emit, kit, sg, trims, spots,
    update(dt) { uT.value += dt; kit.update(dt); },
  };
}

// The rider. ev(name, value) reports what happens so the game can play sounds and show messages.
const A = { p: V(), t: V(), u: V(), k: V() }, B = { p: V(), t: V(), u: V(), k: V() };
export class Rider {
  constructor(park, n, ev) { if (n === 3) { const last = park.last ?? -1; do { n = 3 + Math.floor(Math.random() * 3); } while (n === last); if (park.force !== undefined) n = 3 + park.force; park.last = n; park.tracks.slice(3, 6).forEach((o, i) => { o.entry.visible = i === n - 3; }); park.wall.visible = true; } else if (n > 3) n += 2; this.turn = this.tw = this.twT = 0; this.o = park.tracks[n]; this.base = this.o.base; this.sur = []; this.park = park; this.d = this.o.def; this.ev = ev; this.s = this.d.s0 ?? (this.d.hold ? 0.9 : 0.6); this.v = 0; this.phi = 0; this.om = 0; this.t = 0; this.top = 0; this.g = 1; this.hold = this.d.hold ? 1.6 + Math.random() * 2.6 : 1.1; this.done = {}; this.dark = 0; this.air = 0; this.wet = 0; this.pos = V(); this.up = V(0, 1, 0); this.fwd = V(0, 0, 1); this.side = V(); this.y0 = this.o.P[0].y; this.place();
    // surprises: different places and different kinds on every ride
    if (n < 6) { const o = this.o, d = this.d, end = o.at[d.poolAt] - 32, z = (q, m) => q && this.c > o.at[q[0]] - m && this.c < o.at[q[1]] + m; this.c = o.at[3]; while ((this.c += 15 + Math.random() * 24) < end) { if (o.gaps.some((q) => this.c > q[0] - 26 && this.c < q[1] + 8) || z(d.slow, 14) || z(d.off, 8) || (d.trap && this.c > o.at[13] && this.c < o.at[d.trap] + 14)) continue; const inn = o.inside && this.c > o.inside[0] + 6 && this.c < o.inside[1] - 36, l = inn ? ['twist', 'surge', 'ghost', 'twist', 'skull'] : ['surge', 'kick', 'ghost', 'kick']; const m = l.filter((x) => x !== this.sur.at(-1)?.[1]); this.sur.push([this.c, m[Math.floor(Math.random() * m.length)]]); } } }
  once(k, f) { if (!this.done[k]) { this.done[k] = true; f(); } }
  place() { sample(this.o, this.s, A); const S = this.side.crossVectors(A.t, A.u), ph = this.phi + this.tw, c = Math.cos(ph), n = Math.sin(ph); this.up.copy(A.u).multiplyScalar(c).addScaledVector(S, -n); this.pos.copy(A.p).addScaledVector(this.up, this.d.cart ? 0.62 : -(this.d.R - 0.17)).add(this.base); this.fwd.copy(A.t); if (this.turn > 0) { const a = Math.PI * this.turn; this.fwd.multiplyScalar(Math.cos(a)).addScaledVector(V().crossVectors(A.t, this.up), Math.sin(a)); } }
  step(dt, steer) {
    const o = this.o, d = this.d, at = o.at, K = this.park.kit; this.t += dt;
    if (this.hold > 0) { this.hold -= dt; this.once('hold', () => this.ev('hold')); if (this.hold <= 0) { this.t = 0; this.v = d.hold ? 0.5 : 2.6; this.ev('go'); } this.place(); return; }
    for (let i = 0; i < 2; i++) { const h = dt / 2; this.v = Math.max(0.05, this.v + accel(o, this.s, this.v) * h); this.s = Math.min(o.L - 0.5, this.s + this.v * h); }
    if (this.wait) this.v = Math.min(this.v, 0.06);
    this.top = Math.max(this.top, this.v); sample(o, this.s, A); const v = this.v, a = V(0, -G, 0).addScaledVector(A.k, -v * v); a.addScaledVector(A.t, -a.dot(A.t)); const S = V().crossVectors(A.t, A.u), f = a.length(), pool = this.s > at[d.poolAt];
    this.g += (f / G - this.g) * Math.min(1, dt * 6); this.gap = o.gaps.some((q) => this.s > q[0] && this.s < q[1]);
    // swinging up the walls: pushed by the turn, steered by you, pulled back by weight
    const eq = d.level && !d.river && this.s > at[d.level] ? 0 : Math.atan2(a.dot(S), -a.dot(A.u)), F = Math.min(f, 30); this.om += (-(F / d.R) * Math.sin(this.phi - eq) - this.om * 1.7 + steer * (3 + v * 0.35)) * dt; if (this.gap || pool) { this.om *= Math.exp(-dt * 3); this.phi *= Math.exp(-dt * 3); } this.phi = clamp(this.phi + this.om * dt, -1.25, 1.25); if (Math.abs(this.phi) >= 1.25) this.om *= -0.3;
    this.place();
    const inn = o.inside, tgt = inn ? smooth(this.s, inn[0] - 1, inn[0] + 7) * (1 - smooth(this.s, inn[1] - 14, inn[1])) : 0; this.dark = tgt; this.air += ((this.gap || (A.t.y < -0.8 && f < 5) ? 1 : 0) - this.air) * Math.min(1, dt * 7);
    if (d.way) { const u = o.tun.uniforms, on = (z) => !!z && this.s > at[z[0]] && this.s < at[z[1]], off = on(d.off), sp = on(d.spin), bk = on(d.back); u.uS.value = this.s; u.uOn.value += ((off ? 0 : 1) - u.uOn.value) * Math.min(1, dt * 5); u.uSpin.value += ((sp ? 1 : 0) - u.uSpin.value) * Math.min(1, dt * 4); this.turn = clamp(this.turn + (bk ? dt / 0.55 : -dt / 0.4), 0, 1);
      if (this.s > at[7]) this.once('under', () => this.ev('under')); if (this.s > o.gaps[0][0]) this.once('cave', () => this.ev('cave')); if (this.s > o.gaps[0][1]) this.once('way', () => this.ev('way', d.way)); if (off) this.once('off', () => this.ev('stall')); if (bk) this.once('bk', () => this.ev('backwards')); if (d.trap && this.s > at[14] + 2) this.once('dead', () => this.ev('deadend')); if (d.trap && this.s > at[d.trap] - 1.2) this.once('trap', () => { this.park.wall.visible = false; this.ev('trapdoor'); }); if (this.s > at[d.out] - 34) this.once('shoot', () => this.ev('shoot')); if (this.s > at[d.out]) this.once('sky', () => { K.lit.value = 1; K.crown(this.pos.clone().sub(PARK), A.t, v, d.way === 'geyser' ? 1.6 : 0.8); this.ev('sky'); }); }
    if (this.gap && !this.wasGap) this.ev('jump'); this.wasGap = this.gap;
    if (this.sur.length && this.s > this.sur[0][0]) { const k = this.sur.shift()[1]; if (k === 'twist') this.twT = 1; if (k === 'surge') { this.v += 5.5; K.crown(this.pos.clone().sub(PARK).addScaledVector(this.fwd, -1.2), A.t, v + 5, 0.5); } if (k === 'kick') this.om += Math.random() < 0.5 ? 8 : -8; this.ev('surprise', k); }
    if (this.twT > 0) { this.twT = Math.max(0, this.twT - dt / 1.15); const u = 1 - this.twT; this.tw = this.twT > 0 ? Math.PI * 2 * u * u * (3 - 2 * u) : 0; }
    if (d.cart) { this.dark = 0.35; const bk = this.s > at[d.back[0]] && this.s < at[d.back[1]]; this.turn = clamp(this.turn + (bk ? dt / 0.5 : -dt / 0.4), 0, 1); for (const k in d.m) if (this.s > at[d.m[k]]) this.once('m' + k, () => this.ev('mark', k)); }
    if (d.falls) d.falls.forEach((c, i) => { if (this.s > at[c] + 2) this.once('fall' + i, () => this.ev('falls')); }); if (d.last && this.s > at[d.last] + 1) this.once('big', () => this.ev('bigfall'));
    if (d.lightsOff) { const u = this.park.tunnel.uniforms, off = this.s > at[d.lightsOff] && this.s < at[d.plunge + 3], sp = this.s > at[d.spin[0]] && this.s < at[d.spin[1]]; u.uS.value = this.s; u.uOn.value += ((off ? 0 : 1) - u.uOn.value) * Math.min(1, dt * (off ? 5 : 3)); if (off && u.uOn.value > 0.1) u.uOn.value *= Math.random() < 0.25 ? 0.2 : 1; u.uSpin.value += ((sp ? 1 : 0) - u.uSpin.value) * Math.min(1, dt * 5);
      if (off) this.once('off', () => this.ev('lightsOff')); if (this.s > at[d.slow[1]] - 3.4) this.once('eyes', () => this.ev('eyes')); this.park.eyes.visible = !!this.done.eyes && this.s < at[d.eyes] + 5; if (this.s > at[d.plunge]) this.once('plunge', () => this.ev('plunge')); if (sp) this.once('spin', () => this.ev('spin')); if (this.s > inn[1] - 12) this.once('exit', () => this.ev('exit')); }
    if (this.gap && d.gap && !d.cart) this.once('gap', () => this.ev('gap')); if (d.gap && !d.cart && this.s > at[d.gap[1]]) this.once('back', () => this.ev('back')); if (d.loop && this.s > at[d.loop]) this.once('loop', () => this.ev('loop'));
    if (pool && !d.cart) this.once('splash', () => { this.wet = 1; this.ev('splash', v); const L = this.pos.clone().sub(PARK); K.crown(L, A.t, v, 1.5); K.hit(this.pos.x, this.pos.z, 1.3); });
    if (pool && !d.cart) { K.body.value.set(this.pos.x, this.pos.z, clamp(v / 7, 0, 1), 0); if (v > 1.6) for (const q of [-1, 1]) for (let i = 0; i < 2; i++) this.park.emit(this.pos.clone().sub(PARK).addScaledVector(S, q * 0.25), S.clone().multiplyScalar(q * (1 + v * 0.22)).addScaledVector(A.t, v * 0.5).add(V(0, 1 + v * 0.16, 0)), 1.1); }
    K.lit.value = 1 - 0.9 * this.dark; K.at.value.set(this.s, clamp(v / 9, 0, 1) * (1 - this.air), 0);
    this.wet = Math.max(0, this.wet - dt * 0.45);
    if (!this.gap && v > 4 && !d.cart) { if (Math.random() < v / 60) this.park.emit(this.pos.clone().sub(PARK).addScaledVector(this.fwd, 1.0), this.fwd.clone().multiplyScalar(v * 0.75).addScaledVector(this.up, 1.2), 1.5, true); for (let i = 0; i < (v > 14 ? 7 : 4); i++) this.park.emit(this.pos.clone().sub(PARK).addScaledVector(this.fwd, 0.9).addScaledVector(this.up, -0.05), this.fwd.clone().multiplyScalar(v * 0.8).addScaledVector(this.up, 1.6 + v * 0.05).addScaledVector(S, (Math.random() - 0.5) * 5), 1.6); }
    if (this.v < 0.75 && pool) this.once('end', () => this.ev('end'));
  }
  // in front of you, looking back at whatever is chasing you
  front(pos, quat, him, look) { sample(this.o, Math.min(this.o.L, this.s + 4.4 + this.v * 0.05), B); pos.copy(B.p).add(this.base).addScaledVector(B.u, -this.d.R + 1.9); const T = this.pos.clone().addScaledVector(this.up, 0.7).lerp(him, 0.45); quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, T, B.u)); if (look.x || look.y) quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(look.y, look.x, 0, 'YXZ'))); }
  // where a camera should be: inside your eyes, or following behind
  camera(first, look, pos, quat) {
    this.pl = clamp((this.pl ?? 0) + (this.done.splash ? 0.03 : 0), 0, 1); const o = this.o; if (first) { pos.copy(this.pos).addScaledVector(this.up, 0.66).addScaledVector(this.fwd, -0.12); pos.y += 0.35 * this.pl; } else { sample(o, Math.max(0, this.s - 4.6 - this.v * 0.05), B); pos.copy(B.p).addScaledVector(B.u, this.d.cart ? 2.2 : this.d.R > 2 ? 0.75 : 1.0).add(this.base); }
    sample(o, Math.min(o.L, this.s + 3 + this.v * 0.22), B); const T = B.p.clone().add(this.base).addScaledVector(this.up, this.d.cart ? 1.05 : this.d.river ? -this.d.R + 1.1 : first ? -0.1 : -0.35).lerp(this.pos.clone().addScaledVector(this.fwd, 6).addScaledVector(this.up, 0.5), first ? this.turn : 0), up = this.up.clone(); if (first) T.y -= 0.9 * this.pl; if (this.hold > 0) T.y -= 0.7; if (this.hold > 0 && this.d.hold) T.copy(pos).add(V(0.0, -0.9, -1));
    if (Math.abs(T.clone().sub(pos).normalize().dot(up)) > 0.97) up.copy(this.fwd).negate(); quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, T, up)); if (look.x || look.y) quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(look.y, look.x, 0, 'YXZ')));
  }
}
