import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CARS, getCarById } from '../data/cars.js';
import { buildCarMesh } from './carBuilder.js';
import { FP_EYE_LOCAL, FP_LOOK_LOCAL } from './cockpitBuilder.js';
import { getShowroomFloorTexture } from './textures.js';
import { createSkyDome, createEnvMap } from './skyAndEnv.js';
import { SkidMarkSystem, WeatherSystem } from './fx.js';
import { DestructionSystem } from './destruction.js';
import { DynamicGrassSystem } from './grassSystem.js';
import { buildTrackScene } from './trackGenerator.js';
import { buildOpenWorldScene } from './openWorld.js';
import { createVehicleState, stepVehicle, resolveCarCollision } from './physics.js';
import { computeBotInput, BOT_NAMES } from './ai.js';
import { ParticleSystem } from './particles.js';
import { MinimapRenderer } from './minimap.js';
import { GameAudio } from './audio.js';
import { NetworkClient } from './network.js';

export const CAMERA_MODES = [
  { id: 'chase', label: 'CHASE' },
  { id: 'third', label: '3RD PERSON' },
  { id: 'fp', label: '1ST PERSON' },
  { id: 'hood', label: 'HOOD' },
  { id: 'top', label: 'TOP' },
  { id: 'showcase', label: 'SHOWCASE' }
];

export class GameEngine {
  constructor(canvas, minimapCanvas, nametagsLayer, callbacks = {}) {
    this.canvas = canvas;
    this.nametagsLayer = nametagsLayer;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.12, 16000);
    this.minimap = new MinimapRenderer(minimapCanvas);
    this.audio = new GameAudio();
    this.network = new NetworkClient();

    this.showroomScene = new THREE.Scene();
    this.gameScene = new THREE.Scene();
    this.activeMode = 'none';

    // Post-processing bloom composers (calibrated so headlights/neon/lava/nitro glow crisply)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.showroomScene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24, // crisp restrained glow — zero steering wheel or sky blowout!
      0.32,
      0.98
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Showroom environment map (softbox studio reflections!)
    this.showroomEnv = createEnvMap(this.renderer, 'showroom');
    this.currentWorldEnv = null;
    this.skyDome = null;

    this._initShowroom();
    this.particles = new ParticleSystem(this.gameScene, 300);
    this.skidMarks = new SkidMarkSystem(this.gameScene, 460);
    this.weather = new WeatherSystem(this.gameScene, 280);
    this.destruction = new DestructionSystem(this.gameScene);
    this.grassSystem = new DynamicGrassSystem(this.gameScene, 130, 3.8);

