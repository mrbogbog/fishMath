// Browser entry point: loads config, runs the game loop, handles input, and draws.
// All game rules live in world.js, hook.js, swim.js, fight.js, fight-session.js, questions.js,
// settings.js, collection.js and storage.js; this file only wires them to the page.

import { VERSION } from './version.js';
import { createWorld, refitDepth, stepWorld, hookedFish, releaseFish, catchFish } from './world.js';
import { createSession, stepSession, chooseAnswer, isLocked, isDraining, isSessionDone, streakCheer } from './fight-session.js';
import { createGenerator } from './questions.js';
import { fishAnchor, fishCollider } from './fish-render.js';
import { fishStyledSvg, FISH_PAD } from './art.js';
import { sceneBackgroundSvg, anglerSvg } from './scene-art.js';
import { cameraTarget, fullView, easeCamera, viewBoxAttr, playRange, playBounds, waterDepthExtra, worldBottom, FIGHT_BOTTOM_PAD } from './camera.js';
/** How far above the fingertip the hook is held, in screen pixels, so a finger never hides it. */
const FINGER_LIFT_PX = 70;
import { sanitizeSettings, generatorSettings, shouldSuggestBreak, LEVELS } from './settings.js';
import { recordCatch, markAllSeen, emptyCollection } from './collection.js';
import { aquariumShellHtml, slotsHtml, pillHtml, aquariumTabsHtml, aquariumPanelHtml, tankSceneSvg, tankItemSvg } from './aquarium-view.js';
import { frameLayout, frameSvg } from './tank-frames.js';
import { TANK_W, TANK_H, FLOOR_Y, fitTank, setFishCount, equipTank, tankSlots, slotProgress, fishInTank, tankUnlocked, createTankFish, stepTank, stepFood, dropFood, pickFoodKind, tankFishBox, TANK_PX_PER_UNIT } from './aquarium.js';
import { createStore } from './storage.js';
import { addPlayTime, recordAnswer, sanitizeName, defaultName, emptyStats, parentChallenge, updateProfile, defaultProfile } from './profiles.js';
import { statsHtml } from './stats-view.js';
import { howToHtml, PAGES } from './howto.js';
import { experienceFromCollection, starProgress, EVERYTHING, fitLook, equip, setColor, newlyUnlocked, randomOutfit } from './cosmetics.js';
import { customizeHtml, itemPreviewSvg } from './customize-view.js';
import { createAudio } from './audio.js';
import { createSpeaker, questionSpeechPlan } from './speech.js';
import { anglerPicture } from './angler.js';
import { GRADES, findGrade, gradeSettings } from './grades.js';
import { createRng } from './rng.js';
import presets from './presets.js';

const [roster, scene, tuning] = await Promise.all([
  fetch('./src/fish.json').then((r) => r.json()),
  fetch('./src/scene.json').then((r) => r.json()),
  fetch('./src/tuning.json').then((r) => r.json()),
]);

const $ = (id) => document.getElementById(id);
const svg = $('scene');
const fishLayer = $('fishLayer');
const lineLayer = $('lineLayer');
const debugLayer = $('debugLayer');
$('background').innerHTML = sceneBackgroundSvg(scene);

// --- Saved state: settings and the collection ---
let storage = null;
try {
  storage = window.localStorage;
} catch {
  /* storage blocked: the game still works, it just will not remember anything */
}
const store = createStore(storage, { validSpeciesIds: roster.map((s) => s.id) });
let state = store.load(); // { activeId, profiles: [3] }
const startProfile = state.profiles.find((p) => p.id === state.activeId);
let activeId = startProfile.id;
let profileName = startProfile.name;
let stats = startProfile.stats;
let settings = startProfile.settings;

// Fish size: scene.pxPerUnit is shared with the world, so changing it resizes every fish at once.
const BASE_PX_PER_UNIT = scene.pxPerUnit;
const pictureCache = new Map(); // species, direction and wag frame -> id of its picture in <defs> (each is drawn only once)
let pictureSeq = 0;
const fishEls = new Map(); // uid -> { g, key }
function applyFishScale() {
  const px = BASE_PX_PER_UNIT * settings.fishScale;
  if (scene.pxPerUnit === px) return;
  scene.pxPerUnit = px;
  pictureCache.clear();
  $('pictureDefs').innerHTML = '';
  for (const entry of fishEls.values()) entry.key = ''; // redraw at the new size
}
applyFishScale();
let collection = startProfile.collection;

// Progression: catching fish earns stars, stars unlock cosmetics (see cosmetics.js). Stars are worked out from the collection.
// Each catch gives experience by fish size; a full bar is one star level, and star levels unlock items.
const progression = tuning.progression;
const currentXp = () => experienceFromCollection(collection, roster, progression);
const currentProgress = () => starProgress(currentXp(), progression);
const currentStars = () => currentProgress().stars;
const unlockLevel = () => (settings.unlockAll ? EVERYTHING : currentStars()); // a parent can unlock everything
let look = fitLook(startProfile.look, unlockLevel());
let seenStars = startProfile.seenStars; // stars when the dress-up screen was last closed, to flag new items
const tankRules = () => ({ collection, stars: unlockLevel(), slots: tankSlots(unlockLevel()) });
let grade = startProfile.grade; // the player's school grade (0 = kindergarten) or null
let tank = fitTank(startProfile.tank, tankRules()); // the aquarium: which fish swim in it and how it looks
const drawAngler = () => {
  $('angler').innerHTML = anglerSvg(scene, look);
};
drawAngler();
/** Save everything: the active player's live data goes back into their profile first. */
let unsavedSeconds = 0; // play time since the last save
function persist() {
  unsavedSeconds = 0;
  state = updateProfile({ ...state, activeId }, activeId, { name: profileName, settings, collection, stats, look, seenStars, tank, grade });
  store.save(state);
}

// Sound and read-aloud. Both stay silent (and the game works fine) where the browser lacks them.
const audio = createAudio({
  createContext: () => new (window.AudioContext || window.webkitAudioContext)(),
  enabled: settings.sound,
  volume: settings.volume,
});
const speaker = createSpeaker({
  synth: 'speechSynthesis' in window ? window.speechSynthesis : null,
  makeUtterance: (text) => new SpeechSynthesisUtterance(text),
});
speaker.setVoice(settings.voice);
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = () => motionQuery.matches;

// Screen-reader announcements (a polite live region).
let lastAnnouncement = '';
function announce(text) {
  if (!text || text === lastAnnouncement) return;
  lastAnnouncement = text;
  $('announcer').textContent = text;
}

// Random seed per page load, but visible so a round can be reproduced: ?seed=123
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const rng = createRng(seed);
// The window's shape (width / height). The scene art reaches past the play area, so any shape is filled,
// and fish and the hook may use the whole visible width.
const stageEl = $('stage');
let aspect = scene.width / scene.height;
scene.baseFloorY = scene.floorY;
let world = null; // set just below, once the stage has been measured
function measureStage() {
  const r = stageEl.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) aspect = r.width / r.height;
  scene.playX = playBounds(scene, aspect);
  // A tall window gets a deeper pond (more water below) instead of more sky. Fish keep their relative depth.
  const oldFloorY = scene.floorY;
  scene.floorY = scene.baseFloorY + waterDepthExtra(scene, aspect);
  if (scene.floorY !== oldFloorY) {
    $('background').innerHTML = sceneBackgroundSvg(scene);
    if (world) world = refitDepth(world, oldFloorY);
  }
}
measureStage();
new ResizeObserver(measureStage).observe(stageEl);
world = newWorld();
let session = null; // the current fight, or null
let generator = null;
let sessionCount = 0; // gives each fight a stable id (the session object itself is replaced every frame)
let view = fullView(scene, aspect);
let playSeconds = 0; // active play time since the last break suggestion
let screen = 'menu'; // which screen is open: 'menu' | 'settings' | 'aquarium' | 'break' | null

function newWorld() {
  return createWorld({ roster, scene, rng, assist: settings.assist });
}

if (params.has('debug')) $('debugRow').hidden = false;

