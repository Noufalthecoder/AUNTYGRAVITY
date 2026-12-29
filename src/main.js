// AuntyGravity: game loop, input, camera, seesaw.
import * as THREE from 'three';
import { Player, Aunty } from './characters.js';
import { buildWorld, buildSeesaw, groundAt, colliders, WATER_Y, EDGE } from './world.js';

import { auntyScale, auntyHeight, auntyLaunch, launchHeight, weightText, LEVELS, levelOf, ZONES, fmt, toScene, toMetres, buildSky, buildParachute } from './flight.js';

import { buildLaunchers, NAMES, CALL, SEAT } from './launchers.js';

import { sfx } from './audio.js';

import { paintLens } from './realwater.js';
import { buildNight, Spirits } from './haunt.js';
import { riverDef, trainDef, buildRiver, buildTrain } from './realms.js';
import { loadRaju, cloud, story, TRIP, SNAP, TEASERS, BRAIN, buildCable } from './helper.js';
import { track, sample, buildPark, Rider, RIDES, PARK, TOP as DECK } from './waterpark.js';

const $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp, V = (x, y, z) => new THREE.Vector3(x, y, z), damp = (r, dt) => 1 - Math.exp(-r * dt);
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const Q = touch ? { shadow: 1024, grass: 16000, refl: 256, reflEvery: 3, dpr: 1.25 } : { shadow: 2048, grass: 110000, refl: 512, reflEvery: 3, dpr: 1.5 };
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio, Q.dpr); renderer.setPixelRatio(dpr);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
document.body.prepend(renderer.domElement); const cv = renderer.domElement;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.06, 400);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

const FOODS = [['Laddu', 0xe89a1e, 0.07], ['Rasgulla', 0xf6efe2, 0.09], ['Samosa', 0xc9833a, 0.12], ['Gulab Jamun', 0x7a3416, 0.15]];
const LINES = { hello: ['Beta! Come, sit with Aunty!', 'Why so thin? Come here!', 'Arre, the seesaw is waiting!'], sit: ['Hold tight, beta!', 'Finally! Did you bring food?'], eat: ['Mmm! One more, beta!', 'So tasty! Hahaha!', 'Aunty is only tasting…', 'This is my diet food!'], bounce: ['Wheee! Hahaha!', 'Higher, beta, higher!'], full: ['Aunty is FULL POWER!'], leave: ['Going already? Eat first!'], air: ['AYYOOO!', 'I am FLYING!', 'Beta, what is this?!'], weak: ['Only this much? Hmph!'], miss: ['Beta, where did you go?!', 'Too slow! Run faster!'], slam: ['HAI-YAAA!', 'Fly, beta, FLY!', 'Aunty POWER!'], land: ['Again! Feed me more!', 'So thin, you fly like paper!', 'Higher next time, beta!'] };

const SEAT_Z = 1.32, GRIP = { x: 0.17, y: 0.27, z: 0.56 };
const S = { pos: V(3.6, 0, 6.2), vel: V(0, 0, 0), yaw: Math.PI * 1.17, vy: 0, ground: true, sit: 0, sitting: false, camYaw: 0.5, camPitch: 0.17, lookYaw: 0, lookPitch: 0, a: -0.1, av: 0, size: 0, t: 0, from: null, started: false, near: false, skyY: 0, k: 1, big: 0, hipZ: -SEAT_Z };
let park, rig, board, blob, player, aunty, world, saw, sky, chute, drops; const keys = new Set(), stick = new THREE.Vector2(), flying = [];

