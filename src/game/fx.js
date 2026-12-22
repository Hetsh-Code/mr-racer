import * as THREE from 'three';

// Pooled Tire Skid Marks left on the asphalt during drifts & hard braking
export class SkidMarkSystem {
  constructor(scene, maxMarks = 420) {
    this.maxMarks = maxMarks;
    this.marks = [];
    this.cursor = 0;

    const geo = new THREE.PlaneGeometry(0.38, 1.35);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < maxMarks; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x0a0c10,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.marks.push({ mesh, age: 0 });
    }
  }

  addMark(x, y, z, heading, color = 0x0a0c10, opacity = 0.55) {
    const m = this.marks[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxMarks;
    m.mesh.visible = true;
    m.mesh.position.set(x, y + 0.05, z);
    m.mesh.rotation.y = heading;
    m.mesh.material.color.setHex(color);
    m.mesh.material.opacity = opacity;
    m.age = 0;
  }

  update(dt) {
    for (let i = 0; i < this.maxMarks; i++) {
      const m = this.marks[i];
      if (!m.mesh.visible) continue;
      m.age += dt;
      if (m.age > 9) {
        m.mesh.material.opacity = Math.max(0, m.mesh.material.opacity - dt * 0.25);
        if (m.mesh.material.opacity <= 0.01) m.mesh.visible = false;
      }
    }
  }

  clear() {
    this.marks.forEach((m) => {
      m.mesh.visible = false;
      m.mesh.material.opacity = 0;
    });
  }
}

// Biome-matched ambient weather / atmosphere motes (snow, lava embers, neon streaks, dust)
export class WeatherSystem {
  constructor(scene, count = 260) {
    this.scene = scene;
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * 110;
      this.positions[i * 3 + 1] = Math.random() * 28;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
      this.speeds[i] = 2 + Math.random() * 5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.45,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.mode = 'none';
  }

  setBiome(biomeId) {
    if (biomeId === 'snow') {
      this.mode = 'snow';
      this.mat.color.setHex(0xf0f9ff);
      this.mat.size = 0.55;
      this.mat.opacity = 0.85;
    } else if (biomeId === 'volcano') {
      this.mode = 'ember';
      this.mat.color.setHex(0xff5500);
      this.mat.size = 0.5;
      this.mat.opacity = 0.9;
    } else if (biomeId === 'cyber') {
      this.mode = 'neon';
      this.mat.color.setHex(0x00e5ff);
      this.mat.size = 0.42;
      this.mat.opacity = 0.65;
    } else if (biomeId === 'desert') {
      this.mode = 'dust';
      this.mat.color.setHex(0xf4c892);
      this.mat.size = 0.45;
      this.mat.opacity = 0.45;
    } else {
      this.mode = 'none';
      this.mat.opacity = 0.0;
    }
  }

  update(dt, px, py, pz) {
    if (this.mode === 'none') return;
    this.points.position.set(px, py, pz);
    const pos = this.points.geometry.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      if (this.mode === 'ember') {
        pos[idx + 1] += this.speeds[i] * dt;
        if (pos[idx + 1] > 28) pos[idx + 1] = 0;
      } else {
        pos[idx + 1] -= (this.mode === 'snow' ? this.speeds[i] * 1.4 : this.speeds[i] * 0.6) * dt;
        if (pos[idx + 1] < 0) pos[idx + 1] = 28;
      }
      pos[idx] += Math.sin(performance.now() * 0.001 + i) * dt * 1.5;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
