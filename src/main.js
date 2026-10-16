import './style.css';
import { createEngine } from './engine.js';
import { createAudio } from './audio.js';
import { createLobbyShowcase } from './lobbyShowcase.js';
import { loadSave, writeSave, defaultSave } from './save.js';
import {
  WEAPONS, PERKS, LETHALS, OUTFITS, VEHICLES, MISSIONS, INTEL, MODE_LESSONS,
  rankFor, xpToAdvance, grantXp, coachReport, missionUnlocked, intelUnlocked,
} from './catalog.js';
import {
  MODE_TITLES, MODE_BLURBS, pickQuickMode, applyRankedMmr, RANKED,
} from './modes/index.js';

const canvas = document.getElementById('view');
const audio = createAudio();
const theme = new Audio(`${import.meta.env.BASE_URL}audio/${encodeURIComponent('WhatsApp Audio 2026-10-16 at 14.47.54.mpeg')}`);
theme.loop = true;
let themeOn = false;
const engine = createEngine(canvas);
let save = loadSave();
engine.setSettings(save.settings);
audio.setVolume(save.settings.volume);

const lobbyHuman = createLobbyShowcase(document.getElementById('lobby-human'));

const hud = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const pauseEl = document.getElementById('pause');
const lockHint = document.getElementById('lock-hint');
const hitmarker = document.getElementById('hitmarker');
const killfeed = document.getElementById('killfeed');
const mini = document.getElementById('minimap');
const miniCtx = mini.getContext('2d');
const compass = document.getElementById('compass-strip');

let selectedMode = 'tdm';
let pendingMode = 'tdm';
let pendingMission = null;
let pendingMinutes = 15;
let briefBack = 'deploy';
let controlsFrom = 'menu';
let barracksBack = 'home';
let lobbyPanel = 'home';
let armoryFocus = 'carbine';
let vehicleFocus = 'phantom';
let outfitFocus = 'operator';
let searchTimer = 0;
let bootTimer = 0;
let ignoreUnlock = false;
let hadLock = false;
let hitTimer = 0;
let resetArmed = false;

const PX = 4;
for (let d = -180; d <= 540; d += 15) {
  const mark = document.createElement('span');
  const norm = ((d % 360) + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  mark.className = 'mark' + (names[norm] ? '' : ' minor');
  mark.textContent = names[norm] || '';
  mark.style.left = `calc(50% + ${d * PX}px)`;
  compass.appendChild(mark);
}

const streakHost = document.getElementById('streaks');
for (let i = 1; i <= 7; i++) {
  const pip = document.createElement('i');
  if (i === 3 || i === 5 || i === 7) pip.classList.add('mark');
  pip.dataset.n = String(i);
  streakHost.appendChild(pip);
}

function $(id) { return document.getElementById(id); }

function showScreen(id) {
  overlay.classList.remove('hidden');
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  const screen = $('screen-' + id);
  if (screen) screen.classList.remove('hidden');
  hud.classList.add('hidden');
  pauseEl.classList.add('hidden');
  if (id === 'menu') {
    applyOperatorLook();
    lobbyHuman.start();
  } else {
    lobbyHuman.stop();
  }
}

function openLobbyPanel(panel) {
  lobbyPanel = panel || 'home';
  showScreen('menu');
  document.querySelectorAll('.lobby-panel').forEach((el) => {
    el.classList.toggle('on', el.dataset.panel === lobbyPanel);
  });
  document.querySelectorAll('#lobby-tabs [data-panel]').forEach((btn) => {
    const tab = btn.dataset.panel;
    const loadoutFamily = ['loadout', 'weapons', 'character', 'vehicles'].includes(lobbyPanel);
    btn.classList.toggle('on',
      tab === lobbyPanel
      || (lobbyPanel === 'home' && tab === 'home')
      || (tab === 'loadout' && loadoutFamily && lobbyPanel !== 'play'));
  });
  document.querySelectorAll('#lobby-rail .rail').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.panel === lobbyPanel);
  });
  const stage = $('operator-stage');
  if (stage) {
    stage.classList.toggle('dim', !['home', 'character', 'weapons', 'vehicles', 'loadout'].includes(lobbyPanel));
    stage.classList.toggle('focus', ['character', 'weapons', 'vehicles'].includes(lobbyPanel));
  }
  if (lobbyPanel === 'loadout') renderBarracks();
  if (lobbyPanel === 'weapons') renderArmory();
  if (lobbyPanel === 'vehicles') renderGarage();
  if (lobbyPanel === 'character') renderOutfits();
  if (lobbyPanel === 'missions') renderCampaign();
  if (lobbyPanel === 'store') renderIntel();
  if (lobbyPanel === 'settings') syncSettings();
  if (lobbyPanel === 'play') renderMeta();
  applyOperatorLook();
}

function applyOperatorLook(previewOutfit) {
  const outfit = previewOutfit || OUTFITS[save.outfit] || OUTFITS.operator;
  const vehicle = VEHICLES[save.vehicle] || VEHICLES.phantom;
  const primary = weaponById(save.loadout.primary, 'primary');
  const colors = { ...outfit.colors, _id: outfit.id };
  lobbyHuman.setLook(colors, primary?.id || 'carbine');
  lobbyHuman.start();
  const tag = $('outfit-tag');
  if (tag) tag.textContent = outfit.name;
  const vtag = $('vehicle-tag');
  if (vtag) vtag.textContent = vehicle.name;
}

function miniStats(rows) {
  return rows.map(([name, v]) =>
    `<div class="stat"><span>${name}</span><i><b style="width:${Math.round(Math.min(100, v))}%"></b></i></div>`).join('');
}

