import * as THREE from 'three';

// REAL SEE-THROUGH GLASS SKYSCRAPER with visible interior floor slabs, structural columns,
// warm ceiling light strips, office furniture silhouettes & rooftop penthouse!
export function createSeeThroughSkyscraper(w, h, d, accentHex = '#00e5ff') {
  const g = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: 0.78, roughness: 0.28 });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x262f3e, roughness: 0.72, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x5ea8d8,
    transparent: true,
    opacity: 0.28, // Truly see-through tinted curtain glass!
    metalness: 0.22,
    roughness: 0.06,
    clearcoat: 1.0,
    reflectivity: 0.95,
    depthWrite: false
  });
  const warmFloorMat = new THREE.MeshBasicMaterial({ color: 0xffd79e, transparent: true, opacity: 0.78 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.8 });

  // Outer structural steel corner columns
  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 2.2), frameMat);
      col.position.set(sx * (w * 0.5 - 1.1), h * 0.5, sz * (d * 0.5 - 1.1));
      g.add(col);
    });
  });

  // Interior central concrete elevator core (visible right through the glass walls!)
  const core = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, h - 2, d * 0.28), slabMat);
  core.position.set(0, h * 0.5, 0);
  g.add(core);

  // Actual floor slabs + warm glowing office ceiling strips + interior office desks!
  const floorStep = Math.max(9.5, h / Math.min(10, Math.max(4, Math.floor(h / 9.5))));
  for (let y = floorStep; y < h - 1; y += floorStep) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w - 1.0, 0.9, d - 1.0), slabMat);
    slab.position.set(0, y, 0);
    g.add(slab);

    // Warm lit interior ceiling band on ~65% of floors
    if (Math.sin(y * 1.3 + w) > -0.3) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.28, d * 0.76), warmFloorMat);
      light.position.set(0, y - 0.8, 0);
      g.add(light);
    }

    // Minimal interior office blocks/desks visible through the windows
    const desk = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, 1.4, d * 0.16), deskMat);
    desk.position.set(w * 0.28, y + 1.15, d * 0.25);
    g.add(desk);
  }

  // Real transparent reflective glass curtain-wall shell wrapping the interior!
  const glassShell = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, h - 0.6, d - 0.4), glassMat);
  glassShell.position.set(0, h * 0.5, 0);
  g.add(glassShell);

  // Architectural roof cornice, accent LED band & mechanical penthouse
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 2.0, d + 1.2), frameMat);
  roofCap.position.set(0, h + 0.5, 0);
  g.add(roofCap);
  const accentStrip = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.4, 0.55, d + 1.4),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  accentStrip.position.set(0, h + 1.2, 0);
  g.add(accentStrip);
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 7, d * 0.45), slabMat);
  penthouse.position.set(0, h + 4.5, 0);
  g.add(penthouse);

  return g;
}
