// Crane Lead entry point: game state, main loop, event juice wiring.
// Lead 27 named cranes through every Formation Gate before dark.

import { LEGS, RIGS, REFITS } from './data-legs.js';
import { FEATS } from './data-flock.js';
import { newFlight, stepFlight, takeDecision } from './flight-model.js';
import { createRenderer } from './gl-renderer.js';
import { createInput } from './input.js';
import { updateHud, buildVDiagram, showBanner, showPointPopup, showRadio, showFeat } from './hud.js';
import { showTitle, showMap, showDebrief, showRefit, showFailure, showGallery, showFeats } from './screens.js';
import * as sfx from './audio-juice.js';

const stage = document.getElementById('stage');
const renderer = createRenderer(document.getElementById('gl'));
const input = createInput(stage);

const game = {
  legIndex: 0, rigIndex: 0, unlocked: 0, grades: {}, feats: new Set(), feathers: 0, refits: new Set(),
  rigsFlown: new Set(), decisionsTaken: new Set(), view: 'chase', mode: 'title',
  guide: false, guideAuto: false, paused: false,
};
try {
  const saved = JSON.parse(localStorage.getItem('crane-lead') || 'null');
  if (saved) {
    game.unlocked = saved.unlocked || 0;
    game.grades = saved.grades || {};
    game.feats = new Set(saved.feats || []);
    game.feathers = saved.feathers || 0;
    game.refits = new Set(saved.refits || []);
    game.legIndex = Math.min(game.unlocked, 8);
  }
} catch (e) { /* fresh flock */ }
function save() {
  try {
    localStorage.setItem('crane-lead', JSON.stringify({
      unlocked: game.unlocked, grades: game.grades, feats: [...game.feats],
      feathers: game.feathers, refits: [...game.refits],
    }));
  } catch (e) { /* memory only */ }
}

let flight = newFlight(LEGS[3], RIGS[0], [...game.refits]);
flight.pos = { x: 0, y: 75, z: 120 };

function earnFeat(index) {
  const feat = FEATS[index];
  if (!feat || game.feats.has(feat.id)) return;
  game.feats.add(feat.id);
  showFeat(feat.name);
  sfx.featFanfare();
  save();
}

function startLeg(index) {
  game.legIndex = index;
  game.mode = 'fly';
  game.paused = false;
  // Guide strip shows for the first seconds of Leg 1, then fades;
  // H brings it back on any leg.
  game.guide = index === 0;
  game.guideAuto = index === 0;
  game.rigsFlown.add(game.rigIndex);
  if (game.rigsFlown.size >= 3) earnFeat(20);
  flight = newFlight(LEGS[index], RIGS[game.rigIndex], [...game.refits]);
  document.getElementById('screen').hidden = true;
  document.getElementById('hud').hidden = false;
  buildVDiagram(flight);
  showBanner(`LEG ${flight.leg.n} · ${flight.leg.name.toUpperCase()} — HOLD THE V`, 3.2);
  if (index === 0) {
    // Tutorial callout names exactly the guide-strip keys.
    showRadio('Roost keeper', 'W/S pedal · A/D bank gently · ↑/↓ pitch · F flap · C camera.', 6);
  } else {
    showRadio('Roost keeper', `Mission ${flight.leg.mission.label}: ${flight.leg.mission.detail}.`, 5);
  }
  sfx.craneCall();
}

const actions = {
  fly: startLeg,
  rigChanged: () => { flight = newFlight(LEGS[game.legIndex], RIGS[game.rigIndex], [...game.refits]); },
  buyRefit: (id) => {
    const r = REFITS.find(x => x.id === id);
    if (!r || game.refits.has(id) || game.feathers < r.cost) return;
    game.feathers -= r.cost; game.refits.add(id); save();
    sfx.featFanfare();
    showBanner(`REFIT FITTED · ${r.name.toUpperCase()}`, 3);
  },
  resume: () => {
    game.paused = false;
    document.getElementById('screen').hidden = true;
    document.getElementById('hud').hidden = false;
  },
};

document.getElementById('decisionThermal').onclick = () => decide(1);
document.getElementById('decisionPush').onclick = () => decide(2);
function decide(choice) {
  const took = takeDecision(flight, choice);
  if (!took) return;
  game.decisionsTaken.add(took);
  if (game.decisionsTaken.size >= 2) earnFeat(22);
  sfx.decisionChime();
  if (took === 'thermal') {
    showBanner('THERMAL RIDE · +40 s DARK · FLOCK RECOVERS');
    showRadio('Mira', 'Warm air! Wings up, everyone.');
    earnFeat(6);
  } else {
    showBanner('PUSHING ON · OLD SEF −18 s');
    showRadio('Old Sef', 'Go on then. I will keep up. Probably.');
  }
}

