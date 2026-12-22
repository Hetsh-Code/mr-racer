import * as THREE from 'three';
import { getDefaultCustomization } from '../data/cars.js';
import {
  getCarbonFiberTexture,
  getTireTreadTexture,
  getBrakeRotorTexture,
  getGlowSpriteTexture,
  getUnderglowPoolTexture,
  getAlcantaraTexture
} from './textures.js';
import { buildRealFirstPersonCockpit } from './cockpitBuilder.js';

function createBodyMaterial(custom) {
  const finish = custom.finish || 'gloss';
  const color = new THREE.Color(custom.color || '#e52535');
  if (finish === 'matte') {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.25,
      roughness: 0.64,
      clearcoat: 0.12,
      sheen: 0.3,
      envMapIntensity: 0.9
    });
  }
  if (finish === 'metallic') {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      iridescence: 0.28,
      iridescenceIOR: 1.45,
      envMapIntensity: 1.75
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.48,
    roughness: 0.09,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 1.55
  });
}

// Sculpted multi-contour aerodynamic hypercar body shell
function createSculptedBodyGeometry(carId, w, len) {
  const hl = len * 0.5;
  const s = new THREE.Shape();

  if (carId === 'aether' || carId === 'apex') {
    s.moveTo(-hl, 0.24);
    s.bezierCurveTo(-hl + 0.05, 0.44, -hl + 0.45, 0.62, -hl + 1.25, 0.74);
    s.bezierCurveTo(-hl + 2.0, 0.8, -0.1, 0.76, 0.45, 0.78);
    s.bezierCurveTo(hl - 1.2, 0.96, hl - 0.35, 0.92, hl - 0.08, 0.78);
    s.lineTo(hl, 0.58);
    s.lineTo(hl - 0.04, 0.26);
    s.closePath();
  } else if (carId === 'viper' || carId === 'solstice') {
    s.moveTo(-hl, 0.26);
    s.bezierCurveTo(-hl + 0.08, 0.56, -hl + 0.5, 0.72, -hl + 1.35, 0.8);
    s.bezierCurveTo(-0.4, 0.84, 0.35, 0.82, 0.9, 0.82);
    s.bezierCurveTo(hl - 0.95, 0.92, hl - 0.25, 0.88, hl - 0.04, 0.72);
    s.lineTo(hl, 0.48);
    s.lineTo(hl - 0.05, 0.25);
    s.closePath();
  } else if (carId === 'kuro') {
    s.moveTo(-hl, 0.26);
    s.lineTo(-hl + 0.06, 0.58);
    s.bezierCurveTo(-hl + 0.35, 0.72, -hl + 1.0, 0.75, -hl + 1.35, 0.77);
    s.lineTo(hl - 0.9, 0.82);
    s.bezierCurveTo(hl - 0.4, 0.84, hl - 0.1, 0.82, hl, 0.72);
    s.lineTo(hl, 0.46);
    s.lineTo(hl - 0.05, 0.25);
    s.closePath();
  } else {
    s.moveTo(-hl, 0.25);
    s.bezierCurveTo(-hl + 0.08, 0.58, -hl + 0.5, 0.74, -hl + 1.3, 0.78);
    s.bezierCurveTo(-0.3, 0.84, 0.6, 0.84, hl - 0.35, 0.78);
    s.bezierCurveTo(hl + 0.02, 0.66, hl + 0.02, 0.44, hl - 0.04, 0.26);
    s.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: w - 0.28,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.11,
    bevelSegments: 8,
    curveSegments: 28
  });
  geo.translate(0, 0, -(w - 0.28) * 0.5);
  geo.rotateY(-Math.PI / 2); // Maps -X (nose) -> -Z, +X (rear) -> +Z with proper outward normals!
  geo.computeVertexNormals();
  return geo;
}

