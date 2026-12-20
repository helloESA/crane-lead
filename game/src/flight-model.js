// Flight and formation model: pedal glider physics, ribbon tension,
// Old Sef's timer, gate scoring and the point rules Esa locked.
// Points: clean gate +100 x multiplier, holding tick +10/s, ribbon save
// +50, Old Sef home +150, landing grade S/A/B/C +300/+200/+100/+50.

import { gateCourse, canyonCentre, REFITS } from './data-legs.js';
import { flockSlots } from './data-flock.js';

export function newFlight(leg, rig, refitIds = []) {
  const course = gateCourse(leg);
  // Refit modifiers stack multiplicatively; defaults are neutral.
  const mods = { grip: 1, pedal: 1, stall: 0, shove: 1, sefDrain: 1, multSlow: 0,
    landSpeed: 0, turn: 1, thermal: 1, energyDrain: 1 };
  for (const r of REFITS) if (refitIds.includes(r.id))
    for (const [k, v] of Object.entries(r.mods))
      mods[k] = (k === 'stall' || k === 'landSpeed' || k === 'multSlow') ? mods[k] + v : mods[k] * v;
  return {
    leg, rig, course, gateIndex: 0, mods, refits: [...refitIds],
    mission: { ...(leg.mission || {}), progress: 0, done: false, failed: false, calm: 0 },
    wallScrapes: 0, feathersEarned: 0, bank: 0,
    pos: { x: 0, y: 75, z: 0 }, yaw: 0, pitch: 0, roll: 0,
    speed: 24, pedal: 0.62, turnRate: 0, flap: 0, vsi: 0, windKt: leg.wind, windFrom: 90,
    integrity: 92, strainL: 0.25, strainR: 0.25, looseL: false, looseR: false,
    sefEnergy: 100, sefLoose: false, flockEnergy: 100,
    score: 0, multiplier: 1, cleanStreak: 0, tickClock: 0,
    darkLeft: leg.dark, time: 0, decisionDone: false, decisionOpen: false,
    hawkDone: false, landed: null, failed: null, stall: false, lift: 0, venueNote: '', wallHit: -9,
    breakdown: { gates: 0, holding: 0, saves: 0, sef: 0, landing: 0, mission: 0 },
    cranes: flockSlots().map(s => ({ ...s, energy: 100, scatter: 0, phase: Math.random() * 6.28 })),
    events: [],
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function stepFlight(f, input, dt) {
  if (f.landed || f.failed || f.decisionOpen) return;
  f.time += dt;
  f.darkLeft -= dt;
  if (f.darkLeft <= 0) { f.failed = 'Dark caught the flock short of the roost.'; f.events.push(['fail']); return; }

  // Pedal throttle and turn discipline: speed answers the pedals,
  // bank answers the stick, and hard bank at speed strains the ribbons.
  f.pedal = clamp(f.pedal + input.pedal * dt * 0.55, 0, 1);
  const targetSpeed = 13 + f.pedal * 25 * f.rig.pedal * f.mods.pedal - f.flap * 2.2;
  f.speed += (targetSpeed - f.speed) * dt * 0.55 - Math.sin(f.pitch) * dt * 7;
  f.speed = clamp(f.speed, 8, 44);
  f.stall = f.speed < 15.5 + f.mods.stall - f.flap * 1.6;
  const bank = clamp(input.turn, -1, 1); f.bank = bank;
  f.roll += (bank * 0.85 - f.roll) * dt * 5;
  f.turnRate = bank * 0.62 * f.rig.turn * f.mods.turn * clamp(f.speed / 24, 0.6, 1.35);
  f.yaw += f.turnRate * dt;
  const pitchIn = f.stall ? -0.5 : clamp(input.pitch, -1, 1);
  f.pitch += (pitchIn * 0.42 - f.pitch) * dt * 3.2;

  const w = f.leg.weather || {};
  const shearGust = Math.sin(f.time * 0.7 + f.pos.z * 0.01) * f.leg.shear * 0.06 * (w.shearMul || 1);
  // Signature venue mechanics: each leg pushes the flock differently.
  let lift = 0, shove = shearGust * 3 * f.mods.shove;
  f.venueNote = '';
  if (w.thermal) { // thermal columns over the pans / delta lift the whole V
    for (const th of f.course.thermals) {
      const d = Math.hypot(f.pos.x - th.x, f.pos.z - th.z);
      if (d < th.r) lift = Math.max(lift, w.thermal * f.mods.thermal * (1 - d / th.r));
    }
    if (lift > 1.2) f.venueNote = 'THERMAL LIFT';
  }
  if (w.towerGust) { // reed towers shed alternating crosswind pulses
    const pulse = Math.sin(f.pos.z * 0.021) * w.towerGust;
    shove += pulse * f.mods.shove; if (Math.abs(pulse) > 3.4) f.venueNote = 'REED CROSSWIND';
  }
  if (w.draft) { // canyon up/down drafts alternate down the slot
    lift += Math.sin(f.pos.z * 0.016) * w.draft;
    f.venueNote = lift > 1 ? 'CANYON UPDRAFT' : lift < -1 ? 'CANYON DOWNDRAFT' : '';
  }
  if (w.gust) { // storm-edge gusts: two incommensurate sines, unannounced
    const g = Math.sin(f.time * 1.7) * Math.sin(f.time * 0.43 + 2) * w.gust;
    shove += g * f.mods.shove; lift += Math.sin(f.time * 2.3 + 1) * w.gust * 0.32;
    if (Math.abs(g) > w.gust * 0.55) f.venueNote = 'STORM GUST';
  }
  if (w.fogVis) f.venueNote = 'FOG · FOLLOW THE BELLS';
  f.lift = lift;
  f.pos.x += (Math.sin(f.yaw) * Math.cos(f.pitch) * f.speed + shove) * dt;
  f.pos.y += (Math.sin(f.pitch) * f.speed + lift) * dt;
  f.pos.z += -Math.cos(f.yaw) * Math.cos(f.pitch) * f.speed * dt;
  f.pos.y = clamp(f.pos.y, 1.5, 150);
  if (w.wallHalf) { // canyon walls squeeze: scrape pushes back and strains
    const centre = canyonCentre(f.pos.z), off = f.pos.x - centre;
    if (Math.abs(off) > w.wallHalf) {
      f.pos.x = centre + Math.sign(off) * w.wallHalf;
      f.integrity = clamp(f.integrity - dt * 7, 0, 100);
      if (off > 0) f.strainR = clamp(f.strainR + dt * 0.5, 0, 1.25);
      else f.strainL = clamp(f.strainL + dt * 0.5, 0, 1.25);
      f.venueNote = 'CANYON WALL — CENTRE THE V';
      if (f.time - f.wallHit > 2.5) { f.wallHit = f.time; f.wallScrapes++; f.events.push(['wall']); }
    }
  }
  f.vsi += (Math.sin(f.pitch) * f.speed + lift - f.vsi) * Math.min(1, dt * 4);
  f.windKt = Math.max(0, Math.round(f.leg.wind + Math.sin(f.time * 0.7) * 3));
  f.windFrom = (headingDeg(f) + (Math.sin(f.time * 0.7 + f.pos.z * 0.01) > 0 ? 90 : 270)) % 360;

  updateFormation(f, bank, shearGust, dt);
  updateGates(f);
  updateMission(f, dt);
  updateLanding(f);
}

function updateFormation(f, bank, shearGust, dt) {
  const load = Math.abs(f.turnRate) * (f.speed / 24) / (f.rig.grip * f.mods.grip) + Math.abs(shearGust) * 0.35 * f.mods.shove;
  const strainRate = (load - 0.30) * dt * 1.6;
  const calm = Math.abs(bank) < 0.25 && f.speed < 30;
  f.strainL = clamp(f.strainL + (bank < -0.1 ? strainRate : strainRate * 0.35) - (calm ? dt * 0.22 : 0), 0, 1.25);
  f.strainR = clamp(f.strainR + (bank > 0.1 ? strainRate : strainRate * 0.35) - (calm ? dt * 0.22 : 0), 0, 1.25);

  for (const side of ['L', 'R']) {
    const strain = side === 'L' ? f.strainL : f.strainR;
    const looseKey = side === 'L' ? 'looseL' : 'looseR';
    if (strain >= 1 && !f[looseKey]) {
      f[looseKey] = true;
      f.multiplier = 1; f.cleanStreak = 0;
      f.integrity = clamp(f.integrity - 18, 0, 100);
      if (side === 'R') f.sefLoose = true;
      f.cranes.forEach(c => { if ((side === 'L') === (c.side < 0)) c.scatter = 1; });
      f.events.push(['snap', side]);
    }
    if (f[looseKey] && calm && strain < 0.45) {
      f[looseKey] = false;
      f.cranes.forEach(c => { if ((side === 'L') === (c.side < 0)) c.scatter = 0; });
      f.events.push(['regroup', side]);
      if (side === 'R' && f.sefLoose) {
        f.sefLoose = false; f.sefEnergy = Math.max(f.sefEnergy, 35);
        addPoints(f, 150, 'sef', 'OLD SEF BACK +150');
      }
    }
    // Ribbon save: strain was in the red and the pilot eased off in time.
    const flag = 'hot' + side;
    if (strain > 0.82 && !f[looseKey]) f[flag] = true;
    if (f[flag] && strain < 0.5 && !f[looseKey]) {
      f[flag] = false;
      addPoints(f, 50, 'saves', 'RIBBON SAVE +50');
      f.events.push(['save', side]);
    }
  }

  const worst = Math.max(f.strainL, f.strainR);
  f.integrity = clamp(f.integrity + (worst < 0.45 && !f.looseL && !f.looseR ? dt * 2.2 : -dt * worst * 4.5), 0, 100);
  f.flockEnergy = clamp(f.flockEnergy - dt * (0.55 + f.speed / 60) * f.mods.energyDrain, 0, 100);
  f.sefEnergy = clamp(f.sefEnergy - dt * (f.sefLoose ? 2.4 : 0.85) * ((f.leg.weather || {}).sefDrain || 1) * f.mods.sefDrain, 0, 100);
  if (f.sefEnergy <= 0 && !f.sefLoose) { f.sefLoose = true; f.looseR = true; f.events.push(['sef-drop']); }

  f.tickClock += dt;
  if (f.tickClock >= 1) {
    f.tickClock -= 1;
    if (f.integrity > 70 && !f.looseL && !f.looseR) {
      f.score += 10; f.breakdown.holding += 10;
      f.events.push(['tick']);
    }
  }
  f.cranes.forEach(c => {
    c.energy = clamp(c.energy - dt * (c.name === 'Old Sef' ? 0 : 0.4), 0, 100);
    c.scatter = clamp(c.scatter - dt * (calm ? 0.25 : 0.02), 0, 1);
  });
}

function addPoints(f, pts, bucket, label) {
  f.score += pts; f.breakdown[bucket] += pts;
  f.events.push(['points', label]);
}

function updateGates(f) {
  const gate = f.course.gates[f.gateIndex];
  if (!gate) return;
  const dx = f.pos.x - gate.x, dy = f.pos.y - gate.y, dz = f.pos.z - gate.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < gate.r) {
    const clean = f.integrity > 52 && !f.looseL && !f.looseR;
    gate.clean = clean; gate.threaded = true;
    f.gateIndex++;
    if (clean) {
      f.cleanStreak++;
      f.multiplier = clamp(1 + (f.mods.multSlow ? Math.floor(f.cleanStreak / 2) : f.cleanStreak), 1, 8);
      addPoints(f, 100 * f.multiplier, 'gates', `CLEAN GATE +${100 * f.multiplier} x${f.multiplier}`);
      f.events.push(['gate-clean', f.multiplier]);
    } else {
      f.multiplier = 1; f.cleanStreak = 0;
      addPoints(f, 40, 'gates', 'GATE THREADED +40 · V BROKEN');
      f.events.push(['gate-rough']);
    }
    maybeDecision(f);
    maybeHawk(f);
  } else if (f.pos.z < gate.z - gate.r - 30) {
    gate.clean = false;
    f.gateIndex++;
    f.multiplier = 1; f.cleanStreak = 0;
    f.integrity = clamp(f.integrity - 8, 0, 100);
    f.events.push(['gate-missed']);
    maybeDecision(f);
    maybeHawk(f);
  }
}

// Leg mission: a second job beside the gates, scored in the model.
// Markers pay +75 each as the V reaches them; finishing the mission
// pays +400 and lifts the landing grade at the roost.
function updateMission(f, dt) {
  const m = f.mission;
  if (!m.kind || m.done) return;
  const markers = f.course.markers || [];
  if (m.kind === 'survey' || m.kind === 'mail' || m.kind === 'lantern') {
    for (const mk of markers) {
      if (mk.hit) continue;
      const d = Math.hypot(f.pos.x - mk.x, f.pos.y - mk.y, f.pos.z - mk.z);
      const ok = m.kind === 'survey' ? (d < 52 && f.pos.y < 74)
        : m.kind === 'mail' ? (d < 52 && f.speed < 32) : d < 54;
      if (ok) {
        mk.hit = true; m.progress++;
        addPoints(f, 75, 'mission', `${m.label} ${m.progress}/${m.goal} +75`);
        f.events.push(['mission-hit', m.progress]);
        if (m.progress >= m.goal) finishMission(f);
      }
    }
  } else if (m.kind === 'rescue') {
    const mk = markers[0];
    if (mk && !mk.hit) {
      const d = Math.hypot(f.pos.x - mk.x, f.pos.y - mk.y, f.pos.z - mk.z);
      if (d < 62 && Math.abs(f.bank) < 0.3 && !f.looseL && !f.looseR) {
        m.calm += dt; m.progress = Math.min(m.goal, m.calm);
        if (m.calm >= m.goal) { mk.hit = true; finishMission(f); }
      } else m.calm = Math.max(0, m.calm - dt * 0.5);
    }
  } else if (m.kind === 'clean') {
    m.progress = f.course.gates.filter(g => g.clean === true).length;
    if (m.progress >= m.goal) finishMission(f);
  } else if (m.kind === 'threaded') {
    m.progress = Math.min(m.goal, f.course.gates.filter(g => g.threaded).length);
    if (m.progress >= m.goal) finishMission(f);
  } else if (m.kind === 'energy') {
    m.progress = Math.round(f.flockEnergy);
  } else if (m.kind === 'timeleft') {
    m.progress = Math.max(0, Math.round(f.darkLeft));
  } else if (m.kind === 'nowall') {
    m.progress = f.wallScrapes;
    if (f.wallScrapes > 0) m.failed = true;
  }
}
function finishMission(f) {
  if (f.mission.done) return;
  f.mission.done = true;
  addPoints(f, 400, 'mission', `MISSION ${f.mission.label} +400`);
  f.events.push(['mission-done', f.mission.label]);
}
export function missionProgress(f) {
  const m = f.mission;
  if (!m.kind) return '';
  if (m.done) return `✓ ${m.label} done +400`;
  switch (m.kind) {
    case 'energy': return `▶ ${m.label}: energy ${Math.round(f.flockEnergy)}/${m.goal}+`;
    case 'timeleft': return `▶ ${m.label}: ${Math.max(0, Math.round(f.darkLeft))} s dark, need ${m.goal}+`;
    case 'nowall': return m.failed ? `✗ ${m.label}: wall scraped` : `▶ ${m.label}: 0 scrapes`;
    case 'rescue': return `▶ ${m.label}: calm ${m.calm.toFixed(1)}/${m.goal} s`;
    default: return `▶ ${m.label}: ${m.progress}/${m.goal}`;
  }
}

function maybeDecision(f) {
  const halfway = Math.ceil(f.course.gates.length / 2);
  if (!f.decisionDone && f.gateIndex >= halfway && f.gateIndex < f.course.gates.length) {
    f.decisionOpen = true;
    f.events.push(['decision']);
  }
}

function maybeHawk(f) {
  if (f.leg.n === 7 && !f.hawkDone && f.gateIndex >= 4) {
    f.hawkDone = true;
    f.looseL = true; f.strainL = 1;
    f.cranes.forEach(c => { if (c.side < 0) c.scatter = 1; });
    f.events.push(['hawk']);
  }
}

export function takeDecision(f, choice) {
  if (!f.decisionOpen) return null;
  f.decisionOpen = false;
  f.decisionDone = true;
  if (choice === 1) {
    f.darkLeft += 40;
    f.flockEnergy = clamp(f.flockEnergy + 45, 0, 100);
    f.sefEnergy = clamp(f.sefEnergy + 30, 0, 100);
    f.pos.y = clamp(f.pos.y + 14, 0, 150);
    f.speed = Math.max(f.speed, 20);
    f.events.push(['thermal']);
    return 'thermal';
  }
  f.speed = clamp(f.speed + 9, 0, 44);
  f.sefEnergy = clamp(f.sefEnergy - 18, 0, 100);
  f.darkLeft += 12;
  f.events.push(['push']);
  return 'push';
}

function updateLanding(f) {
  if (f.gateIndex < f.course.gates.length) return;
  const r = f.course.runway;
  const overRunway = Math.abs(f.pos.x - r.x) < 26 && f.pos.z < r.z + 130 && f.pos.z > r.z - 160;
  if (f.pos.y <= 3.2) {
    if (overRunway && f.speed < 33 + f.mods.landSpeed) {
      // End-of-leg missions settle at the roost.
      const m = f.mission;
      if (!m.done && ((m.kind === 'energy' && f.flockEnergy >= m.goal) ||
          (m.kind === 'timeleft' && f.darkLeft >= m.goal) ||
          (m.kind === 'nowall' && f.wallScrapes === 0))) finishMission(f);
      const softness = clamp(1 - Math.abs(f.pitch) * 1.6, 0, 1);
      const gradeScore = f.integrity * 0.55 + softness * 30 + clamp(33 - f.speed, 0, 18) + (m.done ? 8 : 0);
      const grade = gradeScore > 82 ? 'S' : gradeScore > 66 ? 'A' : gradeScore > 48 ? 'B' : 'C';
      const pts = { S: 300, A: 200, B: 100, C: 50 }[grade];
      addPoints(f, pts, 'landing', `LANDING ${grade} +${pts}`);
      if (!f.sefLoose) addPoints(f, 0, 'sef', '');
      f.landed = { grade, pts };
      const clean = f.course.gates.filter(g => g.clean === true).length;
      f.feathersEarned = clean + { S: 3, A: 2, B: 1, C: 0 }[grade] + (m.done ? 2 : 0);
      f.events.push(['landed', grade]);
    } else {
      f.failed = overRunway ? 'Too fast: the rig nosed into the reeds.' : 'Down in the delta, short of the roost.';
      f.events.push(['fail']);
    }
  }
}

// Forecast panel numbers: what the next ten seconds hold.
export function forecast(f) {
  const gate = f.course.gates[f.gateIndex];
  const target = gate || f.course.runway;
  const dist = Math.round(Math.hypot(f.pos.x - target.x, f.pos.y - (target.y || 0), f.pos.z - target.z));
  return {
    dist,
    shearKt: Math.round(f.leg.shear + Math.sin(f.time * 0.7) * 3),
    shearSide: Math.sin(f.time * 0.7 + f.pos.z * 0.01) > 0 ? 'right' : 'left',
    sefIn10: Math.max(0, Math.round(f.sefEnergy - (f.sefLoose ? 24 : 9))),
    pushCost: 18,
    venueNote: f.venueNote || '',
  };
}

export function headingDeg(f) {
  return ((Math.round(f.yaw * 180 / Math.PI) + 45) % 360 + 360) % 360;
}