// --- Screens ---
const SCREEN_IDS = ['menu', 'gate', 'settings', 'aquarium', 'customize', 'howto', 'break'];
let screenBeforeSettings = null; // where "Done" returns to
let focusReturn = null;
function showScreen(name) {
  if (name && !screen) focusReturn = document.activeElement;
  if (screen === 'customize' && name !== 'customize') {
    seenStars = currentStars(); // the new items have been seen
    persist();
  }
  if (name === 'customize') renderCustomize();
  if (name === 'howto') renderHowTo(0);
  if (name === 'aquarium') renderAquarium();
  if (name === 'settings') syncSettingsForm();
  if (name === 'menu') renderProfiles();
  if (name === 'gate') startGate();
  screen = name;
  for (const id of SCREEN_IDS) $(`screen-${id}`).hidden = id !== name;
  if (name === 'aquarium') applyFrame(); // now it is visible, the frame can be fitted to the window
  // While a screen is open the rest of the page is inert, so keyboard focus and screen readers stay in the dialog.
  for (const el of document.querySelectorAll('#stage')) el.inert = Boolean(name);
  speaker.cancel();
  if (name) {
    $(`screen-${name}`).querySelector('button, input, select')?.focus();
    if (name === 'break') audio.play('chime');
  } else if (focusReturn?.isConnected) {
    focusReturn.focus();
    focusReturn = null;
  } else {
    document.body.focus?.();
  }
}
function closeScreen() {
  showScreen(null);
}
// --- Players ---
const HOLD_DELETE_MS = 1500; // how long to hold the delete button
/** Which player is being renamed (editId) or having their grade chosen (gradeId); null for neither. */
function renderProfiles(editId = null, gradeId = null) {
  const list = $('profileList');
  list.innerHTML = '';
  let dialogFor = null;
  $('profileDialog').hidden = true;
  $('profileDialog').innerHTML = '';
  for (const p of state.profiles) {
    const live = p.id === activeId ? { ...p, name: profileName, collection, look, grade } : p;
    const fish = Object.keys(live.collection.counts).length;
    const col = document.createElement('div');
    col.className = 'prow';
    if (p.id === editId || p.id === gradeId) dialogFor = { p, live, rename: p.id === editId };
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'profile secondary';
    b.dataset.id = String(p.id);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(p.id === activeId));
    const gradeName = findGrade(live.grade)?.label ?? '';
    b.setAttribute('aria-label', `${live.name}, ${fish} kinds of fish${gradeName ? `, ${gradeName}` : ''}`);
    b.innerHTML = `<span class="pchar" aria-hidden="true">${anglerPicture(live.look, { viewBox: '24 22 150 170', label: '' })}</span>`
      + '<span class="pname"></span>'
      + `<span class="pfish" aria-hidden="true">${fish}<svg width="20" height="20"><use href="#i-fish"/></svg></span>`
      + `<span class="pgrade" aria-hidden="true">${gradeName}</span>`;
    b.querySelector('.pname').textContent = live.name;
    b.addEventListener('click', () => {
      switchProfile(p.id);
      renderProfiles();
      list.querySelector('[aria-checked="true"]')?.focus();
    });
    const tools = document.createElement('div');
    tools.className = 'ptools';
    const pencil = document.createElement('button');
    pencil.type = 'button';
    pencil.className = 'pencil secondary';
    pencil.dataset.id = String(p.id);
    pencil.setAttribute('aria-label', `Rename ${live.name}`);
    pencil.dataset.tip = 'Rename';
    pencil.innerHTML = '<svg aria-hidden="true"><use href="#i-pencil"/></svg>';
    pencil.addEventListener('click', () => renderProfiles(p.id));
    const scholar = document.createElement('button');
    scholar.type = 'button';
    scholar.className = 'scholar secondary';
    scholar.dataset.id = String(p.id);
    scholar.setAttribute('aria-label', `Grade level for ${live.name}${gradeName ? `, now ${gradeName}` : ''}`);
    scholar.dataset.tip = 'Grade level';
    scholar.innerHTML = '<svg aria-hidden="true"><use href="#i-scholar"/></svg>';
    scholar.addEventListener('click', () => renderProfiles(null, p.id));
    const trash = document.createElement('button');
    trash.type = 'button';
    trash.className = 'trash secondary';
    trash.dataset.id = String(p.id);
    trash.setAttribute('aria-label', `Delete ${live.name}. Press and hold to confirm`);
    trash.dataset.tip = 'Hold to delete';
    trash.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-trash"/></svg><svg class="hold-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="track" cx="22" cy="22" r="18"/><circle class="arc" cx="22" cy="22" r="18" pathLength="100"/></svg>';
    holdToConfirm(trash, HOLD_DELETE_MS, () => deleteProfile(p.id));
    tools.append(pencil, scholar, trash);
    col.append(b, tools);
    list.append(col);
  }
  if (dialogFor) openProfileDialog(dialogFor);
}
/** Rename or grade-level pop-up: centered over the menu, so there is room on a phone. */
function openProfileDialog({ p, live, rename }) {
  const dlg = $('profileDialog');
  const box = document.createElement('div');
  box.className = 'pdialog-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const back = () => { renderProfiles(); focusProfile(p.id, rename ? '.pencil' : '.scholar'); };
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'pbtn secondary';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', back);
  let first;
  if (rename) {
    box.setAttribute('aria-label', `New name for ${live.name}`);
    const title = document.createElement('div');
    title.className = 'gp-title';
    title.textContent = 'What is your name?';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 12;
    input.value = live.name;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', `New name for ${live.name}`);
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'pbtn';
    save.textContent = 'Save';
    const commit = () => { renamePlayer(p.id, input.value); back(); };
    save.addEventListener('click', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
    });
    box.append(title, input, save, cancel);
    first = input;
  } else {
    box.setAttribute('aria-label', `Grade for ${live.name}`);
    const title = document.createElement('div');
    title.className = 'gp-title';
    title.textContent = `Grade for ${live.name}`;
    const grid = document.createElement('div');
    grid.className = 'gradepick';
    grid.setAttribute('role', 'group');
    for (const g of GRADES) {
      const gb = document.createElement('button');
      gb.type = 'button';
      gb.className = `gp${live.grade === g.id ? ' on' : ''}`;
      gb.textContent = g.short;
      gb.setAttribute('aria-label', g.label);
      gb.setAttribute('aria-pressed', String(live.grade === g.id));
      gb.title = g.label;
      gb.addEventListener('click', () => { setPlayerGrade(p.id, g.id); back(); });
      grid.append(gb);
    }
    box.append(title, grid, cancel);
    first = grid.querySelector('.gp.on, .gp');
  }
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) back(); }, { once: true });
  dlg.append(box);
  dlg.hidden = false;
  first?.focus();
  if (rename) first?.select();
}
/** Set a player's grade. It also sets that player's starting math level and operations (a parent can change them later). */
function setPlayerGrade(id, g) {
  const preset = gradeSettings(g);
  if (!preset) return;
  if (id === activeId) {
    grade = g;
    applySettings({ ...settings, ...preset }); // saves too
  } else {
    const p = state.profiles.find((q) => q.id === id);
    state = updateProfile(state, id, { grade: g, settings: sanitizeSettings({ ...p.settings, ...preset }) });
    persist();
  }
}
function focusProfile(id, selector) {
  $('profileList').querySelector(`${selector}[data-id="${id}"]`)?.focus();
}

/** Give a player a new name (cleaned up; blank falls back to "Player N"). */
function renamePlayer(id, raw) {
  const name = sanitizeName(raw, defaultName(id));
  if (id === activeId) profileName = name;
  else state = updateProfile(state, id, { name });
  persist();
}

/** Make a profile's data the live game: its settings, collection, stats and look replace the current ones. */
function loadProfile(p) {
  activeId = p.id;
  profileName = p.name;
  stats = p.stats;
  collection = p.collection;
  look = p.look;
  seenStars = p.seenStars;
  tank = p.tank;
  grade = p.grade;
  carriedMissed = [];
  lastHeader = '';
  playSeconds = 0;
  applySettings(p.settings); // also saves, so the new active player is remembered
  look = fitLook(look, unlockLevel());
  tank = fitTank(tank, tankRules());
  drawAngler();
  persist();
  world = newWorld();
}

/** Make another player the active one. */
function switchProfile(id) {
  if (id === activeId) return;
  persist();
  loadProfile(state.profiles.find((q) => q.id === id));
}

/** Erase a player completely: name, settings, collection, stats and look all go back to a fresh start. */
function deleteProfile(id) {
  const fresh = defaultProfile(id);
  if (id === activeId) {
    state = updateProfile(state, id, fresh);
    loadProfile(state.profiles.find((q) => q.id === id));
  } else {
    persist();
    state = updateProfile(state, id, fresh);
    store.save(state);
  }
  announce(`${fresh.name} was deleted.`);
  renderProfiles();
}

/** Run `onDone` when the button has been held down for `ms` (mouse, finger, or Space/Enter). Shows a spinner meanwhile. */
function holdToConfirm(button, ms, onDone) {
  let timer = null;
  const stop = () => {
    clearTimeout(timer);
    timer = null;
    button.classList.remove('holding');
  };
  const start = () => {
    if (timer) return;
    button.classList.add('holding');
    timer = setTimeout(() => {
      stop();
      onDone();
    }, ms);
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    start();
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, stop);
  button.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start();
    }
  });
  button.addEventListener('keyup', stop);
  button.addEventListener('blur', stop);
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  button.addEventListener('click', (e) => e.preventDefault());
}

