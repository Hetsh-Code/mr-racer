import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, maxCount = 220) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.pool = [];
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({
        mesh,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        grow: 1
      });
    }
  }

  emit(x, y, z, vx, vy, vz, color, size = 0.5, life = 0.45, grow = 2.0) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    p.mesh.visible = true;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(size);
    p.mesh.material.color.set(color);
    p.mesh.material.opacity = 0.78;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.grow = grow;
  }

  update(dt) {
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.pool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.multiplyScalar(1 + p.grow * dt);
      p.mesh.material.opacity = (1 - t) * 0.65;
    }
  }

  clear() {
    for (const p of this.pool) {
      p.life = 0;
      p.mesh.visible = false;
    }
  }
}
