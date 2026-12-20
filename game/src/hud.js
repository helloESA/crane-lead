// DOM HUD: heading tape, gate target box, velocity vector, checklist,
// squadron formation panel with forecast, decision card, point popups,
// banners, warnings and the wooden instrument dashboard.

import { forecast, headingDeg, missionProgress } from './flight-model.js';

const $ = id => document.getElementById(id);
const COMPASS = ['N','NE','E','SE','S','SW','W','NW'];
let bannerTimer = 0, popupTimer = 0, radioTimer = 0;

export function showBanner(text, seconds = 2.6) {
  const el = $('banner');
  el.textContent = text; el.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.hidden = true; }, seconds * 1000);
}
export function showPointPopup(text, at, seconds = 1.9) {
  const el = $('pointPopup');
  el.textContent = text; el.hidden = false;
  if (at) {
    const stage = document.getElementById('stage');
    const w = stage.clientWidth, h = stage.clientHeight;
    el.style.left = Math.max(w * 0.30, Math.min(w * 0.70, at.x)) + 'px';
    el.style.top = Math.max(h * 0.22, Math.min(h * 0.55, at.y - h * 0.19)) + 'px';
  }
  clearTimeout(popupTimer);
  popupTimer = setTimeout(() => { el.hidden = true; }, seconds * 1000);
}
export function showRadio(who, text, seconds = 3.4) {
  $('radioWho').textContent = who;
  $('radioText').textContent = text;
  $('radio').hidden = false;
  clearTimeout(radioTimer);
  radioTimer = setTimeout(() => { $('radio').hidden = true; }, seconds * 1000);
}
export function showFeat(name) {
  $('featName').textContent = name;
  $('featToast').hidden = false;
  setTimeout(() => { $('featToast').hidden = true; }, 3400);
}

// Heading tape: a tick strip that slides under a fixed brass marker.
// 1 degree = 0.42cqw of strip travel, repeated so it wraps seamlessly.
const DEG_CQW = 0.42;
let tapeBuilt = false;
function buildHeadingTape() {
  if (tapeBuilt) return;
  tapeBuilt = true;
  const strip = $('headingStrip');
  for (let rep = -1; rep <= 1; rep++) {
    for (let deg = 0; deg < 360; deg += 15) {
      const tick = document.createElement('i');
      const major = deg % 45 === 0;
      tick.className = major ? 'major' : '';
      tick.textContent = major ? COMPASS[deg / 45] : deg % 30 === 0 ? String(deg / 10).padStart(2, '0') : '';
      tick.style.left = ((rep * 360 + deg) * DEG_CQW) + 'cqw';
      strip.appendChild(tick);
    }
  }
}

export function buildVDiagram(flight) {
  const box = $('vDiagram');
  box.innerHTML = '';
  const leader = document.createElement('i');
  leader.className = 'leader';
  leader.style.left = '50%'; leader.style.top = '8%';
  box.appendChild(leader);
  flight.cranes.forEach(c => {
    const dot = document.createElement('i');
    dot.dataset.name = c.name;
    dot.style.left = (50 + c.dx * 0.52) + '%';
    dot.style.top = (12 + c.rank * 5.4) + '%';
    if (c.name === 'Old Sef') dot.className = 'sef';
    box.appendChild(dot);
  });
}