function say(kind, force) {
  if (!force && S.sayUntil > S.t) return; const l = LINES[kind]; $('say').textContent = l[Math.floor(Math.random() * l.length)]; $('say').classList.add('on'); S.sayUntil = S.t + 2.6;
}
function setHelp() { $('help').innerHTML = S.sitting ? '<b>Space</b> call the launcher<br><b>1–4</b> feed Aunty<br><b>X</b> change launcher · <b>C</b> view<br><b>E</b> get off' : '<b>W A S D</b> walk · <b>Shift</b> run<br><b>Space</b> jump · <b>Mouse</b> look<br><b>E</b> sit on the seesaw · <b>M</b> sound'; }
// ---- water park: menu on top of the tower -> ride -> splash -> menu
const fade = (f) => { const e = $('fade'); if (S.fading) return; S.fading = true; e.classList.add('on'); setTimeout(() => { f(); S.fading = false; setTimeout(() => e.classList.remove('on'), 90); }, 330); };
const idle = () => S.started && !S.fl && !S.r && !S.sitting && S.sit === 0;
// the two far-away rides are their own worlds: everything else is switched off while you are there
let realm = null, hid = [], river, train, night, spirits, realmKeep; RIDES.push(riverDef(), trainDef()); RIDES[4].s0 = 24;
function setRealm(k) {
  if (realm === k) return; if (realm) { for (const [o, v] of hid) o.visible = v; hid = []; river.g.visible = train.g.visible = false; if (aunty.root.parent !== rig) { rig.add(aunty.root); aunty.root.visible = true; aunty.root.quaternion.identity(); aunty.reach(0, 0); aunty.size = aunty.m.fat = S.size; saw.auntyHandle.visible = true; S.hf = -1; } }
  realm = k; document.body.classList.toggle('chase', k === 'river'); if (!k) return; for (const o of scene.children) if (!realmKeep.has(o) && !o.isLight) { hid.push([o, o.visible]); o.visible = false; }
  (k === 'river' ? river : train).g.visible = true; scene.add(aunty.root); saw.auntyHandle.visible = false; aunty.root.visible = false; aunty.size = aunty.m.fat = 1; aunty.legs = 1; night.k = 1;
}
const TR = [0, 1, 2, 3, 6, 7], realmOf = (n) => (n === 4 ? 'river' : n === 5 ? 'train' : null);
// Raju shows you a ride before you decide
function show(n) { const P = S.park; if (P?.mode !== 'menu' || S.fading) return; const f = () => { S.asking = true; P.show = n; P.ps = null; setRealm(realmOf(n)); tale.about(n); }; n > 3 ? fade(f) : f(); }
function unshow() { const f = () => { S.asking = false; if (S.park) S.park.show = null; setRealm(null); tale.menu(); }; realm ? fade(f) : f(); }
const PV = { p: V(), t: V(), u: V(), k: V() }, PW = { p: V(), t: V(), u: V(), k: V() };
function preview(dt) {
  const P = S.park, n = P.show, o = park.tracks[TR[n]], d = o.def, v = [15, 17, 13, 22, 24, 13][n], end = n === 5 ? o.at[d.m.loop] : o.at[d.poolAt]; const cut = P.ps === null || P.ps > end; if (cut) P.ps = n === 4 ? 30 : 2; P.ps += v * dt; if (n === 3) { let j = P.ps; while (j < o.at[d.out] && o.P[Math.floor(j / o.ds)].y < 4) j += 3; if (j > P.ps + 5) { P.ps = j; P.pc = true; } }
  const s = P.ps; sample(o, Math.min(o.L - 1, s), PV); sample(o, Math.min(o.L - 1, s + (n === 5 ? 6 : n === 4 ? 17 : 9)), PW); const a = PV.p, q = V(); if (n === 5) { q.copy(a).addScaledVector(PV.u, 1.35); PW.p.addScaledVector(PW.u, 1.0); } else if (n === 4) q.copy(a).add(V(0, 3.4, 0)); else { const h = Math.hypot(a.x, a.z) || 1; q.copy(a).add(V(a.x / h * 7.5, 4.2, a.z / h * 7.5)); }
  q.add(o.base); const m = new THREE.Matrix4().lookAt(q, PW.p.add(o.base), n === 5 ? PV.u : UP), z = new THREE.Quaternion().setFromRotationMatrix(m); if (cut || P.pc) { P.pc = false; camera.position.copy(q); camera.quaternion.copy(z); } else { camera.position.lerp(q, damp(7, dt)); camera.quaternion.slerp(z, damp(5, dt)); } if (S.lookYaw || S.lookPitch) { camera.quaternion.multiply(rq.setFromEuler(new THREE.Euler(S.lookPitch, S.lookYaw, 0, 'YXZ'))); S.lookYaw *= Math.exp(-dt * 2); S.lookPitch *= Math.exp(-dt * 2); }
}
// giant Aunty, sliding down the river behind you
const AP = { p: V(), t: V(), u: V(), k: V() }, auntyHead = V();
function putAunty(p, up, fwd, k) { const q = aunty.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, fwd), up, fwd)); aunty.root.scale.setScalar(k); aunty.root.position.copy(aunty.hips).multiplyScalar(-k).applyQuaternion(q).add(p).addScaledVector(up, 0.235 * k); aunty.root.visible = true; }
function chaseStep(dt, r) {
  const P = S.park, o = r.o; P.gap ??= 9.5; const u = clamp(r.s / o.L, 0, 1), live = r.hold <= 0 && !r.done.splash && !P.got; if (live) { P.gap = Math.min(11.5, P.gap - (S.qz ? 0.3 : 0.75 + 0.6 * u + 0.75 * Math.sin(S.t * 1.1)) * dt); if (r.t > 5 && !P.quiz) { P.quiz = true; auntyAsk(P); } if (P.gap < 3.6) { P.got = true; S.qz = null; toast('GOTCHA, BETA!'); sfx.play('scream'); sfx.play('haha', 1); shake = 0.5; cloud.hide(); $('card').innerHTML = '<small>AUNTY CAUGHT YOU!</small><b>HUG!</b><span>Tap faster next time</span>'; $('card').classList.add('on'); S.cardT = S.t + 3.6; S.rides = (S.rides ?? 0) + 1; setTimeout(() => { if (S.park === P) fade(parkMenu); }, 3300); } }
  if (r.done.splash) P.gap += (6 - P.gap) * damp(0.9, dt); if (P.got) { P.gap += (2.9 - P.gap) * damp(4, dt); r.v *= Math.exp(-dt * 1.6); }
  const s = Math.max(1, r.s - P.gap), k = 4.1 + 1.0 * u; sample(o, s, AP); const f = AP.t.clone(), up = V().crossVectors(f, V().crossVectors(UP, f)).normalize(), w = 0.10 * Math.sin(S.t * 2.7); up.applyAxisAngle(f, w); const pos = AP.p.clone().add(r.base).addScaledVector(AP.u, -o.def.R + 0.1 + 0.18 * Math.abs(Math.sin(S.t * 5))); putAunty(pos, up, f, k); aunty.reach(1, S.t);
  auntyHead.copy(aunty.bones.Head.getWorldPosition(rp)); const L = pos.clone().sub(PARK); for (let i = 0; i < 3; i++) park.emit(L.clone().addScaledVector(f, k * 0.75).add(V((Math.random() - 0.5) * k * 1.5, 0.4, 0)), f.clone().multiplyScalar(r.v * 0.8).add(V((Math.random() - 0.5) * 9, 3 + Math.random() * 5, 0)), 2, Math.random() < 0.5 ? 2 : false);
  P.stomp = (P.stomp ?? 1) - dt; if (live && P.stomp < 0) { P.stomp = clamp(P.gap * 0.11, 0.35, 1.2); sfx.play('heart'); shake = Math.max(shake, 0.16 * clamp(1.4 - P.gap / 9, 0, 1)); } P.yell = (P.yell ?? 3.5) - (S.qz ? 0 : dt); if (live && P.yell < 0) { P.yell = 4.2 + Math.random() * 2.5; aunty.laugh(2); sfx.play(Math.random() < 0.5 ? 'haha' : 'auntyUp', 1); if (P.gap > 6) toast(['“BETA! COME HERE!”', '“ONE MORE LADDU!”', '“AUNTY WANTS A HUG!”', '“DO NOT RUN FROM AUNTY!”'][Math.floor(Math.random() * 4)]); else toast('SWIM! SWIM! SWIM!'); }
}
function swim() { const P = S.park, r = P.r; if (P.got || r.hold > 0 || r.done.splash) return; P.gap += 0.62; r.v += 0.3; sfx.play('wet'); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) park.emit(r.pos.clone().sub(PARK).addScaledVector(r.side, q * 0.6), r.fwd.clone().multiplyScalar(r.v * 0.7).addScaledVector(r.up, 2.5).addScaledVector(r.side, q * 2), 1.5); }
// brain teasers: a shuffled deck, so nothing comes back until all have been asked
const mixUp = (l) => { const a = l.slice(); for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, asked = new Set();
function draw(l) { let f = l.filter((t) => !asked.has(t)); if (!f.length) { for (const t of l) asked.delete(t); f = l; } const t = f[Math.floor(Math.random() * f.length)]; asked.add(t); return t; }
function setBar(k) { $('cloud').children[3].style.transform = `scaleX(${clamp(k, 0, 1)})`; }
// ask one question; done(right, question) is called once, also when the time is over
function quiz(t, secs, done, o = {}) { const z = S.qz = { t, left: secs, all: secs, done, text: (o.pre ?? '') + t.q }; cloud.show(z.text, mixUp(t.o).map((x) => [x, () => { if (S.qz === z) { S.qz = null; done(x === t.a, t); } }]), o); $('cloud').classList.add('timed'); setBar(1); }
function quizStep(dt) { const z = S.qz; if (!z) return; if (!cloud.on || cloud.text !== z.text) { S.qz = null; return; } if (!cloud.ready) return; const w = Math.ceil(z.left); z.left -= dt; setBar(z.left / z.all); if (Math.ceil(z.left) !== w && z.left < 10) sfx.play(z.left < 5 ? 'heart' : 'tick'); if (z.left <= 0) { S.qz = null; cloud.hide(); z.done(false, z.t, true); } }
// Raju's Brain Game: keep going until you stop
function brain() { S.bg = { n: 0, ok: 0, row: 0 }; nextBrain(); }
function nextBrain() {
  const g = S.bg; g.n++; quiz(draw(BRAIN), 30, (ok, t, late) => {
    if (ok) { g.ok++; g.row++; S.brow = Math.max(S.brow ?? 0, g.row); sfx.play(g.row % 5 ? 'ding' : 'record'); } else { g.row = 0; sfx.play('thud'); }
    const say = ok ? (g.row >= 5 ? 'FIVE OR MORE IN A ROW! Are you a professor?' : ['Correct!', 'Yes! Big brain, thin legs!', 'Right! I am a little bit scared of you.'][g.ok % 3]) : `${late ? 'Too slow!' : 'Wrong!'} It is: ${t.a}.`;
    cloud.show(`${say} ${t.w} Score: ${g.ok} of ${g.n}. Best row: ${S.brow ?? 0}.`, [['Next one!', nextBrain], ['Enough, my head is hot', () => { if (S.park) tale.menu(); }]]);
  }, { pre: `Number ${g.n}. ` });
}
// the skull that stops the Ghost Train, and Aunty's question on the river
function skullAsk(P) { const r = P.r; if (S.park !== P || r.done.mback) return; r.wait = true; sfx.play('whisper'); quiz(draw(BRAIN.filter((t) => t.s)), 14, (ok, t) => { if (S.park !== P) return; r.wait = false; if (ok) { P.black = false; P.skull = true; sfx.play('record'); toast('THE SKULL IS ANGRY!'); } else { toast('IT WAS: ' + t.a.toUpperCase()); sfx.play('evil'); spirits.lunge(2); setTimeout(() => sfx.play('scream'), 300); shake = 0.5; } }, { fix: true, who: 'THE SKULL', pre: 'ANSWER, OR STAY HERE FOREVER! ' }); }
function auntyAsk(P) { quiz(draw(BRAIN.filter((t) => t.s)), 9, (ok, t) => { if (S.park !== P || P.got) return; if (ok) { P.gap = 11.5; P.r.v += 3; sfx.play('record'); toast('CORRECT! SHE IS THINKING…'); aunty.scold(2.5); } else { P.gap = Math.max(4.6, P.gap - 3); toast('IT WAS: ' + t.a.toUpperCase()); sfx.play('haha', 1); shake = 0.3; } }, { fix: true, who: 'AUNTY' }); }
// the brain teaser on the breaking rope
function tease() { const P = S.park, t = draw(P.miss ? BRAIN.filter((x) => x.s) : TEASERS); const o = mixUp(t.o); P.tz = t; P.left = P.all = 14; cloud.show(t.q, o.map((x) => [x, () => answer(x === t.a)])); $('cloud').classList.add('timed'); $('cloud').children[3].style.transform = 'scaleX(1)'; }
function answer(ok) {
  const P = S.park; if (P?.mode !== 'cable') return; P.left = 0; if (ok) { P.safe = true; sfx.play('record'); toast('CORRECT!'); cloud.show(['Genius! You saved my lunch! I mean, our lives.', 'Correct! Hold on, the rope is pulling us up!'][P.miss ? 1 : 0], [], { hold: 1.8 }); return; }
  P.miss = (P.miss ?? 0) + 1; P.low -= 8; P.caught = false; cable.dv = Math.min(cable.dv, -1); cable.rv = P.miss % 2 ? -2.0 : 2.1; shake = 0.5; night.next = 0; sfx.play('trap'); sfx.play('scream'); toast(P.miss > 2 ? 'THE ROPE IS GONE!' : 'WRONG!');
  if (P.miss > 2) { P.low = -400; cloud.hide(); S.fell = true; setTimeout(() => { if (S.park === P) fade(parkMenu); }, 1900); } else { cloud.show('NO! It was: ' + P.tz.a + '! One more strand is gone!', [], { hold: 1.2 }); P.ask = P.t + 3.0; }
}
function parkMenu() { setRealm(null); night.k = 1; $('jump').textContent = 'JUMP'; $('zone').classList.remove('on'); S.been = true; S.asking = false; document.body.classList.remove('ask', 'cab'); tale.menu(); S.park = { mode: 'menu', t: 0 }; S.pos.copy(PARK).add(V(1.6, DECK, 1.9)); S.vel.set(0, 0, 0); S.yaw = 0.6; S.landed = S.near = false; S.lookYaw = S.lookPitch = 0; document.body.classList.add('park', 'pick'); document.body.classList.remove('riding'); $('card').classList.remove('on'); $('help').innerHTML = ''; }
// Raju waits beside the seesaw, rides the cable car with you and talks all the way
let raju, cable, tale; const RJ = V(7.2, 0, -0.9), RD = V(-0.5, DECK, 2.3).add(PARK), lens = () => { const e = $('lens'); e.classList.remove('on'); void e.offsetWidth; if (!S.out) e.classList.add('on'); };
function talk() { if (cloud.on && !cloud.radio) return cloud.finish(); tale.talk(); S.yaw = Math.atan2(RJ.x - S.pos.x, RJ.z - S.pos.z); }
function meet() { S.pos.set(RJ.x - 1.35, 0, RJ.z + 1.0); S.pos.y = groundAt(S.pos.x, S.pos.z); S.vel.set(0, 0, 0); S.vy = 0; S.ground = true; S.landed = false; talk(); S.camYaw = S.yaw + Math.PI + (camera.aspect < 1 ? 0.42 : 0.95); S.camPitch = 0.12; first = true; }
function cableStart() { S.park = { mode: 'cable', t: 0, u: 0.012, line: 0 }; cable.drop = cable.dv = cable.roll = cable.rv = 0; S.vel.set(0, 0, 0); S.landed = S.near = false; S.lookYaw = S.lookPitch = 0; cloud.hide(); document.body.classList.add('park', 'cab'); $('card').classList.remove('on'); $('help').innerHTML = '<b>Mouse</b> look around<br><b>Space</b> skip the trip'; sfx.play('clunk'); }
function cableStep(dt) {
  const P = S.park, big = S.size > 0.5; P.t += dt; const hang = P.snap !== undefined && !P.safe; if (!hang) P.u = Math.min(0.988, P.u + dt / 21 * Math.min(1, 0.15 + P.t * 0.4) * (0.25 + 0.75 * clamp((0.988 - P.u) / 0.08, 0, 1)));
  if (!hang && !cloud.on && P.line < TRIP.length && P.u >= TRIP[P.line][0]) { const t = TRIP[P.line++][1]; cloud.show(typeof t === 'function' ? t(big) : t, [], { hold: 1.9 }); }
  if (P.snap === undefined && P.u > SNAP) { P.snap = P.t; P.low = -6.5; P.ask = P.t + 2.3; cable.rv = 1.7; night.next = 0.1; sfx.play('trap'); sfx.play('scream'); shake = 0.45; cloud.hide(); toast('THE ROPE IS BREAKING!'); }
  if (hang) { if (P.ask && P.t > P.ask) { P.ask = 0; tease(); } if ((P.cr = (P.cr ?? 1) - dt) < 0) { P.cr = 1.3 + Math.random(); sfx.play('creak'); cable.rv += (Math.random() - 0.5) * 0.9; } if (P.left > 0 && cloud.ready) { const w = Math.ceil(P.left); P.left -= dt; $('cloud').children[3].style.transform = `scaleX(${clamp(P.left / P.all, 0, 1)})`; if (Math.ceil(P.left) !== w) sfx.play(P.left < 6 ? 'heart' : 'tick'); if (P.left <= 0) { cloud.hide(); answer(false); } } }
  if (P.snap !== undefined) { const goal = P.low * (P.safe ? 1 - THREE.MathUtils.smoothstep(P.u, SNAP + 0.01, 0.9) : 1); if (!P.caught && cable.drop > P.low) cable.dv -= 9.8 * dt; else { if (!P.caught) { P.caught = true; shake = 0.35; sfx.play('clunk'); sfx.play('thud'); cable.rv -= 1.2; } cable.dv += ((goal - cable.drop) * 30 - cable.dv * 4.5) * dt; } cable.drop = Math.min(0, cable.drop + cable.dv * dt); }
  cable.set(P.u, dt, S.t); cable.car.updateMatrixWorld(true); const e = P.snap !== undefined && !P.caught ? 1 : 0; player.fly += ((e ? 0.55 : 0) - player.fly) * damp(9, dt); player.flail = 1; player.slideW = 0;
  for (const [c, x, y] of [[player, -0.55, 0.5], [raju, 0.55, -0.35]]) { c.root.position.set(x, 0.05, 0).applyMatrix4(cable.car.matrixWorld); c.root.quaternion.copy(cable.car.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(UP, y)); } S.pos.copy(player.root.position); mood(0);
  if (P.u >= 0.985 && !P.end) { P.end = true; sfx.play('clunk'); setTimeout(() => { if (S.park === P) fade(parkMenu); }, 1100); }
}
function rajuStep(dt) {
  const P = S.park, d = Math.hypot(S.pos.x - RJ.x, S.pos.z - RJ.z); let w = 0, yaw; const o = raju.root;
  if (!P) { o.position.copy(RJ); yaw = d < 12 ? Math.atan2(S.pos.x - RJ.x, S.pos.z - RJ.z) : -1.2; w = idle() && !cloud.on && d < 11 && d > 2.6 ? 1 : 0; if (cloud.on && !cloud.radio && d > 5.5) cloud.hide(); S.rnear = idle() && d < 2.5; if (S.rnear && !cloud.on && !S.met) { S.met = true; tale.talk(); } if (d < 6) S.hi = Math.max(S.hi ?? 0, S.t + 4); cable.rest(); }
  else if (P.mode === 'ride' && realm) { const q = P.r.o; if (realm === 'train') o.position.copy(train.at(9, 1.75, -0.3)).add(P.r.base); else o.position.set(0, -500, 0); yaw = -1.57; w = 1; }
  else if (P.mode === 'ride') { const q = P.r.o, t = q.T[0], h = Math.abs(t.y) > 0.8 ? V(0, 0, -1) : V(t.x, 0, t.z).normalize(); o.position.copy(q.P[0]).setY(DECK).addScaledVector(h, -1.25).add(PARK); yaw = Math.atan2(h.x, h.z); w = P.r.t > 0.1 && P.r.t < 4 && P.r.hold <= 0 ? 1 : 0; }
  else if (P.mode === 'menu') { o.position.copy(RD); yaw = Math.atan2(S.pos.x - RD.x, S.pos.z - RD.z); }
  if (yaw !== undefined) { raju.y = (raju.y ?? yaw) + Math.atan2(Math.sin(yaw - (raju.y ?? yaw)), Math.cos(yaw - (raju.y ?? yaw))) * damp(5, dt); o.quaternion.setFromAxisAngle(UP, raju.y); }
  o.visible = o.position.distanceToSquared(camera.position) < 3600; if (o.visible) { raju.update(dt, 0, false); raju.wv = (raju.wv ?? 0) + (w - (raju.wv ?? 0)) * damp(5, dt); raju.wave(raju.wv, S.t); o.updateMatrixWorld(true); }
  cloud.update(dt, () => sfx.play('blip')); quizStep(dt); if (cloud.on) { camera.updateMatrixWorld(); cloud.place(raju.bones.Head.getWorldPosition(rp).add(V(0, 0.42, 0)), camera); }
}
function parkToggle() { if (S.park) { if (S.park.mode === 'cable') return fade(parkMenu); if (S.asking) return unshow(); if (S.park.mode === 'menu') fade(parkLeave); else if (S.park.mode === 'ride') fade(parkMenu); } else if (idle()) fade(meet); }
function parkLeave() { setRealm(null); night.k = 0; cloud.hide(); S.asking = false; document.body.classList.remove('ask', 'cab'); S.park = null; S.out = false; park.eyes.visible = false; mood(0); S.pos.set(3.6, groundAt(3.6, 6.2), 6.2); S.vel.set(0, 0, 0); S.vy = 0; S.ground = true; S.yaw = Math.PI * 1.17; S.camYaw = 0.5; S.camPitch = 0.17; S.lookYaw = S.lookPitch = 0; S.skyY = 0; player.slideW = player.fly = 0; document.body.classList.remove('park', 'pick', 'riding'); first = true; setHelp(); }
function rideStart(n) { if (S.park?.mode !== 'menu') return; fade(() => { cloud.hide(); S.asking = false; document.body.classList.remove('ask'); setRealm(realmOf(n)); S.out = false; S.park = { mode: 'ride', n, r: new Rider(park, n, (e, v) => rideEvent(e, v)), beat: 0 }; $('jump').textContent = n === 4 ? 'SWIM!' : 'JUMP'; S.lookYaw = S.lookPitch = 0; document.body.classList.remove('pick'); document.body.classList.add('riding'); $('help').innerHTML = n === 5 ? '<b>Mouse</b> look around, if you dare<br><b>C</b> view · <b>P</b> stop' : (n === 4 ? '<b>Space</b> tap fast to swim away from Aunty!<br>' : '') + '<b>A D</b> lean into the turns<br><b>Mouse</b> look · <b>C</b> view · <b>P</b> stop'; }); }
function rideEvent(e, v) {
  const P = S.park, r = P.r, R = tale.radio;
  if (e === 'under') { R('You are underground now! My radio... krrr...', 0.3); sfx.play('whoosh'); } if (e === 'cave') { cloud.hide(); toast('LAVA!'); sfx.play('roar'); shake = 0.25; }
  if (e === 'way') { sfx.play('clunk'); toast('IT CHOSE A PATH…'); } if (e === 'stall') { sfx.play('clunk'); P.dread = true; R('Hmm. It stopped. That is new.', 1.2); }
  if (e === 'backwards') { P.dread = false; cloud.hide(); toast('BACKWARDS!'); sfx.play('roar'); sfx.play('scream'); shake = 0.45; } if (e === 'deadend') { P.dread = true; R('Oops. Wrong pipe.', 1.4); sfx.play('creak'); }
  if (e === 'trapdoor') { P.dread = false; cloud.hide(); sfx.play('trap'); sfx.play('scream'); shake = 0.45; } if (e === 'shoot') { sfx.play('geyser'); shake = 0.3; } if (e === 'sky') { sfx.play('whoosh'); sfx.play('splash', 0.7); sfx.play('manUp', 0.9); toast(r.d.way === 'geyser' ? 'GEYSER!' : 'YOU ARE OUT!'); sfx.play('scream'); lens(); }
  if (e === 'jump') { sfx.play('scream'); shake = Math.max(shake, 0.12); if (r.d.cart) toast('THERE IS NO BRIDGE!'); }
  if (e === 'surprise') { if (v === 'twist') { sfx.play('scream'); sfx.play('whoosh'); shake = 0.2; } if (v === 'surge') { sfx.play('splash', 0.8); sfx.play('whoosh'); shake = 0.3; lens(); if (Math.random() < 0.5) sfx.play('scream'); } if (v === 'kick') { sfx.play('thud'); sfx.play('splash', 0.4); shake = 0.35; } if (v === 'ghost' || v === 'skull') { spirits.lunge(v === 'skull' ? 2 : 0); sfx.play('wail'); if (v === 'skull') sfx.play('evil'); setTimeout(() => sfx.play('scream'), 350); shake = 0.25; } }
  if (e === 'falls' || e === 'bigfall') { sfx.play('scream'); sfx.play('splash', 1); toast(e === 'falls' ? 'WATERFALL!' : 'THE END OF THE RIVER!'); lens(); shake = 0.3; }
  if (e === 'mark') trainMark(v, P, R);
  if (e === 'go' && !r.d.hold) { R(P.n === 4 ? 'Do not look behind you! ...Okay, look. SWIM!' : P.n === 5 ? 'Hands inside the cart. Things bite.' : 'Bye bye! Say hello to the water!', 1.4); if (P.n === 5) sfx.play('clunk'); } if (e === 'lightsOff') R('Raju here. The power is gone. Stay calm. I am not calm.', 1.0); if (e === 'gap') R('There! That is the missing piece!', 1.0); if (e === 'splash') R(['You are alive! I owe my brother ten rupees.', 'Again! Again!', 'Is that your slipper?'][Math.floor(Math.random() * 3)], 2.2);
  if (e === 'hold') { if (r.d.hold) { toast('Ready… 3'); P.count = 3; } else toast(r.d.name + '!'); }
  if (e === 'go') { if (r.d.hold) { sfx.play('trap'); shake = 0.25; $('zone').classList.remove('on'); } else sfx.play('splash', 0.2); if (r.d.hold) setTimeout(() => sfx.play('scream'), 160); }
  if (e === 'lightsOff') { sfx.play('clunk'); toast('Why did it stop…?'); P.dread = true; } if (e === 'eyes') { sfx.play('roar'); shake = 0.3; }
  if (e === 'plunge') { P.dread = false; sfx.play('trap'); sfx.play('scream'); shake = 0.35; } if (e === 'spin') sfx.play('manUp', 0.5); if (e === 'exit') sfx.play('whoosh');
  if (e === 'gap') { toast('THE SLIDE IS GONE!'); sfx.play('scream'); } if (e === 'back') { sfx.play('splash', 0.7); sfx.play('thud'); shake = 0.3; } if (e === 'loop') { sfx.play('manUp', 0.6); }
  if (e === 'splash') { sfx.play('splash', 1); shake = 0.3; lens(); $('wet').classList.remove('on'); void $('wet').offsetWidth; $('wet').classList.add('on'); }
  if (e === 'end' && P.got) return; if (e === 'end') { cloud.hide(); if (P.n === 4) { sfx.play('record'); } const k = Math.round(r.top * 3.6), key = 'b' + P.n, rec = k > (S[key] ?? 0); S[key] = Math.max(k, S[key] ?? 0); sfx.play(rec ? 'record' : 'ding'); $('card').innerHTML = `<small>${P.n === 4 ? 'YOU ESCAPED AUNTY!' : r.d.name.toUpperCase() + ' SURVIVED!'}</small><b>${k} km/h</b><span>${Math.round(r.y0 - r.o.P.reduce((m, p) => Math.min(m, p.y), 0))} m drop · ${Math.round(r.t)} seconds · ${r.gm.toFixed(1)} g</span>`; $('card').classList.add('on'); S.cardT = S.t + 3.4; S.rides = (S.rides ?? 0) + 1; setTimeout(() => { if (S.park === P) fade(parkMenu); }, 3000); }
}
// what happens at each place on the Ghost Train
function trainMark(k, P, R) {
  const f = ({ door() { sfx.play('door'); sfx.play('jar'); }, hall() { sfx.play('whisper'); R('Do not look at the paintings. They are looking at you.', 1.6); }, hallEnd() { sfx.play('coffin'); }, drop1() { sfx.play('scream'); sfx.play('trap'); shake = 0.3; }, grave() { sfx.play('wail'); R('My old customers live here. Wave to them.', 1.6); }, loco() { P.dread = true; sfx.play('train'); toast('IS THAT A TRAIN…?'); setTimeout(() => S.park === P && sfx.play('train'), 1900); setTimeout(() => S.park === P && sfx.play('train'), 3300); },
    dive() { P.dread = false; sfx.play('scream'); sfx.play('whoosh'); shake = 0.6; cloud.hide(); }, barrel() { sfx.play('whisper'); R('Are you turning? Or is the world turning?', 1.6); }, loop() { sfx.play('scream'); }, same() { sfx.play('coffin'); }, same1() { sfx.play('jar'); R('Wait. We were here already.', 1.3); }, same2() { sfx.play('evil'); toast('AGAIN?!'); spirits.lunge(2); }, room() { sfx.play('whisper'); }, room0() { sfx.play('jar'); toast('WHY IS THE ROOM MOVING?'); }, room1() { sfx.play('scream'); shake = 0.3; }, bridge() { R('The bridge is fine! I checked it. In 1987.', 1.2); }, gap1() { sfx.play('clunk'); sfx.play('thud'); shake = 0.6; },
    climb() { sfx.play('coffin'); cloud.hide(); }, stall() { P.dread = P.black = true; sfx.play('clunk'); R('Hello? Why did you stop? I did not stop you.', 0.4); setTimeout(() => skullAsk(P), 3000); }, back() { P.dread = P.black = false; spirits.lunge(2); sfx.play('roar'); sfx.play('scream'); toast('BACKWARDS!'); cloud.hide(); shake = 0.6; }, spiral() { sfx.play('evil'); toast('CLOSE YOUR EYES'); }, aunty() { sfx.play('boom', 1); P.boss = true; aunty.laugh(6); }, under() { sfx.play('scream'); sfx.play('haha', 1); toast('SHE IS HUNGRY!'); shake = 0.6; }, brake() { P.boss = false; sfx.play('jar'); }, stop() { sfx.play('coffin'); R('You came back? Really? Good, good.', 2); } })[k]; f?.();
}
// inside the tunnel almost no daylight reaches you
let light0; function mood(d) { const L = world.sun; light0 ??= [L.intensity, scene.environmentIntensity]; const k = night?.k ?? 0, f = (night?.flash ?? 0) * k; L.intensity = light0[0] * (1 - 0.97 * d) * (1 - 0.70 * k) + 5 * f * (1 - d); scene.environmentIntensity = light0[1] * (1 - 0.88 * d) * (1 - 0.62 * k) + 0.55 * f * (1 - d); if (park) { park.kit.day.value = 1 - 0.68 * k + 0.6 * f; for (const m of park.trims) m.emissiveIntensity = 1.1 * k; } }
function parkStep(dt) {
  const P = S.park, r = P.r; P.t = (P.t ?? 0) + dt; S.vel.set(0, 0, 0);
  if (P.mode === 'cable') return cableStep(dt);
  if (P.mode === 'menu') { player.slideW = Math.max(0, player.slideW - dt * 4); player.fly = 0; player.root.position.copy(S.pos); player.root.quaternion.setFromAxisAngle(UP, S.yaw); mood(0); return; }
  const steer = clamp((keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x, -1, 1) * (P.n === 4 && !S.out ? -1 : 1); r.step(dt, steer); if (P.n === 4) chaseStep(dt, r); if (P.n === 5) { train.uFl.value = P.black ? 0.05 + (Math.random() < 0.06 ? 0.5 : 0) : Math.random() < 0.03 ? 0.35 : 1; if (P.boss) { const i = train.I('under'), h = r.o.T[i - 20].clone().setY(0).normalize(); putAunty(r.o.P[i].clone().add(r.base).addScaledVector(h, 17).add(V(0, -0.8, 0)), UP, h.negate(), 20); aunty.reach(1, S.t * 0.6); } else aunty.root.visible = false; } r.gm = Math.max(r.gm ?? 1, Math.min(9, r.g)); mood(r.dark);
  if (r.hold > 0 && r.d.hold) { const c = 3 - Math.floor(P.t / 1.05); if (c < P.count && c > 0) { P.count = c; toast(c + '…'); } if (P.t - (P.tk ?? 0) > 1.05) { P.tk = P.t; sfx.play('tick'); } }
  if (P.dread || (r.hold > 0 && r.d.hold)) { P.beat -= dt; if (P.beat < 0) { P.beat = 0.8; sfx.play('heart'); } }
  const f = r.air; player.fly = r.gap ? Math.min(0.85, player.fly + dt * 6) : Math.max(0, player.fly - dt * 6); player.flail = 1; player.slideW = 1; player.shiver = clamp(r.v / 16, 0, 1.5);
  const q = player.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(r.up, r.fwd), r.up, r.fwd)); player.root.position.copy(player.hip0).applyQuaternion(q).negate().add(r.pos); S.pos.copy(r.pos); if (r.v > 9) shake = Math.max(shake, 0.0022 * r.v * (1 + 0.7 * r.dark) * (1 - f)); if (shake > 0 && r.hold > 0 && !r.d.hold) shake = 0;
  const t = P.n === 4 && !r.done.splash ? 'Aunty ' + Math.max(0, P.gap - 3.4).toFixed(0) + ' m' : Math.round(r.v * 3.6) + ' km/h'; if (P.txt !== t) $('spd').firstChild.textContent = P.txt = t; $('spd').style.setProperty('--w', clamp(r.v / 27, 0, 1));
}
const rq = new THREE.Quaternion(), rp = V();
function parkCamera(dt) {
  const P = S.park; camera.userData.close = P.mode === 'ride' && (P.n === 4 ? !!S.out : !S.out); let fov = 62;
  if (P.mode === 'cable') { const c = cable.car, w = 1 + 0.45 * clamp(1.2 - camera.aspect, 0, 1), u = P.u, f = P.snap !== undefined && !P.caught ? 1 : 0, a = c.rotation.y + Math.PI + 0.75 + Math.sin(u * 5.2) * 0.75 - S.lookYaw, el = clamp(0.22 + 0.32 * Math.sin(u * 7) - S.lookPitch, -0.5, 1.3), D = 5.6 * w; const to = V(c.position.x + Math.sin(a) * Math.cos(el) * D, c.position.y + 1.5 + Math.sin(el) * D, c.position.z + Math.cos(a) * Math.cos(el) * D); to.y = Math.max(to.y, groundAt(to.x, to.z) + 0.5); if (!P.cam) { P.cam = true; camera.position.copy(to); } camera.position.lerp(to, damp(f ? 3 : 7, dt)); camera.lookAt(c.position.x, c.position.y + 1.35, c.position.z); fov = 60 + 14 * f; if (!ptr.size && !document.pointerLockElement) { S.lookYaw *= Math.exp(-dt); S.lookPitch *= Math.exp(-dt); } }
  else if (P.mode === 'menu' && P.show != null) { preview(dt); fov = 68; }
  else if (P.mode === 'menu') { P.o = (P.o ?? 0) + (S.asking ? 0 : dt); const a = 0.98 + 0.3 * Math.sin(P.o * 0.22) - S.lookYaw, w = 1 + 0.6 * clamp(1.2 - camera.aspect, 0, 1); camera.position.copy(PARK).add(V(Math.sin(a) * 8.6 * w, DECK + 3.4 + S.lookPitch * -4, Math.cos(a) * 8.6 * w)); camera.lookAt(PARK.x + 0.3, PARK.y + DECK + 0.75, PARK.z + 1.2); }
  else { const r = P.r, fp = P.n === 4 ? !!S.out : !S.out, lk = { x: S.lookYaw, y: S.lookPitch }; if (P.n === 4 && !fp) r.front(rp, rq, auntyHead, lk); else r.camera(fp, lk, rp, rq); if (P.cam !== fp) { P.cam = fp; camera.position.copy(rp); camera.quaternion.copy(rq); } if (fp) camera.position.copy(rp); else camera.position.lerp(rp, damp(16, dt)); camera.quaternion.slerp(rq, damp(fp ? 13 : 9, dt)); if (!ptr.size && !document.pointerLockElement) { S.lookYaw *= Math.exp(-dt * 2); S.lookPitch *= Math.exp(-dt * 2); } fov = P.n === 4 && !fp ? (camera.aspect < 1 ? 78 : 60) : (camera.aspect < 1 ? 82 : 72) + 24 * clamp(r.v / 27, 0, 1); player.head.scale.setScalar(fp ? 0.001 : 1); }
  if (P.mode !== 'ride') player.head.scale.setScalar(1); if (Math.abs(fov - camera.fov) > 0.02) { camera.fov += (fov - camera.fov) * damp(4, dt); camera.updateProjectionMatrix(); }
  if (shake > 0.001) { const a = shake * 0.5; camera.position.addScaledVector(UP, a * Math.sin(S.t * 67)); camera.rotateZ(a * 0.12 * Math.sin(S.t * 43)); camera.rotateX(a * 0.06 * Math.sin(S.t * 59)); shake *= Math.exp(-dt * 6); }
}
function toggleSit() {
  if (S.park || S.fading || (S.r && (S.r.phase !== 'air' || S.sitting))) return;
  if (!S.started || S.fl || (S.sit > 0 && S.sit < 1)) return;
  if (!S.sitting) { if (!S.near && !S.landed) return; if (!S.near) { S.pos.set(1.15, groundAt(1.15, SEAT_Z), SEAT_Z); player.root.position.copy(S.pos); } S.landed = false; $('card').classList.remove('on'); S.sitting = true; S.from = { p: player.root.position.clone(), q: player.root.quaternion.clone() }; S.lookYaw = S.lookPitch = 0; sfx.play('jump'); if (S.r) { S.r.sat = S.r.t / S.r.T; } else say('sit', true); }
  else { S.sitting = false; const x = 1.15, z = SEAT_Z; S.from = { p: V(x, groundAt(x, z), z), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * 0.75) }; S.pos.copy(S.from.p); S.vel.set(0, 0, 0); S.vy = 0; S.yaw = Math.PI * 0.75; S.camYaw = 0.5; S.camPitch = 0.17; say('leave', true); }
  if (S.r) return; $('food').classList.toggle('on', S.sitting); document.body.classList.toggle('seated', S.sitting); $('jump').textContent = S.sitting ? 'CALL' : 'JUMP'; setHelp();
}
function action() {
  if (S.park?.mode === 'cable') return S.park.snap !== undefined && !S.park.safe ? cloud.finish() : parkToggle(); if (S.park?.mode === 'ride' && S.park.n === 4) return swim(); if (cloud.on && !cloud.radio && !cloud.ready) return cloud.finish(); if (S.park || S.fading) return;
  if (S.r) { if (S.r.phase === 'bring' && S.r.t > 1.3) drop(); else if (S.r.phase === 'air' && !S.sitting) S.near ? toggleSit() : 0; return; }
  if (S.sitting) { if (S.sit === 1 && !S.fl) callLauncher(); } else if (S.fl) return; else if (S.ground) { S.vy = 5.0; S.ground = false; sfx.play('jump'); } }
