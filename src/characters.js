// Player + Aunty: loading, motion-capture retargeting, posing and IK.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const P = 'mixamorig';                       // GLTFLoader strips the ':' from bone names
const loader = new GLTFLoader();
export const loadGLB = (url) => loader.loadAsync(url);

function bonesOf(root) {
  const b = {};
  root.traverse((o) => { if (o.isBone) b[o.name.replace(/^mixamorig:?/, '')] = o; });
  return b;
}
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const wp = (o) => o.getWorldPosition(new THREE.Vector3());

function prep(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;                 // skinned + morphing bounds are unreliable
    const m = o.material; m.fog = false;      // stays visible far up in the sky
    if (m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; }
    if (m.name === 'lashes' || m.name === 'brows') { m.alphaTest = 0.3; o.castShadow = false; }
    if (m.name === 'eyes') { m.alphaTest = 0.1; o.castShadow = false; }
    if (m.map) m.map.anisotropy = 8;
  });
}

// ---- retarget a Mixamo clip onto our MakeHuman skeleton -------------------
const CHILD = { LeftArm: 'LeftForeArm', RightArm: 'RightForeArm', LeftForeArm: 'LeftHand', RightForeArm: 'RightHand',
  LeftHand: 'LeftHandMiddle1', RightHand: 'RightHandMiddle1', LeftUpLeg: 'LeftLeg', RightUpLeg: 'RightLeg', LeftLeg: 'LeftFoot', RightLeg: 'RightFoot' };

const CLOSE_L = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.085), CLOSE_R = CLOSE_L.clone().invert();
function retarget(clip, srcRoot, tgtRoot, S, T, fps = 30) {
  srcRoot.updateMatrixWorld(true); tgtRoot.updateMatrixWorld(true);
  const names = Object.keys(T).filter((n) => S[n]);
  const map = {};
  for (const n of names) {
    const align = new THREE.Quaternion();
    const c = CHILD[n];
    if (c) align.setFromUnitVectors(wp(T[c]).sub(wp(T[n])).normalize(), wp(S[c]).sub(wp(S[n])).normalize());
    else if (n.includes('Hand')) align.copy(map[n.startsWith('Left') ? 'LeftHand' : 'RightHand']?.align ?? align);
    map[n] = { align, off: wq(S[n]).invert().multiply(align).multiply(wq(T[n])) };
  }
  const order = []; tgtRoot.traverse((o) => { if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); if (map[n]) order.push(n); } });
  const ratio = wp(T.Hips).y / wp(S.Hips).y, sHip0 = wp(S.Hips), tHip = T.Hips.position.clone();
  const parInv = wq(T.Hips.parent).invert();
  const mixer = new THREE.AnimationMixer(srcRoot); mixer.clipAction(clip).play();
  const N = Math.max(2, Math.round(clip.duration * fps)), times = [], q = {}, pos = [];
  order.forEach((n) => (q[n] = []));
  for (let i = 0; i <= N; i++) {
    const t = clip.duration * i / N; times.push(t);
    mixer.setTime(Math.min(t, clip.duration - 1e-4)); srcRoot.updateMatrixWorld(true);
    const world = {};
    for (const n of order) {
      const w = wq(S[n]).multiply(map[n].off); world[n] = w;
      if (/(UpLeg|Leg)$/.test(n)) w.premultiply(n.startsWith('Left') ? CLOSE_L : CLOSE_R);   // bring the stance in a little
      const pn = T[n].parent.name.replace(/^mixamorig:?/, '');
      const pw = world[pn] ?? wq(T[n].parent);
      const l = pw.clone().invert().multiply(w); q[n].push(l.x, l.y, l.z, l.w);
    }
    const d = wp(S.Hips).sub(sHip0).multiplyScalar(ratio); d.x *= 0.6; d.z = 0;
    d.applyQuaternion(parInv).add(tHip); pos.push(d.x, d.y, d.z);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(srcRoot);
  const tracks = order.map((n) => new THREE.QuaternionKeyframeTrack(T[n].name + '.quaternion', times, q[n]));
  tracks.push(new THREE.VectorKeyframeTrack(T.Hips.name + '.position', times, pos));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// ---- posing helpers: every rotation is given in model space ---------------
function rotWorld(b, q) {
  const w = q.clone().multiply(wq(b));
  b.quaternion.copy(wq(b.parent).invert().multiply(w)); b.updateMatrixWorld(true);
}
function aim(b, child, dir) {
  rotWorld(b, new THREE.Quaternion().setFromUnitVectors(wp(child).sub(wp(b)).normalize(), dir.clone().normalize()));
}
function frame(y, a) {
  y = y.clone().normalize(); const z = a.clone().addScaledVector(y, -a.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y, z, y.clone().cross(z)));
}

