import './style.css';
import { createEngine } from './engine.js';
import { createAudio } from './audio.js';
import { createLobbyShowcase } from './lobbyShowcase.js';
import { createLobbyVehicleShowcase } from './lobbyVehicleShowcase.js';
import { createLobbyWeaponShowcase } from './lobbyWeaponShowcase.js';
import { loadSave, writeSave, defaultSave } from './save.js';
import {
  WEAPONS, PERKS, LETHALS, OUTFITS, VEHICLES, VEHICLE_CATEGORIES,
  LOADOUT_CATEGORIES, ATTACHMENT_SLOTS, SCORESTREAKS,
  FACTIONS, CHARACTER_PARTS, DEFAULT_APPEARANCE,
  MISSIONS, INTEL, MODE_LESSONS,
  rankFor, xpToAdvance, grantXp, coachReport, missionUnlocked, intelUnlocked,
} from './catalog.js';
import { CHARACTER_MODELS, getDefaultCharacterModel } from './assets/catalogue.js';
import {
  applyThumb,
  getCharacterThumb,
  getVehicleThumb,
  getWeaponThumb,
  preloadLobbyThumbs,
} from './assets/thumbnails.js';
import {
  MODE_TITLES, MODE_BLURBS, pickQuickMode, applyRankedMmr, RANKED, RANKED_MODES,
  PLAY_MODES, PLAY_MAPS, POPULAR_MODES, resolvePlayMode, getMap,
} from './modes/index.js';
import { OPERATIONS } from './missions/operations.js';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_TITLE, CAMPAIGN_TAGLINE, chapterUnlocked } from './missions/campaign.js';
import { DISTRICTS } from './catalog/districts.js';

const canvas = document.getElementById('view');
const audio = createAudio();
/** File is MP3 (ID3); must use .mp3 so the server sends audio/mpeg — .mpeg was video/mpeg and refused to play. */
const THEME_URL = `${import.meta.env.BASE_URL}audio/gmaesound.mp3`;
const theme = new Audio(THEME_URL);
theme.loop = true;
theme.preload = 'auto';
theme.volume = 0.5;
let themeOn = false;
let themeWanted = false;
const engine = createEngine(canvas);
const isTouchDevice = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch-device', isTouchDevice);
let save = loadSave();
engine.setSettings(save.settings);
audio.setVolume(save.settings.volume);

const lobbyHuman = createLobbyShowcase(document.getElementById('lobby-human'));
const lobbyVehicle = createLobbyVehicleShowcase(document.getElementById('lobby-vehicle'));
const lobbyWeapon = createLobbyWeaponShowcase(document.getElementById('lobby-weapon'));
// Warm default operator GLB during splash so lobby / Character open with an instant swap.
lobbyHuman.preloadDefault?.();
preloadLobbyThumbs();

const hud = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const pauseEl = document.getElementById('pause');
const lockHint = document.getElementById('lock-hint');
const hitmarker = document.getElementById('hitmarker');
const killfeed = document.getElementById('killfeed');
const mini = document.getElementById('minimap');
const miniCtx = mini.getContext('2d');
const compass = document.getElementById('compass-strip');

let selectedMode = 'quick';
let selectedMap = 'meridian-skyline';
let pendingMode = 'tdm';
let pendingOperation = null;
let campaignProgress = 1;
let playSearching = false;
let playSearchStarted = 0;
let playSearchTick = 0;
let pendingMission = null;
let pendingMinutes = 30;
let briefBack = 'deploy';
let controlsFrom = 'menu';
let barracksBack = 'home';
let lobbyPanel = 'home';
let armoryFocus = 'carbine';
let loadoutCategory = 'primary';
let loadoutAttachTab = 'attachments';
let vehicleFocus = 'phantom';
let vehicleCategory = 'all';
let outfitFocus = 'operator';
let characterTab = 'appearance';
let appearanceDraft = null;
let searchTimer = 0;
let bootTimer = 0;
let ignoreUnlock = false;
let hadLock = false;
let hitTimer = 0;
let resetArmed = false;
let navBusy = false;
let lineRaf = 0;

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

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function setLineProgress(pct) {
  const value = Math.max(0, Math.min(100, pct));
  const rounded = `${Math.round(value)}%`;
  const fill = $('line-loader-fill');
  if (fill) fill.style.width = `${value}%`;
  const pctEl = $('line-loader-pct');
  if (pctEl) pctEl.textContent = rounded;
  const routePct = $('route-loader-pct');
  if (routePct) routePct.textContent = rounded;
}

function showLineLoader(label = 'LOADING') {
  const el = $('line-loader');
  if (!el) return;
  el.classList.remove('hidden');
  const tag = $('line-loader-label');
  if (tag) tag.textContent = label;
  setLineProgress(0);
}

function hideLineLoader() {
  if (lineRaf) {
    cancelAnimationFrame(lineRaf);
    lineRaf = 0;
  }
  const el = $('line-loader');
  if (!el) return;
  el.classList.add('hidden');
  setLineProgress(0);
}

function showRouteLoader(label = 'ROUTING') {
  const el = $('route-loader');
  if (!el) return;
  el.classList.remove('hidden');
  const tag = $('route-loader-label');
  if (tag) tag.textContent = label;
}

function hideRouteLoader() {
  $('route-loader')?.classList.add('hidden');
}

/** Slow COD-style fill with stalls; updates percentage each frame. */
function animateLine(ms) {
  const start = performance.now();
  return new Promise((resolve) => {
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      // Slow crawl with plateaus, then a late surge to 100
      let eased;
      if (t < 0.35) eased = t * 0.9;                 // 0 → ~31%
      else if (t < 0.55) eased = 0.315 + (t - 0.35) * 0.35; // stall
      else if (t < 0.82) eased = 0.385 + (t - 0.55) * 1.35; // climb
      else if (t < 0.94) eased = 0.75 + (t - 0.82) * 0.9;   // near end stall
      else eased = 0.858 + (t - 0.94) * 2.37;         // finish
      setLineProgress(Math.min(99, eased * 100));
      if (t < 1) lineRaf = requestAnimationFrame(tick);
      else resolve();
    };
    lineRaf = requestAnimationFrame(tick);
  });
}

/** Bottom progress bar for screen / match transitions. */
async function withLineLoad(label, ms, fn) {
  if (navBusy) return;
  navBusy = true;
  showLineLoader(label);
  try {
    await animateLine(ms);
    setLineProgress(100);
    await sleep(180);
    if (typeof fn === 'function') await fn();
  } finally {
    hideLineLoader();
    navBusy = false;
  }
}

/** Circular spinner + slow percent line for lobby routing. */
async function withRouteLoad(label, ms, fn) {
  if (navBusy) return;
  navBusy = true;
  const text = label || 'ROUTING';
  showRouteLoader(text);
  showLineLoader(text);
  try {
    await animateLine(ms);
    setLineProgress(100);
    await sleep(160);
    if (typeof fn === 'function') await fn();
  } finally {
    hideRouteLoader();
    hideLineLoader();
    navBusy = false;
  }
}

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
  lobbyPanel = panel === 'weapons' ? 'loadout' : (panel || 'home');
  showScreen('menu');
  tryPlayTheme('lobby');
  document.querySelectorAll('.lobby-panel').forEach((el) => {
    el.classList.toggle('on', el.dataset.panel === lobbyPanel);
  });
  document.querySelectorAll('#lobby-rail .rail').forEach((btn) => {
    const railPanel = btn.dataset.panel === 'weapons' ? 'loadout' : btn.dataset.panel;
    btn.classList.toggle('on', railPanel === lobbyPanel);
  });
  document.querySelectorAll('.lobby-top-actions .lobby-icon-btn[data-panel]').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.panel === lobbyPanel);
  });
  const hub = $('screen-menu');
  hub?.classList.toggle('home-mode', lobbyPanel === 'home');
  hub?.classList.toggle('garage-mode', lobbyPanel === 'vehicles');
  hub?.classList.toggle('loadout-mode', lobbyPanel === 'loadout');
  hub?.classList.toggle('character-mode', lobbyPanel === 'character');
  hub?.classList.toggle('play-mode', lobbyPanel === 'play');
  const stage = $('operator-stage');
  if (stage) {
    stage.classList.toggle('dim', !['home', 'character'].includes(lobbyPanel));
    stage.classList.toggle('focus', lobbyPanel === 'character');
  }
  if (lobbyPanel === 'loadout') {
    syncArmoryFocusToEquipped();
    renderLoadout();
  } else {
    lobbyWeapon.stop();
  }
  if (lobbyPanel === 'vehicles') renderGarage();
  else lobbyVehicle.stop();
  if (lobbyPanel === 'character') {
    appearanceDraft = { ...DEFAULT_APPEARANCE, ...(save.appearance || {}) };
    outfitFocus = save.outfit || 'operator';
    renderCharacter();
    lobbyHuman.setAutoSpin?.(true);
    // Character page reuses the same showcase — keep it running and visible.
    lobbyHuman.start();
    lobbyHuman.resize?.();
  }
  if (lobbyPanel === 'missions') renderCampaign();
  if (lobbyPanel === 'operations') renderOperations();
  if (lobbyPanel === 'coop') renderCoop();
  if (lobbyPanel === 'ranked') renderRanked();
  if (lobbyPanel === 'factions') renderFactions();
  if (lobbyPanel === 'store') renderIntel();
  if (lobbyPanel === 'settings') syncSettings();
  if (lobbyPanel === 'play') {
    renderPlay();
    renderMeta();
  }
  applyOperatorLook();
}

function applyOperatorLook(previewOutfit) {
  const vehicle = VEHICLES[save.vehicle] || VEHICLES.phantom;
  const primary = weaponById(save.loadout.primary, 'carbine');
  const secondary = weaponById(save.loadout.secondary, 'pistol');
  const outfit = previewOutfit || OUTFITS[save.outfit] || OUTFITS.operator;
  const colors = previewOutfit
    ? { ...previewOutfit.colors, _id: previewOutfit.id }
    : { ...resolvePlayerLook(), _id: save.outfit || outfit.id };
  const primaryId = primary?.melee ? 'pistol' : (primary?.id || 'carbine');
  const secondaryId = secondary?.melee && secondary.id === 'knife'
    ? 'knife'
    : (secondary?.id || 'pistol');
  const charId = CHARACTER_MODELS[save.characterId]
    ? save.characterId
    : (getDefaultCharacterModel()?.id || 'quaternius-viper');
  if (lobbyHuman.getCharacterId?.() !== charId) {
    lobbyHuman.setCharacter(charId);
  }
  lobbyHuman.setLook(colors, primaryId, secondaryId);
  lobbyHuman.start();
  const tag = $('outfit-tag');
  if (tag) tag.textContent = outfit.name || OUTFITS[save.outfit]?.name || 'OPERATOR';
  const vtag = $('vehicle-tag');
  if (vtag) vtag.textContent = vehicle.name;
}

function miniStats(rows) {
  return rows.map(([name, v]) =>
    `<div class="stat"><span>${name}</span><i><b style="width:${Math.round(Math.min(100, v))}%"></b></i></div>`).join('');
}

function loadoutItemList() {
  if (loadoutCategory === 'primary') {
    return Object.values(WEAPONS).filter((w) => w.category === 'primary' || (w.slot === 'primary' && !w.melee));
  }
  if (loadoutCategory === 'secondary') {
    return Object.values(WEAPONS).filter((w) => w.category === 'secondary' || (w.slot === 'secondary' && !w.melee));
  }
  if (loadoutCategory === 'melee') {
    return Object.values(WEAPONS).filter((w) => w.melee || w.category === 'melee');
  }
  if (loadoutCategory === 'throwable') {
    return Object.values(LETHALS).filter((l) => (l.kind || 'lethal') === 'lethal');
  }
  if (loadoutCategory === 'tactical') {
    return Object.values(LETHALS).filter((l) => l.kind === 'tactical');
  }
  if (loadoutCategory === 'perks') return Object.values(PERKS);
  if (loadoutCategory === 'streaks') return SCORESTREAKS.map((s) => ({ ...s, className: 'Scorestreak', lesson: 'Unlock with eliminations in a match.', unlock: s.unlock }));
  return Object.values(WEAPONS).filter((w) => w.slot === 'primary');
}