// One round: something heavy launches Aunty, you run to the seat, Aunty launches you.
const SPOT = V(4.6, 0, 3.5), GREEN = [0.52, 0.80], TOP = 260;
function callLauncher() {
  S.sitting = false; S.from = { p: V(SPOT.x, groundAt(SPOT.x, SPOT.z), SPOT.z), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -2.0) }; S.pos.copy(S.from.p); S.vel.set(0, 0, 0); S.vy = 0; S.yaw = -2.0; S.camYaw = 1.12; S.camPitch = 0.2;
  S.r = { kind: S.kind ?? 0, phase: 'bring', t: 0, swing: 0 }; sfx.play({ 1: 'trumpet', 2: 'horn' }[S.r.kind]); $('food').classList.remove('on'); $('card').classList.remove('on'); document.body.classList.remove('seated'); $('jump').textContent = 'DROP'; $('help').innerHTML = '<b>Space</b> drop it when the marker is in the green'; toast(NAMES[S.r.kind] + '!');
}
function drop() { const r = S.r; r.q = Math.abs(r.swing) < 0.3 ? 1 : Math.max(0.35, 1 - (Math.abs(r.swing) - 0.3) * 0.9); r.sw0 = r.swing; r.phase = 'fall'; r.t = 0; sfx.play('fall'); if (r.q === 1) toast('PERFECT DROP!'); }
const mark = (k, m, p) => { k.style.left = '0'; k.style.willChange = 'transform'; k.style.transform = `translateX(${(p / 100 * m.clientWidth).toFixed(1)}px)`; };
function roundStep(dt) {
  const r = S.r; r.t += dt; const m = $('meter');
  if (r.phase === 'bring') { r.swing = r.t < 1.3 ? 0 : Math.sin((r.t - 1.3) * 3.1); if (r.t > 9) drop(); }
  else if (r.phase === 'fall') { if (r.t >= 0.42) { r.phase = 'sky'; r.t = r.ia = 0; r.Ts = 1.4 + 1.1 * S.size; r.T = 3.4 + 1.1 * r.q; r.H = auntyLaunch(S.size) * r.q; r.h = Math.min(TOP, toScene(r.H)); r.m = toScene(r.H) / r.h; r.zone = 0; document.body.classList.add('fly'); $('help').innerHTML = ''; shake = 0.22 + 0.15 * S.size; if (S.size > 0.2) sfx.play('whoosh'); drops.puff(SEAT, 1.2); sfx.play('boom', 0.4 + 0.6 * S.size); sfx.play('creak'); sfx.play('rubble'); if (r.q > 0.6) sfx.play('auntyUp', S.size); aunty.laugh(r.T); say(r.q < 0.6 ? 'weak' : 'air', true); } }
  else if (r.phase === 'sky') {
    r.ia = r.t; if (r.zone < ZONES.length && toMetres((r.hop ?? 0) * r.m) >= ZONES[r.zone][0]) toast(ZONES[r.zone++][1]);
    if (r.t >= r.Ts) { r.phase = 'air'; r.t = 0; document.body.classList.remove('fly'); toast('Aunty flew ' + fmt(r.H) + '!'); $('jump').textContent = 'SIT!'; $('help').innerHTML = '<b>W A S D + Shift</b> run to the seat!<br><b>E</b> sit while the marker is in the green'; } }
  else if ((r.ia = r.Ts + r.t) && r.t >= r.T) {                                        // Aunty lands
    S.r = null; sfx.play('boom', 0.5 + 0.5 * S.size); drops.puff(V(0, 0.6, S.hipZ), Math.max(1.6, 0.55 * auntyScale(S.size))); shake = 0.2 + 0.2 * S.size + 0.5 * S.big; m.classList.remove('on');
    if (S.sitting && S.sit > 0.4) { S.sit = 1; const p = r.sat >= GREEN[0] && r.sat <= GREEN[1]; S.fl = { phase: 'slam', t: 0.62, H: launchHeight(S.size) * (p ? 1.25 : 1), perfect: p, zone: 0, y: 0 }; aunty.laugh(3); say('slam', true); if (p) toast('PERFECT!  +25% height'); }
    else { S.sitting = false; S.sit = 0; S.a = -0.1; S.av = 3.2; aunty.scold(2.4); sfx.play('haha', S.size); say('miss', true); $('jump').textContent = 'JUMP'; setHelp(); S.landed = true; S.pos.copy(player.root.position); S.pos.y = groundAt(S.pos.x, S.pos.z); }
    return;
  }
  m.classList.toggle('on', r.phase === 'bring' ? r.t > 1.3 : r.phase === 'air' && !S.sitting); const g = m.children[1], k = m.children[2];
  if (r.phase === 'bring') { m.firstChild.textContent = 'DROP IN THE GREEN'; g.style.left = '35%'; g.style.width = '30%'; mark(k, m, 50 + r.swing * 48); } else if (r.phase === 'air') { m.firstChild.textContent = 'RUN, THEN SIT IN THE GREEN'; g.style.left = GREEN[0] * 100 + '%'; g.style.width = (GREEN[1] - GREEN[0]) * 100 + '%'; mark(k, m, Math.min(99, r.t / r.T * 100)); }
}
function release() {
  const f = S.fl; f.phase = 'up'; f.t = 0; f.T = 2.6 + 3.4 * S.size; f.y0 = player.root.position.y; f.top = toScene(f.H); S.pos.copy(player.root.position); S.sitting = false; S.sit = 0; S.yaw = Math.PI; S.vel.set(0, 0, 0); f.vx = 0; f.vz = 0; thump(); shake += 0.12; sfx.play('whoosh'); sfx.play('boing'); sfx.play('manUp', S.size);
  $('food').classList.remove('on'); document.body.classList.remove('seated'); document.body.classList.add('fly'); $('jump').textContent = 'DIVE'; $('help').innerHTML = '<b>W A S D</b> steer the parachute<br><b>Space</b> hold to dive faster';
}
function toast(s) { const e = $('zone'); e.textContent = s; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); sfx.play('ding'); }
function flightStep(dt) {
  const f = S.fl; f.t += dt;
  if (f.phase === 'up') {
    const u = Math.min(1, f.t / f.T), e = 1 - Math.pow(1 - u, 2.6); f.y = f.y0 + (f.top - f.y0) * e; player.fly = Math.min(1, player.fly + dt * 7); player.flail = 1; f.spin = -Math.PI * 2 * Math.round(1 + 3 * S.size) * (1 - Math.pow(1 - u, 2));
    if (f.zone < ZONES.length && toMetres(f.y) >= ZONES[f.zone][0]) toast(ZONES[f.zone++][1]);
    if (u === 1) { f.phase = 'down'; f.t = 0; f.spin = 0; S.camYaw = 0.5; S.camPitch = 0.62; toast('Peak: ' + fmt(f.H)); }
  } else {
    let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x, iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y; const c = Math.cos(S.camYaw), s = Math.sin(S.camYaw), k = damp(3, dt);
    f.vx += ((ix * c + iz * s) * 9 - f.vx) * k; f.vz += ((-ix * s + iz * c) * 9 - f.vz) * k; S.pos.x += f.vx * dt; S.pos.z += f.vz * dt; const R = Math.hypot(S.pos.x, S.pos.z); if (R > EDGE - 1) { S.pos.x *= (EDGE - 1) / R; S.pos.z *= (EDGE - 1) / R; }
    if (Math.hypot(f.vx, f.vz) > 0.8) { const d = Math.atan2(f.vx, f.vz) - S.yaw; S.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * damp(5, dt); }
    const dive = keys.has('Space') || S.dive ? 2.4 : 1; f.y -= Math.min(1, f.t * 1.5) * Math.max(3.6, f.y * 0.55) * dive * dt; player.flail += (0.22 - player.flail) * damp(4, dt);
    const g = groundAt(S.pos.x, S.pos.z); if (f.y <= g) return land(g);
  }
  S.pos.y = f.y; const q = player.root.quaternion.setFromAxisAngle(UP, S.yaw); if (f.phase === 'up') q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), f.spin)); else q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.min(0.35, Math.hypot(f.vx, f.vz) * 0.035), 0, Math.sin(S.t * 1.6) * 0.07)));
  player.root.position.copy(player.hip0).applyQuaternion(q).negate().add(S.pos); player.root.position.y += player.hip0.y;   // somersault around the hips
}
function land(g) {
  const H = S.fl.H, perf = S.fl.perfect, rec = H > (S.best ?? 0) + 0.5; S.best = Math.max(H, S.best ?? 0); S.fl = null; S.camPitch = 0.2; S.pos.y = g; S.vy = 0; S.ground = true; S.landed = true; shake = 0.12; sfx.play(g < WATER_Y ? 'splash' : 'thud'); sfx.play('oof'); if (rec) sfx.play('record'); document.body.classList.remove('fly'); $('jump').textContent = 'JUMP'; setHelp();
  $('card').innerHTML = `<small>${perf ? 'PERFECT! ' : ''}${rec ? 'NEW RECORD!' : 'You flew'}</small><b>${fmt(H)}</b><span>${S.size < 1 ? 'Aunty: “' + LINES.land[Math.floor(Math.random() * 3)] + '”' : 'Maximum Aunty power!'}</span>`; $('card').classList.add('on'); S.cardT = S.t + 5; S.sayUntil = 0; S.hi = S.t + 8;
}
function sizeHud() { const l = levelOf(S.size); if (S.lv !== undefined && l > S.lv) { S.kind = l; toast('NEW: ' + NAMES[l] + '!'); } S.lv = l; $('pct').textContent = weightText(S.size); $('bar').firstChild.style.transform = `scaleX(${S.size})`; $('lvl').innerHTML = `Level ${l + 1}: ${LEVELS[l]}<br>Aunty is <b>${auntyHeight(S.size)} m</b> tall<br>Next launch: <b>${fmt(launchHeight(S.size))}</b>`; }
function feed(i) {
  if (!S.sitting || S.sit < 1 || S.fl || flying.length > 3) return; const [, color, amt] = FOODS[i];
  const m = new THREE.Mesh(i === 2 ? new THREE.ConeGeometry(0.075, 0.11, 3) : new THREE.SphereGeometry(0.055, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.45 })); m.castShadow = true;
  sfx.play('toss'); const a = player.bones.RightHand.getWorldPosition(V()); scene.add(m); flying.push({ m, a, t: 0, amt });
}
$('food').innerHTML = FOODS.map(([n, c], i) => `<button class="card" data-i="${i}"><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${n}<small>${touch ? 'tap' : 'key ' + (i + 1)}</small></button>`).join('');
$('food').onclick = (e) => { const b = e.target.closest('button'); if (b) { feed(+b.dataset.i); b.blur(); } };
$('prompt').onclick = () => { if (S.rnear && !S.near) talk(); else if (S.r?.phase === 'bring' || (S.sitting && !touch)) action(); else toggleSit(); $('prompt').blur(); }; $('jump').onpointerdown = (e) => { e.preventDefault(); S.dive = true; action(); };

