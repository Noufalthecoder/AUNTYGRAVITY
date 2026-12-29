// Voices, eating, wood and air are real recordings (assets/sfx); wind, water and engines are generated live.
let ac, out, fx, noiseB, L = {}, muted = false, prev = {}, bird = 2, stepD = 0;
const now = () => ac.currentTime, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function gain(v, to = fx) { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }
function filt(type, f, q, to) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
function env(v, a, d, t = now(), to = fx) { const g = gain(0, to); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; }
function tone(type, f0, f1, dur, v, t = now(), a = 0.008, to = fx) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(v, a, dur, t, to)); o.start(t); o.stop(t + a + dur + 0.05); return o; }
function noise(type, f0, f1, dur, v, t = now(), q = 0.8, a = 0.01) { const s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; const b = filt(type, f0, q, env(v, a, dur, t)); b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + a + dur); s.connect(b); s.start(t, Math.random() * 2); s.stop(t + a + dur + 0.05); }
function loop(type, f, q) { const g = gain(0), b = filt(type, f, q, g), s = ac.createBufferSource(); s.buffer = noiseB; s.loop = true; s.connect(b); s.start(0, Math.random() * 2); return { g, b }; }
const set = (p, v, k = 0.08) => p.setTargetAtTime(v, now(), k);
// a sung vowel: buzzing vocal cords through mouth resonances
function vowel(pts, dur, v, F = [[850, 1], [1250, 0.6], [2900, 0.3]], t = now(), wob = 6) {
  const g = env(v * 5, 0.04, dur, t), o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; pts.forEach(([u, f], i) => i ? o.frequency.linearRampToValueAtTime(f, t + u * dur) : o.frequency.setValueAtTime(f, t)); vib.frequency.value = wob; vg.gain.value = pts[0][1] * 0.035; vib.connect(vg); vg.connect(o.frequency);
  for (const [f, a] of F) { const m = ac.createGain(); m.gain.value = a; m.connect(g); o.connect(filt('bandpass', f, 7, m)); } for (const n of [o, vib]) { n.start(t); n.stop(t + dur + 0.1); }
}

const CLIPS = 'a_up1 a_up2 a_up3 a_laugh1 a_laugh2 a_laugh3 a_mock m_up m_woohoo m_jump1 m_jump2 m_oof1 m_oof2 m_oof3 bite1 bite2 bite3 gulp wood1 wood2 wood3 wood4 crack swish rush drop crunch elephant splash m_scream1 m_scream2 l_rush l_rapid door coffin jar evil1 evil2'.split(' ');
const buf = {}, last = {}; let voice = null, world;
// random take, never the same one twice in a row
function take(group) { const o = group.split(' ').filter((n) => n !== last[group]); return (last[group] = o[Math.floor(Math.random() * o.length)] ?? group); }
function clip(names, v = 1, rate = 1, t = now(), to = world) { const n = take(names); if (!buf[n]) return null; const s = ac.createBufferSource(), g = gain(v, to); s.buffer = buf[n]; s.playbackRate.value = rate; s.connect(g); s.start(t); return { s, g, end: t + buf[n].duration / rate, n }; }
// one voice at a time: a more important line fades out the old one, a less important line is skipped; everything else dips under it
function speak(names, v, rate, pri, delay = 0) {
  const t = now() + delay; if (voice && voice.end > t) { if (pri < voice.pri) return; voice.g.gain.setTargetAtTime(0, t, 0.025); voice.s.stop(t + 0.15); }
  const c = clip(names, v, rate, t, names[0] === 'a' ? L.aTone : out); if (!c) return; if (names[0] !== 'a') { c.g.connect(gain(0.25, L.echo)); c.g.connect(gain(0.8, L.caveIn)); } voice = { ...c, pri }; const d = world.gain; d.cancelScheduledValues(t); d.setTargetAtTime(0.6, t, 0.06); d.setTargetAtTime(1, c.end - 0.1, 0.25);
}
const deep = (k) => 0.96 - 0.16 * k; // Aunty's voice gets deeper as she grows