// --- Dress up ---
let dressTab = 'hair';
function renderCustomize(focus = null) {
  $('customizeBody').innerHTML = customizeHtml({ look, stars: currentStars(), seenStars, tab: dressTab, progress: currentProgress(), unlockAll: settings.unlockAll });
  if (focus) $('customizeBody').querySelector(focus)?.focus();
}
function changeLook(next) {
  look = next;
  drawAngler();
  persist();
}
$('customizeBody').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  const tile = e.target.closest('.tile');
  const swatch = e.target.closest('.swatch');
  const random = e.target.closest('[data-action="random"]');
  if (e.target.closest('#customizeDone')) {
    backFromScreen();
  } else if (random) {
    changeLook(randomOutfit(look, unlockLevel(), Math.random));
    audio.play('click');
    renderCustomize('[data-action="random"]');
  } else if (tab) {
    dressTab = tab.dataset.tab;
    renderCustomize(`.tab[data-tab="${dressTab}"]`);
  } else if (tile) {
    if (tile.getAttribute('aria-disabled') === 'true') return; // still locked
    changeLook(equip(look, tile.dataset.slot, tile.dataset.item || null, unlockLevel()));
    audio.play('click');
    renderCustomize(`.tile[data-slot="${tile.dataset.slot}"][data-item="${tile.dataset.item}"]`);
  } else if (swatch) {
    changeLook(setColor(look, swatch.dataset.color, swatch.dataset.hex));
    audio.play('click');
    renderCustomize(`.swatch[data-color="${swatch.dataset.color}"][data-hex="${swatch.dataset.hex}"]`);
  }
});
$('customizeBody').addEventListener('keydown', (e) => {
  const tab = e.target.closest?.('.tab');
  if (!tab || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  const tabs = [...$('customizeBody').querySelectorAll('.tab')];
  const next = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  dressTab = next.dataset.tab;
  e.preventDefault();
  renderCustomize(`.tab[data-tab="${dressTab}"]`);
});

// --- Aquarium: caught fish swim in a tank you can decorate ---
let aqTab = 'fish';
let aqSheetOpen = false;
function setSheet(open, focusBack = true) {
  aqSheetOpen = open;
  updateAqHint();
  $('aqSheet').hidden = !open;
  $('aqEdit').setAttribute('aria-expanded', String(open));
  if (open) $('aqSheet').querySelector('.tab[aria-selected="true"]')?.focus();
  else if (focusBack) $('aqEdit').focus();
}
let tankFish = []; // the swimmers (see aquarium.js)
let tankFood = [];
let tankUid = 0;
let tankFoodId = 0;
let tankLoop = 0;
let tankLast = 0;
const tankEls = new Map();
const foodEls = new Map();
const speciesOf = () => world.speciesById;
const COFFEE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9h2a3 3 0 0 1 0 6h-2" fill="none" stroke="#1b2a35" stroke-width="2.4"/><path d="M4 8h14v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="#ffffff" stroke="#1b2a35" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 9h12v2H5z" fill="#7d4a1f"/><path d="M8 2c-1 2 1 2 0 4M12 2c-1 2 1 2 0 4" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
function openAquarium(tab = 'fish') {
  aqTab = tab;
  openFrom('aquarium');
}
/** The aquarium's one tutorial hint at a time: add fish first, then feed them. Gone once they have eaten. */
function updateAqHint() {
  const el = $('aqHint');
  if (!el) return;
  let text = '';
  let up = false;
  if (aqSheetOpen) text = '';
  else if (!Object.keys(collection.counts).length) text = 'Catch a fish first, then it can live in your tank!';
  else if (fishInTank(tank) === 0) { text = 'Click the castle to add fish and decorations!'; up = true; }
  else if (!settings.seenFeedTip) text = 'Click the tank to drop fish food!';
  el.hidden = !text;
  el.classList.toggle('up', up);
  const arrows = (mark) => (text.startsWith('Catch') ? '' : `<span class="arrows" aria-hidden="true">${mark} ${mark} ${mark}</span>`);
  el.innerHTML = text ? `${arrows(up ? '\u25b2' : '\u25bc')}<span>${text}</span>${arrows(up ? '\u25b2' : '\u25bc')}` : '';
}
function renderAqSlots() {
  const stars = unlockLevel();
  const progress = slotProgress(stars, settings.unlockAll ? 0 : currentProgress().fraction);
  $('aqSlots').innerHTML = slotsHtml({ used: fishInTank(tank), progress });
  $('aqPill').innerHTML = pillHtml({ used: fishInTank(tank), slots: progress.slots });
  updateAqHint();
}
function renderAqPanel(focus = null) {
  $('aqTabs').innerHTML = aquariumTabsHtml(aqTab);
  const stars = unlockLevel();
  $('aqPanel').innerHTML = aquariumPanelHtml({ tab: aqTab, tank, collection, roster, stars: currentStars(), open: stars, slots: tankSlots(stars) });
  if (aqTab === 'collection' && collection.unseen.length) {
    collection = markAllSeen(collection);
    persist();
  }
  if (focus) $('aquariumBody').querySelector(focus)?.focus();
}
/** Make the swimmers match the fish counts: keep the ones already swimming, add or remove the rest. */
/** The floor of the tank in model units. A tall (portrait) tank has more water above the same sand, so fish get more room to swim. */
function tankFloor() {
  const el = $('tank');
  if (!el || !el.clientWidth) return FLOOR_Y;
  const height = (el.clientHeight / el.clientWidth) * TANK_W;
  return Math.max(FLOOR_Y, height - (TANK_H - FLOOR_Y));
}
function syncTankFish() {
  const keep = [];
  const seen = {};
  for (const f of tankFish) {
    seen[f.speciesId] = (seen[f.speciesId] ?? 0) + 1;
    if (seen[f.speciesId] <= (tank.fish[f.speciesId] ?? 0)) keep.push(f);
  }
  const missing = {};
  for (const [id, n] of Object.entries(tank.fish)) if (n > (seen[id] ?? 0) && n - Math.min(seen[id] ?? 0, n) > 0) missing[id] = n - Math.min(seen[id] ?? 0, n);
  const added = createTankFish({ ...tank, fish: missing }, speciesOf(), rng, tankFloor()).map((f) => ({ ...f, uid: ++tankUid }));
  tankFish = [...keep, ...added];
  for (const [uid, el] of tankEls) {
    if (!tankFish.some((f) => f.uid === uid)) {
      el.remove();
      tankEls.delete(uid);
    }
  }
}
/** Put the chosen glass frame around the tank (the water sits in a window inside it). */
function applyFrame() {
  // Fit the whole frame into the space under the buttons. A tall space (a phone held upright) gets taller water, with the border keeping its size.
  const stage = $('aqStage');
  const flat = frameLayout(tank.items.frame);
  let extra = 0;
  if (stage?.clientWidth && stage.clientHeight) extra = Math.min(250 * 2.5, Math.max(0, flat.W / (stage.clientWidth / stage.clientHeight) - flat.H));
  const lay = frameLayout(tank.items.frame, extra);
  const box = $('tankFrame');
  box.style.setProperty('--fw', lay.W);
  box.style.setProperty('--fh', lay.H);
  box.style.setProperty('--wt', lay.top);
  Object.assign($('tank').style, { left: `${lay.left}%`, top: `${lay.top}%`, width: `${lay.width}%`, height: `${lay.height}%` });
  $('frameArt').innerHTML = frameSvg(lay.id, { uid: 'main', extra });
}
// The tank follows the window: turning the phone or resizing the window refits the frame.
let frameRefit = 0;
window.addEventListener('resize', () => {
  if (screen !== 'aquarium') return;
  cancelAnimationFrame(frameRefit);
  frameRefit = requestAnimationFrame(applyFrame);
});
function renderAquarium() {
  tank = fitTank(tank, tankRules());
  $('aquariumBody').innerHTML = aquariumShellHtml();
  $('tankScene').innerHTML = tankSceneSvg(tank.items);
  applyFrame();
  if (reduceMotion()) $('tankScene').querySelector('svg')?.pauseAnimations?.();
  tankEls.clear();
  foodEls.clear();
  tankFish = [];
  tankFood = [];
  aqSheetOpen = false;
  renderAqSlots();
  renderAqPanel();
  syncTankFish();
  cancelAnimationFrame(tankLoop);
  tankLast = 0;
  tankLoop = requestAnimationFrame(tankFrame);
}
function paintTank() {
  const tankEl = $('tank');
  if (!tankEl) return;
  const k = tankEl.clientWidth / TANK_W;
  const layer = $('tankFish');
  for (const f of tankFish) {
    const species = speciesOf()[f.speciesId];
    let el = tankEls.get(f.uid);
    if (!el) {
      el = document.createElement('div');
      el.className = 'tank-fish';
      el.innerHTML = fishStyledSvg(species, 'arcade', { pxPerUnit: TANK_PX_PER_UNIT });
      el.setAttribute('aria-hidden', 'true');
      layer.append(el);
      tankEls.set(f.uid, el);
    }
    const { w, h } = tankFishBox(species, f.growth);
    el.classList.toggle('zoom', f.boost > 0);
    el.style.width = `${w * k}px`;
    el.style.height = `${h * k}px`;
    el.style.transform = `translate(${(f.x - w / 2) * k}px, ${(f.y - h / 2) * k}px) scaleX(${f.dir < 0 ? -1 : 1})`;
  }
  for (const p of tankFood) {
    let el = foodEls.get(p.id);
    if (!el) {
      el = document.createElement('div');
      el.className = `food${p.kind === 'coffee' ? ' coffee' : ''}`;
      if (p.kind === 'coffee') el.innerHTML = COFFEE_SVG;
      layer.append(el);
      foodEls.set(p.id, el);
    }
    el.classList.toggle('eaten', !!p.eating); // shakes while a fish is eating it
    // Food and coffee are sized in tank units, so they grow and shrink with the tank like the fish do.
    const size = p.kind === 'coffee' ? COFFEE_UNITS * k : Math.max(5, FOOD_UNITS * k);
    el.style.width = el.style.height = `${size}px`;
    el.style.transform = `translate(${p.x * k - size / 2}px, ${p.y * k - size / 2}px)`;
  }
  for (const [id, el] of foodEls) {
    if (!tankFood.some((p) => p.id === id)) {
      foodEls.delete(id);
      el.remove();
    }
  }
}
const FOOD_UNITS = 4; // a pinch of food is this wide in tank units
const COFFEE_UNITS = 17;
function tankFrame(ts) {
  if (screen !== 'aquarium') return;
  const dt = tankLast ? Math.min(0.05, (ts - tankLast) / 1000) : 0;
  tankLast = ts;
  const floorY = tankFloor();
  tankFood = stepFood(tankFood, dt, floorY);
  const next = stepTank(tankFish, speciesOf(), { rng, food: tankFood, floorY }, dt);
  tankFish = next.fish;
  tankFood = next.food;
  if (!settings.seenFeedTip && tankFish.some((f) => f.growth > 1)) {
    applySettings({ ...settings, seenFeedTip: true }); // a fish ate: the feeding hint has done its job
    updateAqHint();
  }
  paintTank();
  tankLoop = requestAnimationFrame(tankFrame);
}
function dropTankFood(x) {
  tankFood = dropFood(tankFood, x, ++tankFoodId, pickFoodKind(rng));
  audio.play('click');
}
$('aquariumBody').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  const tile = e.target.closest('.tile');
  const counter = e.target.closest('.ct-btn');
  const edit = e.target.closest('#aqEdit');
  const tankEl = e.target.closest('#tank');
  if (aqSheetOpen && !e.target.closest('#aqSheet, #aqEdit, #aqPill, #aquariumDone')) {
    setSheet(false, false); // a click outside the box closes it (and does not drop food)
  } else if (e.target.closest('#aquariumDone')) {
    backFromScreen();
  } else if (e.target.closest('#aqPill')) {
    if (!aqSheetOpen) setSheet(true);
  } else if (edit) {
    setSheet(!aqSheetOpen);
  } else if (e.target.closest('#aqReset')) {
    tankFish = tankFish.map((f) => ({ ...f, growth: 1 }));
    audio.play('click');
  } else if (e.target.closest('#aqSheetClose')) {
    setSheet(false);
  } else if (tab) {
    aqTab = tab.dataset.tab;
    renderAqPanel(`.tab[data-tab="${aqTab}"]`);
  } else if (counter) {
    const id = counter.dataset.fish;
    const now = tank.fish[id] ?? 0;
    tank = setFishCount(tank, id, now + Number(counter.dataset.dir), tankRules());
    persist();
    syncTankFish();
    renderAqSlots();
    renderAqPanel(`.ct-btn[data-fish="${id}"][data-dir="${counter.dataset.dir}"]:not([disabled]), .ct-btn[data-fish="${id}"]:not([disabled])`);
    audio.play('click');
  } else if (tile) {
    if (tile.getAttribute('aria-disabled') === 'true') return; // still locked
    tank = equipTank(tank, tile.dataset.tankSlot, tile.dataset.item || null, unlockLevel());
    persist();
    $('tankScene').innerHTML = tankSceneSvg(tank.items);
    applyFrame();
    audio.play('click');
    renderAqPanel(`.tile[data-tank-slot="${tile.dataset.tankSlot}"][data-item="${tile.dataset.item}"]`);
  } else if (tankEl) {
    const r = tankEl.getBoundingClientRect();
    dropTankFood(((e.clientX - r.left) / r.width) * TANK_W);
  }
});
$('aquariumBody').addEventListener('keydown', (e) => {
  const tab = e.target.closest?.('.tab');
  if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    const tabs = [...$('aquariumBody').querySelectorAll('.tab')];
    aqTab = tabs[(tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].dataset.tab;
    e.preventDefault();
    renderAqPanel(`.tab[data-tab="${aqTab}"]`);
  } else if (e.target.id === 'tank' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    dropTankFood(TANK_W * (0.15 + rng() * 0.7)); // keyboard players drop food somewhere along the top
  }
});

