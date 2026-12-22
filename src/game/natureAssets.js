import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// =========================================================================
// 1) PHOTO #1: REALISTIC BRANCHING OAK TREE (Alpha-cutout feathery foliage!)
// =========================================================================
export function getOakFoliageTexture() {
  if (cache.has('oak_foliage')) return cache.get('oak_foliage');
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Draw delicate branching dark twigs radiating organically from bottom center
  function drawTwig(x, y, ang, len, thick, depth) {
    if (depth <= 0 || len < 10) return;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    ctx.strokeStyle = depth > 2 ? '#231e18' : '#352e24';
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      (x + x2) * 0.5 + (Math.random() - 0.5) * 14,
      (y + y2) * 0.5 + (Math.random() - 0.5) * 14,
      x2, y2
    );
    ctx.stroke();

    // Cluster feathery translucent sunlit oak leaves along outer twigs
    if (depth <= 3) {
      const leafCount = depth === 1 ? 26 : 14;
      for (let i = 0; i < leafCount; i++) {
        const lx = x2 + (Math.random() - 0.5) * 68;
        const ly = y2 + (Math.random() - 0.5) * 64;
        const r = Math.hypot(lx - 256, ly - 245);
        if (r > 235) continue;
        const light = Math.random();
        ctx.fillStyle = light > 0.72 ? '#6e8c3f' : light > 0.35 ? '#48682b' : '#2a421b';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4 + Math.random() * 8, 3 + Math.random() * 5, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawTwig(x2, y2, ang - 0.35 - Math.random() * 0.35, len * (0.68 + Math.random() * 0.14), thick * 0.68, depth - 1);
    drawTwig(x2, y2, ang + 0.35 + Math.random() * 0.35, len * (0.68 + Math.random() * 0.14), thick * 0.68, depth - 1);
    if (depth >= 3 && Math.random() > 0.35) {
      drawTwig(x2, y2, ang + (Math.random() - 0.5) * 0.3, len * 0.76, thick * 0.62, depth - 1);
    }
  }

  drawTwig(256, 480, -Math.PI / 2, 118, 18, 5);
  drawTwig(256, 420, -Math.PI / 2 - 0.65, 92, 11, 4);
  drawTwig(256, 420, -Math.PI / 2 + 0.65, 92, 11, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set('oak_foliage', tex);
  return tex;
}

export function getBarkTexture() {
  if (cache.has('oak_bark')) return cache.get('oak_bark');
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b3026';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const w = 2 + Math.random() * 5;
    const v = 28 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v + 12},${v + 4},${v - 2})`;
    ctx.fillRect(x, Math.random() * 256, w, 16 + Math.random() * 38);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('oak_bark', tex);
  return tex;
}

// Single hero oak tree with gnarled splitting trunk + 3 crossed feathery alpha-cutout canopy cards
export function createRealisticOakTree(rng = Math.random, scale = 1.0) {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ map: getBarkTexture(), roughness: 0.96, metalness: 0.02 });
  const foliageMat = new THREE.MeshStandardMaterial({
    map: getOakFoliageTexture(),
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0
  });

  // Main gnarled trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 6.2, 8), barkMat);
  trunk.position.y = 3.0;
  trunk.rotation.z = (rng() - 0.5) * 0.1;
  g.add(trunk);

  // 3 primary spreading forked limbs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rng() * 0.4;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 4.6, 6), barkMat);
    limb.position.set(Math.cos(a) * 1.1, 6.6, Math.sin(a) * 1.1);
    limb.rotation.z = -Math.cos(a) * 0.55;
    limb.rotation.x = Math.sin(a) * 0.55;
    g.add(limb);
  }

  // 3 intersecting vertical feathery oak canopy cards + 1 angled crown card
  const cardGeo = new THREE.PlaneGeometry(15, 14);
  for (let i = 0; i < 3; i++) {
    const card = new THREE.Mesh(cardGeo, foliageMat);
    card.position.set(0, 9.6, 0);
    card.rotation.y = (i / 3) * Math.PI + (rng() - 0.5) * 0.2;
    g.add(card);
  }
  const crownCap = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), foliageMat);
  crownCap.position.set(0, 12.2, 0);
  crownCap.rotation.x = -Math.PI / 2 + (rng() - 0.5) * 0.2;
  g.add(crownCap);

  g.scale.setScalar(scale);
  return g;
}

// =========================================================================
// 2) PHOTO #2: WIND-RIPPLED GOLDEN SAND DUNES (Quartz grain + Bump map!)
// =========================================================================
export function getSandTexture() {
  if (cache.has('sand_ripple')) return cache.get('sand_ripple');
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Rich golden-tan sand ripple waves
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x += 2) {
      const wave = Math.sin((y * 0.095) + Math.sin(x * 0.025) * 1.6) * 0.5 + 0.5;
      const fine = Math.sin((y * 0.22) - Math.cos(x * 0.04) * 1.1) * 0.14;
      const t = Math.max(0, Math.min(1, wave + fine));
      const r = Math.round(166 + t * 68);
      const g = Math.round(126 + t * 66);
      const b = Math.round(86 + t * 58);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }
  // Fine crystalline quartz grain sparkle
  for (let i = 0; i < 28000; i++) {
    const bright = Math.random() > 0.55;
    ctx.fillStyle = bright ? 'rgba(255,244,220,0.42)' : 'rgba(98,66,38,0.34)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('sand_ripple', tex);
  return tex;
}

export function getSandBumpTexture() {
  if (cache.has('sand_bump')) return cache.get('sand_bump');
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  for (let y = 0; y < 512; y++) {
    const v = Math.round((Math.sin(y * 0.095) * 0.5 + 0.5) * 180 + 40);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 16000; i++) {
    const v = 60 + Math.floor(Math.random() * 140);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  cache.set('sand_bump', tex);
  return tex;
}

// =========================================================================
// 3) PHOTO #4: JAGGED ALPINE MOUNTAINS (Ridged multifractal + Snow/Cliff Shader!)
// =========================================================================
export function createRidgedMountainGeometry(radius = 120, height = 220, seed = 1) {
  const geo = new THREE.ConeGeometry(radius, height, 28, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -height/2 .. +height/2
    const z = pos.getZ(i);
    const ny = (y + height * 0.5) / height; // 0 base .. 1 peak
    if (ny < 0.02) continue;

    const ang = Math.atan2(z, x);
    // Sharp ridged rock facets like the Matterhorn / Dolomites!
    const ridge1 = Math.abs(Math.sin(ang * 3.0 + seed * 1.7));
    const ridge2 = Math.abs(Math.cos(ang * 5.0 - seed * 2.3));
    const crag = Math.sin(x * 0.07 + seed) * Math.cos(z * 0.07 - seed) * 0.25;
    const radialScale = 1.0 + (ridge1 * 0.34 + ridge2 * 0.16 + crag) * (1.0 - ny * 0.55);
    const yJitter = (ridge1 * 0.18 - 0.06) * height * Math.sin(ny * Math.PI);
    pos.setXYZ(i, x * radialScale, y + yJitter, z * radialScale);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createAlpineMountainShader(isDesert = false, isVolcano = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.55, 0.52, -0.65).normalize() },
      uBaseColor: { value: new THREE.Color(isVolcano ? 0x2a1816 : isDesert ? 0x9c5532 : 0x4e6e35) }, // Forest foothills / desert base
      uRockColor: { value: new THREE.Color(isVolcano ? 0x1e1918 : isDesert ? 0x733a22 : 0x3b424d) }, // Craggy steep cliffs
      uSnowColor: { value: new THREE.Color(isVolcano ? 0x4a2a22 : isDesert ? 0xe0a573 : 0xf4f8fc) }, // Gleaming summit snow
      uIsVolcano: { value: isVolcano ? 1.0 : 0.0 },
      uIsDesert: { value: isDesert ? 1.0 : 0.0 }
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vPosWorld;
      void main() {
        vPosLocal = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uBaseColor;
      uniform vec3 uRockColor;
      uniform vec3 uSnowColor;
      uniform float uIsVolcano;
      uniform float uIsDesert;
      varying vec3 vNormalW;
      varying vec3 vPosLocal;
      varying vec3 vPosWorld;

      void main() {
        vec3 n = normalize(vNormalW);
        float slope = clamp(n.y, 0.0, 1.0); // 1 = flat, 0 = vertical cliff
        float alt = clamp(vPosWorld.y / 145.0, 0.0, 1.0);

        // Stratified rock texture bands
        float strata = sin(vPosWorld.y * 0.22 + sin(vPosWorld.x * 0.05) * 3.0) * 0.08;
        vec3 rock = uRockColor * (0.88 + strata);

        // Green foothills -> Craggy slate cliff -> Gleaming snow caps!
        vec3 col = mix(rock, uBaseColor, smoothstep(0.55, 0.14, alt) * smoothstep(0.42, 0.82, slope));
        float snowMask = smoothstep(0.32, 0.62, alt + strata * 1.4) * smoothstep(0.28, 0.64, slope);
        col = mix(col, uSnowColor, snowMask);

        // Directional sunlight + cool alpine shadow fill
        float ndl = max(dot(n, normalize(uSunDir)), 0.0);
        vec3 ambient = uIsVolcano > 0.5 ? vec3(0.28, 0.12, 0.08) : vec3(0.32, 0.42, 0.56);
        vec3 lit = col * (ambient + ndl * vec3(1.08, 1.02, 0.94));

        // Subtle atmospheric distance aerial perspective haze
        float dist = length(cameraPosition - vPosWorld);
        float haze = smoothstep(900.0, 7500.0, dist) * 0.45;
        vec3 hazeCol = uIsVolcano > 0.5 ? vec3(0.28, 0.1, 0.08) : uIsDesert > 0.5 ? vec3(0.86, 0.62, 0.44) : vec3(0.68, 0.81, 0.92);
        lit = mix(lit, hazeCol, haze);

        gl_FragColor = vec4(lit, 1.0);
      }
    `
  });
}
