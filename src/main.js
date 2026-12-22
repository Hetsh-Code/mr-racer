import {
  CARS,
  PAINT_SWATCHES,
  RIM_SWATCHES,
  STRIPE_SWATCHES,
  GLOW_SWATCHES,
  getCarById,
  getDefaultCustomization
} from './data/cars.js';
import { TRACK_CATALOG, getTrackDef, getWorldForTrack } from './data/tracks.js';
import { generateTrackData } from './game/trackGenerator.js';
import { renderTrackPreview, renderOpenWorldPreview } from './game/minimap.js';
import { GameEngine } from './game/gameEngine.js';

const STORAGE_KEY_USER = 'mrracer_username';
const STORAGE_KEY_CUSTOMS = 'mrracer_customs';
const STORAGE_KEY_CAR = 'mrracer_selected_car';

let username = localStorage.getItem(STORAGE_KEY_USER) || '';
let selectedCarId = localStorage.getItem(STORAGE_KEY_CAR) || CARS[0].id;
let savedCustoms = {};
try { savedCustoms = JSON.parse(localStorage.getItem(STORAGE_KEY_CUSTOMS) || '{}'); } catch { savedCustoms = {}; }

let selectedMode = 'bots'; // 'bots' | 'lone' | 'multiplayer'
let mpAction = 'create'; // 'create' | 'join'
let botCount = 5;
let difficulty = 'medium';
let createRoomCode = '';
let joinRoomCode = '';
let joinedRoomMeta = null; // When guest joins a room, locked to host config!

let selectedType = 'openworld'; // 'openworld' | 'track'
let selectedMapId = 'coastal_drift'; // 'random' or one of the 18 track IDs
let totalLaps = 3;
let currentSeed = randomSeed();
let currentTrackData = generateTrackData(currentSeed, selectedMapId);
let currentWindow = 'setup';
let isPaused = false;
let toastTimer = null;

function randomSeed() {
  return Math.floor(1000 + Math.random() * 899999);
}

function getCustomForCar(car) {
  if (!savedCustoms[car.id]) savedCustoms[car.id] = getDefaultCustomization(car);
  return savedCustoms[car.id];
}

function saveCustoms() {
  localStorage.setItem(STORAGE_KEY_CUSTOMS, JSON.stringify(savedCustoms));
}

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

const windows = {
  setup: document.getElementById('win-setup'),
  garage: document.getElementById('win-garage'),
  type: document.getElementById('win-type'),
  playing: document.getElementById('win-playing')
};

const engine = new GameEngine(
  document.getElementById('scene-canvas'),
  document.getElementById('minimap-canvas'),
  document.getElementById('nametags-layer'),
  {
    onHUD: updateHUD,
    onToast: showToast,
    onCountdown: (txt) => {
      const el = document.getElementById('hud-countdown');
      if (!txt) el.classList.add('hidden');
      else { el.textContent = txt; el.classList.remove('hidden'); }
    },
    onToggleMute: toggleMute,
    onTogglePause: () => {
      if (currentWindow === 'playing' && !engine.finished) setPaused(!isPaused);
    },
    onRaceFinish: showFinishOverlay,
    onMPStatus: updateMPStatus,
    onCameraChange: (idx) => {
      document.querySelectorAll('.cam-pill').forEach((p) => {
        p.classList.toggle('active', Number(p.dataset.cam) === idx);
      });
    },
    onRoomUpdated: (room) => {
      if (joinedRoomMeta && !engine.network.isHost) {
        joinedRoomMeta = room;
        refreshGuestView();
      }
    }
  }
);