export class Player {
  static async load(url = 'assets/models/player.glb') {
    const [g, x] = await Promise.all([loadGLB(url), loadGLB('assets/models/Xbot.glb')]);
    return new Player(g, x);
  }
  constructor(g, x) {
    this.root = new THREE.Group(); this.model = g.scene; this.root.add(this.model); prep(this.model);
    const B = this.bones = bonesOf(this.model);
    this.rest = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, { q: b.quaternion.clone(), p: b.position.clone() }]));
    const S = bonesOf(x.scene);
    this.mixer = new THREE.AnimationMixer(this.model); this.act = {};
    for (const n of ['idle', 'walk', 'run']) {
      const c = retarget(x.animations.find((a) => a.name === n), x.scene, this.model, S, B);
      const a = this.act[n] = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(n === 'idle' ? 1 : 0);
    }
    this.w = { idle: 1, walk: 0, run: 0 };
    this.head = B.Head; this.sit = 0;
  }
  // Hip-relative grip point (model space: +Z forward, +Y up)
  buildSeat(grip) {
    const B = this.bones, r = this.rest;
    for (const n in B) { B[n].quaternion.copy(r[n].q); B[n].position.copy(r[n].p); }
    const par = this.root.parent; par?.remove(this.root);
    const keep = [this.root.position.clone(), this.root.quaternion.clone()];
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.updateMatrixWorld(true);
    rotWorld(B.Spine, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.10));
    for (const [s, x] of [['Left', 1], ['Right', -1]]) {
      aim(B[s + 'UpLeg'], B[s + 'Leg'], V(x * 0.36, -0.16, 0.92));
      aim(B[s + 'Leg'], B[s + 'Foot'], V(x * 0.02, -0.86, 0.50));
      aim(B[s + 'Foot'], B[s + 'ToeBase'], V(x * 0.22, -0.12, 0.95));
      const T = wp(B.Hips).add(V(x * grip.x, grip.y, grip.z)), sh = wp(B[s + 'Arm']);
      const a = wp(B[s + 'ForeArm']).distanceTo(sh), f = wp(B[s + 'Hand']).distanceTo(wp(B[s + 'ForeArm']));
      const W = T.add(V(x * 0.02, 0.045, -0.085)), dv = W.sub(sh), L = Math.min(dv.length(), (a + f) * 0.985), u = dv.normalize();
      const ca = (a * a + L * L - f * f) / (2 * a * L), pole = V(x * 0.8, -0.8, -0.1); pole.addScaledVector(u, -pole.dot(u)).normalize();
      const el = sh.clone().addScaledVector(u, a * ca).addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - ca * ca)));
      aim(B[s + 'Arm'], B[s + 'ForeArm'], el.clone().sub(sh)); aim(B[s + 'ForeArm'], B[s + 'Hand'], sh.clone().addScaledVector(u, L).sub(el));
      for (const [n, k] of [['ForeArm', 0.5], ['Hand', 1]]) {
        const y = wp(B[s + 'HandMiddle1']).sub(wp(B[s + 'Hand'])), ac = wp(B[s + 'HandIndex1']).sub(wp(B[s + 'HandPinky1']));
        let q = frame(V(0, -0.25, 1), V(-x, 0, 0)).multiply(frame(y, ac).invert());
        if (k < 1) {
          const ax = wp(B[s + 'Hand']).sub(wp(B[s + 'ForeArm'])).normalize();
          let t = 2 * Math.atan2(q.x * ax.x + q.y * ax.y + q.z * ax.z, q.w); t = Math.atan2(Math.sin(t), Math.cos(t));
          q = new THREE.Quaternion().setFromAxisAngle(ax, t * k);
        }
        rotWorld(B[s + n], q);
      }
      for (const fn of ['Index', 'Middle', 'Ring', 'Pinky']) [62, 82, 50].forEach((d, i) => rotWorld(B[`${s}Hand${fn}${i + 1}`], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), d * Math.PI / 180)));
      for (const i of [1, 2]) rotWorld(B[`${s}HandThumb${i}`], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.6));
    }
    this.seat = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.quaternion.clone()]));
    this.hip0 = wp(B.Hips);
    this.grip = wp(B.LeftHandMiddle2).add(wp(B.LeftHandMiddle3)).multiplyScalar(0.5).sub(this.hip0).add(V(0, 0.026, -0.003));   // centre of the closed fist
    // falling-through-the-sky pose
    for (const n in B) { B[n].quaternion.copy(r[n].q); B[n].position.copy(r[n].p); } this.root.updateMatrixWorld(true);
    for (const [s, x] of [['Left', 1], ['Right', -1]]) {
      aim(B[s + 'Arm'], B[s + 'ForeArm'], V(x * 0.75, 0.62, 0.2)); aim(B[s + 'ForeArm'], B[s + 'Hand'], V(x * 0.3, 0.95, 0.15));
      aim(B[s + 'UpLeg'], B[s + 'Leg'], V(x * 0.34, -0.9, 0.35)); aim(B[s + 'Leg'], B[s + 'Foot'], V(x * 0.1, -0.85, -0.5));
    }
    this.sky = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.quaternion.clone()])); this.fly = 0; this.flail = 1; this.ft = 0;
    // lying back on a water slide, feet first
    for (const n in B) { B[n].quaternion.copy(r[n].q); B[n].position.copy(r[n].p); } this.root.updateMatrixWorld(true);
    rotWorld(B.Spine, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.42)); rotWorld(B.Neck, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.38));
    for (const [s, x] of [['Left', 1], ['Right', -1]]) {
      aim(B[s + 'UpLeg'], B[s + 'Leg'], V(x * 0.10, 0.10, 1)); aim(B[s + 'Leg'], B[s + 'Foot'], V(x * 0.03, -0.10, 1)); aim(B[s + 'Foot'], B[s + 'ToeBase'], V(x * 0.12, 0.85, 0.5));
      aim(B[s + 'Arm'], B[s + 'ForeArm'], V(x * 0.62, -0.72, 0.12)); aim(B[s + 'ForeArm'], B[s + 'Hand'], V(x * 0.12, -0.12, 0.95));
    }
    this.slide = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.quaternion.clone()])); this.slideW = 0;
    this.root.position.copy(keep[0]); this.root.quaternion.copy(keep[1]); par?.add(this.root);
  }
  // raise the right hand and wave (w: 0..1)
  wave(w, t) {
    if (w <= 0.01) return; this.root.updateMatrixWorld(true); const B = this.bones, R = wq(this.root), was = ['RightArm', 'RightForeArm'].map((n) => B[n].quaternion.clone()), d = (x, y, z) => V(x, y, z).applyQuaternion(R);
    aim(B.RightArm, B.RightForeArm, d(-0.8, 0.35, 0.3)); aim(B.RightForeArm, B.RightHand, d(-0.25 + 0.4 * Math.sin(t * 9), 1, 0.2)); ['RightArm', 'RightForeArm'].forEach((n, i) => { const q = B[n].quaternion.clone(); B[n].quaternion.copy(was[i]).slerp(q, w); });
  }
  update(dt, speed, air) {
    const t = { idle: 0, walk: 0, run: 0 };
    if (speed < 1.7) { t.walk = speed / 1.7; t.idle = 1 - t.walk; } else { t.run = Math.min(1, (speed - 1.7) / 3); t.walk = 1 - t.run; }
    const k = 1 - Math.exp(-dt * 12);
    for (const n in t) { this.w[n] += (t[n] - this.w[n]) * k; this.act[n].setEffectiveWeight(this.w[n]); }
    // keep feet from sliding: match cycle rate to ground speed
    const wd = this.act.walk.getClip().duration, rd = this.act.run.getClip().duration;
    const cad = (air ? 0.25 : 1) * THREE.MathUtils.lerp(Math.max(0.6, speed / 1.55), Math.max(0.75, speed / 4.6), this.w.run);
    this.act.walk.setEffectiveTimeScale(cad); this.act.run.setEffectiveTimeScale(cad);
    if (this.w.run > 0.01 && this.w.walk > 0.01) this.act.run.time = (this.act.walk.time / wd) * rd;
    this.mixer.update(dt);
    if (this.slideW > 0) {   // braced on the slide, trembling with speed
      const T = this.ft += dt, j = this.shiver ?? 0, q = new THREE.Quaternion(), e = new THREE.Euler();
      for (const n in this.slide) { q.copy(this.slide[n]); const w = { LeftArm: 1, RightArm: -1, LeftUpLeg: 0.5, RightUpLeg: -0.5, Head: 0.4 }[n]; if (w) q.multiply(new THREE.Quaternion().setFromEuler(e.set(Math.sin(T * 23 + w * 3) * 0.05 * j, Math.sin(T * 17 + w) * 0.04 * j, Math.sin(T * 19 + w * 5) * 0.05 * j))); this.bones[n].quaternion.slerp(q, this.slideW); }
      this.bones.Hips.position.lerp(this.rest.Hips.p, this.slideW);
    }
    if (this.fly > 0) {
      this.ft += dt; const e = new THREE.Euler(), q = new THREE.Quaternion(), T = this.ft, f = this.flail;
      const wig = { LeftArm: [Math.sin(T * 13), 0, Math.cos(T * 11)], RightArm: [Math.cos(T * 12), 0, Math.sin(T * 14)], LeftUpLeg: [Math.sin(T * 10) * 1.3, 0, 0], RightUpLeg: [-Math.sin(T * 10) * 1.3, 0, 0], LeftLeg: [Math.cos(T * 10) * 0.7, 0, 0], RightLeg: [-Math.cos(T * 10) * 0.7, 0, 0], Head: [Math.sin(T * 7) * 0.3, Math.sin(T * 5) * 0.5, 0] };
      for (const n in this.sky) { q.copy(this.sky[n]); const w = wig[n]; if (w) q.multiply(new THREE.Quaternion().setFromEuler(e.set(w[0] * 0.45 * f, w[1] * 0.45 * f, w[2] * 0.45 * f))); this.bones[n].quaternion.slerp(q, this.fly); }
      this.bones.Hips.position.lerp(this.rest.Hips.p, this.fly);
    }
    if (this.sit > 0) {
      for (const n in this.seat) this.bones[n].quaternion.slerp(this.seat[n], this.sit);
      this.bones.Hips.position.lerp(this.rest.Hips.p, this.sit);
    }
  }
}