// Settings are for parents: a grown-up question stands in the way of small fingers.
let gateChallenge = null;
let gateFrom = null;
function openSettingsGated() {
  gateFrom = screen;
  showScreen('gate');
}
function startGate() {
  gateChallenge = parentChallenge(rng);
  $('gateQuestion').textContent = gateChallenge.text;
  $('gateAnswer').value = '';
  $('gateError').textContent = '';
}
function cancelGate() {
  if (gateFrom) showScreen(gateFrom);
  else closeScreen();
}
$('gateCancel').addEventListener('click', cancelGate);
$('gateForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (Number($('gateAnswer').value.trim()) === gateChallenge.answer) {
    screenBeforeSettings = gateFrom;
    showScreen('settings');
  } else {
    startGate();
    $('gateError').textContent = 'Not quite. Try again.';
    $('gateAnswer').focus();
  }
});

function openFrom(name) {
  // Settings and collection can be opened from the menu or from the game; "Done" goes back to where it was opened.
  screenBeforeSettings = screen;
  showScreen(name);
}
function backFromScreen() {
  const back = screenBeforeSettings;
  screenBeforeSettings = null;
  if (back === 'menu') showScreen('menu');
  else closeScreen();
}

$('menuPlay').addEventListener('click', closeScreen);
// Clicking outside the start/switch-player card carries on with the chosen player, like Play.
let pressedBackdrop = false;
$('screen-menu').addEventListener('pointerdown', (e) => { pressedBackdrop = e.target === $('screen-menu'); });
$('screen-menu').addEventListener('click', (e) => {
  if (e.target === $('screen-menu') && pressedBackdrop) closeScreen();
  pressedBackdrop = false;
});
$('menuCollection').addEventListener('click', () => openAquarium());
$('menuDress').addEventListener('click', () => openFrom('customize'));
$('versionLabel').textContent = `v${VERSION}`;

// Full screen (Android, desktop and iPad; iPhone Safari has no such API, so there the game can be added to the Home Screen instead).
const fsRoot = document.documentElement;
const fsRequest = fsRoot.requestFullscreen ?? fsRoot.webkitRequestFullscreen;
const fsActive = () => Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
function toggleFullscreen() {
  if (fsActive()) (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document);
  else {
    const r = fsRequest?.call(fsRoot, { navigationUI: 'hide' });
    r?.catch?.(() => {});
  }
}
function paintFullscreen() {
  const label = fsActive() ? 'Exit full screen' : 'Full screen';
  for (const id of ['drawerFull', 'menuFull']) {
    const b = $(id);
    b.hidden = !fsRequest;
    b.querySelector('span').textContent = label;
  }
}
for (const id of ['drawerFull', 'menuFull']) $(id).addEventListener('click', toggleFullscreen);
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, paintFullscreen);
paintFullscreen();
$('chip').addEventListener('click', () => openAquarium('collection'));
$('menuSettings').addEventListener('click', openSettingsGated);

// --- How to play: the whole tutorial, step by step ---
const FRESH_HINTS = { seenIntro: false, seenStarTip: false, seenAnswerTip: false, seenFeedTip: false };
let howToPage = 0;
function renderHowTo(page) {
  howToPage = Math.min(PAGES.length - 1, Math.max(0, page));
  $('howtoBody').innerHTML = howToHtml(howToPage);
  const last = howToPage === PAGES.length - 1;
  $('howtoBack').hidden = howToPage === 0;
  $('howtoNext').hidden = last;
  $('howtoReplay').hidden = !last;
  $('howtoDone').hidden = !last;
}
$('howtoBack').addEventListener('click', () => { renderHowTo(howToPage - 1); $('howtoNext').focus(); });
$('howtoNext').addEventListener('click', () => { renderHowTo(howToPage + 1); ($('howtoNext').hidden ? $('howtoDone') : $('howtoNext')).focus(); });
$('howtoDone').addEventListener('click', backFromScreen);
$('howtoReplay').addEventListener('click', () => {
  applySettings({ ...settings, ...FRESH_HINTS }); // the same steps again, right on the pond
  backFromScreen();
});