function muteBtn() { const m = sfx.mute(); $('mute').textContent = m ? 'Sound off' : 'Sound on'; $('mute').classList.toggle('off', m); $('mute').blur(); }
$('mute').onclick = muteBtn; $('run').onpointerdown = (e) => { e.preventDefault(); if (S.park) { S.out = !S.out; return; } S.run = !S.run; $('run').classList.toggle('on', S.run); };
// ---- input ------------------------------------------------------------------
addEventListener('keydown', (e) => { if (!S.started) return; if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyE') S.rnear && !S.near ? talk() : toggleSit(); if (e.code === 'Space') action(); if (e.code === 'KeyM') muteBtn(); if (e.code === 'KeyC') S.out = !S.out; if (e.code === 'KeyX' && S.sitting && !S.r && !S.fl) { S.kind = ((S.kind ?? 0) + 1) % (levelOf(S.size) + 1); toast(NAMES[S.kind]); } const d = /^Digit([1-7])$/.exec(e.code); if (d) { if (cloud.on && !cloud.radio && cloud.choices.length) { cloud.ready ? cloud.pick(d[1] - 1) : cloud.finish(); } else if (!S.park && d[1] < 5) feed(d[1] - 1); } if (e.code === 'KeyP') parkToggle(); });
$('cloud').onclick = (e) => { const b = e.target.closest('button'); b ? cloud.pick(+b.dataset.i) : cloud.finish(); }; $('park').onclick = () => { parkToggle(); $('park').blur(); };
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const look = (dx, dy, s) => { if (S.sitting || S.park) { S.lookYaw = clamp(S.lookYaw - dx * s, -2, 2); S.lookPitch = clamp(S.lookPitch - dy * s, -1.0, 1.0); } else { S.camYaw -= dx * s; S.camPitch = clamp(S.camPitch + dy * s, -0.35, 1.15); } };
const ptr = new Map(); let stickId = null, s0;
cv.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType === 'mouse') { if (S.started && !document.pointerLockElement) cv.requestPointerLock?.()?.catch?.(() => {}); } else if (e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.45 && !S.sitting && S.park?.mode !== 'menu' && stickId === null) { stickId = e.pointerId; s0 = [e.clientX, e.clientY]; } });
addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === cv) return look(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120), 0.0023);
  const p = ptr.get(e.pointerId); if (!p) return;
  if (e.pointerId === stickId) { stick.set(e.clientX - s0[0], e.clientY - s0[1]).divideScalar(48); if (stick.length() > 1) stick.normalize(); $('stick').firstChild.style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`; } else look(e.clientX - p[0], e.clientY - p[1], 0.0055);
  p[0] = e.clientX; p[1] = e.clientY;
});
const up = (e) => { S.dive = false; ptr.delete(e.pointerId); if (e.pointerId === stickId) { stickId = null; stick.set(0, 0); $('stick').firstChild.style.transform = ''; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);

// ---- simulation -------------------------------------------------------------
const seatP = V(), seatQ = new THREE.Quaternion(), flip = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), UP = V(0, 1, 0);
function seesaw(dt) {
  // Aunty is heavier, so her side rests low; she pushes off now and then.
  const rest = S.sit > 0.5 ? 0.10 + 0.09 * S.size : -0.0 + 0.13, drive = S.sit > 0.5 ? 0.85 * Math.sin(S.t * 1.5) : 0.05 * Math.sin(S.t * 1.1);
  S.av += (-(S.a - rest) * 7 - S.av * 1.1 + drive) * dt; S.a += S.av * dt; const M = 0.215;
  if (S.a > M) { S.a = M; if (S.av > 0.5) thump(); S.av *= -0.3; } if (S.a < -M) { S.a = -M; S.av *= -0.3; }
  let hop = 0; if (S.fl?.phase === 'slam') {                     // Aunty jumps... and slams
    const t = S.fl.t += dt, J = 0.62; if (t < J) { hop = (0.75 + 0.5 * S.size) * 4 * (t / J) * (1 - t / J); S.a += (-M - S.a) * damp(9, dt); } else { S.a = Math.min(M, -M + (t - J) * 7); if (t - dt < J) { shake = 0.10 + 0.15 * S.size; } } S.av = 0; }
  let tum = 0; if (S.r) { const r = S.r; if (r.phase === 'sky') { const u = Math.min(1, r.t / r.Ts); hop = r.h * (1 - Math.pow(1 - u, 2.2)); tum = -Math.PI * 2 * Math.round(1 + S.size) * (1 - Math.pow(1 - u, 1.7)) * (r.q > 0.6 ? 1 : 0); S.a += (-M - S.a) * damp(26, dt); S.av = 0; } else if (r.phase === 'air') { const u = Math.min(1, r.t / r.T); hop = r.h * (1 - Math.pow(u, 2.1)); S.a += (-M - S.a) * damp(26, dt); S.av = 0; } }
  if (S.r) S.r.hop = hop; S.growT = Math.max(0, (S.growT ?? 0) - dt); S.pop = Math.max(0, (S.pop ?? 0) - dt); const wob = S.pop > 0 ? 1 + 0.07 * S.pop * Math.sin(S.pop * 21) : 1;   // jelly wobble after a bite
  // Once she is too big for the seat she sits on the ground, legs out, and a longer plank reaches under her.
  saw.plank.rotation.x = -S.a; const f = aunty.m.fat, k = auntyScale(f), g = THREE.MathUtils.smoothstep(k, 1.6, 3.4), mix = THREE.MathUtils.lerp, seatY = saw.topY + (0.15 + 0.09 * f) * k; S.big = THREE.MathUtils.smoothstep(k, 3, 26); S.k = k;
  const hipY = mix(seatY, 0.235 * k - saw.pivotY, g), hipZ = S.hipZ = mix(-SEAT_Z, -(0.5 + 0.8 * k), g); aunty.legs = Math.pow(g, 0.6); aunty.root.scale.set(k * wob, k / wob, k * wob); rig.rotation.x = -S.a * (1 - g);
  board.visible = g > 0.05; if (board.visible) { const a = V(0, 0.09 - 0.02, -1.8).applyAxisAngle(V(1, 0, 0), -S.a).add(V(0, saw.pivotY, 0)), b = V(0, 0.07, Math.min(-2.2, hipZ)); board.position.copy(a).add(b).multiplyScalar(0.5); board.scale.set(0.42, 0.08, a.distanceTo(b)); board.lookAt(b); }
  blob.visible = !!S.r && S.r.phase === 'air'; if (blob.visible) { const n = 1 - hop / S.r.h; blob.material.opacity = 0.75 * n; blob.scale.setScalar(k * (0.45 + 0.75 * n)); blob.position.set(0, 0.12, hipZ + 0.1 * k); }
  aunty.root.rotation.x = tum; aunty.root.position.copy(aunty.hips).multiply(aunty.root.scale).negate().applyQuaternion(aunty.root.quaternion).add(V(0, hipY, hipZ)); rig.position.y = saw.pivotY + hop;   // straight up, whatever the plank's tilt
  if (Math.abs(f - (S.hf ?? -1)) > 0.004) { S.hf = f; saw.auntyHandle.userData.set(0.290 + 0.118 * f, 0.470 + 0.028 * f, 0.27 + 0.03 * f, -0.15 - 0.09 * f); const c = world.sun.shadow.camera, e = 17 + 0.75 * Math.max(0, k - 3); c.left = c.bottom = -e; c.right = c.top = e; c.far = 90 + 2 * k; c.updateProjectionMatrix(); }
  saw.group.updateMatrixWorld(true);
}
let shake = 0; function thump() { shake = 0.05 + 0.10 * S.size; }
function walk(dt) {
  let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x, iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y;
  if (S.r?.phase === 'sky') ix = iz = 0; let m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; m = 1; } const wet = S.pos.y < WATER_Y - 0.25, run = keys.has('ShiftLeft') || keys.has('ShiftRight') || S.run || (S.r && stick.length() > 0.9), sp = (run ? 4.6 : 1.7) * (wet ? 0.55 : 1), c = Math.cos(S.camYaw), s = Math.sin(S.camYaw);
  const tx = (ix * c + iz * s) * sp, tz = (-ix * s + iz * c) * sp, k = damp(S.ground ? 9 : 2.5, dt); S.vel.x += (tx - S.vel.x) * k; S.vel.z += (tz - S.vel.z) * k;
  if (m > 0.05) { const d = Math.atan2(tx, tz) - S.yaw; S.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * damp(10, dt); }
  const old = S.pos.clone(); S.pos.x += S.vel.x * dt; S.pos.z += S.vel.z * dt;
  for (const o of colliders) { const dx = S.pos.x - o.x, dz = S.pos.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.28; if (d < r && d > 1e-4) { S.pos.x = o.x + dx / d * r; S.pos.z = o.z + dz / d * r; } }
  const R = Math.hypot(S.pos.x, S.pos.z); if (R > EDGE) { S.pos.x *= EDGE / R; S.pos.z *= EDGE / R; }
  let g = groundAt(S.pos.x, S.pos.z);
  if (g > S.pos.y + 0.45) { if (S.ground && m > 0.3) { S.vy = 6.5; S.ground = false; } S.pos.x = old.x; S.pos.z = old.z; g = groundAt(old.x, old.z); }   // climb out of the water
  if (S.ground && g < S.pos.y - 0.3) S.ground = false;
  if (S.ground) S.pos.y += (g - S.pos.y) * damp(18, dt); else { S.vy -= 13 * dt; S.pos.y += S.vy * dt; if (S.pos.y <= g && S.vy <= 0) { S.pos.y = g; S.vy = 0; S.ground = true; } }
  player.root.position.copy(S.pos); player.root.quaternion.setFromAxisAngle(UP, S.yaw);
}
// critically damped spring: eases in and out, never snaps
const spring = (c, t, v, T, dt) => { const w = 2 / T, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x); for (const i of ['x', 'y', 'z']) { const d = c[i] - t[i], q = (v[i] + w * d) * dt; v[i] = (v[i] - w * q) * e; c[i] = t[i] + (d + q) * e; } };
const ext = { on: false, e: 1, dur: 1, pos: V(), foc: V(), vp: V(), vf: V(), fp: V(), fq: new THREE.Quaternion(), shot: V(), shotQ: new THREE.Quaternion(), pitch: -0.4, vPitch: 0 }, camP = V(), camT = V(), eye = V(), fq = new THREE.Quaternion(), tq = new THREE.Quaternion(), tmp = new THREE.Object3D(), eul = new THREE.Euler(0, 0, 0, 'YXZ'); let first = true;
function cameraStep(dt) {
  if (S.park) return parkCamera(dt); camera.userData.close = false;
  const b = THREE.MathUtils.smoothstep(S.sit, 0.35, 1), portrait = clamp((1.2 - camera.aspect) / 0.7, 0, 1);
  const tgt = V(player.root.position.x, player.root.position.y + 1.42, player.root.position.z); first ? camT.copy(tgt) : camT.lerp(tgt, damp(14, dt));
  const cp = Math.cos(S.camPitch), off = V(Math.sin(S.camYaw) * cp, Math.sin(S.camPitch), Math.cos(S.camYaw) * cp), side = V(Math.cos(S.camYaw), 0, -Math.sin(S.camYaw)).multiplyScalar(0.38 * (1 - portrait));
  let D = 3.3; const c = camT.clone().add(side).addScaledVector(off, D); while (D > 0.9 && c.y < Math.max(groundAt(c.x, c.z), WATER_Y) + 0.22) { D -= 0.15; c.copy(camT).add(side).addScaledVector(off, D); }
  tmp.position.copy(c); tmp.up.set(0, 1, 0); const lt = camT.clone().add(side).addScaledVector(off, -4), mm = new THREE.Matrix4().lookAt(c, lt, UP); tq.setFromRotationMatrix(mm);
  // seated first-person view, fixed to the plank
  eye.copy(player.hip0).negate().add(V(0, player.eyeY, 0.13)).applyQuaternion(player.root.quaternion).add(player.root.position).add(player.hip0.clone().applyQuaternion(player.root.quaternion));
  const gr = THREE.MathUtils.smoothstep(S.k, 1.1, 2.6), watch = S.r?.phase === 'air', hp = aunty.bones.Head.getWorldPosition(V()).sub(eye), el = Math.atan2(hp.y, Math.hypot(hp.x, hp.z));   // look up at a giant Aunty, or at her in the sky
  { const goal = watch ? clamp(el - 0.06, -0.4, 1.32) : THREE.MathUtils.lerp(-0.40 + 0.03 * portrait, 0.62 * el, gr), a = { x: ext.pitch, y: 0, z: 0 }, v = { x: ext.vPitch, y: 0, z: 0 }; spring(a, { x: goal, y: 0, z: 0 }, v, 0.4, dt); ext.pitch = a.x; ext.vPitch = v.x; }
  eul.set(ext.pitch + S.lookPitch + S.a * 0.35, S.lookYaw, 0); fq.setFromEuler(eul);
  camera.position.lerpVectors(c, eye, b); camera.quaternion.slerpQuaternions(tq, fq, b);
  // outside camera: side view of the seesaw, then the flight
  const f = S.fl, wantExt = !!(f || (S.r && !(S.r.phase === 'air' && S.sitting)) || (S.sitting && !S.r && !!S.out !== (S.k > 4 || S.growT > 0))); const pc = player.root.position.clone().add(player.hip0.clone().applyQuaternion(player.root.quaternion)), to = V(), tf = V(); const wide = 1 + 0.75 * portrait, big = 1 + 0.3 * Math.min(1, S.k - 1), G2 = Math.max(0, S.k - 1.7);
  if (f?.phase === 'up') { to.set(1.7, 2.3, 3.1).multiplyScalar(1.05 + 0.25 * portrait); } else if (f) { const d = 8.6 * wide; to.set(Math.sin(S.camYaw) * cp, Math.sin(S.camPitch), Math.cos(S.camYaw) * cp).multiplyScalar(d); tf.y = 1.5; } else { to.set(4.4, 0.9, 0.9).multiplyScalar(wide * big); tf.set(0, 1.15 * big, 0).sub(pc); to.add(V((0.55 - 0.45 * portrait) * G2, 0.12 * G2, (0.75 + 0.3 * portrait) * G2)); tf.add(V(0.12 * portrait * G2, 0.46 * G2, -0.35 * G2 - 1.4 * portrait * Math.min(1, G2))); }
  if (f?.phase === 'slam') { to.set(4.4, 0.9, 0.9).multiplyScalar(wide * big); tf.set(0, 1.15 * big, 0).sub(pc); }
  if (S.r) if (S.r) { const h = S.r.phase === 'air' ? Math.min(6, S.r.hop) : 5.2, z = (1 + 0.55 * portrait) * (S.r.phase === 'air' ? 1 : 1.12) * (1 + 0.05 * h) * big; to.set(7.6, 1.5, 3.7).multiplyScalar(z); tf.set(0.6, 1.35 + 0.42 * h, 0.3).sub(pc); const n = S.r.phase === 'air' ? 0.1 : 1; to.add(V((0.3 - 0.35 * portrait) * G2 * n, 0.1 * G2 * n, 0.85 * G2 * n)); tf.add(V(0, 0.34 * G2 * n, -0.2 * G2 * n)); }
  let pT = tf.clone().add(to); if (S.r?.phase === 'sky' && S.r.t < S.r.Ts * 0.88) { const c = V(0, saw.pivotY + 0.3 * S.k + S.r.hop, S.hipZ).sub(pc); c.y = Math.min(c.y, pT.y + 3.4 * Math.hypot(c.x - pT.x, c.z - pT.z)); tf.copy(c); }   // stay on the ground and look up after her
  const T = f?.phase === 'up' ? 0.32 : f ? 0.4 : S.r?.phase === 'sky' ? 0.3 : S.r?.phase === 'air' ? 0.42 : S.r ? 0.65 : 0.95;
  if (wantExt !== ext.on) { ext.on = wantExt; ext.fp.copy(ext.shot); ext.fq.copy(ext.shotQ); ext.e = 0; ext.dur = f?.phase === 'slam' || f?.phase === 'up' ? 0.38 : S.r?.phase === 'air' ? 0.5 : 0.9; if (wantExt) { ext.pos.copy(pT); ext.foc.copy(tf); ext.vp.set(0, 0, 0); ext.vf.set(0, 0, 0); } }
  spring(ext.pos, pT, ext.vp, T, dt); spring(ext.foc, tf, ext.vf, T, dt);
  if (wantExt) { const Pp = ext.pos.clone().add(pc); Pp.y = Math.max(Pp.y, Math.max(groundAt(Pp.x, Pp.z), WATER_Y) + 0.3); camera.position.copy(Pp); camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(Pp, ext.foc.clone().add(pc), UP)); }
  if (ext.e < 1) { ext.e = Math.min(1, ext.e + dt / ext.dur); const w = THREE.MathUtils.smootherstep(ext.e, 0, 1); camera.position.lerpVectors(ext.fp.clone().add(pc), camera.position, w); camera.quaternion.copy(ext.fq.clone().slerp(camera.quaternion, w)); }
  ext.shot.copy(camera.position).sub(pc); ext.shotQ.copy(camera.quaternion);   // what the next change of view blends from
  if (shake > 0.001) { const a = shake * 0.5; camera.position.x += a * 0.6 * Math.sin(S.t * 53); camera.position.y += a * Math.sin(S.t * 67 + 1); camera.rotateZ(a * 0.05 * Math.sin(S.t * 41)); shake *= Math.exp(-dt * 6); }
  const fovT = (wantExt ? 58 + 10 * portrait : THREE.MathUtils.lerp(58 + 10 * portrait, 71 + portrait, b)) + (f?.phase === 'up' ? 14 * Math.exp(-f.t * 1.2) : 0), fov = first ? fovT : camera.fov + (fovT - camera.fov) * damp(5, dt); if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  player.head.scale.setScalar(camera.position.distanceTo(eye) < 0.3 ? 0.001 : 1); first = false;
}
// a ring that follows Aunty in the sky, with her height
function scope() {
  const el = $('scope'), r = S.r, on = !!r && (r.phase === 'sky' || r.phase === 'air') && r.hop > 3; if (!on) { el.classList.remove('on'); S.panX = 0; return; }
  camera.updateMatrixWorld(); const p = V(0, saw.pivotY + 0.25 * S.k + r.hop, S.hipZ), d = p.distanceTo(camera.position), v = p.clone().applyMatrix4(camera.matrixWorldInverse), R = 0.55 * S.k / Math.max(0.1, d) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2, px = clamp(R * 1.25, 30, 400), pad = 46; p.project(camera);
  let x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight; if (v.z > 0) { x = innerWidth / 2; y = 0; } S.panX = clamp(x / innerWidth * 2 - 1, -0.8, 0.8);
  el.classList.toggle('on', R < innerHeight * 0.2 && (r.phase === 'sky' ? r.t > 0.4 : true)); el.style.transform = `translate(${clamp(x, pad, innerWidth - pad)}px,${clamp(y, px + 34, innerHeight - pad)}px)`; const c = el.firstChild; c.style.width = c.style.height = px * 2 + 'px'; el.lastChild.style.transform = `translate(-50%,${-px - 5}px)`; const t = 'Aunty ' + fmt(toMetres(r.hop * r.m)); if (S.scT !== t) el.lastChild.textContent = S.scT = t;
}
function step(dt) {
  S.t += dt; S.sit = clamp(S.sit + (S.sitting ? dt : -dt) / (S.r?.phase === 'air' ? 0.36 : 0.95), 0, 1); if (S.r) roundStep(dt); if (!realm) seesaw(dt);
  drops.update(S.t, dt, S.r, S.size);
  if (S.park) parkStep(dt);
  else if (S.fl && S.fl.phase !== 'slam') flightStep(dt);
  else if (!S.sitting && S.sit === 0) walk(dt);
  else {
    const top = saw.topY + 0.115; seatP.set(-player.hip0.x * -1, top - player.hip0.y, SEAT_Z + player.hip0.z); saw.plank.localToWorld(seatP); saw.plank.getWorldQuaternion(seatQ).multiply(flip);
    const e = THREE.MathUtils.smoothstep(S.sit, 0, 1); player.root.position.lerpVectors(S.from.p, seatP, e); player.root.position.y += Math.sin(Math.PI * e) * 0.22; player.root.quaternion.slerpQuaternions(S.from.q, seatQ, e); S.vel.set(0, 0, 0);
    if (S.fl && S.fl.t > 0.62 + 0.05) release();
  }
  if (!S.fl && !S.park) player.fly = Math.max(0, player.fly - dt * 6); park.group.visible = S.skyY < 215 && !realm; if (realm) (realm === 'river' ? river.update(dt) : train.update(dt, S.t, S.park?.mode === 'ride' ? S.park.r : null, camera)); if (S.park || (S.wT = (S.wT ?? 0) + 1) % 2) park.update(S.park ? dt : dt * 2);
  { const b = !idle() && !S.park; if (b !== S.busy) document.body.classList.toggle('busy', S.busy = b); const t = S.park ? (S.park.mode === 'cable' ? 'Skip' : S.asking ? 'Back' : S.park.mode === 'menu' ? 'Back to Aunty' : 'Stop ride') : 'Water Park'; if (S.pkT !== t) { $('park').textContent = S.pkT = t; $('run').textContent = t === 'Stop ride' ? 'VIEW' : 'RUN'; } }
  player.sit = THREE.MathUtils.smoothstep(S.sit, 0.1, 0.9); player.update(dt, Math.hypot(S.vel.x, S.vel.z), !S.ground); player.root.updateMatrixWorld(true);
  const down = S.fl?.phase === 'down'; S.chute = clamp((S.chute ?? 0) + (down ? dt * 2.6 : -dt * 4), 0, 1); chute.visible = S.chute > 0.01; if (chute.visible) { chute.position.copy(player.root.position).add(V(0, 1.35, 0)); chute.quaternion.copy(player.root.quaternion); chute.scale.set(S.chute, 0.4 + 0.6 * S.chute, S.chute); }
  if (S.fl && S.fl.phase !== 'slam') { const t = fmt(toMetres(Math.max(0, S.fl.y))); if (t !== S.altT) $('num').textContent = S.altT = t; } if (S.cardT && S.t > S.cardT) { S.cardT = 0; $('card').classList.remove('on'); }
  if (S.r?.phase === 'sky') $('num').textContent = S.altT = fmt(toMetres(S.r.hop * S.r.m));
  cameraStep(dt); rajuStep(dt); scope(); { const y = Math.max(0, player.root.position.y); S.skyY = y > S.skyY || S.fl ? y : S.skyY + (y - S.skyY) * damp(6, dt); sky(S.t, realm ? 0 : S.skyY, camera); const P = S.park, tn = realm === 'train', goal = !P ? 0 : P.mode === 'cable' ? THREE.MathUtils.smoothstep(P.u, 0.08, 0.45) : 1; night.apply(dt, S.t, camera, goal, world.sun, tn || (P?.r?.dark ?? 0) > 0.5, (v) => { if (S.started) setTimeout(() => sfx.play('thunder', v), 420); }); if (tn) scene.backgroundIntensity = 0; night.bats.visible = night.bats.visible && !realm; if (P) spirits.update(dt, S.t, camera, tn ? 'train' : realm ?? 'park'); spirits.mesh.visible = !!P; } aunty.update(dt, camera.position);
  for (let i = flying.length; i--;) { const f = flying[i]; f.t += dt / 0.75; const h = aunty.bones.Head.getWorldPosition(V()).add(V(0, 0.03, 0.10).multiplyScalar(auntyScale(aunty.m.fat))); f.m.position.lerpVectors(f.a, h, f.t); f.m.position.y += Math.sin(Math.PI * Math.min(1, f.t)) * 0.55; f.m.scale.setScalar(1 + 0.6 * (S.k - 1) * f.t); f.m.rotation.x += dt * 8; if (f.t >= 1) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); flying.splice(i, 1); const was = S.size; S.size = Math.min(1, S.size + f.amt); aunty.size = S.size; S.pop = 0.8976; S.growT = 5; aunty.laugh(); sfx.play('eat'); sfx.play('laugh', S.size); say(S.size === 1 && was < 1 ? 'full' : 'eat', true); sizeHud(); } }
  const d = Math.hypot(S.pos.x, S.pos.z - SEAT_Z), near = !S.park && !S.fl && !S.sitting && S.sit === 0 && (S.r ? S.r.phase === 'air' && d < 1.75 : d < 2.1); if (near !== S.near) { S.near = near; }
  $('prompt').classList.toggle('on', !S.park && !S.fl && (S.r ? (S.r.phase === 'bring' ? S.r.t > 1.3 : S.r.phase === 'air' && !S.sitting) : S.near || S.landed || (S.rnear && !cloud.on) || (S.sitting && S.sit === 1))); const pt = S.r ? (S.r.phase === 'bring' ? '<kbd>Space</kbd>DROP IT!' : S.near ? '<kbd>E</kbd>SIT NOW!' : 'RUN to the seat!') : S.rnear && !S.near ? '<kbd>E</kbd>Talk to Raju' : S.sitting ? (touch ? 'Get off' : '<kbd>Space</kbd>' + CALL[S.kind ?? 0]) : S.landed && !S.near ? '<kbd>E</kbd>Back to Aunty' : '<kbd>E</kbd>Sit on the seesaw'; if (S.pt !== pt) { S.pt = pt; $('prompt').innerHTML = pt; }
  if (S.started && !S.park && !S.fl && !S.r && !S.sitting && S.pos.length() < 6 && S.t > (S.hi ?? 1.5)) { S.hi = S.t + 11; say('hello'); }
  { const f = S.fl, y = Math.max(0, S.skyY), fly = f && f.phase !== 'slam', ar = S.r?.phase === 'sky' ? S.r : null, dn = S.r?.phase === 'air' ? S.r : null; const sp = ar ? 0.5 * Math.max(0, 1 - ar.t / ar.Ts) * Math.min(1, 0.3 + S.size) : dn ? (0.15 + 0.5 * S.size) * Math.pow(Math.min(1, dn.t / dn.T), 4) : !fly ? 0 : f.phase === 'up' ? 0.25 + 0.75 * Math.pow(Math.max(0, 1 - f.t / f.T), 0.8) : (keys.has('Space') || S.dive ? 0.62 : 0.26) + 0.10 * Math.min(1, Math.hypot(f.vx, f.vz) / 9);
    const pr = S.park?.mode === 'ride' ? S.park.r : null; sfx.update(dt, { ride: pr && { cart: !!pr.d.cart, v: clamp(pr.v / 27, 0, 1.1), dark: pr.dark, air: pr.air * (pr.dark > 0.5 ? 0.3 : 0.75), dread: S.park.dread }, away: S.r?.hop ? 1 - Math.exp(-S.r.hop / 70) : 0, pan: S.panX ?? 0, y, speed: pr ? clamp(pr.v / 27, 0, 1) * (0.35 + 0.65 * pr.air) * (1 - 0.6 * pr.dark) : sp, chute: fly ? S.chute : 0, walk: S.sitting || fly ? 0 : Math.hypot(S.vel.x, S.vel.z), wet: S.pos.y < WATER_Y - 0.25, ground: S.ground && !S.park, out: !!fly, falling: f?.phase === 'down', av: S.av, seated: S.sitting, kind: S.r?.kind, busy: S.r && (S.r.phase === 'bring' || S.r.phase === 'fall') }); }
  world.update(S.t, dt, player.root.position); if (realm) { const r = S.park?.r, L = world.sun, f = r ? r.fwd : V(0, 0, 1).applyQuaternion(camera.quaternion).negate(); L.target.position.copy(S.pos); L.position.copy(S.pos).add(V(0, 26, 0)).addScaledVector(f, realm === 'river' ? 34 : -20); L.intensity = realm === 'river' ? 2.0 + 4 * night.flash : 1.5 * train.uFl.value; if (realm === 'train') L.color.setHex(0xffd9a8); scene.environmentIntensity = realm === 'river' ? 0.40 + 0.5 * night.flash : 0.10; }
  const sy = $('say'); if (S.sayUntil > S.t) { camera.updateMatrixWorld(); const h = aunty.bones.Head.getWorldPosition(V()); h.y += 0.36 * auntyScale(aunty.m.fat); h.project(camera); const ok = h.z < 1; sy.classList.toggle('on', ok); sy.style.left = clamp((h.x + 1) / 2 * innerWidth, 135, innerWidth - 135) + 'px'; sy.style.top = clamp((1 - h.y) / 2 * innerHeight, 52, innerHeight - 40) + 'px'; } else sy.classList.remove('on');
}
let last = 0, sdt = 1 / 60, slow = 0, frames = 0, fpsT = 0; const stats = { fps: 0 };
function loop(now) {
  const real = (now - last) / 1000; last = now; sdt += (Math.min(0.05, real) - sdt) * 0.35; const dt = sdt;   // even out small timing wobbles
  if (!G.paused) { step(dt); renderer.render(scene, camera); }
  frames++; fpsT += real; if (fpsT > 1) { stats.fps = frames / fpsT; frames = fpsT = 0; slow = stats.fps < 42 && !document.hidden ? slow + 1 : 0; if (slow > 2 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.82); renderer.setPixelRatio(dpr); resize(); slow = 0; } }
}
const G = window.__game = { S, keys, step, stats, sfx, get drops() { return drops; }, feed, toggleSit, action, renderer, camera, scene, paused: false, render: () => renderer.render(scene, camera) };
try {
  [player, aunty, world, raju] = await Promise.all([Player.load(), Aunty.load(), buildWorld(scene, Q), loadRaju()]);
  sky = buildSky(scene); chute = buildParachute(scene); drops = buildLaunchers(scene); performance.mark('a'); park = buildPark(scene, world.sunDir, touch); RJ.y = groundAt(RJ.x, RJ.z); scene.add(raju.root); { const x = 8.7, z = -2.4; cable = buildCable(scene, V(x, groundAt(x, z) + 3.25, z), V(-3.2, DECK + 3.1, 5.2).add(PARK)); colliders.push({ x: RJ.x, z: RJ.z, r: 0.3 }, { x, z, r: 0.3 }, { x: cable.car.position.x, z: cable.car.position.z, r: 1.3 }); } tale = story({ cable: () => fade(cableStart), deck: () => fade(parkMenu), bye() {}, ride: rideStart, show, brain, back: unshow, names: RIDES.map((q) => q.name) }, S); { night = buildNight(scene, PARK); spirits = new Spirits(); scene.add(spirits.mesh); const a = track(RIDES[4]), b = track(RIDES[5]); park.tracks.push(a, b); river = buildRiver(scene, a, park.kit); train = buildTrain(scene, b, spirits); for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283; spirits.add({ pos: V(Math.cos(q) * 4.15, DECK + 1.3, Math.sin(q) * 4.15).add(PARK), size: 0.5, kind: 3, where: 'park', far: 160 }); if (i < 7) spirits.add({ pos: V(Math.cos(q * 1.7) * (15 + i * 2), 50 - i * 6, Math.sin(q * 1.7) * (15 + i * 2)).add(PARK), size: 3, kind: 0, where: 'park', far: 130, alpha: 0.9 }); } for (const [x, z, i] of park.spots) spirits.add({ pos: V(x + 0.4, i % 2 ? 4.6 : 0.5, z).add(PARK), size: i % 2 ? 0.8 : 0.55, kind: i % 2 ? 1 : 3, where: 'park', far: 110 }); for (let i = 40, k = 0; i < a.n - 60; i += 46, k++) { const q = a.P[i]; spirits.add({ pos: q.clone().add(V((k % 2 ? 1 : -1) * 9.5, 9, 0)).add(a.base), size: k % 3 ? 1.1 : 3, kind: k % 3 ? 1 : 0, where: 'river', far: 90 }); } realmKeep = new Set([river.g, train.g, player.root, raju.root, spirits.mesh, park.sg, night.moon.parent, world.sun, world.sun.target, aunty.root]); } paintLens($('lens')); performance.measure('park', 'a'); sizeHud(); saw = buildSeesaw(scene); rig = new THREE.Group(); rig.position.y = saw.pivotY; saw.group.add(rig); rig.add(aunty.root); aunty.root.add(saw.auntyHandle); saw.auntyHandle.position.copy(aunty.hips); scene.add(player.root);
  board = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xa3251f, roughness: 0.55 })); board.castShadow = board.receiveShadow = true; scene.add(board);
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); blob.renderOrder = 5; scene.add(blob); }
  player.buildSeat(GRIP); player.eyeY = 1.0; { player.root.updateMatrixWorld(true); const e = player.bones.Head.getWorldPosition(V()); const r = player.root.position; player.eyeY = e.y - r.y + 0.10; }
  saw.playerHandle.userData.set(saw.topY + 0.115 + player.grip.y, SEAT_Z - player.grip.z, 0.27);
  Object.assign(G, { brain, parkMenu, cloud, raju, cable, meet, show, answer, setRealm, night, spirits, river, train, talk, cableStart, park, parkToggle, rideStart, player, aunty, world, saw }); setHelp(); step(1 / 60); {
    // Build shaders in parallel up front: one set for the screen, one for the water's reflection.
    performance.mark('b'); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), a = renderer.compileAsync(scene, camera); renderer.setRenderTarget(rt); const b = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await Promise.all([a, b]); rt.dispose();
    for (let i = 0; i < 1500 && !renderer.info.programs.every((p) => p.isReady()); i++) await new Promise((r) => setTimeout(r, 20));
    performance.measure('shaders', 'b'); performance.mark('c');
    // Upload everything that is still hidden (launchers, sky, parachute) so nothing stalls when it first appears.
    const was = []; scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); renderer.render(scene, camera);  for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; }
  } G.render(); performance.measure('upload', 'c'); performance.mark('d');
  {   // Move every panel once behind the (almost opaque) loading screen: the browser prepares each one the first time it is drawn.
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), els = ['food', 'meter', 'zone', 'card', 'say', 'scope', 'prompt', 'fade', 'cloud'].map($), bar = $('bar').firstChild; $('load').style.opacity = 0.985; $('hud').classList.add('on'); $('say').textContent = 'Beta!'; $('zone').textContent = 'Ready!'; for (const e of els) e.classList.add('on'); document.body.classList.add('fly', 'park', 'pick', 'riding'); $('spd').firstChild.textContent = '88 km/h'; $('spd').style.setProperty('--w', 0.2);
    $('cloud').children[1].textContent = 'Hello! I am Raju.'; $('cloud').children[2].innerHTML = '<button><kbd>1</kbd>Hello</button>'; await wait(80); $('lens').classList.add('on'); $('spd').style.setProperty('--w', 1); $('wet').classList.add('on'); $('card').innerHTML = '<small>READY</small><b>88</b><span>go</span>'; bar.style.transform = 'scaleX(1)'; for (const e of [$('scope'), $('meter').children[2]]) e.style.transform = 'translate(200px,0)'; for (let i = 0; i < 25; i++) { G.render(); await wait(32); if (i === 14) document.body.classList.remove('fly', 'park', 'pick', 'riding'); } $('wet').classList.remove('on'); $('lens').classList.remove('on'); $('cloud').style.transform = '';
    bar.style.transform = 'scaleX(0)'; for (const e of els) e.classList.remove('on'); await wait(350); $('hud').classList.remove('on'); $('load').style.opacity = '';
  }
  performance.measure('panels', 'd'); G.ready = true;
  $('go').disabled = false; $('go').textContent = 'PLAY'; $('go').onclick = () => { sfx.start(); S.started = true; say('hello', true); S.hi = S.t + 14; $('load').classList.add('off'); $('hud').classList.add('on'); $('go').blur(); };
  renderer.setAnimationLoop(loop);
} catch (e) { console.error(e); if (location.protocol !== 'file:') { $('go').textContent = 'Could not load'; $('err').textContent = e.message; } }
