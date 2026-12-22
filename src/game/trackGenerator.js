import * as THREE from 'three';
import { getAsphaltTexture, getAsphaltBumpTexture, getCheckerTexture, getCurbTexture, getGlowSpriteTexture, getGrassTexture } from './textures.js';
import { createWaterShaderMaterial, getSponsorBannerTexture, getChevronSignTexture } from './shaders.js';
import { createRealisticOakTree, getSandTexture, getSandBumpTexture, createRidgedMountainGeometry, createAlpineMountainShader } from './natureAssets.js';
import { getVibrantGrassGroundTexture } from './destruction.js';
import { TRACK_CATALOG, getTrackDef, getWorldForTrack } from '../data/tracks.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Each archetype produces a genuinely DIFFERENT track shape & elevation profile!
function buildControlPoints(trackDef, rng) {
  const R = trackDef.baseRadius;
  const E = trackDef.elevAmp;
  const arch = trackDef.archetype;
  const j = (amt = 12) => (rng() - 0.5) * amt;
  const pts = [];

  const pushPolar = (arr) => {
    arr.forEach(([deg, rad, y = 0]) => {
      const a = (deg * Math.PI) / 180;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, Math.max(0, y), Math.sin(a) * rad));
    });
  };

  if (arch === 'city_grid') {
    // Sharp 90-degree urban Manhattan/Tokyo street circuit
    const raw = [
      [-R, R * 0.4], [-R * 0.25, R * 0.4], [-R * 0.25, R * 0.85], [R * 0.65, R * 0.85],
      [R * 0.65, R * 0.2], [R * 1.05, R * 0.2], [R * 1.05, -R * 0.65], [R * 0.3, -R * 0.65],
      [R * 0.3, -R * 0.15], [-R * 0.4, -R * 0.15], [-R * 0.4, -R * 0.78], [-R, -R * 0.78]
    ];
    raw.forEach(([x, z]) => pts.push(new THREE.Vector3(x + j(6), 0, z + j(6))));
  } else if (arch === 'super_oval' || arch === 'oval_chicane') {
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      let rx = R * 1.38;
      let rz = R * 0.68;
      if (arch === 'oval_chicane' && i === 4) rz *= 0.62;
      if (arch === 'oval_chicane' && i === 5) rz *= 0.88;
      pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz));
    }
  } else if (arch === 'trioval') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = R * (1.0 + 0.19 * Math.cos(a * 3));
      pts.push(new THREE.Vector3(Math.cos(a) * r * 1.15, (Math.sin(a * 3) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'runway_hairpin') {
    // Two huge parallel airport drag straights with tight turnaround bowls
    const raw = [
      [-R * 1.25, R * 0.34], [0, R * 0.34], [R * 1.25, R * 0.34], [R * 1.48, 0],
      [R * 1.25, -R * 0.34], [R * 0.5, -R * 0.34], [R * 0.35, -R * 0.72], [-R * 0.35, -R * 0.72],
      [-R * 0.5, -R * 0.34], [-R * 1.25, -R * 0.34], [-R * 1.48, 0]
    ];
    raw.forEach(([x, z]) => pts.push(new THREE.Vector3(x + j(6), 0, z + j(6))));
  } else if (arch === 'hairpin_pass') {
    // Dramatic mountain switchbacks climbing high and dropping fast
    const segs = 20;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const zig = i % 2 === 0 ? 1.26 : 0.68;
      const r = R * zig + j(10);
      const climb = Math.sin(a) > 0 ? Math.sin(a) * E : 0;
      pts.push(new THREE.Vector3(Math.cos(a) * r, climb, Math.sin(a) * r));
    }
  } else if (arch === 'peanut') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = R * (0.95 + 0.34 * Math.cos(a * 2));
      pts.push(new THREE.Vector3(Math.cos(a) * r * 1.25, (Math.sin(a * 2) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'clover') {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = R * (0.88 + 0.34 * Math.cos(a * 4));
      pts.push(new THREE.Vector3(Math.cos(a) * r, (Math.sin(a * 4) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'star_tech') {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = R * (0.9 + 0.28 * Math.sin(a * 5));
      pts.push(new THREE.Vector3(Math.cos(a) * r, (Math.cos(a * 5) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'kidney') {
    pushPolar([
      [0, R * 1.15, 0], [32, R * 1.25, E * 0.3], [65, R * 1.05, E * 0.7], [95, R * 0.58, E],
      [130, R * 0.86, E * 0.7], [165, R * 1.22, E * 0.3], [205, R * 1.18, 0],
      [245, R * 0.95, E * 0.4], [285, R * 0.85, E * 0.6], [325, R * 1.05, E * 0.2]
    ]);
  } else if (arch === 'dune_jumps') {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = R * (0.96 + 0.22 * Math.sin(a * 3) + 0.1 * Math.cos(a * 2));
      const bump = Math.max(0, Math.sin(i * 1.25) * E);
      pts.push(new THREE.Vector3(Math.cos(a) * r, bump, Math.sin(a) * r));
    }
  } else if (arch === 'chicane_gp') {
    pushPolar([
      [0, R * 1.2, 0], [28, R * 1.22, 0], [52, R * 0.82, E], [76, R * 1.08, E * 0.5],
      [108, R * 1.16, 0], [142, R * 0.7, E * 0.6], [172, R * 1.05, 0], [205, R * 1.24, 0],
      [242, R * 0.82, E], [278, R * 1.18, E * 0.4], [312, R * 0.95, 0], [338, R * 1.14, 0]
    ]);
  } else if (arch === 'harbor_maze') {
    const raw = [
      [-R * 0.95, R * 0.55], [-R * 0.1, R * 0.55], [-R * 0.1, R * 0.95], [R * 0.42, R * 0.95],
      [R * 0.42, R * 0.3], [R * 0.95, R * 0.3], [R * 0.95, -R * 0.42], [R * 0.45, -R * 0.42],
      [R * 0.45, -R * 0.9], [-R * 0.15, -R * 0.9], [-R * 0.15, -R * 0.35], [-R * 0.72, -R * 0.35],
      [-R * 0.95, -R * 0.75], [-R * 1.2, -R * 0.2], [-R * 1.2, R * 0.35]
    ];
    raw.forEach(([x, z]) => pts.push(new THREE.Vector3(x + j(5), (rng() * E), z + j(5))));
  } else if (arch === 'technical_s' || arch === 'serpent') {
    const segs = 22;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const r = R * (0.9 + 0.25 * Math.sin(a * 3 + 0.6) + 0.16 * Math.cos(a * 6));
      pts.push(new THREE.Vector3(Math.cos(a) * r, (Math.sin(a * 4) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'crater_rim') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = R * (0.94 + 0.22 * Math.cos(a * 2 + 0.4) + 0.1 * Math.sin(a * 5));
      pts.push(new THREE.Vector3(Math.cos(a) * r, 4 + (Math.cos(a * 3) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else if (arch === 'rollercoaster') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = R * (1.0 + 0.24 * Math.sin(a * 2) + 0.12 * Math.cos(a * 3));
      pts.push(new THREE.Vector3(Math.cos(a) * r * 1.12, (Math.sin(a * 3) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  } else {
    // 'sweeper'
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = R * (1.0 + 0.2 * Math.sin(a * 2 + rng() * 0.05) + 0.12 * Math.cos(a * 3));
      pts.push(new THREE.Vector3(Math.cos(a) * r * 1.15, (Math.sin(a * 2) * 0.5 + 0.5) * E, Math.sin(a) * r));
    }
  }

  // Flatten start/finish zone smoothly so grid lines up cleanly
  for (let i = 0; i < pts.length; i++) {
    const d = Math.min(i, pts.length - i);
    if (d <= 1) pts[i].y = 0;
    else if (d === 2) pts[i].y *= 0.4;
  }

  return pts;
}

export function generateTrackData(seed, trackId = null) {
  const rng = mulberry32(seed);
  const trackDef = trackId && trackId !== 'random'
    ? getTrackDef(trackId)
    : TRACK_CATALOG[Math.floor(rng() * TRACK_CATALOG.length)];
  const biome = getWorldForTrack(trackDef);
  const roadWidth = trackDef.roadWidth;

  const ctrlPoints = buildControlPoints(trackDef, rng);
  const curve = new THREE.CatmullRomCurve3(ctrlPoints, true, 'catmullrom', trackDef.archetype === 'city_grid' ? 0.28 : 0.5);
  const sampleCount = 640;
  const samples = [];
  const length = curve.getLength();

  for (let i = 0; i < sampleCount; i++) {
    const u = i / sampleCount;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const flatTan = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3(-flatTan.z, 0, flatTan.x).normalize();
    samples.push({ u, pos, tangent: flatTan, right });
  }

  const checkpointCount = 8;
  const checkpoints = [];
  for (let i = 0; i < checkpointCount; i++) {
    const idx = Math.floor((i / checkpointCount) * sampleCount);
    checkpoints.push({ index: i, sampleIndex: idx, ...samples[idx] });
  }

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  samples.forEach((s) => {
    minX = Math.min(minX, s.pos.x);
    maxX = Math.max(maxX, s.pos.x);
    minZ = Math.min(minZ, s.pos.z);
    maxZ = Math.max(maxZ, s.pos.z);
  });

  const boostPads = [0.18, 0.48, 0.77].map((u) => {
    const idx = Math.floor(u * sampleCount);
    const s = samples[idx];
    return {
      pos: s.pos.clone().addScaledVector(s.right, (rng() - 0.5) * 4),
      tangent: s.tangent.clone(),
      radius: 6.2
    };
  });

  return {
    type: 'track',
    seed,
    trackId: trackDef.id,
    trackDef,
    biome,
    roadWidth,
    curve,
    samples,
    length,
    checkpoints,
    boostPads,
    bounds: { minX, maxX, minZ, maxZ },
    rng
  };
}

function createPropMesh(type, rng) {
  const g = new THREE.Group();
  if (type === 'palm') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.55, 10 + rng() * 4, 7),
      new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.9 })
    );
    trunk.position.y = 5;
    g.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d8a4e, roughness: 0.8 });
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 5.2), leafMat);
      leaf.position.set(0, 10, 0);
      leaf.rotation.y = (i / 6) * Math.PI * 2;
      leaf.rotation.x = 0.42;
      leaf.translateZ(2.2);
      g.add(leaf);
    }
    return { mesh: g, radius: 1.0 };
  }
  if (type === 'pine' || type === 'jungle' || type === 'palm') {
    // Photo #1: Realistic gnarled branching oak/canopy tree with feathery alpha-cutout foliage!
    const tree = createRealisticOakTree(rng, 0.8 + rng() * 0.45);
    return { mesh: tree, radius: 1.4 };
  }
  if (type === 'snowpine') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.52, 3.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 })
    );
    trunk.position.y = 1.8;
    g.add(trunk);
    const cMat = new THREE.MeshStandardMaterial({
      color: type === 'snowpine' ? 0xdbeafe : 0x1e5c3a,
      roughness: 0.85
    });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.8 - i * 0.85, 5, 7), cMat);
      cone.position.y = 4.6 + i * 2.8;
      g.add(cone);
    }
    return { mesh: g, radius: 1.4 };
  }
  if (type === 'tower') {
    const w = 10 + rng() * 14;
    const d = 10 + rng() * 14;
    const h = 28 + rng() * 68;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: 0x10172b, metalness: 0.65, roughness: 0.35 })
    );
    body.position.y = h * 0.5;
    g.add(body);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, h * 0.92, 0.5),
      new THREE.MeshBasicMaterial({ color: rng() > 0.5 ? 0x00e5ff : 0xff2d95 })
    );
    strip.position.set(0, h * 0.5, d * 0.5 + 0.15);
    g.add(strip);
    return { mesh: g, radius: Math.max(w, d) * 0.55 };
  }
  if (type === 'container') {
    const colors = [0xd62828, 0x0077b6, 0xf77f00, 0x2a9d8f, 0x475569];
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(12, 5.2, 4.8),
      new THREE.MeshStandardMaterial({ color: colors[Math.floor(rng() * colors.length)], roughness: 0.6, metalness: 0.35 })
    );
    box.position.y = 2.6;
    g.add(box);
    return { mesh: g, radius: 6.0 };
  }
  if (type === 'lava') {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(4.5 + rng() * 5, 0),
      new THREE.MeshStandardMaterial({ color: 0x2b1d1b, emissive: 0x4a1204, roughness: 0.95 })
    );
    rock.position.y = 2.2;
    g.add(rock);
    return { mesh: g, radius: 4.5 };
  }
  if (type === 'jungle') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.9, 10, 7),
      new THREE.MeshStandardMaterial({ color: 0x4f3524, roughness: 0.9 })
    );
    trunk.position.y = 5;
    g.add(trunk);
    const canopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(5.5 + rng() * 2.5, 1),
      new THREE.MeshStandardMaterial({ color: 0x1b6e35, roughness: 0.85 })
    );
    canopy.position.y = 11.5;
    g.add(canopy);
    return { mesh: g, radius: 1.6 };
  }
  // mesa rock
  const rock = new THREE.Mesh(
    new THREE.CylinderGeometry(4 + rng() * 6, 7 + rng() * 9, 12 + rng() * 22, 6),
    new THREE.MeshStandardMaterial({ color: 0x9c4d2e, roughness: 0.95 })
  );
  rock.position.y = 6;
  g.add(rock);
  return { mesh: g, radius: 6.5 };
}