export const sfx = {
  get level() { if (!ac) return -1; const d = new Float32Array(2048); L.an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length); },
  start() {
    if (ac) return; ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22; L.an = ac.createAnalyser(); comp.connect(L.an); L.an.connect(ac.destination); out = gain(0.9, comp); world = fx = gain(1, out);
    // soft open-air echo, so voices and impacts sit in the same place instead of sounding pasted on
    { const n = ac.sampleRate * 1.3 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = 0.35 - 0.27 * i / n; y += k * ((Math.random() * 2 - 1) - y); d[i] = i < 900 ? 0 : y * Math.pow(1 - i / n, 3.2); } } L.echo = ac.createConvolver(); L.echo.buffer = ir; L.echo.connect(gain(0.55, out)); fx.connect(gain(0.22, L.echo)); }
    // a long hard echo for the inside of the tunnel, and the two water loops
    { const n = ac.sampleRate * 3.4 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = 0.5 - 0.4 * i / n; y += k * ((Math.random() * 2 - 1) - y); d[i] = y * Math.pow(1 - i / n, 2.4) * (i < 1200 ? i / 1200 : 1); } } L.cave = ac.createConvolver(); L.cave.buffer = ir; L.caveIn = gain(0, L.cave); L.cave.connect(gain(0.9, out)); fx.connect(L.caveIn); }
    L.rushF = filt('lowpass', 9000, 0.4, gain(1)); L.rush = gain(0, L.rushF); L.rapid = gain(0, L.rushF); L.rumble = loop('lowpass', 85, 1.2); L.dread = gain(0, out); for (const f of [41, 43.6, 61.7]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(L.dread); o.start(); }
    // Aunty's own channel: pans with her, gets quieter and duller as she flies away
    L.aPan = ac.createStereoPanner(); L.aPan.connect(out); L.aEcho = gain(0.3, L.echo); L.aPan.connect(L.aEcho); L.aVol = gain(1, L.aPan); L.aTone = filt('lowpass', 16000, 0.5, L.aVol);
    const load = (n, left) => fetch(`assets/sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => { buf[n] = b; if (n[0] === 'l') { const s = L[n + 'S'] = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.06; s.loopEnd = b.duration - 0.06; s.connect(L[n.slice(2)]); s.start(); } }).catch(() => { if (left) setTimeout(() => load(n, left - 1), 1500); });
    for (const n of CLIPS) load(n, 4);
    noiseB = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noiseB.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + w * 0.029; b = 0.985 * b + w * 0.032; c = 0.95 * c + w * 0.048; d[i] = (a + b + c + w * 0.05) * 1.9; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[d.length - 4000 + i] * (1 - k); } noiseB = trim(noiseB, 4000);
    L.wind = loop('bandpass', 400, 0.6); L.hiss = loop('highpass', 2600, 0.5); L.flap = loop('lowpass', 700, 0.7); L.water = loop('bandpass', 520, 0.5); L.motor = loop('lowpass', 260, 1);
    const fo = ac.createOscillator(), fg = ac.createGain(); fo.frequency.value = 8.5; fg.gain.value = 0; fo.connect(fg); fg.connect(L.flap.g.gain); fo.start(); L.flapDepth = fg.gain;
    L.hum = gain(0); L.humF = filt('lowpass', 900, 1, L.hum); L.humO = ac.createOscillator(); L.humO.type = 'sawtooth'; L.humO.connect(L.humF); L.humO.start(); L.chop = ac.createOscillator(); L.chopD = ac.createGain(); L.chopD.gain.value = 0; L.chop.connect(L.chopD); L.chopD.connect(L.motor.g.gain); L.chop.start();
    L.pad = gain(0); for (const f of [110, 164.8, 220.6]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(L.pad); o.start(); }
    document.addEventListener('visibilitychange', () => { document.hidden ? ac.suspend() : ac.resume(); });
  },
  get voice() { return voice && voice.end > now() ? voice.n : null; }, get loaded() { return Object.keys(buf).length; },
  mute() { muted = !muted; if (ac) set(out.gain, muted ? 0 : 0.9, 0.02); return muted; },
  play(n, k = 0.5) {
    if (!ac || muted) return; const t = now();
    ({
      ding() { if (t - (L.dg ?? -9) < 0.7) return; L.dg = t; for (const [f, v] of [[784, 0.09], [1568, 0.03], [2352, 0.012]]) tone('sine', f, f, 0.7, v); for (const [f, v] of [[1175, 0.07], [2350, 0.02]]) tone('sine', f, f, 0.9, v, t + 0.1); },
      eat() { clip('bite1 bite2 bite3', 0.8); clip('gulp', 0.7, 0.9 - 0.15 * k, t + 0.85); },
      toss() { clip('swish', 0.7, 1.05); },
      laugh() { if ((L.fed = (L.fed ?? 0) + 1) % 2) speak('a_laugh1 a_laugh2 a_laugh3', 0.8, deep(k), 1, 1.35); }, // every second bite
      auntyUp() { speak('a_up1 a_up2 a_up3', 0.9, deep(k) - 0.08, 3, 0.12); },
      manUp() { speak('m_up', 0.85, 0.86, 3, 0.25); },
      oof() { speak('m_oof1 m_oof2 m_oof3', 0.8, 0.95, 2, 0.03); },
      haha() { speak('a_mock', 0.9, deep(k), 3, 0.5); },
      squeak() { clip('wood1 wood2 wood3 wood4', 0.2 + 0.5 * k, 0.85 + Math.random() * 0.15); },
      boom() { tone('sine', 95, 28, 0.6 + 0.7 * k, 0.85); noise('lowpass', 700, 60, 0.5 + 0.7 * k, 0.9); clip('crack', 0.5 + 0.3 * k, 0.62 - 0.2 * k); if (k > 0.55) clip('crunch', 0.7 * k, 0.3, t + 0.06); },
      creak() { clip('crack', 0.8, 0.75); },
      boing() { clip('wood1 wood2 wood3 wood4', 0.8, 0.8); },
      whoosh() { clip('rush', 0.95, 1.1); },
      chute() { noise('lowpass', 2400, 160, 0.32, 0.9, t, 0.8, 0.02); tone('sine', 95, 45, 0.25, 0.5); clip('swish', 0.9, 0.55); speak('m_woohoo', 0.8, 0.95, 2, 0.8); },
      fall() { clip('drop', 0.9, 0.8); },
      rubble() { clip('crunch', 0.75, 0.42, t + 0.1); },
      thud() { tone('sine', 110, 45, 0.18, 0.6); noise('lowpass', 900, 200, 0.16, 0.5); },
      splash() { clip('splash', 0.55 + 0.45 * k, 1.1 - 0.35 * k); tone('sine', 90, 34, 0.4, 0.5 * k); },
      scream() { speak('m_scream1 m_scream2', 1.15, 0.90 + Math.random() * 0.2, 4, 0.03); },
      thunder() { const d = 0.9 * k; noise('lowpass', 3800, 300, 0.35, 1.3 * k, t, 0.5, 0.004); noise('lowpass', 420, 45, 3.6, 2.2 * k, t + 0.04, 0.7, 0.06); noise('lowpass', 160, 40, 2.6, 1.8 * k, t + 0.7, 0.8, 0.3); tone('sine', 46, 27, 2.2, d, t + 0.05, 0.05); },
      door() { clip('door', 1, 0.8); }, coffin() { clip('coffin', 1, 0.75); }, jar() { clip('jar', 0.8, 0.7); },
      evil() { clip('evil1 evil2', 0.85, 0.82); },
      wail() { for (const [f, d] of [[420, 0], [531, 0.12]]) { const o = tone('sine', f, f * 0.55, 1.9, 0.10, t + d, 0.5, L.echo); o.detune.setValueAtTime(0, t); for (let i = 1; i < 12; i++) o.detune.linearRampToValueAtTime(i % 2 ? 60 : -60, t + d + i * 0.17); } noise('bandpass', 900, 380, 1.6, 0.25, t, 5, 0.4); },
      whisper() { for (let i = 0; i < 9; i++) noise('bandpass', 1500 + Math.random() * 2600, 1200 + Math.random() * 1500, 0.07 + Math.random() * 0.13, 0.13, t + i * 0.17 + Math.random() * 0.06, 3, 0.03); },
      train() { for (const [f, v] of [[277, 0.16], [330, 0.14], [415, 0.12], [494, 0.08]]) { tone('sawtooth', f, f * 0.985, 1.5, v, t, 0.06); tone('sawtooth', f * 1.006, f * 0.98, 1.5, v * 0.6, t, 0.06); } },
      clack() { tone('square', 210, 90, 0.035, 0.05 + 0.09 * k); noise('bandpass', 1900, 900, 0.04, 0.35 * k, t, 1.4, 0.002); },
      heart() { for (const d of [0, 0.22]) tone('sine', 62, 38, 0.16, d ? 0.55 : 0.8, t + d, 0.012); },
      roar() { clip('elephant', 1, 0.36); clip('elephant', 0.6, 0.27, t + 0.05); tone('sawtooth', 58, 31, 1.6, 0.16, t, 0.1); },
      clunk() { clip('crack', 0.9, 0.5); tone('square', 120, 45, 0.09, 0.25); },
      trap() { clip('crack', 1, 0.8); tone('sine', 150, 40, 0.3, 0.8); noise('bandpass', 1200, 300, 0.25, 0.8); },
      blip() { tone('triangle', 210 + Math.random() * 90, 170, 0.045, 0.05); },
      tweet() { for (let i = 0; i < 9; i++) tone('sine', i % 2 ? 2650 : 2350, i % 2 ? 2500 : 2250, 0.05, 0.10, t + i * 0.045); },
      geyser() { clip('l_rush', 0.9, 1.5); clip('rush', 0.9, 0.7); tone('sine', 50, 120, 0.9, 0.7); },
      tick() { tone('square', 740, 740, 0.07, 0.06); },
      step() { const b = buf.crunch; if (!b) return; const n = ac.createBufferSource(); n.buffer = b; n.playbackRate.value = 0.55 + Math.random() * 0.2; n.connect(filt('lowpass', 1700, 0.5, env(0.32, 0.012, 0.13))); n.start(t, Math.random() * (b.duration - 0.2), 0.2); }, // a slice of a real crunch, softened into grass
      wet() { noise('bandpass', 600, 1300, 0.2, 0.26, t, 0.7, 0.03); },
      jump() { speak('m_jump1 m_jump2', 0.6, 1, 1); },
      record() { [523, 659, 784, 1047].forEach((f, i) => { tone('triangle', f, f, i === 3 ? 0.7 : 0.16, 0.2, t + i * 0.12); tone('square', f, f, i === 3 ? 0.5 : 0.12, 0.035, t + i * 0.12); }); },
      trumpet() { clip('elephant', 0.9, 0.95); },
      horn() { for (const d of [0, 0.28]) { tone('square', 415, 405, 0.18, 0.13, t + d); tone('square', 523, 512, 0.18, 0.09, t + d); } },
      chirp() { const f = 2600 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone('sine', f, f * (0.75 + Math.random() * 0.5), 0.07, 0.035, t + i * 0.12); },
    })[n]?.();
  },
  // s: { y, speed, phase, chute, walk, wet, ground, kind, busy, out }
  update(dt, s) {
    if (!ac) return; const air = 1 - clamp((s.y - 215) / 130), w = clamp(s.speed), far = s.away ?? 0; set(L.aPan.pan, s.pan ?? 0, 0.1); set(L.aVol.gain, 1 - 0.72 * far, 0.12); set(L.aTone.frequency, 16000 * Math.pow(0.12, far), 0.12);
    set(L.wind.g.gain, (0.035 + 1.15 * w) * (0.85 + 0.15 * Math.sin(now() * 2.3) * Math.sin(now() * 0.9)) * air); set(L.wind.b.frequency, 260 + 1100 * w); set(L.hiss.g.gain, 0.55 * w * w * air); set(L.pad.gain, 0.05 * (1 - air), 0.4);
    const c = s.chute * air; set(L.flap.g.gain, 0.13 * c); set(L.flapDepth, 0.10 * c); set(L.water.g.gain, 0.05 * (1 - clamp(s.y / 25)) + (s.wet ? 0.07 * clamp(s.walk) : 0), 0.3);
    const k = s.kind ?? -1, on = s.busy ? 1 : 0; set(L.motor.g.gain, on * [0.17, 0, 0.24, 0, 0.5][k] || 0); set(L.motor.b.frequency, [150, 100, 420, 100, 520][k] || 150); L.chop.frequency.value = k === 2 ? 13 : 24; set(L.chopD.gain, on * (k === 2 ? 0.22 : k === 0 ? 0.07 : 0)); set(L.hum.gain, on * ([0.05, 0, 0, 0.07, 0][k] || 0)); L.humO.frequency.value = k === 3 ? 240 + 90 * Math.sin(now() * 11) : 62;
    { const r = s.ride, v = r?.v ?? 0, D = r?.dark ?? 0, C = r?.cart, on = r && !C ? 1 - (r.air ?? 0) * 0.8 : 0; if (C && !(r.air > 0.5)) { L.ck = (L.ck ?? 0) + v * 27 * dt; if (L.ck > 4.6) { L.ck = 0; this.play('clack', 0.3 + v); setTimeout(() => this.play('clack', 0.25 + v), Math.min(160, 22 / Math.max(0.1, v))); } } set(L.rush.gain, on * (0.16 + 0.95 * v), 0.12); set(L.rapid.gain, on * (0.42 + 0.5 * v) * (1 - 0.4 * D), 0.12); set(L.rushF.frequency, 1400 + 9000 * (1 - 0.72 * D) * (0.3 + v), 0.12); for (const n of ['l_rushS', 'l_rapidS']) if (L[n]) set(L[n].playbackRate, 0.8 + 0.55 * v, 0.2); set(L.rumble.g.gain, r ? 1.5 * v * (0.35 + D) : 0, 0.15); set(L.caveIn.gain, 0.6 * D, 0.2); set(L.dread.gain, r?.dread ? 0.10 : 0, r?.dread ? 0.9 : 0.08); }
    if (s.walk > 0.4 && s.ground && !s.out) { stepD += s.walk * dt; if (stepD > (s.walk > 2.6 ? 1.15 : 0.74)) { stepD = 0; this.play(s.wet ? 'wet' : 'step'); } }
    // the seesaw squeaks each time it changes direction
    if (Math.abs(s.av) > 0.03) { const d = Math.sign(s.av); if (prev.dir && d !== prev.dir && s.y < 6 && now() - (L.sq ?? 0) > 0.5) { L.sq = now(); this.play('squeak', s.seated ? 0.7 : 0.15); } s.dir = d; } else s.dir = prev.dir;
    if ((bird -= dt) < 0) { bird = 5 + Math.random() * 8; if (s.y < 25 && !s.ride) this.play('chirp'); }
    if (s.chute > 0.05 && !(prev.chute > 0.05) && s.out) this.play('chute'); prev = { ...s };
  },
};
function trim(b, n) { const r = ac.createBuffer(1, b.length - n, b.sampleRate); r.copyToChannel(b.getChannelData(0).subarray(0, b.length - n), 0); return r; }