function ensureLoadoutDefaults() {
  if (!save.loadout) save.loadout = {};
  if (!save.loadout.melee) save.loadout.melee = 'knife';
  if (!save.loadout.tactical) save.loadout.tactical = 'smoke';
  if (!save.loadout.perk2) save.loadout.perk2 = 'quickhands';
  if (!save.loadout.perk3) save.loadout.perk3 = 'scavenger';
  if (!Number.isFinite(save.loadoutSlot)) save.loadoutSlot = 0;
  if (!save.loadoutCategory) save.loadoutCategory = 'primary';
}

/** Currently equipped id for a loadout category (from save). */
function equippedIdForCategory(category = loadoutCategory) {
  ensureLoadoutDefaults();
  const L = save.loadout;
  if (category === 'primary') return L.primary || 'carbine';
  if (category === 'secondary') return L.secondary || 'pistol';
  if (category === 'melee') return L.melee || 'knife';
  if (category === 'throwable') return L.lethal || 'frag';
  if (category === 'tactical') return L.tactical || 'smoke';
  if (category === 'perks') return L.perk || 'lightweight';
  return null;
}

/** Restore category + highlight to the saved equipped loadout. */
function syncArmoryFocusToEquipped() {
  ensureLoadoutDefaults();
  if (save.loadoutCategory && LOADOUT_CATEGORIES.some((c) => c.id === save.loadoutCategory)) {
    loadoutCategory = save.loadoutCategory;
  }
  const list = loadoutItemList();
  const equipped = equippedIdForCategory(loadoutCategory);
  if (equipped && list.some((i) => i.id === equipped)) {
    armoryFocus = equipped;
  } else if (list.length) {
    armoryFocus = list[0].id;
  }
}

function renderLoadout() {
  ensureLoadoutDefaults();
  const host = $('weapon-armory');
  if (!host) return;

  const cats = $('loadout-cats');
  if (cats) {
    cats.innerHTML = '';
    LOADOUT_CATEGORIES.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'loadout-cat' + (loadoutCategory === c.id ? ' on' : '');
      btn.innerHTML = `<i class="${c.icon}" aria-hidden="true"></i><span>${c.label}</span>`;
      btn.addEventListener('click', () => {
        loadoutCategory = c.id;
        save.loadoutCategory = c.id;
        writeSave(save);
        const list = loadoutItemList();
        const equipped = equippedIdForCategory(c.id);
        if (equipped && list.some((i) => i.id === equipped)) armoryFocus = equipped;
        else if (list.length) armoryFocus = list[0].id;
        renderLoadout();
        audio.ui();
      });
      cats.appendChild(btn);
    });
  }

  const slotHost = $('loadout-slot-btns');
  if (slotHost) {
    slotHost.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(i + 1);
      b.className = save.loadoutSlot === i ? 'on' : '';
      b.addEventListener('click', () => {
        save.loadoutSlot = i;
        writeSave(save);
        renderLoadout();
        audio.ui();
      });
      slotHost.appendChild(b);
    }
    const plus = document.createElement('button');
    plus.type = 'button';
    plus.textContent = '+';
    plus.addEventListener('click', () => {
      const toast = document.createElement('div');
      toast.className = 'lobby-toast';
      toast.textContent = 'EXTRA LOADOUT SLOTS · COMING SOON';
      document.body.appendChild(toast);
      window.setTimeout(() => toast.remove(), 1600);
      audio.ui();
    });
    slotHost.appendChild(plus);
  }

  const list = loadoutItemList();
  const equippedId = equippedIdForCategory(loadoutCategory);
  if (list.length && !list.some((i) => i.id === armoryFocus)) {
    armoryFocus = (equippedId && list.some((i) => i.id === equippedId)) ? equippedId : list[0].id;
  }

  host.innerHTML = '';
  list.forEach((item) => {
    const locked = save.level < (item.unlock || 1);
    const equipped = item.id === equippedId;
    const focused = armoryFocus === item.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'loadout-card'
      + (equipped ? ' on equipped' : '')
      + (focused && !equipped ? ' focus' : '')
      + (locked ? ' locked' : '');
    const kind = item.melee ? 'melee' : item.className === 'Sidearm' ? 'sidearm' : item.className === 'Launcher' ? 'launcher' : '';
    btn.innerHTML = `
      <span class="gun ${kind}" aria-hidden="true"><img class="item-thumb" alt="" decoding="async" /></span>
      <span class="meta">
        <strong>${item.name}</strong>
        <em>${equipped ? 'EQUIPPED' : (item.className || item.kind || 'GEAR').toUpperCase()}</em>
      </span>`;
    const gunImg = btn.querySelector('.item-thumb');
    if (WEAPONS[item.id]) applyThumb(gunImg, getWeaponThumb(item.id, { width: 220, height: 120 }));
    else if (gunImg) gunImg.remove();
    btn.addEventListener('click', () => {
      armoryFocus = item.id;
      if (!locked) equipLoadoutFocus(item);
      renderLoadout();
      audio.ui();
      host.querySelector('.loadout-card.on')
        ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    host.appendChild(btn);
  });

  requestAnimationFrame(() => {
    host.querySelector('.loadout-card.equipped, .loadout-card.on, .loadout-card.focus')
      ?.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
  });

  const focus = list.find((i) => i.id === armoryFocus) || WEAPONS[armoryFocus] || list[0];
  if (!focus) return;

  const isWeapon = !!WEAPONS[focus.id];
  $('weapon-class').textContent = (focus.className || focus.kind || 'GEAR').toUpperCase();
  $('weapon-name').textContent = focus.name;
  $('weapon-blurb').textContent = focus.lesson || focus.blurb || '';
  const lvl = $('weapon-level');
  if (lvl) lvl.textContent = `LEVEL ${focus.levelReq || focus.unlock || 1}`;

  const sil = $('weapon-sil');
  const preview = $('weapon-preview');
  if (sil) {
    sil.className = 'loadout-hero-gun';
    if (focus.melee) sil.classList.add('melee');
    else if (focus.className === 'Sidearm') sil.classList.add('sidearm');
    else if (focus.className === 'Launcher') sil.classList.add('launcher');
    // Prefer live GLB preview for catalogue firearms; keep CSS sil for gear/melee.
    if (isWeapon) {
      sil.classList.add('has-3d');
      preview?.classList.add('has-3d');
      lobbyWeapon.setWeapon(focus.id);
      lobbyWeapon.start();
    } else {
      sil.classList.remove('has-3d');
      preview?.classList.remove('has-3d');
      lobbyWeapon.stop();
    }
  }

  const bars = $('weapon-stats');
  if (bars) {
    if (isWeapon) {
      const w = WEAPONS[focus.id];
      const row = (label, value) => {
        const n = Math.round(Number(value) || 0);
        return `<div class="loadout-stat"><span>${label}</span><b>${n}</b><div class="bar"><i style="width:${Math.max(4, Math.min(100, n))}%"></i></div></div>`;
      };
      bars.innerHTML = [
        row('DAMAGE', w.damageStat ?? (w.damage / 60) * 100),
        row('RANGE', w.rangeStat ?? (w.range / 70) * 100),
        row('ACCURACY', w.accuracyStat ?? Math.max(8, (1 - w.spread / 0.03) * 100)),
        row('FIRE RATE', w.fireRateStat ?? (w.rpm / 920) * 100),
        row('MOBILITY', w.mobilityStat ?? (w.weight || 1) * 75),
      ].join('');
    } else {
      bars.innerHTML = `<div class="loadout-stat"><span>STATUS</span><b>OK</b><div class="bar"><i style="width:70%"></i></div></div>
        <p class="dim" style="margin:8px 0 0;font-family:Barlow,sans-serif;font-size:12px;letter-spacing:0.02em">${focus.blurb || focus.lesson || ''}</p>`;
    }
  }

  const grid = $('attachment-grid');
  if (grid) {
    if (isWeapon && WEAPONS[focus.id].attachments) {
      const att = WEAPONS[focus.id].attachments;
      grid.innerHTML = ATTACHMENT_SLOTS.map((s) => `
        <div class="attach-slot">
          <span>${s.label}</span>
          <strong>${att[s.id] || 'None'}</strong>
        </div>`).join('');
    } else {
      grid.innerHTML = `<div class="attach-slot on"><span>Info</span><strong>${focus.name}</strong></div>`;
    }
  }

  document.querySelectorAll('[data-attach-tab]').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.attachTab === loadoutAttachTab);
  });
  $('attachment-grid')?.classList.toggle('hidden', loadoutAttachTab !== 'attachments');
  $('skins-grid')?.classList.toggle('hidden', loadoutAttachTab !== 'skins');

  const summary = $('loadout-summary-list');
  if (summary) {
    const p = WEAPONS[save.loadout.primary] || WEAPONS.carbine;
    const s = WEAPONS[save.loadout.secondary] || WEAPONS.pistol;
    const m = WEAPONS[save.loadout.melee] || WEAPONS.knife;
    const lethal = LETHALS[save.loadout.lethal] || LETHALS.frag;
    const tac = LETHALS[save.loadout.tactical] || LETHALS.smoke;
    summary.innerHTML = [
      ['Primary', p.name],
      ['Secondary', s.name],
      ['Melee', m.name],
      ['Throwable', lethal.name],
      ['Tactical', tac.name],
    ].map(([label, name]) => `<li><i class="ico"></i><div><span>${label}</span><strong>${name}</strong></div></li>`).join('');
  }

  const perkRow = $('loadout-perk-row');
  if (perkRow) {
    const ids = [save.loadout.perk, save.loadout.perk2, save.loadout.perk3];
    perkRow.innerHTML = ids.map((id) => {
      const perk = PERKS[id];
      const label = (perk?.name || '?').split(' ')[0];
      return `<b title="${perk?.name || ''}">${label.slice(0, 8)}</b>`;
    }).join('');
  }
}

function equipLoadoutFocus(item) {
  ensureLoadoutDefaults();
  if (WEAPONS[item.id]) {
    const w = WEAPONS[item.id];
    if (w.melee || w.category === 'melee') {
      save.loadout.melee = w.id;
      loadoutCategory = 'melee';
      if (save.loadout.secondary === w.id) save.loadout.secondary = 'pistol';
    } else if (w.slot === 'secondary' || w.category === 'secondary') {
      save.loadout.secondary = w.id;
      loadoutCategory = 'secondary';
    } else {
      save.loadout.primary = w.id;
      loadoutCategory = 'primary';
      if (save.loadout.secondary === w.id) save.loadout.secondary = 'pistol';
    }
  } else if (LETHALS[item.id]) {
    if (item.kind === 'tactical') {
      save.loadout.tactical = item.id;
      loadoutCategory = 'tactical';
    } else {
      save.loadout.lethal = item.id;
      loadoutCategory = 'throwable';
    }
  } else if (PERKS[item.id]) {
    // Cycle perk into first empty / replace primary perk focus
    if (loadoutCategory === 'perks') {
      if (save.loadout.perk !== item.id && save.loadout.perk2 !== item.id && save.loadout.perk3 !== item.id) {
        save.loadout.perk3 = save.loadout.perk2;
        save.loadout.perk2 = save.loadout.perk;
      }
      save.loadout.perk = item.id;
    } else {
      save.loadout.perk = item.id;
    }
    loadoutCategory = 'perks';
  }
  armoryFocus = item.id;
  save.loadoutCategory = loadoutCategory;
  normalizeLoadout();
  writeSave(save);
  applyOperatorLook();
}

function garageList() {
  const all = Object.values(VEHICLES);
  if (vehicleCategory === 'all') return all;
  return all.filter((v) => v.category === vehicleCategory);
}

