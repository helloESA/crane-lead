// DOM HUD: heading tape, gate target box, velocity vector, checklist,
// squadron formation panel with forecast, decision card, point popups,
// banners, warnings and the wooden instrument dashboard.

import { forecast, headingDeg } from './flight-model.js';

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
  if (at) { el.style.left = at.x + 'px'; el.style.top = (at.y - 56) + 'px'; }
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
    dot.style.left = (50 + c.dx * 0.46) + '%';
    dot.style.top = (10 + c.rank * 6.4) + '%';
    if (c.name === 'Old Sef') dot.className = 'sef';
    box.appendChild(dot);
  });
}

export function updateHud(flight, renderer) {
  const f = flight;
  const hdg = headingDeg(f);
  const compass = COMPASS[Math.round(hdg / 45) % 8];
  const nextCompass = COMPASS[(Math.round(hdg / 45) + 1) % 8];
  $('headingText').textContent = `${compass} ${String(hdg).padStart(3, '0')}° ${nextCompass}`;
  $('hdgVal').textContent = String(hdg).padStart(3, '0') + '°';
  $('spdVal').textContent = Math.round(f.speed * 3.6);
  $('altVal').textContent = Math.max(0, Math.round(f.pos.y * 32)).toLocaleString('en-US');
  $('scoreVal').textContent = f.score.toLocaleString('en-US');
  $('legTitle').textContent = `LEG ${f.leg.n} · ${f.leg.name.toUpperCase()}`;
  const dark = Math.max(0, Math.ceil(f.darkLeft));
  $('darkVal').textContent = `${Math.floor(dark / 60)}:${String(dark % 60).padStart(2, '0')}`;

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
  $('forecastText').textContent =
    `shear ${fc.shearSide} ${fc.shearKt} kt · push on = Old Sef ${fc.sefIn10} s`;

  const worst = Math.max(f.strainL, f.strainR);
  const warn = $('warning');
  if (f.stall) { warn.textContent = '⚠ STALL · PEDAL HARDER (W)'; warn.hidden = false; }
  else if (f.looseL || f.looseR) {
    warn.textContent = `⚠ RIBBON SNAPPED · ${f.looseL ? 'LEFT' : 'RIGHT'} WING LOOSE — FLY GENTLE`;
    warn.hidden = false;
  } else if (worst > 0.68) {
    warn.textContent = `⚠ RIBBON TENSION · ${f.strainL > f.strainR ? 'LEFT' : 'RIGHT'} WING`;
    warn.hidden = false;
  } else warn.hidden = true;

  $('dashNote').textContent = f.stall ? 'Nose dropping — pedal W to recover speed'
    : f.gateIndex >= f.course.gates.length ? 'Runway ahead — slow to 110 km/h, flare, touch down'
    : `Pedal ${Math.round(f.pedal * 100)}% · gate ${Math.min(f.gateIndex + 1, f.course.gates.length)}/${f.course.gates.length} · multiplier x${f.multiplier}`;

  // Target box and label track the active gate (or the runway).
  const gate = f.course.gates[f.gateIndex];
  const target = gate ? [gate.x, gate.y, gate.z] : [f.course.runway.x, 8, f.course.runway.z];
  const at = renderer.project(target);
  const box = $('targetBox'), label = $('gateLabel');
  if (at) {
    box.hidden = false; label.hidden = false;
    box.style.left = at.x + 'px'; box.style.top = at.y + 'px';
    label.style.left = at.x + 'px'; label.style.top = at.y + 'px';
    label.textContent = gate ? `FORMATION GATE · ${fc.dist} m` : `ROOST RUNWAY · ${fc.dist} m`;
  } else { box.hidden = true; label.hidden = true; }

  const vel = renderer.project([
    f.pos.x + Math.sin(f.yaw) * 90,
    f.pos.y + Math.sin(f.pitch) * 90,
    f.pos.z - Math.cos(f.yaw) * 90,
  ]);
  const vv = $('velocityVector');
  if (vel) { vv.hidden = false; vv.style.left = vel.x + 'px'; vv.style.top = vel.y + 'px'; }
  else vv.hidden = true;

  // Old Sef tag rides his crane when he is straining or loose.
  const sef = f.cranes[0];
  const sefAt = renderer.project([
    f.pos.x + sef.dx + (sef.scatter * 26), f.pos.y + sef.dy, f.pos.z + sef.dz + sef.scatter * 30,
  ]);
  const tag = $('sefTag');
  if ((f.sefLoose || f.sefEnergy < 45) && sefAt) {
    tag.hidden = false;
    tag.style.left = Math.min(sefAt.x, innerWidth * 0.72) + 'px'; tag.style.top = sefAt.y + 'px';
    tag.textContent = `Old Sef −${Math.max(0, Math.round(f.sefEnergy))} s`;
  } else tag.hidden = true;

  document.querySelectorAll('#vDiagram i[data-name]').forEach(dot => {
    const crane = f.cranes.find(c => c.name === dot.dataset.name);
    if (crane && crane.name !== 'Old Sef') dot.className = crane.scatter > 0.4 ? 'loose' : '';
  });
  $('decisionCard').hidden = !f.decisionOpen;
  $('tutorial').hidden = f.time > 14;
}