function renderArmory() {
  const host = $('weapon-armory');
  if (!host) return;
  armoryFocus = WEAPONS[armoryFocus] ? armoryFocus : save.loadout.primary;
  host.innerHTML = '';
  Object.values(WEAPONS).forEach((w) => {
    const locked = save.level < w.unlock;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'armory-card' + (armoryFocus === w.id ? ' on' : '') + (locked ? ' locked' : '');
    btn.disabled = locked;
    const equipped = save.loadout.primary === w.id || save.loadout.secondary === w.id;
    btn.innerHTML = `<span>${w.className}</span><strong>${w.name}</strong><em>${locked ? `UNLOCKS LV ${w.unlock}` : equipped ? 'EQUIPPED' : w.slot.toUpperCase()}</em>`;
    btn.addEventListener('click', () => {
      armoryFocus = w.id;
      renderArmory();
      audio.ui();
    });
    host.appendChild(btn);
  });
  const w = WEAPONS[armoryFocus];
  if (!w) return;
  $('weapon-class').textContent = w.className;
  $('weapon-name').textContent = w.name;
  $('weapon-blurb').textContent = w.lesson || '';
  $('weapon-stats').innerHTML = miniStats([
    ['DAMAGE', (w.damage / 60) * 100],
    ['RANGE', (w.range / 70) * 100],
    ['RATE', (w.rpm / 920) * 100],
    ['CONTROL', Math.max(8, (1 - w.recoil / 0.03) * 100)],
  ]);
}

function renderGarage() {
  const host = $('vehicle-list');
  if (!host) return;
  vehicleFocus = VEHICLES[vehicleFocus] ? vehicleFocus : save.vehicle;
  host.innerHTML = '';
  Object.values(VEHICLES).forEach((v) => {
    const locked = save.level < v.unlock;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'garage-card' + (vehicleFocus === v.id ? ' on' : '') + (locked ? ' locked' : '');
    btn.disabled = locked;
    btn.innerHTML = `<span>${v.className}</span><strong>${v.name}</strong><em>${locked ? `UNLOCKS LV ${v.unlock}` : save.vehicle === v.id ? 'ACTIVE' : 'GARAGE'}</em>`;
    btn.addEventListener('click', () => {
      vehicleFocus = v.id;
      renderGarage();
      audio.ui();
    });
    host.appendChild(btn);
  });
  const v = VEHICLES[vehicleFocus];
  if (!v) return;
  const preview = $('vehicle-preview');
  if (preview) {
    preview.style.setProperty('--car', v.color);
    preview.style.setProperty('--car-accent', v.accent);
    preview.dataset.class = v.className;
  }
  $('vehicle-class').textContent = v.className;
  $('vehicle-name').textContent = v.name;
  $('vehicle-blurb').textContent = v.blurb;
  $('vehicle-stats').innerHTML = miniStats([
    ['SPEED', v.speed],
    ['ARMOR', v.armor],
    ['HANDLING', v.handling],
  ]);
}

function renderOutfits() {
  const host = $('outfit-list');
  if (!host) return;
  outfitFocus = OUTFITS[outfitFocus] ? outfitFocus : save.outfit;
  host.innerHTML = '';
  Object.values(OUTFITS).forEach((o) => {
    const locked = save.level < o.unlock;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'outfit-card' + (outfitFocus === o.id ? ' on' : '') + (locked ? ' locked' : '');
    btn.disabled = locked;
    btn.innerHTML = `<i style="background:${o.colors.torso};border-color:${o.colors.accent}"></i><strong>${o.name}</strong><em>${locked ? `UNLOCKS LV ${o.unlock}` : save.outfit === o.id ? 'WEARING' : 'OWNED'}</em>`;
    btn.addEventListener('click', () => {
      outfitFocus = o.id;
      renderOutfits();
      const temp = OUTFITS[outfitFocus];
      if (temp) applyOperatorLook(temp);
      $('outfit-name').textContent = temp.name;
      $('outfit-blurb').textContent = temp.blurb;
      audio.ui();
    });
    host.appendChild(btn);
  });
  const o = OUTFITS[outfitFocus];
  if (!o) return;
  $('outfit-name').textContent = o.name;
  $('outfit-blurb').textContent = o.blurb;
  $('outfit-swatches').innerHTML = Object.entries(o.colors)
    .filter(([k]) => ['torso', 'vest', 'pants', 'accent'].includes(k))
    .map(([k, hex]) => `<span style="background:${hex}" title="${k}"></span>`)
    .join('');
}

function showMatch() {
  lobbyHuman.stop();
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
}

function weaponById(id, slot) {
  const w = WEAPONS[id];
  if (w && w.slot === slot && save.level >= w.unlock) return w;
  return Object.values(WEAPONS).find((item) => item.slot === slot && save.level >= item.unlock);
}

function classLabel() {
  const p = weaponById(save.loadout.primary, 'primary');
  const s = weaponById(save.loadout.secondary, 'secondary');
  const perk = PERKS[save.loadout.perk] || PERKS.lightweight;
  const lethal = LETHALS[save.loadout.lethal] || LETHALS.none;
  return `${p.name}  /  ${s.name}  /  ${perk.name}  /  ${lethal.name}`;
}

