import * as THREE from 'three';
import { getBarkTexture, getOakFoliageTexture } from './natureAssets.js';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// =========================================================================
// PHOTO #1: LUSH DEW-SPARKLING 3D GRASS BLADES (Vibrant sunlit lime/emerald!)
// =========================================================================
export function getVibrantGrassGroundTexture() {
  if (cache.has('grass_vivid_ground')) return cache.get('grass_vivid_ground');
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b7321';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rad = 16 + Math.random() * 44;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    g.addColorStop(0, i % 3 === 0 ? '#6aa829' : i % 3 === 1 ? '#295414' : '#4f8c22');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 24000; i++) {
    const b = Math.random();
    ctx.fillStyle = b > 0.9 ? 'rgba(218, 255, 168, 0.55)' : b > 0.5 ? '#5c9e24' : '#2c5915';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(160, 160);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('grass_vivid_ground', tex);
  return tex;
}

export function getGrassBladeTuftTexture() {
  if (cache.has('grass_tuft')) return cache.get('grass_tuft');
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Draw 42 crisp tapered curving sunlit blades with tiny sparkling morning dew droplets!
  for (let i = 0; i < 42; i++) {
    const x0 = 18 + Math.random() * 220;
    const h = 110 + Math.random() * 140;
    const lean = (Math.random() - 0.5) * 65;
    const w = 4 + Math.random() * 6;
    const g = ctx.createLinearGradient(x0, 256, x0 + lean, 256 - h);
    g.addColorStop(0, '#1e420e');
    g.addColorStop(0.55, '#4b921b');
    g.addColorStop(1, '#a6df42');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.5, 256);
    ctx.quadraticCurveTo(x0 + lean * 0.35 - w * 0.2, 256 - h * 0.55, x0 + lean, 256 - h);
    ctx.quadraticCurveTo(x0 + lean * 0.35 + w * 0.45, 256 - h * 0.55, x0 + w * 0.5, 256);
    ctx.closePath();
    ctx.fill();

    // Sparkling morning dew droplet glints on blades!
    if (Math.random() > 0.62) {
      const t = 0.3 + Math.random() * 0.55;
      const dx = x0 + lean * t * 0.7;
      const dy = 256 - h * t;
      ctx.fillStyle = 'rgba(255, 255, 240, 0.92)';
      ctx.beginPath();
      ctx.arc(dx, dy, 2.2 + Math.random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('grass_tuft', tex);
  return tex;
}

// =========================================================================
// PHOTO #2: MODERN LUXURY VILLA / HOUSE (White stucco, cedar louvers, glass!)
// =========================================================================
function getWoodSlatTexture() {
  if (cache.has('wood_slat')) return cache.get('wood_slat');
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a3921';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#744b2b' : '#633e22';
    ctx.fillRect(0, y, 256, 13);
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(0, y + 13, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('wood_slat', tex);
  return tex;
}

function getLatticeTexture() {
  if (cache.has('jaali_lattice')) return cache.get('jaali_lattice');
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#261d17';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#ffd99e';
  for (let y = 14; y < 248; y += 22) {
    for (let x = 14; x < 118; x += 22) {
      ctx.beginPath();
      ctx.ellipse(x + (y % 44 === 0 ? 5 : -2), y, 7, 5, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('jaali_lattice', tex);
  return tex;
}

// Builds a faithful two-story contemporary luxury villa matching Photo #2 —
// with TRUE SEE-THROUGH GLASS WINDOWS revealing actual modeled 3D interior rooms & furniture!
export function createModernLuxuryHouse() {
  const g = new THREE.Group();
  const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf0ece3, roughness: 0.72, metalness: 0.04 });
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodSlatTexture(), roughness: 0.75 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.88 });
  const floorTileMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.45 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.88 });
  const warmCeilMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad8f5,
    transparent: true,
    opacity: 0.24, // Real see-through window glass!
    roughness: 0.04,
    metalness: 0.22,
    clearcoat: 1.0,
    reflectivity: 1.0,
    depthWrite: false
  });
  const railGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.22,
    depthWrite: false
  });
  const latticeMat = new THREE.MeshBasicMaterial({ map: getLatticeTexture() });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, metalness: 0.75, roughness: 0.35 });

  // Ground floor back & side walls (OPEN front & windows so you see straight inside!)
  const gFloor = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.35, 10.2), floorTileMat);
  gFloor.position.set(-2.3, 0.18, 0);
  const gBack = new THREE.Mesh(new THREE.BoxGeometry(11.4, 4.4, 0.6), stuccoMat);
  gBack.position.set(-2.3, 2.2, -4.8);
  const gSideL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.4, 10.2), stuccoMat);
  gSideL.position.set(-7.7, 2.2, 0);
  const gSideR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.4, 5.2), stuccoMat);
  gSideR.position.set(3.1, 2.2, -2.5);
  g.add(gFloor, gBack, gSideL, gSideR);

  // Modeled 3D Living Room Interior (Sofa, Coffee Table, Warm Ceiling Light Strip!)
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 1.5), sofaMat);
  sofaBase.position.set(-3.2, 0.75, -1.6);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.4), sofaMat);
  sofaBack.position.set(-3.2, 1.25, -2.2);
  const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.2), woodMat);
  table.position.set(-3.2, 0.6, 0.4);
  const kitchenIsland = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 1.3), stuccoMat);
  kitchenIsland.position.set(0.8, 0.9, -2.0);
  const gLight = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.18, 5.2), warmCeilMat);
  gLight.position.set(-2.4, 4.15, 0);
  g.add(sofaBase, sofaBack, table, kitchenIsland, gLight);

  // Interior wooden staircase visible straight through front entry glass!
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.65), woodMat);
    step.position.set(1.6, 0.6 + i * 0.62, 1.8 - i * 0.7);
    g.add(step);
  }

  // Real transparent sliding glass facade (ground floor) + black mullions
  const gGlass = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 4.0), clearGlassMat);
  gGlass.position.set(-2.3, 2.2, 4.9);
  g.add(gGlass);
  [-5.2, -2.3, 0.6].forEach((mx) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.2, 0.18), metalMat);
    mullion.position.set(mx, 2.2, 4.9);
    g.add(mullion);
  });

  // Carport support pillars
  const cpColA = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.65), stoneMat);
  cpColA.position.set(7.4, 2.2, 4.4);
  const cpColB = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.65), stoneMat);
  cpColB.position.set(7.4, 2.2, -4.4);
  g.add(cpColA, cpColB);

  // Cantilevered mid-floor white concrete balcony slab
  const midSlab = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.85, 12.2), stuccoMat);
  midSlab.position.set(0.2, 4.6, 0.8);
  g.add(midSlab);

  // Upper floor open-front shell (Back wall + sides + real interior bed/desk/light!)
  const uBack = new THREE.Mesh(new THREE.BoxGeometry(15.6, 4.4, 0.6), stuccoMat);
  uBack.position.set(0.4, 7.2, -5.0);
  const uSideR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.4, 9.6), stuccoMat);
  uSideR.position.set(7.9, 7.2, -0.4);
  const uLight = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.18, 5.2), warmCeilMat);
  uLight.position.set(0.6, 9.15, -0.6);
  const uBed = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 2.8), sofaMat);
  uBed.position.set(-1.0, 5.45, -2.0);
  const uDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 1.1), woodMat);
  uDesk.position.set(4.5, 5.5, -2.2);
  g.add(uBack, uSideR, uLight, uBed, uDesk);

  // Upper floor see-through sliding glass wall + dark window frames
  const uGlass = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 4.1), clearGlassMat);
  uGlass.position.set(0.4, 7.1, 4.35);
  g.add(uGlass);
  [-3.8, -0.5, 2.8, 5.8].forEach((mx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.2, 0.18), metalMat);
    m.position.set(mx, 7.1, 4.35);
    g.add(m);
  });

  // Dark vertical feature tower (Left side, with backlit decorative lattice window!)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.6, 11.2, 10.6), stoneMat);
  tower.position.set(-7.6, 5.6, 0.4);
  g.add(tower);
  const towerWood = new THREE.Mesh(new THREE.BoxGeometry(2.4, 10.4, 0.25), woodMat);
  towerWood.position.set(-7.6, 5.5, 5.75);
  g.add(towerWood);
  const latticeWin = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 7.6), latticeMat);
  latticeWin.position.set(-7.6, 5.6, 5.9);
  g.add(latticeWin);

  // Top overhanging wood-soffit roof canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.8, 12.4), stuccoMat);
  roof.position.set(0.4, 9.7, 0.6);
  g.add(roof);
  const soffit = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), woodMat);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.set(0.4, 9.28, 1.4);
  g.add(soffit);

  // Right balcony vertical cedar wood louver screen
  for (let i = 0; i < 5; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.48), woodMat);
    louver.position.set(3.4 + i * 0.92, 7.2, 6.2);
    g.add(louver);
  }

  // Frameless tinted glass balcony railing
  const rail = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.2, 0.14), railGlassMat);
  rail.position.set(2.2, 5.65, 6.7);
  g.add(rail);

  // Front modern slatted wood & steel compound perimeter wall + gate
  const gate = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.1, 0.28), woodMat);
  gate.position.set(-1.5, 1.05, 8.2);
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 0.4), stuccoMat);
  wallL.position.set(-7.6, 1.1, 8.2);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.2, 0.4), metalMat);
  wallR.position.set(5.6, 1.1, 8.2);
  g.add(gate, wallL, wallR);

  return g;
}