function renderGarage() {
  const host = $('vehicle-list');
  if (!host) return;
  vehicleFocus = VEHICLES[vehicleFocus] ? vehicleFocus : save.vehicle;

  const cats = $('garage-cats');
  if (cats) {
    const counts = Object.fromEntries(VEHICLE_CATEGORIES.map((c) => [c.id, 0]));
    counts.all = Object.keys(VEHICLES).length;
    Object.values(VEHICLES).forEach((v) => {
      if (counts[v.category] != null) counts[v.category] += 1;
    });
    cats.innerHTML = '';
    VEHICLE_CATEGORIES.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-cat' + (vehicleCategory === c.id ? ' on' : '');
      btn.innerHTML = `<i class="${c.icon === 'wheel' ? 'wheel' : ''}" aria-hidden="true"></i><span>${c.label}</span><b>${counts[c.id] || 0}</b>`;
      btn.addEventListener('click', () => {
        vehicleCategory = c.id;
        const list = garageList();
        if (list.length && !list.some((v) => v.id === vehicleFocus)) vehicleFocus = list[0].id;
        renderGarage();
        audio.ui();
      });
      cats.appendChild(btn);
    });
  }

  const list = garageList();
  if (list.length && !list.some((v) => v.id === vehicleFocus)) vehicleFocus = list[0].id;

  host.innerHTML = '';
  list.forEach((v) => {
    const isLocked = save.level < v.unlock;
    const owned = !isLocked;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'garage-card' + (vehicleFocus === v.id ? ' on' : '') + (isLocked ? ' locked' : '');
    btn.style.setProperty('--card', v.color);
    btn.style.setProperty('--card-accent', v.accent);
    btn.innerHTML = `
      <span class="tag">${isLocked ? 'LOCKED' : owned ? 'OWNED' : ''}</span>
      <span class="thumb" aria-hidden="true"><img class="item-thumb" alt="" decoding="async" /></span>
      <span class="meta">
        <strong>${v.name}</strong>
        <span class="grade">${v.grade || 'B'} CLASS</span>
      </span>`;
    applyThumb(btn.querySelector('.item-thumb'), getVehicleThumb(v, { width: 240, height: 130 }));
    btn.addEventListener('click', () => {
      vehicleFocus = v.id;
      if (!isLocked) {
        save.vehicle = v.id;
        writeSave(save);
        applyOperatorLook();
      }
      renderGarage();
      audio.ui();
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    host.appendChild(btn);
  });

  const v = VEHICLES[vehicleFocus];
  if (!v) return;
  const locked = save.level < v.unlock;
  const preview = $('vehicle-preview');
  if (preview) {
    preview.style.setProperty('--car', v.color);
    preview.style.setProperty('--car-accent', v.accent);
    preview.dataset.class = v.className;
    preview.dataset.kind = v.category === 'motorcycle' || v.category === 'helicopter' ? v.category : 'car';
    preview.classList.add('has-3d');
  }
  lobbyVehicle.setVehicle({
    id: v.id,
    color: v.color,
    preferGltf: v.category !== 'helicopter' && v.category !== 'motorcycle',
  });
  lobbyVehicle.start();
  const page = document.querySelector('.garage-page');
  if (page) {
    page.style.setProperty('--car', v.color);
    page.style.setProperty('--car-accent', v.accent);
  }
  $('vehicle-class').textContent = (v.className || '').toUpperCase();
  $('vehicle-name').textContent = v.name;
  const tagline = $('vehicle-tagline');
  if (tagline) tagline.textContent = v.tagline || '';
  const model = $('vehicle-model');
  if (model) {
    const bits = v.name.split(' ');
    model.textContent = bits.length > 1 ? bits.slice(1).join(' ') : v.grade || 'GT';
  }
  const grade = $('vehicle-grade');
  if (grade) grade.textContent = `${v.grade || 'B'} CLASS`;
  $('vehicle-blurb').textContent = v.blurb;

  const stat = (label, value) => {
    const n = Number(value) || 0;
    const pct = Math.max(4, Math.min(100, (n / 10) * 100));
    return `<div class="garage-stat"><span>${label}</span><b>${n.toFixed(1)}</b><div class="bar"><i style="width:${pct}%"></i></div></div>`;
  };
  $('vehicle-stats').innerHTML = [
    stat('SPEED', v.speedStat ?? v.speed / 10),
    stat('ACCELERATION', v.accelStat ?? (v.accel || v.speed) / 10),
    stat('HANDLING', v.handlingStat ?? v.handling / 10),
    stat('BRAKING', v.brakingStat ?? (v.braking || v.handling) / 10),
    stat('DURABILITY', v.durabilityStat ?? v.armor / 10),
  ].join('');

  const feats = $('vehicle-features');
  if (feats) {
    feats.innerHTML = [
      v.seats || '2 Seater',
      v.engine || 'Performance Engine',
      v.topSpeed ? `Top Speed: ${v.topSpeed}` : '',
    ].filter(Boolean).map((t) => `<li>${t}</li>`).join('');
  }

  const drive = document.querySelector('.garage-drive');
  if (drive) {
    drive.disabled = locked;
    drive.innerHTML = locked
      ? `LOCKED · LV ${v.unlock}`
      : '<i class="drive-wheel" aria-hidden="true"></i> DRIVE';
  }
}

function fmtPlayTime(mins) {
  const m = Math.max(0, Math.round(mins || 0));
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function previewAppearance() {
  const outfit = OUTFITS[outfitFocus] || OUTFITS[save.outfit] || OUTFITS.operator;
  const draft = appearanceDraft || save.appearance || DEFAULT_APPEARANCE;
  const face = CHARACTER_PARTS.face.find((f) => f.id === draft.face);
  const pants = CHARACTER_PARTS.pants.find((p) => p.id === draft.pants);
  const top = CHARACTER_PARTS.top.find((t) => t.id === draft.top);
  const footwear = CHARACTER_PARTS.footwear.find((f) => f.id === draft.footwear);
  const hair = CHARACTER_PARTS.hair.find((h) => h.id === draft.hair);
  const accessory = CHARACTER_PARTS.accessory.find((a) => a.id === draft.accessory);
  const linked = top?.outfit && OUTFITS[top.outfit] ? OUTFITS[top.outfit] : outfit;
  const colors = {
    ...linked.colors,
    _id: linked.id,
    skin: face?.swatch || linked.colors.skin,
    pants: pants?.swatch || linked.colors.pants,
    torso: linked.colors.torso,
    vest: top?.swatch || linked.colors.vest,
    shoes: footwear?.swatch || linked.colors.shoes || '#121212',
    hair: hair?.swatch || linked.colors.hair,
    accent: accessory?.swatch || linked.colors.accent,
  };
  applyOperatorLook({ ...linked, colors });
}

function renderCharacter() {
  if (!appearanceDraft) appearanceDraft = { ...DEFAULT_APPEARANCE, ...(save.appearance || {}) };
  const name = save.callsign || 'OPERATOR';
  const kills = Number(save.elims || 0);
  const deaths = Number(save.deaths || 0);
  const kd = deaths > 0 ? (kills / deaths) : kills;
  const playMins = Number(save.playMinutes) || Math.max(12, (save.matches || 0) * 18 + kills * 2);

  if ($('char-level')) $('char-level').textContent = String(save.level || 1);
  if ($('char-name')) $('char-name').textContent = name;
  if ($('char-kills')) $('char-kills').textContent = kills.toLocaleString();
  if ($('char-deaths')) $('char-deaths').textContent = deaths.toLocaleString();
  if ($('char-kd')) $('char-kd').textContent = kd.toFixed(2);
  if ($('char-time')) $('char-time').textContent = fmtPlayTime(playMins);

  const fac = $('char-factions');
  if (fac) {
    fac.innerHTML = FACTIONS.map((f) => `
      <li>
        <div class="rep-top"><span>${f.name}</span><b class="${f.tone}">${f.status}</b></div>
        <div class="rep-bar"><i class="${f.tone}" style="width:${f.value}%"></i></div>
      </li>`).join('');
  }

  const primary = WEAPONS[save.loadout?.primary] || WEAPONS.carbine;
  const secondary = WEAPONS[save.loadout?.secondary] || WEAPONS.pistol;
  const melee = WEAPONS[save.loadout?.melee] || WEAPONS.knife;
  const lethal = LETHALS[save.loadout?.lethal] || LETHALS.frag;
  const slots = $('char-loadout-slots');
  if (slots) {
    slots.innerHTML = [
      ['Primary', primary.name],
      ['Secondary', secondary.name],
      ['Melee', melee.name],
      ['Throwable', lethal.name],
    ].map(([label, n]) => `<div class="slot"><i></i><span>${label}</span><strong>${n}</strong></div>`).join('');
  }

  const vehicle = VEHICLES[save.vehicle] || VEHICLES.phantom;
  if ($('char-vehicle-name')) $('char-vehicle-name').textContent = vehicle.name;
  const thumb = $('char-vehicle-thumb');
  if (thumb) {
    thumb.style.setProperty('--car', vehicle.color);
    thumb.style.setProperty('--car-accent', vehicle.accent);
    thumb.classList.add('has-photo');
    let vImg = thumb.querySelector('img.item-thumb');
    if (!vImg) {
      vImg = document.createElement('img');
      vImg.className = 'item-thumb';
      vImg.alt = '';
      vImg.decoding = 'async';
      thumb.appendChild(vImg);
    }
    applyThumb(vImg, getVehicleThumb(vehicle, { width: 220, height: 120 }));
  }

  document.querySelectorAll('#char-right-tabs [data-char-tab]').forEach((btn) => {
    btn.classList.toggle('on', btn.dataset.charTab === characterTab);
  });

  const body = $('char-custom-body');
  if (!body) return;
  body.innerHTML = '';

  if (characterTab === 'appearance' || characterTab === 'gear') {
    if (characterTab === 'appearance') {
      const modelRow = document.createElement('div');
      modelRow.className = 'char-row';
      modelRow.innerHTML = `<h4>OPERATOR MODEL</h4><div class="char-thumbs" style="flex-wrap:wrap;gap:8px"></div>`;
      const modelThumbs = modelRow.querySelector('.char-thumbs');
      Object.values(CHARACTER_MODELS).forEach((c) => {
        if (c.id === 'cesium-man') return; // legacy sample — keep in catalogue, hide from default UI
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'char-thumb has-photo' + (save.characterId === c.id ? ' on' : '');
        b.title = c.label;
        b.style.minWidth = '72px';
        b.innerHTML = `
          <img class="item-thumb" alt="" decoding="async" />
          <span class="char-thumb-label">${c.label}</span>`;
        applyThumb(b.querySelector('.item-thumb'), getCharacterThumb(c.id, { width: 120, height: 150 }));
        b.addEventListener('click', () => {
          save.characterId = c.id;
          writeSave(save);
          lobbyHuman.setCharacter(c.id);
          applyOperatorLook();
          renderCharacter();
          audio.ui();
        });
        modelThumbs.appendChild(b);
      });
      body.appendChild(modelRow);
    }
    const keys = characterTab === 'gear'
      ? [['accessory', 'ACCESSORIES'], ['footwear', 'FOOTWEAR']]
      : [
        ['face', 'FACE'],
        ['hair', 'HAIR / HEADWEAR'],
        ['top', 'TOP'],
        ['pants', 'PANTS'],
        ['footwear', 'FOOTWEAR'],
        ['accessory', 'ACCESSORIES'],
      ];
    keys.forEach(([key, label]) => {
      const row = document.createElement('div');
      row.className = 'char-row';
      const parts = CHARACTER_PARTS[key] || [];
      row.innerHTML = `<h4>${label}</h4><div class="char-row-scroll"><div class="char-thumbs"></div><button type="button" class="char-row-next" aria-label="More">›</button></div>`;
      const thumbs = row.querySelector('.char-thumbs');
      parts.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'char-thumb' + (appearanceDraft[key] === p.id ? ' on' : '');
        b.title = p.name;
        b.innerHTML = `<i style="background:${p.swatch}"></i>`;
        b.addEventListener('click', () => {
          appearanceDraft[key] = p.id;
          if (p.outfit && OUTFITS[p.outfit]) outfitFocus = p.outfit;
          persistCharacter(true);
          renderCharacter();
          previewAppearance();
          audio.ui();
        });
        thumbs.appendChild(b);
      });
      row.querySelector('.char-row-next').addEventListener('click', () => {
        thumbs.scrollBy({ left: 120, behavior: 'smooth' });
      });
      body.appendChild(row);
    });
  } else if (characterTab === 'outfit') {
    const row = document.createElement('div');
    row.className = 'char-row';
    row.innerHTML = `<h4>OUTFIT PRESETS</h4><div class="char-thumbs" style="flex-wrap:wrap"></div>`;
    const thumbs = row.querySelector('.char-thumbs');
    Object.values(OUTFITS).forEach((o) => {
      const locked = save.level < o.unlock;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'char-thumb' + (outfitFocus === o.id ? ' on' : '');
      b.disabled = locked;
      b.title = locked ? `Unlocks Lv ${o.unlock}` : o.name;
      b.innerHTML = `<i style="background:${o.colors.torso}"></i>`;
      b.addEventListener('click', () => {
        outfitFocus = o.id;
        const top = CHARACTER_PARTS.top.find((t) => t.outfit === o.id);
        if (top) appearanceDraft.top = top.id;
        persistCharacter(true);
        renderCharacter();
        previewAppearance();
        audio.ui();
      });
      thumbs.appendChild(b);
    });
    body.appendChild(row);
    const host = $('outfit-list');
    if (host) host.innerHTML = '';
    const o = OUTFITS[outfitFocus];
    if (o) {
      if ($('outfit-name')) $('outfit-name').textContent = o.name;
      if ($('outfit-blurb')) $('outfit-blurb').textContent = o.blurb;
    }
  } else if (characterTab === 'loadout') {
    body.innerHTML = `
      <div class="char-row">
        <h4>QUICK JUMP</h4>
        <p class="dim" style="font-family:Barlow,sans-serif;font-size:13px;line-height:1.4;margin:0 0 10px">Edit weapons, attachments, and perks in the full Loadout bay.</p>
        <button type="button" class="char-save" data-act="lobby-panel" data-panel="loadout" style="width:100%">OPEN LOADOUT</button>
      </div>`;
  }

  previewAppearance();
}

