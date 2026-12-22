import * as THREE from 'three';
import { getAsphaltTexture, getAsphaltBumpTexture, getBuildingTexture, getBoostTexture, getGlowSpriteTexture, getGrassTexture } from './textures.js';
import { createWaterShaderMaterial, getRunwayTexture } from './shaders.js';
import { getOakFoliageTexture, getBarkTexture, getSandTexture, getSandBumpTexture, createRidgedMountainGeometry, createAlpineMountainShader } from './natureAssets.js';
import { getVibrantGrassGroundTexture, getGrassBladeTuftTexture, createModernLuxuryHouse } from './destruction.js';
import { createSeeThroughSkyscraper } from './buildings.js';
import { populateMegaWorld } from './worldLife.js';

// COLOSSAL MEGA OPEN WORLD (18,000 x 18,000 — over 420x larger area than original!)
export const WORLD_RADIUS = 9000;
const HIGHWAY_RADIUS = 7200;
const OUTER_RING_RADIUS = 3600;
const HIGHWAY_WIDTH = 40;

// Spatial Hash Grid for O(1) collision queries across THOUSANDS of hitboxes!
class SpatialColliderGrid {
  constructor(cellSize = 140) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  _key(cx, cz) {
    return `${cx},${cz}`;
  }

  addBox(minX, maxX, minZ, maxZ, meta = null) {
    const col = { type: 'box', minX, maxX, minZ, maxZ, alive: true, meta };
    const x0 = Math.floor(minX / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const z0 = Math.floor(minZ / this.cellSize);
    const z1 = Math.floor(maxZ / this.cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this._key(cx, cz);
        let list = this.cells.get(k);
        if (!list) { list = []; this.cells.set(k, list); }
        list.push(col);
      }
    }
    return col;
  }

  addCircle(x, z, r, meta = null) {
    const col = { type: 'circle', x, z, r, alive: true, meta };
    const x0 = Math.floor((x - r) / this.cellSize);
    const x1 = Math.floor((x + r) / this.cellSize);
    const z0 = Math.floor((z - r) / this.cellSize);
    const z1 = Math.floor((z + r) / this.cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this._key(cx, cz);
        let list = this.cells.get(k);
        if (!list) { list = []; this.cells.set(k, list); }
        list.push(col);
      }
    }
    return col;
  }

  query(x, z) {
    const k = this._key(Math.floor(x / this.cellSize), Math.floor(z / this.cellSize));
    return this.cells.get(k) || [];
  }
}

// Persistent Mega-Island Road Network (ALWAYS identical single Open World!)
export const OPEN_WORLD_ROADS = [
  // 1) Grand Coastal Super-Highway Loop (R = 7200)
  Array.from({ length: 129 }, (_, i) => {
    const a = (i / 128) * Math.PI * 2;
    return [Math.cos(a) * HIGHWAY_RADIUS, Math.sin(a) * HIGHWAY_RADIUS];
  }),
  // 2) Outer Continental Ring Expressway (R = 3600)
  Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return [Math.cos(a) * OUTER_RING_RADIUS, Math.sin(a) * OUTER_RING_RADIUS];
  }),
  // 3) Inner Metro Ring (R = 1350)
  Array.from({ length: 65 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    return [Math.cos(a) * 1350, Math.sin(a) * 1350];
  }),
  // 4) North-South Continental Super-Expressway
  [[0, -HIGHWAY_RADIUS], [0, HIGHWAY_RADIUS]],
  // 5) East-West Continental Super-Expressway
  [[-HIGHWAY_RADIUS, 0], [HIGHWAY_RADIUS, 0]],
  // 6) Downtown Inner Grid
  [[-550, -550], [550, -550], [550, 550], [-550, 550], [-550, -550]],
  [[-280, -550], [-280, 550]],
  [[280, -550], [280, 550]],
  [[-550, -280], [550, -280]],
  [[-550, 280], [550, 280]],
  // 7) Diagonal Trans-Island Interstates
  [[550, 550], [4900, 4900]],
  [[-550, -550], [-4900, -4900]],
  [[550, -550], [4900, -4900]],
  [[-550, 550], [-4900, 4900]],
  // 8) Abandoned Airfield Drag Runway (West)
  [[-2600, -850], [-2600, 950]]
];

export const OPEN_WORLD_LANDMARKS = [
  { x: 0, z: 0, label: 'METRO PLAZA', color: '#00e5ff' },
  { x: 0, z: -2450, label: 'ALPINE SUMMIT', color: '#93c5fd' },
  { x: 2200, z: 2200, label: 'MEGA PORT', color: '#ff2d55' },
  { x: -2600, z: 0, label: 'AIRFIELD', color: '#ffb703' },
  { x: 2450, z: -400, label: 'DESERT CANYON', color: '#fb923c' },
  { x: -3550, z: 1200, label: 'LIGHTHOUSE', color: '#00ff99' },
  { x: 0, z: 2150, label: 'BRIDGE', color: '#ef4444' }
];

