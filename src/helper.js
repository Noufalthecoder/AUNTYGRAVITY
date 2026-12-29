// Raju the park helper, what he says, his cloud bubbles, and his cable car.
import * as THREE from 'three';
import { Player } from './characters.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp;

export async function loadRaju() {
  const r = await Player.load('assets/models/raju.glb'), H = r.bones.Head; r.root.updateMatrixWorld(true);
  const p = H.getWorldPosition(V()), g = new THREE.Group(), M = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness }), add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  const red = M(0xd8261c), white = M(0xf6f6f2), hair = M(0x17110d, 0.8), top = 0.135;      // head-bone height to the widest part of the skull
  const cap = add(new THREE.SphereGeometry(0.113, 28, 14, 0, 6.2832, 0, 1.62), red, 0, top + 0.005, 0.022); cap.scale.set(0.92, 0.95, 1.1); const brim = add(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 28, 1, false, -Math.PI / 2, Math.PI), red, 0, top + 0.012, 0.112, 0.18); brim.scale.set(0.95, 1, 1.0); add(new THREE.CircleGeometry(0.03, 20), white, 0, top + 0.058, 0.139, -0.42);
  for (const s of [-1, 1]) { const m = add(new THREE.CapsuleGeometry(0.0105, 0.034, 6, 12), hair, s * 0.021, 0.030, 0.132, 0, s * 1.22); m.rotation.y = s * 0.45; const e = add(new THREE.ConeGeometry(0.0085, 0.024, 10), hair, s * 0.047, 0.032, 0.121, 0, s * -0.85); e.rotation.y = s * 0.7; }
  g.position.copy(p); r.root.add(g); g.updateMatrixWorld(true); H.attach(g); r.cap = g; return r;
}

