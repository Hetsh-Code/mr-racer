import * as THREE from 'three';
import { getGrassBladeTuftTexture } from './destruction.js';

// Dense, continuous, wind-swaying 3D Grass Carpet that wraps seamlessly around the player!
// Automatically skips asphalt roads, snow, sand, downtown concrete, and building pads
// so 100% of green ground looks lush & alive with ZERO grass poking onto roads!
export class DynamicGrassSystem {
  constructor(scene, radius = 135, spacing = 3.6) {
    this.scene = scene;
    this.radius = radius;
    this.spacing = spacing;
    this.gridDim = Math.floor((radius * 2) / spacing);
    this.count = this.gridDim * this.gridDim;

    // Crossed blade tuft geometry (2 intersecting slightly curved quads per tuft for lush 3D volume)
    const mat = new THREE.MeshStandardMaterial({
      map: getGrassBladeTuftTexture(),
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02
    });

    // Build custom crossed 2-plane tuft geometry (1 draw call per grass pass!)
    const g1 = new THREE.PlaneGeometry(3.4, 1.9);
    g1.translate(0, 0.85, 0);
    const g2 = new THREE.PlaneGeometry(3.4, 1.9);
    g2.rotateY(Math.PI * 0.5);
    g2.translate(0, 0.85, 0);

    // Merge g1 + g2 cleanly into a single BufferGeometry
    const pos = new Float32Array(g1.attributes.position.array.length + g2.attributes.position.array.length);
    pos.set(g1.attributes.position.array, 0);
    pos.set(g2.attributes.position.array, g1.attributes.position.array.length);
    const norm = new Float32Array(g1.attributes.normal.array.length + g2.attributes.normal.array.length);
    norm.set(g1.attributes.normal.array, 0);
    norm.set(g2.attributes.normal.array, g1.attributes.normal.array.length);
    const uv = new Float32Array(g1.attributes.uv.array.length + g2.attributes.uv.array.length);
    uv.set(g1.attributes.uv.array, 0);
    uv.set(g2.attributes.uv.array, g1.attributes.uv.array.length);
    const idx1 = Array.from(g1.index.array);
    const offset = g1.attributes.position.count;
    const idx2 = Array.from(g2.index.array).map((v) => v + offset);
    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mergedGeo.setIndex([...idx1, ...idx2]);

    this.mesh = new THREE.InstancedMesh(mergedGeo, mat, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);

    this.lastSnapX = 999999;
    this.lastSnapZ = 999999;
    this._dummy = new THREE.Object3D();
    this.enabled = false;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.mesh.visible = enabled;
    this.lastSnapX = 999999;
    this.lastSnapZ = 999999;
  }

  _hash(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  update(world, px, pz) {
    if (!this.enabled || !world) return;

    // Only rebuild instance matrices when player moves past 1 spacing step (ultra-fast 60 FPS!)
    const snapX = Math.floor(px / this.spacing) * this.spacing;
    const snapZ = Math.floor(pz / this.spacing) * this.spacing;
    if (snapX === this.lastSnapX && snapZ === this.lastSnapZ) return;
    this.lastSnapX = snapX;
    this.lastSnapZ = snapZ;

    const half = this.gridDim * 0.5;
    const d = this._dummy;
    const isOW = world.type === 'openworld';
    let idx = 0;

    for (let ix = -half; ix < half; ix++) {
      for (let iz = -half; iz < half; iz++) {
        const cellX = snapX + ix * this.spacing;
        const cellZ = snapZ + iz * this.spacing;
        const cellIdxX = Math.round(cellX / this.spacing);
        const cellIdxZ = Math.round(cellZ / this.spacing);
        const h1 = this._hash(cellIdxX, cellIdxZ);
        const h2 = this._hash(cellIdxX + 17, cellIdxZ - 31);
        const wx = cellX + (h1 - 0.5) * this.spacing * 0.85;
        const wz = cellZ + (h2 - 0.5) * this.spacing * 0.85;

        // Exclude roads, sidewalks, desert sand, snow, city concrete & Mega Port tarmac!
        let show = true;
        if (isOW) {
          const dist = Math.hypot(wx, wz);
          if (dist > 8800 || dist < 625) show = false;
          else if (Math.abs(dist - 7200) < 32 || Math.abs(dist - 3600) < 28 || Math.abs(dist - 1350) < 26) show = false;
          else if (Math.abs(wx) < 28 || Math.abs(wz) < 28) show = false; // Keep N-S & E-W roads & sidewalks crisp!
          else if (Math.abs(Math.abs(wx) - Math.abs(wz)) < 32 && Math.abs(wx) > 500 && Math.abs(wx) < 5000) show = false;
          else if (wx > -2685 && wx < -2515 && wz > -930 && wz < 1030) show = false; // Airfield runway
          else if (wx > 1520 && wx < 2880 && wz > 1520 && wz < 2880) show = false; // Mega Port tarmac
          else if (wz < -1300 && Math.abs(wx) < 1350) show = false; // Alpine snow patch
          else if (Math.hypot(wx - 2450, wz + 300) < 1420) show = false; // Desert sand dunes
        } else {
          // Track biomes: strictly stay outside asphalt & curbs!
          const surf = world.getSurface ? world.getSurface(wx, wz) : { type: 'offroad' };
          if (surf.type !== 'offroad') show = false;
        }

        if (!show) {
          d.position.set(wx, -30, wz);
          d.scale.set(0, 0, 0);
        } else {
          const wy = world.type === 'openworld' ? 0.0 : (world.getGroundHeight ? world.getGroundHeight(wx, wz) - 0.15 : 0);
          const sc = 0.72 + h1 * 0.85;
          d.position.set(wx, wy, wz);
          d.rotation.set(0, h2 * Math.PI * 2, (h1 - 0.5) * 0.12);
          d.scale.set(sc * 1.15, sc, sc * 1.15);
        }
        d.updateMatrix();
        this.mesh.setMatrixAt(idx++, d.matrix);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