export function buildTrackScene(trackData) {
  const group = new THREE.Group();
  const { biome, samples, roadWidth, checkpoints, boostPads, rng } = trackData;
  const n = samples.length;
  const halfW = roadWidth * 0.5;
  const curbW = 1.4;
  const propColliders = []; // { x, z, r }

  // High-poly undulating 3D terrain surrounding the circuit
  const terrainGeo = new THREE.PlaneGeometry(2400, 2400, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const tx = tPos.getX(i);
    const tz = tPos.getZ(i);
    const d = Math.hypot(tx, tz);
    const hillFactor = Math.max(0, Math.min(1, (d - 420) / 360));
    const h = (Math.sin(tx * 0.008) * Math.cos(tz * 0.007) * 24 + Math.sin(tx * 0.019 + tz * 0.015) * 9) * hillFactor;
    tPos.setY(i, -0.42 + h);
  }
  terrainGeo.computeVertexNormals();
  const useGrass = biome.id === 'alpine' || biome.id === 'jungle';
  const useSand = biome.id === 'desert' || biome.id === 'coast';
  const groundMat = useGrass
    ? new THREE.MeshStandardMaterial({ map: getVibrantGrassGroundTexture(), roughness: 0.92, metalness: 0.02 })
    : useSand
    ? new THREE.MeshStandardMaterial({ map: getSandTexture(), bumpMap: getSandBumpTexture(), bumpScale: 0.16, roughness: 0.9, metalness: 0.04 })
    : new THREE.MeshStandardMaterial({ color: biome.ground, roughness: 0.94, metalness: 0.04 });
  const ground = new THREE.Mesh(terrainGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  let waterMat = null;
  if (biome.water) {
    waterMat = createWaterShaderMaterial({
      isLava: biome.id === 'volcano',
      color: biome.waterColor || 0x0e7490
    });
    const water = new THREE.Mesh(new THREE.RingGeometry(490, 2000, 96, 8), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.22;
    group.add(water);
  }

  // Road ribbon + curbs + guardrails + embankments
  const roadPos = [], roadUV = [], roadIdx = [];
  const curbLPos = [], curbLUV = [], curbLIdx = [];
  const curbRPos = [], curbRUV = [], curbRIdx = [];
  const railLPos = [], railLIdx = [];
  const railRPos = [], railRIdx = [];
  const skirtPos = [], skirtIdx = [];

  let distAccum = 0;
  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    if (i > 0) distAccum += s.pos.distanceTo(samples[(i - 1) % n].pos);
    const v = distAccum * 0.055;
    const p = s.pos;
    const r = s.right;

    const lEdge = p.clone().addScaledVector(r, -halfW);
    const rEdge = p.clone().addScaledVector(r, halfW);
    const lCurb = p.clone().addScaledVector(r, -(halfW + curbW));
    const rCurb = p.clone().addScaledVector(r, halfW + curbW);
    const lRail = p.clone().addScaledVector(r, -(halfW + curbW + 0.6));
    const rRail = p.clone().addScaledVector(r, halfW + curbW + 0.6);

    roadPos.push(lEdge.x, lEdge.y + 0.06, lEdge.z, rEdge.x, rEdge.y + 0.06, rEdge.z);
    roadUV.push(0, v, 1, v);

    curbLPos.push(lCurb.x, lCurb.y + 0.09, lCurb.z, lEdge.x, lEdge.y + 0.1, lEdge.z);
    curbLUV.push(0, distAccum * 0.14, 1, distAccum * 0.14);

    curbRPos.push(rEdge.x, rEdge.y + 0.1, rEdge.z, rCurb.x, rCurb.y + 0.09, rCurb.z);
    curbRUV.push(0, distAccum * 0.14, 1, distAccum * 0.14);

    railLPos.push(lRail.x, lRail.y, lRail.z, lRail.x, lRail.y + 1.25, lRail.z);
    railRPos.push(rRail.x, rRail.y, rRail.z, rRail.x, rRail.y + 1.25, rRail.z);

    skirtPos.push(
      lCurb.x, lCurb.y + 0.05, lCurb.z,
      lCurb.x - r.x * 10, -0.45, lCurb.z - r.z * 10,
      rCurb.x, rCurb.y + 0.05, rCurb.z,
      rCurb.x + r.x * 10, -0.45, rCurb.z + r.z * 10
    );

    if (i < n) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      roadIdx.push(a, c, b, b, c, d);
      curbLIdx.push(a, c, b, b, c, d);
      curbRIdx.push(a, c, b, b, c, d);
      railLIdx.push(a, b, c, b, d, c);
      railRIdx.push(a, c, b, b, c, d);
      const s0 = i * 4;
      skirtIdx.push(s0, s0 + 1, s0 + 4, s0 + 1, s0 + 5, s0 + 4);
      skirtIdx.push(s0 + 2, s0 + 6, s0 + 3, s0 + 3, s0 + 6, s0 + 7);
    }
  }

  const makeMesh = (pos, uv, idx, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    mat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  };

  group.add(makeMesh(roadPos, roadUV, roadIdx, new THREE.MeshStandardMaterial({
    map: getAsphaltTexture({ neon: biome.neon, lines: true }),
    bumpMap: getAsphaltBumpTexture(),
    bumpScale: 0.04,
    color: biome.id === 'snow' ? 0x9ec5e6 : 0xffffff,
    roughness: biome.id === 'snow' ? 0.22 : biome.neon ? 0.42 : 0.72,
    metalness: biome.id === 'snow' ? 0.34 : biome.neon ? 0.24 : 0.12
  })));

  const curbMat = new THREE.MeshStandardMaterial({ map: getCurbTexture(biome.curbA, biome.curbB), roughness: 0.72 });
  group.add(makeMesh(curbLPos, curbLUV, curbLIdx, curbMat.clone()));
  group.add(makeMesh(curbRPos, curbRUV, curbRIdx, curbMat.clone()));

  const railMat = new THREE.MeshStandardMaterial({
    color: biome.neon ? 0x1e293b : 0xcbd5e1,
    emissive: biome.neon ? 0x004466 : biome.id === 'volcano' ? 0x3b0f00 : 0x000000,
    metalness: 0.65,
    roughness: 0.35
  });
  group.add(makeMesh(railLPos, null, railLIdx, railMat.clone()));
  group.add(makeMesh(railRPos, null, railRIdx, railMat.clone()));
  group.add(makeMesh(skirtPos, null, skirtIdx, new THREE.MeshStandardMaterial({ color: biome.innerGrass, roughness: 0.98 })));

  // Start / Finish Gantry
  const start = samples[0];
  const startAngle = Math.atan2(start.tangent.x, start.tangent.z);
  const sfStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, 4.8),
    new THREE.MeshStandardMaterial({ map: getCheckerTexture(10, 2), roughness: 0.7 })
  );
  sfStrip.rotation.x = -Math.PI / 2;
  sfStrip.rotation.z = startAngle;
  sfStrip.position.set(start.pos.x, start.pos.y + 0.12, start.pos.z);
  group.add(sfStrip);

  const gantry = new THREE.Group();
  gantry.position.copy(start.pos);
  gantry.rotation.y = startAngle;
  const pMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
  [-1, 1].forEach((side) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11, 1.2), pMat);
    p.position.set(side * (halfW + 2.0), 5.5, 0);
    gantry.add(p);
  });
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth + 5.2, 2.2, 0.7),
    new THREE.MeshStandardMaterial({ map: getCheckerTexture(12, 2), emissive: 0x111111 })
  );
  banner.position.set(0, 9.8, 0);
  gantry.add(banner);
  group.add(gantry);

  // Checkpoint light arches
  const cpMeshes = [];
  checkpoints.forEach((cp, idx) => {
    if (idx === 0) { cpMeshes.push(null); return; }
    const cg = new THREE.Group();
    cg.position.copy(cp.pos);
    cg.rotation.y = Math.atan2(cp.tangent.x, cp.tangent.z);
    const barMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.22 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.8, 0.45), postMat);
      post.position.set(side * (halfW + 1.5), 3.4, 0);
      cg.add(post);
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 3.2, 0.35, 0.35), barMat);
    topBar.position.set(0, 6.6, 0);
    cg.add(topBar);
    group.add(cg);
    cpMeshes.push(topBar);
  });

  // Boost pads
  boostPads.forEach((pad) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 12),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.atan2(pad.tangent.x, pad.tangent.z);
    m.position.set(pad.pos.x, pad.pos.y + 0.15, pad.pos.z);
    group.add(m);
  });

  // Grandstands with canopy roofs & glowing sponsor banners near Start/Finish
  const sponsorMat = new THREE.MeshBasicMaterial({
    map: getSponsorBannerTexture('MR. RACER GP', '#0c1426', biome.curbA)
  });
  [-1, 1].forEach((side) => {
    const stand = new THREE.Group();
    const sOff = start.pos.clone().addScaledVector(start.right, side * (halfW + 16)).addScaledVector(start.tangent, 12);
    stand.position.set(sOff.x, 0, sOff.z);
    stand.rotation.y = startAngle + (side === 1 ? -Math.PI / 2 : Math.PI / 2);
    for (let step = 0; step < 5; step++) {
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(44, 1.5, 3.4),
        new THREE.MeshStandardMaterial({ color: step % 2 === 0 ? 0x1e293b : 0x334155, roughness: 0.65 })
      );
      tier.position.set(0, step * 1.45 + 0.75, -step * 2.5);
      stand.add(tier);
    }
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.7, 15),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.3 })
    );
    roof.position.set(0, 10.6, -4.2);
    stand.add(roof);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(36, 4.2), sponsorMat);
    board.position.set(0, 12.8, 3.2);
    stand.add(board);
    group.add(stand);
  });

  // Automatic Apex Chevron Turn Signs on Sharp Outer Corners (for pro corner readability!)
  const chevMat = new THREE.MeshBasicMaterial({ map: getChevronSignTexture(biome.curbA) });
  const signGeo = new THREE.PlaneGeometry(3.2, 2.4);
  for (let i = 0; i < n; i += 14) {
    const s0 = samples[i];
    const s1 = samples[(i + 10) % n];
    const cross = s0.tangent.x * s1.tangent.z - s0.tangent.z * s1.tangent.x;
    const dot = s0.tangent.x * s1.tangent.x + s0.tangent.z * s1.tangent.z;
    if (dot < 0.92) {
      const outerSide = cross > 0 ? -1 : 1;
      const sp = s0.pos.clone().addScaledVector(s0.right, outerSide * (halfW + curbW + 1.8));
      const sign = new THREE.Mesh(signGeo, chevMat);
      sign.position.set(sp.x, sp.y + 2.2, sp.z);
      sign.lookAt(s0.pos.x, sp.y + 2.2, s0.pos.z);
      group.add(sign);
    }
  }

  // Trackside LED Stadium Light Poles with Volumetric Glow Halos
  const lampGlowTex = getGlowSpriteTexture(biome.neon ? '#00e5ff' : '#fff3c4');
  for (let i = 0; i < n; i += 24) {
    const s = samples[i];
    const side = (i / 24) % 2 === 0 ? 1 : -1;
    const lp = s.pos.clone().addScaledVector(s.right, side * (halfW + 3.6));
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 8.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 })
    );
    pole.position.set(lp.x, lp.y + 4.3, lp.z);
    group.add(pole);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.22, 0.45),
      new THREE.MeshBasicMaterial({ color: biome.neon ? 0x00e5ff : 0xfff3c4 })
    );
    bulb.position.set(lp.x - s.right.x * side * 0.7, lp.y + 8.6, lp.z - s.right.z * side * 0.7);
    group.add(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lampGlowTex, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(5.5, 5.5, 1);
    halo.position.copy(bulb.position);
    group.add(halo);
  }

  // Biome-matched trackside props with hitboxes
  const propCount = biome.propType === 'tower' ? 120 : 170;
  for (let i = 0; i < propCount; i++) {
    const rx = (rng() - 0.5) * 1120;
    const rz = (rng() - 0.5) * 1120;
    let tooClose = false;
    for (let j = 0; j < n; j += 4) {
      const dx = rx - samples[j].pos.x;
      const dz = rz - samples[j].pos.z;
      if (dx * dx + dz * dz < (halfW + 18) * (halfW + 18)) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const prop = createPropMesh(biome.propType, rng);
    prop.mesh.position.set(rx, -0.35, rz);
    prop.mesh.rotation.y = rng() * Math.PI * 2;
    group.add(prop.mesh);
    propColliders.push({ x: rx, z: rz, r: prop.radius });
  }

  // Photo #4: Distant Jagged Ridged Alpine / Desert / Volcano Mountain Range with elevation+slope shader!
  const horizonMtnMat = biome.neon
    ? new THREE.MeshStandardMaterial({ color: 0x0d152a, roughness: 0.9 })
    : createAlpineMountainShader(biome.id === 'desert', biome.id === 'volcano');
  const mtnVariants = [0, 1, 2].map((s) => createRidgedMountainGeometry(1, 1, s * 1.9 + 0.4));
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const dist = 780 + rng() * 210;
    const h = biome.neon ? 95 + rng() * 170 : 120 + rng() * 195;
    const rad = biome.neon ? 48 + rng() * 38 : 115 + rng() * 85;
    const geo = biome.neon ? new THREE.BoxGeometry(rad, h, rad) : mtnVariants[i % 3];
    const m = new THREE.Mesh(geo, horizonMtnMat);
    m.position.set(Math.cos(a) * dist, h * 0.42 - 6, Math.sin(a) * dist);
    if (!biome.neon) m.scale.set(rad, h, rad);
    m.rotation.y = rng() * Math.PI * 2;
    group.add(m);
  }

  return {
    type: 'track',
    data: trackData,
    group,
    cpMeshes,
    biome,
    roadWidth,
    samples,
    length: trackData.length,
    boostPads,
    checkpoints,
    getClosestSample(x, z, hintIndex = -1) {
      let bestIdx = 0;
      let bestDistSq = Infinity;
      if (hintIndex >= 0) {
        for (let offset = -28; offset <= 28; offset++) {
          const i = (hintIndex + offset + n) % n;
          const s = samples[i];
          const dx = x - s.pos.x;
          const dz = z - s.pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = i; }
        }
      }
      if (bestDistSq > 2000 || hintIndex < 0) {
        for (let i = 0; i < n; i++) {
          const s = samples[i];
          const dx = x - s.pos.x;
          const dz = z - s.pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = i; }
        }
      }
      const s = samples[bestIdx];
      const relX = x - s.pos.x;
      const relZ = z - s.pos.z;
      const lateral = relX * s.right.x + relZ * s.right.z;
      return { index: bestIdx, sample: s, lateral, distSq: bestDistSq };
    },
    getSurface(x, z, hintIndex = -1) {
      const c = this.getClosestSample(x, z, hintIndex);
      const absLat = Math.abs(c.lateral);
      if (absLat <= halfW - 0.4) {
        return {
          type: biome.id === 'snow' ? 'ice' : 'asphalt',
          grip: biome.asphaltGrip,
          drag: 1.0
        };
      }
      if (absLat <= halfW + curbW) {
        return { type: 'curb', grip: biome.asphaltGrip * 0.9, drag: 0.985 };
      }
      return { type: 'offroad', grip: biome.offroadGrip, drag: biome.offroadDrag };
    },
    getGroundHeight(x, z, hintIndex = -1) {
      const c = this.getClosestSample(x, z, hintIndex);
      if (Math.abs(c.lateral) <= halfW + curbW + 1.5) return c.sample.pos.y + 0.08;
      return Math.max(-0.32, c.sample.pos.y - 0.15);
    },
    constrainVehicle(state) {
      const c = this.getClosestSample(state.x, state.z, state.trackIndex);
      state.trackIndex = c.index;
      const maxLat = halfW + curbW - 0.85;
      if (Math.abs(c.lateral) > maxLat) {
        const sign = Math.sign(c.lateral);
        const target = c.sample.pos.clone().addScaledVector(c.sample.right, sign * maxLat);
        state.x = target.x;
        state.z = target.z;
        const vn = state.vx * c.sample.right.x + state.vz * c.sample.right.z;
        if (vn * sign > 0) {
          state.vx -= c.sample.right.x * vn * 1.28;
          state.vz -= c.sample.right.z * vn * 1.28;
          state.vx *= 0.85;
          state.vz *= 0.85;
          return { collided: true, strength: Math.min(1, Math.abs(vn) / 28) };
        }
      }
      return { collided: false, strength: 0 };
    },
    getSpawnPose(slotIndex = 0) {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2 === 0 ? -1 : 1;
      const backSamples = (n - 3 - row * 3 + n) % n;
      const s = samples[backSamples];
      const pos = s.pos.clone().addScaledVector(s.right, col * 3.8);
      return {
        x: pos.x,
        y: pos.y + 0.1,
        z: pos.z,
        heading: Math.atan2(s.tangent.x, s.tangent.z),
        trackIndex: backSamples
      };
    },
    highlightCheckpoint(nextCpIdx) {
      cpMeshes.forEach((mesh, idx) => {
        if (!mesh) return;
        if (idx === nextCpIdx) {
          mesh.material.color.setHex(0x00ff99);
          mesh.material.opacity = 0.88;
        } else {
          mesh.material.color.setHex(0x00e5ff);
          mesh.material.opacity = 0.18;
        }
      });
    },
    getZoneName() {
      return `${trackData.trackDef.name.toUpperCase()} • ${biome.name.toUpperCase()}`;
    },
    updateVisuals(time) {
      if (waterMat) waterMat.uniforms.uTime.value = time;
    }
  };
}