    // REAL-TIME CubeCamera for genuine live reflections on side mirrors, rearview mirror & car glass/paint!
    this.cubeRT = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter
    });
    this.cubeCamera = new THREE.CubeCamera(0.6, 5000, this.cubeRT);
    this.gameScene.add(this.cubeCamera);
    this.cubeFrame = 0;

    this.skidTimer = 0;

    // Showroom orbit
    this.orbitAngle = 0.65;
    this.orbitPitch = 0.22;
    this.orbitDist = 7.0;
    this.isDragging = false;
    this.dragLastX = 0;
    this.dragLastY = 0;
    this.autoRotate = true;
    this._bindOrbit();

    this.keys = {};
    this._bindInput();

    this.world = null;
    this.worldLights = null;
    this.player = null;
    this.bots = [];
    this.remotePeers = new Map();
    this.camMode = 0;
    this.showcaseOrbit = 0.8;
    this.paused = false;
    this.finished = false;
    this.countdown = 0;
    this.lastCountInt = 0;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLap = Infinity;
    this.totalLaps = 3;
    this.topSpeedKmh = 0;
    this.shake = 0;
    this.wrongWay = false;
    this.gameMode = 'bots';
    this.difficulty = 'medium';
    this.username = 'Driver';
    this.worldClock = 0;

    // Reusable vectors for cockpit eye transform
    this._eyeLocal = new THREE.Vector3();
    this._lookLocal = new THREE.Vector3();

    this._setupNetworkHandlers();
    window.addEventListener('resize', () => this._onResize());
    this.lastTime = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _initShowroom() {
    this.showroomScene.background = new THREE.Color(0x050811);
    this.showroomScene.fog = new THREE.FogExp2(0x050811, 0.026);
    this.showroomScene.environment = this.showroomEnv;

    // Reflective dark polished floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 20, 0.2, 80),
      new THREE.MeshPhysicalMaterial({
        map: getShowroomFloorTexture(),
        roughness: 0.16,
        metalness: 0.72,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.25
      })
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.showroomScene.add(floor);

    // Raised turntable plinth with glowing dual accent rings
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.15, 0.12, 72),
      new THREE.MeshStandardMaterial({ color: 0x0f1522, metalness: 0.75, roughness: 0.22 })
    );
    plinth.position.y = -0.02;
    this.showroomScene.add(plinth);

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(3.75, 0.032, 16, 96),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    ringInner.rotation.x = Math.PI / 2;
    ringInner.position.y = 0.05;
    this.showroomScene.add(ringInner);

    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.024, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xff2d55 })
    );
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.01;
    this.showroomScene.add(ringOuter);

    // Curved overhead studio softbox light arches
    for (let i = -1; i <= 1; i++) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(7.2, 0.08, 12, 48, Math.PI),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffffff : (i < 0 ? 0x00e5ff : 0xff2d55) })
      );
      arch.position.set(i * 3.4, 0, 0);
      arch.rotation.y = Math.PI / 2;
      this.showroomScene.add(arch);
    }

    // Architectural studio wall columns
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 11, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x111726, metalness: 0.7, roughness: 0.3 })
      );
      col.position.set(Math.cos(a) * 13.5, 5.5, Math.sin(a) * 13.5);
      this.showroomScene.add(col);
    }

    // Studio three-point + colored rim lighting
    this.showroomScene.add(new THREE.AmbientLight(0xbcd4ff, 0.42));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(6, 11, 7);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    this.showroomScene.add(key);

    const rimCyan = new THREE.PointLight(0x00e5ff, 3.8, 24);
    rimCyan.position.set(-7, 3.2, -5);
    this.showroomScene.add(rimCyan);

    const rimPink = new THREE.PointLight(0xff2d55, 3.2, 24);
    rimPink.position.set(7, 2.8, -6);
    this.showroomScene.add(rimPink);

    this.showroomCarHolder = new THREE.Group();
    this.showroomScene.add(this.showroomCarHolder);
    this.showroomBuiltCar = null;
  }

  _bindOrbit() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.activeMode !== 'showroom') return;
      this.isDragging = true;
      this.autoRotate = false;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.activeMode !== 'showroom') return;
      this.orbitAngle -= (e.clientX - this.dragLastX) * 0.008;
      this.orbitPitch = Math.max(0.06, Math.min(0.66, this.orbitPitch + (e.clientY - this.dragLastY) * 0.005));
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
  }

  _bindInput() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.keys[e.code] = true;

      if (this.activeMode === 'playing') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === 'KeyC') this.cycleCamera();
        if (e.code === 'KeyV') this.setCameraMode((this.camMode + CAMERA_MODES.length - 1) % CAMERA_MODES.length);
        if (e.code === 'Digit1') this.setCameraMode(0);
        if (e.code === 'Digit2') this.setCameraMode(1);
        if (e.code === 'Digit3') this.setCameraMode(2);
        if (e.code === 'Digit4') this.setCameraMode(3);
        if (e.code === 'Digit5') this.setCameraMode(4);
        if (e.code === 'Digit6') this.setCameraMode(5);
        if (e.code === 'Tab') this.toggleMinimapZoom();
        if (e.code === 'KeyR') this.respawnPlayer();
        if (e.code === 'KeyM') this.callbacks.onToggleMute?.();
        if (e.code === 'Escape' || e.code === 'KeyP') this.callbacks.onTogglePause?.();
      }
      this.audio.init();
      this.audio.resume();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  _wrapCarMesh(carSpec, customization) {
    const holder = new THREE.Group();
    const car = buildCarMesh(carSpec, customization);
    car.root.rotation.y = Math.PI;
    holder.add(car.root);
    return { holder, car };
  }

  showShowroom(carSpec, customization, keepNetwork = false) {
    this.activeMode = 'showroom';
    this.renderPass.scene = this.showroomScene;
    this.bloomPass.strength = 0.36;
    this.audio.updateDriving(false, 0, 0, false, false);
    this.nametagsLayer.classList.add('hidden');
    this.updateShowroomCar(carSpec, customization);
    if (!keepNetwork) this.network.disconnect();
  }

  updateShowroomCar(carSpec, customization) {
    while (this.showroomCarHolder.children.length > 0) {
      this.showroomCarHolder.remove(this.showroomCarHolder.children[0]);
    }
    const built = buildCarMesh(carSpec, customization);
    this.showroomCarHolder.add(built.root);
    this.showroomBuiltCar = built;
    this.audio.setCarProfile(carSpec.sound);
  }

  _clearGameScene() {
    if (this.world?.group) this.gameScene.remove(this.world.group);
    if (this.worldLights) this.gameScene.remove(this.worldLights);
    if (this.skyDome?.mesh) this.gameScene.remove(this.skyDome.mesh);
    if (this.player?.holder) this.gameScene.remove(this.player.holder);
    this.bots.forEach((b) => this.gameScene.remove(b.holder));
    this.remotePeers.forEach((p) => {
      this.gameScene.remove(p.holder);
      p.tagEl?.remove();
    });
    this.bots = [];
    this.remotePeers.clear();
    this.nametagsLayer.innerHTML = '';
    this.particles.clear();
    this.skidMarks.clear();
    this.destruction.clear();
    if (this.currentWorldEnv) {
      this.currentWorldEnv.dispose();
      this.currentWorldEnv = null;
    }
  }

  _addWorldLights(biome) {
    const lg = new THREE.Group();
    lg.add(new THREE.HemisphereLight(biome.hemiSky, biome.hemiGround, biome.ambient + 0.3));
    lg.add(new THREE.AmbientLight(0xffffff, biome.ambient * 0.48));

    const sun = new THREE.DirectionalLight(biome.sunColor, biome.sunIntensity);
    sun.position.set(160, 220, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 750;
    const d = 220;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    lg.add(sun);
    lg.add(sun.target);
    this.sunLight = sun;

    this.gameScene.add(lg);
    this.worldLights = lg;

    // Atmospheric GLSL Sky Dome + Real IBL Reflections!
    this.skyDome = createSkyDome(biome.id);
    this.gameScene.add(this.skyDome.mesh);
    this.currentWorldEnv = createEnvMap(this.renderer, biome.id);
    this.gameScene.environment = this.currentWorldEnv;
    this.gameScene.background = new THREE.Color(biome.sky);
    this.gameScene.fog = new THREE.FogExp2(biome.fog, biome.id === 'cyber' || biome.id === 'volcano' ? 0.00095 : 0.00048);

    // Biome weather & bloom calibration
    this.weather.setBiome(biome.id);
    this.bloomPass.strength = biome.id === 'cyber' ? 0.42 : biome.id === 'volcano' ? 0.36 : 0.22;
  }

  startSession({
    username,
    carSpec,
    customization,
    mode,
    botCount = 5,
    difficulty = 'medium',
    trackData = null,
    totalLaps = 3
  }) {
    this.audio.init();
    this.audio.resume();
    this.audio.setCarProfile(carSpec.sound);

    this._clearGameScene();
    this.username = username || 'Driver';
    this.gameMode = mode;
    this.difficulty = difficulty;
    this.totalLaps = totalLaps;
    this.paused = false;
    this.finished = false;
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLap = Infinity;
    this.topSpeedKmh = 0;
    this.wrongWay = false;
    this.shake = 0;

    if (trackData) {
      this.world = buildTrackScene(trackData);
      this.countdown = 3.2;
      this.lastCountInt = 4;
    } else {
      this.world = buildOpenWorldScene();
      this.countdown = 0;
      this.lastCountInt = 0;
    }
    this.gameScene.add(this.world.group);
    this._addWorldLights(this.world.biome);

    const spawn = this.world.getSpawnPose(0);
    const wrapped = this._wrapCarMesh(carSpec, customization);
    this.gameScene.add(wrapped.holder);

    // Real dynamic headlight SpotLight on player car for dark/night biomes!
    if (this.world.biome.id === 'cyber' || this.world.biome.id === 'volcano' || this.world.biome.id === 'coast') {
      const spot = new THREE.SpotLight(carSpec.id === 'voltrix' ? 0x00e5ff : 0xfff7e6, 5.5, 95, Math.PI / 5, 0.55, 1.4);
      spot.position.set(0, 0.85, 2.1);
      spot.target.position.set(0, 0.2, 24);
      wrapped.holder.add(spot, spot.target);
    }

    this.player = {
      name: this.username,
      holder: wrapped.holder,
      car: wrapped.car,
      state: createVehicleState(spawn, carSpec),
      lap: 1,
      nextCheckpoint: 1,
      raceProgress: 0,
      finishTime: null,
      isPlayer: true
    };
    this._syncMesh(this.player);

    if (mode === 'bots') {
      const count = Math.max(1, Math.min(5, botCount));
      for (let i = 0; i < count; i++) {
        const botCar = CARS[(i + (carSpec.id === CARS[i].id ? 1 : 0)) % CARS.length];
        const bSpawn = this.world.getSpawnPose(i + 1);
        const bw = this._wrapCarMesh(botCar, null);
        this.gameScene.add(bw.holder);
        const tagEl = this._createNametag(BOT_NAMES[i % BOT_NAMES.length], false);
        this.bots.push({
          name: BOT_NAMES[i % BOT_NAMES.length],
          holder: bw.holder,
          car: bw.car,
          tagEl,
          state: createVehicleState(bSpawn, botCar),
          laneOffset: (i % 2 === 0 ? -1 : 1) * (2.6 + (i % 3) * 1.4),
          skill: 0.91 + (i % 4) * 0.04,
          lap: 1,
          nextCheckpoint: 1,
          raceProgress: 0,
          finishTime: null
        });
      }
    }

    if (mode === 'multiplayer' && this.network.connected) {
      this.network.peers.forEach((p) => this._spawnRemotePeer(p));
      this.network.announceInGame();
    }

    if (this.world.type === 'track') this.world.highlightCheckpoint(1);

    // Enable dense continuous 3D grass carpet on green worlds!
    const useGrass = this.world.type === 'openworld' || this.world.biome.id === 'alpine' || this.world.biome.id === 'jungle';
    this.grassSystem.setEnabled(useGrass);

    // Bind live CubeCamera reflection texture to player car's side mirrors, rearview mirror & glossy glass!
    if (this.player.car.mirrorMats) {
      this.player.car.mirrorMats.forEach((mm) => { if (mm) mm.envMap = this.cubeRT.texture; });
    }
    if (this.player.car.reflectiveMats) {
      this.player.car.reflectiveMats.forEach((rm) => { if (rm) rm.envMap = this.cubeRT.texture; });
    }

    this.renderPass.scene = this.gameScene;
    this._snapCamera();
    this.nametagsLayer.classList.remove('hidden');
    this.activeMode = 'playing';
    this.callbacks.onCameraChange?.(this.camMode, CAMERA_MODES[this.camMode]);
  }

  _spawnRemotePeer(peer) {
    if (!this.world || this.remotePeers.has(peer.id)) return;
    const spec = getCarById(peer.carId);
    const wrapped = this._wrapCarMesh(spec, peer.custom);
    this.gameScene.add(wrapped.holder);
    const tagEl = this._createNametag(peer.name || 'Player', true);
    const spawn = this.world.getSpawnPose(1);
    this.remotePeers.set(peer.id, {
      id: peer.id,
      name: peer.name || 'Player',
      holder: wrapped.holder,
      car: wrapped.car,
      tagEl,
      state: {
        x: peer.x || spawn.x,
        y: peer.y || spawn.y,
        z: peer.z || spawn.z,
        heading: peer.heading || spawn.heading,
        speed: 0,
        boosting: false,
        drifting: false
      },
      target: null,
      lap: peer.lap || 1,
      raceProgress: peer.raceProgress || 0,
      isMP: true
    });
  }

  _setupNetworkHandlers() {
    this.network.onPeerJoin = (peer) => {
      if (this.activeMode === 'playing') this._spawnRemotePeer(peer);
    };
    this.network.onPeerState = (msg) => {
      const p = this.remotePeers.get(msg.id);
      if (!p) return;
      p.target = msg;
      p.lap = msg.lap || p.lap;
      p.raceProgress = msg.raceProgress || p.raceProgress;
    };
    this.network.onPeerLeave = (id) => {
      const p = this.remotePeers.get(id);
      if (!p) return;
      this.gameScene.remove(p.holder);
      p.tagEl?.remove();
      this.remotePeers.delete(id);
    };
    this.network.onStatus = (status) => this.callbacks.onMPStatus?.(status);
    this.network.onRoomUpdated = (room) => this.callbacks.onRoomUpdated?.(room);
  }

  _createNametag(text, isMP) {
    const el = document.createElement('div');
    el.className = isMP ? 'nametag mp' : 'nametag';
    el.textContent = text;
    this.nametagsLayer.appendChild(el);
    return el;
  }

  setCameraMode(idx) {
    this.camMode = Math.max(0, Math.min(CAMERA_MODES.length - 1, idx));
    const mode = CAMERA_MODES[this.camMode];
    this.callbacks.onCameraChange?.(this.camMode, mode);
    this.callbacks.onToast?.(`CAM: ${mode.label}`);
  }

  cycleCamera() {
    this.setCameraMode((this.camMode + 1) % CAMERA_MODES.length);
  }

  toggleMinimapZoom() {
    if (!this.world || this.world.type !== 'openworld') return;
    const zoomed = this.minimap.toggleZoom();
    this.callbacks.onToast?.(zoomed ? 'RADAR: ZOOMED' : 'RADAR: FULL ISLAND');
  }

  setPaused(p) {
    this.paused = p;
    if (p) this.audio.updateDriving(false, 0, 0, false, false);
  }

  respawnPlayer() {
    if (!this.player || !this.world) return;
    const c = this.world.getClosestSample(this.player.state.x, this.player.state.z, this.player.state.trackIndex);
    const s = c.sample;
    this.player.state.x = s.pos.x;
    this.player.state.y = s.pos.y + 0.2;
    this.player.state.z = s.pos.z;
    this.player.state.vx = 0;
    this.player.state.vy = 0;
    this.player.state.vz = 0;
    this.player.state.heading = Math.atan2(s.tangent.x, s.tangent.z);
    this.callbacks.onToast?.('RESET TO ROAD');
  }

  _getPlayerInput() {
    return {
      throttle: (this.keys['KeyW'] || this.keys['ArrowUp']) ? 1 : 0,
      brake: (this.keys['KeyS'] || this.keys['ArrowDown']) ? 1 : 0,
      steer: ((this.keys['KeyA'] || this.keys['ArrowLeft']) ? 1 : 0) - ((this.keys['KeyD'] || this.keys['ArrowRight']) ? 1 : 0),
      handbrake: !!this.keys['Space'],
      nitro: !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'])
    };
  }

  _syncMesh(racer) {
    const st = racer.state;
    racer.holder.position.set(st.x, st.y, st.z);
    racer.holder.rotation.y = st.heading;
    racer.car.bodyGroup.position.y = st.suspY || 0;
    racer.car.bodyGroup.rotation.z = st.roll || 0;
    racer.car.bodyGroup.rotation.x = st.pitch || 0;
    racer.car.bodyGroup.visible = true;
    // Cleanly swap exterior car body <-> dedicated zero-clipping 3D First-Person Cockpit!
    if (racer.isPlayer && racer.car.setFirstPerson) {
      racer.car.setFirstPerson(this.camMode === 2);
    }
    racer.car.setNitro(!!st.boosting);
    racer.car.setBraking(!!st.braking, st.speed);
    racer.car.updateUnderglow?.(this.worldClock, !!st.boosting);
    racer.car.frontSteerPivots.forEach((p) => { p.rotation.y = (st.steer || 0) * 0.42; });
    racer.car.wheelMeshes.forEach((w) => { w.rotation.x = -(st.wheelSpin || 0); });
    if (racer.isPlayer && racer.car.cockpit) {
      racer.car.cockpit.updateCockpit(st);
    }
  }

  _updateProgress(racer, isPlayer = false) {
    if (this.world.type !== 'track') return;
    const cps = this.world.checkpoints;
    const n = this.world.samples.length;
    const cp = cps[racer.nextCheckpoint];
    if (cp) {
      const dx = racer.state.x - cp.pos.x;
      const dz = racer.state.z - cp.pos.z;
      if (dx * dx + dz * dz < 36 * 36) {
        if (racer.nextCheckpoint === 0) {
          if (isPlayer) {
            const lapTime = this.raceTime - this.lapStartTime;
            if (lapTime > 4 && lapTime < this.bestLap) this.bestLap = lapTime;
            this.lapStartTime = this.raceTime;
          }
          racer.lap += 1;
          if (racer.lap > this.totalLaps && racer.finishTime == null) {
            racer.finishTime = this.raceTime;
            if (isPlayer && !this.finished) {
              this.finished = true;
              this.audio.playFinish();
              this._emitFinish();
            }
          } else if (isPlayer) {
            this.audio.playLap();
            this.callbacks.onToast?.(racer.lap === this.totalLaps ? 'FINAL LAP!' : `LAP ${racer.lap} / ${this.totalLaps}`);
          }
        }
        racer.nextCheckpoint = (racer.nextCheckpoint + 1) % cps.length;
        if (isPlayer) this.world.highlightCheckpoint(racer.nextCheckpoint);
      }
    }
    const idx = racer.state.trackIndex || 0;
    let frac = idx / n;
    if (racer.nextCheckpoint === 1 && frac > 0.7) frac -= 1;
    racer.raceProgress = (racer.lap - 1) + Math.max(0, Math.min(0.999, frac));
  }

  _emitFinish() {
    const standings = this._computeStandings().map((r, i) => ({
      pos: i + 1,
      name: r.name,
      isPlayer: !!r.isPlayer,
      time: r.finishTime != null ? r.finishTime : this.raceTime + (this.totalLaps - (r.raceProgress || 0)) * 18
    }));
    this.callbacks.onRaceFinish?.({
      rank: standings.find((s) => s.isPlayer)?.pos || 1,
      totalTime: this.raceTime,
      bestLap: isFinite(this.bestLap) ? this.bestLap : this.raceTime,
      standings
    });
  }

  _computeStandings() {
    const all = [this.player, ...this.bots, ...Array.from(this.remotePeers.values())];
    all.sort((a, b) => {
      if (a.finishTime != null && b.finishTime != null) return a.finishTime - b.finishTime;
      if (a.finishTime != null) return -1;
      if (b.finishTime != null) return 1;
      return (b.raceProgress || 0) - (a.raceProgress || 0);
    });
    return all;
  }

  _emitParticles(racer, dt, isPlayer = false) {
    const st = racer.state;
    const sinH = Math.sin(st.heading);
    const cosH = Math.cos(st.heading);
    const rightX = cosH;
    const rightZ = -sinH;
    const rearX = st.x - sinH * 1.55;
    const rearZ = st.z - cosH * 1.55;

    const isDust = st.surface === 'offroad' && st.speed > 10 && st.grounded;
    const isIce = st.surface === 'ice' && (st.drifting || Math.abs(st.lateralSpeed) > 5);
    const isSkid = st.grounded && (st.drifting || Math.abs(st.lateralSpeed) > 6.8 || (st.braking && st.speed > 18));

    if (isPlayer && isSkid) {
      this.skidTimer += dt;
      if (this.skidTimer > 0.03) {
        this.skidTimer = 0;
        const markCol = st.surface === 'ice' ? 0xcfe8f7 : st.surface === 'offroad' ? 0x5c4328 : 0x0a0c10;
        [-0.92, 0.92].forEach((side) => {
          this.skidMarks.addMark(rearX + rightX * side, st.y, rearZ + rightZ * side, st.heading, markCol, st.surface === 'ice' ? 0.35 : 0.55);
        });
      }
    }

    if (isSkid || isDust || isIce) {
      const col = isDust ? 0xc2a278 : isIce ? 0xe0f2fe : 0xe2e8f0;
      [-0.88, 0.88].forEach((side) => {
        this.particles.emit(
          rearX + rightX * side, st.y + 0.18, rearZ + rightZ * side,
          (Math.random() - 0.5) * 2.2, 1.3 + Math.random() * 1.2, (Math.random() - 0.5) * 2.2,
          col, isDust ? 0.65 : 0.48, 0.42, 2.4
        );
      });
    }
    if (st.boosting) {
      const col = racer.car.underglowMesh?.material?.color?.getHex() || 0x00e5ff;
      this.particles.emit(
        rearX - sinH * 0.9, st.y + 0.36, rearZ - cosH * 0.9,
        -sinH * 14 + (Math.random() - 0.5) * 2, 0.4, -cosH * 14 + (Math.random() - 0.5) * 2,
        col, 0.42, 0.22, -1.2
      );
    }
  }

  _snapCamera() {
    if (!this.player) return;
    const st = this.player.state;
    const sinH = Math.sin(st.heading);
    const cosH = Math.cos(st.heading);
    this.camera.position.set(st.x - sinH * 9.5, st.y + 4.2, st.z - cosH * 9.5);
    this.camera.lookAt(st.x + sinH * 8, st.y + 1.2, st.z + cosH * 8);
  }

  _updateCamera(dt) {
    if (!this.player) return;
    const st = this.player.state;
    const sinH = Math.sin(st.heading);
    const cosH = Math.cos(st.heading);

    if (this.camMode === 2) {
      // DEDICATED REAL 3D FIRST-PERSON COCKPIT VIEW — mathematically exact zero-clipping driver eye!
      const bodyG = this.player.car.bodyGroup;
      this._eyeLocal.copy(FP_EYE_LOCAL);
      this._lookLocal.copy(FP_LOOK_LOCAL);
      bodyG.localToWorld(this._eyeLocal);
      bodyG.localToWorld(this._lookLocal);
      this.camera.position.copy(this._eyeLocal);
      this.camera.lookAt(this._lookLocal);
    } else if (this.camMode === 3) {
      this.camera.position.set(st.x + sinH * 1.15, st.y + 1.52 + (st.suspY || 0) * 0.4, st.z + cosH * 1.15);
      this.camera.lookAt(st.x + sinH * 32, st.y + 1.22, st.z + cosH * 32);
    } else if (this.camMode === 4) {
      const h = 42 + Math.min(26, st.speed * 0.35);
      const desired = new THREE.Vector3(st.x - sinH * 6, st.y + h, st.z - cosH * 6);
      this.camera.position.lerp(desired, Math.min(1, dt * 6));
      this.camera.lookAt(st.x + sinH * 5, st.y, st.z + cosH * 5);
    } else if (this.camMode === 5) {
      this.showcaseOrbit += dt * 0.52;
      const dist = 8.0;
      const desired = new THREE.Vector3(
        st.x + Math.sin(this.showcaseOrbit + st.heading) * dist,
        st.y + 2.55,
        st.z + Math.cos(this.showcaseOrbit + st.heading) * dist
      );
      this.camera.position.lerp(desired, Math.min(1, dt * 6.5));
      this.camera.lookAt(st.x, st.y + 0.85, st.z);
    } else {
      const dist = this.camMode === 1 ? 14.6 : 9.0;
      const height = this.camMode === 1 ? 6.0 : 3.65;
      const boostPull = st.boosting ? 1.5 : 0;
      const desired = new THREE.Vector3(
        st.x - sinH * (dist + boostPull),
        st.y + height,
        st.z - cosH * (dist + boostPull)
      );
      this.camera.position.lerp(desired, Math.min(1, dt * 8.5));
      if (this.shake > 0.01) {
        this.camera.position.x += (Math.random() - 0.5) * this.shake;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.6;
        this.shake = Math.max(0, this.shake - dt * 2.5);
      }
      this.camera.lookAt(st.x + sinH * 11, st.y + 1.15, st.z + cosH * 11);
    }

    const speedRatio = Math.min(1, st.speed / 95);
    const targetFov = (this.camMode === 4 ? 54 : this.camMode === 2 ? 72 : 58) + speedRatio * 17 + (st.boosting ? 7 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }

    if (this.sunLight) {
      this.sunLight.position.set(st.x + 120, 190, st.z + 90);
      this.sunLight.target.position.set(st.x, 0, st.z);
      this.sunLight.target.updateMatrixWorld();
    }
    if (this.skyDome) {
      this.skyDome.update(this.worldClock, st.x, st.z);
    }
  }

  _updateNametags() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const temp = new THREE.Vector3();
    const list = [...this.bots, ...Array.from(this.remotePeers.values())];
    list.forEach((r) => {
      if (!r.tagEl) return;
      temp.set(r.state.x, r.state.y + 2.6, r.state.z);
      const dist = temp.distanceTo(this.camera.position);
      temp.project(this.camera);
      if (temp.z > 1 || dist > 260) r.tagEl.style.display = 'none';
      else {
        r.tagEl.style.display = 'block';
        r.tagEl.style.left = `${(temp.x * 0.5 + 0.5) * w}px`;
        r.tagEl.style.top = `${(-temp.y * 0.5 + 0.5) * h}px`;
      }
    });
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.worldClock += dt;

    if (this.activeMode === 'showroom') {
      if (this.autoRotate) this.orbitAngle += dt * 0.34;
      this.showroomBuiltCar?.updateUnderglow?.(this.worldClock, false);
      const x = Math.sin(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDist;
      const y = Math.sin(this.orbitPitch) * this.orbitDist + 0.95;
      const z = Math.cos(this.orbitAngle) * Math.cos(this.orbitPitch) * this.orbitDist;
      this.camera.position.set(x, y, z);
      this.camera.lookAt(0, 0.78, 0);
      this.composer.render();
      return;
    }

    if (this.activeMode !== 'playing' || !this.player) return;

    if (!this.paused) {
      let frozen = false;
      if (this.countdown > 0) {
        frozen = true;
        this.countdown -= dt;
        const cInt = Math.ceil(this.countdown);
        if (cInt !== this.lastCountInt && cInt >= 0) {
          this.lastCountInt = cInt;
          if (cInt > 0) {
            this.audio.playCountdown(false);
            this.callbacks.onCountdown?.(String(cInt));
          } else {
            this.audio.playCountdown(true);
            this.callbacks.onCountdown?.('GO!');
            setTimeout(() => this.callbacks.onCountdown?.(''), 700);
          }
        }
      } else if (!this.finished) {
        this.raceTime += dt;
      }

      const otherStates = [
        ...this.bots.map((b) => b.state),
        ...Array.from(this.remotePeers.values()).map((p) => p.state)
      ];

      const input = this.finished
        ? { throttle: 0.25, brake: 0, steer: 0, handbrake: false, nitro: false }
        : this._getPlayerInput();
      const pHit = stepVehicle(this.player.state, input, this.world, dt, frozen, otherStates);
      if (pHit.collided && pHit.strength > 0.16) {
        this.audio.playCollision(pHit.strength);
        this.shake = Math.min(0.48, pHit.strength * 0.42);
        // Flying bright orange metallic scrape sparks!
        for (let i = 0; i < 10; i++) {
          this.particles.emit(
            this.player.state.x + (Math.random() - 0.5) * 2,
            this.player.state.y + 0.5,
            this.player.state.z + (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 18,
            3 + Math.random() * 7,
            (Math.random() - 0.5) * 18,
            0xffb703,
            0.22,
            0.35,
            -0.8
          );
        }
      }
      if (pHit.landingImpact > 0.25) {
        this.audio.playCollision(pHit.landingImpact * 0.6);
        this.shake = Math.max(this.shake, pHit.landingImpact * 0.28);
      }
      if (pHit.smashes && pHit.smashes.length > 0) {
        pHit.smashes.forEach((s) => {
          if (s.kind === 'tree') {
            this.destruction.smashTree(s.x, s.z, s.dirX, s.dirZ, s.sc);
            this.callbacks.onToast?.('TIMBER! TREE SMASHED');
            this.shake = Math.max(this.shake, 0.32);
          } else if (s.kind === 'house') {
            this.destruction.smashHouse(s.x, s.z, s.dirX, s.dirZ, s.mesh);
            this.callbacks.onToast?.('SMASH! VILLA DESTROYED');
            this.shake = Math.max(this.shake, 0.65);
          } else if (s.kind === 'building') {
            this.destruction.smashBuilding(s.x, s.z, s.w, s.h, s.d, s.dirX, s.dirZ);
            this.callbacks.onToast?.('BOOM! BUILDING DEMOLISHED');
            this.shake = Math.max(this.shake, 0.85);
          }
          // Billowing crash dust plume
          for (let k = 0; k < 10; k++) {
            this.particles.emit(
              s.x + (Math.random() - 0.5) * 6,
              2 + Math.random() * 6,
              s.z + (Math.random() - 0.5) * 6,
              (Math.random() - 0.5) * 14,
              4 + Math.random() * 8,
              (Math.random() - 0.5) * 14,
              s.kind === 'tree' ? 0x6f9436 : 0xd6cfc2,
              1.6,
              0.75,
              3.2
            );
          }
        });
      }
      if (pHit.boostPad) {
        this.audio.playBoost();
        this.shake = 0.22;
        this.callbacks.onToast?.('BOOST!');
      }
      this._syncMesh(this.player);
      this._emitParticles(this.player, dt, true);
      this._updateProgress(this.player, true);

      if (this.world.type === 'openworld' && this.world.speedTraps) {
        this.world.speedTraps.forEach((tr) => {
          if (tr.cooldown > 0) tr.cooldown -= dt;
          if (Math.hypot(this.player.state.x - tr.x, this.player.state.z - tr.z) < tr.radius && tr.cooldown <= 0 && this.player.state.speed > 18) {
            tr.cooldown = 5;
            this.callbacks.onToast?.(`${tr.label}: ${Math.round(this.player.state.speed * 3.6)} KM/H`);
            this.audio.playBoost();
          }
        });
      }

      if (this.world.type === 'track' && !frozen && this.player.state.speed > 8) {
        const closest = this.world.getClosestSample(this.player.state.x, this.player.state.z, this.player.state.trackIndex);
        const dot = Math.sin(this.player.state.heading) * closest.sample.tangent.x +
                    Math.cos(this.player.state.heading) * closest.sample.tangent.z;
        this.wrongWay = dot < -0.35;
      } else {
        this.wrongWay = false;
      }

      this.bots.forEach((bot) => {
        const bIn = computeBotInput(bot, this.world, this.difficulty, this.player.raceProgress);
        stepVehicle(bot.state, bIn, this.world, dt, frozen, [this.player.state]);
        const cHit = resolveCarCollision(this.player.state, bot.state);
        if (cHit > 0.12) {
          this.audio.playCollision(cHit);
          this.shake = Math.max(this.shake, cHit * 0.35);
        }
        this._syncMesh(bot);
        this._emitParticles(bot, dt, false);
        this._updateProgress(bot, false);
      });

      for (let i = 0; i < this.bots.length; i++) {
        for (let j = i + 1; j < this.bots.length; j++) {
          resolveCarCollision(this.bots[i].state, this.bots[j].state);
        }
      }

      this.remotePeers.forEach((p) => {
        if (p.target) {
          p.state.x += (p.target.x - p.state.x) * Math.min(1, dt * 12);
          p.state.y += (p.target.y - p.state.y) * Math.min(1, dt * 12);
          p.state.z += (p.target.z - p.state.z) * Math.min(1, dt * 12);
          let dh = p.target.heading - p.state.heading;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          p.state.heading += dh * Math.min(1, dt * 12);
          p.state.boosting = p.target.boosting;
          p.state.drifting = p.target.drifting;
          p.state.speed = p.target.speed;
        }
        p.holder.position.set(p.state.x, p.state.y, p.state.z);
        p.holder.rotation.y = p.state.heading;
        p.car.setNitro(!!p.state.boosting);
      });
      if (this.gameMode === 'multiplayer') {
        this.network.sendState({
          ...this.player.state,
          lap: this.player.lap,
          raceProgress: this.player.raceProgress
        }, dt);
      }

      this.particles.update(dt);
      this.skidMarks.update(dt);
      this.destruction.update(dt);
      this.weather.update(dt, this.player.state.x, this.player.state.y, this.player.state.z);
      this.grassSystem.update(this.world, this.player.state.x, this.player.state.z);
      this.world.updateVisuals?.(this.worldClock, dt);

      // APEX FUEL service stations refill Nitro to 100%!
      if (this.world.fuelStations) {
        this.world.fuelStations.forEach((fs) => {
          if (fs.cooldown > 0) fs.cooldown -= dt;
          if (fs.cooldown <= 0 && Math.hypot(this.player.state.x - fs.x, this.player.state.z - fs.z) < fs.radius) {
            fs.cooldown = 8;
            this.player.state.nitro = 100;
            this.audio.playBoost();
            this.callbacks.onToast?.('APEX FUEL: NITRO 100%!');
          }
        });
      }

      // Real-time collision check against living AI highway traffic cars!
      if (this.world.traffic) {
        const pst = this.player.state;
        for (let i = 0; i < this.world.traffic.length; i++) {
          const tc = this.world.traffic[i].mesh.position;
          const dx = pst.x - tc.x;
          const dz = pst.z - tc.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < 10.5 && d2 > 0.001) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const nz = dz / d;
            pst.x = tc.x + nx * 3.3;
            pst.z = tc.z + nz * 3.3;
            pst.vx += nx * 16;
            pst.vz += nz * 16;
            pst.vx *= 0.68;
            pst.vz *= 0.68;
            this.audio.playCollision(0.8);
            this.shake = Math.max(this.shake, 0.52);
          }
        }
      }

      // Update real-time CubeCamera reflections every 4 frames so mirrors & car paint genuinely reflect the world!
      if ((this.cubeFrame++ % 4) === 0 && this.player?.holder) {
        this.cubeCamera.position.set(this.player.state.x, this.player.state.y + 1.3, this.player.state.z);
        this.player.holder.visible = false;
        this.cubeCamera.update(this.renderer, this.gameScene);
        this.player.holder.visible = true;
      }

      // Exhaust backfire pop on high-speed upshift!
      const curGear = this.player.state.gear;
      if (this.player.lastGear && typeof curGear === 'number' && typeof this.player.lastGear === 'number' && curGear > this.player.lastGear && this.player.state.speed > 20) {
        const st = this.player.state;
        const rx = st.x - Math.sin(st.heading) * 2.5;
        const rz = st.z - Math.cos(st.heading) * 2.5;
        for (let i = 0; i < 4; i++) {
          this.particles.emit(rx, st.y + 0.34, rz, (Math.random() - 0.5) * 3, 0.8, (Math.random() - 0.5) * 3, 0xff7b00, 0.45, 0.14, 1.2);
        }
      }
      this.player.lastGear = curGear;

      const kmh = this.player.state.speed * 3.6;
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
      this.audio.updateDriving(
        true,
        this.player.state.rpm,
        Math.min(1, kmh / this.player.state.carSpec.stats.topSpeed),
        this.player.state.drifting,
        this.player.state.boosting
      );

      this._updateCamera(dt);
      this._updateNametags();

      const mapOthers = [
        ...this.bots.map((b) => ({ x: b.state.x, z: b.state.z, isMP: false })),
        ...Array.from(this.remotePeers.values()).map((p) => ({ x: p.state.x, z: p.state.z, isMP: true }))
      ];
      this.minimap.render(this.world, this.player.state, mapOthers, this.player.nextCheckpoint);

      const standings = this.world.type === 'track' ? this._computeStandings() : [this.player];
      const pos = standings.findIndex((r) => r.isPlayer) + 1;
      this.callbacks.onHUD?.({
        speed: Math.round(kmh),
        gear: this.player.state.gear,
        rpm: this.player.state.rpm,
        nitro: this.player.state.nitro,
        steer: this.player.state.steer,
        surface: this.player.state.surface,
        drafting: this.player.state.drafting,
        camMode: this.camMode,
        worldType: this.world.type,
        zone: this.world.getZoneName(this.player.state.x, this.player.state.z),
        topSpeed: Math.round(this.topSpeedKmh),
        driftScore: Math.floor(this.player.state.driftScore + this.player.state.driftCombo),
        pos: pos || 1,
        totalRacers: standings.length,
        lap: Math.min(this.totalLaps, this.player.lap),
        totalLaps: this.totalLaps,
        time: this.raceTime,
        bestLap: this.bestLap,
        wrongWay: this.wrongWay
      });
    }

    this.composer.render();
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }
}