// --- Side drawer menu (the button in the top right corner) ---
let drawerOpen = false;
function setDrawer(open) {
  drawerOpen = open && !session; // never during a fight
  $('drawer').classList.toggle('open', drawerOpen);
  $('dim').hidden = !drawerOpen;
  $('btnMenu').setAttribute('aria-expanded', String(drawerOpen));
  $('drawer').inert = !drawerOpen;
  if (drawerOpen) $('drawerPlay').focus({ preventScroll: true }); // scrolling to the off-screen drawer is what made the page jerk
  else if (!screen) $('btnMenu').focus?.();
}
setDrawer(false);
$('soundState').textContent = settings.sound ? 'On' : 'Off';
$('drawerSound').classList.toggle('off', !settings.sound);
$('btnMenu').addEventListener('click', () => setDrawer(!drawerOpen));
$('dim').addEventListener('click', () => setDrawer(false));
$('drawerPlay').addEventListener('click', () => setDrawer(false));
$('drawerSound').addEventListener('click', () => applySettings({ ...settings, sound: !settings.sound }));
$('drawerHints').addEventListener('click', () => {
  setDrawer(false);
  openFrom('howto');
});
$('btnCollection').addEventListener('click', () => { setDrawer(false); openAquarium(); });
$('btnDress').addEventListener('click', () => { setDrawer(false); openFrom('customize'); });
$('btnSettings').addEventListener('click', () => { setDrawer(false); openSettingsGated(); });
$('drawerSwitch').addEventListener('click', () => { setDrawer(false); showScreen('menu'); });
$('settingsDone').addEventListener('click', backFromScreen);
$('breakContinue').addEventListener('click', () => {
  playSeconds = 0;
  closeScreen();
});
$('breakDone').addEventListener('click', () => {
  playSeconds = 0;
  showScreen('menu');
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawerOpen) setDrawer(false);
  else if (e.key === 'Escape' && screen === 'gate') cancelGate();
  else if (e.key === 'Escape' && screen === 'aquarium' && aqSheetOpen) setSheet(false);
  else if (e.key === 'Escape' && (screen === 'settings' || screen === 'aquarium' || screen === 'customize' || screen === 'howto')) backFromScreen();
});

// --- Settings form ---
function buildLevelOptions() {
  const group = $('levelGroup');
  for (const level of LEVELS) {
    const p = presets[level];
    const label = document.createElement('label');
    label.className = 'opt';
    label.innerHTML = `<input type="radio" name="level" value="${level}"> <span>${p.label} <small>${p.description}</small></span>`;
    group.append(label);
  }
}
buildLevelOptions();

function syncSettingsForm() {
  for (const el of document.querySelectorAll('input[name="level"]')) el.checked = el.value === settings.level;
  for (const el of document.querySelectorAll('.set-op')) el.checked = settings.operations.includes(el.value);
  for (const el of document.querySelectorAll('input[name="choices"]')) el.checked = el.value === String(settings.choices);
  $('setRelaxed').checked = settings.relaxed;
  $('setAssist').checked = settings.assist;
  $('setUnlockAll').checked = settings.unlockAll;
  $('setBreak').value = String(settings.breakMinutes);
  $('setSound').checked = settings.sound;
  $('setVolume').value = String(Math.round(settings.volume * 10));
  $('volumeText').textContent = `${Math.round(settings.volume * 100)}%`;
  $('setFishScale').value = String(Math.round(settings.fishScale * 100));
  $('fishScaleText').textContent = `${Math.round(settings.fishScale * 100)}%`;
  $('setReadAloud').checked = settings.readAloud;
  $('setReadAloud').disabled = !speaker.available;
  populateVoices();
  $('setName').value = profileName;
  $('settingsWho').textContent = `(${profileName})`;
  $('statsBody').innerHTML = statsHtml(stats);
}

function applySettings(next) {
  settings = sanitizeSettings(next);
  speaker.setVoice(settings.voice);
  $('soundState').textContent = settings.sound ? 'On' : 'Off';
  $('drawerSound').classList.toggle('off', !settings.sound);
  $('drawerSound').setAttribute('aria-pressed', String(settings.sound));
  applyFishScale();
  world = { ...world, assist: settings.assist };
  audio.setEnabled(settings.sound);
  audio.setVolume(settings.volume);
  if (!settings.readAloud) speaker.cancel();
  persist();
}

$('screen-settings').addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'setName') {
    profileName = sanitizeName(t.value, defaultName(activeId));
    t.value = profileName;
    $('settingsWho').textContent = `(${profileName})`;
    persist();
    return;
  }
  if (t.name === 'level') applySettings({ ...settings, level: t.value });
  else if (t.classList.contains('set-op')) {
    const ops = [...document.querySelectorAll('.set-op:checked')].map((el) => el.value);
    if (!ops.length) t.checked = true; // always keep at least one operation
    else applySettings({ ...settings, operations: ops });
  } else if (t.name === 'choices') applySettings({ ...settings, choices: t.value === 'auto' ? 'auto' : Number(t.value) });
  else if (t.id === 'setRelaxed') applySettings({ ...settings, relaxed: t.checked });
  else if (t.id === 'setAssist') applySettings({ ...settings, assist: t.checked });
  else if (t.id === 'setUnlockAll') {
    applySettings({ ...settings, unlockAll: t.checked });
    look = fitLook(look, unlockLevel()); // turning it off puts locked items back
    drawAngler();
    persist();
  }
  else if (t.id === 'setBreak') applySettings({ ...settings, breakMinutes: Number(t.value) });
  else if (t.id === 'setSound') applySettings({ ...settings, sound: t.checked });
  else if (t.id === 'setReadAloud') applySettings({ ...settings, readAloud: t.checked });
  else if (t.id === 'setVoice') { applySettings({ ...settings, voice: t.value }); speaker.speak('What is seven plus five?'); }
});
/** Fill the Voice list with the English voices on this device (best first); the first entry picks automatically. */
function populateVoices() {
  const select = $('setVoice');
  const voices = speaker.voices();
  select.innerHTML = '';
  select.append(new Option(voices.length ? `Automatic (${voices[0].name})` : 'Automatic', ''));
  for (const v of voices) select.append(new Option(`${v.name}${v.localService ? '' : ' (online)'}`, v.name));
  select.value = voices.some((v) => v.name === settings.voice) ? settings.voice : '';
  select.disabled = !speaker.available || voices.length === 0;
  $('testVoice').disabled = !speaker.available;
}
window.speechSynthesis?.addEventListener?.('voiceschanged', populateVoices);
$('testVoice').addEventListener('click', () => { speaker.unlock(); speaker.speak('What is seven plus five? Is it eleven, twelve, or thirteen?'); });
$('showHints').addEventListener('click', () => {
  applySettings({ ...settings, ...FRESH_HINTS });
  $('showHints').textContent = 'The hints will show on your next cast';
});
$('setFishScale').addEventListener('input', (e) => {
  applySettings({ ...settings, fishScale: Number(e.target.value) / 100 });
  $('fishScaleText').textContent = `${Math.round(settings.fishScale * 100)}%`;
});
$('setVolume').addEventListener('input', (e) => {
  applySettings({ ...settings, volume: Number(e.target.value) / 10 });
  $('volumeText').textContent = `${Math.round(settings.volume * 100)}%`;
});
$('setVolume').addEventListener('change', () => audio.play('correct')); // a sample at the new volume

$('resetProgress').addEventListener('click', () => {
  if (!window.confirm(`Start ${profileName} over? Their fish collection, stars and unlocked outfits are erased. Their settings stay.`)) return;
  collection = emptyCollection();
  stats = emptyStats();
  carriedMissed = [];
  look = fitLook(look, unlockLevel()); // stars are gone, so back to the starter outfits (colors stay)
  seenStars = 0;
  tank = fitTank({ ...tank, touched: false }, tankRules());
  drawAngler();
  persist();
  syncSettingsForm();
});