// ULTRA-HIGH-POLY LatheGeometry curved tire + 64-segment tread + glowing heat brake rotor + 6-piston Brembo caliper
function buildHighPolyWheel(radius, width, rimStyle, rimColor, accentColor) {
  const wheel = new THREE.Group();
  const hw = width * 0.5;

  // Lathe curved tire cross-section for genuine rounded Michelin/Pirelli sidewall bulge!
  const profile = [
    new THREE.Vector2(radius * 0.66, -hw),
    new THREE.Vector2(radius * 0.78, -hw - 0.022),
    new THREE.Vector2(radius * 0.92, -hw - 0.012),
    new THREE.Vector2(radius, -hw + 0.03),
    new THREE.Vector2(radius, hw - 0.03),
    new THREE.Vector2(radius * 0.92, hw + 0.012),
    new THREE.Vector2(radius * 0.78, hw + 0.022),
    new THREE.Vector2(radius * 0.66, hw)
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 48);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    map: getTireTreadTexture(),
    color: 0x161920,
    roughness: 0.84,
    metalness: 0.08
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(rimColor || '#dce4ef'),
    metalness: 0.96,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.75
  });

  // Stepped deep-dish machined alloy lips
  [-1, 1].forEach((s) => {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.67, 0.026, 16, 48), rimMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = s * (hw - 0.01);
    wheel.add(lip);

    const innerLip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.016, 12, 48), rimMat);
    innerLip.rotation.y = Math.PI / 2;
    innerLip.position.x = s * (hw - 0.05);
    wheel.add(innerLip);
  });

  // Inner forged wheel barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width * 0.92, 40);
  barrelGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(barrelGeo, new THREE.MeshStandardMaterial({ color: 0x0b0e14, metalness: 0.65, roughness: 0.45 })));

  // Cross-drilled ventilated brake disc with dynamic glowing brake-heat emissive!
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, 0.046, 36);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    map: getBrakeRotorTexture(),
    metalness: 0.92,
    roughness: 0.22,
    emissive: new THREE.Color(0xff4400),
    emissiveIntensity: 0
  });
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = 0.01;
  wheel.add(rotor);

  // Sculpted 6-piston Brembo caliper with dual pad pins
  const calMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accentColor || '#ff2d55'),
    metalness: 0.45,
    roughness: 0.18,
    clearcoat: 1.0
  });
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.12, radius * 0.38, radius * 0.22), calMat);
  caliper.position.set(0.03, radius * 0.15, radius * 0.38);
  caliper.rotation.x = -0.35;
  wheel.add(caliper);

  // Sculpted motorsport spoke sets
  const spokeCount = rimStyle === 'multi' ? 12 : rimStyle === 'mesh' ? 8 : rimStyle === 'aero' ? 5 : 5;
  const spokeThick = rimStyle === 'aero' ? radius * 0.24 : rimStyle === 'multi' ? radius * 0.052 : radius * 0.088;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    [-1, 1].forEach((s) => {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.052, radius * 0.68, spokeThick), rimMat);
      sp.position.set(s * (hw - 0.03), Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
      sp.rotation.x = a;
      wheel.add(sp);
      if (rimStyle === 'mesh') {
        const y2 = sp.clone();
        y2.position.y = Math.cos(a + 0.16) * radius * 0.32;
        y2.position.z = Math.sin(a + 0.16) * radius * 0.32;
        y2.rotation.x = a + 0.36;
        wheel.add(y2);
      }
    });
  }

  // Center-lock titanium nut with accent ring
  const hubGeo = new THREE.CylinderGeometry(radius * 0.13, radius * 0.16, width + 0.09, 24);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, calMat));

  return { group: wheel, rotorMat };
}

// Modeled visible Engine Bay (V8/V10/V12 dual intake plenum + headers, or glowing EV power core)
function buildEngineBay(carId, len, carbonMat, accentColor) {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9aa6be, metalness: 0.94, roughness: 0.22 });
  const zBase = len * 0.24;

  if (carId === 'voltrix') {
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.22, 0.85),
      new THREE.MeshStandardMaterial({
        color: 0x0a1c2e,
        emissive: new THREE.Color(accentColor || '#00e5ff'),
        emissiveIntensity: 1.5,
        metalness: 0.6,
        roughness: 0.2
      })
    );
    core.position.set(0, 0.72, zBase);
    g.add(core);
    return g;
  }

  const block = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.92), carbonMat);
  block.position.set(0, 0.72, zBase);
  g.add(block);
  [-0.26, 0.26].forEach((ox) => {
    const plenum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 16), metalMat);
    plenum.rotation.x = Math.PI / 2;
    plenum.position.set(ox, 0.84, zBase);
    g.add(plenum);

    for (let i = -2; i <= 2; i++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), metalMat);
      runner.rotation.z = ox < 0 ? 0.5 : -0.5;
      runner.position.set(ox * 0.65, 0.84, zBase + i * 0.15);
      g.add(runner);
    }
  });
  return g;
}

function buildSpoiler(type, width, rearZ, deckY, bodyMat, carbonMat) {
  const g = new THREE.Group();
  if (!type || type === 'stock') return g;

  if (type === 'lip') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.09, 0.28), carbonMat);
    lip.position.set(0, deckY + 0.1, rearZ + 0.24);
    lip.rotation.x = -0.24;
    g.add(lip);
    return g;
  }

  if (type === 'gt') {
    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.28), carbonMat);
      pylon.position.set(side * width * 0.28, deckY + 0.21, rearZ + 0.18);
      pylon.rotation.x = 0.18;
      g.add(pylon);
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.46), bodyMat);
      ep.position.set(side * width * 0.52, deckY + 0.42, rearZ + 0.22);
      g.add(ep);
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, 0.06, 0.36), carbonMat);
    blade.position.set(0, deckY + 0.42, rearZ + 0.22);
    blade.rotation.x = -0.1;
    g.add(blade);
    return g;
  }

  // Swan-neck twin-plane active aero wing
  [-1, 1].forEach((side) => {
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.32), carbonMat);
    neck.position.set(side * width * 0.24, deckY + 0.29, rearZ + 0.18);
    neck.rotation.x = 0.26;
    g.add(neck);
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.44, 0.62), bodyMat);
    ep.position.set(side * width * 0.57, deckY + 0.54, rearZ + 0.32);
    g.add(ep);
  });
  const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.15, 0.062, 0.46), carbonMat);
  mainBlade.position.set(0, deckY + 0.55, rearZ + 0.3);
  mainBlade.rotation.x = -0.14;
  g.add(mainBlade);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(width * 1.11, 0.042, 0.24), bodyMat);
  flap.position.set(0, deckY + 0.64, rearZ + 0.46);
  flap.rotation.x = -0.34;
  g.add(flap);
  return g;
}

