// The nine migration legs: each is its own venue with a palette, weather,
// gate layout and a signature obstacle that works in the flight model,
// not just a label. Thread every Formation Gate with the whole V intact,
// then land the flock at the roost runway before dark.

export const RIGS = [
  { id: 'kite', name: 'PW-Kite Pedal Rig', wing: 'wide canvas wing', turn: 0.82, pedal: 1.0, grip: 1.25,
    note: 'Slow, forgiving turns. Ribbons forgive a rough hand.' },
  { id: 'dart', name: 'Reed Dart Rig', wing: 'narrow reed wing', turn: 1.25, pedal: 1.18, grip: 0.95,
    note: 'Fast pedals, sharp bank. Ribbons snap if you yank.' },
  { id: 'ox', name: 'Delta Ox Rig', wing: 'twin-boom hauler', turn: 0.95, pedal: 0.88, grip: 1.05,
    note: 'Heavy and steady in shear. Climbs like a cart horse.' },
];

// palette: sky bands, sun, clouds, ground patchwork, water, ridge layers.
// weather: signature mechanic strengths read by flight-model.js.
// map: [x, y] percent position on the winding migration route.
export const LEGS = [
  { n: 1, name: 'Delta Dawn', venue: 'delta', icon: '☀', from: 'Reed Roost', to: 'First Water',
    gates: 4, gateR: 27, shear: 4, wind: 2, dark: 150, fog: 0.0015,
    obstacle: 'gentle dawn thermals · wide gates',
    mission: { kind: 'clean', label: 'FIRST FLIGHT', detail: 'Clean 3 gates with the V intact', goal: 3 },
    blurb: 'Flooded paddy mirrors at first light. Learn the ribbons here.',
    layout: 'gentle', weather: { thermal: 2.2 },
    palette: { horizon: '#f7e7c3', mid: '#bfe6ef', zenith: '#5db9d6', sun: '#fff3c4', sunY: 0.22,
      cloud: '#ffffff', cloudShade: '#f7ead2',
      ground: ['#679763', '#7fae5f', '#93c572', '#7fb069', '#6fb7a5'],
      water: '#2a9d8f', waterLight: '#57c4b8', bank: '#e9d8a6',
      ridge: ['#7d9bb8', '#5b8e7d', '#4a7a63'] },
    map: [8, 78] },
  { n: 2, name: 'Reed Maze', venue: 'reed', icon: '≋', from: 'First Water', to: 'Maze Bend',
    gates: 5, gateR: 24, shear: 6, wind: 4, dark: 150, fog: 0.0019,
    obstacle: 'zigzag gates between reed towers',
    mission: { kind: 'survey', label: 'REED SURVEY', detail: 'Fly low over 3 survey buoys', goal: 3 },
    blurb: 'A green maze of reed towers. Gates zigzag low between the walls.',
    layout: 'zigzag', weather: { towerGust: 5 },
    palette: { horizon: '#eef3c8', mid: '#a8d8b9', zenith: '#4f9d8f', sun: '#fff8d6', sunY: 0.34,
      cloud: '#f4fff4', cloudShade: '#d8ecd2',
      ground: ['#3e7d4e', '#4c9159', '#5da463', '#2f6b45', '#6fb7a5'],
      water: '#1f7a6d', waterLight: '#3aa68f', bank: '#8a9a5b',
      ridge: ['#6b9e8a', '#4a7a63', '#35604c'] },
    map: [19, 60] },
  { n: 3, name: 'Salt Flats', venue: 'salt', icon: '✦', from: 'Maze Bend', to: 'White Pan',
    gates: 5, gateR: 23, shear: 8, wind: 5, dark: 145, fog: 0.0011,
    obstacle: 'wild salt thermals lift the V',
    mission: { kind: 'energy', label: 'THIN-ENERGY FERRY', detail: 'Roost with flock energy 55+ — pedal light', goal: 55 },
    blurb: 'White-pink salt pans under hard glare. Thermals toss the flock up.',
    layout: 'thermal', weather: { thermal: 7.5 },
    palette: { horizon: '#ffe9ec', mid: '#cdeffb', zenith: '#6ec6e8', sun: '#ffffff', sunY: 0.52,
      cloud: '#ffffff', cloudShade: '#ffe3ec',
      ground: ['#fdf6ec', '#fbe8e4', '#f6d9e0', '#fffaf0', '#f3cdd8'],
      water: '#f2a7bb', waterLight: '#ffc7d4', bank: '#ffffff',
      ridge: ['#c9a7b8', '#b08aa0', '#96748a'] },
    map: [31, 70] },
  { n: 4, name: 'Shear Coast', venue: 'coast', icon: '≈', from: 'White Pan', to: 'Cliff Roost',
    gates: 6, gateR: 22, shear: 13, wind: 9, dark: 140, fog: 0.0016,
    obstacle: 'cliff shear shoves the V sideways',
    mission: { kind: 'mail', label: 'CLIFF MAIL', detail: 'Drop the mail pouch at the cliff marker, slow', goal: 1 },
    blurb: 'Sea cliffs and breaking surf. The shear line never lets go.',
    layout: 'coast', weather: { shearMul: 1.45 },
    palette: { horizon: '#ffe3c2', mid: '#9fd8e8', zenith: '#3d8bc2', sun: '#ffd9a0', sunY: 0.30,
      cloud: '#ffffff', cloudShade: '#d9ecf5',
      ground: ['#7d9b6a', '#93a86b', '#c2b280', '#6b8f5e', '#a8a06b'],
      water: '#14608f', waterLight: '#2e8fc2', bank: '#e8d9ae',
      ridge: ['#8aa8b8', '#5f7f74', '#47685c'] },
    map: [43, 48] },
  { n: 5, name: 'Fog Marsh', venue: 'fog', icon: '☁', from: 'Cliff Roost', to: 'Grey Water',
    gates: 6, gateR: 22, shear: 7, wind: 4, dark: 140, fog: 0.0052,
    obstacle: 'thick fog · gates ring with bells',
    mission: { kind: 'threaded', label: 'BELL LINE', detail: 'Thread 5 fog gates by their bells', goal: 5 },
    blurb: 'Grey marsh fog swallows the course. Follow the glowing bell gates.',
    layout: 'fogline', weather: { fogVis: 1 },
    palette: { horizon: '#e8ece7', mid: '#c3cfc9', zenith: '#8fa5a0', sun: '#f2f2e4', sunY: 0.26,
      cloud: '#eef2ee', cloudShade: '#ccd6d0',
      ground: ['#5d7263', '#6b8271', '#4c6152', '#7a8f7c', '#93a894'],
      water: '#5f7f7a', waterLight: '#7fa39b', bank: '#9aa78f',
      ridge: ['#93a5a0', '#758a84', '#5c716b'] },
    map: [54, 62] },
  { n: 6, name: 'Canyon Thermals', venue: 'canyon', icon: '⛰', from: 'Grey Water', to: 'Red Slot',
    gates: 6, gateR: 21, shear: 11, wind: 8, dark: 140, fog: 0.0013,
    obstacle: 'narrow walls · up and down drafts',
    mission: { kind: 'nowall', label: 'SLOT THREAD', detail: 'Thread the canyon with zero wall scrapes', goal: 0 },
    blurb: 'An orange slot canyon. Walls squeeze the V; drafts alternate.',
    layout: 'canyon', weather: { wallHalf: 74, draft: 6.5 },
    palette: { horizon: '#ffd9a8', mid: '#f2b880', zenith: '#7fb2d9', sun: '#ffe3b3', sunY: 0.44,
      cloud: '#fff1de', cloudShade: '#f2cfa8',
      ground: ['#c96f3b', '#b85c30', '#d98a4b', '#a84e2c', '#e0a05c'],
      water: '#7a4a2b', waterLight: '#9c6644', bank: '#e8b07a',
      ridge: ['#a85f3d', '#8f4c2e', '#743c24'] },
    map: [64, 40] },
  { n: 7, name: 'Hawk Ridge', venue: 'ridge', icon: '▲', from: 'Red Slot', to: 'Pine Roost',
    gates: 7, gateR: 20, shear: 12, wind: 8, dark: 135, fog: 0.0016,
    obstacle: 'a ridge hawk scatters the V',
    mission: { kind: 'rescue', label: 'STRAGGLER RESCUE', detail: 'Reach Jun the straggler, hold calm 3 s', goal: 3 },
    blurb: 'Pine ridge tops in thin air. Something hunts the left wing.',
    layout: 'ridge', weather: { hawk: 1 },
    palette: { horizon: '#f2e3bd', mid: '#a8d0e0', zenith: '#4a90c2', sun: '#fff0c0', sunY: 0.38,
      cloud: '#ffffff', cloudShade: '#e3ecf2',
      ground: ['#2f5d3a', '#386641', '#477a4a', '#274d31', '#5d8f5a'],
      water: '#2a6d8f', waterLight: '#4a9dc2', bank: '#8a7a5b',
      ridge: ['#6b8fa8', '#4a6d5c', '#33523f'] },
    map: [74, 56] },
  { n: 8, name: 'Storm Edge', venue: 'storm', icon: '⚡', from: 'Pine Roost', to: 'Rain Wall',
    gates: 7, gateR: 19, shear: 17, wind: 13, dark: 130, fog: 0.0030,
    obstacle: 'random gusts · slanting rain',
    mission: { kind: 'timeleft', label: 'BEAT THE STORM', detail: 'Roost with 35 s of dark to spare', goal: 35 },
    blurb: 'The grey-purple edge of a storm. Gusts arrive unannounced.',
    layout: 'storm', weather: { gust: 9 },
    palette: { horizon: '#b8b3cc', mid: '#8d94b8', zenith: '#4c5578', sun: '#d9d4e8', sunY: 0.20,
      cloud: '#6b7294', cloudShade: '#4c5270',
      ground: ['#4a5d52', '#55685a', '#3d4f45', '#61755f', '#71806a'],
      water: '#3d5a6b', waterLight: '#557a8a', bank: '#7a7f6b',
      ridge: ['#6b7294', '#555d7a', '#40465e'] },
    map: [85, 34] },
  { n: 9, name: 'Home Roost Dusk', venue: 'dusk', icon: '☾', from: 'Rain Wall', to: 'Winter Roost',
    gates: 8, gateR: 18, shear: 14, wind: 9, dark: 125, fog: 0.0021,
    obstacle: 'narrow final gates · Old Sef fragile',
    mission: { kind: 'lantern', label: 'LANTERN RUN', detail: 'Light 4 roost lanterns on the way home', goal: 4 },
    blurb: 'Gold-purple dusk and lantern light. Bring Old Sef home.',
    layout: 'dusk', weather: { sefDrain: 1.9 },
    palette: { horizon: '#ffb37a', mid: '#c97a9c', zenith: '#4a4478', sun: '#ffb37a', sunY: 0.10,
      cloud: '#e8a7b8', cloudShade: '#9c6b94',
      ground: ['#4a5d3a', '#5d6b42', '#3d4f38', '#6b7a4a', '#7a8452'],
      water: '#5c4a7a', waterLight: '#8a6ba8', bank: '#c9973f',
      ridge: ['#7a5c7a', '#5c4470', '#42305c'] },
    map: [94, 52] },
];