function worldRng(seed = 2026) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildOpenWorldScene() {
  const group = new THREE.Group();
  const rng = worldRng(2026100);
  const grid = new SpatialColliderGrid(150);
  const ramps = [];
  const boostPads = [];
  const speedTraps = [];

  const biome = {
    id: 'openworld',
    name: 'TITAN BAY MEGA ISLAND',
    sky: 0x3b78b8,
    fog: 0x7cb0db,
    sunColor: 0xfff0d4,
    sunIntensity: 2.0,
    hemiSky: 0x9bd2ff,
    hemiGround: 0x335e3e,
    ambient: 0.72,
    neon: false
  };

  // Photo #3: Luminous Turquoise-to-Navy Foamy Ocean Waves
  const waterMat = createWaterShaderMaterial({ isLava: false, color: 0x057a8a, deepColor: 0x04233d, highlightColor: 0x22d3ee });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(36000, 36000, 128, 128), waterMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -3.0;
  group.add(ocean);

  // Photo #2: Wind-Rippled Golden Sand Beach Rim (with bumpMap quartz grain!)
  const sandMat = new THREE.MeshStandardMaterial({
    map: getSandTexture(),
    bumpMap: getSandBumpTexture(),
    bumpScale: 0.16,
    roughness: 0.9,
    metalness: 0.04
  });
  const beach = new THREE.Mesh(
    new THREE.CylinderGeometry(WORLD_RADIUS + 200, WORLD_RADIUS + 500, 3.6, 84),
    sandMat
  );
  beach.position.y = -2.0;
  group.add(beach);

  // Photo #1: Vibrant sunlit emerald-lime grass ground (dense 3D swaying blade carpet rendered live by DynamicGrassSystem!)
  const land = new THREE.Mesh(
    new THREE.CylinderGeometry(WORLD_RADIUS - 180, WORLD_RADIUS + 140, 0.5, 84),
    new THREE.MeshStandardMaterial({ map: getVibrantGrassGroundTexture(), roughness: 0.92, metalness: 0.02 })
  );
  land.position.y = -0.25;
  land.receiveShadow = true;
  group.add(land);

  // Distinct Biome Ground Patches (Desert East, Snow North, City Center, Port SE, Airfield West)
  const makePatch = (x, z, r, mat) => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(r, 48),
      mat instanceof THREE.Material ? mat : new THREE.MeshStandardMaterial({ color: mat, roughness: 0.96 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, -0.02, z);
    group.add(m);
  };
  makePatch(2450, -300, 1400, sandMat);   // Photo #2: Wind-rippled desert sand dunes!
  makePatch(0, -2550, 1300, 0xdbeafe);    // Alpine Snow
  makePatch(0, 0, 740, 0x3f4754);         // Metropolis Concrete
  makePatch(2200, 2200, 680, 0x38414e);   // Mega Port Tarmac

  // Detailed Airfield Drag Runway with Touchdown Markings & Control Tower
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 1850),
    new THREE.MeshStandardMaterial({ map: getRunwayTexture(), bumpMap: getAsphaltBumpTexture(), bumpScale: 0.04, roughness: 0.68, metalness: 0.14 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-2600, 0.08, 50);
  group.add(runway);
  const ctrlTower = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 78, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 }));
  ctrlTower.position.set(-2490, 39, -120);
  group.add(ctrlTower);
  const ctrlPod = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 12, 12), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6, roughness: 0.2, transparent: true, opacity: 0.78 }));
  ctrlPod.position.set(-2490, 82, -120);
  group.add(ctrlPod);
  grid.addCircle(-2490, -120, 12);

  // Asphalt Helper
  const roadBaseTex = getAsphaltTexture({ lines: true });
  function addRingRoad(radius, width, segs = 128) {
    const pos = [], uv = [], idx = [];
    const hw = width * 0.5;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * (radius - hw), 0.1, sa * (radius - hw), ca * (radius + hw), 0.1, sa * (radius + hw));
      uv.push(0, i * 1.4, 1, i * 1.4);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: roadBaseTex, bumpMap: getAsphaltBumpTexture(), bumpScale: 0.04, roughness: 0.7, metalness: 0.12 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function addStraightRoad(x1, z1, x2, z2, width = 26) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const tex = roadBaseTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, len / 28));
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, len),
      new THREE.MeshStandardMaterial({ map: tex, bumpMap: getAsphaltBumpTexture(), bumpScale: 0.04, roughness: 0.7, metalness: 0.12 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.atan2(dx, dz);
    mesh.position.set((x1 + x2) * 0.5, 0.11, (z1 + z2) * 0.5);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Build Road Network
  addRingRoad(HIGHWAY_RADIUS, HIGHWAY_WIDTH, 200);
  addRingRoad(OUTER_RING_RADIUS, 34, 160);
  addRingRoad(1350, 28, 96);
  addStraightRoad(0, -HIGHWAY_RADIUS, 0, HIGHWAY_RADIUS, 34);
  addStraightRoad(-HIGHWAY_RADIUS, 0, HIGHWAY_RADIUS, 0, 34);
  addStraightRoad(-550, -550, 550, -550, 22);
  addStraightRoad(-550, 550, 550, 550, 22);
  addStraightRoad(-550, -550, -550, 550, 22);
  addStraightRoad(550, -550, 550, 550, 22);
  addStraightRoad(-280, -550, -280, 550, 20);
  addStraightRoad(280, -550, 280, 550, 20);
  addStraightRoad(-550, -280, 550, -280, 20);
  addStraightRoad(-550, 280, 550, 280, 20);
  addStraightRoad(550, 550, 4900, 4900, 28);
  addStraightRoad(-550, -550, -4900, -4900, 28);
  addStraightRoad(550, -550, 4900, -4900, 28);
  addStraightRoad(-550, 550, -4900, 4900, 28);

  // Central Plaza Monument (with hitbox!)
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 34, 4, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  plazaBase.position.y = 2;
  group.add(plazaBase);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(8, 72, 6),
    new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x005577, metalness: 0.85, roughness: 0.18 })
  );
  spire.position.y = 38;
  group.add(spire);
  grid.addCircle(0, 0, 32);

  // Giant Suspension Bridge Towers (with hitboxes!)
  [-1, 1].forEach((side) => {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(8, 120, 8),
      new THREE.MeshStandardMaterial({ color: 0xd62828, metalness: 0.5, roughness: 0.4 })
    );
    tower.position.set(side * 24, 60, 2150);
    group.add(tower);
    grid.addBox(side * 24 - 4, side * 24 + 4, 2146, 2154);
  });
  const arch = new THREE.Mesh(
    new THREE.BoxGeometry(56, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xd62828 })
  );
  arch.position.set(0, 96, 2150);
  group.add(arch);

  // Suspension Bridge Catenary Main Cables & Vertical Suspenders
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  [-1, 1].forEach((side) => {
    const pts = [];
    for (let i = -10; i <= 10; i++) {
      const z = 2150 + i * 24;
      const y = 26 + (i * i) * 0.72;
      pts.push(new THREE.Vector3(side * 24, y, z));
      if (i % 2 === 0 && i !== 0) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, y, 6), cableMat);
        drop.position.set(side * 24, y * 0.5, z);
        group.add(drop);
      }
    }
    const cCurve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cCurve, 32, 0.9, 8, false), cableMat));
  });

  // Mega Port Giant Industrial Red Gantry Cranes (with hitboxes!)
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xd62828, metalness: 0.55, roughness: 0.38 });
  [[1920, 2450], [2480, 2450]].forEach(([cx, cz]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    [-16, 16].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 92, 4), craneMat);
      leg.position.set(lx, 46, 0);
      cg.add(leg);
      grid.addBox(cx + lx - 2.5, cx + lx + 2.5, cz - 2.5, cz + 2.5);
    });
    const boom = new THREE.Mesh(new THREE.BoxGeometry(46, 5, 110), craneMat);
    boom.position.set(0, 74, 24);
    cg.add(boom);
    group.add(cg);
  });

  // Detailed Boulevard Streetlamps & Sidewalk Curbs along Central North-South & East-West Expressways
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.75, roughness: 0.3 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  const lampGlow = getGlowSpriteTexture('#ffe8b3');
  const lampCoords = [];
  for (let d = -1600; d <= 1600; d += 120) {
    if (Math.abs(d) < 90) continue;
    lampCoords.push([-20, d, 1], [20, d, -1], [d, -20, 0], [d, 20, 0]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.18, 0.28, 11.5, 8);
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const lampDummy = new THREE.Object3D();
  lampCoords.forEach(([lx, lz], idx) => {
    lampDummy.position.set(lx, 5.75, lz);
    lampDummy.scale.set(1, 1, 1);
    lampDummy.rotation.set(0, 0, 0);
    lampDummy.updateMatrix();
    poleInst.setMatrixAt(idx, lampDummy.matrix);
    if (Math.abs(lx) <= 22 && Math.abs(lz) <= 1050) {
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.55), lampMat);
      bulb.position.set(lx + (lx < 0 ? 1.4 : -1.4), 11.5, lz);
      group.add(bulb);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: lampGlow, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow.scale.set(6, 6, 1);
      glow.position.copy(bulb.position);
      group.add(glow);
    }
  });
  group.add(poleInst);

  // Subtle concrete sidewalk strips flanking central N-S avenue (eliminates flat bare grass right beside tires!)
  const swMat = new THREE.MeshStandardMaterial({ color: 0x525a66, roughness: 0.9 });
  [-21, 21].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(8, 2200), swMat);
    sw.rotation.x = -Math.PI / 2;
    sw.position.set(sx, 0.09, 0);
    group.add(sw);
  });

  // Blinking Lighthouse Beam Glow Halo
  const lhHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowSpriteTexture('#ffe66d'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  lhHalo.scale.set(70, 70, 1);
  lhHalo.position.set(-3550, 90, 1200);
  group.add(lhHalo);

  // Lighthouse Landmark (with hitbox!)
  const lh = new THREE.Mesh(
    new THREE.CylinderGeometry(10, 16, 86, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  lh.position.set(-3550, 43, 1200);
  group.add(lh);
  const lhBulb = new THREE.Mesh(new THREE.SphereGeometry(9, 14, 12), new THREE.MeshBasicMaterial({ color: 0xffe66d }));
  lhBulb.position.set(-3550, 90, 1200);
  group.add(lhBulb);
  grid.addCircle(-3550, 1200, 17);

  // Helper to check if point is clear of main roads
  function isClearOfRoads(x, z, margin = 38) {
    const r = Math.hypot(x, z);
    if (Math.abs(r - HIGHWAY_RADIUS) < HIGHWAY_WIDTH * 0.5 + margin) return false;
    if (Math.abs(r - OUTER_RING_RADIUS) < 20 + margin) return false;
    if (Math.abs(r - 1350) < 16 + margin) return false;
    if (Math.abs(x) < 22 + margin || Math.abs(z) < 22 + margin) return false;
    if (Math.abs(Math.abs(x) - 550) < 14 + margin && Math.abs(z) < 600) return false;
    if (Math.abs(Math.abs(z) - 550) < 14 + margin && Math.abs(x) < 600) return false;
    if (Math.abs(Math.abs(x) - 280) < 12 + margin && Math.abs(z) < 580) return false;
    if (Math.abs(Math.abs(z) - 280) < 12 + margin && Math.abs(x) < 580) return false;
    if (Math.abs(Math.abs(x) - Math.abs(z)) < 32 + margin && Math.abs(x) > 500 && Math.abs(x) < 5000) return false;
    if (x > -2680 && x < -2520 && z > -920 && z < 1020) return false;
    return true;
  }

  // INSTANCED BUILDINGS (Downtown Skyscrapers + Suburban Blocks) — EVERY SINGLE ONE HAS A HITBOX!
  const bldgMats = [
    new THREE.MeshStandardMaterial({ map: getBuildingTexture('#1d2d44', '#00e5ff'), roughness: 0.45, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: getBuildingTexture('#263859', '#ffb703'), roughness: 0.45, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ map: getBuildingTexture('#1e293b', '#ff2d55'), roughness: 0.48, metalness: 0.3 })
  ];
  const dummy = new THREE.Object3D();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  const cityBlocks = [
    [-415, -415], [-140, -415], [140, -415], [415, -415],
    [-415, -140], [-140, -140], [140, -140], [415, -140],
    [-415, 140], [-140, 140], [140, 140], [415, 140],
    [-415, 415], [-140, 415], [140, 415], [415, 415]
  ];
  const bldgData = [[], [], []];
  const pendingBldgCols = [];
  cityBlocks.forEach(([bx, bz]) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = bx + dx * 68;
        const cz = bz + dz * 68;
        if (Math.hypot(cx, cz) < 85) continue;
        const bw = 36 + rng() * 20;
        const bd = 36 + rng() * 20;
        const bh = 65 + rng() * 195;
        const bucket = Math.floor(rng() * 3);
        const instIdx = bldgData[bucket].length;
        bldgData[bucket].push({ x: cx, z: cz, w: bw, h: bh, d: bd });
        pendingBldgCols.push({ bucket, instIdx, x: cx, z: cz, w: bw, h: bh, d: bd });
      }
    }
  });
  for (let i = 0; i < 180; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 760 + rng() * 520;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    if (!isClearOfRoads(cx, cz, 45)) continue;
    const bw = 32 + rng() * 28;
    const bd = 32 + rng() * 28;
    const bh = 32 + rng() * 105;
    const bucket = Math.floor(rng() * 3);
    const instIdx = bldgData[bucket].length;
    bldgData[bucket].push({ x: cx, z: cz, w: bw, h: bh, d: bd });
    pendingBldgCols.push({ bucket, instIdx, x: cx, z: cz, w: bw, h: bh, d: bd });
  }
  const bldgInsts = [];
  bldgData.forEach((arr, bi) => {
    if (arr.length === 0) { bldgInsts.push(null); return; }
    const inst = new THREE.InstancedMesh(unitBox, bldgMats[bi], arr.length);
    arr.forEach((b, i) => {
      dummy.position.set(b.x, b.h * 0.5, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    group.add(inst);
    bldgInsts.push(inst);
  });
  // Register exact tight hitboxes WITH breakable building metadata!
  pendingBldgCols.forEach((b) => {
    grid.addBox(b.x - b.w * 0.5, b.x + b.w * 0.5, b.z - b.d * 0.5, b.z + b.d * 0.5, {
      kind: 'building',
      inst: bldgInsts[b.bucket],
      instIdx: b.instIdx,
      x: b.x, z: b.z, w: b.w, h: b.h, d: b.d
    });
  });

  // HERO SEE-THROUGH GLASS SKYSCRAPERS lining the main boulevard approaches (REAL visible interior slabs, core & warm ceiling lights!)
  const heroTowers = [
    [-68, 490, 44, 130, 44, '#00e5ff'],
    [68, 490, 44, 118, 44, '#ffb703'],
    [-68, -490, 44, 145, 44, '#00ff99'],
    [68, -490, 44, 128, 44, '#ff2d55'],
    [490, -68, 42, 112, 42, '#00e5ff'],
    [-490, 68, 42, 122, 42, '#ffb703']
  ];
  heroTowers.forEach(([tx, tz, tw, th, td, accent]) => {
    const tower = createSeeThroughSkyscraper(tw, th, td, accent);
    tower.position.set(tx, 0, tz);
    group.add(tower);
    grid.addBox(tx - tw * 0.5, tx + tw * 0.5, tz - td * 0.5, tz + td * 0.5, {
      kind: 'house', // Shatters glass & collapses cleanly when blasted through!
      mesh: tower,
      x: tx, z: tz
    });
  });

  // PHOTO #2: 40 DESTRUCTIBLE MODERN LUXURY VILLAS / HOUSES along scenic avenues & coast!
  const villaCoords = [];
  for (let z = -1050; z <= 1050; z += 180) {
    if (Math.abs(z) < 620) continue;
    villaCoords.push([-48, z, Math.PI / 2], [48, z, -Math.PI / 2]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 1435;
    villaCoords.push([Math.cos(a) * r, Math.sin(a) * r, -a - Math.PI / 2]);
  }
  villaCoords.forEach(([vx, vz, rotY]) => {
    if (!isClearOfRoads(vx, vz, 18)) return;
    const villa = createModernLuxuryHouse();
    villa.position.set(vx, 0, vz);
    villa.rotation.y = rotY;
    group.add(villa);
    // Tight hitbox matching the villa footprint (breakable!)
    grid.addBox(vx - 10, vx + 10, vz - 9, vz + 9, {
      kind: 'house',
      mesh: villa,
      x: vx, z: vz
    });
  });

  // Airfield Hangars (with hitboxes!)
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, metalness: 0.4 });
  [-450, -100, 260, 620].forEach((hz) => {
    const hx = -2750;
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(90, 26, 120), hangarMat);
    hangar.position.set(hx, 13, hz);
    group.add(hangar);
    grid.addBox(hx - 45, hx + 45, hz - 60, hz + 60);
  });

  // Mega Port Shipping Containers (with hitboxes!)
  const contMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.6, metalness: 0.3 });
  const contPositions = [];
  for (let i = 0; i < 65; i++) {
    const cx = 1750 + rng() * 880;
    const cz = 1750 + rng() * 880;
    if (Math.abs(cx - cz) < 85) continue; // Keep port road open
    contPositions.push([cx, cz, rng() > 0.5]);
    if (contPositions[contPositions.length - 1][2]) grid.addBox(cx - 18, cx + 18, cz - 7, cz + 7);
    else grid.addBox(cx - 7, cx + 7, cz - 18, cz + 18);
  }
  const contInst = new THREE.InstancedMesh(new THREE.BoxGeometry(36, 14, 14), contMat, contPositions.length);
  contPositions.forEach(([cx, cz, rot], i) => {
    dummy.position.set(cx, 7, cz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, rot ? 0 : Math.PI / 2, 0);
    dummy.updateMatrix();
    contInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(contInst);

  // PHOTO #1: INSTANCED REALISTIC BRANCHING OAK TREES (Bark trunks + feathery alpha-cutout leaf cards — BREAKABLE!)
  const treeCoords = [];
  for (let i = 0; i < 2400; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 640 + rng() * (WORLD_RADIUS - 1200);
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    if (!isClearOfRoads(tx, tz, 34)) continue;
    if (tx > 1700 && tx < 2700 && tz > 1700 && tz < 2700) continue;
    if (tx > 1600 && tx < 3400 && Math.abs(tz + 300) < 950) continue;
    treeCoords.push([tx, tz, 0.95 + rng() * 1.15]);
  }
  const barkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), roughness: 0.96 });
  const oakFoliageMat = new THREE.MeshStandardMaterial({
    map: getOakFoliageTexture(),
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.88
  });
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 1.8, 12, 8), barkMat, treeCoords.length);
  const foliageGeo = new THREE.PlaneGeometry(30, 26);
  const canopyA = new THREE.InstancedMesh(foliageGeo, oakFoliageMat, treeCoords.length);
  const canopyB = new THREE.InstancedMesh(foliageGeo, oakFoliageMat, treeCoords.length);
  const canopyC = new THREE.InstancedMesh(foliageGeo, oakFoliageMat, treeCoords.length);
  treeCoords.forEach(([tx, tz, sc], i) => {
    const yaw = rng() * Math.PI;
    dummy.position.set(tx, 6 * sc, tz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 16 * sc, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    canopyA.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, yaw + Math.PI / 3, 0);
    dummy.updateMatrix();
    canopyB.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, yaw + (Math.PI * 2) / 3, 0);
    dummy.updateMatrix();
    canopyC.setMatrixAt(i, dummy.matrix);

    grid.addCircle(tx, tz, 1.9 * sc, {
      kind: 'tree',
      insts: [trunkInst, canopyA, canopyB, canopyC],
      instIdx: i,
      x: tx, z: tz, sc
    });
  });
  group.add(trunkInst, canopyA, canopyB, canopyC);

  // PHOTO #4: JAGGED RIDGED ALPINE PEAKS & DESERT MESAS (Custom elevation + slope snow/granite shader!)
  const alpinePeakMat = createAlpineMountainShader(false, false);
  const desertPeakMat = createAlpineMountainShader(true, false);
  const peakGeos = [0, 1, 2].map((s) => createRidgedMountainGeometry(1, 1, s * 2.1 + 0.5));
  for (let i = 0; i < 110; i++) {
    const isMtn = i < 65;
    const rx = isMtn ? (rng() - 0.5) * 3400 : 1550 + rng() * 2200;
    const rz = isMtn ? -1650 - rng() * 2400 : -1300 + rng() * 2000;
    if (!isClearOfRoads(rx, rz, 120)) continue;
    const rad = isMtn ? 110 + rng() * 140 : 48 + rng() * 75;
    const h = isMtn ? 160 + rng() * 240 : 52 + rng() * 95;
    const peak = new THREE.Mesh(peakGeos[i % 3], isMtn ? alpinePeakMat : desertPeakMat);
    peak.position.set(rx, h * 0.44, rz);
    peak.scale.set(rad, h, rad);
    peak.rotation.y = rng() * Math.PI * 2;
    group.add(peak);
    grid.addCircle(rx, rz, rad * 0.72);
  }

  // Stunt Ramps scattered across Port, Airfield & Expressways
  function addRamp(x, z, width, length, height, headingRad) {
    const dirX = Math.sin(headingRad);
    const dirZ = Math.cos(headingRad);
    const shape = new THREE.Shape();
    shape.moveTo(-length * 0.5, 0);
    shape.lineTo(length * 0.5, 0);
    shape.lineTo(length * 0.5, height);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(-Math.PI / 2);
    const ramp = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }));
    ramp.position.set(x, 0, z);
    ramp.rotation.y = headingRad;
    group.add(ramp);
    ramps.push({ x, z, width, length, height, dirX, dirZ, heading: headingRad });
  }
  addRamp(0, 920, 18, 28, 5.5, 0);
  addRamp(2200, 2100, 16, 26, 5.8, Math.PI);
  addRamp(2320, 2240, 16, 26, 6.2, -Math.PI / 2);
  addRamp(-2600, 150, 22, 32, 6.5, Math.PI);
  addRamp(1850, 0, 18, 28, 5.2, Math.PI / 2);

  // Boost Pads around the Mega Island
  const boostMat = new THREE.MeshBasicMaterial({ map: getBoostTexture(), transparent: true, opacity: 0.92 });
  const bLocs = [
    { x: 0, z: 420, h: Math.PI },
    { x: 0, z: 1650, h: 0 },
    { x: -2600, z: 680, h: Math.PI },
    { x: -2600, z: -220, h: Math.PI },
    { x: HIGHWAY_RADIUS, z: 0, h: 0 },
    { x: -HIGHWAY_RADIUS, z: 0, h: Math.PI },
    { x: 0, z: -HIGHWAY_RADIUS, h: Math.PI / 2 },
    { x: 0, z: HIGHWAY_RADIUS, h: -Math.PI / 2 },
    { x: 1350, z: 0, h: 0 },
    { x: -1350, z: 0, h: Math.PI }
  ];
  bLocs.forEach((b) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(10, 18), boostMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = b.h;
    pad.position.set(b.x, 0.18, b.z);
    group.add(pad);
    boostPads.push({ pos: new THREE.Vector3(b.x, 0, b.z), tangent: new THREE.Vector3(Math.sin(b.h), 0, Math.cos(b.h)), radius: 9 });
  });

  // Speed Traps
  const traps = [
    { x: -2600, z: -550, label: 'AIRFIELD TOP-SPEED TRAP' },
    { x: 0, z: -2100, label: 'NORTH EXPRESSWAY TRAP' },
    { x: HIGHWAY_RADIUS, z: 950, label: 'COASTAL SUPER-TRAP' },
    { x: 1900, z: 0, label: 'DESERT HIGHWAY TRAP' }
  ];
  traps.forEach((t) => {
    const tg = new THREE.Group();
    tg.position.set(t.x, 0, t.z);
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 1.5), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      p.position.set(s * 18, 5.5, 0);
      tg.add(p);
      grid.addBox(t.x + s * 18 - 1, t.x + s * 18 + 1, t.z - 1, t.z + 1);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(38, 1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0xff2d55 }));
    top.position.set(0, 11, 0);
    tg.add(top);
    group.add(tg);
    speedTraps.push({ x: t.x, z: t.z, radius: 19, label: t.label, cooldown: 0 });
  });

  // Populate the ENTIRE colossal 18,000x18,000 continent with living real-world districts & traffic!
  const worldLife = populateMegaWorld(group, grid, rng);

  // AI Cruise Loop along Coastal Super-Highway
  const cruiseSamples = [];
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    cruiseSamples.push({
      u: i / 200,
      pos: new THREE.Vector3(Math.cos(a) * HIGHWAY_RADIUS, 0.1, Math.sin(a) * HIGHWAY_RADIUS),
      tangent: new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).normalize(),
      right: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).normalize()
    });
  }

  return {
    type: 'openworld',
    group,
    biome,
    roads: OPEN_WORLD_ROADS,
    landmarks: OPEN_WORLD_LANDMARKS,
    worldRadius: WORLD_RADIUS,
    samples: cruiseSamples,
    roadWidth: HIGHWAY_WIDTH,
    boostPads,
    speedTraps,
    ramps,
    fuelStations: worldLife.fuelStations,
    traffic: worldLife.traffic,
    getSurface(x, z) {
      const d = Math.hypot(x, z);
      if (Math.abs(d - HIGHWAY_RADIUS) < 24 || Math.abs(d - OUTER_RING_RADIUS) < 20 || Math.abs(d - 1350) < 18) return { type: 'asphalt', grip: 1.0, drag: 1.0 };
      if (Math.abs(x) < 22 || Math.abs(z) < 22 || d < 620) return { type: 'asphalt', grip: 1.0, drag: 1.0 };
      if (Math.abs(Math.abs(x) - Math.abs(z)) < 26 && Math.abs(x) > 500 && Math.abs(x) < 5000) return { type: 'asphalt', grip: 1.0, drag: 1.0 };
      if (x > -2655 && x < -2545 && z > -900 && z < 1000) return { type: 'asphalt', grip: 1.04, drag: 1.0 };
      if (x > 1650 && x < 2750 && z > 1650 && z < 2750) return { type: 'asphalt', grip: 0.96, drag: 1.0 };
      if (z < -1500 && Math.abs(x) < 2400) return { type: 'ice', grip: 0.62, drag: 0.92 };
      if (x > 1250 && Math.abs(z + 300) < 1800) return { type: 'offroad', grip: 0.52, drag: 0.88 };
      return { type: 'offroad', grip: 0.68, drag: 0.93 };
    },
    getGroundHeight(x, z) {
      let y = 0.08;
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        const dx = x - r.x;
        const dz = z - r.z;
        const fwd = dx * r.dirX + dz * r.dirZ;
        const lat = dx * -r.dirZ + dz * r.dirX;
        if (Math.abs(lat) <= r.width * 0.52 && Math.abs(fwd) <= r.length * 0.52) {
          const t = (fwd + r.length * 0.5) / r.length;
          y = Math.max(y, t * r.height + 0.08);
        }
      }
      return y;
    },
    constrainVehicle(state) {
      let collided = false;
      let strength = 0;

      // Island boundary
      const dist = Math.hypot(state.x, state.z);
      const maxR = WORLD_RADIUS - 25;
      if (dist > maxR) {
        const nx = state.x / dist;
        const nz = state.z / dist;
        state.x = nx * maxR;
        state.z = nz * maxR;
        const vn = state.vx * nx + state.vz * nz;
        if (vn > 0) {
          state.vx -= nx * vn * 1.25;
          state.vz -= nz * vn * 1.25;
          collided = true;
          strength = Math.max(strength, Math.min(1, vn / 30));
        }
      }

      // Tight O(1) spatial hash hitbox checks — with REAL BREAK-THROUGH DESTRUCTION!
      const nearby = grid.query(state.x, state.z);
      const carPad = 1.4;
      const spdKmh = Math.hypot(state.vx, state.vz) * 3.6;
      const dirX = Math.sin(state.heading);
      const dirZ = Math.cos(state.heading);
      const hideMat = new THREE.Matrix4().makeScale(0, 0, 0);
      const smashes = [];

      for (let i = 0; i < nearby.length; i++) {
        const b = nearby[i];
        if (!b.alive) continue;

        if (b.type === 'box') {
          if (state.x > b.minX - carPad && state.x < b.maxX + carPad && state.z > b.minZ - carPad && state.z < b.maxZ + carPad) {
            const meta = b.meta;
            // Smash right THROUGH Modern Luxury Houses (>42 KM/H) & Skyscrapers (>75 KM/H or Nitro!)
            if (meta?.kind === 'house' && (spdKmh > 42 || state.boosting)) {
              b.alive = false;
              state.vx *= 0.82;
              state.vz *= 0.82;
              collided = true;
              strength = Math.max(strength, 0.72);
              smashes.push({ kind: 'house', x: meta.x, z: meta.z, mesh: meta.mesh, dirX, dirZ });
              continue;
            }
            if (meta?.kind === 'building' && (spdKmh > 75 || state.boosting)) {
              b.alive = false;
              if (meta.inst) {
                meta.inst.setMatrixAt(meta.instIdx, hideMat);
                meta.inst.instanceMatrix.needsUpdate = true;
              }
              state.vx *= 0.68;
              state.vz *= 0.68;
              collided = true;
              strength = Math.max(strength, 0.95);
              smashes.push({ kind: 'building', x: meta.x, z: meta.z, w: meta.w, h: meta.h, d: meta.d, dirX, dirZ });
              continue;
            }

            const dL = Math.abs(state.x - (b.minX - carPad));
            const dR = Math.abs(b.maxX + carPad - state.x);
            const dT = Math.abs(state.z - (b.minZ - carPad));
            const dB = Math.abs(b.maxZ + carPad - state.z);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) { state.x = b.minX - carPad; if (state.vx > 0) state.vx *= -0.35; }
            else if (m === dR) { state.x = b.maxX + carPad; if (state.vx < 0) state.vx *= -0.35; }
            else if (m === dT) { state.z = b.minZ - carPad; if (state.vz > 0) state.vz *= -0.35; }
            else { state.z = b.maxZ + carPad; if (state.vz < 0) state.vz *= -0.35; }
            state.vx *= 0.78;
            state.vz *= 0.78;
            collided = true;
            strength = Math.max(strength, 0.6);
          }
        } else {
          const dx = state.x - b.x;
          const dz = state.z - b.z;
          const minD = b.r + carPad;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD * minD && d2 > 0.0001) {
            const meta = b.meta;
            // Smash right THROUGH Trees (>22 KM/H) — snap & topple over!
            if (meta?.kind === 'tree' && (spdKmh > 22 || state.boosting)) {
              b.alive = false;
              meta.insts.forEach((im) => {
                im.setMatrixAt(meta.instIdx, hideMat);
                im.instanceMatrix.needsUpdate = true;
              });
              state.vx *= 0.9;
              state.vz *= 0.9;
              collided = true;
              strength = Math.max(strength, 0.42);
              smashes.push({ kind: 'tree', x: meta.x, z: meta.z, sc: meta.sc, dirX, dirZ });
              continue;
            }

            const d = Math.sqrt(d2);
            const nx = dx / d;
            const nz = dz / d;
            state.x = b.x + nx * minD;
            state.z = b.z + nz * minD;
            const vn = state.vx * nx + state.vz * nz;
            if (vn < 0) {
              state.vx -= nx * vn * 1.35;
              state.vz -= nz * vn * 1.35;
              state.vx *= 0.8;
              state.vz *= 0.8;
              collided = true;
              strength = Math.max(strength, Math.min(1, Math.abs(vn) / 26));
            }
          }
        }
      }

      return { collided, strength, smashes };
    },
    getSpawnPose(slotIndex = 0) {
      const col = (slotIndex % 2 === 0 ? -1 : 1) * 5.0;
      const row = Math.floor(slotIndex / 2) * 8;
      return {
        x: col,
        y: 0.15,
        z: 700 + row,
        heading: Math.PI, // Heading north into Metropolis
        trackIndex: slotIndex * 8
      };
    },
    getClosestSample(x, z) {
      let bestIdx = 0;
      let bestD2 = Infinity;
      for (let i = 0; i < cruiseSamples.length; i++) {
        const s = cruiseSamples[i];
        const dx = x - s.pos.x;
        const dz = z - s.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
      return { index: bestIdx, sample: cruiseSamples[bestIdx], lateral: 0, distSq: bestD2 };
    },
    highlightCheckpoint() {},
    getZoneName(x, z) {
      const d = Math.hypot(x, z);
      if (d < 640) return 'METROPOLIS DOWNTOWN';
      if (x > 1650 && x < 2800 && z > 1650 && z < 2800) return 'MEGA PORT ARENA';
      if (x > -2720 && x < -2480 && Math.abs(z) < 1050) return 'AIRFIELD DRAG STRIP';
      if (z < -1550 && Math.abs(x) < 2600) return 'ALPINE HIGHLANDS';
      if (x > 1350 && Math.abs(z + 300) < 1900) return 'DESERT CANYON';
      if (Math.abs(x) < 65 && z > 1950 && z < 2350) return 'SUSPENSION BRIDGE';
      if (Math.abs(d - HIGHWAY_RADIUS) < 90) return 'COASTAL SUPER-HIGHWAY';
      if (Math.abs(d - OUTER_RING_RADIUS) < 85) return 'OUTER RING EXPRESSWAY';
      if (Math.abs(d - 1350) < 75) return 'INNER RING EXPRESSWAY';
      return 'TITAN CONTINENT OUTSKIRTS';
    },
    updateVisuals(time, dt = 0.016) {
      waterMat.uniforms.uTime.value = time;
      worldLife.update(time, dt);
    }
  };
}