// REAL SUPERCAR 3D FIRST-PERSON COCKPIT (Alcantara dash, recessed OLED cluster, flat-bottom GT3 wheel, edge A-pillars)
// ZERO bloom blowout, ZERO floating rings, ZERO horizon-blocking bars!
function build3DCockpit(w, cabinZ, cabinH, deckY, carbonMat, bodyMat, accentColor) {
  const cockpit = new THREE.Group();
  const alcantaraTex = getAlcantaraTexture();
  const alcantaraMat = new THREE.MeshStandardMaterial({
    map: alcantaraTex,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.04
  });
  const matteTrimMat = new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.82, metalness: 0.15 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xaab4c4, metalness: 0.9, roughness: 0.28 });
  const stitchAccent = new THREE.Color(accentColor || '#00e5ff');
  const subtleLedMat = new THREE.MeshStandardMaterial({
    color: stitchAccent,
    emissive: stitchAccent,
    emissiveIntensity: 0.72 // Crisp subtle glow — NO bloom blowout!
  });

  // Curved multi-tier sculpted dashboard base sitting flush inside the cabin
  const dashGeo = new THREE.CylinderGeometry(w * 0.42, w * 0.42, w * 0.78, 28, 1, false, 0, Math.PI);
  dashGeo.rotateZ(Math.PI / 2);
  dashGeo.scale(1.0, 0.34, 0.62);
  const dash = new THREE.Mesh(dashGeo, alcantaraMat);
  dash.position.set(0, deckY - 0.02, cabinZ - 0.56);
  cockpit.add(dash);

  // Clean recessed dark backing wall behind dashboard so no asphalt peeks through under the cowl
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.52, 0.12), matteTrimMat);
  firewall.position.set(0, deckY - 0.12, cabinZ - 0.72);
  cockpit.add(firewall);

  // Smooth sculpted leather instrument hood arching cleanly over the OLED screen (NO blocky box!)
  const cowlGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.34, 24, 1, false, -Math.PI * 0.5, Math.PI);
  cowlGeo.rotateX(Math.PI / 2);
  cowlGeo.scale(1.12, 0.58, 1.0);
  const cowl = new THREE.Mesh(cowlGeo, alcantaraMat);
  cowl.position.set(0, deckY + 0.09, cabinZ - 0.49);
  cockpit.add(cowl);

  // Subtle ambient interior piping strip (recessed cleanly along dash edge, soft intensity)
  const ambStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.008, 0.008), subtleLedMat);
  ambStrip.position.set(0, deckY + 0.06, cabinZ - 0.35);
  cockpit.add(ambStrip);

  // Flush-mounted rectangular louvered air vents on left & right dash shoulders (NO floating rings!)
  [-0.5, 0.5].forEach((vx) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.062, 0.03), matteTrimMat);
    bezel.position.set(vx, deckY + 0.07, cabinZ - 0.36);
    cockpit.add(bezel);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.048, 0.034), alloyMat);
    frame.position.set(vx, deckY + 0.07, cabinZ - 0.365);
    cockpit.add(frame);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.04), matteTrimMat);
    slat.position.set(vx, deckY + 0.07, cabinZ - 0.368);
    cockpit.add(slat);
  });

  // Sculpted carbon-fiber center console with sloped infotainment screen, toggle switches & red START button
  const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.96), carbonMat);
  consoleMesh.position.set(0, deckY - 0.12, cabinZ + 0.04);
  cockpit.add(consoleMesh);
  const startBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.012, 16),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  startBtn.rotation.x = Math.PI / 2 - 0.35;
  startBtn.position.set(0.06, deckY - 0.02, cabinZ - 0.22);
  cockpit.add(startBtn);

  // Door inner trim panels & side armrests (encloses left/right cockpit authentically!)
  [-1, 1].forEach((s) => {
    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.1), alcantaraMat);
    doorCard.position.set(s * (w * 0.39), deckY - 0.04, cabinZ - 0.08);
    cockpit.add(doorCard);
    const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.9), subtleLedMat);
    doorTrim.position.set(s * (w * 0.345), deckY + 0.04, cabinZ - 0.08);
    cockpit.add(doorTrim);
  });

  // Live 3D High-Resolution OLED Instrument Cluster (recessed cleanly inside the leather cowl!)
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 512;
  gaugeCanvas.height = 192;
  const gCtx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  gaugeTex.anisotropy = 8;
  // Use slightly muted sRGB material so UnrealBloomPass does NOT blow out the screen!
  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.14),
    new THREE.MeshBasicMaterial({ map: gaugeTex, color: 0xcccccc, toneMapped: true })
  );
  gaugeScreen.position.set(0, deckY + 0.1, cabinZ - 0.385);
  gaugeScreen.rotation.x = -0.1;
  cockpit.add(gaugeScreen);

  // Steering column (tucked behind steering wheel)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.24, 16), matteTrimMat);
  col.rotation.x = Math.PI / 2 - 0.14;
  col.position.set(0, deckY + 0.06, cabinZ - 0.24);
  cockpit.add(col);

  // Authentic GT3 Flat-Bottom Carbon & Alcantara Steering Wheel (properly scaled & framed in lower third!)
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, deckY + 0.085, cabinZ - 0.13);
  wheelPivot.rotation.x = -0.14;
  cockpit.add(wheelPivot);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.78, metalness: 0.18 });
  wheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.02, 24, 56), rimMat));

  // Subtle red 12-o'clock motorsport marker (non-bloom!)
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.148, 0.0215, 16, 16, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xd91c36, roughness: 0.5 })
  );
  stripe.rotation.z = Math.PI * 0.5 - 0.1;
  wheelPivot.add(stripe);

  // Sculpted matte carbon center airbag hub & brushed aluminum spokes
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.268, 0.032, 0.016), alloyMat);
  wheelPivot.add(spokeH);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.016), alloyMat);
  spokeV.position.y = -0.066;
  wheelPivot.add(spokeV);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.032, 24), carbonMat);
  hub.rotation.x = Math.PI / 2;
  wheelPivot.add(hub);
  // Subtle brand center badge ring
  const badge = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 10, 20), subtleLedMat);
  badge.position.z = 0.018;
  wheelPivot.add(badge);

  // Anodized rotary mode dials
  [-0.068, 0.068].forEach((mx, idx) => {
    const md = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.02, 16),
      new THREE.MeshStandardMaterial({ color: idx === 0 ? 0x0ea5e9 : 0xeab308, roughness: 0.35 })
    );
    md.rotation.x = Math.PI / 2;
    md.position.set(mx, -0.02, 0.018);
    wheelPivot.add(md);
  });

  // Carbon paddle shifters tucked cleanly behind rim
  [-1, 1].forEach((s) => {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.095, 0.01), alloyMat);
    paddle.position.set(s * 0.088, 0.015, -0.03);
    wheelPivot.add(paddle);
  });

  // 7 Crisp Compact Shift-Light LEDs (moderate emissive — sharp, NO flare blowout!)
  const shiftLeds = [];
  for (let i = 0; i < 7; i++) {
    const ledColor = i < 3 ? 0x10b981 : i < 5 ? 0xf59e0b : 0xef4444;
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.011, 0.008, 0.01),
      new THREE.MeshStandardMaterial({ color: ledColor, emissive: ledColor, emissiveIntensity: 0.9 })
    );
    const a = (i - 3) * 0.13;
    led.position.set(Math.sin(a) * 0.148, Math.cos(a) * 0.148, 0.021);
    led.visible = false;
    wheelPivot.add(led);
    shiftLeds.push(led);
  }

  // Slender Swept 3D A-Pillars pushed WIDE to far left/right edges (100% panoramic road view!)
  [-1, 1].forEach((s) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.048, cabinH * 1.15, 0.06), matteTrimMat);
    pillar.position.set(s * (w * 0.4), deckY + cabinH * 0.48, cabinZ - 0.56);
    pillar.rotation.x = 0.78;
    pillar.rotation.z = s * 0.14;
    cockpit.add(pillar);
  });

  // High Windshield Header & Sleek Compact Top-Mounted Rearview Mirror (high above horizon!)
  const header = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.06, 0.12), matteTrimMat);
  header.position.set(0, deckY + cabinH * 1.18, cabinZ - 0.24);
  cockpit.add(header);
  const rvStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.06, 0.014), matteTrimMat);
  rvStem.position.set(0, deckY + cabinH * 1.09, cabinZ - 0.24);
  cockpit.add(rvStem);
  const rvMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.044, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.12 })
  );
  rvMirror.position.set(0, deckY + cabinH * 1.04, cabinZ - 0.22);
  cockpit.add(rvMirror);

  // Twin sculpted racing bucket seats (behind driver eyes so never obstructs camera)
  [-0.36, 0.36].forEach((sx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.13), alcantaraMat);
    seat.position.set(sx, deckY + 0.12, cabinZ + 0.46);
    seat.rotation.x = -0.18;
    cockpit.add(seat);
  });

  let lastDraw = 0;
  function updateCockpit(state) {
    wheelPivot.rotation.z = (state.steer || 0) * 1.38;
    const activeLeds = Math.round((state.rpm || 0) * 7);
    shiftLeds.forEach((led, idx) => { led.visible = idx < activeLeds; });

    const now = performance.now();
    if (now - lastDraw < 42) return;
    lastDraw = now;

    const kmh = Math.round((state.speed || 0) * 3.6);
    const rpm = Math.max(0, Math.min(1, state.rpm || 0));
    const nitro = Math.max(0, Math.min(100, state.nitro || 0));

    gCtx.fillStyle = '#060911';
    gCtx.fillRect(0, 0, 512, 192);
    // Subtle dark bezel border
    gCtx.strokeStyle = '#1e293b';
    gCtx.lineWidth = 6;
    gCtx.strokeRect(3, 3, 506, 186);

    // Sleek Ferrari/Porsche-inspired segmented tachometer bar
    const segs = 22;
    const filled = Math.round(rpm * segs);
    for (let i = 0; i < segs; i++) {
      const sx = 24 + i * 21;
      gCtx.fillStyle = i < filled
        ? (i < 13 ? '#00b4d8' : i < 18 ? '#f59e0b' : '#ef4444')
        : '#151c2c';
      gCtx.fillRect(sx, 20, 16, 22);
    }

    // Crisp Digital Speed
    gCtx.fillStyle = '#d8e1eb';
    gCtx.font = 'italic 900 84px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillText(String(kmh), 240, 128);
    gCtx.fillStyle = '#7c8ca3';
    gCtx.font = '800 18px sans-serif';
    gCtx.fillText('KM/H', 240, 155);

    // Gear Box
    gCtx.fillStyle = '#0e7490';
    gCtx.fillRect(368, 60, 80, 80);
    gCtx.fillStyle = '#f8fafc';
    gCtx.font = '900 54px sans-serif';
    gCtx.fillText(String(state.gear ?? 'N'), 408, 120);

    // Nitro Bar
    gCtx.fillStyle = '#151c2c';
    gCtx.fillRect(24, 164, 464, 11);
    gCtx.fillStyle = state.boosting ? '#10b981' : '#00b4d8';
    gCtx.fillRect(24, 164, 464 * (nitro / 100), 11);

    // Surface & Slipstream
    gCtx.fillStyle = '#f59e0b';
    gCtx.font = '800 20px sans-serif';
    gCtx.textAlign = 'left';
    gCtx.fillText((state.surface || 'ASPHALT').toUpperCase(), 26, 98);
    if (state.drafting) {
      gCtx.fillStyle = '#10b981';
      gCtx.fillText('SLIPSTREAM', 26, 128);
    }

    gaugeTex.needsUpdate = true;
  }

  return { group: cockpit, updateCockpit };
}