// Roost refits: pick 1 of 3 between legs, paid in feathers earned from
// clean gates, landing grade and the leg mission. Every refit is a
// trade, never a free upgrade, and its numbers bite in the flight model.
export const REFITS = [
  { id: 'ribbon-silk', name: 'Ribbon Silk', icon: '≋', cost: 3,
    plus: 'Ribbon grip +20% — bank harder, snap later', minus: 'Pedal power −8%',
    mods: { grip: 1.20, pedal: 0.92 } },
  { id: 'light-frame', name: 'Light Frame', icon: '◇', cost: 3,
    plus: 'Stall speed −9 km/h — float the landing', minus: 'Shear shoves +25% harder',
    mods: { stall: -2.5, shove: 1.25 } },
  { id: 'bell-harness', name: 'Bell Harness', icon: '♪', cost: 4,
    plus: 'Old Sef timer drains 25% slower', minus: 'Multiplier climbs every 2nd clean gate',
    mods: { sefDrain: 0.75, multSlow: 1 } },
  { id: 'wide-flap', name: 'Wide Flap Canvas', icon: '▭', cost: 2,
    plus: 'Touch down 14 km/h faster, still safe', minus: 'Turn rate −6%',
    mods: { landSpeed: 4, turn: 0.94 } },
  { id: 'thermal-bellows', name: 'Thermal Bellows', icon: '☀', cost: 3,
    plus: 'Thermal lift +35% — ride the pans', minus: 'Flock energy drains 15% faster',
    mods: { thermal: 1.35, energyDrain: 1.15 } },
  { id: 'storm-rudder', name: 'Storm Rudder', icon: '⚡', cost: 4,
    plus: 'Gusts and shear shove 30% less', minus: 'Pedal power −5%',
    mods: { shove: 0.70, pedal: 0.95 } },
];
export const SCALE_STRIP = '9 LEGS · 27 NAMED CRANES · 3 RIGS · 24 FEATS · 6 REFITS · 9 MISSIONS';

