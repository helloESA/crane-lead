// The 27 named cranes of the flock and the 24 feats they can earn.
// Slot 0 is Old Sef, the elder: his energy drains fastest and his timer
// is the clock the whole formation flies against.

const NAMES = [
  'Old Sef', 'Mira', 'Jun', 'Tova', 'Bram', 'Sella', 'Odo', 'Piri', 'Hana',
  'Kell', 'Runa', 'Ivo', 'Moss', 'Tilde', 'Arun', 'Fenn', 'Lio', 'Saba',
  'Wren', 'Cato', 'Nils', 'Aya', 'Boro', 'Elke', 'Tam', 'Vesna', 'Yori',
];
const TRAITS = [
  'elder, timer-fragile', 'fastest left wing', 'first-year juvenile', 'steady in shear',
  'loud caller', 'thermal finder', 'heavy bones', 'never complains', 'dawn singer',
  'right-wing anchor', 'fog navigator', 'restless', 'moss-green scarf', 'gate counter',
  'river watcher', 'gust rider', 'small and brave', 'old campaigner',
  'quick to regroup', 'landing scout', 'north-wind nose', 'bright crown',
  'slow starter', 'ribbon keeper', 'tailwind thief', 'dusk eyes', 'last to tire',
];

// V-formation slots: leader (the glider) at the point, cranes trailing in
// two arms, sized so the whole V fits inside the chase camera frame.
// Returns local offsets; the flight model adds lag and drift.
export function flockSlots() {
  return NAMES.map((name, i) => {
    if (i === 0) return { name, trait: TRAITS[i], side: 1, rank: 4, dx: 19.4, dy: 0.8, dz: 8.8 };
    const side = i % 2 === 0 ? 1 : -1;
    const rank = Math.ceil(i / 2);
    return { name, trait: TRAITS[i], side, rank, dx: side * (9 + rank * 2.6), dy: 2 - rank * 0.3, dz: rank * 2.2 };
  });
}

export const FEATS = [
  ['First Gate', 'Thread your first Formation Gate'],
  ['Clean V', 'Pass a gate with the whole flock inside'],
  ['Unbroken V', 'Finish a leg with no ribbon snapped'],
  ['Ribbon Save', 'Pull a straining ribbon back from the edge'],
  ['Old Sef Home', 'Bring Old Sef to the roost'],
  ['Shepherd', 'Regroup a scattered wing'],
  ['Thermal Rider', 'Climb 60 m in one thermal'],
  ['Dawn Patrol', 'Finish Leg 1 before the dark timer'],
  ['Maze Runner', 'Clean every gate of Leg 2'],
  ['Salt Saint', 'No stall on the Salt Flats'],
  ['Shear Proof', 'Cross the shear line holding x4'],
  ['Canyon Ghost', 'Clean every gate of Leg 5'],
  ['Fog Reader', 'Find three gates in the fog banks'],
  ['Hawk Dodger', 'Reform the V after the ridge hawk'],
  ['Storm Edge', 'Finish Leg 8 with integrity above 50%'],
  ['Home Before Dark', 'Land the flock on Leg 9'],
  ['Greased Landing', 'Earn an S landing grade'],
  ['Soft Hands', 'Land with the whole flock attached'],
  ['Multiplier x8', 'Hold the V to an x8 multiplier'],
  ['Pedal Saint', 'Never stall for a whole leg'],
  ['Three Rigs', 'Fly all three pedal gliders'],
  ['Full Gallery', 'Meet all 27 named cranes'],
  ['Decision Maker', 'Take both thermal and push-on calls'],
  ['Migration Master', 'Finish all 9 legs'],
].map(([name, how], i) => ({ id: 'feat' + i, name, how }));
