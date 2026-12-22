import * as THREE from 'three';
import { getGlowSpriteTexture } from './textures.js';
import { createModernLuxuryHouse } from './destruction.js';

function makeHighwaySignTexture(topText, botText = '', bg = '#0f5c3e') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, 256, botText ? 58 : 80);
  if (botText) {
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 32px sans-serif';
    ctx.fillText(botText, 256, 114);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Populates the huge 18,000x18,000 continent with living real-world infrastructure & districts!
export function populateMegaWorld(group, grid, rng) {
  const animated = {
    turbineRotors: [],
    yachts: [],
    beacons: [],
    fuelStations: [] // { x, z, radius } refills Nitro to 100%!
  };

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.15 });
  const dummy = new THREE.Object3D();

  // =========================================================================
  // 1) REAL OVERHEAD GREEN INTERSTATE HIGHWAY GANTRY SIGNS
  // =========================================================================
  const signs = [
    { x: 0, z: 1100, rot: 0, t1: '▲ DOWNTOWN METRO', t2: '◄ AIRFIELD   MEGA PORT ►' },
    { x: 0, z: 2600, rot: 0, t1: '▲ SUSPENSION BRIDGE', t2: 'METROPOLIS 2.6 KM' },
    { x: 0, z: -1800, rot: 0, t1: '▲ ALPINE HIGHLANDS', t2: 'SNOW SUMMIT 1.0 KM' },
    { x: 1800, z: 0, rot: Math.PI / 2, t1: '▲ DESERT CANYON', t2: 'WIND FARM • SOLAR ARRAY' },
    { x: -1800, z: 0, rot: -Math.PI / 2, t1: '▲ AIRFIELD DRAG STRIP', t2: 'LIGHTHOUSE COAST ►' },
    { x: 0, z: -3600, rot: 0, t1: 'OUTER RING EXPRESSWAY', t2: '◄ WEST COAST   EAST DUNES ►' },
    { x: 0, z: 5400, rot: 0, t1: '▲ COASTAL SUPER-HIGHWAY', t2: 'GRAND BAY LOOP 7.2 KM' }
  ];
  signs.forEach((s) => {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0, s.z);
    sg.rotation.y = s.rot;
    [-22, 22].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 16, 10), steelMat);
      p.position.set(px, 8, 0);
      sg.add(p);
      grid.addCircle(
        s.x + Math.cos(s.rot) * px,
        s.z - Math.sin(s.rot) * px,
        1.2
      );
    });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(46, 1.4, 1.4), steelMat);
    truss.position.set(0, 14.5, 0);
    sg.add(truss);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(24, 7.2, 0.6),
      new THREE.MeshBasicMaterial({ map: makeHighwaySignTexture(s.t1, s.t2) })
    );
    panel.position.set(0, 14.8, 0.9);
    const panelBack = panel.clone();
    panelBack.position.z = -0.9;
    panelBack.rotation.y = Math.PI;
    sg.add(panel, panelBack);
    group.add(sg);
  });

  // =========================================================================
  // 2) APEX FUEL & NITRO SERVICE STATIONS (Drive through to refill 100% Nitro!)
  // =========================================================================
  const stationCoords = [
    { x: 52, z: 980, rot: -Math.PI / 2 },
    { x: -52, z: -1480, rot: Math.PI / 2 },
    { x: 1480, z: 52, rot: 0 },
    { x: -1480, z: -52, rot: Math.PI },
    { x: 3655, z: 0, rot: 0 },
    { x: 0, z: 3655, rot: Math.PI / 2 }
  ];
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
  const neonCyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const neonOrange = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
  stationCoords.forEach((st) => {
    const fg = new THREE.Group();
    fg.position.set(st.x, 0, st.z);
    fg.rotation.y = st.rot;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(26, 1.5, 16), canopyMat);
    roof.position.y = 8.5;
    fg.add(roof);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.45, 16.4), neonCyan);
    trim.position.y = 9.3;
    fg.add(trim);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 4),
      new THREE.MeshBasicMaterial({ map: makeHighwaySignTexture('APEX FUEL', 'NITRO REFILL +100%', '#091526') })
    );
    sign.position.set(0, 8.6, 8.3);
    fg.add(sign);
    [-9, 9].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 8.5, 10), whiteMat);
      col.position.set(px, 4.25, 0);
      fg.add(col);
      // Pumps
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1.2), neonOrange);
      pump.position.set(px, 1.4, 2.2);
      fg.add(pump);
    });
    group.add(fg);
    animated.fuelStations.push({ x: st.x, z: st.z, radius: 18, cooldown: 0 });
  });

  // =========================================================================
  // 3) DESERT CANYON WIND FARM (18 Animated Spinning Turbines!) & SOLAR ARRAY
  // =========================================================================
  const bladeGeo = new THREE.BoxGeometry(2.2, 42, 0.8);
  bladeGeo.translate(0, 21, 0);
  for (let i = 0; i < 18; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const tx = 1750 + col * 240 + (rng() - 0.5) * 40;
    const tz = -980 + row * 280 + (rng() - 0.5) * 40;
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.8, 92, 12), whiteMat);
    mast.position.y = 46;
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(5.5, 6.2, 12), whiteMat);
    nacelle.position.set(0, 93, 2);
    const rotor = new THREE.Group();
    rotor.position.set(0, 93, 8.2);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(bladeGeo, whiteMat);
      blade.rotation.z = (b / 3) * Math.PI * 2;
      rotor.add(blade);
    }
    tg.add(mast, nacelle, rotor);
    group.add(tg);
    animated.turbineRotors.push({ rotor, speed: 0.7 + rng() * 0.65 });
    grid.addCircle(tx, tz, 4.2);
  }

  // Solar panel farm in East Desert
  const solarMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c2e5c,
    metalness: 0.78,
    roughness: 0.14,
    clearcoat: 1.0
  });
  const solarGeo = new THREE.BoxGeometry(22, 0.5, 10);
  const solarInst = new THREE.InstancedMesh(solarGeo, solarMat, 96);
  let sIdx = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 12; c++) {
      dummy.position.set(1700 + c * 32, 3.2, 220 + r * 26);
      dummy.rotation.set(0.32, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      solarInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  group.add(solarInst);

  // =========================================================================
  // 4) WEST COAST BEACHFRONT PIER & BOBBING YACHTS (In the Turquoise Ocean!)
  // =========================================================================
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.86 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 380), pierMat);
  pier.position.set(-7600, 1.4, 0);
  pier.rotation.y = Math.PI / 2;
  group.add(pier);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.25;
    const rad = 9550 + rng() * 450;
    const yg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 46), whiteMat);
    hull.position.y = 2.2;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 6, 22), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    deck.position.set(0, 7.2, -4);
    yg.add(hull, deck);
    yg.position.set(Math.cos(a) * rad, -1.2, Math.sin(a) * rad);
    yg.rotation.y = -a;
    group.add(yg);
    animated.yachts.push({ mesh: yg, phase: rng() * Math.PI * 2 });
  }

  // =========================================================================
  // 5) AIRFIELD PARKED CARGO JETS (Beside Hangars & Runway!)
  // =========================================================================
  const jetMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.28 });
  [-320, 80, 480].forEach((jz) => {
    const jg = new THREE.Group();
    jg.position.set(-2430, 0, jz);
    jg.rotation.y = Math.PI / 2;
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 46, 16), jetMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 6.5;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(48, 0.9, 9.5), jetMat);
    wings.position.set(0, 6.2, -2);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.0, 12, 7.5), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    tail.position.set(0, 12, -20);
    jg.add(fuse, wings, tail);
    group.add(jg);
    grid.addBox(-2456, -2404, jz - 22, jz + 22);
  });

  // =========================================================================
  // 6) ADDITIONAL SUBURBAN VILLAS ACROSS OUTER RING DISTRICTS (Breakable!)
  // =========================================================================
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = 3685 + (i % 2) * 55;
    const vx = Math.cos(a) * r;
    const vz = Math.sin(a) * r;
    if (Math.abs(vx) < 160 || Math.abs(vz) < 160) continue;
    const villa = createModernLuxuryHouse();
    villa.position.set(vx, 0, vz);
    villa.rotation.y = -a - Math.PI / 2;
    group.add(villa);
    grid.addBox(vx - 10, vx + 10, vz - 9, vz + 9, { kind: 'house', mesh: villa, x: vx, z: vz });
  }

  // =========================================================================
  // 7) UTILITY POWER PYLONS & REFLECTIVE HIGHWAY BOLLARDS (Depth Across Vast Map!)
  // =========================================================================
  const pylonGeo = new THREE.CylinderGeometry(0.4, 2.2, 42, 4);
  const pylonCoords = [];
  for (let d = -6800; d <= 6800; d += 420) {
    if (Math.abs(d) < 700) continue;
    pylonCoords.push([72, d], [d, 72]);
  }
  const pylonInst = new THREE.InstancedMesh(pylonGeo, steelMat, pylonCoords.length);
  pylonCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, 21, pz);
    dummy.rotation.set(0, Math.PI / 4, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pylonInst.setMatrixAt(i, dummy.matrix);
    grid.addCircle(px, pz, 2.4);
  });
  group.add(pylonInst);

  // Reflective Highway Edge Bollards lining N-S & E-W corridors (gives intense real speed sensation!)
  const bollardGeo = new THREE.BoxGeometry(0.32, 1.15, 0.32);
  const bollardMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const bollardCoords = [];
  for (let d = -6800; d <= 6800; d += 55) {
    if (Math.abs(d) < 580) continue;
    bollardCoords.push([-19, d], [19, d], [d, -19], [d, 19]);
  }
  const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCoords.length);
  bollardCoords.forEach(([bx, bz], i) => {
    dummy.position.set(bx, 0.58, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(bollardInst);

  // Red blinking aviation beacons atop hero towers & lighthouse!
  const beaconGlow = getGlowSpriteTexture('#ff2040');
  [[-68, 138, 490], [68, 126, 490], [-68, 153, -490], [68, 136, -490], [-2490, 90, -120]].forEach(([bx, by, bz]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: beaconGlow, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    sp.scale.set(16, 16, 1);
    sp.position.set(bx, by, bz);
    group.add(sp);
    animated.beacons.push(sp);
  });

  // =========================================================================
  // 8) LIVING AMBIENT AI TRAFFIC CARS cruising Expressways & Coastal Loops!
  // =========================================================================
  const traffic = [];
  const tColors = [0xe2e8f0, 0x1e293b, 0xdc2626, 0x0284c7, 0x475569, 0xd97706, 0x0f766e, 0xf8fafc];
  const tBodyGeo = new THREE.BoxGeometry(2.05, 0.85, 4.5);
  const tCabinGeo = new THREE.BoxGeometry(1.75, 0.65, 2.2);
  const tHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff7e6 });
  const tTailMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

  function makeTrafficCar(color) {
    const g = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.28 });
    const body = new THREE.Mesh(tBodyGeo, bMat);
    body.position.y = 0.68;
    const cabin = new THREE.Mesh(tCabinGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.4 }));
    cabin.position.set(0, 1.38, -0.15);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.1), tHeadMat);
    hl.position.set(0, 0.72, 2.28);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.1), tTailMat);
    tl.position.set(0, 0.76, -2.28);
    g.add(body, cabin, hl, tl);
    return g;
  }

  for (let i = 0; i < 42; i++) {
    const mesh = makeTrafficCar(tColors[i % tColors.length]);
    group.add(mesh);
    if (i < 16) {
      // Coastal Super-Highway cruisers (R = 7200)
      traffic.push({ mesh, mode: 'ring', radius: 7200 + (i % 2 === 0 ? 8 : -8), angle: (i / 16) * Math.PI * 2, speed: (i % 2 === 0 ? 1 : -1) * (0.0045 + rng() * 0.002) });
    } else if (i < 28) {
      // Outer Ring cruisers (R = 3600)
      traffic.push({ mesh, mode: 'ring', radius: 3600 + (i % 2 === 0 ? 7 : -7), angle: (i / 12) * Math.PI * 2, speed: (i % 2 === 0 ? 1 : -1) * (0.008 + rng() * 0.003) });
    } else {
      // Straight N-S & E-W expressway cruisers right near the player!
      const isNS = i % 2 === 0;
      const dir = i % 4 < 2 ? 1 : -1;
      const lane = dir > 0 ? 6.5 : -6.5;
      traffic.push({
        mesh,
        mode: isNS ? 'ns' : 'ew',
        pos: (rng() - 0.5) * 4400,
        lane,
        speed: dir * (24 + rng() * 14)
      });
    }
  }

  return {
    fuelStations: animated.fuelStations,
    traffic,
    update(time, dt) {
      // Spin desert wind turbines
      animated.turbineRotors.forEach((t) => { t.rotor.rotation.z += t.speed * dt; });
      // Gently bob ocean yachts
      animated.yachts.forEach((y) => {
        y.mesh.position.y = -1.2 + Math.sin(time * 1.4 + y.phase) * 1.1;
        y.mesh.rotation.z = Math.sin(time * 1.1 + y.phase) * 0.04;
      });
      // Blink aviation warning beacons
      const blink = Math.sin(time * 4.5) > 0.2 ? 0.95 : 0.15;
      animated.beacons.forEach((b) => { b.material.opacity = blink; });
      // Move living AI highway traffic!
      traffic.forEach((c) => {
        if (c.mode === 'ring') {
          c.angle += c.speed * dt;
          const x = Math.cos(c.angle) * c.radius;
          const z = Math.sin(c.angle) * c.radius;
          c.mesh.position.set(x, 0.08, z);
          const sign = c.speed >= 0 ? 1 : -1;
          c.mesh.rotation.y = Math.atan2(-Math.sin(c.angle) * sign, Math.cos(c.angle) * sign);
        } else if (c.mode === 'ns') {
          c.pos += c.speed * dt;
          if (c.pos > 6800) c.pos = -6800;
          if (c.pos < -6800) c.pos = 6800;
          c.mesh.position.set(c.lane, 0.08, c.pos);
          c.mesh.rotation.y = c.speed >= 0 ? 0 : Math.PI;
        } else {
          c.pos += c.speed * dt;
          if (c.pos > 6800) c.pos = -6800;
          if (c.pos < -6800) c.pos = 6800;
          c.mesh.position.set(c.pos, 0.08, c.lane);
          c.mesh.rotation.y = c.speed >= 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      });
    }
  };
}
