import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function getAsphaltTexture(opts = {}) {
  const key = `asphalt_pbr_${opts.neon ? 'neon' : 'std'}_${opts.lines !== false}`;
  if (cache.has(key)) return cache.get(key);

  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = opts.neon ? '#111622' : '#232730';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate noise
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 18 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.5)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle asphalt seams
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 254, 512, 3);

  // Realistic rubberized racing line wear marks
  const wearG = ctx.createLinearGradient(85, 0, 175, 0);
  wearG.addColorStop(0, 'rgba(0,0,0,0)');
  wearG.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  wearG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wearG;
  ctx.fillRect(80, 0, 100, 512);

  const wearG2 = ctx.createLinearGradient(335, 0, 425, 0);
  wearG2.addColorStop(0, 'rgba(0,0,0,0)');
  wearG2.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  wearG2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wearG2;
  ctx.fillRect(330, 0, 100, 512);

  if (opts.lines !== false) {
    // Crisp solid outer shoulder lines
    ctx.fillStyle = opts.neon ? '#00e5ff' : 'rgba(248,250,255,0.92)';
    ctx.fillRect(16, 0, 13, 512);
    ctx.fillRect(483, 0, 13, 512);

    // Subtle secondary shoulder rumble tint
    ctx.fillStyle = opts.neon ? 'rgba(0,229,255,0.25)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(34, 0, 4, 512);
    ctx.fillRect(474, 0, 4, 512);

    // Dashed centerline
    ctx.fillStyle = opts.neon ? '#ff2d95' : '#ffd166';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(249, y + 16, 14, 72);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getAsphaltBumpTexture() {
  const key = 'asphalt_bump';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 32000; i++) {
    const v = 55 + Math.floor(Math.random() * 145);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

export function getCarbonFiberTexture() {
  const key = 'carbon_fiber';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#11141c';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + 8, y + 8);
      if (diag) {
        g.addColorStop(0, '#1d2330');
        g.addColorStop(0.5, '#343e52');
        g.addColorStop(1, '#151924');
      } else {
        g.addColorStop(0, '#0d1017');
        g.addColorStop(0.5, '#222938');
        g.addColorStop(1, '#0c0f15');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getTireTreadTexture() {
  const key = 'tire_tread';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, 256, 256);

  // Circumferential rain grooves
  ctx.fillStyle = '#080a0e';
  [58, 108, 148, 198].forEach((x) => ctx.fillRect(x, 0, 12, 256));

  // Diagonal siping tread blocks
  ctx.strokeStyle = '#0a0c10';
  ctx.lineWidth = 6;
  for (let y = -32; y < 288; y += 28) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(54, y + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(256, y); ctx.lineTo(202, y + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(72, y + 10); ctx.lineTo(106, y - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(184, y + 10); ctx.lineTo(150, y - 6); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  cache.set(key, tex);
  return tex;
}

export function getBrakeRotorTexture() {
  const key = 'brake_rotor';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  const g = ctx.createRadialGradient(0, 0, 28, 0, 0, 124);
  g.addColorStop(0, '#444c5c');
  g.addColorStop(0.55, '#9eaab8');
  g.addColorStop(0.88, '#c5cfdb');
  g.addColorStop(1, '#586274');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 124, 0, Math.PI * 2); ctx.fill();

  // Concentric brushed machining grooves
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let r = 46; r < 118; r += 5) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  }

  // Cross-drilled ventilation holes
  ctx.fillStyle = '#141820';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    [68, 86, 104].forEach((r, idx) => {
      const aa = a + idx * 0.1;
      ctx.beginPath();
      ctx.arc(Math.cos(aa) * r, Math.sin(aa) * r, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getGlowSpriteTexture(color = '#ffffff') {
  const key = `glow_${color}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, color);
  g.addColorStop(0.65, color + '44');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  cache.set(key, tex);
  return tex;
}

export function getCheckerTexture(repeatX = 12, repeatY = 2) {
  const key = `checker_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#11151d';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getCurbTexture(colorA = '#e63946', colorB = '#f8fafc') {
  const key = `curb_${colorA}_${colorB}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * 64, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, i * 64 + 58, 64, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getBuildingTexture(tint = '#1e2a3a', accent = '#00e5ff') {
  const key = `bld_real_${tint}_${accent}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 1024);
  const ctx = c.getContext('2d');

  // Modern architectural dark reflective curtain-wall base gradient (sky reflection look)
  const baseG = ctx.createLinearGradient(0, 0, 0, 1024);
  baseG.addColorStop(0, '#2a3d56');
  baseG.addColorStop(0.35, tint);
  baseG.addColorStop(0.75, '#111824');
  baseG.addColorStop(1, '#090d14');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle vertical steel mullions & reflective floor slabs
  for (let y = 0; y < 1024; y += 36) {
    // Structural spandrel beam
    ctx.fillStyle = 'rgba(7, 10, 16, 0.72)';
    ctx.fillRect(0, y, 512, 10);
    ctx.fillStyle = 'rgba(180, 210, 240, 0.08)';
    ctx.fillRect(0, y + 10, 512, 2);

    // Subtle interior office bands (sparse & tasteful, NOT garish checkerboard!)
    const floorLit = Math.random() > 0.42;
    for (let x = 0; x < 512; x += 32) {
      const paneLit = floorLit && Math.random() > 0.48;
      if (paneLit) {
        const warm = Math.random() > 0.25;
        ctx.fillStyle = warm ? 'rgba(255, 226, 178, 0.48)' : 'rgba(165, 216, 255, 0.42)';
      } else {
        // Sky reflection tint on dark glass
        const shade = 26 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgba(${shade}, ${shade + 14}, ${shade + 32}, 0.55)`;
      }
      ctx.fillRect(x + 2, y + 12, 28, 22);
      ctx.fillStyle = 'rgba(8, 12, 20, 0.65)';
      ctx.fillRect(x, y, 2, 36);
    }
  }

  // Subtle architectural roofline accent band
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, 6, 512, 5);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Fine stitched Alcantara leather texture for hyper-real 3D car cockpit dashboard
export function getAlcantaraTexture() {
  const key = 'alcantara_dark';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181b21';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    const v = 18 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Realistic PBR grass/soil terrain texture replacing flat green planes
export function getGrassTexture(baseHex = '#3c6e3d', detailHex = '#2a522b') {
  const key = `grass_${baseHex}_${detailHex}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rad = 18 + Math.random() * 44;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    g.addColorStop(0, i % 2 === 0 ? detailHex : 'rgba(110, 145, 72, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 20000; i++) {
    const v = 35 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v},${v + 28},${Math.floor(v * 0.7)},0.32)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 90);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getBoostTexture() {
  const key = 'boost_pad';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#061422';
  ctx.fillRect(0, 0, 256, 256);
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 60; y <= 220; y += 78) {
    ctx.beginPath();
    ctx.moveTo(40, y + 32);
    ctx.lineTo(128, y - 28);
    ctx.lineTo(216, y + 32);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getShowroomFloorTexture() {
  const key = 'showroom_floor_hq';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(512, 512, 24, 512, 512, 512);
  g.addColorStop(0, '#2a354d');
  g.addColorStop(0.45, '#131a29');
  g.addColorStop(1, '#06080f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  // Studio micro-grain reflections
  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }

  // Concentric brushed steel turntable rings
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.34)';
  ctx.lineWidth = 3;
  [180, 290, 410, 480].forEach((r) => {
    ctx.beginPath(); ctx.arc(512, 512, r, 0, Math.PI * 2); ctx.stroke();
  });

  // Subtle floor tile grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024);
    ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 12;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Smooth feathered elliptical neon underglow ground pool (zero hard rectangular edges!)
export function getUnderglowPoolTexture() {
  const key = 'underglow_pool';
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Soft outer radial aura
  const g = ctx.createRadialGradient(256, 256, 36, 256, 256, 248);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Stronger bright edge streaks matching the 4 underbody LED tubes
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(92, 66, 28, 380);   // Left skirt tube
  ctx.fillRect(392, 66, 28, 380);  // Right skirt tube
  ctx.fillRect(110, 58, 292, 26);  // Front bumper tube
  ctx.fillRect(110, 428, 292, 26); // Rear diffuser tube
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}
