// Tiny WebAudio synth: no assets, all generated. Pitch varies ±10% per play
// so repeats don't grate.
// MASTER MUTE: set false to silence everything. Sound is back ON now that
// the looping drone bugs (per-frame beep + re-aggro chant) are fixed.
const SOUND_ON = true;
let actx = null;
function ac() {
  if (!SOUND_ON) return null;
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
const rng = (a, b) => a + Math.random() * (b - a);

function tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'square', vol = 0.15, delay = 0 }) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise({ dur = 0.12, vol = 0.2, delay = 0, low = 400 }) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(); s.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t);
}

export const SFX = {
  punch() { noise({ dur: .09, vol: .22, low: 900 }); tone({ freq: rng(160, 190), freqEnd: 60, dur: .08, type: 'triangle', vol: .18 }); },
  kick() { noise({ dur: .16, vol: .28, low: 1400 }); tone({ freq: rng(240, 300), freqEnd: 80, dur: .18, type: 'triangle', vol: .2 }); tone({ freq: rng(600, 700), freqEnd: 200, dur: .12, type: 'sine', vol: .1, delay: .02 }); },
  hitHard() { noise({ dur: .16, vol: .3, low: 500 }); tone({ freq: rng(110, 140), freqEnd: 40, dur: .15, type: 'sawtooth', vol: .22 }); },
  hurt() { tone({ freq: rng(300, 340), freqEnd: 120, dur: .18, type: 'square', vol: .16 }); },
  down() { tone({ freq: 220, freqEnd: 55, dur: .4, type: 'sawtooth', vol: .2 }); },
  dmPickup() { tone({ freq: rng(520, 570), freqEnd: 900, dur: .18, type: 'triangle', vol: .14 }); tone({ freq: rng(760, 820), dur: .22, type: 'sine', vol: .1, delay: .08 }); },
  light() { tone({ freq: 660, dur: .3, type: 'sine', vol: .14 }); tone({ freq: 880, dur: .35, type: 'sine', vol: .12, delay: .1 }); tone({ freq: 1100, dur: .4, type: 'sine', vol: .1, delay: .2 }); },
  dark() { tone({ freq: rng(180, 220), freqEnd: 70, dur: .4, type: 'sawtooth', vol: .2 }); noise({ dur: .3, vol: .12, low: 300, delay: .05 }); },
  quest() { [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: .18, type: 'triangle', vol: .13, delay: i * .09 })); },
  artifact() { [659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: .25, type: 'sine', vol: .12, delay: i * .11 })); },
  skill() { [440, 660, 880].forEach((f, i) => tone({ freq: f, dur: .2, type: 'triangle', vol: .13, delay: i * .07 })); },
  nova() { tone({ freq: 200, freqEnd: 800, dur: .5, type: 'sine', vol: .2 }); noise({ dur: .5, vol: .2, low: 1200 }); },
  bolt() { tone({ freq: rng(500, 600), freqEnd: 90, dur: .35, type: 'sawtooth', vol: .18 }); },
  talk() { tone({ freq: rng(380, 420), dur: .06, type: 'square', vol: .08 }); },
  door() { noise({ dur: .2, vol: .15, low: 250 }); },
  step() { noise({ dur: .04, vol: .05, low: 700 }); },
  sectChant() { [147, 220, 147, 196].forEach((f, i) => tone({ freq: f, dur: .3, type: 'sine', vol: .08, delay: i * .25 })); },
  ambush() { noise({ dur: .3, vol: .3, low: 700 }); [110, 98, 87].forEach((f, i) => tone({ freq: f, freqEnd: f * .8, dur: .35, type: 'sawtooth', vol: .18, delay: i * .12 })); },
  clue() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, dur: .3, type: 'sine', vol: .12, delay: i * .09 })); noise({ dur: .4, vol: .06, low: 2000, delay: .1 }); },
};