function handleEvents() {
  for (const [kind, arg] of flight.events.splice(0)) {
    if (kind === 'points' && arg) {
      const gate = flight.course.gates[Math.max(0, flight.gateIndex - 1)];
      showPointPopup(arg, gate ? renderer.project([gate.x, gate.y, gate.z]) : null);
    } else if (kind === 'gate-clean') {
      sfx.bellGate(arg);
      showBanner(`FORMATION HOLDING ×${arg}`);
      earnFeat(0); earnFeat(1);
      if (arg >= 8) earnFeat(18);
      if (flight.leg.n === 4 && arg >= 4) earnFeat(10);
    } else if (kind === 'gate-rough') {
      sfx.warningCall();
      showBanner('GATE THREADED · V BROKEN — REGROUP');
    } else if (kind === 'gate-missed') {
      sfx.warningCall();
      showBanner('GATE MISSED · THE V DRIFTS WIDE');
      showRadio('Tilde', 'That gate is behind us, lead.');
    } else if (kind === 'snap') {
      sfx.ribbonSnap(); sfx.warningCall();
      showBanner(`RIBBON SNAPPED — ${arg === 'L' ? 'LEFT' : 'RIGHT'} WING LOOSE`);
      showRadio(arg === 'R' ? 'Old Sef' : 'Mira', 'Too sharp! Ease the bank, ease it!');
    } else if (kind === 'regroup') {
      sfx.ribbonSave();
      showBanner(`${arg === 'L' ? 'LEFT' : 'RIGHT'} WING BACK IN THE V`);
      earnFeat(5);
    } else if (kind === 'save') {
      sfx.ribbonSave();
      earnFeat(3);
    } else if (kind === 'tick') {
      sfx.bellTick();
    } else if (kind === 'decision') {
      sfx.decisionChime();
      showRadio('Roost keeper', 'Thermal on your left, dark on your tail. Choose, lead.', 5);
    } else if (kind === 'hawk') {
      sfx.warningCall(); sfx.craneCall();
      showBanner('RIDGE HAWK! LEFT WING SCATTERED');
      showRadio('Kell', 'Hawk! Scatter — no, hold, HOLD!');
    } else if (kind === 'wall') {
      sfx.warningCall();
      showBanner('CANYON WALL — CENTRE THE V');
    } else if (kind === 'sef-drop') {
      sfx.warningCall();
      showBanner('OLD SEF IS FALLING BEHIND');
      showRadio('Old Sef', 'Do not wait. …Wait a little.');
    } else if (kind === 'mission-hit') {
      sfx.bellGate(4);
      showBanner(`${flight.mission.label} ${arg}/${flight.mission.goal}`);
    } else if (kind === 'mission-done') {
      sfx.featFanfare();
      showBanner(`MISSION ${arg} COMPLETE +400`);
      showRadio('Mira', 'Mission done, lead. The flock felt that one.');
    } else if (kind === 'landed') {
      game.feathers += flight.feathersEarned;
      sfx.landingThump(arg);
      game.grades[flight.leg.n - 1] = arg;
      game.unlocked = Math.max(game.unlocked, Math.min(8, flight.leg.n));
      if (!flight.sefLoose) earnFeat(4);
      if (arg === 'S') earnFeat(16);
      if (!flight.looseL && !flight.looseR) earnFeat(17);
      if (flight.course.gates.every(g => g.clean)) earnFeat(2);
      if (flight.leg.n === 1) earnFeat(7);
      if (flight.leg.n === 2 && flight.course.gates.every(g => g.clean)) earnFeat(8);
      if (flight.leg.n === 5 && flight.course.gates.every(g => g.clean)) earnFeat(11);
      if (flight.leg.n === 8 && flight.integrity > 50) earnFeat(14);
      if (flight.leg.n === 9) { earnFeat(15); earnFeat(23); }
      earnFeat(21);
      save();
      game.mode = 'debrief';
      setTimeout(() => showDebrief(game, flight, actions), 1400);
    } else if (kind === 'fail') {
      sfx.ribbonSnap();
      game.mode = 'failed';
      setTimeout(() => showFailure(game, flight, actions), 1400);
    }
  }
}

