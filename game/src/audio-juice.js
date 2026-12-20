// Synthesised rig bells and flock calls: every point, reward and warning
// gets a sound as well as a picture. No audio files, no network.

let ctx = null;
function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  try {
    const ac = audio(), t = ac.currentTime;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t); osc.stop(t + dur);
  } catch (e) { /* sound is juice, never a blocker */ }
}

// Rig bell: pitch climbs with the formation multiplier.
export function bellGate(multiplier) {
  const base = 523 * Math.pow(2, Math.min(12, multiplier) / 12);
  tone(base, 0.5, 'sine', 0.16);
  tone(base * 2, 0.32, 'sine', 0.06);
}
export function bellTick() { tone(880, 0.08, 'sine', 0.025); }
export function ribbonSave() { tone(392, 0.3, 'triangle', 0.12, 587); }
export function ribbonSnap() { tone(220, 0.35, 'sawtooth', 0.07, 110); }
export function warningCall() { tone(740, 0.16, 'square', 0.045); setTimeout(() => tone(740, 0.16, 'square', 0.045), 190); }
export function featFanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 110)); }
export function landingThump(grade) {
  tone(grade === 'S' ? 196 : 147, 0.5, 'sine', 0.2, 73);
  if (grade === 'S' || grade === 'A') setTimeout(() => bellGate(8), 220);
}
export function craneCall() { tone(1180, 0.22, 'sine', 0.05, 880); }
export function decisionChime() { tone(659, 0.25, 'triangle', 0.1); setTimeout(() => tone(880, 0.3, 'triangle', 0.1), 130); }