function renderOutfits() {
  renderCharacter();
}

function showMatch() {
  lobbyHuman.stop();
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
}

function unlockedWeapons() {
  return Object.values(WEAPONS).filter((w) => save.level >= w.unlock);
}

function weaponById(id, fallback = 'carbine') {
  const w = WEAPONS[id];
  if (w && save.level >= w.unlock) return w;
  return WEAPONS[fallback] || unlockedWeapons()[0] || WEAPONS.carbine;
}

function normalizeLoadout() {
  ensureLoadoutDefaults();
  if (!LETHALS[save.loadout.lethal]) save.loadout.lethal = 'frag';
  if (!LETHALS[save.loadout.tactical]) save.loadout.tactical = 'smoke';
  save.loadout.bombs = 3;
  let primary = weaponById(save.loadout.primary, 'carbine');
  if (primary.melee) primary = WEAPONS.carbine;
  let secondary = weaponById(save.loadout.secondary, 'pistol');
  if (secondary.melee) secondary = WEAPONS.pistol;
  if (secondary.id === primary.id) secondary = WEAPONS.pistol;
  if (!WEAPONS[save.loadout.melee]) save.loadout.melee = 'knife';
  save.loadout.primary = primary.id;
  save.loadout.secondary = secondary.id;
  return { primary, secondary };
}

function classLabel() {
  const { primary, secondary } = normalizeLoadout();
  const perk = PERKS[save.loadout.perk] || PERKS.lightweight;
  return `${primary.name}  +  ${secondary.name}  ·  3 BOMBS  ·  ${perk.name}`;
}

function fillWeaponSelect(select, items, current) {
  if (!select) return;
  select.innerHTML = '';
  items.forEach((w) => {
    const opt = document.createElement('option');
    opt.value = w.id;
    opt.textContent = `${w.name} · ${w.className}`;
    if (w.id === current) opt.selected = true;
    select.appendChild(opt);
  });
}

function syncBriefLoadout() {
  normalizeLoadout();
  const primaryChoices = unlockedWeapons().filter((w) => !w.melee);
  const secondaryChoices = unlockedWeapons().filter((w) => w.id !== save.loadout.primary);
  fillWeaponSelect($('brief-primary'), primaryChoices, save.loadout.primary);
  fillWeaponSelect($('brief-secondary'), secondaryChoices, save.loadout.secondary);
  $('brief-loadout').textContent = classLabel();
}

function readBriefLoadout() {
  const pSel = $('brief-primary');
  const sSel = $('brief-secondary');
  if (pSel?.value) save.loadout.primary = pSel.value;
  if (sSel?.value) save.loadout.secondary = sSel.value;
  normalizeLoadout();
  writeSave(save);
}

function renderMeta() {
  const need = xpToAdvance(save.level);
  const name = save.callsign || 'OPERATOR';
  const xpLabel = `${Number(save.xpBank || 0).toLocaleString()} / ${need.toLocaleString()} XP`;
  const xpPct = Math.min(100, (save.xpBank / need) * 100);
  $('rank-name').textContent = rankFor(save.level);
  $('rank-level').textContent = `Lv. ${save.level}`;
  $('xp-fill').style.width = `${xpPct}%`;
  $('xp-label').textContent = xpLabel;
  $('class-line').textContent = classLabel();
  const acc = save.shots ? Math.round((save.hits / save.shots) * 100) : 0;
  if ($('record-line')) {
    $('record-line').textContent = save.matches
      ? `${save.wins} WINS · ${save.elims} ELIMS · ${acc}% ACC`
      : 'No matches on the record yet';
  }
  const profile = $('profile-name');
  if (profile) profile.textContent = name;
  const avatar = $('avatar-mark');
  if (avatar) avatar.textContent = name.slice(0, 1).toUpperCase();
  const cp = $('cp-val');
  if (cp) cp.innerHTML = `<i class="gem"></i>${Number(save.cp || 0).toLocaleString()}`;
  const cash = $('cash-val');
  if (cash) cash.innerHTML = `<i class="coin"></i>$ ${Number(save.cash || 0).toLocaleString()}`;
  if ($('top-wins')) $('top-wins').textContent = String(save.wins || 0);
  if ($('top-elims')) $('top-elims').textContent = String(save.elims || 0);
  if ($('top-acc')) $('top-acc').textContent = `${acc}%`;
  if ($('top-mmr')) $('top-mmr').textContent = String(Number.isFinite(save.mmr) ? save.mmr : RANKED.baseMmr);
  const lobbyXpLabel = $('lobby-xp-label');
  if (lobbyXpLabel) lobbyXpLabel.textContent = xpLabel;
  const lobbyXpFill = $('lobby-xp-fill');
  if (lobbyXpFill) lobbyXpFill.style.width = `${xpPct}%`;
  const notifDot = $('notif-dot');
  if (notifDot) notifDot.classList.toggle('on', !(save.notifSeen));
  const hudName = $('hud-name');
  if (hudName) hudName.textContent = name;
  const hudLevel = $('hud-level');
  if (hudLevel) hudLevel.textContent = `Lv. ${save.level}`;
  const hudXp = $('hud-xp-label');
  if (hudXp) hudXp.textContent = xpLabel;
  const hudXpFill = $('hud-xp-fill');
  if (hudXpFill) hudXpFill.style.width = `${xpPct}%`;
  const hudAvatar = $('hud-avatar');
  if (hudAvatar) hudAvatar.textContent = name.slice(0, 1).toUpperCase();
  const hudCash = $('hud-cash');
  if (hudCash) hudCash.innerHTML = `<i class="coin"></i>$ ${Number(save.cash || 0).toLocaleString()}`;
  const hudCp = $('hud-cp');
  if (hudCp) hudCp.innerHTML = `<i class="gem"></i>${Number(save.cp || 0).toLocaleString()}`;
  const deployRank = $('deploy-rank');
  if (deployRank) {
    const mmr = Number.isFinite(save.mmr) ? save.mmr : RANKED.baseMmr;
    deployRank.textContent = selectedMode === 'ranked'
      ? `LOCAL MMR ${mmr}`
      : `${rankFor(save.level)} · LV ${save.level}`;
  }
  const deployClass = $('deploy-class');
  if (deployClass) {
    const primary = WEAPONS[save.loadout?.primary] || WEAPONS.carbine;
    deployClass.textContent = `${primary.name} LOADOUT`;
  }
  applyOperatorLook();
}

function enterLobbyNow(callsign) {
  save.callsign = (callsign || 'OPERATOR').trim().slice(0, 18) || 'OPERATOR';
  save.loggedIn = true;
  if (!save.cp) save.cp = 12450;
  if (!save.cash) save.cash = 48320;
  if (!Number.isFinite(save.mmr)) save.mmr = RANKED.baseMmr;
  if (!save.outfit) save.outfit = 'operator';
  if (!save.characterId || !CHARACTER_MODELS[save.characterId]) {
    save.characterId = getDefaultCharacterModel()?.id || 'quaternius-viper';
  }
  if (!save.vehicle) save.vehicle = 'phantom';
  if (!save.appearance) save.appearance = { ...DEFAULT_APPEARANCE };
  ensureLoadoutDefaults();
  normalizeLoadout();
  writeSave(save);
  // Start render + placeholder before panel paint so the canvas is never blank.
  lobbyHuman.start();
  openLobbyPanel('home');
  renderMeta();
  audio.unlock();
  syncTheme();
}

async function enterLobby(callsign) {
  await withLineLoad('ENTERING LOBBY', 2400, () => enterLobbyNow(callsign));
}

function routeToPanel(panel, label = 'ROUTING') {
  const next = panel || 'home';
  const onMenu = !$('screen-menu')?.classList.contains('hidden');
  if (onMenu && next === lobbyPanel) {
    openLobbyPanel(next);
    renderMeta();
    return;
  }
  withRouteLoad(label, 1600, () => {
    openLobbyPanel(next);
    renderMeta();
  });
}

function showSplashAuth(mode = 'signin') {
  audio.unlock();
  tryPlayTheme('splash-auth');
  const form = $('login-form');
  const cta = $('splash-cta');
  form.classList.remove('hidden');
  cta.classList.add('hidden');
  const signup = mode === 'signup';
  $('auth-kicker').textContent = signup ? 'Create account' : 'Sign in';
  $('auth-title').textContent = signup ? 'NEW OPERATOR' : 'OPERATOR ACCESS';
  $('auth-submit').textContent = signup ? 'Create & enter' : 'Sign in';
  if (save.callsign) $('login-name').value = save.callsign;
  $('login-name').focus();
}

function hideSplashAuth() {
  $('login-form').classList.add('hidden');
  $('splash-cta').classList.remove('hidden');
}

function renderSplash() {
  showScreen('boot');
  hideSplashAuth();
  const returning = !!(save.loggedIn && save.callsign);
  const contBtn = $('splash-continue-btn');
  const resumeBtn = $('splash-returning');
  contBtn.classList.remove('hidden');
  contBtn.textContent = 'PRESS ANY KEY TO CONTINUE';
  if (returning) {
    resumeBtn.classList.remove('hidden');
    $('splash-user').textContent = save.callsign.toUpperCase();
  } else {
    resumeBtn.classList.add('hidden');
  }
  if (save.callsign) $('login-name').value = save.callsign;
  themeWanted = true;
  try { theme.load(); } catch { /* ignore */ }
  tryPlayTheme('boot');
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
    if (!host) return;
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
        if (key === 'primary' && save.loadout.secondary === item.id) {
          save.loadout.secondary = item.id === 'pistol' ? 'knife' : 'pistol';
        }
        if (key === 'lethal' && item.kind === 'tactical') {
          save.loadout.tactical = item.id;
        }
        normalizeLoadout();
        writeSave(save);
        renderBarracks(item.id);
        renderMeta();
        applyOperatorLook();
        audio.ui();
      });
      host.appendChild(btn);
    });
  };
  normalizeLoadout();
  const primaryChoices = unlockedWeapons().filter((w) => !w.melee);
  const secondaryChoices = unlockedWeapons().filter((w) => w.id !== save.loadout.primary);
  const lethalChoices = Object.values(LETHALS).filter((l) => (l.kind || 'lethal') === 'lethal');
  fill($('primary-list'), primaryChoices, 'primary', save.loadout.primary);
  fill($('secondary-list'), secondaryChoices, 'secondary', save.loadout.secondary);
  fill($('perk-list'), Object.values(PERKS), 'perk', save.loadout.perk);
  fill($('lethal-list'), lethalChoices, 'lethal', save.loadout.lethal);
  const focus = WEAPONS[focusId] || PERKS[focusId] || LETHALS[focusId] || WEAPONS[save.loadout.primary];
  $('pick-lesson').textContent = focus.lesson || focus.blurb || '';
  if (focus.damage) statBars(focus);
  else $('stat-bars').innerHTML = '';
}