function renderMeta() {
  const need = xpToAdvance(save.level);
  const name = save.callsign || 'OPERATOR';
  $('rank-name').textContent = rankFor(save.level);
  $('rank-level').textContent = `LV. ${save.level}`;
  $('xp-fill').style.width = `${Math.min(100, (save.xpBank / need) * 100)}%`;
  $('xp-label').textContent = `${save.xpBank} / ${need} XP`;
  $('class-line').textContent = classLabel();
  const acc = save.shots ? Math.round((save.hits / save.shots) * 100) : 0;
  $('record-line').textContent = save.matches
    ? `${save.wins} WINS · ${save.elims} ELIMS · ${acc}% ACC`
    : 'No matches on the record yet';
  const profile = $('profile-name');
  if (profile) profile.textContent = name;
  const avatar = $('avatar-mark');
  if (avatar) avatar.textContent = name.slice(0, 1).toUpperCase();
  const cp = $('cp-val');
  if (cp) cp.textContent = `CP ${Number(save.cp || 0).toLocaleString()}`;
  const cash = $('cash-val');
  if (cash) cash.textContent = `$ ${Number(save.cash || 0).toLocaleString()}`;
  const deployRank = $('deploy-rank');
  if (deployRank) {
    const mmr = Number.isFinite(save.mmr) ? save.mmr : RANKED.baseMmr;
    deployRank.textContent = selectedMode === 'ranked'
      ? `LOCAL MMR ${mmr}`
      : `${rankFor(save.level)} · LV ${save.level}`;
  }
  const deployClass = $('deploy-class');
  if (deployClass) deployClass.textContent = classLabel();
  applyOperatorLook();
}

function enterLobby(callsign) {
  save.callsign = (callsign || 'OPERATOR').trim().slice(0, 18) || 'OPERATOR';
  save.loggedIn = true;
  if (!save.cp) save.cp = 12450;
  if (!save.cash) save.cash = 48320;
  if (!Number.isFinite(save.mmr)) save.mmr = RANKED.baseMmr;
  if (!save.outfit) save.outfit = 'operator';
  if (!save.vehicle) save.vehicle = 'phantom';
  writeSave(save);
  openLobbyPanel('home');
  renderMeta();
  audio.unlock();
  syncTheme();
}