// --- Input ---
let pointer = null;
let click = false;
function toWorld(e, liftPx = 0) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY - liftPx;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return { x: p.x, y: p.y };
}
// A finger holds the hook above the fingertip, so it never hides what it is steering.
const isTouch = (e) => e.pointerType === 'touch';
const lift = (e) => (isTouch(e) ? FINGER_LIFT_PX : 0);
svg.addEventListener('pointermove', (e) => {
  pointer = toWorld(e, lift(e));
  keyPointer = null; // the mouse or finger takes over from the keyboard
});
svg.addEventListener('pointerleave', (e) => {
  if (!isTouch(e)) pointer = null;
});
svg.addEventListener('pointercancel', () => {
  pointer = null;
});
svg.addEventListener('pointerdown', (e) => {
  if (!session && !screen && e.target.closest?.('#angler .idle')) {
    // Tapping the angler opens Dress up instead of casting.
    e.preventDefault?.();
    setDrawer(false);
    openFrom('customize');
    return;
  }
  pointer = toWorld(e, lift(e));
  if (!isTouch(e)) {
    click = true; // a mouse click casts
    return;
  }
  if (world.hook.phase === 'idle') click = true; // a finger casts the moment it lands
});
const endGesture = (e) => {
  if (!isTouch(e)) return;
  pointer = null; // finger up: the hook sinks straight down until the next touch
};
svg.addEventListener('pointerup', endGesture);
// Keyboard play: arrow keys steer a virtual pointer, Space casts, 1 to 4 answer.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const heldArrows = new Set();
let keyPointer = null;
const KEY_SPEED = 320; // scene units per second
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (screen || e.metaKey || e.ctrlKey || e.altKey) return;
  const onPage = e.target === document.body || e.target === svg;
  if (e.key in ARROWS && onPage) {
    heldArrows.add(e.key);
    e.preventDefault();
    return;
  }
  if ((e.key === ' ' || e.key === 'Enter') && onPage) {
    click = true;
    e.preventDefault();
    return;
  }
  const n = Number(e.key);
  if (Number.isInteger(n) && n >= 1) answerWith(n - 1);
});
window.addEventListener('keyup', (e) => heldArrows.delete(e.key));
window.addEventListener('blur', () => heldArrows.clear());
// Sound and speech must be unlocked by a tap or key (iPhones are strict about which events count).
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  window.addEventListener(type, () => {
    audio.unlock();
    speaker.unlock();
  }, { passive: true });
}
document.addEventListener('click', (e) => {
  const button = e.target.closest?.('button');
  if (button && !button.classList.contains('choice') && button.id !== 'hearIt') audio.play('click');
});

/** Say the question, lighting up each number, operation and answer as the voice reaches it. */
function speakQuestion(q) {
  const plan = questionSpeechPlan(q);
  speaker.speak(plan.text, {
    ranges: plan.ranges,
    onRange: (id) => {
      for (const el of document.querySelectorAll('#panel .speaking')) el.classList.remove('speaking');
      if (id) for (const el of document.querySelectorAll(`#panel [data-hl="${id}"]`)) el.classList.add('speaking');
    },
  });
}
$('hearIt').addEventListener('click', () => {
  if (session) speakQuestion(session.question);
});
$('letgo').addEventListener('click', () => {
  if (!session || session.result) return;
  world = releaseFish(world);
  endSession();
});

function answerWith(index) {
  if (!session) return;
  const before = session;
  session = chooseAnswer(session, index, generator);
  const answered = session.stats.correct > before.stats.correct || session.stats.wrong > before.stats.wrong;
  if (answered && !settings.seenAnswerTip) applySettings({ ...settings, seenAnswerTip: true });
  if (answered) {
    stats = recordAnswer(stats, before.question.op, before.question.text, session.stats.correct > before.stats.correct);
    persist();
  }
  if (session.stats.correct > before.stats.correct) {
    audio.play('correct');
    const cheer = streakCheer(session.stats.streak);
    if (cheer) celebrateStreak(cheer);
  }
  else if (session.stats.wrong > before.stats.wrong) audio.play('wrong');
}

// --- Fight lifecycle ---
function startSession() {
  if (!settings.seenIntro) applySettings({ ...settings, seenIntro: true }); // they have found their way: stop the hints
  const fish = hookedFish(world);
  const species = world.speciesById[fish.speciesId];
  generator = createGenerator(generatorSettings(settings), rng);
  setDrawer(false);
  session = { ...createSession({ species, tuning, relaxed: settings.relaxed, generator, missed: carriedMissed }), uid: ++sessionCount };
  builtQuestion = null;
}

let carriedMissed = []; // wrong answers carry over to the next fish
function endSession() {
  speaker.cancel();
  carriedMissed = session?.missed ?? [];
  session = null;
  generator = null;
  builtQuestion = null;
  $('panel').hidden = true;
  $('banner').hidden = true;
}

function finishSession() {
  if (session.result === 'caught' && hookedFish(world)) world = catchFish(world);
  else world = releaseFish(world);
  endSession();
}

// --- First-time hints: shown until the first fish bites ---
const coarse = window.matchMedia?.('(pointer: coarse)').matches;
function drawCoach() {
  const el = $('coach');
  const show = !settings.seenIntro && !screen && !session;
  el.hidden = !show;
  if (!show) return;
  const text = world.hook.phase === 'idle'
    ? `${coarse ? 'Tap' : 'Click'} the water to cast your line!`
    : `Steer the hook to a fish. ${coarse ? 'Drag your finger' : 'Move the mouse or use the arrow keys'}!`;
  if ($('coachText').textContent !== text) $('coachText').textContent = text;
}

// The one-time note about stars and Dress up (with a reminder for parents), shown after the first catch.
function drawStarTip() {
  const show = settings.seenIntro && !settings.seenStarTip && Object.keys(collection.counts).length > 0 && !screen && !session && !drawerOpen;
  if ($('starTip').hidden === !show) return;
  $('starTip').hidden = !show;
}
function dismissStarTip() {
  applySettings({ ...settings, seenStarTip: true });
  $('starTip').hidden = true;
}
$('tipOk').addEventListener('click', dismissStarTip);
$('tipDress').addEventListener('click', () => {
  dismissStarTip();
  openFrom('customize');
});

// --- Panel and banner ---
/** Float the tutorial bubble to the right of the answer buttons, pointing at them. False when there is no room. */
function placeAnswerTip(text) {
  const el = $('answerTip');
  const st = stageEl.getBoundingClientRect();
  const c = $('choices').getBoundingClientRect();
  const left = c.right - st.left + 16;
  const width = Math.min(240, st.width - left - 10);
  if (width < 150 || c.height === 0) return false;
  el.hidden = false;
  if ($('answerTipText').textContent !== text) $('answerTipText').textContent = text;
  el.style.left = `${left}px`;
  el.style.width = `${width}px`;
  el.style.top = `${c.top - st.top + c.height / 2 - el.offsetHeight / 2}px`;
  return true;
}
function answerTip(choices) {
  const keys = Array.from({ length: Math.min(4, choices) }, (_, i) => i + 1).join(', ').replace(/, (\d)$/, ' or $1');
  return `${coarse ? 'Tap' : 'Click'} the right answer!${coarse ? '' : ` Or press ${keys}.`}`;
}
let builtQuestion = null;
let tubeFor = null; // the fight whose fish is drawn in the progress tube
const ENCOURAGE = ['Nice!', 'Great!', 'Got it!', 'Yes!', 'Awesome!'];

function drawPanel() {
  const panel = $('panel');
  panel.hidden = !session;
  if (!session) {
    $('angler').classList.remove('fighting', 'cheer');
    $('streak').hidden = true;
    $('answerTip').hidden = true;
    return;
  }
  const q = session.question;
  if (builtQuestion !== q) {
    builtQuestion = q;
    $('question').innerHTML = `<span>${q.parts ? q.parts.map((part, i) => `<span class="qp" data-hl="q${i}">${part.text}</span>`).join(' ') : q.text}</span><span>= ?</span>`;
    $('question').classList.toggle('long', q.text.length > 6);
    $('choices').classList.toggle('four', q.choices.length > 3);
    $('choices').innerHTML = '';
    q.choices.forEach((value, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.innerHTML = `<span class="key">${i + 1}</span>${value}`;
      b.dataset.hl = `c${i}`;
      b.addEventListener('click', () => answerWith(i));
      $('choices').append(b);
    });
    if (settings.readAloud && !screen) speakQuestion(q);
  }
  [...$('choices').children].forEach((b, i) => {
    b.classList.toggle('locked', isLocked(session, i));
    b.classList.toggle('hint', session.hintRemaining > 0 && i === q.correctIndex);
    b.setAttribute('aria-disabled', isLocked(session, i) ? 'true' : 'false');
  });

  const pct = Math.round(session.fight.progress * 100);
  panel.style.setProperty('--p', session.fight.progress.toFixed(3));
  $('meter').setAttribute('aria-valuenow', String(pct));
  panel.classList.toggle('draining', isDraining(session));
  panel.classList.toggle('done', Boolean(session.result));
  $('angler').classList.toggle('fighting', !session.result);
  $('angler').classList.toggle('cheer', session.result === 'caught');
  panel.classList.toggle('flash-correct', session.flash?.kind === 'correct');
  panel.classList.toggle('flash-wrong', session.flash?.kind === 'wrong');

  const species = world.speciesById[session.speciesId];
  if (tubeFor !== session.uid) {
    tubeFor = session.uid;
    $('tubeFish').innerHTML = fishStyledSvg(species, 'arcade', { pxPerUnit: 0.5 }).replace(/ width="[^"]*" height="[^"]*"/, '');
  }
  // The very first fight: say how to answer, right where the answers are.
  const teaching = !settings.seenAnswerTip && !session.result && session.stats.correct + session.stats.wrong === 0;
  let hint = teaching ? answerTip(q.choices.length) : `Reel in the ${species.name}!`;
  if (session.result) hint = '';
  else if (session.flash?.kind === 'correct') hint = ENCOURAGE[session.stats.correct % ENCOURAGE.length];
  else if (session.hintRemaining > 0) hint = `Not quite: ${q.text} = ${q.answer}`;
  else if (isDraining(session)) hint = 'The fish is pulling back...';
  else if (session.stats.correct > 0) hint = `Keep going! (${species.name})`;
  $('panelHint').textContent = hint;
  const tipOn = teaching && hint === answerTip(q.choices.length);
  // The first-fight hint floats beside the answers and points at them; on a narrow screen with no room it goes in the panel.
  const floating = tipOn && placeAnswerTip(hint);
  if (!floating) $('answerTip').hidden = true;
  if (floating) $('panelHint').textContent = `Reel in the ${species.name}!`;
  $('panelHint').classList.toggle('tip', tipOn && !floating);
  $('panelHint').classList.toggle('tutor', tipOn && !floating); // tutorial text always uses the shared bobbing bubble style
  announce(hint);
  $('letgo').hidden = Boolean(session.result);
  $('hearIt').hidden = !speaker.available || Boolean(session.result);
}