function showWindow(name) {
  currentWindow = name;
  Object.entries(windows).forEach(([k, el]) => el.classList.toggle('hidden', k !== name));

  if (name === 'garage') {
    const car = getCarById(selectedCarId);
    document.getElementById('garage-driver-name').textContent = username;
    engine.showShowroom(car, getCustomForCar(car), false);
    joinedRoomMeta = null;
    refreshGarageUI();
  } else if (name === 'type') {
    engine.audio.updateDriving(false, 0, 0, false, false);
    document.getElementById('type-car-pill').textContent = getCarById(selectedCarId).name.toUpperCase();
    document.getElementById('type-mode-pill').textContent = selectedMode.toUpperCase();

    const roomPill = document.getElementById('type-room-pill');
    if (selectedMode === 'multiplayer' && engine.network.room) {
      roomPill.textContent = `ROOM: ${engine.network.room}`;
      roomPill.classList.remove('hidden');
    } else {
      roomPill.classList.add('hidden');
    }

    // Guest who joined a room is locked strictly to the host's map/type!
    const isGuest = selectedMode === 'multiplayer' && !engine.network.isHost && !!joinedRoomMeta;
    document.getElementById('type-host-view').classList.toggle('hidden', isGuest);
    document.getElementById('type-guest-view').classList.toggle('hidden', !isGuest);

    if (isGuest) {
      refreshGuestView();
    } else {
      renderOpenWorldPreview(document.getElementById('preview-openworld'));
      setTypePane(selectedType);
      refreshTrackPreview();
    }
  }
}

function showToast(msg) {
  const el = document.getElementById('hud-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}

function toggleMute() {
  const muted = !engine.audio.muted;
  engine.audio.setMuted(muted);
  document.getElementById('btn-garage-mute').textContent = muted ? '🔇' : '🔊';
  document.getElementById('btn-hud-mute').textContent = muted ? '🔇' : '🔊';
}

function updateMPStatus(status) {
  const dot = document.getElementById('mp-status-dot');
  const hudBadge = document.getElementById('hud-mp-badge');
  const hudText = document.getElementById('hud-mp-text');
  if (status.connected) {
    dot?.classList.add('online');
    const via = status.transport === 'ws' ? 'ONLINE' : 'LOCAL';
    if (selectedMode === 'multiplayer' && currentWindow === 'playing') {
      hudBadge.classList.remove('hidden');
      hudText.textContent = `ROOM: ${status.room} • ${status.count} ${via}`;
    }
  } else {
    dot?.classList.remove('online');
    hudBadge.classList.add('hidden');
  }
}

// =========================================================
// WINDOW 1: FIRST STARTUP SETUP
// =========================================================
const setupForm = document.getElementById('setup-form');
const usernameInput = document.getElementById('username-input');
const setupError = document.getElementById('setup-error');

setupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = usernameInput.value.trim();
  if (val.length < 2) {
    setupError.textContent = 'Please enter at least 2 characters.';
    setupError.classList.remove('hidden');
    return;
  }
  setupError.classList.add('hidden');
  username = val.slice(0, 16);
  localStorage.setItem(STORAGE_KEY_USER, username);
  engine.audio.init();
  engine.audio.resume();
  showWindow('garage');
});

// =========================================================
// WINDOW 2: GARAGE
// =========================================================
function buildSwatches(containerId, colors, onPick) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  colors.forEach((col) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch' + (col === 'none' ? ' none-swatch' : '');
    btn.dataset.value = col;
    if (col !== 'none') btn.style.background = col;
    btn.addEventListener('click', () => onPick(col));
    el.appendChild(btn);
  });
}

async function refreshRoomsList() {
  const listEl = document.getElementById('mp-rooms-list');
  const rooms = await engine.network.fetchRooms();
  listEl.innerHTML = '';
  if (rooms.length === 0) {
    listEl.innerHTML = '<div class="mp-hint">No open server rooms yet. Enter a code or create one!</div>';
    return;
  }
  rooms.forEach((r) => {
    const item = document.createElement('button');
    item.className = 'mp-room-item';
    const label = r.config?.gameType === 'track'
      ? getTrackDef(r.config.trackId).name
      : 'Open World';
    item.innerHTML = `<span class="rc">${r.code}</span><span>${label} • ${r.count}p</span>`;
    item.addEventListener('click', () => {
      joinRoomCode = r.code;
      document.getElementById('mp-join-input').value = r.code;
    });
    listEl.appendChild(item);
  });
}

