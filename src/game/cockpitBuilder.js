import * as THREE from 'three';
import { getAlcantaraTexture, getCarbonFiberTexture } from './textures.js';

// Per-car bespoke cockpit accent themes so EVERY car feels uniquely crafted!
const COCKPIT_THEMES = {
  viper:    { name: 'VIPER GT',     accent: '#ef4444', stitch: '#ef4444', dashTint: 0xffffff, wheelShape: 'round', hudAccent: '#ef4444', extra: 'muscle' },
  aether:   { name: 'AETHER X9',    accent: '#ff6b00', stitch: '#ff6b00', dashTint: 0xdfe4ea, wheelShape: 'gt',    hudAccent: '#ff6b00', extra: 'aero' },
  kuro:     { name: 'KURO RS',      accent: '#00d2ff', stitch: '#00d2ff', dashTint: 0xd0d8e4, wheelShape: 'round', hudAccent: '#00e5ff', extra: 'tuner' },
  solstice: { name: 'SOLSTICE V12', accent: '#f5b942', stitch: '#f5b942', dashTint: 0xf1e8d8, wheelShape: 'round', hudAccent: '#f5b942', extra: 'gt' },
  voltrix:  { name: 'VOLTRIX EV',   accent: '#00f0ff', stitch: '#00f0ff', dashTint: 0xe6f2ff, wheelShape: 'yoke',  hudAccent: '#00f0ff', extra: 'ev' },
  apex:     { name: 'APEX R1',      accent: '#00ff88', stitch: '#00ff88', dashTint: 0xc2cbd6, wheelShape: 'yoke',  hudAccent: '#00ff88', extra: 'lmp' }
};

// Exact driver-eye constants shared between cockpit builder & gameEngine camera!
export const FP_EYE_LOCAL = new THREE.Vector3(0, 1.15, 0.48);
export const FP_LOOK_LOCAL = new THREE.Vector3(0, 1.00, -15.0);

// Connects two 3D points with a slender rotated box beam (for exact A-pillars & rollcage bars!)
function makeStrut(p1, p2, width, depth, mat) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(width, len, depth);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