function statBars(weapon) {
  const rows = [
    ['DAMAGE', weapon.damage / 60],
    ['RANGE', weapon.range / 70],
    ['RATE', weapon.rpm / 920],
    ['CONTROL', Math.max(0.08, 1 - weapon.recoil / 0.03)],
  ];
  $('stat-bars').innerHTML = rows.map(([name, v]) =>
    `<div class="stat"><span>${name}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
}

function renderBarracks(focusId) {
  const fill = (host, items, key, current) => {
    host.innerHTML = '';
    items.forEach((item) => {
      const locked = save.level < item.unlock;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pick' + (current === item.id ? ' on' : '') + (locked ? ' locked' : '');
      btn.disabled = locked;
      const sub = locked ? `UNLOCKS AT LEVEL ${item.unlock}` : (item.className || item.blurb || '');
      btn.innerHTML = `<strong>${item.name}</strong><em>${sub}</em>`;
      btn.addEventListener('click', () => {
        save.loadout[key] = item.id;
        writeSave(save);
        renderBarracks(item.id);
        renderMeta();
        applyOperatorLook();
        audio.ui();
      });
      host.appendChild(btn);
    });
  };
  fill($('primary-list'), Object.values(WEAPONS).filter((w) => w.slot === 'primary'), 'primary', save.loadout.primary);
  fill($('secondary-list'), Object.values(WEAPONS).filter((w) => w.slot === 'secondary'), 'secondary', save.loadout.secondary);
  fill($('perk-list'), Object.values(PERKS), 'perk', save.loadout.perk);
  fill($('lethal-list'), Object.values(LETHALS), 'lethal', save.loadout.lethal);
  const focus = WEAPONS[focusId] || PERKS[focusId] || LETHALS[focusId] || WEAPONS[save.loadout.primary];
  $('pick-lesson').textContent = focus.lesson || focus.blurb || '';
  if (focus.damage) statBars(focus);
  else $('stat-bars').innerHTML = '';
}

function renderCampaign() {
  const host = $('mission-list');
  host.innerHTML = '';
  MISSIONS.forEach((mission, index) => {
    const open = missionUnlocked(save, mission, index);
    const done = save.missions?.[mission.id] === 'win';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card' + (done ? ' on' : '');
    btn.disabled = !open;
    btn.innerHTML = `<span>${mission.index}${done ? ' · COMPLETE' : ''}</span><strong>${mission.name}</strong><em>${open ? mission.briefing.slice(0, 110) + '…' : 'Finish the previous drill to unlock this one.'}</em>`;
    btn.addEventListener('click', () => {
      if (!open) return;
      pendingMission = mission;
      pendingMode = 'campaign';
      $('m-index').textContent = `MISSION ${mission.index}`;
      $('m-name').textContent = mission.name;
      $('m-body').textContent = mission.briefing;
      $('m-lesson').textContent = mission.lesson;
      showScreen('mbrief');
      audio.ui();
    });
    host.appendChild(btn);
  });
}

function returnToLobby(panel = 'home') {
  openLobbyPanel(panel);
  renderMeta();
}

function renderIntel() {
  $('intel-list').innerHTML = INTEL.map((entry) => {
    const open = intelUnlocked(save, entry);
    return `<article class="${open ? '' : 'locked'}"><h3>${open ? entry.title : 'SEALED'}</h3><p>${open ? entry.body : 'Finish the matching drill. The note writes itself after you have done the thing, not before.'}</p></article>`;
  }).join('');
}

function syncSettings() {
  $('opt-sens').value = save.settings.sens;
  $('opt-fov').value = save.settings.fov;
  $('opt-vol').value = save.settings.volume;
  $('opt-invert').checked = !!save.settings.invert;
  $('sens-val').textContent = Number(save.settings.sens).toFixed(4);
  $('fov-val').textContent = `${save.settings.fov}°`;
  $('vol-val').textContent = `${Math.round(save.settings.volume * 100)}%`;
}

function rememberIntel(id) {
  if (!id || save.intel.includes(id)) return;
  save.intel.push(id);
}

function openBrief(mode) {
  pendingMode = mode;
  pendingMission = null;
  if (mode !== 'streets') briefBack = mode === 'range' ? briefBack : 'deploy';
  $('brief-kicker').textContent = mode === 'streets' ? 'UNDERWORLD' : mode === 'range' ? 'ZEROING BAY' : 'DISTRICT YARD';
  $('brief-title').textContent = MODE_TITLES[mode] || mode.toUpperCase();
  $('brief-body').textContent = mode === 'streets'
    ? `Third-person open streets for ${pendingMinutes} minutes. When the phone rings, accept to open a mission briefing. Accept the mission to activate objectives and markers. Finish the job, collect rewards, then keep exploring. F jacks a braking car; Space handbrakes.`
    : (MODE_LESSONS[mode] || MODE_BLURBS[mode] || '');
  $('brief-loadout').textContent = classLabel();
  $('brief-go').textContent = mode === 'streets' ? 'Hit the streets' : 'Deploy';
  showScreen('brief');
}

function resolveDeployMode() {
  if (selectedMode === 'quick') {
    const rolled = pickQuickMode();
    return rolled;
  }
  return selectedMode;
}

function startSearch() {
  showScreen('search');
  const roster = $('roster');
  roster.innerHTML = '';
  const deployMode = resolveDeployMode();
  pendingMode = deployMode;
  $('search-state').textContent = selectedMode === 'quick'
    ? `QUICK PLAY → ${MODE_TITLES[deployMode] || deployMode.toUpperCase()}`
    : selectedMode === 'ranked'
      ? 'LOCAL RANKED SIMULATION'
      : 'SEARCHING FOR A SIMULATION';
  const names = ['CADET-1  ·  YOU', 'RIVERA', 'OKONKWO', 'PETROV', 'HALE', 'VOSS', 'BERG', 'QUINN'];
  let i = 0;
  const tick = () => {
    if (i < names.length) {
      const li = document.createElement('li');
      li.textContent = names[i];
      roster.appendChild(li);
      i += 1;
      $('search-count').textContent = `${i}/8`;
      searchTimer = window.setTimeout(tick, 360);
    } else {
      $('search-state').textContent = 'LOCAL SIMULATION LOCKED';
      searchTimer = window.setTimeout(() => openBrief(pendingMode), 650);
    }
  };
  tick();
}

function cancelSearch() {
  window.clearTimeout(searchTimer);
  openLobbyPanel('play');
}

function releaseLock() {
  ignoreUnlock = true;
  hadLock = false;
  if (document.pointerLockElement) document.exitPointerLock();
  else ignoreUnlock = false;
}

function deploy() {
  audio.unlock();
  audio.deploy();
  const primary = weaponById(save.loadout.primary, 'primary');
  const secondary = weaponById(save.loadout.secondary, 'secondary');
  const perk = PERKS[save.loadout.perk] && save.level >= PERKS[save.loadout.perk].unlock
    ? PERKS[save.loadout.perk]
    : PERKS.lightweight;
  engine.setSettings(save.settings);
  const vehicle = VEHICLES[save.vehicle] || VEHICLES.phantom;
  engine.startMatch({
    mode: pendingMode,
    mission: pendingMission,
    primary,
    secondary,
    perk,
    lethal: save.loadout.lethal,
    minutes: pendingMinutes,
    vehicle,
  });
  audio.drone(false);
  showMatch();
  hadLock = false;
  lockHint.classList.remove('hidden');
  canvas.requestPointerLock();
}

function showAAR(event) {
  releaseLock();
  const stats = event.stats;
  let xp = 0;
  if (event.mode === 'streets') {
    // Per-job XP/cash/CP already applied on mission results during the session.
    xp = 100 + stats.elims * 24 + (stats.carsJacked || 0) * 40 + (stats.jobsDone || 0) * 40;
    save.cash = (save.cash || 0) + 400;
    save.cp = (save.cp || 0) + 20;
  }
  else if (event.mode === 'campaign') xp = event.result === 'win' ? 520 : 160;
  else if (event.mode !== 'range') {
    const base = event.result === 'win' ? 380 : event.result === 'draw' ? 220 : 150;
    xp = base + stats.elims * 36;
  }
  const gained = grantXp(save, xp);
  save.matches += 1;
  save.elims += stats.elims;
  save.deaths += stats.deaths;
  save.shots += stats.shots;
  save.hits += stats.hits;
  if (event.result === 'win') save.wins += 1;
  if (event.mode === 'tdm' || event.mode === 'ranked') rememberIntel('streaks');
  if (event.mode === 'dom' || event.mode === 'empire') rememberIntel('flags');
  if (event.mode === 'campaign' && pendingMission) {
    if (event.result === 'win') save.missions[pendingMission.id] = 'win';
    else if (save.missions[pendingMission.id] !== 'win') save.missions[pendingMission.id] = 'loss';
    if (event.result === 'win') rememberIntel(pendingMission.intel);
  }
  let mmrLine = '';
  if (event.mode === 'ranked') {
    const rating = applyRankedMmr(save, event.result);
    const sign = rating.delta >= 0 ? '+' : '';
    mmrLine = `LOCAL MMR ${rating.previous} → ${rating.mmr} (${sign}${rating.delta})`;
  }
  writeSave(save);
  $('aar-kicker').textContent = event.mode === 'streets' ? 'STREET DEBRIEF' : event.mode === 'campaign' ? 'MISSION DEBRIEF' : event.mode === 'ranked' ? 'RANKED DEBRIEF (LOCAL)' : 'AFTER ACTION';
  const result = $('aar-result');
  result.textContent = event.mode === 'streets' ? 'SESSION COMPLETE' : event.result === 'win' ? 'VICTORY' : event.result === 'draw' ? 'DRAW' : 'DEFEAT';
  result.className = event.mode === 'streets' ? 'win' : event.result;
  $('aar-score').textContent = event.mode === 'streets'
    ? `${stats.jobsDone || 0} JOBS  ·  ${stats.carsJacked || 0} CARS`
    : `${stats.scoreLeft}  —  ${stats.scoreRight}`;
  $('aar-elims').textContent = String(stats.elims);
  $('aar-deaths').textContent = String(stats.deaths);
  $('aar-acc').textContent = stats.shots ? `${Math.round((stats.hits / stats.shots) * 100)}%` : '—';
  $('aar-streak').textContent = String(stats.streakMax);
  $('aar-xp').textContent = `+${xp} XP`;
  $('aar-rank').textContent = mmrLine
    || (gained > 0 ? `PROMOTED · ${rankFor(save.level)} · LEVEL ${save.level}` : `${rankFor(save.level)} · LEVEL ${save.level}`);
  $('aar-xp-fill').style.width = `${Math.min(100, (save.xpBank / xpToAdvance(save.level)) * 100)}%`;
  $('aar-lesson').textContent = event.mode === 'campaign' && pendingMission ? pendingMission.lesson : stats.objective;
  $('aar-coach').textContent = event.mode === 'ranked'
    ? `${coachReport(stats)} Local MMR only — this was not an online ranked match.`
    : coachReport(stats);
  showScreen('aar');
}

function pushFeed(e) {
  const li = document.createElement('li');
  const kc = e.killer === 'CADET-1' ? 'you' : e.killerTeam === 'ally' ? 'ally' : 'enemy';
  const vc = e.victim === 'CADET-1' ? 'you' : e.victimTeam === 'ally' ? 'ally' : 'enemy';
  li.innerHTML = `<span class="${kc}">${e.killer}</span> ${e.weapon || ''} <span class="${vc}">${e.victim}</span>${e.head ? ' · HS' : ''}`;
  killfeed.prepend(li);
  while (killfeed.children.length > 5) killfeed.lastChild.remove();
  window.setTimeout(() => li.remove(), 5200);
}

let rewardedKeys = new Set();

function applyMissionRewards(results) {
  if (!results?.id) return;
  const completes = save.streetJobs?.[results.id]?.completes || 0;
  const key = `${results.id}:${completes}:${results.message}`;
  if (rewardedKeys.has(key)) return;
  rewardedKeys.add(key);
  const r = results.rewards || {};
  const xp = Number(r.xp) || 0;
  if (xp) grantXp(save, xp);
  save.cash = (save.cash || 0) + (Number(r.cash) || 0);
  save.cp = (save.cp || 0) + (Number(r.cp) || 0);
  if (!save.streetJobs) save.streetJobs = {};
  const prev = save.streetJobs[results.id] || { completes: 0 };
  save.streetJobs[results.id] = {
    completes: (prev.completes || 0) + 1,
    lastOutcome: results.outcome || 'success',
    name: results.name,
  };
  writeSave(save);
  renderMeta();
}

function showMissionBrief(call) {
  if (!call) return;
  const panel = $('mission-brief');
  panel.classList.remove('hidden');
  $('mission-results').classList.add('hidden');
  $('mb-kicker').textContent = (call.caller || 'CONTACT').toUpperCase();
  $('mb-name').textContent = call.name || 'CONTRACT';
  $('mb-location').textContent = call.location || '';
  $('mb-body').textContent = call.briefing || call.dialogue || call.line || '';
  $('mb-objectives').innerHTML = (call.objectives || [])
    .map((o) => `<li>${o.text}</li>`)
    .join('');
  const opt = (call.optional || []).map((o) => o.text).filter(Boolean);
  $('mb-optional').textContent = opt.length ? `Optional: ${opt.join(' · ')}` : '';
  $('mb-diff').textContent = call.difficulty ? `DIFFICULTY  ${call.difficulty}` : '';
  const rw = call.rewards || {};
  $('mb-rewards').textContent = [
    rw.xp ? `+${rw.xp} XP` : '',
    rw.cash ? `$${rw.cash}` : '',
    rw.cp ? `${rw.cp} CP` : '',
  ].filter(Boolean).join('  ·  ');
}

function showMissionResults(results) {
  if (!results) return;
  $('mission-brief').classList.add('hidden');
  const panel = $('mission-results');
  panel.classList.remove('hidden');
  $('mr-name').textContent = results.name || 'CONTRACT';
  $('mr-outcome').textContent = results.message || 'Objective complete';
  $('mr-objectives').innerHTML = (results.objectives || [])
    .map((o) => `<li class="${o.done ? 'done' : ''}">${o.text}${o.done ? ' — DONE' : ''}</li>`)
    .join('');
  const rw = results.rewards || {};
  $('mr-rewards').textContent = [
    rw.xp ? `+${rw.xp} XP` : '',
    rw.cash ? `+$${rw.cash}` : '',
    rw.cp ? `+${rw.cp} CP` : '',
  ].filter(Boolean).join('  ·  ') || 'Rewards applied';
  const record = save.streetJobs?.[results.id];
  $('mr-progress').textContent = record
    ? `Street record · ${record.completes} clear${record.completes === 1 ? '' : 's'} on this contract`
    : 'Street record updated';
}

function clearMissionUi() {
  $('mission-brief')?.classList.add('hidden');
  $('mission-results')?.classList.add('hidden');
  audio.ringStop();
}

function handleEvent(e) {
  if (e.type === 'sfx' && audio[e.name]) audio[e.name](e.kind);
  if (e.type === 'feed') pushFeed(e);
  if (e.type === 'hitmarker') {
    hitmarker.classList.add('on');
    hitmarker.classList.toggle('kill', !!e.kill);
    window.clearTimeout(hitTimer);
    hitTimer = window.setTimeout(() => hitmarker.classList.remove('on', 'kill'), 90);
  }
  if (e.type === 'end') {
    clearMissionUi();
    showAAR(e);
  }
  if (e.type === 'mission-notice') {
    // toast already set by engine; keep soft signal only
  }
  if (e.type === 'mission-briefing') showMissionBrief(e.call);
  if (e.type === 'mission-results') {
    applyMissionRewards(e.results);
    showMissionResults(e.results);
  }
  if (e.type === 'mission-clear-ui' || e.type === 'mission-active') clearMissionUi();
  if (e.type === 'drill-end') {
    const xp = 120 + e.hits * 22;
    const gained = grantXp(save, xp);
    rememberIntel('zero');
    save.shots += e.hits + e.misses;
    save.hits += e.hits;
    writeSave(save);
    if (gained > 0) renderMeta();
  }
}

function drawMinimap(state) {
  const bake = engine.getMinimapBake();
  if (!bake) return;
  miniCtx.clearRect(0, 0, 180, 180);
  miniCtx.drawImage(bake, 0, 0, 180, 180);
  const ext = state.extent || 46;
  const P = (x, z) => [(x + ext) / (ext * 2) * 180, (z + ext) / (ext * 2) * 180];
  if (state.showFlags) {
    state.flags.forEach((f, i) => {
      const spots = [[-22, 8], [0, 0], [22, -8]];
      const spot = spots[i];
      if (!spot) return;
      const [x, y] = P(spot[0], spot[1]);
      miniCtx.fillStyle = f.owner === 'ally' ? '#8eb6ff' : f.owner === 'enemy' ? '#ff6d4e' : '#d6b25e';
      miniCtx.fillRect(x - 3, y - 3, 6, 6);
    });
  }
  if (state.cars) {
    miniCtx.fillStyle = '#f4f1ea';
    state.cars.forEach((c) => {
      const [x, y] = P(c.x, c.z);
      miniCtx.fillRect(x - 2, y - 3, 4, 6);
    });
  }
  if (state.beacon) {
    const [x, y] = P(state.beacon.x, state.beacon.z);
    miniCtx.save();
    miniCtx.translate(x, y);
    miniCtx.rotate(Math.PI / 4);
    miniCtx.strokeStyle = '#d6b25e';
    miniCtx.lineWidth = 2;
    miniCtx.strokeRect(-5, -5, 10, 10);
    miniCtx.restore();
  }
  miniCtx.fillStyle = '#8eb6ff';
  state.allies.forEach((a, idx) => {
    if (idx === 0) return;
    const [x, y] = P(a.x, a.z);
    miniCtx.fillRect(x - 2, y - 2, 4, 4);
  });
  miniCtx.fillStyle = '#ff6d4e';
  state.enemies.forEach((a) => {
    if (!a.visible) return;
    const [x, y] = P(a.x, a.z);
    miniCtx.beginPath();
    miniCtx.arc(x, y, 3, 0, Math.PI * 2);
    miniCtx.fill();
  });
  const [px, py] = P(state.px, state.pz);
  miniCtx.save();
  miniCtx.translate(px, py);
  miniCtx.rotate(-state.yaw);
  miniCtx.fillStyle = '#f3e7c4';
  miniCtx.beginPath();
  miniCtx.moveTo(0, -7);
  miniCtx.lineTo(5, 6);
  miniCtx.lineTo(-5, 6);
  miniCtx.fill();
  miniCtx.restore();
}

function fmtTime(t) {
  const s = Math.max(0, Math.ceil(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateHud(state) {
  if (hud.classList.contains('hidden')) return;
  $('map-name').textContent = state.mapName || '';
  $('score-left').textContent = state.scoreLeft;
  $('score-right').textContent = state.scoreRight;
  $('cap-left').textContent = state.leftCap;
  $('cap-right').textContent = state.rightCap;
  $('score-time').textContent = state.mode === 'range' ? 'RANGE' : fmtTime(state.timeLeft);
  $('objective').textContent = state.objective || '';
  const phone = $('phone');
  if (state.phone) {
    phone.classList.remove('hidden');
    $('phone-caller').textContent = state.phone.caller;
    $('phone-line').textContent = state.phone.dialogue || state.phone.line || '';
    const timer = $('phone-timer');
    if (timer) timer.textContent = state.phone.ringT != null
      ? `RINGING  ${Math.max(0, Math.ceil(state.phone.ringT))}s`
      : 'RINGING';
  } else phone.classList.add('hidden');
  const brief = $('mission-brief');
  const results = $('mission-results');
  if (state.briefing) {
    if (brief.classList.contains('hidden')) showMissionBrief(state.briefing);
  } else if (brief && !state.missionResults) brief.classList.add('hidden');
  if (state.missionResults) {
    if (results.classList.contains('hidden')) showMissionResults(state.missionResults);
  } else if (results && !state.briefing) results.classList.add('hidden');
  $('hp-fill').style.width = `${Math.max(0, Math.min(100, state.hp))}%`;
  $('hp-fill').style.background = state.hp < 35 ? '#ff5a42' : '#8dcc7a';
  $('hp-num').textContent = String(Math.ceil(state.hp));
  $('mag').textContent = String(state.mag);
  $('reserve').textContent = String(state.reserve);
  $('weap-name').textContent = state.weaponName;
  $('fire-mode').textContent = state.fireMode;
  $('ammo').classList.toggle('low', state.mag <= 5);
  $('reload-bar').firstElementChild.style.width = `${Math.round((state.reload || 0) * 100)}%`;
  $('frag-count').textContent = state.frags > 0 ? `FRAG ${state.frags}` : 'NO FRAG';
  document.querySelectorAll('#streaks i').forEach((pip) => {
    pip.classList.toggle('on', Number(pip.dataset.n) <= state.streak);
  });
  $('crosshair').style.setProperty('--gap', `${Math.max(2, state.gap)}px`);
  $('crosshair').classList.toggle('hot', state.hot);
  $('crosshair').classList.toggle('third', !!state.thirdPerson);
  const tag = $('target-tag');
  tag.textContent = state.targetTag || '';
  tag.className = state.targetTag.includes('FRIENDLY') ? 'ally' : state.targetTag ? 'enemy' : '';
  $('hurt').style.opacity = String(Math.max(state.hurt || 0, state.hp < 40 ? (40 - state.hp) / 90 : 0));
  const dir = $('dirhit');
  dir.style.opacity = state.hurt > 0 ? '1' : '0';
  dir.style.transform = `translate(-50%, -50%) rotate(${state.hurtAng || 0}rad)`;
  $('toast').textContent = state.toast || '';
  $('announce').textContent = state.announce || '';
  $('countdown').textContent = state.countdown || '';
  $('prompt').textContent = state.prompt || '';
  const heading = ((-state.yaw * 180) / Math.PI % 360 + 360) % 360;
  compass.style.transform = `translateX(${-heading * PX}px)`;
  $('flag-row').classList.toggle('hidden', !state.showFlags);
  if (state.showFlags) {
    $('flag-row').innerHTML = state.flags.map((f) => `<b class="${f.owner || ''}">${f.id}</b>`).join('');
  }
  const death = $('death');
  const showDeath = state.down && !state.ended;
  death.classList.toggle('hidden', !showDeath);
  if (showDeath && state.death) {
    $('death-by').textContent = state.death.by;
    $('death-weapon').textContent = state.death.weapon;
    $('death-tip').textContent = state.death.tip;
    $('death-time').textContent = `RESPAWN ${Math.ceil(state.respawnIn)}`;
  }
  $('scoreboard').classList.toggle('hidden', !state.tab);
  if (state.tab) {
    $('score-rows').innerHTML = state.rows.map((row) =>
      `<div class="${row.you ? 'you' : row.team}"><span>${row.name}</span><b>${row.elims}</b><b>${row.deaths}</b></div>`).join('');
  }
  drawMinimap(state);
  const locked = document.pointerLockElement === canvas;
  lockHint.classList.toggle('hidden', locked || state.ended || state.paused || pauseEl.classList.contains('hidden') === false && engine.isPaused());
  if (locked) lockHint.classList.add('hidden');
}

function quitToMenu() {
  releaseLock();
  engine.showMenu();
  returnToLobby('home');
  if (!themeOn) audio.drone(true);
}

document.body.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  audio.unlock();
  const act = el.dataset.act;
  if (act !== 'boot-skip') audio.ui();
  if (act === 'login-go') {
    e.preventDefault();
    enterLobby($('login-name').value || 'OPERATOR');
  } else if (act === 'login-guest') {
    enterLobby('GUEST');
  } else if (act === 'toast-soon' || act === 'toast-xp' || act === 'toast-invite') {
    const msg = act === 'toast-xp' ? 'Double XP active this weekend.' : act === 'toast-invite' ? 'Invite link copied for this local session.' : 'Battle Pass unlocks after ranked runs.';
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 2200);
  } else if (act === 'lobby-panel' || act === 'nav-menu' || act === 'lobby-tab') {
    openLobbyPanel(el.dataset.panel || 'home');
    renderMeta();
  } else if (act === 'nav-streets') {
    openLobbyPanel('streets');
  } else if (act === 'streets-go') {
    pendingMinutes = Math.min(60, Math.max(5, Number($('opt-mins').value) || 15));
    pendingMode = 'streets';
    pendingMission = null;
    briefBack = 'streets';
    openBrief('streets');
  } else if (act === 'nav-deploy') {
    barracksBack = 'play';
    openLobbyPanel('play');
    renderMeta();
  } else if (act === 'nav-campaign') {
    openLobbyPanel('missions');
  } else if (act === 'nav-range') {
    pendingMode = 'range';
    pendingMission = null;
    briefBack = 'home';
    openBrief('range');
  } else if (act === 'nav-barracks') {
    barracksBack = lobbyPanel === 'play' ? 'play' : 'home';
    openLobbyPanel('loadout');
  } else if (act === 'barracks-back') {
    openLobbyPanel(barracksBack === 'play' ? 'play' : 'home');
    renderMeta();
  } else if (act === 'nav-intel') {
    openLobbyPanel('store');
  } else if (act === 'nav-settings') {
    openLobbyPanel('settings');
  } else if (act === 'nav-controls') {
    controlsFrom = 'menu';
    openLobbyPanel('controls');
  } else if (act === 'controls-back') {
    if (controlsFrom === 'pause') {
      showMatch();
      pauseEl.classList.remove('hidden');
    } else openLobbyPanel('home');
  } else if (act === 'mode-select') {
    selectedMode = el.dataset.mode || 'tdm';
    document.querySelectorAll('#panel-play .card').forEach((card) => card.classList.remove('on'));
    el.classList.add('on');
    renderMeta();
  } else if (act === 'find-match') startSearch();
  else if (act === 'cancel-search') cancelSearch();
  else if (act === 'brief-back') {
    if (briefBack === 'streets') openLobbyPanel('streets');
    else if (briefBack === 'deploy' || briefBack === 'play') openLobbyPanel('play');
    else openLobbyPanel('home');
  } else if (act === 'equip-weapon') {
    const w = WEAPONS[armoryFocus];
    if (!w || save.level < w.unlock) return;
    save.loadout[w.slot] = w.id;
    writeSave(save);
    renderArmory();
    renderMeta();
  } else if (act === 'equip-vehicle') {
    const v = VEHICLES[vehicleFocus];
    if (!v || save.level < v.unlock) return;
    save.vehicle = v.id;
    writeSave(save);
    renderGarage();
    applyOperatorLook();
  } else if (act === 'equip-outfit') {
    const o = OUTFITS[outfitFocus];
    if (!o || save.level < o.unlock) return;
    save.outfit = o.id;
    writeSave(save);
    renderOutfits();
    applyOperatorLook();
  } else if (act === 'phone-yes') engine.acceptCall();
  else if (act === 'phone-no') engine.declineCall();
  else if (act === 'mission-accept') engine.acceptMission();
  else if (act === 'mission-defer') engine.deferMission();
  else if (act === 'mission-continue') engine.dismissMissionResults();
  else if (act === 'deploy-go') deploy();
  else if (act === 'pause-resume') canvas.requestPointerLock();
  else if (act === 'pause-controls') {
    controlsFrom = 'pause';
    showScreen('controls');
  } else if (act === 'pause-quit') quitToMenu();
  else if (act === 'aar-continue') quitToMenu();
  else if (act === 'reset-save') {
    if (!resetArmed) {
      resetArmed = true;
      el.textContent = 'Confirm reset';
      return;
    }
    save = defaultSave();
    writeSave(save);
    engine.setSettings(save.settings);
    audio.setVolume(save.settings.volume);
    resetArmed = false;
    el.textContent = 'Reset record';
    syncSettings();
    renderMeta();
    applyOperatorLook();
  }
});

['opt-sens', 'opt-fov', 'opt-vol', 'opt-invert'].forEach((id) => {
  $(id).addEventListener('input', () => {
    save.settings.sens = Number($('opt-sens').value);
    save.settings.fov = Number($('opt-fov').value);
    save.settings.volume = Number($('opt-vol').value);
    save.settings.invert = $('opt-invert').checked;
    $('sens-val').textContent = save.settings.sens.toFixed(4);
    $('fov-val').textContent = `${save.settings.fov}°`;
    $('vol-val').textContent = `${Math.round(save.settings.volume * 100)}%`;
    engine.setSettings(save.settings);
    audio.setVolume(save.settings.volume);
    theme.volume = Math.max(0, Math.min(1, save.settings.volume * 0.9));
    writeSave(save);
  });
});

canvas.addEventListener('click', () => {
  if (engine.inMatch() && !engine.isEnded() && !engine.isPaused()) canvas.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (locked) {
    hadLock = true;
    ignoreUnlock = false;
    engine.setPaused(false);
    pauseEl.classList.add('hidden');
    lockHint.classList.add('hidden');
    return;
  }
  if (ignoreUnlock) {
    ignoreUnlock = false;
    return;
  }
  if (hadLock && engine.inMatch() && !engine.isEnded()) {
    engine.setPaused(true);
    if (!hud.classList.contains('hidden')) pauseEl.classList.remove('hidden');
  }
});

window.addEventListener('error', (err) => {
  const box = $('fatal');
  box.classList.remove('hidden');
  box.textContent = err.message || 'The simulation hit an error.';
});

function tickClock() {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
tickClock();
window.setInterval(tickClock, 10000);

function syncTheme() {
  theme.volume = Math.max(0, Math.min(1, (save.settings.volume || 0.5) * 0.9));
  if (themeOn) return;
  theme.play().then(() => {
    themeOn = true;
    audio.drone(false);
  }).catch(() => {});
}

document.addEventListener('pointerdown', () => {
  audio.unlock();
  syncTheme();
  if (!themeOn && !engine.inMatch()) audio.drone(true);
}, { once: true });

$('opt-mins').addEventListener('input', () => {
  pendingMinutes = Math.min(60, Math.max(5, Number($('opt-mins').value) || 15));
  $('mins-val').textContent = `${pendingMinutes} MIN`;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  engine.update(dt);
  engine.consumeEvents().forEach(handleEvent);
  audio.updateRing(dt);
  if (engine.inMatch()) updateHud(engine.getHud());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

renderMeta();
applyOperatorLook();
if (save.loggedIn && save.callsign) {
  openLobbyPanel('home');
  renderMeta();
} else {
  showScreen('boot');
  if (save.callsign) $('login-name').value = save.callsign;
}
audio.drone(true);

$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  audio.unlock();
  audio.ui();
  enterLobby($('login-name').value || 'OPERATOR');
});

$('chat-input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const text = $('chat-input').value.trim();
  if (!text) return;
  const p = document.createElement('p');
  p.innerHTML = `<span>${save.callsign || 'YOU'}</span> ${text.replace(/[<>]/g, '')}`;
  $('chat-log').appendChild(p);
  $('chat-input').value = '';
  $('chat-log').scrollTop = $('chat-log').scrollHeight;
});

window.__academy = { engine, save: () => save };