export class Aunty {
  static async load() { return new Aunty(await loadGLB('assets/models/aunty.glb')); }
  constructor(g) {
    this.root = g.scene; prep(this.root); this.bones = bonesOf(this.root);
    this.meshes = []; this.root.traverse((o) => { if (o.morphTargetInfluences) this.meshes.push(o); });
    this.root.updateMatrixWorld(true); this.hips = wp(this.bones.Hips);
    this.headRest = this.bones.Head.quaternion.clone(); this.neckRest = this.bones.Neck.quaternion.clone();
    this.legs = 0; this.shins = [this.bones.LeftLeg, this.bones.RightLeg].map((b) => [b, b.quaternion.clone()]);   // legs: 0 bent, 1 stretched out in front
    this.look = new THREE.Vector2(); this.m = { fat: 0, laugh: 0, blink: 0, angry: 0 };
    this.size = 0; this.laughT = 0; this.angryT = 0; this.blinkT = 2; this.time = 0;
  }
  laugh(s = 1.8) { this.laughT = s; this.angryT = 0; }
  // both arms stretched out to grab you (w: 0..1)
  reach(w, t) {
    const B = this.bones; this.arms ??= ['LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm'].map((n) => [B[n], B[n].quaternion.clone()]); for (const [b, q] of this.arms) b.quaternion.copy(q); if (w <= 0) return; this.root.updateMatrixWorld(true); const R = wq(this.root), d = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(R);
    for (const [s, n] of [[1, 'Left'], [-1, 'Right']]) { const g = 0.35 * Math.sin(t * 7 + s); aim(B[n + 'Arm'], B[n + 'ForeArm'], d(s * 0.55, 0.25 + g, 1)); aim(B[n + 'ForeArm'], B[n + 'Hand'], d(-s * 0.12, 0.3 - g, 1)); }
  }
  scold(s = 1.6) { this.angryT = s; this.laughT = 0; }
  update(dt, eye) {
    this.time += dt; const m = this.m, k = (r) => 1 - Math.exp(-dt * r);
    { const w = 2 / 0.75, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = m.fat - this.size, q = ((this.fv ?? 0) + w * d) * dt; this.fv = ((this.fv ?? 0) - w * q) * e; m.fat = this.size + (d + q) * e; }   // eases in and out
    this.laughT -= dt; this.angryT -= dt;
    m.laugh += ((this.laughT > 0 ? 0.62 + 0.18 * Math.sin(this.time * 17) : 0) - m.laugh) * k(12);
    m.angry += ((this.angryT > 0 ? 1 : 0) - m.angry) * k(9);
    this.blinkT -= dt; if (this.blinkT < -0.14) this.blinkT = 1.8 + Math.random() * 3;
    m.blink = this.blinkT < 0 ? Math.sin(Math.PI * -this.blinkT / 0.14) * (1 - m.laugh * 0.6) : 0;
    for (const o of this.meshes) for (const n in m) { const i = o.morphTargetDictionary[n]; if (i !== undefined) o.morphTargetInfluences[i] = m[n]; }
    // turn her head towards the player
    const inv = wq(this.root).invert(), d = eye.clone().sub(wp(this.bones.Head)).applyQuaternion(inv);
    const yaw = Math.abs(Math.atan2(d.x, d.z)) > 2.3 ? 0 : THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -1, 1);
    const pit = THREE.MathUtils.clamp(-Math.atan2(d.y - 0.12, Math.hypot(d.x, d.z)), -0.45, 0.4) + (this.laughT > 0 ? -0.10 + 0.05 * Math.sin(this.time * 17) : 0);
    this.look.x += (yaw - this.look.x) * k(4); this.look.y += (pit - this.look.y) * k(6);
    this.bones.Neck.quaternion.copy(this.neckRest); this.bones.Head.quaternion.copy(this.headRest); for (const [b, q] of this.shins) b.quaternion.copy(q); this.root.updateMatrixWorld(true);
    const w0 = wq(this.root), e = new THREE.Euler(0, 0, 0, 'YXZ');
    if (this.legs > 0.001) for (const [b] of this.shins) { e.set(-1.42 * this.legs, 0, 0); rotWorld(b, w0.clone().multiply(new THREE.Quaternion().setFromEuler(e)).multiply(w0.clone().invert())); }
    for (const [b, f] of [[this.bones.Neck, 0.4], [this.bones.Head, 0.6]]) {
      e.set(this.look.y * f, this.look.x * f, Math.sin(this.time * 0.9) * 0.03);
      rotWorld(b, w0.clone().multiply(new THREE.Quaternion().setFromEuler(e)).multiply(w0.clone().invert()));
    }
  }
}