let bannerShownFor = null;
function drawBanner() {
  const banner = $('banner');
  if (!session?.result) {
    banner.hidden = true;
    bannerShownFor = null;
    return;
  }
  if (bannerShownFor === session.uid) return;
  bannerShownFor = session.uid;
  const species = world.speciesById[session.speciesId];
  const caught = session.result === 'caught';
  banner.hidden = false;
  banner.classList.toggle('escaped', !caught);
  if (caught) {
    const count = collection.counts[species.id] ?? 1; // already includes this catch
    $('bannerTitle').textContent = `You caught a ${species.name}!`;
    const gained = progression.xpPerSize[species.sizeClass] ?? 1;
    const xpNow = currentXp();
    const starsBefore = starProgress(xpNow - gained, progression).stars;
    const starsNow = starProgress(xpNow, progression).stars;
    const unlocked = settings.unlockAll
      ? []
      : [
          ...newlyUnlocked(starsBefore, starsNow).map((u) => ({ name: u.item.name, art: itemPreviewSvg(look, u.slot, u.item.id) })),
          ...tankUnlocked(starsBefore, starsNow).map((u) => ({ name: u.item.name, art: tankItemSvg(u.slot, u.item.id), tank: true })),
        ];
    const newSlots = settings.unlockAll ? 0 : tankSlots(starsNow) - tankSlots(starsBefore);
    $('bannerSub').textContent = `${count === 1 ? 'New fish!' : `You have caught ${count} ${species.name} so far.`} +${gained} XP${starsNow > starsBefore ? ` \u2605 Star level ${starsNow}!` : ''}`;
    const shown = unlocked.slice(0, 3);
    const hasAny = shown.length > 0 || newSlots > 0;
    $('bannerUnlock').hidden = !hasAny;
    $('bannerUnlock').innerHTML = hasAny
      ? `<div class="unlock-head">New unlocks!</div>${shown.length ? `<div class="unlock-items">${shown.map((u) => `<span class="unlock-item"><span class="unlock-art${u.tank ? ' water' : ''}">${u.art}</span><span>${u.name}</span></span>`).join('')}</div>` : ''}${unlocked.length > 3 ? `<div class="unlock-more">and ${unlocked.length - 3} more</div>` : ''}${newSlots > 0 ? '<div class="unlock-more">+1 fish slot for your aquarium!</div>' : ''}`
      : '';
    const fish = hookedFish(world);
    if (fish && !reduceMotion()) spawnConfetti(fish.x, fish.y);
  } else {
    $('bannerUnlock').hidden = true;
    $('bannerTitle').textContent = 'It got away!';
    $('bannerSub').textContent = "Don't worry, it'll be back!";
  }
  announce(`${$('bannerTitle').textContent} ${$('bannerSub').textContent}`);
}

// A streak of right answers: a badge pops over the question, a chime plays, and confetti bursts from the tube.
function celebrateStreak(text) {
  const badge = $('streak');
  badge.textContent = `\u2605 ${text}`;
  badge.hidden = false;
  badge.classList.remove('show');
  void badge.offsetWidth; // restart the animation
  badge.classList.add('show');
  clearTimeout(celebrateStreak.timer);
  celebrateStreak.timer = setTimeout(() => { badge.hidden = true; }, 2200);
  audio.play('chime');
  const tube = $('meter').getBoundingClientRect();
  const st = $('stage').getBoundingClientRect();
  confettiAtPercent(((tube.left + tube.width / 2 - st.left) / st.width) * 100, ((tube.top + tube.height * 0.45 - st.top) / st.height) * 100);
}

// Confetti burst over a world position. Uses the current view to find where that is on screen.
const CONFETTI_COLORS = ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#D55E00', '#CC79A7'];
function spawnConfetti(wx, wy) {
  confettiAtPercent(((wx - view.x) / view.w) * 100, ((wy - view.y) / view.h) * 100);
}
function confettiAtPercent(left, top) {
  const layer = $('confetti');
  for (let i = 0; i < 22; i++) {
    const el = document.createElement('i');
    const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 8 + Math.random() * 14;
    el.style.left = `${left}%`;
    el.style.top = `${top}%`;
    el.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}cqw`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist * 0.8 + 4}cqw`);
    el.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    layer.append(el);
    setTimeout(() => el.remove(), 1700);
  }
}

// --- Status line and header ---
const STATUS = coarse
  ? {
      idle: 'Tap the water to cast.',
      sinking: 'Drag to steer to a fish. Sides send the hook home.',
      rising: 'Bringing the hook back up. No harm done!',
      hooked: 'Answer the math to reel it in!',
    }
  : {
  idle: 'Click or press Space to cast.',
  sinking: 'Steer with the mouse or arrow keys. Sides and bottom send the hook home.',
  rising: 'Bringing the hook back up. No harm done!',
  hooked: 'Answer the math to reel it in! You can click an answer or press 1, 2, 3 or 4.',
};
let lastHeader = '';
function updateStatus() {
  const fighting = Boolean(session);
  document.body.classList.toggle('fighting', fighting); // the pop-up takes over: no corner button, counter or hint
  $('statusText').textContent = fighting ? '' : STATUS[world.hook.phase] ?? '';
  const unseen = collection.unseen.length;
  const progress = currentProgress();
  const stars = progress.stars;
  const fresh = settings.unlockAll ? 0 : newlyUnlocked(seenStars, stars).length;
  const header = `${world.caught.length}|${unseen}|${stars}|${progress.into}|${fresh}`;
  if (header !== lastHeader) {
    lastHeader = header;
    $('caught').innerHTML = `Caught <b>${world.caught.length}</b>`;
    $('starsChip').innerHTML = `\u2605 <b>${stars}</b>`;
    $('xpFill').style.width = `${Math.round(progress.fraction * 100)}%`;
    $('chip').setAttribute('aria-label', `Caught ${world.caught.length} fish. ${stars} ${stars === 1 ? 'star' : 'stars'}, ${progress.into} of ${progress.need} experience toward the next. Open the collection`);
    $('dressBadge').hidden = fresh === 0;
    $('dressBadge').textContent = String(fresh);
    $('newBadge').hidden = unseen === 0;
    $('newBadge').textContent = String(unseen);
  }
}

// --- Drawing the world ---
const WAG_FRAMES = 12;
/**
 * The id of a fish picture. Each picture is built once and kept in <defs>; every fish just points at one with <use>,
 * so a fish changing its tail frame is one attribute change instead of rebuilding its whole drawing.
 */
function fishPicture(species, flip, frame) {
  const k = `${species.id}:${flip}:${frame}`;
  let id = pictureCache.get(k);
  if (!id) {
    const svg = fishStyledSvg(species, 'arcade', { time: ((frame + 0.5) / WAG_FRAMES) * ((2 * Math.PI) / 7), flip, pxPerUnit: scene.pxPerUnit });
    id = `fp${++pictureSeq}`;
    $('pictureDefs').insertAdjacentHTML('beforeend', `<g id="${id}">${svg}</g>`);
    pictureCache.set(k, id);
  }
  return id;
}