function initGarageControls() {
  const carousel = document.getElementById('car-carousel');
  carousel.innerHTML = '';
  CARS.forEach((car) => {
    const card = document.createElement('button');
    card.className = 'car-card';
    card.dataset.carId = car.id;
    card.innerHTML = `
      <div class="car-card-swatch" style="background:${car.color}"></div>
      <div class="car-card-name">${car.name}</div>
      <div class="car-card-meta">${car.stats.topSpeed} KM/H</div>
    `;
    card.addEventListener('click', () => {
      selectedCarId = car.id;
      localStorage.setItem(STORAGE_KEY_CAR, car.id);
      engine.updateShowroomCar(car, getCustomForCar(car));
      refreshGarageUI();
    });
    carousel.appendChild(card);
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  buildSwatches('paint-swatches', PAINT_SWATCHES, (col) => mutateCustom({ color: col }));
  buildSwatches('rim-color-swatches', RIM_SWATCHES, (col) => mutateCustom({ rimColor: col }));
  buildSwatches('stripe-color-swatches', STRIPE_SWATCHES, (col) => mutateCustom({ stripeColor: col }));
  buildSwatches('glow-swatches', GLOW_SWATCHES, (col) => mutateCustom({ glowColor: col }));

  document.querySelectorAll('#finish-options .pill').forEach((b) => b.addEventListener('click', () => mutateCustom({ finish: b.dataset.finish })));
  document.querySelectorAll('#rim-options .pill').forEach((b) => b.addEventListener('click', () => mutateCustom({ rimStyle: b.dataset.rim })));
  document.querySelectorAll('#spoiler-options .pill').forEach((b) => b.addEventListener('click', () => mutateCustom({ spoiler: b.dataset.spoiler })));
  document.querySelectorAll('#glow-mode-options .pill').forEach((b) => b.addEventListener('click', () => mutateCustom({ glowMode: b.dataset.glowmode })));
  document.getElementById('stripe-toggle').addEventListener('click', () => {
    const c = getCustomForCar(getCarById(selectedCarId));
    mutateCustom({ stripe: !c.stripe });
  });

  document.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectedMode = card.dataset.mode;
      refreshModeUI();
      if (selectedMode === 'multiplayer' && mpAction === 'join') refreshRoomsList();
    });
  });

  document.querySelectorAll('[data-botcount]').forEach((btn) => {
    btn.addEventListener('click', () => {
      botCount = Number(btn.dataset.botcount);
      document.querySelectorAll('[data-botcount]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll('[data-diff]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  // Multiplayer Make vs Join Room tabs
  document.getElementById('mp-tab-create').addEventListener('click', () => {
    mpAction = 'create';
    refreshModeUI();
  });
  document.getElementById('mp-tab-join').addEventListener('click', () => {
    mpAction = 'join';
    refreshModeUI();
    refreshRoomsList();
  });
  document.getElementById('mp-create-input').addEventListener('input', (e) => {
    createRoomCode = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  });
  document.getElementById('mp-join-input').addEventListener('input', (e) => {
    joinRoomCode = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    document.getElementById('mp-join-error').classList.add('hidden');
  });
  document.getElementById('btn-refresh-rooms').addEventListener('click', refreshRoomsList);

  document.getElementById('btn-garage-mute').addEventListener('click', toggleMute);
  document.getElementById('btn-edit-name').addEventListener('click', () => {
    usernameInput.value = username;
    showWindow('setup');
  });

  // PLAY button
  document.getElementById('btn-garage-play').addEventListener('click', async () => {
    engine.audio.init();
    engine.audio.resume();
    const car = getCarById(selectedCarId);
    const pInfo = { name: username, carId: car.id, custom: getCustomForCar(car) };

    if (selectedMode === 'multiplayer') {
      if (mpAction === 'create') {
        const code = createRoomCode || `R${Math.floor(1000 + Math.random() * 8999)}`;
        const cfg = {
          gameType: selectedType,
          trackId: currentTrackData.trackId,
          trackSeed: currentTrackData.seed,
          laps: totalLaps
        };
        await engine.network.createRoom(code, pInfo, cfg);
        joinedRoomMeta = null;
        showWindow('type');
      } else {
        const errEl = document.getElementById('mp-join-error');
        errEl.classList.add('hidden');
        const res = await engine.network.joinRoom(joinRoomCode, pInfo);
        if (!res.ok) {
          errEl.textContent = res.error || 'Could not join room.';
          errEl.classList.remove('hidden');
          return;
        }
        joinedRoomMeta = res.room;
        showWindow('type'); // Shows locked Guest Room view!
      }
      return;
    }

    showWindow('type');
  });
}

function mutateCustom(patch) {
  const car = getCarById(selectedCarId);
  const custom = getCustomForCar(car);
  Object.assign(custom, patch);
  saveCustoms();
  engine.updateShowroomCar(car, custom);
  refreshGarageUI();
}

function refreshGarageUI() {
  const car = getCarById(selectedCarId);
  const custom = getCustomForCar(car);

  document.getElementById('showroom-car-title').textContent = car.name.toUpperCase();
  document.getElementById('showroom-car-class').textContent = car.classLabel;
  document.getElementById('car-desc').textContent = car.desc;

  document.getElementById('stat-speed-val').textContent = `${car.stats.topSpeed} KM/H`;
  document.getElementById('stat-speed-fill').style.width = `${(car.stats.topSpeed / 380) * 100}%`;
  document.getElementById('stat-accel-val').textContent = car.stats.accel;
  document.getElementById('stat-accel-fill').style.width = `${car.stats.accel}%`;
  document.getElementById('stat-hand-val').textContent = car.stats.handling;
  document.getElementById('stat-hand-fill').style.width = `${car.stats.handling}%`;
  document.getElementById('stat-drift-val').textContent = car.stats.drift;
  document.getElementById('stat-drift-fill').style.width = `${car.stats.drift}%`;
  document.getElementById('stat-nitro-val').textContent = car.stats.nitro;
  document.getElementById('stat-nitro-fill').style.width = `${car.stats.nitro}%`;

  document.querySelectorAll('.car-card').forEach((card) => {
    const cid = card.dataset.carId;
    card.classList.toggle('active', cid === car.id);
    const sw = card.querySelector('.car-card-swatch');
    if (sw) sw.style.background = getCustomForCar(getCarById(cid)).color;
  });

  document.querySelectorAll('#paint-swatches .swatch').forEach((s) => s.classList.toggle('active', s.dataset.value === custom.color));
  document.querySelectorAll('#rim-color-swatches .swatch').forEach((s) => s.classList.toggle('active', s.dataset.value === custom.rimColor));
  document.querySelectorAll('#stripe-color-swatches .swatch').forEach((s) => s.classList.toggle('active', s.dataset.value === custom.stripeColor));
  document.querySelectorAll('#glow-swatches .swatch').forEach((s) => s.classList.toggle('active', s.dataset.value === custom.glowColor));

  document.querySelectorAll('#finish-options .pill').forEach((b) => b.classList.toggle('active', b.dataset.finish === custom.finish));
  document.querySelectorAll('#rim-options .pill').forEach((b) => b.classList.toggle('active', b.dataset.rim === custom.rimStyle));
  document.querySelectorAll('#spoiler-options .pill').forEach((b) => b.classList.toggle('active', b.dataset.spoiler === custom.spoiler));
  document.querySelectorAll('#glow-mode-options .pill').forEach((b) => b.classList.toggle('active', b.dataset.glowmode === (custom.glowMode || 'pulse')));

  const stBtn = document.getElementById('stripe-toggle');
  stBtn.classList.toggle('active', !!custom.stripe);
  stBtn.textContent = `Stripe: ${custom.stripe ? 'ON' : 'OFF'}`;

  refreshModeUI();
}

function refreshModeUI() {
  document.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c.dataset.mode === selectedMode));
  document.getElementById('mode-opt-bots').classList.toggle('hidden', selectedMode !== 'bots');
  document.getElementById('mode-opt-multiplayer').classList.toggle('hidden', selectedMode !== 'multiplayer');
  document.getElementById('mp-tab-create').classList.toggle('active', mpAction === 'create');
  document.getElementById('mp-tab-join').classList.toggle('active', mpAction === 'join');
  document.getElementById('mp-pane-create').classList.toggle('hidden', mpAction !== 'create');
  document.getElementById('mp-pane-join').classList.toggle('hidden', mpAction !== 'join');
  document.getElementById('btn-garage-play').innerHTML =
    selectedMode === 'multiplayer' && mpAction === 'join'
      ? 'JOIN ROOM <span class="arrow">→</span>'
      : 'PLAY <span class="arrow">→</span>';
}

// =========================================================
// WINDOW 3: TYPE SELECTION (OPEN WORLD / 18 MAPS + RANDOM)
// =========================================================
function buildMapGrid() {
  const grid = document.getElementById('map-grid');
  grid.innerHTML = '';

  // Random option tile
  const randTile = document.createElement('button');
  randTile.className = 'map-tile map-tile-random';
  randTile.dataset.mapId = 'random';
  randTile.innerHTML = `
    <div style="font-size:26px;">🎲</div>
    <div class="map-tile-name" style="margin-top:4px;">RANDOM MAP</div>
    <div class="map-tile-sub">ANY OF 18 TRACKS</div>
  `;
  randTile.addEventListener('click', () => selectTrackMap('random'));
  grid.appendChild(randTile);

  // All 18 unique tracks with miniature track outline canvases
  TRACK_CATALOG.forEach((def) => {
    const world = getWorldForTrack(def);
    const tile = document.createElement('button');
    tile.className = 'map-tile';
    tile.dataset.mapId = def.id;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 76;
    const previewData = generateTrackData(4242, def.id);
    renderTrackPreview(c, previewData, true);
    tile.appendChild(c);

    const info = document.createElement('div');
    info.className = 'map-tile-info';
    info.innerHTML = `
      <div class="map-tile-name">${def.name}</div>
      <div class="map-tile-sub">${world.name.toUpperCase()} • ${def.tag}</div>
    `;
    tile.appendChild(info);
    tile.addEventListener('click', () => selectTrackMap(def.id));
    grid.appendChild(tile);
  });
}

function selectTrackMap(mapId) {
  selectedMapId = mapId;
  currentSeed = randomSeed();
  currentTrackData = generateTrackData(currentSeed, mapId);
  refreshTrackPreview();
  syncHostRoomConfig();
}

function syncHostRoomConfig() {
  if (selectedMode === 'multiplayer' && engine.network.isHost) {
    engine.network.updateRoomConfig({
      gameType: selectedType,
      trackId: currentTrackData.trackId,
      trackSeed: currentTrackData.seed,
      laps: totalLaps
    });
  }
}

function setTypePane(type) {
  selectedType = type;
  document.getElementById('tab-type-world').classList.toggle('active', type === 'openworld');
  document.getElementById('tab-type-track').classList.toggle('active', type === 'track');
  document.getElementById('pane-openworld').classList.toggle('hidden', type !== 'openworld');
  document.getElementById('pane-track').classList.toggle('hidden', type !== 'track');
  syncHostRoomConfig();
}

function refreshTrackPreview() {
  renderTrackPreview(document.getElementById('preview-track'), currentTrackData);
  document.getElementById('preview-track-biome').textContent = currentTrackData.biome.name.toUpperCase();
  document.getElementById('preview-track-name').textContent =
    selectedMapId === 'random' ? `🎲 ${currentTrackData.trackDef.name}` : currentTrackData.trackDef.name;
  document.getElementById('preview-track-desc').textContent = currentTrackData.trackDef.desc;
  document.getElementById('meta-grip').textContent = currentTrackData.trackDef.gripLabel;
  document.getElementById('meta-length').textContent = `${(currentTrackData.length / 1000).toFixed(2)} km`;

  document.querySelectorAll('#map-grid .map-tile').forEach((t) => {
    t.classList.toggle('active', t.dataset.mapId === selectedMapId);
  });
}

function refreshGuestView() {
  if (!joinedRoomMeta) return;
  const cfg = joinedRoomMeta.config;
  document.getElementById('guest-room-code').textContent = `ROOM ${joinedRoomMeta.code}`;
  document.getElementById('guest-host-name').textContent = joinedRoomMeta.hostName || 'Host';
  const canvas = document.getElementById('preview-guest');
  if (cfg.gameType === 'track') {
    const td = generateTrackData(cfg.trackSeed, cfg.trackId);
    renderTrackPreview(canvas, td);
    document.getElementById('guest-type-val').textContent = 'RACING TRACK';
    document.getElementById('guest-map-val').textContent = td.trackDef.name;
    document.getElementById('guest-laps-val').textContent = cfg.laps;
  } else {
    renderOpenWorldPreview(canvas);
    document.getElementById('guest-type-val').textContent = 'OPEN WORLD';
    document.getElementById('guest-map-val').textContent = 'Titan Bay Island';
    document.getElementById('guest-laps-val').textContent = '∞';
  }
}

function initTypeControls() {
  buildMapGrid();
  document.getElementById('btn-type-back').addEventListener('click', () => showWindow('garage'));
  document.getElementById('tab-type-world').addEventListener('click', () => setTypePane('openworld'));
  document.getElementById('tab-type-track').addEventListener('click', () => setTypePane('track'));

  document.getElementById('btn-reroll-track').addEventListener('click', () => {
    currentSeed = randomSeed();
    currentTrackData = generateTrackData(currentSeed, selectedMapId);
    refreshTrackPreview();
    syncHostRoomConfig();
  });

  document.querySelectorAll('#lap-options .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      totalLaps = Number(btn.dataset.laps);
      document.querySelectorAll('#lap-options .pill').forEach((b) => b.classList.toggle('active', b === btn));
      syncHostRoomConfig();
    });
  });

  document.getElementById('btn-launch-world').addEventListener('click', () => {
    selectedType = 'openworld';
    syncHostRoomConfig();
    launchGame('openworld');
  });

  document.getElementById('btn-launch-track').addEventListener('click', () => {
    selectedType = 'track';
    syncHostRoomConfig();
    launchGame('track', currentTrackData, totalLaps);
  });

  document.getElementById('btn-guest-launch').addEventListener('click', () => {
    if (!joinedRoomMeta) return;
    const cfg = joinedRoomMeta.config;
    if (cfg.gameType === 'track') {
      const td = generateTrackData(cfg.trackSeed, cfg.trackId);
      launchGame('track', td, cfg.laps);
    } else {
      launchGame('openworld');
    }
  });
}