function renderCampaign() {
  campaignProgress = Math.max(1, Number(save.campaignChapter) || 1);
  if ($('campaign-tagline')) $('campaign-tagline').textContent = CAMPAIGN_TITLE;
  if ($('campaign-blurb')) $('campaign-blurb').textContent = CAMPAIGN_TAGLINE;
  const chapters = $('campaign-list');
  if (chapters) {
    chapters.innerHTML = '';
    CAMPAIGN_CHAPTERS.forEach((ch) => {
      const open = chapterUnlocked(ch, campaignProgress);
      const done = !!(save.campaignDone?.[ch.id]);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card' + (done ? ' on' : '') + (!open ? ' locked' : '');
      btn.disabled = !open || ch.status === 'planned';
      const status = ch.status === 'playable' ? '' : ch.status === 'scaffold' ? ' · SCAFFOLD' : ' · PLANNED';
      btn.innerHTML = `<span>CH.${ch.chapter}${done ? ' · COMPLETE' : status}</span><strong>${ch.title}</strong><em>${open ? `${ch.story} — ${ch.gameplay}` : 'Complete the previous chapter to unlock.'}</em>`;
      btn.addEventListener('click', () => {
        if (!open || ch.status === 'planned') {
          const toast = document.createElement('div');
          toast.className = 'lobby-toast';
          toast.textContent = ch.status === 'planned' ? 'Chapter planned for later builds.' : 'Chapter locked.';
          document.body.appendChild(toast);
          window.setTimeout(() => toast.remove(), 1600);
          return;
        }
        audio.ui();
        // Ch.1 maps to existing contact drill until full story missions ship.
        const drill = MISSIONS[0];
        withLineLoad('LOADING CHAPTER', 2200, () => {
          pendingMission = {
            ...drill,
            id: ch.id,
            name: ch.title,
            briefing: `${ch.story} ${ch.gameplay}`,
            lesson: ch.lesson || drill.lesson,
            index: String(ch.chapter).padStart(2, '0'),
          };
          pendingMode = 'campaign';
          $('m-index').textContent = `CHAPTER ${ch.chapter}`;
          $('m-name').textContent = ch.title;
          $('m-body').textContent = pendingMission.briefing;
          $('m-lesson').textContent = pendingMission.lesson;
          showScreen('mbrief');
        });
      });
      chapters.appendChild(btn);
    });
  }
  const host = $('mission-list');
  if (!host) return;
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
      audio.ui();
      withLineLoad('LOADING MISSION', 2200, () => {
        pendingMission = mission;
        pendingMode = 'campaign';
        $('m-index').textContent = `MISSION ${mission.index}`;
        $('m-name').textContent = mission.name;
        $('m-body').textContent = mission.briefing;
        $('m-lesson').textContent = mission.lesson;
        showScreen('mbrief');
      });
    });
    host.appendChild(btn);
  });
}

function renderOperations() {
  const host = $('operations-list');
  if (!host) return;
  host.innerHTML = '';
  OPERATIONS.forEach((op) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card' + (op.status === 'playable' ? ' on' : '');
    btn.disabled = op.status === 'planned';
    const district = DISTRICTS.find((d) => d.id === op.district);
    btn.innerHTML = `<span>${op.status.toUpperCase()}${district ? ` · ${district.name}` : ''}</span><strong>${op.name}</strong><em>${op.gameplay}</em>`;
    btn.addEventListener('click', () => {
      if (op.status === 'planned') return;
      audio.ui();
      if (op.status !== 'playable') {
        const toast = document.createElement('div');
        toast.className = 'lobby-toast';
        toast.textContent = `${op.name} is scaffolded — playable loop coming. Deploying Old Quarter.`;
        document.body.appendChild(toast);
        window.setTimeout(() => toast.remove(), 2000);
      }
      pendingOperation = op.id;
      engine.queueOperation(op.status === 'playable' ? op.id : null);
      pendingMode = 'streets';
      pendingMission = null;
      briefBack = 'operations';
      openBrief('streets');
    });
    host.appendChild(btn);
  });
}

function renderCoop() {
  /* static panel — deploy via coop-go */
}

function renderRanked() {
  if ($('ranked-mmr-line')) {
    $('ranked-mmr-line').textContent = `MMR · ${save.mmr || RANKED.baseMmr} · ${save.rankedWins || 0}W / ${save.rankedMatches || 0} matches`;
  }
  const host = $('ranked-mode-list');
  if (!host) return;
  host.innerHTML = RANKED_MODES.map((id) => {
    const title = MODE_TITLES[id] || id;
    return `<article class="card on"><span>RANKED RULES</span><strong>${title}</strong><em>${MODE_BLURBS[id] || ''}</em></article>`;
  }).join('');
}

function renderFactions() {
  const host = $('factions-list');
  if (!host) return;
  const list = Array.isArray(FACTIONS) ? FACTIONS : Object.values(FACTIONS || {});
  host.innerHTML = list.map((f) => {
    const name = f.name || f.id || 'Faction';
    const blurb = f.status ? `Standing: ${f.status}` : 'Influence shaping Meridian Metro.';
    return `<article class="card"><span>FACTION</span><strong>${name}</strong><em>${blurb}</em></article>`;
  }).join('') || '<p class="dim">Military, police, cartels, and independents — reputation hooks live in Character.</p>';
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

function openBriefNow(mode) {
  pendingMode = mode;
  pendingMission = null;
  if (mode !== 'streets') briefBack = mode === 'range' ? briefBack : 'deploy';
  $('brief-kicker').textContent = mode === 'streets' ? 'UNDERWORLD' : mode === 'range' ? 'ZEROING BAY' : 'DISTRICT YARD';
  $('brief-title').textContent = MODE_TITLES[mode] || mode.toUpperCase();
  $('brief-body').textContent = mode === 'streets'
    ? 'Open world for 30 minutes. If you die, you respawn and keep playing. When the phone rings, accept to open a mission briefing. Accept the mission to activate objectives and markers. Finish the job, collect rewards, then keep exploring. F jacks a braking car; Space handbrakes.'
    : (MODE_LESSONS[mode] || MODE_BLURBS[mode] || '');
  syncBriefLoadout();
  $('brief-go').textContent = mode === 'streets' ? 'Hit the streets' : 'Deploy';
  showScreen('brief');
}

async function openBrief(mode, withLoad = true) {
  if (!withLoad || navBusy) {
    openBriefNow(mode);
    return;
  }
  await withLineLoad('LOADING', 2000, () => openBriefNow(mode));
}

function resolveDeployMode() {
  if (selectedMode === 'quick') return pickQuickMode();
  const resolved = resolvePlayMode(selectedMode);
  if (!resolved) return pickQuickMode();
  return resolved;
}

function setPlaySearching(on) {
  playSearching = !!on;
  const box = $('play-search-box');
  if (!box) return;
  box.classList.toggle('idle', !playSearching);
  box.classList.toggle('searching', playSearching);
}

function updatePlaySearchTimer() {
  const el = $('play-search-timer');
  if (!el || !playSearching) return;
  const sec = Math.max(0, Math.floor((Date.now() - playSearchStarted) / 1000));
  el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function renderPlay() {
  const modeDef = PLAY_MODES.find((m) => m.id === selectedMode) || PLAY_MODES[0];
  // Only playable maps are selectable for match start.
  if (getMap(selectedMap)?.status !== 'playable') {
    const fallback = PLAY_MAPS.find((m) => m.status === 'playable');
    if (fallback) selectedMap = fallback.id;
  }
  const mapDef = getMap(selectedMap);

  const list = $('play-mode-list');
  if (list) {
    list.innerHTML = '';
    PLAY_MODES.forEach((m) => {
      const lockedLevel = m.lockedLevel && save.level < m.lockedLevel;
      const planned = m.status === 'planned' || m.locked;
      const locked = lockedLevel || planned;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'play-mode' + (selectedMode === m.id ? ' on' : '') + (locked ? ' locked' : '');
      btn.dataset.mode = m.id;
      const statusNote = m.status === 'scaffold' ? ' · SCAFFOLD' : m.status === 'planned' ? ' · SOON' : '';
      btn.innerHTML = `<i class="${m.icon}" aria-hidden="true"></i><div><strong>${m.title}${statusNote}</strong><em>${m.blurb}</em></div>`;
      btn.addEventListener('click', () => {
        if (lockedLevel) {
          const toast = document.createElement('div');
          toast.className = 'lobby-toast';
          toast.textContent = `RANKED · REACH LEVEL ${m.lockedLevel}`;
          document.body.appendChild(toast);
          window.setTimeout(() => toast.remove(), 1600);
          audio.ui();
          return;
        }
        if (planned) {
          const toast = document.createElement('div');
          toast.className = 'lobby-toast';
          toast.textContent = `${m.title} is planned — not playable yet.`;
          document.body.appendChild(toast);
          window.setTimeout(() => toast.remove(), 1600);
          audio.ui();
          return;
        }
        selectedMode = m.id;
        renderPlay();
        renderMeta();
        audio.ui();
      });
      list.appendChild(btn);
    });
  }

  if ($('play-hero-title')) $('play-hero-title').textContent = modeDef.title;
  if ($('play-hero-blurb')) {
    $('play-hero-blurb').textContent = modeDef.id === 'quick'
      ? 'Jump into a match. No waiting.'
      : (MODE_BLURBS[modeDef.playAs || modeDef.id] || modeDef.blurb);
  }
  if ($('play-hero-tags')) {
    $('play-hero-tags').innerHTML = (modeDef.tags || []).map((t) => `<span>${t}</span>`).join('');
  }
  const hero = $('play-hero');
  if (hero) hero.dataset.mode = modeDef.id;

  const popular = $('play-popular');
  if (popular) {
    popular.innerHTML = '';
    POPULAR_MODES.forEach((id) => {
      const m = PLAY_MODES.find((x) => x.id === id);
      if (!m) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'play-pop-card' + (selectedMode === id ? ' on' : '');
      btn.dataset.mode = id;
      btn.innerHTML = `
        <div class="art" data-mode="${id}" aria-hidden="true">
          <span class="scene"></span>
          <span class="glyph glyph-${m.icon || id}"></span>
        </div>
        <div class="meta"><strong>${m.title}</strong><em>${(m.tags && m.tags[0]) || '6v6'}</em></div>`;
      btn.addEventListener('click', () => {
        selectedMode = id;
        renderPlay();
        renderMeta();
        audio.ui();
      });
      popular.appendChild(btn);
    });
  }

  const maps = $('play-maps');
  if (maps) {
    maps.innerHTML = '';
    PLAY_MAPS.forEach((m) => {
      // Only fully playable maps are selectable (scaffold/planned = coming soon).
      const locked = m.status !== 'playable';
      const statusTag = m.status === 'playable'
        ? ''
        : m.status === 'scaffold'
          ? '<span class="tag soft">COMING SOON</span>'
          : '<span class="tag soft">PLANNED</span>';
      const preview = m.preview || `maps/${m.id}.svg`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'play-map-card' + (selectedMap === m.id ? ' on' : '') + (locked ? ' locked' : '');
      btn.dataset.map = m.id;
      btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
      btn.innerHTML = `
        ${selectedMap === m.id && !locked ? '<span class="tag">SELECTED</span>' : ''}
        ${statusTag}
        <div class="art" data-tone="${m.tone}" data-map="${m.id}" aria-hidden="true">
          <img class="map-preview" src="${preview}" alt="" loading="lazy" width="640" height="360" />
          <span class="scene"></span>
        </div>
        <div class="meta"><strong>${m.name}</strong><em>${m.districtName || m.label || m.tone.toUpperCase()}</em></div>
        <i class="radio" aria-hidden="true"></i>`;
      btn.addEventListener('click', () => {
        if (locked) {
          const toast = document.createElement('div');
          toast.className = 'lobby-toast';
          toast.textContent = `${m.name} — ${(m.status || 'planned').toUpperCase()} · not playable yet.`;
          document.body.appendChild(toast);
          window.setTimeout(() => toast.remove(), 1800);
          audio.ui();
          return;
        }
        selectedMap = m.id;
        renderPlay();
        audio.ui();
      });
      maps.appendChild(btn);
    });
  }

  const detail = $('play-map-detail');
  if (detail && mapDef) {
    detail.classList.remove('hidden');
    if ($('play-map-district')) $('play-map-district').textContent = mapDef.districtName || 'Meridian Metro';
    if ($('play-map-detail-name')) $('play-map-detail-name').textContent = mapDef.name;
    if ($('play-map-detail-env')) $('play-map-detail-env').textContent = mapDef.environment || '';
    if ($('play-map-detail-art')) {
      const art = $('play-map-detail-art');
      art.dataset.tone = mapDef.tone;
      art.dataset.map = mapDef.id;
      const src = mapDef.preview || `maps/${mapDef.id}.svg`;
      art.innerHTML = `<img class="map-preview" src="${src}" alt="${mapDef.name} preview (placeholder)" width="640" height="360" />`;
    }
    if ($('play-map-detail-meta')) {
      $('play-map-detail-meta').innerHTML = [
        `<li><span>Players</span><b>${mapDef.players || '6v6'}</b></li>`,
        `<li><span>Duration</span><b>${mapDef.duration || '5–7 min'}</b></li>`,
        `<li><span>Size</span><b>${mapDef.size || 'Medium'}</b></li>`,
        `<li><span>Vehicles</span><b>${mapDef.vehicles ? 'Yes' : 'No'}</b></li>`,
        `<li><span>Combat</span><b>${mapDef.indoorOutdoor || 'Mixed'}</b></li>`,
        `<li><span>Complexity</span><b>${mapDef.complexity || 'Standard'}</b></li>`,
        `<li><span>Status</span><b>${(mapDef.status || 'playable').toUpperCase()}</b></li>`,
      ].join('');
    }
    if ($('play-map-detail-modes')) {
      const titles = (mapDef.modes || []).map((id) => MODE_TITLES[id] || id).join(' · ');
      $('play-map-detail-modes').textContent = titles ? `Best modes: ${titles}` : '';
    }
  }

  const you = save.callsign || 'OPERATOR';
  const party = $('play-party-list');
  if (party) {
    party.innerHTML = `
      <li><div class="av leader">${you.slice(0, 1).toUpperCase()}</div><div><strong>${you}</strong><span>Lv. ${save.level}</span></div><b class="busy">${playSearching ? 'In Match' : 'Ready'}</b></li>
      <li><div class="av">S</div><div><strong>Shadow_7</strong><span>Lv. 18</span></div><b class="ready">Ready</b></li>
      <li><div class="av">R</div><div><strong>RealGunz</strong><span>Lv. 16</span></div><b class="ready">Ready</b></li>
      <li><div class="av empty">+</div><div><strong>Add Player</strong><span>Open slot</span></div><b class="open">Available</b></li>`;
  }
  if ($('play-party-count')) $('play-party-count').textContent = '3/4';
  if ($('play-summary-mode')) $('play-summary-mode').textContent = MODE_TITLES[modeDef.playAs || modeDef.id] || modeDef.title;
  if ($('play-summary-meta')) {
    $('play-summary-meta').textContent = modeDef.id === 'quick'
      ? 'Random playlist • Local sim'
      : `${(modeDef.tags || ['6v6'])[0]} • Local simulation`;
  }
  if ($('play-summary-map')) $('play-summary-map').textContent = mapDef.name;
  const mini = $('play-map-mini');
  if (mini) {
    mini.dataset.tone = mapDef.tone;
    mini.dataset.map = mapDef.id;
    const src = mapDef.preview || `maps/${mapDef.id}.svg`;
    mini.innerHTML = `<img class="map-preview" src="${src}" alt="" width="160" height="90" />`;
  }

  setPlaySearching(playSearching);
  updatePlaySearchTimer();
}

async function startSearch() {
  if (navBusy || playSearching) return;
  const modeDef = PLAY_MODES.find((m) => m.id === selectedMode);
  if (modeDef?.lockedLevel && save.level < modeDef.lockedLevel) {
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = `RANKED · REACH LEVEL ${modeDef.lockedLevel}`;
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1600);
    return;
  }
  if (modeDef?.status === 'planned' || modeDef?.locked) {
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = 'That mode is catalogue-only for now.';
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1600);
    return;
  }
  navBusy = true;
  playSearching = true;
  playSearchStarted = Date.now();
  if (lobbyPanel !== 'play') openLobbyPanel('play');
  else renderPlay();
  setPlaySearching(true);
  updatePlaySearchTimer();
  window.clearInterval(playSearchTick);
  playSearchTick = window.setInterval(updatePlaySearchTimer, 250);

  const deployMode = resolveDeployMode();
  pendingMode = deployMode;
  briefBack = 'play';

  // Local matchmaking sim — stay on play page, then brief
  await sleep(2400 + Math.random() * 1200);
  if (!playSearching) {
    navBusy = false;
    return;
  }
  window.clearInterval(playSearchTick);
  playSearching = false;
  setPlaySearching(false);
  navBusy = false;
  await withLineLoad('LOADING BRIEF', 1800, () => openBriefNow(pendingMode));
}