// Builds a dedicated, mathematically unobstructed, real-car 3D First-Person Cockpit!
// Mounted directly onto bodyGroup (local space: -Z is forward, +Z is rear, +Y is up).
export function buildRealFirstPersonCockpit(carSpec, custom, bodyMat) {
  const theme = COCKPIT_THEMES[carSpec.id] || COCKPIT_THEMES.viper;
  const group = new THREE.Group();
  group.visible = false; // Shown ONLY in 1st-person mode — zero interference with exterior shell!

  const alcMat = new THREE.MeshStandardMaterial({
    map: getAlcantaraTexture(),
    color: theme.dashTint,
    roughness: 0.94,
    metalness: 0.04
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: getCarbonFiberTexture(),
    color: 0xffffff,
    metalness: 0.32,
    roughness: 0.28,
    clearcoat: 0.85
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.85, metalness: 0.12 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xb6c0cf, metalness: 0.9, roughness: 0.26 });
  const accentCol = new THREE.Color(theme.accent);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    emissive: accentCol,
    emissiveIntensity: 0.55 // Crisp colored accent with zero bloom blowout!
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(custom?.stripeColor || '#ffffff'),
    metalness: 0.25,
    roughness: 0.18,
    clearcoat: 1.0
  });

  // =========================================================================
  // 1) VISIBLE EXTERIOR PAINTED HOOD, FRONT FENDERS & SIDE MIRRORS
  //    (Gives real sense of car length, width, paint color & stripes!)
  // =========================================================================
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 1.85), bodyMat);
  hood.position.set(0, 0.77, -1.62);
  hood.rotation.x = 0.04;
  group.add(hood);

  // Subtle hood vents / power dome
  if (theme.extra === 'muscle') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 1.15), carbonMat);
    dome.position.set(0, 0.81, -1.55);
    dome.rotation.x = 0.04;
    group.add(dome);
  }
  if (custom?.stripe) {
    [-0.17, 0.17].forEach((sx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 1.82), stripeMat);
      st.position.set(sx, 0.81, -1.62);
      st.rotation.x = 0.04;
      group.add(st);
    });
  }

  // Painted left & right front fender bulges framing the hood
  [-0.86, 0.86].forEach((fx) => {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.72), bodyMat);
    fender.position.set(fx, 0.8, -1.54);
    fender.rotation.x = 0.045;
    group.add(fender);
  });

  // Windshield wiper blades resting cleanly at the bottom edge of the windshield
  [-0.28, 0.24].forEach((wx) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.016, 0.022), darkMat);
    wiper.position.set(wx, 0.885, -0.71);
    wiper.rotation.z = -0.05;
    group.add(wiper);
  });

  // Real chrome mirror glass (fed with live CubeCamera envMap in gameEngine so it ACTUALLY REFLECTS behind you!)
  const realMirrorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 1.0,
    roughness: 0.02,
    envMapIntensity: 1.35
  });

  // Real painted side mirrors visible outside left & right A-pillars
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.06), darkMat);
    stalk.position.set(side * 0.92, 0.92, -0.6);
    group.add(stalk);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.09), bodyMat);
    cap.position.set(side * 1.04, 0.95, -0.6);
    group.add(cap);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.082), realMirrorMat);
    glass.position.set(side * 1.04, 0.95, -0.553);
    group.add(glass);
  });

  // =========================================================================
  // 2) SCULPTED ALCANTARA & CARBON-FIBER DASHBOARD (Low, Clean, Realistic!)
  // =========================================================================
  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 0.42), alcMat);
  dashLower.position.set(0, 0.74, -0.52);
  group.add(dashLower);

  const dashTop = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.055, 0.48), theme.extra === 'lmp' ? carbonMat : alcMat);
  dashTop.position.set(0, 0.865, -0.56);
  dashTop.rotation.x = 0.04;
  group.add(dashTop);

  // Thin crisp stitched accent piping along dashboard lip
  const piping = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.008, 0.01), accentMat);
  piping.position.set(0, 0.842, -0.312);
  group.add(piping);

  // Subtle recessed dark lower footwell/firewall
  const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 0.12), darkMat);
  firewall.position.set(0, 0.52, -0.78);
  group.add(firewall);

  // Flush-mounted Left, Center & Right Louvered Air Vents on the Dash Face
  [-0.6, -0.36, 0.36, 0.6].forEach((vx) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.052, 0.022), alloyMat);
    bezel.position.set(vx, 0.8, -0.315);
    group.add(bezel);
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.036, 0.026), darkMat);
    cavity.position.set(vx, 0.8, -0.313);
    group.add(cavity);
    [-0.009, 0.009].forEach((sy) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.004, 0.03), alloyMat);
      slat.position.set(vx, 0.8 + sy, -0.311);
      group.add(slat);
    });
  });

  // Passenger-side decorative carbon/accent plaque
  const passTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.014), carbonMat);
  passTrim.position.set(0.48, 0.725, -0.31);
  group.add(passTrim);

  // Sculpted Center Console sloping gently toward driver
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.96), carbonMat);
  consoleBase.position.set(0, 0.58, -0.1);
  group.add(consoleBase);
  const startBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.014, 18),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  startBtn.position.set(0.08, 0.688, -0.26);
  group.add(startBtn);
  const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.12, 12), alloyMat);
  shifter.position.set(0, 0.72, -0.18);
  group.add(shifter);
  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 16), accentMat);
  shiftKnob.position.set(0, 0.785, -0.18);
  group.add(shiftKnob);

  // Side Door Cards framing far left & right edges
  [-1, 1].forEach((s) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 1.3), alcMat);
    door.position.set(s * 0.9, 0.68, -0.12);
    group.add(door);
    const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 1.05), accentMat);
    doorLine.position.set(s * 0.835, 0.8, -0.12);
    group.add(doorLine);
  });

  // =========================================================================
  // 3) LIVE DIGITAL OLED INSTRUMENT CLUSTER (Cleanly Mounted Above Wheel!)
  // =========================================================================
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 640;
  gaugeCanvas.height = 200;
  const gCtx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  gaugeTex.anisotropy = 8;

  // Compact dark backing housing + thin leather brow lip
  const screenW = theme.extra === 'ev' ? 0.56 : 0.46;
  const screenH = 0.145;
  const clusterBack = new THREE.Mesh(new THREE.BoxGeometry(screenW + 0.036, screenH + 0.026, 0.032), darkMat);
  clusterBack.position.set(0, 0.985, -0.46);
  group.add(clusterBack);

  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenW, screenH),
    new THREE.MeshBasicMaterial({ map: gaugeTex, color: 0xe6eef5, toneMapped: true })
  );
  gaugeScreen.position.set(0, 0.985, -0.442);
  group.add(gaugeScreen);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(screenW + 0.056, 0.02, 0.11), alcMat);
  brow.position.set(0, 1.066, -0.47);
  group.add(brow);

  // =========================================================================
  // 4) REALISTIC SCULPTED 3D STEERING WHEEL (100% Visible & Unobstructed!)
  // =========================================================================
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.28, 16), darkMat);
  col.rotation.x = Math.PI / 2 - 0.12;
  col.position.set(0, 0.89, -0.32);
  group.add(col);

  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, 0.90, -0.18);
  wheelPivot.rotation.x = -0.08;
  group.add(wheelPivot);

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x171a22, roughness: 0.72, metalness: 0.22 });
  if (theme.wheelShape === 'yoke') {
    // Sleek F1/LMP/EV rectangular-yoke racing wheel!
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.028), carbonMat);
    topBar.position.y = 0.092;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.032, 0.028), carbonMat);
    botBar.position.y = -0.092;
    wheelPivot.add(topBar, botBar);
    [-0.135, 0.135].forEach((gx) => {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.18, 0.032), rimMat);
      grip.position.x = gx;
      wheelPivot.add(grip);
    });
  } else {
    // Classic sculpted 3D GT3/Supercar round wheel
    wheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.021, 24, 56), rimMat));
    // Colored 12-o'clock centering stripe
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.152, 0.0225, 14, 16, 0.22),
      accentMat
    );
    stripe.rotation.z = Math.PI * 0.5 - 0.11;
    wheelPivot.add(stripe);
  }

  // Brushed aluminum horizontal & bottom spokes + carbon airbag hub
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.272, 0.034, 0.018), alloyMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.135, 0.018), alloyMat);
  spokeV.position.y = -0.068;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 24), carbonMat);
  hub.rotation.x = Math.PI / 2;
  const badge = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 10, 20), accentMat);
  badge.position.z = 0.02;
  wheelPivot.add(spokeH, spokeV, hub, badge);

  // Anodized rotary drive-mode dials
  [-0.068, 0.068].forEach((mx, i) => {
    const d = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.022, 16),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0x0ea5e9 : 0xeab308, roughness: 0.3 })
    );
    d.rotation.x = Math.PI / 2;
    d.position.set(mx, -0.022, 0.018);
    wheelPivot.add(d);
  });

  // Paddle shifters tucked right behind wheel
  [-1, 1].forEach((s) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.095, 0.01), alloyMat);
    p.position.set(s * 0.09, 0.012, -0.028);
    wheelPivot.add(p);
  });

  // 9 crisp shift-light LEDs mounted along top of wheel
  const shiftLeds = [];
  const ledY = theme.wheelShape === 'yoke' ? 0.092 : 0.152;
  for (let i = 0; i < 9; i++) {
    const colHex = i < 4 ? 0x10b981 : i < 7 ? 0xf59e0b : 0xef4444;
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.009, 0.01),
      new THREE.MeshBasicMaterial({ color: colHex })
    );
    if (theme.wheelShape === 'yoke') {
      led.position.set((i - 4) * 0.02, ledY, 0.018);
    } else {
      const a = (i - 4) * 0.1;
      led.position.set(Math.sin(a) * ledY, Math.cos(a) * ledY, 0.022);
    }
    led.visible = false;
    wheelPivot.add(led);
    shiftLeds.push(led);
  }

  // =========================================================================
  // 5) EXACT-GEOMETRY A-PILLARS, WINDSHIELD HEADER & COMPACT REARVIEW MIRROR
  //    (Connects exact dash outer corners to high roof corners — wide open view!)
  // =========================================================================
  [-1, 1].forEach((s) => {
    const pBot = new THREE.Vector3(s * 0.84, 0.86, -0.72);
    const pTop = new THREE.Vector3(s * 0.72, 1.56, -0.14);
    group.add(makeStrut(pBot, pTop, 0.056, 0.068, darkMat));

    if (theme.extra === 'lmp') {
      // Optional motorsport roll-cage bar tucked neatly along far edge
      const cageTop = new THREE.Vector3(s * 0.66, 1.52, -0.12);
      const cageBot = new THREE.Vector3(s * 0.78, 0.88, -0.68);
      group.add(makeStrut(cageBot, cageTop, 0.026, 0.026, alloyMat));
    }
  });

  // Top windshield header frame (cleanly at very top border of screen!)
  const header = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.16), darkMat);
  header.position.set(0, 1.56, -0.14);
  group.add(header);

  // Sleek compact top-mounted rearview mirror
  const rvStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.07, 0.014), darkMat);
  rvStem.position.set(0, 1.50, -0.14);
  const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.048, 0.018), realMirrorMat);
  rvMirror.position.set(0, 1.455, -0.12);
  group.add(rvStem, rvMirror);

  // Live Digital Cluster Update Function
  let lastDraw = 0;
  function updateCockpit(state) {
    wheelPivot.rotation.z = (state.steer || 0) * 1.38;
    const active = Math.round((state.rpm || 0) * 9);
    shiftLeds.forEach((led, idx) => { led.visible = idx < active; });

    const now = performance.now();
    if (now - lastDraw < 40) return;
    lastDraw = now;

    const kmh = Math.round((state.speed || 0) * 3.6);
    const rpm = Math.max(0, Math.min(1, state.rpm || 0));
    const nitro = Math.max(0, Math.min(100, state.nitro || 0));

    gCtx.fillStyle = '#050810';
    gCtx.fillRect(0, 0, 640, 200);
    gCtx.strokeStyle = '#1e293b';
    gCtx.lineWidth = 4;
    gCtx.strokeRect(2, 2, 636, 196);

    // Segmented Motorsport Tachometer Bar
    const segs = 28;
    const filled = Math.round(rpm * segs);
    for (let i = 0; i < segs; i++) {
      gCtx.fillStyle = i < filled
        ? (i < 17 ? theme.hudAccent : i < 23 ? '#f59e0b' : '#ef4444')
        : '#131a29';
      gCtx.fillRect(24 + i * 21.2, 18, 16, 22);
    }

    // Digital Speed
    gCtx.fillStyle = '#f1f5f9';
    gCtx.font = 'italic 900 88px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillText(String(kmh), 320, 134);
    gCtx.fillStyle = '#64748b';
    gCtx.font = '800 18px sans-serif';
    gCtx.fillText('KM/H', 320, 162);

    // Car Badge & Surface (Left)
    gCtx.fillStyle = theme.hudAccent;
    gCtx.font = '800 20px sans-serif';
    gCtx.textAlign = 'left';
    gCtx.fillText(theme.name, 28, 86);
    gCtx.fillStyle = '#f59e0b';
    gCtx.font = '700 18px sans-serif';
    gCtx.fillText((state.surface || 'ASPHALT').toUpperCase(), 28, 118);
    if (state.drafting) {
      gCtx.fillStyle = '#10b981';
      gCtx.fillText('SLIPSTREAM +', 28, 146);
    }

    // Gear Indicator (Right)
    gCtx.fillStyle = theme.hudAccent;
    gCtx.fillRect(508, 60, 102, 92);
    gCtx.fillStyle = '#04101c';
    gCtx.font = '900 66px sans-serif';
    gCtx.textAlign = 'center';
    gCtx.fillText(String(state.gear ?? 'N'), 559, 128);

    // Nitro bar at bottom
    gCtx.fillStyle = '#131a29';
    gCtx.fillRect(24, 174, 592, 12);
    gCtx.fillStyle = state.boosting ? '#00ff99' : theme.hudAccent;
    gCtx.fillRect(24, 174, 592 * (nitro / 100), 12);

    gaugeTex.needsUpdate = true;
  }

  return { group, updateCockpit, wheelPivot, theme, mirrorMat: realMirrorMat };
}