// =========================================================
// WINDOW 4: PLAYING
// =========================================================
function launchGame(type, trackData = null, laps = totalLaps) {
  selectedType = type;
  isPaused = false;
  document.getElementById('overlay-pause').classList.add('hidden');
  document.getElementById('overlay-finish').classList.add('hidden');
  document.getElementById('hud-countdown').classList.add('hidden');
  document.getElementById('hud-wrongway').classList.add('hidden');

  const isTrack = type === 'track';
  document.getElementById('hud-race-panel').classList.toggle('hidden', !isTrack);
  document.getElementById('hud-world-panel').classList.toggle('hidden', isTrack);
  document.getElementById('btn-hud-mapzoom').classList.toggle('hidden', isTrack);
  document.getElementById('btn-pause-newtrack').classList.toggle('hidden', !isTrack || (selectedMode === 'multiplayer' && !engine.network.isHost));
  document.getElementById('minimap-label').textContent = isTrack ? 'CIRCUIT MAP' : 'MEGA ISLAND';
  document.getElementById('hud-mp-badge').classList.toggle('hidden', selectedMode !== 'multiplayer');

  showWindow('playing');

  const car = getCarById(selectedCarId);
  engine.startSession({
    username,
    carSpec: car,
    customization: getCustomForCar(car),
    mode: selectedMode,
    botCount,
    difficulty,
    trackData: isTrack ? (trackData || generateTrackData(randomSeed(), selectedMapId)) : null,
    totalLaps: laps
  });
}