function cancelSearch() {
  window.clearTimeout(searchTimer);
  window.clearInterval(playSearchTick);
  playSearching = false;
  hideLineLoader();
  hideRouteLoader();
  navBusy = false;
  setPlaySearching(false);
  routeToPanel('play');
}

function releaseLock() {
  ignoreUnlock = true;
  hadLock = false;
  if (document.pointerLockElement) document.exitPointerLock();
  else ignoreUnlock = false;
}

function resolvePlayerLook() {
  const outfit = OUTFITS[save.outfit] || OUTFITS.operator;
  const appearance = { ...DEFAULT_APPEARANCE, ...(save.appearance || {}) };
  const face = CHARACTER_PARTS.face.find((f) => f.id === appearance.face);
  const pants = CHARACTER_PARTS.pants.find((p) => p.id === appearance.pants);
  const top = CHARACTER_PARTS.top.find((t) => t.id === appearance.top);
  const footwear = CHARACTER_PARTS.footwear.find((f) => f.id === appearance.footwear);
  const hair = CHARACTER_PARTS.hair.find((h) => h.id === appearance.hair);
  const accessory = CHARACTER_PARTS.accessory.find((a) => a.id === appearance.accessory);
  const linked = top?.outfit && OUTFITS[top.outfit] ? OUTFITS[top.outfit] : outfit;
  return {
    ...linked.colors,
    skin: face?.swatch || linked.colors.skin,
    pants: pants?.swatch || linked.colors.pants,
    torso: linked.colors.torso,
    vest: top?.swatch || linked.colors.vest,
    shoes: footwear?.swatch || '#121212',
    hair: hair?.swatch || linked.colors.hair,
    accent: accessory?.swatch || linked.colors.accent,
  };
}

function persistCharacter(silent = true) {
  const o = OUTFITS[outfitFocus];
  if (o && save.level >= o.unlock) save.outfit = o.id;
  if (appearanceDraft) {
    save.appearance = { ...DEFAULT_APPEARANCE, ...appearanceDraft };
  } else if (!save.appearance) {
    save.appearance = { ...DEFAULT_APPEARANCE };
  }
  writeSave(save);
  applyOperatorLook();
  if (!silent) {
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = 'CHARACTER SAVED';
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1400);
  }
}

function deployNow() {
  audio.unlock();
  audio.deploy();
  readBriefLoadout();
  persistCharacter(true);
  ensureLoadoutDefaults();
  const { primary, secondary } = normalizeLoadout();
  const melee = weaponById(save.loadout.melee, 'knife');
  if (!save.vehicle || !VEHICLES[save.vehicle]) save.vehicle = 'phantom';
  writeSave(save);
  const perk = PERKS[save.loadout.perk] && save.level >= PERKS[save.loadout.perk].unlock
    ? PERKS[save.loadout.perk]
    : PERKS.lightweight;
  engine.setSettings(save.settings);
  const vehicle = VEHICLES[save.vehicle] || VEHICLES.phantom;
  const lethalId = LETHALS[save.loadout.lethal]?.kind === 'tactical'
    ? 'frag'
    : (LETHALS[save.loadout.lethal] ? save.loadout.lethal : 'frag');
  const tacticalId = LETHALS[save.loadout.tactical] ? save.loadout.tactical : 'smoke';
  engine.startMatch({
    mode: pendingMode,
    mission: pendingMission,
    primary,
    secondary,
    melee: melee?.melee ? melee : WEAPONS.knife,
    perk,
    lethal: lethalId,
    tactical: tacticalId,
    minutes: pendingMode === 'streets' ? 30 : Math.max(3, pendingMinutes),
    vehicle,
    look: resolvePlayerLook(),
    characterId: CHARACTER_MODELS[save.characterId]
      ? save.characterId
      : (getDefaultCharacterModel()?.id || 'quaternius-viper'),
  });
  audio.drone(false);
  pauseTheme();
  showMatch();
  hadLock = false;
  lockHint.classList.toggle('hidden', isTouchDevice);
  if (!isTouchDevice) {
    try {
      const lock = canvas.requestPointerLock?.();
      if (lock && typeof lock.then === 'function') lock.catch(() => {});
    } catch (_) { /* gesture / focus required */ }
  }
}

