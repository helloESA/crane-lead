// Title, migration map, flock gallery, feat list and leg debrief.
// The formation-V logo lives on these screens, where it is relevant.

import { LEGS, RIGS, REFITS, SCALE_STRIP } from './data-legs.js';
import { flockSlots, FEATS } from './data-flock.js';

const $ = id => document.getElementById(id);

// One control list for the title guide, the in-flight strip and the
// leg-1 tutorial callout, so the keys never disagree between screens.
export const CONTROL_GUIDE = [
  ['W', 'S', 'Pedal'], ['A', 'D', 'Bank gently'],
  ['↑', '↓', 'Pitch / drag'], ['F', '', 'Flap 0/1/2'],
  ['C', '', 'Camera'], ['1', '2', 'Decide'],
  ['H', '', 'Guide'], ['M', '', 'Map'],
];
export function guideGridHtml() {
  const cells = CONTROL_GUIDE.map(([a, b, what]) =>
    `<span><i class="keycap">${a}</i>${b ? `<i class="keycap">${b}</i>` : ''} ${what}</span>`).join('');
  return `<div id="guideGrid" aria-label="Control guide">${cells}</div>`;
}

function nav(buttons) {
  const el = $('screenNav');
  el.innerHTML = '';
  for (const [label, fn, alt] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    if (alt) b.className = 'alt';
    b.onclick = fn;
    el.appendChild(b);
  }
}

export function showTitle(game, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = '';
  $('hud').hidden = true;
  $('screenIntro').hidden = false;
  const done = Object.keys(game.grades).length;
  $('screenBody').innerHTML =
    `<div class="scaleStrip">${SCALE_STRIP}</div>
     <p>${done ? `Legs roosted: <b>${done}/9</b> · feats: <b>${game.feats.size}/24</b> · feathers: <b>${game.feathers}</b> · refits fitted: <b>${game.refits.size}/6</b>.` : 'Old Sef is waiting on the reed roost. Every leg carries its own mission; feathers buy refits between legs.'}</p>` + guideGridHtml();
  nav([
    [`▶ Fly Leg ${game.legIndex + 1} · ${LEGS[game.legIndex].name}`, () => actions.fly(game.legIndex)],
    ['Migration Map', () => showMap(game, actions), true],
    ['Flock Gallery', () => showGallery(game, actions), true],
    ['Feats', () => showFeats(game, actions), true],
  ]);
}