export function updateHud(flight, renderer) {
  const f = flight;
  const hdg = headingDeg(f);
  buildHeadingTape();
  // Strip slides so the current heading sits under the centre marker.
  $('headingStrip').style.transform =
    `translateX(calc(17cqw - ${hdg * DEG_CQW}cqw))`;
  $('headingText').textContent = `${String(hdg).padStart(3, '0')}°`;
  $('hdgVal').textContent = String(hdg).padStart(3, '0') + '°';
  $('spdVal').textContent = Math.round(f.speed * 3.6);
  $('altVal').textContent = Math.max(0, Math.round(f.pos.y * 32)).toLocaleString('en-US');
  $('scoreVal').textContent = f.score.toLocaleString('en-US');
  $('missionLine').textContent = missionProgress(f);
  $('legTitle').textContent = `LEG ${f.leg.n} · ${f.leg.name.toUpperCase()}`;
  const dark = Math.max(0, Math.ceil(f.darkLeft));
  $('darkVal').textContent = `${Math.floor(dark / 60)}:${String(dark % 60).padStart(2, '0')}`;

  // Dashboard instruments: pedal bar, flap lamps, attitude, V/S, wind.
  $('pedalFill').style.width = Math.round(f.pedal * 100) + '%';
  $('pedalVal').textContent = Math.round(f.pedal * 100) + '%';
  document.querySelectorAll('#flapRow i').forEach(el =>
    el.classList.toggle('lit', Number(el.dataset.flap) === f.flap));
  const vsi = f.vsi || 0;
  $('vsiVal').textContent = `${vsi >= 0.15 ? '▲' : vsi <= -0.15 ? '▼' : '◆'} ${Math.abs(vsi).toFixed(1)} m/s`;
  $('vsiVal').style.color = vsi < -2.5 ? '#ff8fa3' : '#fff';
  const disc = $('attitudeDisc');
  disc.style.transform = `rotate(${(-f.roll * 180 / Math.PI).toFixed(1)}deg)`;
  const pitchShift = Math.max(-26, Math.min(26, f.pitch * 90));
  $('attitudeSky').style.transform = `translateY(${pitchShift}%)`;
  $('attitudeGround').style.transform = `translateY(${pitchShift}%)`;
  $('attitudeLadder').style.transform = `translateY(${pitchShift}%)`;
  const windRel = ((f.windFrom - hdg + 540) % 360) - 180;
  $('windArrow').style.transform = `rotate(${windRel + 90}deg)`;
  $('windVal').textContent = `${f.windKt} kt`;
  $('windFrom').textContent = COMPASS[Math.round(f.windFrom / 45) % 8];

  // Gate progress strip: every gate, the active one, distance to it.
  const fc0 = forecast(f);
  const strip = $('gateStrip');
  const gateCells = f.course.gates.map((g, i) => {
    const cls = g.clean === true ? 'done' : g.clean === false ? 'broken'
      : i === f.gateIndex ? 'active' : '';
    const mark = g.clean === true ? '✓' : g.clean === false ? '✗' : i + 1;
    return `<i class="${cls}">${mark}</i>`;
  }).join('<span class="track"><b style="width:100%"></b></span>');
  const runwayCls = f.gateIndex >= f.course.gates.length ? 'active' : '';
  strip.innerHTML = `<span>GATES</span>${gateCells}` +
    `<span class="track"><b style="width:${f.gateIndex >= f.course.gates.length ? 100 : 35}%"></b></span>` +
    `<i class="${runwayCls}">⌂</i><span>${fc0.dist} m</span>`;

  const items = [];
  f.course.gates.forEach((g, i) => {
    if (g.clean === true) items.push(`✓ Gate ${i + 1} clean`);
    else if (g.clean === false) items.push(`✗ Gate ${i + 1} broken`);
    else if (i === f.gateIndex) items.push(`▶ Hold the V: Gate ${i + 1}`);
  });
  if (f.gateIndex >= f.course.gates.length) items.push('▶ Land at the roost runway');
  $('checkItems').innerHTML = items.slice(-5).map(t => `<li>${t}</li>`).join('');

  const integrity = Math.round(f.integrity);
  $('integrityVal').textContent = integrity + '%';
  $('integrityFill').style.width = integrity + '%';
  const state = f.looseL || f.looseR ? 'V BROKEN' : Math.max(f.strainL, f.strainR) > 0.68 ? 'STRAINING' : integrity > 70 ? 'STABLE' : integrity > 45 ? 'STRAINING' : 'CRITICAL';
  $('integrityState').textContent = state;
  $('integrityState').style.color = state === 'STABLE' ? '#80ed99' : state === 'STRAINING' ? '#ffd166' : '#ff8fa3';
  $('sefVal').textContent = f.sefLoose ? `loose · ${Math.max(0, Math.round(f.sefEnergy))} s` : `${Math.round(f.sefEnergy)} s`;

  const fc = forecast(f);
  const shortNote = { 'THERMAL LIFT': 'thermal lift', 'REED CROSSWIND': 'reed crosswind',
    'CANYON UPDRAFT': 'updraft', 'CANYON DOWNDRAFT': 'downdraft',
    'STORM GUST': 'storm gust', 'FOG · FOLLOW THE BELLS': 'fog · bells',
    'CANYON WALL — CENTRE THE V': 'canyon wall' }[fc.venueNote];
  $('forecastText').textContent = shortNote
    ? `${shortNote}, Sef ${fc.sefIn10} s`
    : `shear ${fc.shearSide[0].toUpperCase()} ${fc.shearKt}kt · Sef ${fc.sefIn10}s · E${Math.round(f.flockEnergy)}`;

  const worst = Math.max(f.strainL, f.strainR);
  const warn = $('warning');
  if (f.stall) { warn.textContent = '⚠ STALL · PEDAL HARDER (W)'; warn.hidden = false; }
  else if (f.looseL || f.looseR) {
    warn.textContent = `⚠ RIBBON SNAPPED · ${f.looseL ? 'LEFT' : 'RIGHT'} LOOSE`;
    warn.hidden = false;
  } else if (f.venueNote && /WALL|GUST|CROSSWIND/.test(f.venueNote)) {
    warn.textContent = `⚠ ${f.venueNote}`; warn.hidden = false;
  } else if (worst > 0.68) {
    warn.textContent = `⚠ RIBBON TENSION · ${f.strainL > f.strainR ? 'LEFT' : 'RIGHT'}`;
    warn.hidden = false;
  } else warn.hidden = true;

  $('dashNote').textContent = f.stall ? 'Nose dropping — pedal W to recover speed'
    : f.gateIndex >= f.course.gates.length ? 'Runway ahead — slow to 110 km/h, flare, touch down'
    : `Gate ${Math.min(f.gateIndex + 1, f.course.gates.length)}/${f.course.gates.length} · multiplier x${f.multiplier} · bank gently, hold the V`;

  // Target box and label track the active gate (or the runway).
  const gate = f.course.gates[f.gateIndex];
  const target = gate ? [gate.x, gate.y, gate.z] : [f.course.runway.x, 8, f.course.runway.z];
  const at = renderer.project(target);
  const box = $('targetBox'), label = $('gateLabel');
  if (at) {
    box.hidden = false; label.hidden = false;
    box.style.left = at.x + 'px'; box.style.top = at.y + 'px';
    const stageEl = document.getElementById('stage');
    const stageW = stageEl.clientWidth, stageH = stageEl.clientHeight;
    // Label pins inside the safe centre zone even when the gate swings
    // toward a side panel in a hard bank.
    label.style.left = Math.max(stageW * 0.335, Math.min(stageW * 0.665, at.x)) + 'px';
    label.style.top = Math.max(stageH * 0.195, at.y - stageW * 0.075 - 8) + 'px';
    label.textContent = gate ? `FORMATION GATE · ${fc.dist} m` : `ROOST RUNWAY · ${fc.dist} m`;
  } else { box.hidden = true; label.hidden = true; }

  const vel = renderer.project([
    f.pos.x + Math.sin(f.yaw) * 90,
    f.pos.y + Math.sin(f.pitch) * 90,
    f.pos.z - Math.cos(f.yaw) * 90,
  ]);
  const vv = $('velocityVector');
  if (vel) {
    vv.hidden = false;
    const stageEl = document.getElementById('stage');
    vv.style.left = Math.max(stageEl.clientWidth * 0.26,
      Math.min(stageEl.clientWidth * 0.74, vel.x)) + 'px';
    vv.style.top = Math.max(stageEl.clientHeight * 0.24,
      Math.min(stageEl.clientHeight * 0.62, vel.y + 10)) + 'px';
  }
  else vv.hidden = true;

  // Old Sef tag rides his crane when he is straining or loose.
  const sef = f.cranes[0];
  const sefAt = renderer.project([
    f.pos.x + sef.dx + (sef.scatter * 26), f.pos.y + sef.dy, f.pos.z + sef.dz + sef.scatter * 30,
  ]);
  const tag = $('sefTag');
  if ((f.sefLoose || f.sefEnergy < 45) && sefAt) {
    tag.hidden = false;
    const stage = document.getElementById('stage');
    tag.style.left = Math.max(stage.clientWidth * 0.10,
      Math.min(stage.clientWidth * 0.62, sefAt.x)) + 'px';
    tag.style.top = Math.max(stage.clientHeight * 0.24,
      Math.min(stage.clientHeight * 0.55, sefAt.y)) + 'px';
    tag.textContent = `Old Sef −${Math.max(0, Math.round(f.sefEnergy))} s`;
  } else tag.hidden = true;

  document.querySelectorAll('#vDiagram i[data-name]').forEach(dot => {
    const crane = f.cranes.find(c => c.name === dot.dataset.name);
    if (crane && crane.name !== 'Old Sef') dot.className = crane.scatter > 0.4 ? 'loose' : '';
  });
  $('decisionCard').hidden = !f.decisionOpen;
  $('forecast').hidden = f.decisionOpen; // decision card carries the numbers
}