// ---- cloud bubble: typed text, then answers to choose -----------------------
export const cloud = {
  node: null, text: '', n: 0, t: 0, until: 0, radio: false, choices: [],
  show(text, choices = [], o = {}) { this.text = text; this.n = 0; this.t = 0; this.choices = choices; this.fix = !!o.fix; $('cloud').children[0].textContent = o.who ?? 'RAJU · PARK HELPER'; $('cloud').classList.toggle('fix', this.fix); $('cloud').classList.toggle('many', choices.length > 3); $('cloud').classList.remove('timed'); this.radio = !!o.radio; this.until = o.hold ?? 0; this.on = true; this.ready = false; const e = $('cloud'); e.classList.toggle('radio', this.radio); e.classList.add('on'); e.children[1].textContent = ''; e.children[2].innerHTML = ''; },
  hide() { this.on = false; this.choices = []; this.ready = false; $('cloud').classList.remove('on'); },
  finish() { if (this.on && !this.radio) this.n = this.text.length; },
  pick(i) { if (!this.on || !this.ready || !this.choices[i]) return false; const f = this.choices[i][1]; this.hide(); f(); return true; },
  update(dt, blip) {
    if (!this.on) return; this.t += dt; const e = $('cloud'), was = Math.floor(this.n); if (this.n < this.text.length) { this.n = Math.min(this.text.length, this.n + dt * 46); const k = Math.floor(this.n); if (k !== was) { e.children[1].textContent = this.text.slice(0, k); if (k % 3 === 0 && this.text[k - 1] !== ' ') blip(); } this.done = this.t; }
    else if (!this.ready) { e.children[1].textContent = this.text; this.ready = true; e.children[2].innerHTML = this.choices.map(([l], i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${l}</button>`).join(''); }
    if (this.until && this.n >= this.text.length && this.t - this.done > this.until) this.hide();
  },
  // keep the bubble above his head, inside the screen
  place(head, camera) { const e = $('cloud'); if (!this.on || this.radio || this.fix) { e.style.transform = ''; return; } const p = head.clone().project(camera), w = e.offsetWidth, h = e.offsetHeight, x = p.z > 1 ? innerWidth / 2 : (p.x + 1) / 2 * innerWidth, y = p.z > 1 ? innerHeight * 0.45 : (1 - p.y) / 2 * innerHeight, X = clamp(x - w * 0.5, 12, Math.max(12, innerWidth - w - 12)), Y = clamp(y - h - 34, 42, Math.max(42, innerHeight - h - 24)); const far = Math.hypot(X - (this.x ?? 1e4), Y - (this.y ?? 1e4)), still = this.choices.length > 0; if (far > (still ? 90 : 0)) { this.x = X; this.y = Y; } else if (still && !this.ready) this.y = Math.min(this.y, Y); this.x = clamp(this.x, 12, Math.max(12, innerWidth - w - 12)); this.y = clamp(this.y, 42, Math.max(42, innerHeight - h - 24)); e.style.transform = `translate(${this.x}px,${this.y}px)`; e.style.setProperty('--tx', clamp(x - this.x, 40, w - 40).toFixed(0) + 'px'); },
};

// ---- the story ---------------------------------------------------------------
// go: { cable, deck, bye, ride(n), menu } are supplied by the game
export function story(go, S) {
  const say = (t, c) => cloud.show(t, c), first = () => say('Hey! You with the thin legs! I am Raju. I run the most DANGEROUS water park in the world.', [['Dangerous? Show me!', brave], ['Is it safe?', safe], ['Give me a brain teaser!', go.brain], ['No thanks, Aunty is waiting', bye]]);
  const brave = () => say('I like you! We go in my cable car. It is old, but it almost never falls.', [['Let us go!', go.cable], ['ALMOST never?', almost]]);
  const almost = () => say('Relax! Only the rope is old. And the wheels. And the car.', [['Fine. Take me there', go.cable], ['I changed my mind', bye]]);
  const safe = () => say('Safe? Hahaha! Last week ten people went in and nine came out. Very safe.', [['What happened to number ten?', ten], ['Good enough. Let us go', go.cable]]);
  const ten = () => say('Nobody knows. But his slipper still comes out every Sunday.', [['...Take me there', go.cable], ['I want to go home', bye]]);
  const bye = () => { cloud.show('Hahaha! Run to Aunty! I will be here when you are brave.', [], { hold: 2.2, radio: true }); go.bye(); };
  const again = () => say('You came back! Alive! Cable car, or my secret shortcut?', [['Cable car', go.cable], ['Shortcut', go.deck], ['Brain teasers!', go.brain], ['Not today', bye]]);
  const about = ['Cobra Coil! Three and a half fast circles. Then... a piece of the slide is missing. You fly over the hole. Usually.', 'Black Hole! A giant dark tunnel. The lights go off, two eyes open, and the floor disappears.', 'Death Drop! You stand on a trapdoor. I count to three. Fifty metres straight down, then a loop.', 'No Return! It goes under the ground, through fire. Then it chooses a way out. I never know which one.', 'Aunty Chase! A wild river in the dark. She sits behind you. She is hungry. Swim fast or she hugs you!', 'Ghost Train! One small cart, one long road. Rooms that turn, a bridge with a hole, and my old customers.'];
  const welcome = ['This is the top. Sixty metres. Do not lean on that fence, it is only paint. Which slide?', 'Still breathing? Good. Which one now?', 'Your legs are shaking. That means you want more!', 'I lost a bet because of you. Which slide?'];
  return { talk: () => (S.been ? again() : first()),
    about: (n) => cloud.show(about[n], [['TAKE ME THERE!', () => go.ride(n)], ['Show me another one', go.back]], { fix: true }),
    menu: () => { const t = S.fell ? 'You fell sixty metres and landed on TOP of the tower. Do not ask how. Where now?' : welcome[Math.min(3, S.rides ?? 0)]; S.fell = false; cloud.show(t, [...go.names.map((n, i) => [n, () => go.show(i)]), ['Brain teasers', go.brain]]); },
    radio: (t, hold = 2.0) => cloud.show(t, [], { radio: true, hold }) };
}
export const TRIP = [[0.03, 'Hold the bar. The other bar. That one is loose.'], [0.17, 'Strange. It is always night at my park. Even at lunch.'], [0.33, 'See the purple tunnel? People go in laughing. They come out quiet.'], [0.49, 'Wait... do you hear that?'], [0.72, 'Look at that sky. It was sunny when we left.'], [0.86, 'Welcome to DANGER WATER PARK. Nobody has asked for a refund. Nobody could.']];
export const SNAP = 0.55;

// ---- cable car ----------------------------------------------------------------
export function buildCable(scene, A, B) {
  const M = (color, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), steel = M(0x5a626b, 0.45, 0.7), yel = M(0xf0b414, 0.4), red = M(0xd8261c, 0.5), wood = M(0x8a5a34, 0.8);
  const at = (u, o = V()) => o.lerpVectors(A, B, u).add(V(0, -14 * u * (1 - u), 0)), pts = []; for (let i = 0; i <= 60; i++) pts.push(at(i / 60)); const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.045, 6), steel); line.frustumCulled = false; scene.add(line);
  const add = (p, g, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, C = (r, h) => new THREE.CylinderGeometry(r, r, h, 12), B3 = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const st = new THREE.Group(); st.position.set(A.x, 0, A.z); scene.add(st); add(st, C(0.14, A.y + 0.5), steel, 0, (A.y + 0.5) / 2, 0); add(st, C(0.5, 0.2), steel, 0, 0.1, 0); add(st, C(0.42, 0.12), yel, 0, A.y, 0);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#16102c'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#ffc928'; x.lineWidth = 10; x.strokeRect(9, 9, 494, 238); x.textAlign = 'center'; x.fillStyle = '#ffc928'; x.font = '900 italic 62px "Trebuchet MS",sans-serif'; x.fillText('DANGER', 256, 82); x.fillStyle = '#5fe3ff'; x.fillText('WATER PARK', 256, 150); x.fillStyle = '#fff'; x.font = '700 34px "Trebuchet MS",sans-serif'; x.fillText('Talk to Raju', 256, 210); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sign = add(st, new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }), 0, 2.5, 0.17); sign.rotation.y = 0; st.rotation.y = Math.atan2(-A.x + 3, -A.z + 6);
  const car = new THREE.Group(); scene.add(car); add(car, B3(2.3, 0.1, 1.7), wood, 0, 0, 0); for (const [w, d, X, Z] of [[2.3, 0.07, 0, 0.82], [2.3, 0.07, 0, -0.82], [0.07, 1.7, 1.12, 0], [0.07, 1.7, -1.12, 0]]) { add(car, B3(w, 0.5, d), red, X, 0.3, Z); add(car, B3(w, 0.06, d), yel, X, 1.0, Z); } for (const X of [-1.12, 1.12]) for (const Z of [-0.82, 0.82]) add(car, C(0.035, 2.2), yel, X, 1.1, Z); add(car, B3(2.5, 0.08, 1.9), red, 0, 2.22, 0); add(car, C(0.06, 0.85), steel, 0, 2.65, 0); add(car, C(0.16, 0.1), steel, 0, 3.05, 0, Math.PI / 2);
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 10), steel); m.position.set(B.x + 0.75, B.y - 1.6, B.z - 1.25); scene.add(m); const a = new THREE.Mesh(B3(0.16, 0.16, 1.5), steel); a.position.set(B.x + 0.38, B.y + 0.3, B.z - 0.62); a.rotation.y = Math.atan2(0.75, -1.25); scene.add(a); }
  const rope = add(car, C(0.03, 1), steel, 0, 3.55, 0); rope.visible = false;
  const p = V(), q = V(), fwd = V(), rest = () => { rope.visible = false; at(0.012, p); car.position.copy(p).add(V(0, -3.05, 0)); car.rotation.set(0, Math.atan2(B.x - A.x, B.z - A.z), 0); }; rest();
  return { car, rest, fwd, drop: 0, dv: 0, roll: 0, rv: 0,
    set(u, dt, t) { at(u, p); at(Math.min(1, u + 0.01), q); fwd.copy(q).sub(p).setY(0).normalize(); rope.visible = this.drop < -0.05; rope.scale.y = Math.max(0.01, -this.drop); rope.position.y = 3.05 - this.drop / 2; this.rv += (-this.roll * 7 - this.rv * 0.55) * dt; this.roll += this.rv * dt; car.position.copy(p).add(V(0, -3.05 + this.drop, 0)); car.rotation.set(0.03 * Math.sin(t * 1.3), Math.atan2(fwd.x, fwd.z), this.roll + 0.03 * Math.sin(t * 1.7), 'YXZ'); } };
}

// the rope is breaking: answer before the time runs out, or fall further
export const TEASERS = [
  { q: 'Three levers! RED says: "Blue is safe." BLUE says: "I am not safe." BLACK says: "Red is not safe." Only ONE of them tells the truth. Which lever is safe?', o: ['Red', 'Blue', 'Black'], a: 'Red' },
  { q: 'The rope holds 150 kilos! I am 80, you are 60, my lunch bag is 20. What do we throw out?', o: ['The lunch bag', 'Your left shoe', 'My red cap'], a: 'The lunch bag' },
  { q: 'The rope had 4 strands. One is already gone. One more breaks every 3 seconds. How long do we have?', o: ['9 seconds', '12 seconds', '6 seconds'], a: '9 seconds' },
  { q: 'The brake wants a password! It says: "The more you take, the more you leave behind."', o: ['Footsteps', 'Money', 'Food'], a: 'Footsteps' },
  { q: 'The ghost will hold the rope if you answer: "What gets wetter while it dries?"', o: ['A towel', 'The sun', 'A fish'], a: 'A towel' },
  { q: 'I see the clock in the mirror. In the mirror it says 3 o\'clock. What time is it really?', o: ['9 o\'clock', '3 o\'clock', '6 o\'clock'], a: '9 o\'clock' },
  { q: 'The lock says: "If you have me, you want to share me. If you share me, you do not have me."', o: ['A secret', 'A sandwich', 'A cold'], a: 'A secret' },
  { q: 'Five ghosts sit on the rope. I shoot one with my slipper. How many stay on the rope?', o: ['None, they fly away', 'Four', 'Five'], a: 'None, they fly away' },
];

// q: question, o: answers, a: the right one, w: why, s: short enough to answer in a hurry
export const BRAIN = [
  { s: 1, q: 'What has hands but cannot clap?', o: ['A clock', 'A monkey', 'A baby'], a: 'A clock', w: 'It has an hour hand and a minute hand.' },
  { s: 1, q: 'What goes up but never comes down?', o: ['Your age', 'A balloon', 'A kite'], a: 'Your age', w: 'Every birthday, one more. Never one less.' },
  { s: 1, q: 'The more there is of me, the less you see. What am I?', o: ['Darkness', 'Light', 'Glass'], a: 'Darkness', w: 'Like in my Black Hole slide.' },
  { s: 1, q: 'What has a neck but no head?', o: ['A bottle', 'A snake', 'A goat'], a: 'A bottle', w: 'A snake is nearly all neck, but it has a head!' },
  { s: 1, q: 'I have cities but no houses, and rivers but no water. What am I?', o: ['A map', 'A dream', 'A desert'], a: 'A map', w: 'Everything on it is only drawn.' },
  { s: 1, q: 'In a race you pass the person in second place. Which place are you in now?', o: ['Second', 'First', 'Third'], a: 'Second', w: 'You take their place. The first runner is still in front.' },
  { s: 1, q: 'How many months have 28 days?', o: ['All 12', 'Only 1', 'Only 6'], a: 'All 12', w: 'Every month has at least 28 days.' },
  { s: 1, q: 'Which is heavier: one kilo of iron or one kilo of cotton?', o: ['Both the same', 'Iron', 'Cotton'], a: 'Both the same', w: 'One kilo is one kilo.' },
  { s: 1, q: 'A farmer has 17 goats. All but 9 run away. How many are left?', o: ['9', '8', '17'], a: '9', w: '"All but 9" means 9 stayed.' },
  { s: 1, q: 'What do you break before you use it?', o: ['An egg', 'A cup', 'A chair'], a: 'An egg', w: 'Crack it first, then eat.' },
  { s: 1, q: 'What gets bigger the more you take away from it?', o: ['A hole', 'A cake', 'A stone'], a: 'A hole', w: 'Take away more earth and the hole grows.' },
  { s: 1, q: 'Dark room. One match, a candle, a lamp and a stove. What do you light first?', o: ['The match', 'The candle', 'The lamp'], a: 'The match', w: 'Without the match, nothing else burns.' },
  { s: 1, q: 'I answer you without a mouth and hear you without ears. What am I?', o: ['An echo', 'A phone', 'A parrot'], a: 'An echo', w: 'Shout in my tunnel and you will meet it.' },
  { s: 1, q: 'Which word becomes SHORTER when you add two letters to it?', o: ['Short', 'Small', 'Tiny'], a: 'Short', w: 'Short + er = shorter!' },
  { q: 'A bat and a ball cost 110 rupees together. The bat costs 100 more than the ball. How much is the ball?', o: ['5 rupees', '10 rupees', '15 rupees'], a: '5 rupees', w: 'Ball 5, bat 105. Together 110.' },
  { q: '5 machines make 5 laddus in 5 minutes. How long do 100 machines need for 100 laddus?', o: ['5 minutes', '100 minutes', '20 minutes'], a: '5 minutes', w: 'Each machine makes one laddu in 5 minutes.' },
  { q: 'Lotus leaves on a lake double every day. On day 48 the lake is full. When was it half full?', o: ['Day 47', 'Day 24', 'Day 40'], a: 'Day 47', w: 'It doubles in one day, so half was the day before.' },
  { q: 'A snail climbs a 10 metre wall. Each day it goes up 3 metres, each night it slips down 2. On which day does it reach the top?', o: ['Day 8', 'Day 10', 'Day 7'], a: 'Day 8', w: 'After 7 nights it is at 7 metres. On day 8 it climbs 3 more and is out.' },
  { q: 'What comes next?  2, 6, 12, 20, 30, ...', o: ['42', '40', '36'], a: '42', w: 'It grows by 4, 6, 8, 10, and then 12.' },
  { q: 'What comes next?  1, 1, 2, 3, 5, 8, ...', o: ['13', '11', '16'], a: '13', w: 'Add the last two numbers: 5 + 8 = 13.' },
  { q: 'I have no brothers or sisters. I point at a man and say: "His father is my father\'s son." Who is he?', o: ['My son', 'My father', 'Me'], a: 'My son', w: 'My father\'s only son is me. So I am his father.' },
  { q: 'Anu is taller than Bala. Bala is taller than Chitra. Chitra is taller than Dev. Who is the second shortest?', o: ['Chitra', 'Bala', 'Dev'], a: 'Chitra', w: 'From the shortest: Dev, Chitra, Bala, Anu.' },
  { q: 'Yesterday was the day after Thursday. What day is it today?', o: ['Saturday', 'Friday', 'Sunday'], a: 'Saturday', w: 'Yesterday was Friday, so today is Saturday.' },
  { q: 'Two fathers and two sons eat laddus. Each eats one whole laddu, but only 3 laddus are gone. How?', o: ['They are 3 people', 'One laddu was cut', 'One is lying'], a: 'They are 3 people', w: 'Grandfather, father and son. The one in the middle is both.' },
  { q: '8 balls look the same but one is heavier. You have a balance scale. How many weighings do you need to be sure?', o: ['2', '3', '4'], a: '2', w: 'Weigh 3 against 3. Then only 3 or 2 balls are left for one more weighing.' },
  { q: 'A bell takes 5 seconds to ring 6 times. How long does it take to ring 12 times?', o: ['11 seconds', '10 seconds', '12 seconds'], a: '11 seconds', w: 'Count the gaps: 6 rings have 5 gaps, 12 rings have 11.' },
  { q: 'I am a number. Lay me on my side and I am endless. Cut me in half across the middle and I am nothing.', o: ['8', '6', '1'], a: '8', w: 'On its side it is the sign for endless. Cut in half it is two zeros.' },
  { q: 'Gold is in one box. A says: "The gold is here." B says: "The gold is not here." C says: "The gold is not in A." Only ONE box tells the truth. Where is the gold?', o: ['Box B', 'Box A', 'Box C'], a: 'Box B', w: 'If it is in B, only C tells the truth. Any other box makes two of them true.' },
  { q: 'You cut one flat roti with 3 straight cuts. What is the most pieces you can get?', o: ['7', '6', '8'], a: '7', w: 'Every cut must cross the others in a different place: 2, then 4, then 7.' },
  { q: 'Aunty eats 1 laddu, then 2, then 4, doubling every minute. How many has she eaten in total after 5 minutes?', o: ['31', '16', '32'], a: '31', w: '1 + 2 + 4 + 8 + 16 = 31. And she is still hungry.' },
];