export function showMap(game, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = 'none';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  if (game.mapSel === undefined) game.mapSel = Math.min(game.unlocked, 8);
  const sel = LEGS[game.mapSel];
  const selLocked = game.mapSel > game.unlocked;
  const selGrade = game.grades[game.mapSel];
  // Winding route over a mini terrain strip painted per venue: each leg
  // sits on its own coloured land (delta green, salt pink, storm grey…).
  const blobs = LEGS.map(leg => {
    const [x, y] = leg.map;
    return `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="14" fill="${leg.palette.ground[1]}" opacity="0.62"/>
      <ellipse cx="${x - 2.5}" cy="${y + 4}" rx="5" ry="8.5" fill="${leg.palette.ground[3]}" opacity="0.6"/>
      <ellipse cx="${x + 3}" cy="${y - 5}" rx="3.6" ry="6" fill="${leg.palette.waterLight}" opacity="0.65"/>`;
  }).join('');
  const route = LEGS.map((leg, i) =>
    `${i ? 'L' : 'M'} ${leg.map[0]} ${leg.map[1]}`).join(' ');
  const nodes = LEGS.map((leg, i) => {
    const locked = i > game.unlocked;
    const grade = game.grades[i];
    return `<button class="mapNode ${i === game.mapSel ? 'sel' : ''} ${locked ? 'locked' : ''}"
      style="left:${leg.map[0]}%;top:${leg.map[1]}%" data-node="${i}"
      aria-label="Leg ${leg.n} ${leg.name}">
      <span class="mapIcon">${locked ? '✕' : leg.icon}</span>
      <span class="mapNum">${leg.n}</span>
      ${grade ? `<span class="mapGrade">${grade}</span>` : ''}
    </button>
    <span class="mapLabel" style="left:${leg.map[0]}%;top:${leg.map[1]}%;transform:translate(${leg.map[0] > 88 ? -82 : leg.map[0] < 12 ? -18 : -50}%, 2.05cqw)">${leg.name}</span>`;
  }).join('');
  const rigs = RIGS.map((rig, i) =>
    `<div class="card"><b>${rig.name}</b>${i === game.rigIndex ? ' · rigged' : ''}<br>
     ${rig.wing}. ${rig.note}<br><button data-rig="${i}">Rig this glider</button></div>`).join('');
  $('screenBody').innerHTML =
    `<div class="scaleStrip">${SCALE_STRIP}</div>
     <p><b>Migration map</b> — nine venues, nine missions. Feathers <b>${game.feathers}</b> · refits <b>${game.refits.size}/6</b>.</p>
     <div id="routeMap">
       <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
         <rect width="100" height="100" fill="#bfe0ea"/>
         ${blobs}
         <path d="${route}" fill="none" stroke="#fff8e7" stroke-width="1.7" stroke-linecap="round"/>
         <path d="${route}" fill="none" stroke="#b30f22" stroke-width="0.85"
           stroke-dasharray="2.4 1.8" stroke-linecap="round"/>
       </svg>
       ${nodes}
     </div>
     <div id="legPreview">
       <div id="legSwatch" style="background:linear-gradient(180deg,${sel.palette.zenith},${sel.palette.horizon} 58%,${sel.palette.ground[1]})">
         <span>${sel.icon}</span></div>
       <div id="legPreviewText">
         <b>Leg ${sel.n} · ${sel.name}</b>${selGrade ? ` · grade ${selGrade}` : ''}${selLocked ? ' · locked — roost the previous leg first' : ''}<br>
         ${sel.blurb}          <span class="legMeta">${sel.from} → ${sel.to} · ${sel.gates} gates · ${sel.obstacle}</span><br>
         <span class="missionLine">MISSION ${sel.mission.label} — ${sel.mission.detail} · +400</span>
       </div>
       ${selLocked ? '' : `<button id="flySel">▶ Fly Leg ${sel.n}</button>`}
     </div>
     <p><b>Pedal gliders</b></p><div class="grid">${rigs}</div>`;
  $('screenBody').querySelectorAll('[data-node]').forEach(b =>
    b.onclick = () => { game.mapSel = Number(b.dataset.node); showMap(game, actions); });
  const flyBtn = $('flySel');
  if (flyBtn) flyBtn.onclick = () => actions.fly(game.mapSel);
  $('screenBody').querySelectorAll('[data-rig]').forEach(b =>
    b.onclick = () => { game.rigIndex = Number(b.dataset.rig); actions.rigChanged(); showMap(game, actions); });
  nav(game.paused
    ? [['← Back to flight', () => actions.resume(), true]]
    : [['← Title', () => showTitle(game, actions), true]]);
}

export function showGallery(game, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = 'none';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  const cards = flockSlots().map(c =>
    `<div class="card"><b>${c.name === 'Old Sef' ? '●' : '○'} ${c.name}</b><br>${c.trait}<br>
     ${c.name === 'Old Sef' ? 'right arm, rank 4 — watch his timer' : `${c.side < 0 ? 'left' : 'right'} arm, rank ${c.rank}`}</div>`).join('');
  $('screenBody').innerHTML =
    `<p><b>Flock gallery · 27 named cranes.</b> Every bird has a slot in the V and a temper of its own.</p>
     <div class="grid">${cards}</div>`;
  nav([['← Title', () => showTitle(game, actions), true]]);
}

export function showFeats(game, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = 'none';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  const cards = FEATS.map(feat => {
    const earned = game.feats.has(feat.id);
    return `<div class="card ${earned ? '' : 'locked'}"><b>${earned ? '♪' : '○'} ${feat.name}</b><br>${feat.how}</div>`;
  }).join('');
  $('screenBody').innerHTML =
    `<p><b>Achievement list · ${game.feats.size}/24 feats.</b> Each one rings the rig bell when it lands.</p>
     <div class="grid">${cards}</div>`;
  nav([['← Title', () => showTitle(game, actions), true]]);
}