function updateHUD(data) {
  document.getElementById('hud-speed').textContent = data.speed;
  document.getElementById('hud-gear').textContent = data.gear;
  document.getElementById('hud-nitro-fill').style.width = `${Math.max(0, Math.min(100, data.nitro))}%`;
  const arcOffset = 308 * (1 - Math.max(0, Math.min(1, data.rpm)));
  document.getElementById('rpm-arc-fill').setAttribute('stroke-dashoffset', arcOffset.toFixed(1));

  // Surface & slipstream chips
  const surfEl = document.getElementById('hud-surface-badge');
  surfEl.textContent = (data.surface || 'ASPHALT').toUpperCase();
  surfEl.className = `hud-chip ${data.surface || 'asphalt'}`;
  document.getElementById('hud-draft-badge').classList.toggle('hidden', !data.drafting);

  if (data.worldType === 'track') {
    document.getElementById('hud-pos-num').textContent = data.pos;
    document.getElementById('hud-pos-suf').textContent = ordinal(data.pos);
    document.getElementById('hud-pos-total').textContent = `/ ${data.totalRacers}`;
    document.getElementById('hud-lap').textContent = `${data.lap} / ${data.totalLaps}`;
    document.getElementById('hud-time').textContent = formatTime(data.time);
    document.getElementById('hud-best').textContent = formatTime(data.bestLap);
    document.getElementById('hud-wrongway').classList.toggle('hidden', !data.wrongWay);
  } else {
    document.getElementById('hud-zone').textContent = data.zone;
    document.getElementById('hud-topspeed').textContent = `${data.topSpeed} KM/H`;
    document.getElementById('hud-drift').textContent = data.driftScore;
  }
}