async function deploy() {
  const label = pendingMode === 'streets' ? 'ENTERING OPEN WORLD' : 'DEPLOYING';
  await withLineLoad(label, 3200, () => deployNow());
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
    if (event.result === 'win') {
      rememberIntel(pendingMission.intel);
      if (!save.campaignDone) save.campaignDone = {};
      save.campaignDone[pendingMission.id] = true;
      const chNum = Number(pendingMission.index) || 1;
      save.campaignChapter = Math.max(save.campaignChapter || 1, chNum + 1);
    }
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
  if ($('mb-flags')) {
    const flags = [];
    if (call.mandatory) flags.push('PRIORITY / MANDATORY');
    else if (call.deferrable !== false) flags.push('OPTIONAL — can defer');
    if (call.source === 'operation' || call.type === 'arrest') flags.push('OPERATION');
    $('mb-flags').textContent = flags.join(' · ');
  }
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
  const evidence = (results.evidence || []).filter(Boolean);
  const delta = results.districtDelta
    ? `District: ${Object.entries(results.districtDelta).map(([k, v]) => `${k} ${v}`).join(', ')}`
    : '';
  $('mr-progress').textContent = [
    results.outcome === 'fail' ? 'OUTCOME · FAILED' : 'OUTCOME · SUCCESS',
    evidence.length ? `Evidence · ${evidence.join('; ')}` : '',
    delta,
    record ? `Record · ${record.completes} clear${record.completes === 1 ? '' : 's'}` : 'Record updated',
  ].filter(Boolean).join('  ·  ');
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
    const tip = $('msg-toast');
    if (tip) {
      tip.classList.remove('hidden');
      if ($('msg-preview')) $('msg-preview').textContent = e.body || e.title || 'New intelligence available.';
      window.setTimeout(() => tip.classList.add('hidden'), 4200);
    }
  }
  if (e.type === 'mission-dialogue') {
    // Phone UI already shows dialogue; briefing card follows after dialogue beat.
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

function fmtDist(meters) {
  if (!Number.isFinite(meters)) return '';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.max(1, Math.round(meters))} m`;
}

function updateHud(state) {
  if (hud.classList.contains('hidden')) return;
  hud.classList.toggle('streets-mode', state.mode === 'streets');
  $('map-name').textContent = state.mapName || 'Downtown District';
  const city = $('map-city');
  if (city) city.textContent = state.mapCity || 'Los Santos City';
  const clock = $('hud-clock');
  if (clock) {
    const now = new Date();
    clock.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  $('score-left').textContent = state.scoreLeft;
  $('score-right').textContent = state.scoreRight;
  $('cap-left').textContent = state.leftCap;
  $('cap-right').textContent = state.rightCap;
  $('score-time').textContent = state.mode === 'range' ? 'RANGE' : fmtTime(state.timeLeft);
  $('scoreline')?.classList.toggle('streets-hide', state.mode === 'streets');

  const tracker = $('mission-tracker');
  const showMission = !!(state.missionActive && (state.missionTitle || state.objective));
  tracker?.classList.toggle('hidden', !showMission);
  if (showMission) {
    $('mt-title').textContent = (state.missionTitle || 'MAIN OBJECTIVE').toUpperCase();
    $('mt-obj').textContent = state.objective ? `• ${state.objective}` : '• Complete the objective';
    $('mt-km').textContent = fmtDist(state.beaconDist) || '—';
  }
  const objectiveEl = $('objective');
  if (objectiveEl) {
    const showCenterObj = !!state.objective && !showMission && state.mode !== 'streets';
    objectiveEl.classList.toggle('hidden', !showCenterObj);
    objectiveEl.textContent = state.objective || '';
  }

  const phone = $('phone');
  const tip = $('phone-tip');
  const msg = $('msg-toast');
  if (state.phone) {
    phone.classList.remove('hidden');
    tip?.classList.remove('hidden');
    msg?.classList.remove('hidden');
    $('phone-caller').textContent = state.phone.caller;
    $('phone-line').textContent = state.phone.dialogue || state.phone.line || '';
    const timer = $('phone-timer');
    if (timer) {
      timer.textContent = state.phone.ringT != null
        ? `Secure Line · ${Math.max(0, Math.ceil(state.phone.ringT))}s`
        : 'Secure Line';
    }
    if (msg) {
      $('msg-preview').textContent = `From: ${state.phone.caller}. ${(state.phone.line || 'We got something for you. Call me…').slice(0, 64)}`;
    }
  } else {
    phone.classList.add('hidden');
    tip?.classList.add('hidden');
    if (state.toast && /contact|call|phone|message/i.test(state.toast)) {
      msg?.classList.remove('hidden');
      if ($('msg-preview')) $('msg-preview').textContent = state.toast;
    } else {
      msg?.classList.add('hidden');
    }
  }

  const brief = $('mission-brief');
  const results = $('mission-results');
  if (state.briefing) {
    if (brief.classList.contains('hidden')) showMissionBrief(state.briefing);
  } else if (brief && !state.missionResults) brief.classList.add('hidden');
  if (state.missionResults) {
    if (results.classList.contains('hidden')) showMissionResults(state.missionResults);
  } else if (results && !state.briefing) results.classList.add('hidden');

  const hp = Math.max(0, Math.min(100, state.hp));
  const armor = Math.max(0, Math.min(100, state.armor ?? 100));
  $('hp-fill').style.width = `${hp}%`;
  $('hp-num').textContent = String(Math.ceil(hp));
  const armorFill = $('armor-fill');
  if (armorFill) armorFill.style.width = `${armor}%`;
  const armorNum = $('armor-num');
  if (armorNum) armorNum.textContent = String(Math.ceil(armor));

  $('mag').textContent = String(state.mag);
  $('reserve').textContent = String(state.reserve === '' || state.reserve == null ? '—' : state.reserve);
  $('weap-name').textContent = state.weaponName;
  $('fire-mode').textContent = state.fireMode;
  const cal = $('ammo-cal');
  if (cal) cal.textContent = state.caliber || '5.56 mm';
  $('ammo').classList.toggle('low', typeof state.mag === 'number' && state.mag <= 5);
  const reloadFill = $('reload-bar')?.firstElementChild;
  if (reloadFill) reloadFill.style.width = `${Math.round((state.reload || 0) * 100)}%`;
  $('frag-count').textContent = String(Math.max(0, state.frags || 0));
  const stims = $('stim-count');
  if (stims) stims.textContent = String(state.stims ?? 2);

  document.querySelectorAll('#streaks i').forEach((pip) => {
    pip.classList.toggle('on', Number(pip.dataset.n) <= state.streak);
  });
  const crosshair = $('crosshair');
  if (crosshair) {
    crosshair.style.setProperty('--gap', `${Math.max(2, state.gap)}px`);
    crosshair.classList.toggle('hot', state.hot);
    crosshair.classList.toggle('third', !!state.thirdPerson);
  }
  const tag = $('target-tag');
  const targetTag = state.targetTag || '';
  if (tag) {
    tag.textContent = targetTag;
    tag.className = targetTag.includes('FRIENDLY') ? 'ally' : targetTag ? 'enemy' : '';
  }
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

async function quitToMenu() {
  await withLineLoad('RETURNING TO LOBBY', 2400, () => {
    releaseLock();
    engine.showMenu();
    returnToLobby('home');
    resumeTheme();
  });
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
  } else if (act === 'login-continue') {
    tryPlayTheme('continue');
    withLineLoad('LOADING', 1400, () => showSplashAuth('signin'));
  } else if (act === 'login-resume') {
    tryPlayTheme('resume-user');
    enterLobby(save.callsign || 'OPERATOR');
  } else if (act === 'splash-signin') {
    withLineLoad('LOADING', 1400, () => showSplashAuth('signin'));
  } else if (act === 'splash-signup') {
    withLineLoad('LOADING', 1400, () => showSplashAuth('signup'));
  } else if (act === 'splash-back') {
    hideSplashAuth();
    tryPlayTheme('splash-back');
  } else if (act === 'toast-soon' || act === 'toast-xp' || act === 'toast-invite' || act === 'lobby-notifs') {
    const msg = act === 'toast-xp'
      ? 'Double XP active this weekend.'
      : act === 'toast-invite'
        ? 'Invite link copied for this local session.'
        : act === 'lobby-notifs'
          ? 'INTEL · Double XP weekend live. New Operations catalogue available.'
          : 'Battle Pass unlocks after ranked runs.';
    if (act === 'lobby-notifs') {
      save.notifSeen = true;
      writeSave(save);
      $('notif-dot')?.classList.remove('on');
    }
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = msg;
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 2200);
  } else if (act === 'lobby-panel' || act === 'nav-menu' || act === 'lobby-tab') {
    routeToPanel(el.dataset.panel || 'home');
  } else if (act === 'nav-streets') {
    routeToPanel('streets');
  } else if (act === 'streets-go') {
    pendingMinutes = 30;
    pendingMode = 'streets';
    pendingMission = null;
    pendingOperation = null;
    engine.queueOperation(null);
    briefBack = 'streets';
    openBrief('streets');
  } else if (act === 'coop-go') {
    selectedMode = 'coop';
    pendingMode = 'coop';
    pendingMission = null;
    briefBack = 'coop';
    openBrief('coop');
  } else if (act === 'ranked-go') {
    if (save.level < 30) {
      const toast = document.createElement('div');
      toast.className = 'lobby-toast';
      toast.textContent = 'RANKED · REACH LEVEL 30';
      document.body.appendChild(toast);
      window.setTimeout(() => toast.remove(), 1600);
      return;
    }
    selectedMode = 'ranked';
    pendingMode = 'ranked';
    pendingMission = null;
    briefBack = 'ranked';
    openBrief('ranked');
  } else if (act === 'nav-deploy') {
    barracksBack = 'play';
    routeToPanel('play');
  } else if (act === 'nav-campaign') {
    routeToPanel('missions');
  } else if (act === 'nav-range') {
    pendingMode = 'range';
    pendingMission = null;
    briefBack = 'home';
    openBrief('range');
  } else if (act === 'nav-barracks') {
    barracksBack = lobbyPanel === 'play' ? 'play' : 'home';
    routeToPanel('loadout');
  } else if (act === 'barracks-back') {
    routeToPanel(barracksBack === 'play' ? 'play' : 'home');
  } else if (act === 'nav-intel') {
    routeToPanel('store');
  } else if (act === 'nav-settings') {
    routeToPanel('settings');
  } else if (act === 'nav-controls') {
    controlsFrom = 'menu';
    routeToPanel('controls');
  } else if (act === 'controls-back') {
    if (controlsFrom === 'pause') {
      withLineLoad('RESUMING', 1200, () => {
        showMatch();
        pauseEl.classList.remove('hidden');
      });
    } else routeToPanel('home');
  } else if (act === 'mode-select') {
    selectedMode = el.dataset.mode || 'quick';
    renderPlay();
    renderMeta();
  } else if (act === 'find-match') startSearch();
  else if (act === 'cancel-search') {
    hideLineLoader();
    cancelSearch();
  } else if (act === 'brief-back') {
    if (briefBack === 'streets') routeToPanel('streets');
    else if (briefBack === 'operations') routeToPanel('operations');
    else if (briefBack === 'coop') routeToPanel('coop');
    else if (briefBack === 'ranked') routeToPanel('ranked');
    else if (briefBack === 'deploy' || briefBack === 'play') routeToPanel('play');
    else routeToPanel('home');
  } else if (act === 'equip-weapon' || act === 'save-loadout') {
    const item = WEAPONS[armoryFocus] || LETHALS[armoryFocus] || PERKS[armoryFocus];
    if (item && save.level >= (item.unlock || 1)) equipLoadoutFocus(item);
    normalizeLoadout();
    writeSave(save);
    renderLoadout();
    applyOperatorLook();
    renderMeta();
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = act === 'save-loadout' ? 'LOADOUT SAVED' : 'WEAPON EQUIPPED';
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1400);
  } else if (act === 'equip-vehicle') {
    const v = VEHICLES[vehicleFocus];
    if (!v || save.level < v.unlock) return;
    save.vehicle = v.id;
    writeSave(save);
    renderGarage();
    applyOperatorLook();
    const toast = document.createElement('div');
    toast.className = 'lobby-toast';
    toast.textContent = `${v.name} · READY TO DRIVE`;
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 1600);
  } else if (act === 'equip-outfit' || act === 'save-character') {
    persistCharacter(false);
    renderCharacter();
  } else if (act === 'reset-character') {
    appearanceDraft = { ...DEFAULT_APPEARANCE };
    outfitFocus = 'operator';
    persistCharacter(true);
    renderCharacter();
    previewAppearance();
    audio.ui();
  } else if (act === 'phone-yes') engine.acceptCall();
  else if (act === 'phone-no') engine.declineCall();
  else if (act === 'mission-accept') engine.acceptMission();
  else if (act === 'mission-defer') engine.deferMission();
  else if (act === 'mission-continue') engine.dismissMissionResults();
  else if (act === 'deploy-go') {
    requestMobileFullscreen();
    deploy();
  }
  else if (act === 'pause-resume') {
    if (isTouchDevice) {
      engine.setPaused(false);
      pauseEl.classList.add('hidden');
      return;
    }
    try {
      const lock = canvas.requestPointerLock?.();
      if (lock && typeof lock.then === 'function') lock.catch(() => {});
    } catch (_) { /* ignore */ }
  }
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

function requestMobileFullscreen() {
  if (!isTouchDevice) return;
  const lockLandscape = () => {
    try {
      const lock = screen.orientation?.lock?.('landscape');
      if (lock && typeof lock.catch === 'function') lock.catch(() => {});
    } catch (_) { /* orientation lock is unavailable in some mobile browsers */ }
  };
  if (document.fullscreenElement) {
    lockLandscape();
    return;
  }
  try {
    const request = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    if (request && typeof request.then === 'function') request.then(lockLandscape).catch(() => {});
  } catch (_) { /* fullscreen requires browser support and a user gesture */ }
}

const touchStick = document.getElementById('touch-stick');
let stickPointer = null;
function updateTouchStick(event) {
  const bounds = touchStick.getBoundingClientRect();
  const radius = bounds.width * 0.34;
  const dx = event.clientX - (bounds.left + bounds.width / 2);
  const dy = event.clientY - (bounds.top + bounds.height / 2);
  const length = Math.hypot(dx, dy);
  const scale = length > radius ? radius / length : 1;
  const x = dx * scale / radius;
  const y = dy * scale / radius;
  touchStick.style.setProperty('--stick-x', `${x * 28}px`);
  touchStick.style.setProperty('--stick-y', `${y * 28}px`);
  engine.setTouchMove(x, y);
}
touchStick.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  stickPointer = event.pointerId;
  touchStick.setPointerCapture(event.pointerId);
  updateTouchStick(event);
});
touchStick.addEventListener('pointermove', (event) => {
  if (event.pointerId === stickPointer) updateTouchStick(event);
});
function releaseTouchStick(event) {
  if (event.pointerId !== stickPointer) return;
  stickPointer = null;
  touchStick.style.setProperty('--stick-x', '0px');
  touchStick.style.setProperty('--stick-y', '0px');
  engine.setTouchMove(0, 0);
}
touchStick.addEventListener('pointerup', releaseTouchStick);
touchStick.addEventListener('pointercancel', releaseTouchStick);

document.querySelectorAll('[data-touch]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    button.setPointerCapture(event.pointerId);
    const action = button.dataset.touch;
    if (action === 'pause') {
      engine.setPaused(true);
      pauseEl.classList.remove('hidden');
      engine.setTouchMove(0, 0);
      ['fire', 'aim', 'sprint'].forEach((name) => engine.setTouchAction(name, false));
    } else engine.setTouchAction(action, true);
    button.classList.add('pressed');
  });
  const release = (event) => {
    event.preventDefault();
    const action = button.dataset.touch;
    if (action !== 'pause') engine.setTouchAction(action, false);
    button.classList.remove('pressed');
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
});

const touchLook = document.getElementById('touch-look');
let lookPointer = null;
let previousLookPoint = null;
touchLook.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  lookPointer = event.pointerId;
  previousLookPoint = { x: event.clientX, y: event.clientY };
  touchLook.setPointerCapture(event.pointerId);
});
touchLook.addEventListener('pointermove', (event) => {
  if (event.pointerId !== lookPointer || !previousLookPoint) return;
  event.preventDefault();
  engine.touchLook(event.clientX - previousLookPoint.x, event.clientY - previousLookPoint.y);
  previousLookPoint = { x: event.clientX, y: event.clientY };
});
function releaseTouchLook(event) {
  if (event.pointerId !== lookPointer) return;
  lookPointer = null;
  previousLookPoint = null;
}
touchLook.addEventListener('pointerup', releaseTouchLook);
touchLook.addEventListener('pointercancel', releaseTouchLook);

window.addEventListener('blur', () => {
  engine.setTouchMove(0, 0);
  ['fire', 'aim', 'sprint'].forEach((action) => engine.setTouchAction(action, false));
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
  if (!isTouchDevice && engine.inMatch() && !engine.isEnded() && !engine.isPaused()) {
    try {
      const lock = canvas.requestPointerLock?.();
      if (lock && typeof lock.then === 'function') lock.catch(() => {});
    } catch (_) { /* ignore */ }
  }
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

function isBenignBrowserNoise(message) {
  const msg = String(message || '');
  return (
    /ResizeObserver loop/i.test(msg)
    || /undelivered notifications/i.test(msg)
    || /ResizeObserver loop limit exceeded/i.test(msg)
    || /Script error\.?/i.test(msg)
  );
}

window.addEventListener('error', (err) => {
  // Errors stay in the browser console — never mirrored into the game UI.
  const message = err?.message || err?.error?.message || '';
  if (isBenignBrowserNoise(message)) return;
});

window.addEventListener('unhandledrejection', (err) => {
  const reason = err?.reason;
  const message = reason?.message || String(reason || '');
  // Pointer lock often rejects without a user gesture in automated / focus-loss cases.
  if (/Pointer Lock|pointerlock|NotAllowedError/i.test(message) || isBenignBrowserNoise(message)) {
    err.preventDefault?.();
  }
});

function tickClock() {
  const el = $('clock');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
tickClock();
window.setInterval(tickClock, 10000);

function tryPlayTheme(reason = '') {
  if (engine.inMatch()) return false;
  themeWanted = true;
  theme.volume = Math.max(0, Math.min(1, (save.settings.volume || 0.5) * 0.9));
  if (!theme.paused && !theme.ended && themeOn) {
    audio.drone(false);
    return true;
  }
  try {
    const playResult = theme.play();
    if (playResult && typeof playResult.then === 'function') {
      playResult.then(() => {
        themeOn = true;
        audio.drone(false);
      }).catch((err) => {
        themeOn = false;
        const code = theme.error ? theme.error.code : null;
        console.warn('[theme] play failed', reason, err?.message || err, 'mediaError=', code, THEME_URL);
        if (!engine.inMatch() && themeWanted) audio.drone(true);
      });
      return true;
    }
    themeOn = true;
    audio.drone(false);
    return true;
  } catch (err) {
    themeOn = false;
    console.warn('[theme] play threw', reason, err?.message || err);
    if (!engine.inMatch() && themeWanted) audio.drone(true);
    return false;
  }
}

function syncTheme() {
  tryPlayTheme('sync');
}

function pauseTheme() {
  themeWanted = false;
  themeOn = false;
  try { theme.pause(); } catch { /* ignore */ }
}

function resumeTheme() {
  tryPlayTheme('resume');
}

function unlockThemeFromGesture() {
  audio.unlock();
  if (!engine.inMatch()) tryPlayTheme('gesture');
}

['pointerdown', 'keydown', 'click'].forEach((evt) => {
  document.addEventListener(evt, unlockThemeFromGesture, { capture: true, passive: true });
});

theme.addEventListener('canplay', () => {
  if (themeWanted && !engine.inMatch()) tryPlayTheme('canplay');
});
theme.addEventListener('loadeddata', () => {
  if (themeWanted && !engine.inMatch()) tryPlayTheme('loadeddata');
});
theme.addEventListener('error', () => {
  console.warn('[theme] media error', theme.error?.code, THEME_URL);
});

pendingMinutes = 30;
if ($('mins-val')) $('mins-val').textContent = 'SESSION · 30 MIN · RESPAWN ON';

['brief-primary', 'brief-secondary'].forEach((id) => {
  $(id)?.addEventListener('change', () => {
    readBriefLoadout();
    syncBriefLoadout();
    renderMeta();
    audio.ui();
  });
});

let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000;
  const dt = Number.isFinite(raw) ? Math.min(0.05, Math.max(0, raw)) : 0;
  last = now;
  // Keep the sim loop alive even if one frame throws (e.g. Sprite raycast edge cases).
  try {
    engine.update(dt);
    engine.consumeEvents().forEach(handleEvent);
    audio.updateRing(dt);
    if (engine.inMatch()) updateHud(engine.getHud());
  } catch (err) {
    console.error('[frame] update failed — continuing loop', err);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

normalizeLoadout();
writeSave(save);
renderMeta();
applyOperatorLook();
themeWanted = true;
try { theme.load(); } catch { /* ignore */ }
renderSplash();

$('screen-boot')?.addEventListener('pointerdown', () => {
  audio.unlock();
  tryPlayTheme('splash-pointer');
}, { capture: true });

$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  audio.unlock();
  tryPlayTheme('login-submit');
  audio.ui();
  enterLobby($('login-name').value || 'OPERATOR');
});

window.addEventListener('keydown', (e) => {
  const boot = $('screen-boot');
  if (!boot || boot.classList.contains('hidden')) return;
  if (e.key === 'Escape') return;
  if (e.repeat) return;
  if (navBusy) return;
  audio.unlock();
  tryPlayTheme('splash-key');
  if (!$('login-form').classList.contains('hidden')) return;
  if (save.loggedIn && save.callsign) enterLobby(save.callsign);
  else withLineLoad('LOADING', 1400, () => showSplashAuth('signin'));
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

function shiftLoadout(dir) {
  const list = loadoutItemList();
  if (!list.length) return;
  let idx = list.findIndex((i) => i.id === armoryFocus);
  if (idx < 0) idx = 0;
  idx = (idx + dir + list.length) % list.length;
  armoryFocus = list[idx].id;
  const item = list[idx];
  if (save.level >= (item.unlock || 1)) equipLoadoutFocus(item);
  renderLoadout();
  audio.ui();
  document.querySelector('#weapon-armory .loadout-card.on')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

$('loadout-prev')?.addEventListener('click', () => shiftLoadout(-1));
$('loadout-next')?.addEventListener('click', () => shiftLoadout(1));

document.querySelectorAll('[data-attach-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    loadoutAttachTab = btn.dataset.attachTab;
    renderLoadout();
    audio.ui();
  });
});

document.querySelectorAll('#char-right-tabs [data-char-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    characterTab = btn.dataset.charTab;
    if (characterTab === 'loadout') {
      openLobbyPanel('loadout');
      return;
    }
    renderCharacter();
    audio.ui();
  });
});

(() => {
  const stage = $('operator-stage');
  if (!stage) return;
  let dragging = false;
  let lastX = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (lobbyPanel !== 'character') return;
    dragging = true;
    lastX = e.clientX;
    stage.setPointerCapture?.(e.pointerId);
    lobbyHuman.setAutoSpin?.(false);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging || lobbyPanel !== 'character') return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    lobbyHuman.nudgeYaw?.(dx * 0.01);
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    lobbyHuman.setAutoSpin?.(true);
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
})();

function shiftGarage(dir) {
  const list = garageList();
  if (!list.length) return;
  let idx = list.findIndex((v) => v.id === vehicleFocus);
  if (idx < 0) idx = 0;
  idx = (idx + dir + list.length) % list.length;
  vehicleFocus = list[idx].id;
  renderGarage();
  audio.ui();
  const on = document.querySelector('#vehicle-list .garage-card.on');
  on?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

$('garage-prev')?.addEventListener('click', () => shiftGarage(-1));
$('garage-next')?.addEventListener('click', () => shiftGarage(1));

window.addEventListener('keydown', (e) => {
  if ($('screen-menu')?.classList.contains('hidden')) return;
  if (e.target.closest?.('input, textarea')) return;
  if (lobbyPanel === 'vehicles') {
    if (e.code === 'Escape') {
      e.preventDefault();
      openLobbyPanel('home');
      renderMeta();
      audio.ui();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      shiftGarage(-1);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      shiftGarage(1);
    } else if (e.code === 'Enter') {
      const v = VEHICLES[vehicleFocus];
      if (v && save.level >= v.unlock) document.querySelector('.garage-drive')?.click();
    }
    return;
  }
  if (lobbyPanel === 'loadout') {
    if (e.code === 'Escape') {
      e.preventDefault();
      openLobbyPanel('home');
      renderMeta();
      audio.ui();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      shiftLoadout(-1);
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      shiftLoadout(1);
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      document.querySelector('.loadout-save')?.click();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      save.loadout = {
        ...save.loadout,
        primary: 'carbine',
        secondary: 'pistol',
        melee: 'knife',
        perk: 'lightweight',
        perk2: 'quickhands',
        perk3: 'scavenger',
        lethal: 'frag',
        tactical: 'smoke',
        bombs: 3,
      };
      armoryFocus = 'carbine';
      loadoutCategory = 'primary';
      writeSave(save);
      renderLoadout();
      applyOperatorLook();
      audio.ui();
    }
    return;
  }
  if (lobbyPanel === 'character') {
    if (e.code === 'Escape') {
      e.preventDefault();
      openLobbyPanel('home');
      renderMeta();
      audio.ui();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      lobbyHuman.nudgeYaw?.(0.6);
    } else if (e.code === 'Tab') {
      e.preventDefault();
      const tabs = ['appearance', 'gear', 'outfit', 'loadout'];
      const idx = tabs.indexOf(characterTab);
      characterTab = tabs[(idx + 1) % tabs.length];
      if (characterTab === 'loadout') openLobbyPanel('loadout');
      else renderCharacter();
      audio.ui();
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      document.querySelector('.char-save')?.click();
    }
    return;
  }
  if (lobbyPanel === 'play') {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (playSearching) cancelSearch();
      else {
        openLobbyPanel('home');
        renderMeta();
      }
      audio.ui();
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      if (!playSearching) startSearch();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      openLobbyPanel('settings');
    }
  }
});

$('hud-tabs')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-hud-tab]');
  if (!btn) return;
  audio.unlock();
  audio.ui();
  document.querySelectorAll('#hud-tabs button').forEach((b) => b.classList.toggle('on', b === btn));
  const tab = btn.dataset.hudTab;
  if (tab === 'settings') {
    document.exitPointerLock?.();
    engine.setPaused(true);
    pauseEl.classList.remove('hidden');
    return;
  }
  if (tab === 'map') return;
  const toast = $('toast');
  if (toast) {
    toast.textContent = `${tab.toUpperCase()} · OPEN FROM LOBBY`;
    window.setTimeout(() => {
      if (toast.textContent.includes('OPEN FROM LOBBY')) toast.textContent = '';
    }, 1800);
  }
});

window.__academy = { engine, save: () => save };