export function showDebrief(game, flight, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = '';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  const f = flight, b = f.breakdown;
  const clean = f.course.gates.filter(g => g.clean).length;
  const rows = [
    ['Formation Gates clean', `${clean}/${f.course.gates.length}`, b.gates],
    ['Holding the V (ticks)', 'integrity above 70%', b.holding],
    ['Ribbon saves', '+50 each', b.saves],
    ['Old Sef brought home', f.sefLoose ? 'still loose' : '+150', b.sef],
    [`Landing grade ${f.landed.grade}`, 'roost runway', b.landing],
    [`Mission ${f.mission.label}`, f.mission.done ? 'complete · grade +8' : f.mission.detail, b.mission],
  ].map(([what, note, pts]) => `<tr><td><b>${what}</b></td><td>${note}</td><td><b>${pts}</b></td></tr>`).join('');
  $('screenBody').innerHTML =
    `<p><b>Leg ${f.leg.n} · ${f.leg.name} — roosted, grade ${f.landed.grade}.</b>
     The flock settles one by one into the reeds${f.sefLoose ? ', Old Sef still circling out in the dusk' : ', Old Sef last and proud'}.</p>
     <table>${rows}</table>
     <p class="total">TOTAL ${f.score.toLocaleString('en-US')} points · +${f.feathersEarned} feathers</p>
     <div class="scaleStrip">${SCALE_STRIP}</div>`;
  const next = f.leg.n < 9;
  nav([
    ['⚙ Roost refit — spend feathers', () => showRefit(game, flight, actions)],
    ...(next ? [[`▶ Fly Leg ${f.leg.n + 1} · ${LEGS[f.leg.n].name}`, () => actions.fly(f.leg.n), true]] : []),
    ['Migration Map', () => showMap(game, actions), true],
    ['← Title', () => showTitle(game, actions), true],
  ]);
}

// Roost refit: pick 1 of 3 trades between legs, paid in feathers.
// The offer rotates by leg so the full set of six cycles through.
export function showRefit(game, flight, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = 'none';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  const f = flight;
  const start = (f.leg.n - 1) % REFITS.length;
  const offer = [0, 1, 2].map(i => REFITS[(start + i) % REFITS.length]);
  const cards = offer.map(r => {
    const owned = game.refits.has(r.id);
    const afford = game.feathers >= r.cost;
    return `<div class="card refitCard ${owned ? 'owned' : ''}">
      <div class="refitIcon">${r.icon}</div><b>${r.name}</b>
      <div class="refitCost">${owned ? 'FITTED ✓' : r.cost + ' feathers'}</div>
      <div class="refitPlus">▲ ${r.plus}</div>
      <div class="refitMinus">▼ ${r.minus}</div>
      ${owned ? '' : `<button data-refit="${r.id}" ${afford ? '' : 'disabled'}>${afford ? 'Fit refit' : 'Need ' + r.cost + ' feathers'}</button>`}
    </div>`;
  }).join('');
  $('screenBody').innerHTML =
    `<p><b>Roost refit</b> — Leg ${f.leg.n} grade ${f.landed ? f.landed.grade : '—'} ·
     ${f.score.toLocaleString('en-US')} pts · mission ${f.mission.label} ${f.mission.done ? '✓ +400' : 'missed'} ·
     <b>${game.feathers} feathers</b> in the pouch (+${f.feathersEarned} this leg).</p>
     <div class="grid refitGrid">${cards}</div>
     <p class="refitNote">Fitted: <b>${game.refits.size}/6</b>${game.refits.size ? ' — ' + REFITS.filter(r => game.refits.has(r.id)).map(r => r.name).join(' · ') : ' — none yet'}. Refits stay fitted for every leg after; each one trades, none is free.</p>
     <div class="scaleStrip">${SCALE_STRIP}</div>`;
  $('screenBody').querySelectorAll('[data-refit]').forEach(b =>
    b.onclick = () => { actions.buyRefit(b.dataset.refit); showRefit(game, flight, actions); });
  const next = f.leg.n < 9;
  nav([
    ...(next ? [[`▶ Fly Leg ${f.leg.n + 1} · ${LEGS[f.leg.n].name} · ${LEGS[f.leg.n].mission.label}`, () => actions.fly(f.leg.n)]] : []),
    ['Migration Map', () => showMap(game, actions), true],
    ['← Title', () => showTitle(game, actions), true],
  ]);
}

export function showFailure(game, flight, actions) {
  $('screen').hidden = false;
  $('logoRow').style.display = '';
  $('hud').hidden = true;
  $('screenIntro').hidden = true;
  $('screenBody').innerHTML =
    `<p><b>Leg ${flight.leg.n} · ${flight.leg.name} — the flock roosts rough tonight.</b></p>
     <p>${flight.failed}</p>
     <p>Score banked before the trouble: <b>${flight.score.toLocaleString('en-US')}</b>.
     Gentle banks, early pedals, and never yank Old Sef's ribbon.</p>`;
  nav([
    ['↻ Fly this leg again', () => actions.fly(flight.leg.n - 1)],
    ['Migration Map', () => showMap(game, actions), true],
    ['← Title', () => showTitle(game, actions), true],
  ]);
}