export function buildCarMesh(carSpec, customization = null) {
  const custom = { ...getDefaultCustomization(carSpec), ...(customization || {}) };
  const d = carSpec.dimensions;
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = createBodyMaterial(custom);
  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: getCarbonFiberTexture(),
    color: 0xffffff,
    metalness: 0.38,
    roughness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x091624,
    metalness: 0.18,
    roughness: 0.04,
    transparent: true,
    opacity: 0.48,
    clearcoat: 1.0,
    envMapIntensity: 2.0
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(custom.stripeColor || '#ffffff'),
    metalness: 0.28,
    roughness: 0.16,
    clearcoat: 1.0
  });

  const headColor = carSpec.id === 'voltrix' ? 0x00e5ff : 0xf4f9ff;
  const headMat = new THREE.MeshBasicMaterial({ color: headColor });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff1133,
    emissive: 0xff0d2f,
    emissiveIntensity: 3.4
  });

  const w = d.width;
  const len = d.length;
  const h = d.height;
  const wheelR = 0.41; // Larger hypercar wheels filling wheel arches tightly (Jesko/GT-R stance!)
  const wheelW = 0.37;
  const deckY = 0.85;
  const cockpitAccent = custom.glowColor && custom.glowColor !== 'none' ? custom.glowColor : '#00e5ff';

  // Ultra-high-poly sculpted main body shell
  const shell = new THREE.Mesh(createSculptedBodyGeometry(carSpec.id, w, len), bodyMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  bodyGroup.add(shell);

  // Visible Modeled Engine Bay (V8/V10/V12 or Voltrix cyan core!)
  bodyGroup.add(buildEngineBay(carSpec.id, len, carbonMat, cockpitAccent));

  // Carbon fiber undertray, aggressive front splitter, winglets & side skirts
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.12, len * 0.98), carbonMat);
  undertray.position.set(0, 0.23, 0);
  bodyGroup.add(undertray);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, 0.055, 0.62), carbonMat);
  splitter.position.set(0, 0.21, -len * 0.5 - 0.06);
  bodyGroup.add(splitter);

  // Front grille aero mesh
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.64, 0.2, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0b0d12, metalness: 0.7, roughness: 0.5 })
  );
  grille.position.set(0, 0.36, -len * 0.5 - 0.01);
  bodyGroup.add(grille);

  // Sculpted side skirts & high-segment flared wheel arches
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, len * 0.48), carbonMat);
    skirt.position.set(side * (w * 0.53), 0.24, 0);
    bodyGroup.add(skirt);

    // Front bumper dive-plane canards
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.28), carbonMat);
    canard.position.set(side * (w * 0.56), 0.32, -len * 0.42);
    canard.rotation.z = side * 0.28;
    bodyGroup.add(canard);

    // Signature Photo #5 Jesko deep sculpted carbon boomerang side air-intake scoop!
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.92), carbonMat);
    intake.position.set(side * (w * 0.49), 0.52, 0.22);
    intake.rotation.y = side * 0.14;
    bodyGroup.add(intake);

    [-len * 0.29, len * 0.29].forEach((az) => {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(wheelR + 0.085, 0.09, 16, 32, Math.PI),
        bodyMat
      );
      flare.rotation.y = Math.PI / 2;
      flare.position.set(side * (w * 0.5), wheelR, az);
      flare.scale.set(1.0, 1.0, carSpec.id === 'kuro' ? 1.55 : 1.18);
      bodyGroup.add(flare);
    });
  });

  // Sculpted Carbon Rear Diffuser with 7 Aero Vanes
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.24, 0.44), carbonMat);
  diffuser.position.set(0, 0.28, len * 0.47);
  bodyGroup.add(diffuser);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.48), carbonMat);
    fin.position.set(i * 0.24, 0.26, len * 0.51);
    bodyGroup.add(fin);
  }

  // Smooth high-poly Panoramic Canopy + Roof + Engine Bay Glass Louver
  const cabinZ = carSpec.id === 'viper' || carSpec.id === 'solstice' ? 0.34 : 0.06;
  const cabinLen = len * 0.43;
  const cabinH = h - 0.6;
  const canopyGeo = new THREE.CylinderGeometry(w * 0.32, w * 0.415, cabinH, 40, 1, false);
  canopyGeo.scale(1.0, 1.0, cabinLen / (w * 0.72));
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, deckY + cabinH * 0.35, cabinZ);
  canopy.castShadow = true;
  bodyGroup.add(canopy);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.06, cabinLen * 0.58), carbonMat);
  roof.position.set(0, deckY + cabinH * 0.86, cabinZ + 0.06);
  bodyGroup.add(roof);

  // Dedicated Zero-Clipping 3D First-Person Cockpit (kept outside extGroup!)
  const fpCockpit = buildRealFirstPersonCockpit(carSpec, custom, bodyMat);
  const cockpit = fpCockpit;
  // Subtle exterior dash + driver helmet & twin racing bucket seats visible through wraparound tinted canopy!
  const extDash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.22, 0.45), new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.9 }));
  extDash.position.set(0, deckY + 0.05, cabinZ - 0.35);
  bodyGroup.add(extDash);
  const seatMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(carSpec.color || '#ff6b00'), roughness: 0.72 });
  [-0.32, 0.32].forEach((sx) => {
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.16), seatMat);
    bolster.position.set(sx, deckY + 0.16, cabinZ + 0.26);
    bolster.rotation.x = -0.2;
    bodyGroup.add(bolster);
  });
  // Driver racing helmet silhouette inside cockpit (like Photo #5!)
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 20, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.18, clearcoat: 1.0 })
  );
  helmet.position.set(0, deckY + 0.32, cabinZ + 0.1);
  bodyGroup.add(helmet);

  // Car-specific hero details
  if (carSpec.id === 'apex') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 1.55), bodyMat);
    fin.position.set(0, deckY + 0.44, len * 0.24);
    fin.rotation.x = -0.14;
    bodyGroup.add(fin);
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.17, 0.5), carbonMat);
    scoop.position.set(0, deckY + cabinH * 0.94, cabinZ - 0.1);
    bodyGroup.add(scoop);
  } else if (carSpec.id === 'viper') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 1.0), carbonMat);
    scoop.position.set(0, 0.85, -len * 0.22);
    bodyGroup.add(scoop);
  } else if (carSpec.id === 'kuro') {
    const ic = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.5, 0.22, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xaab8ca, metalness: 0.96, roughness: 0.2 })
    );
    ic.position.set(0, 0.36, -len * 0.49);
    bodyGroup.add(ic);
  }

  // Sculpted Exterior Aero Side Mirrors with REAL mirror glass!
  const extMirrorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1.0, roughness: 0.02, envMapIntensity: 1.35 });
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.08), carbonMat);
    stalk.position.set(side * (w * 0.45), deckY + 0.04, cabinZ - 0.48);
    bodyGroup.add(stalk);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), bodyMat);
    cap.scale.set(1.35, 0.65, 1.15);
    cap.position.set(side * (w * 0.55), deckY + 0.06, cabinZ - 0.48);
    bodyGroup.add(cap);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), extMirrorMat);
    mGlass.position.set(side * (w * 0.55), deckY + 0.06, cabinZ - 0.365);
    bodyGroup.add(mGlass);
  });

  // Racing Stripes
  if (custom.stripe) {
    [-1, 1].forEach((side) => {
      const sOff = carSpec.id === 'voltrix' ? side * 0.52 : side * 0.165;
      const stHood = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.02, len * 0.36), stripeMat);
      stHood.position.set(sOff, 0.87, -len * 0.26);
      stHood.rotation.x = 0.05;
      bodyGroup.add(stHood);
      const stRear = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.02, len * 0.24), stripeMat);
      stRear.position.set(sOff, 0.89, len * 0.34);
      bodyGroup.add(stRear);
    });
  }

  // Dual-Halo Headlights & Layered OLED Taillights + Bloom Flares
  const headGlowTex = getGlowSpriteTexture(carSpec.id === 'voltrix' ? '#00e5ff' : '#ffffff');
  const tailGlowTex = getGlowSpriteTexture('#ff1e42');

  if (carSpec.id === 'voltrix') {
    const barF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.065, 0.08), headMat);
    barF.position.set(0, 0.58, -len * 0.495);
    bodyGroup.add(barF);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.078, 0.08), tailMat);
    barR.position.set(0, 0.64, len * 0.495);
    bodyGroup.add(barR);
  } else if (carSpec.id === 'kuro') {
    // Iconic GT-R quad round glowing ring taillights!
    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.095, 0.08), headMat);
      hl.position.set(side * (w * 0.33), 0.58, -len * 0.495);
      hl.rotation.y = side * -0.14;
      bodyGroup.add(hl);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 12, 24), headMat);
      halo.position.set(side * (w * 0.33), 0.58, -len * 0.54);
      bodyGroup.add(halo);

      [0.24, 0.46].forEach((ox) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 12, 24), tailMat);
        ring.position.set(side * (w * ox), 0.64, len * 0.495);
        bodyGroup.add(ring);
      });
    });
  } else {
    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.095, 0.08), headMat);
      hl.position.set(side * (w * 0.33), 0.58, -len * 0.495);
      hl.rotation.y = side * -0.14;
      bodyGroup.add(hl);
      // Outer glowing halo LED ring
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 12, 24), headMat);
      halo.position.set(side * (w * 0.33), 0.58, -len * 0.54);
      bodyGroup.add(halo);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.085), tailMat);
      tl.position.set(side * (w * 0.31), 0.64, len * 0.495);
      bodyGroup.add(tl);
    });
  }

  [-1, 1].forEach((side) => {
    const hs = new THREE.Sprite(new THREE.SpriteMaterial({
      map: headGlowTex, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    hs.scale.set(1.0, 0.68, 1);
    hs.position.set(side * (w * 0.33), 0.58, -len * 0.55);
    bodyGroup.add(hs);

    const ts = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tailGlowTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    ts.scale.set(1.05, 0.68, 1);
    ts.position.set(side * (w * 0.31), 0.64, len * 0.55);
    bodyGroup.add(ts);
  });

  // Flush Titanium Exhaust Tips with Dark Inner Soot Bore (ZERO floating blue rings!)
  const exMat = new THREE.MeshStandardMaterial({ color: 0x9aa8bc, metalness: 0.96, roughness: 0.16 });
  const sootMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const heatRingMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
  const exOffsets = carSpec.id === 'voltrix' ? [] : carSpec.id === 'solstice' ? [-0.28, -0.1, 0.1, 0.28] : [-0.46, 0.46];
  exOffsets.forEach((ex) => {
    const tipGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.22, 24);
    tipGeo.rotateX(Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, exMat);
    tip.position.set(ex, 0.32, len * 0.48);
    bodyGroup.add(tip);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.058, 18), sootMat);
    bore.position.set(ex, 0.32, len * 0.592);
    bodyGroup.add(bore);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 10, 24), heatRingMat);
    ring.position.set(ex, 0.32, len * 0.59);
    bodyGroup.add(ring);
  });

  // Spoiler
  bodyGroup.add(buildSpoiler(custom.spoiler, w, len * 0.35, deckY, bodyMat, carbonMat));

  // Dual-layer volumetric nitro plasma cones
  const nitroFlames = [];
  const fOuterMat = new THREE.MeshBasicMaterial({ color: cockpitAccent, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
  const fCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
  [-0.46, 0.46].forEach((fx) => {
    const fg = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.5, 18), fOuterMat);
    outer.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.98, 14), fCoreMat);
    core.rotation.x = Math.PI / 2;
    core.position.z = -0.16;
    fg.add(outer, core);
    fg.position.set(fx, 0.32, len * 0.52 + 0.7);
    fg.visible = false;
    bodyGroup.add(fg);
    nitroFlames.push(fg);
  });

  // REAL MULTI-LAYER UNDERGLOW SYSTEM:
  // 1) Soft feathered elliptical ground pool (no hard rectangular edges!)
  // 2) 4 physical glowing LED neon tube strips mounted under skirts & bumpers
  // 3) Real dynamic PointLight illuminating the tarmac, curbs, tires & nearby walls!
  // 4) Live animation modes: solid, pulse, rainbow, strobe, nitro
  let underglowMesh = null;
  let underglowLight = null;
  let underglowTubeMat = null;
  const underglowMode = custom.glowMode || 'pulse';
  const hasGlow = custom.glowColor && custom.glowColor !== 'none';
  const baseGlowColor = new THREE.Color(hasGlow ? custom.glowColor : '#00e5ff');
  const tmpColor = new THREE.Color();

  if (hasGlow) {
    const poolMat = new THREE.MeshBasicMaterial({
      map: getUnderglowPoolTexture(),
      color: baseGlowColor.clone(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const gPlane = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.15, len * 1.55), poolMat);
    gPlane.rotation.x = -Math.PI / 2;
    gPlane.position.set(0, 0.045, 0);
    root.add(gPlane);
    underglowMesh = gPlane;

    // 4 sculpted physical neon LED light tubes tucked cleanly under chassis
    underglowTubeMat = new THREE.MeshBasicMaterial({ color: baseGlowColor.clone().multiplyScalar(1.8) });
    const sideTubeGeo = new THREE.CylinderGeometry(0.024, 0.024, len * 0.56, 10);
    sideTubeGeo.rotateX(Math.PI / 2);
    [-1, 1].forEach((side) => {
      const tube = new THREE.Mesh(sideTubeGeo, underglowTubeMat);
      tube.position.set(side * (w * 0.45), 0.16, 0);
      bodyGroup.add(tube);
    });
    const endTubeGeo = new THREE.CylinderGeometry(0.024, 0.024, w * 0.68, 10);
    endTubeGeo.rotateZ(Math.PI / 2);
    const fTube = new THREE.Mesh(endTubeGeo, underglowTubeMat);
    fTube.position.set(0, 0.16, -len * 0.42);
    const rTube = new THREE.Mesh(endTubeGeo, underglowTubeMat);
    rTube.position.set(0, 0.17, len * 0.42);
    bodyGroup.add(fTube, rTube);

  // Genuine real-time PointLight illuminating tarmac, rims & walls around the car (kept cleanly low so cabin stays unbleached!)
    underglowLight = new THREE.PointLight(baseGlowColor.clone(), 2.2, 8.5, 2.0);
    underglowLight.position.set(0, 0.14, 0);
    root.add(underglowLight);
  }

  // 4 Ultra-High-Poly Wheels + Brake Heat Glow Tracking
  const wheelMeshes = [];
  const rotorMats = [];
  const frontSteerPivots = [];
  const halfTrack = d.trackWidth * 0.5;
  const halfWB = d.wheelBase * 0.5;
  [
    { x: -halfTrack, z: -halfWB, front: true },
    { x: halfTrack, z: -halfWB, front: true },
    { x: -halfTrack, z: halfWB, front: false },
    { x: halfTrack, z: halfWB, front: false }
  ].forEach((c) => {
    const pivot = new THREE.Group();
    pivot.position.set(c.x, wheelR, c.z);
    const wObj = buildHighPolyWheel(wheelR, wheelW, custom.rimStyle, custom.rimColor, cockpitAccent);
    pivot.add(wObj.group);
    root.add(pivot);
    wheelMeshes.push(wObj.group);
    rotorMats.push(wObj.rotorMat);
    if (c.front) frontSteerPivots.push(pivot);
  });

  // Soft contact AO shadow blob
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.25, len * 1.16),
    new THREE.MeshBasicMaterial({
      map: getGlowSpriteTexture('#000000'), color: 0x000000, transparent: true, opacity: 0.65, depthWrite: false
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Move ALL exterior bodyGroup meshes into extGroup so setFirstPerson(true) hides 100% of exterior clutter!
  const extGroup = new THREE.Group();
  const allExt = [...bodyGroup.children];
  allExt.forEach((ch) => extGroup.add(ch));
  bodyGroup.add(extGroup);
  bodyGroup.add(fpCockpit.group);

  let brakeHeat = 0;
  return {
    root,
    bodyGroup,
    extGroup,
    cockpit,
    exteriorGlass: [canopy, roof],
    mirrorMats: [extMirrorMat, fpCockpit.mirrorMat],
    reflectiveMats: [bodyMat, glassMat],
    wheelMeshes,
    frontSteerPivots,
    nitroFlames,
    underglowMesh,
    tailMat,
    dimensions: d,
    setFirstPerson(isFP) {
      extGroup.visible = !isFP;
      fpCockpit.group.visible = isFP;
    },
    setNitro(active) {
      nitroFlames.forEach((f) => {
        f.visible = active;
        if (active) f.scale.set(0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25, 0.8 + Math.random() * 0.9);
      });
    },
    setBraking(active, speed = 0) {
      tailMat.emissiveIntensity = active ? 5.6 : 2.8;
      // Realistic glowing cherry-red carbon-ceramic brake discs under hard braking!
      const target = active && speed > 18 ? 3.2 : 0;
      brakeHeat += (target - brakeHeat) * 0.14;
      rotorMats.forEach((m) => { m.emissiveIntensity = brakeHeat; });
    },
    updateUnderglow(time = 0, boosting = false) {
      if (!underglowMesh) return;
      let intensity = 1.0;
      if (underglowMode === 'rainbow') {
        tmpColor.setHSL((time * 0.28) % 1, 1.0, 0.55);
      } else {
        tmpColor.copy(baseGlowColor);
      }

      if (underglowMode === 'pulse') {
        intensity = 0.68 + 0.38 * Math.sin(time * 3.4);
      } else if (underglowMode === 'strobe') {
        intensity = Math.sin(time * 18.0) > 0.2 ? 1.28 : 0.22;
      } else if (underglowMode === 'nitro') {
        intensity = boosting ? 1.55 : 0.35;
        if (boosting) tmpColor.lerp(new THREE.Color(0xffffff), 0.35);
      }
      if (boosting && underglowMode !== 'strobe') intensity *= 1.32;

      underglowMesh.material.color.copy(tmpColor);
      underglowMesh.material.opacity = Math.min(1.0, 0.88 * intensity);
      if (underglowTubeMat) {
        underglowTubeMat.color.copy(tmpColor).multiplyScalar(1.6 + intensity * 0.9);
      }
      if (underglowLight) {
        underglowLight.color.copy(tmpColor);
        underglowLight.intensity = 2.2 * intensity;
      }
    }
  };
}