// Gate course per venue layout: each leg flies a different line, and the
// course carries the venue props the model and renderer share (thermal
// columns, reed towers, canyon centre, lanterns).
export function gateCourse(leg) {
  const gates = [];
  const spacing = { gentle: 240, zigzag: 222, thermal: 235, coast: 230, fogline: 195,
    canyon: 220, ridge: 225, storm: 215, dusk: 210 }[leg.layout] || 230;
  for (let i = 0; i < leg.gates; i++) {
    const t = leg.gates > 1 ? i / (leg.gates - 1) : 0;
    let x, y;
    switch (leg.layout) {
      case 'zigzag': // low alternating slalom between reed towers
        x = (i % 2 ? 1 : -1) * (52 + (i % 3) * 13); y = 46 + (i % 2) * 13; break;
      case 'thermal': // wide sweep, gates ride high then dip
        x = Math.sin(i * 1.25 + 1) * 88; y = i % 2 ? 94 : 54; break;
      case 'coast': // hugging the cliff line, sea on the left
        x = 46 + Math.sin(i * 1.5) * 34; y = 66 + Math.sin(i * 2.1) * 14; break;
      case 'fogline': // near-straight bell line, short hops
        x = Math.sin(i * 0.9) * 26; y = 58 + Math.sin(i * 1.7) * 8; break;
      case 'canyon': // threaded down the slot centre
        x = canyonCentre(-260 - i * spacing) + Math.sin(i * 1.9) * 15;
        y = 74 + Math.sin(i * 2.2) * 17; break;
      case 'ridge': // high over the pine tops
        x = Math.sin(i * 1.45 + 2) * 64; y = 88 + Math.sin(i * 1.8) * 12; break;
      case 'storm': // erratic line, gusts move the goalposts
        x = Math.sin(i * 2.35) * 76; y = 62 + Math.sin(i * 2.9 + 1) * 20; break;
      case 'dusk': // weaving descent toward the lantern roost
        x = Math.sin(i * 1.6 + 0.5) * (66 - t * 26); y = 84 - t * 34; break;
      default: // gentle dawn weave, wide and kind
        x = Math.sin(i * 1.7 + leg.n) * 48 * (0.4 + t);
        y = 62 + Math.sin(i * 2.3 + leg.n * 2) * 13;
    }
    gates.push({ x, y, z: -260 - i * spacing, r: leg.gateR, clean: null });
  }
  const last = gates[gates.length - 1];
  const runway = { x: leg.layout === 'canyon' ? canyonCentre(last.z - 420) : last.x * 0.4,
    y: 0, z: last.z - 420, hdg: 0 };
  // Venue props shared by model + renderer.
  const thermals = gates.filter((_, i) => i % 2 === 0)
    .map(g => ({ x: g.x + 26, z: g.z + 70, r: 52 }));
  const towers = [];
  if (leg.venue === 'reed') {
    for (let i = 0; i < leg.gates + 2; i++) {
      const z = -180 - i * spacing;
      towers.push({ x: (i % 2 ? -1 : 1) * 34, z, h: 52 + (i % 3) * 12 });
      towers.push({ x: (i % 2 ? 1 : -1) * 118, z: z - 90, h: 44 + (i % 2) * 14 });
    }
  }
  const lanterns = [];
  if (leg.venue === 'dusk' || leg.venue === 'fog') {
    for (let i = 0; i < 16; i++)
      lanterns.push({ x: Math.sin(i * 1.35) * 72, z: -140 - i * 118, h: 26 + (i % 3) * 7 });
  }
  // Mission markers: buoys, mail drop, straggler, lanterns — physical
  // points the model scores when the V reaches them.
  const markers = [];
  const kind = (leg.mission || {}).kind;
  const at = (gi, dx, dy) => { const g = gates[Math.min(gi, gates.length - 1)];
    return { x: g.x + dx, y: dy !== undefined ? dy : g.y - 8, z: g.z + 60, hit: false }; };
  if (kind === 'survey') markers.push(at(0, 44, 42), at(2, -48, 42), at(4, 44, 42));
  if (kind === 'mail') markers.push(at(3, 52, 52));
  if (kind === 'rescue') markers.push(at(5, -58));
  if (kind === 'lantern') markers.push(at(0, 46), at(2, -46), at(4, 46), at(6, -40));
  return { gates, runway, thermals, towers, lanterns, markers };
}

// The canyon slot centre wanders; walls sit wallHalf either side of it.
export function canyonCentre(z) {
  return Math.sin(z * 0.0022) * 46 + Math.sin(z * 0.0009) * 26;
}