// =========================================================================
// DESTRUCTIBLE PHYSICS MANAGER: Falling Trees, Exploding Houses & Collapsing Towers!
// =========================================================================
export class DestructionSystem {
  constructor(scene) {
    this.scene = scene;
    this.debris = [];      // { mesh, vx, vy, vz, rx, ry, rz, life, maxLife, grounded }
    this.fallingTrees = []; // { group, dirX, dirZ, angle, angVel, age }
    this.collapsing = [];  // { mesh, sinkVel, tiltX, tiltZ, age }
    this.maxDebris = 180;

    // Shared geometries/materials for ultra-fast flying debris bursts
    this.chunkGeo = new THREE.BoxGeometry(1, 1, 1);
    this.leafGeo = new THREE.PlaneGeometry(2.6, 2.6);
    this.barkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), roughness: 0.95 });
    this.foliageMat = new THREE.MeshStandardMaterial({
      map: getOakFoliageTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.88
    });
    this.stuccoMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.8 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.82 });
    this.glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.72, roughness: 0.1 });
    this.concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  }

  _spawnDebris(x, y, z, vx, vy, vz, mat, sx, sy, sz, life = 3.2) {
    if (this.debris.length >= this.maxDebris) {
      const old = this.debris.shift();
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.chunkGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.scene.add(mesh);
    this.debris.push({
      mesh,
      vx, vy, vz,
      rx: (Math.random() - 0.5) * 9,
      ry: (Math.random() - 0.5) * 9,
      rz: (Math.random() - 0.5) * 9,
      life: 0,
      maxLife: life
    });
  }

  // Tree snaps at base and topples over away from car impact vector with leaf/bark burst!
  smashTree(x, z, impactDirX, impactDirZ, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * scale, 1.45 * scale, 11 * scale, 7), this.barkMat);
    trunk.position.y = 5.5 * scale;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(24 * scale, 22 * scale), this.foliageMat);
      card.position.y = 13 * scale;
      card.rotation.y = (i / 3) * Math.PI;
      g.add(card);
    }
    this.scene.add(g);
    this.fallingTrees.push({
      group: g,
      axis: new THREE.Vector3(-impactDirZ, 0, impactDirX).normalize(),
      angle: 0,
      angVel: 1.6,
      age: 0
    });

    // Flying wood splinters & leaf burst
    for (let i = 0; i < 10; i++) {
      this._spawnDebris(
        x + (Math.random() - 0.5) * 4,
        3 + Math.random() * 8,
        z + (Math.random() - 0.5) * 4,
        impactDirX * (10 + Math.random() * 14) + (Math.random() - 0.5) * 12,
        6 + Math.random() * 10,
        impactDirZ * (10 + Math.random() * 14) + (Math.random() - 0.5) * 12,
        i < 4 ? this.barkMat : this.foliageMat,
        i < 4 ? 0.8 : 2.2,
        i < 4 ? 0.8 : 0.2,
        i < 4 ? 2.4 : 2.2,
        2.6
      );
    }
  }

  // House shatters into tumbling stucco walls, wood louvers & glass shards!
  smashHouse(x, z, impactDirX, impactDirZ, houseGroup = null) {
    if (houseGroup) this.scene.remove(houseGroup);
    const mats = [this.stuccoMat, this.stuccoMat, this.woodMat, this.glassMat, this.concreteMat];
    for (let i = 0; i < 20; i++) {
      const m = mats[i % mats.length];
      this._spawnDebris(
        x + (Math.random() - 0.5) * 12,
        1.5 + Math.random() * 8,
        z + (Math.random() - 0.5) * 10,
        impactDirX * (12 + Math.random() * 24) + (Math.random() - 0.5) * 18,
        7 + Math.random() * 16,
        impactDirZ * (12 + Math.random() * 24) + (Math.random() - 0.5) * 18,
        m,
        1.2 + Math.random() * 2.8,
        0.5 + Math.random() * 1.8,
        1.2 + Math.random() * 2.4,
        3.8
      );
    }
  }

  // Skyscraper cracks, tilts & collapses downward into concrete/glass rubble!
  smashBuilding(x, z, w, h, d, impactDirX, impactDirZ) {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.concreteMat);
    shell.position.set(x, h * 0.5, z);
    this.scene.add(shell);
    this.collapsing.push({
      mesh: shell,
      sinkVel: 2,
      tiltAxis: new THREE.Vector3(-impactDirZ, 0, impactDirX).normalize(),
      tiltAngle: 0,
      age: 0,
      h
    });
    for (let i = 0; i < 26; i++) {
      this._spawnDebris(
        x + (Math.random() - 0.5) * w * 0.8,
        4 + Math.random() * Math.min(45, h * 0.6),
        z + (Math.random() - 0.5) * d * 0.8,
        impactDirX * (10 + Math.random() * 22) + (Math.random() - 0.5) * 24,
        8 + Math.random() * 20,
        impactDirZ * (10 + Math.random() * 22) + (Math.random() - 0.5) * 24,
        i % 3 === 0 ? this.glassMat : this.concreteMat,
        2.5 + Math.random() * 4,
        1.5 + Math.random() * 3,
        2.5 + Math.random() * 4,
        4.2
      );
    }
  }

  update(dt) {
    // Update falling trees (accelerated topple -> bounce on ground -> fade)
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const t = this.fallingTrees[i];
      t.age += dt;
      if (t.angle < Math.PI * 0.48) {
        t.angVel += 4.6 * dt;
        const step = Math.min(t.angVel * dt, Math.PI * 0.48 - t.angle);
        t.angle += step;
        t.group.rotateOnWorldAxis(t.axis, step);
      } else if (t.age > 5.0) {
        t.group.position.y -= dt * 2.5;
        if (t.age > 7.5) {
          this.scene.remove(t.group);
          this.fallingTrees.splice(i, 1);
        }
      }
    }

    // Update collapsing skyscrapers
    for (let i = this.collapsing.length - 1; i >= 0; i--) {
      const c = this.collapsing[i];
      c.age += dt;
      c.sinkVel += 22 * dt;
      c.mesh.position.y -= c.sinkVel * dt;
      if (c.tiltAngle < 0.35) {
        const st = Math.min(0.18 * dt, 0.35 - c.tiltAngle);
        c.tiltAngle += st;
        c.mesh.rotateOnWorldAxis(c.tiltAxis, st);
      }
      if (c.mesh.position.y < -c.h * 0.65 || c.age > 6.5) {
        this.scene.remove(c.mesh);
        this.collapsing.splice(i, 1);
      }
    }

    // Update tumbling physics debris chunks
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const p = this.debris[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.debris.splice(i, 1);
        continue;
      }
      p.vy -= 28 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      if (p.mesh.position.y < 0.4) {
        p.mesh.position.y = 0.4;
        p.vy = -p.vy * 0.36;
        p.vx *= 0.72;
        p.vz *= 0.72;
        p.rx *= 0.7; p.ry *= 0.7; p.rz *= 0.7;
      }
    }
  }

  clear() {
    this.debris.forEach((d) => this.scene.remove(d.mesh));
    this.fallingTrees.forEach((t) => this.scene.remove(t.group));
    this.collapsing.forEach((c) => this.scene.remove(c.mesh));
    this.debris = [];
    this.fallingTrees = [];
    this.collapsing = [];
  }
}