// Staged scenes for screenshots (?shot=cover|cockpit|decision|debrief|map):
// real renders of the game's own state, posed mid-sortie.
function stageShot(name) {
  const legShot = /^leg([1-9])$/.exec(name);
  const leg = legShot ? LEGS[Number(legShot[1]) - 1] : LEGS[3];
  flight = newFlight(name === 'cockpit' ? LEGS[5] : leg, RIGS[0], ['bell-harness']);
  const gate = flight.course.gates[3];
  flight.course.gates.forEach((g, i) => { if (i < 3) g.clean = true; });
  flight.gateIndex = 3;
  flight.pos = { x: gate.x - 10, y: gate.y - 6, z: gate.z + 105 };
  flight.time = 20;
  flight.yaw = Math.atan2(gate.x - flight.pos.x, flight.pos.z - gate.z);
  flight.speed = 24; flight.score = 4280; flight.multiplier = 8; flight.cleanStreak = 7;
  flight.integrity = 82; flight.strainR = 0.78; flight.sefEnergy = 34;
  flight.roll = 0.18; flight.pitch = 0.07; flight.vsi = 1.6; flight.flap = 1;
  flight.windKt = 14; flight.windFrom = 135;
  flight.breakdown = { gates: 2400, holding: 860, saves: 100, sef: 150, landing: 200, mission: 475 };
  game.mode = 'fly';
  game.guide = false; game.guideAuto = false;
  document.getElementById('screen').hidden = true;
  document.getElementById('hud').hidden = false;
  buildVDiagram(flight);
  if (name === 'cover' || name === 'decision') {
    flight.decisionOpen = true; flight.decisionDone = false;
    showBanner('FORMATION HOLDING ×8', 60);
    showPointPopup('+800 CLEAN GATE ×8', null, 60);
    const popup = document.getElementById('pointPopup');
    popup.style.left = '50%'; popup.style.top = '22%';
  }
  if (name === 'cockpit') {
    game.view = 'cockpit';
    document.getElementById('cockpitFrame').hidden = false;
    showBanner('COCKPIT · SLOT THREAD · 0 SCRAPES', 60);
  }
  if (name === 'refit') {
    flight.landed = { grade: 'A', pts: 200 };
    flight.course.gates.forEach(g => { g.clean = true; });
    flight.mission.done = true; flight.feathersEarned = 8; flight.score = 4185;
    game.feathers = 9; game.refits = new Set(['bell-harness']);
    game.mode = 'debrief';
    showRefit(game, flight, actions);
  }
  if (name === 'debrief') {
    flight.mission.done = true; flight.feathersEarned = 8; game.feathers = 9;
    flight.landed = { grade: 'A', pts: 200 };
    flight.course.gates.forEach(g => { g.clean = true; });
    flight.score = 3710;
    game.mode = 'debrief';
    showDebrief(game, flight, actions);
  }
  if (name === 'map') {
    game.unlocked = 5; game.grades = { 0: 'S', 1: 'A', 2: 'B', 3: 'A' };
    game.mapSel = 5;
    game.mode = 'title';
    showMap(game, actions);
  }
  if (legShot) { // venue evidence pose: mid-course, decision closed
    flight.decisionOpen = false;
    showBanner(`LEG ${leg.n} · ${leg.name.toUpperCase()}`, 60);
  }
  if (name === 'guide') {
    game.guide = true; game.guideAuto = false;
    flight.decisionOpen = false;
  }
  if (name === 'gallery') { game.mode = 'title'; showGallery(game, actions); }
  if (name === 'feats') { game.mode = 'title'; showFeats(game, actions); }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else showTitle(game, actions);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const presses = input.takePresses();
  for (const code of presses) {
    if (code === 'KeyC' && game.mode === 'fly')
      game.view = game.view === 'chase' ? 'cockpit' : 'chase';
    document.getElementById('cockpitFrame').hidden = game.view !== 'cockpit';
    if (code === 'KeyF' && game.mode === 'fly') {
      flight.flap = (flight.flap + 1) % 3;
      showBanner(`FLAP ${flight.flap}${flight.flap === 2 ? ' · SLOW AND STEADY' : ''}`, 1.4);
      sfx.decisionChime();
    }
    if (code === 'Digit1') decide(1);
    if (code === 'Digit2') decide(2);
    if (code === 'KeyH' && game.mode === 'fly' && !game.paused) {
      const strip = document.getElementById('guideStrip');
      game.guide = strip.hidden;
      game.guideAuto = false;
    }
    if (code === 'KeyM' && game.mode === 'fly' && !game.paused) {
      game.paused = true;
      showMap(game, actions);
    }
    if (code === 'Escape' && game.mode === 'fly' && game.paused) actions.resume();
    else if (code === 'Escape' && game.mode === 'fly') { game.mode = 'title'; showTitle(game, actions); }
  }
  if (game.mode === 'fly' && game.paused) {
    renderer.render(flight, game.view, now / 1000);
  } else if (game.mode === 'fly') {
    stepFlight(flight, input.poll(), dt);
    handleEvents();
    renderer.render(flight, game.view, now / 1000);
    updateHud(flight, renderer);
    document.getElementById('guideStrip').hidden =
      !(game.guide && (!game.guideAuto || flight.time < 14));
  } else {
    // Living opening: the flock circles the delta behind the screens.
    flight.yaw += dt * 0.12;
    flight.pos.x = Math.sin(now / 9000) * 60;
    flight.pos.z = 120 - Math.cos(now / 9000) * 40;
    flight.pos.y = 75 + Math.sin(now / 2400) * 4;
    renderer.render(flight, 'title', now / 1000);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
