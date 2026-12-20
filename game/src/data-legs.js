// The nine migration legs: route, weather, obstacle and difficulty.
// Each leg is a short formation flight: thread every Formation Gate with
// the whole V intact, then land the flock at the roost runway before dark.

export const RIGS = [
  { id: 'kite', name: 'PW-Kite Pedal Rig', wing: 'wide canvas wing', turn: 0.82, pedal: 1.0, grip: 1.25,
    note: 'Slow, forgiving turns. Ribbons forgive a rough hand.' },
  { id: 'dart', name: 'Reed Dart Rig', wing: 'narrow reed wing', turn: 1.25, pedal: 1.18, grip: 0.95,
    note: 'Fast pedals, sharp bank. Ribbons snap if you yank.' },
  { id: 'ox', name: 'Delta Ox Rig', wing: 'twin-boom hauler', turn: 0.95, pedal: 0.88, grip: 1.05,
    note: 'Heavy and steady in shear. Climbs like a cart horse.' },
];

export const LEGS = [
  { n: 1, name: 'Delta Dawn', from: 'Reed Roost', to: 'First Water', gates: 4, gateR: 26, shear: 4,
    obstacle: 'gentle dawn thermals', sky: [0.66, 0.86, 0.92], fog: 0.0016, dark: 150, wind: 2 },
  { n: 2, name: 'Reed Maze', from: 'First Water', to: 'Maze Bend', gates: 5, gateR: 24, shear: 6,
    obstacle: 'reed-wall crosswind', sky: [0.62, 0.84, 0.90], fog: 0.0018, dark: 150, wind: 4 },
  { n: 3, name: 'Salt Flats', from: 'Maze Bend', to: 'White Pan', gates: 5, gateR: 23, shear: 8,
    obstacle: 'rising salt thermals', sky: [0.70, 0.88, 0.94], fog: 0.0014, dark: 145, wind: 5 },
  { n: 4, name: 'Delta Dawn II', from: 'White Pan', to: 'Shear Crossing', gates: 6, gateR: 22, shear: 11,
    obstacle: 'shear line at the crossing', sky: [0.64, 0.83, 0.90], fog: 0.0019, dark: 140, wind: 7 },
  { n: 5, name: 'Canyon Thermals', from: 'Shear Crossing', to: 'Red Slot', gates: 6, gateR: 21, shear: 12,
    obstacle: 'wild canyon thermals', sky: [0.72, 0.85, 0.88], fog: 0.0017, dark: 140, wind: 8 },
  { n: 6, name: 'Fog Banks', from: 'Red Slot', to: 'Grey Water', gates: 6, gateR: 21, shear: 10,
    obstacle: 'fog banks hide the gates', sky: [0.74, 0.84, 0.88], fog: 0.0042, dark: 135, wind: 6 },
  { n: 7, name: 'Predator Ridge', from: 'Grey Water', to: 'Hawk Ridge', gates: 7, gateR: 20, shear: 13,
    obstacle: 'a ridge hawk scatters the V', sky: [0.66, 0.82, 0.90], fog: 0.0018, dark: 135, wind: 9 },
  { n: 8, name: 'Storm Edge', from: 'Hawk Ridge', to: 'Rain Wall', gates: 7, gateR: 19, shear: 17,
    obstacle: 'storm-edge gusts', sky: [0.58, 0.74, 0.86], fog: 0.0026, dark: 130, wind: 12 },
  { n: 9, name: 'Home Before Dark', from: 'Rain Wall', to: 'Winter Roost', gates: 8, gateR: 18, shear: 15,
    obstacle: 'dusk, narrow gates, tired wings', sky: [0.70, 0.76, 0.88], fog: 0.0022, dark: 125, wind: 10 },
];

// Gate course for a leg: a weaving line of formation gates ending at the
// roost runway. Deterministic per leg so every pilot flies the same sky.
export function gateCourse(leg) {
  const gates = [];
  for (let i = 0; i < leg.gates; i++) {
    const t = i / Math.max(1, leg.gates - 1);
    gates.push({
      x: Math.sin(i * 1.7 + leg.n) * 55 * (0.4 + t),
      y: 62 + Math.sin(i * 2.3 + leg.n * 2) * 16,
      z: -260 - i * 240,
      r: leg.gateR,
      clean: null,
    });
  }
  const last = gates[gates.length - 1];
  return { gates, runway: { x: last.x * 0.4, y: 0, z: last.z - 420, hdg: 0 } };
}