function setPaused(p) {
  isPaused = p;
  engine.setPaused(p);
  document.getElementById('overlay-pause').classList.toggle('hidden', !p);
}

function showFinishOverlay(res) {
  document.getElementById('finish-rank-title').textContent = `${res.rank}${ordinal(res.rank)} PLACE!`;
  document.getElementById('finish-total-time').textContent = formatTime(res.totalTime);
  document.getElementById('finish-best-lap').textContent = formatTime(res.bestLap);
  const list = document.getElementById('finish-standings');
  list.innerHTML = '';
  res.standings.forEach((row) => {
    const el = document.createElement('div');
    el.className = 'standing-row' + (row.isPlayer ? ' me' : '');
    el.innerHTML = `<div class="standing-left"><span class="standing-pos">#${row.pos}</span><span>${row.name}</span></div><span>${formatTime(row.time)}</span>`;
    list.appendChild(el);
  });
  document.getElementById('overlay-finish').classList.remove('hidden');
}

function initHUDControls() {
  document.querySelectorAll('.cam-pill').forEach((btn) => {
    btn.addEventListener('click', () => engine.setCameraMode(Number(btn.dataset.cam)));
  });
  document.getElementById('btn-hud-mapzoom').addEventListener('click', () => engine.toggleMinimapZoom());
  document.getElementById('btn-hud-mute').addEventListener('click', toggleMute);
  document.getElementById('btn-hud-respawn').addEventListener('click', () => engine.respawnPlayer());
  document.getElementById('btn-hud-pause').addEventListener('click', () => setPaused(!isPaused));

  document.getElementById('btn-pause-resume').addEventListener('click', () => setPaused(false));
  document.getElementById('btn-pause-restart').addEventListener('click', () => {
    launchGame(selectedType, selectedType === 'track' ? engine.world?.data : null);
  });
  document.getElementById('btn-pause-newtrack').addEventListener('click', () => {
    selectedMapId = 'random';
    currentSeed = randomSeed();
    currentTrackData = generateTrackData(currentSeed, 'random');
    syncHostRoomConfig();
    launchGame('track', currentTrackData);
  });
  document.getElementById('btn-pause-types').addEventListener('click', () => {
    setPaused(false);
    showWindow('type');
  });
  document.getElementById('btn-pause-garage').addEventListener('click', () => {
    setPaused(false);
    showWindow('garage');
  });

  document.getElementById('btn-finish-retry').addEventListener('click', () => {
    launchGame('track', engine.world?.data || currentTrackData);
  });
  document.getElementById('btn-finish-newtrack').addEventListener('click', () => {
    selectedMapId = 'random';
    currentSeed = randomSeed();
    currentTrackData = generateTrackData(currentSeed, 'random');
    syncHostRoomConfig();
    launchGame('track', currentTrackData);
  });
  document.getElementById('btn-finish-garage').addEventListener('click', () => showWindow('garage'));
}

initGarageControls();
initTypeControls();
initHUDControls();

if (!username) {
  showWindow('setup');
  setTimeout(() => usernameInput.focus(), 100);
} else {
  showWindow('garage');
}