function drawFish() {
  const seen = new Set();
  for (const f of world.fish) {
    seen.add(f.uid);
    const species = world.speciesById[f.speciesId];
    let entry = fishEls.get(f.uid);
    if (!entry) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      fishLayer.append(g);
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      g.append(use);
      entry = { g, use, key: '' };
      fishEls.set(f.uid, entry);
    }
    const flip = f.dir < 0;
    // The tail wags through WAG_FRAMES pictures per cycle (hooked fish thrash faster); each is drawn once and reused.
    const frame = Math.floor((world.time * (f.state === 'hooked' ? 2.5 : 1) * 7 / (2 * Math.PI)) * WAG_FRAMES) % WAG_FRAMES;
    const key = `${frame}:${flip}`;
    if (key !== entry.key) {
      entry.use.setAttribute('href', `#${fishPicture(species, flip, frame)}`);
      entry.key = key;
    }
    let { x, y } = f;
    if (f.state === 'hooked' && session?.result === 'caught' && !reduceMotion()) {
      // Celebration: the fish leaps out of the water.
      const t = 1 - session.resultRemaining / session.ui.resultSeconds;
      y -= Math.sin(Math.min(1, t / 0.55) * Math.PI) * 70;
    }
    const a = fishAnchor(species, { flip, pxPerUnit: scene.pxPerUnit, pad: FISH_PAD });
    entry.g.setAttribute('transform', `translate(${(x - a.x).toFixed(1)} ${(y - a.y).toFixed(1)})`);
  }
  for (const [uid, entry] of fishEls) {
    if (!seen.has(uid)) {
      entry.g.remove();
      fishEls.delete(uid);
    }
  }
}

let lineEls = null;
function drawHook() {
  const tip = scene.hook.rodTip;
  // A hook hanging at rest sways a little, like a real one.
  const idle = world.hook.phase === 'idle' && !reduceMotion();
  const h = idle
    ? { ...world.hook, x: world.hook.x + Math.sin(world.time * 1.3) * 2.2, y: world.hook.y + Math.sin(world.time * 1.9) * 1.2 }
    : world.hook;
  const dist = Math.hypot(h.x - tip.x, h.y - tip.y);
  // The line is taut during a fight and a little slack otherwise.
  const sag = h.phase === 'hooked' ? 2 : Math.min(24, dist * 0.06);
  const mx = (tip.x + h.x) / 2;
  const my = (tip.y + h.y) / 2 + sag;
  if (!lineEls) {
    const ns = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs, parent = lineLayer) => {
      const el = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      parent.append(el);
      return el;
    };
    const line = make('path', { fill: 'none', stroke: '#f4fbff', 'stroke-width': 1.6, opacity: 0.9 });
    const hook = make('g', {});
    make('circle', { r: 3, fill: 'none', stroke: '#f4fbff', 'stroke-width': 1.8 }, hook);
    make('path', { d: 'M 0 3 L 0 11 Q 0 18 -7 16 Q -10 15 -9 11', fill: 'none', stroke: '#dfe7ec', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, hook);
    lineEls = { line, hook };
  }
  // The line and hook are created once and only moved, never rebuilt, so a frame costs two attribute changes.
  lineEls.line.setAttribute('d', `M ${tip.x} ${tip.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${h.x.toFixed(1)} ${h.y.toFixed(1)}`);
  lineEls.hook.setAttribute('transform', `translate(${h.x.toFixed(1)} ${h.y.toFixed(1)})`);
}

function drawDebug() {
  if (!$('hitboxes').checked) {
    debugLayer.innerHTML = '';
    return;
  }
  const parts = [];
  const r = scene.bite.hookRadius * (world.assist ? scene.bite.assistMult : 1);
  for (const f of world.fish) {
    const c = fishCollider(world.speciesById[f.speciesId], { pxPerUnit: scene.pxPerUnit });
    parts.push(`<ellipse cx="${f.x.toFixed(1)}" cy="${f.y.toFixed(1)}" rx="${c.halfW + r}" ry="${c.halfH + r}" fill="rgba(255,80,80,0.12)" stroke="#ff5050" stroke-width="1"/>`);
  }
  const m = scene.magnet.radius * (world.assist ? scene.magnet.assistRadiusMult : 1);
  parts.push(`<circle cx="${world.hook.x.toFixed(1)}" cy="${world.hook.y.toFixed(1)}" r="${m}" fill="none" stroke="#ffd166" stroke-dasharray="6 6"/>`);
  parts.push(`<circle cx="${world.hook.x.toFixed(1)}" cy="${world.hook.y.toFixed(1)}" r="${r}" fill="rgba(255,209,102,0.25)" stroke="#ffd166"/>`);
  debugLayer.innerHTML = parts.join('');
}

function drawCamera(dt) {
  // On a tall, narrow screen (a phone) the pop-up covers most of the picture, so a fight keeps the fish in the strip above it.
  const portrait = aspect < 0.9;
  // Not fighting: the whole pond, or on a phone the slice of it around the hook.
  let target = fullView(scene, aspect, world.hook.x);
  if (session && !reduceMotion()) {
    const tip = scene.hook.rodTip;
    const h = world.hook;
    // Focus mostly on the fish, a little toward the angler, so the line stays in view.
    const focus = { x: h.x + (tip.x - h.x) * 0.2, y: h.y + (tip.y - h.y) * 0.2 };
    target = portrait
      ? cameraTarget(scene, { x: h.x, y: h.y }, scene.fight.zoom, -0.4, aspect, FIGHT_BOTTOM_PAD)
      : cameraTarget(scene, focus, scene.fight.zoom, scene.fight.cameraLift, aspect);
  }
  view = easeCamera(view, target, dt, scene.fight.cameraRate);
  svg.setAttribute('viewBox', viewBoxAttr(view));
}

// --- Loop ---
let last = performance.now();
// Browsers stop animation frames in a hidden tab, so a fight simply waits. Make sure nothing else carries on
// (speech), and that the first frame after coming back does not count the time away.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist(); // the play time since the last save
  if (document.hidden) speaker.cancel();
  else last = performance.now();
});
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // A fight is never ticking behind a screen. The main menu lets the pond swim on by itself when nobody is fishing.
  const ambient = screen === 'menu' && !session;
  if (!screen || ambient) {
    const live = !screen && !drawerOpen;
    const fight = live && session ? { progress: session.fight.progress, startProgress: session.params.startProgress } : null;
    if (live && heldArrows.size) {
      keyPointer ??= { x: world.hook.x, y: Math.max(world.hook.y, scene.surfaceY + 20) };
      for (const key of heldArrows) {
        keyPointer.x = Math.min(playRange(scene).max, Math.max(playRange(scene).min, keyPointer.x + ARROWS[key][0] * KEY_SPEED * dt));
        keyPointer.y = Math.min(worldBottom(scene), Math.max(0, keyPointer.y + ARROWS[key][1] * KEY_SPEED * dt));
      }
      pointer = keyPointer;
    }
    const phaseBefore = world.hook.phase;
    world = stepWorld(world, live ? { pointer, click, fight } : { pointer: null, click: false, fight: null }, dt, rng);
    click = false;
    if (live && phaseBefore === 'idle' && world.hook.phase === 'sinking') audio.play('cast');
    if (live && phaseBefore === 'sinking' && world.hook.phase === 'hooked') audio.play('bite');

    if (live) {
      if (world.hook.phase === 'hooked' && !session) startSession();
      if (session) {
        session = stepSession(session, dt);
        // The moment a fight ends: record a catch right away (so a closed tab cannot lose it) and play its sound.
        if (session.result && !session.handled) {
          session = { ...session, handled: true };
          if (session.result === 'caught') {
            const first = !collection.counts[session.speciesId];
            collection = recordCatch(collection, session.speciesId);
            persist();
            audio.play('catch');
            if (first) setTimeout(() => audio.play('newFish'), 650);
          } else {
            audio.play('escape');
          }
        }
        if (isSessionDone(session)) finishSession();
      }
      playSeconds += dt;
      stats = addPlayTime(stats, dt);
      unsavedSeconds += dt;
      if (unsavedSeconds > 20) persist();
      const busy = Boolean(session) || world.hook.phase !== 'idle';
      if (shouldSuggestBreak({ playSeconds, breakMinutes: settings.breakMinutes, busy })) {
        $('breakText').textContent = `You have been fishing for about ${Math.round(playSeconds / 60)} minutes. Time to stretch and rest your eyes?`;
        showScreen('break');
      }
    }
  }
  click = false;

  drawFish();
  drawHook();
  drawDebug();
  drawCamera(dt);
  drawPanel();
  drawCoach();
  drawStarTip();
  drawBanner();
  updateStatus();
    requestAnimationFrame(frame);
}
showScreen('menu');
requestAnimationFrame(frame);

// Handy for debugging in the browser console. Only exposed with ?debug in the address.
if (params.has('debug')) window.__game = {
  get world() { return world; },
  set world(w) { world = w; },
  get session() { return session; },
  set session(s) { session = s; },
  set generator(g) { generator = g; },
  get collection() { return collection; },
  set collection(c) { collection = c; },
  get look() { return look; },
  get tank() { return tank; },
  get tankFish() { return tankFish; },
  get settings() { return settings; },
  applySettings,
  get screen() { return screen; },
  set playSeconds(v) { playSeconds = v; },
  answerWith,
  seed,
};
