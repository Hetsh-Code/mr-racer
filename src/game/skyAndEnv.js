import * as THREE from 'three';

const SKY_PRESETS = {
  coast: { top: '#112554', mid: '#3b5d94', horizon: '#ff9a68', sun: '#ffe3b3', sunDir: [0.45, 0.24, -0.86], stars: 0.25 },
  alpine: { top: '#1d56a0', mid: '#5ea0dc', horizon: '#d9eeff', sun: '#fff8e1', sunDir: [0.55, 0.55, 0.62], stars: 0.0 },
  snow: { top: '#5a8ab8', mid: '#a8cbe8', horizon: '#f0f7ff', sun: '#ffffff', sunDir: [0.4, 0.42, -0.8], stars: 0.0 },
  cyber: { top: '#02040c', mid: '#09102c', horizon: '#2a124a', sun: '#00e5ff', sunDir: [-0.3, 0.14, -0.94], stars: 1.0 },
  desert: { top: '#6d4c6e', mid: '#d17b4e', horizon: '#ffd08f', sun: '#fff0c4', sunDir: [0.6, 0.28, -0.74], stars: 0.0 },
  volcano: { top: '#12080a', mid: '#3d1512', horizon: '#c93a12', sun: '#ff7b33', sunDir: [0.3, 0.2, -0.93], stars: 0.35 },
  industrial: { top: '#2c3d52', mid: '#63788f', horizon: '#d6c6b2', sun: '#ffecc9', sunDir: [0.5, 0.36, 0.78], stars: 0.0 },
  jungle: { top: '#15505e', mid: '#3c8f83', horizon: '#c6efd6', sun: '#fff5cf', sunDir: [0.45, 0.52, -0.72], stars: 0.0 },
  openworld: { top: '#1a4f96', mid: '#4e91d4', horizon: '#cfe8ff', sun: '#fff5d6', sunDir: [0.52, 0.48, 0.7], stars: 0.0 }
};

export function createSkyDome(biomeId = 'openworld') {
  const p = SKY_PRESETS[biomeId] || SKY_PRESETS.openworld;
  const sunVec = new THREE.Vector3(...p.sunDir).normalize();

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(p.top) },
      uMidColor: { value: new THREE.Color(p.mid) },
      uHorizonColor: { value: new THREE.Color(p.horizon) },
      uSunColor: { value: new THREE.Color(p.sun) },
      uSunDir: { value: sunVec },
      uStars: { value: p.stars },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

        // Atmospheric sun disc & halo corona
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 8.0) * 0.36;
        col += uSunColor * pow(sunAmt, 160.0) * 1.45;
        col += vec3(1.0) * smoothstep(0.9985, 0.9996, sunAmt) * 2.2;

        // Soft drifting clouds
        if (dir.y > 0.04) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.65;
          uv += vec2(uTime * 0.006, uTime * 0.0025);
          float n = noise(uv) * 0.6 + noise(uv * 2.3) * 0.3 + noise(uv * 4.7) * 0.1;
          float cloudMask = smoothstep(0.54, 0.78, n) * smoothstep(0.04, 0.22, dir.y);
          vec3 cloudCol = mix(uHorizonColor, vec3(1.0), 0.72);
          col = mix(col, cloudCol, cloudMask * (1.0 - uStars * 0.65) * 0.55);
        }

        // Twinkling stars for night/cyber/volcano skies
        if (uStars > 0.01 && dir.y > 0.06) {
          vec2 starUV = floor(dir.xz / (dir.y + 0.25) * 180.0);
          float s = hash(starUV);
          if (s > 0.9965) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + s * 600.0);
            col += vec3(0.9, 0.95, 1.0) * uStars * twinkle * smoothstep(0.06, 0.3, dir.y) * 1.25;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(12500, 32, 24), mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time, centerX, centerZ) {
      mat.uniforms.uTime.value = time;
      mesh.position.set(centerX, 0, centerZ);
    }
  };
}

// Generates a crisp procedural PMREM reflection map so clearcoat & metallic car paint gleams!
export function createEnvMap(renderer, biomeId = 'showroom') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const tempScene = new THREE.Scene();

  if (biomeId === 'showroom') {
    tempScene.background = new THREE.Color(0x0a1020);
    // Overhead softbox lightbars for unmistakable glossy supercar studio reflections
    const barMatW = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const barMatC = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const barMatP = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
    [[-4, 6, 0], [0, 7, 0], [4, 6, 0]].forEach(([x, y, z]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 16), barMatW);
      bar.position.set(x, y, z);
      tempScene.add(bar);
    });
    const stripC = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 14), barMatC);
    stripC.position.set(-8, 2.5, 0);
    tempScene.add(stripC);
    const stripP = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 14), barMatP);
    stripP.position.set(8, 2.5, 0);
    tempScene.add(stripP);
  } else {
    const p = SKY_PRESETS[biomeId] || SKY_PRESETS.openworld;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 16),
      new THREE.MeshBasicMaterial({ color: p.mid, side: THREE.BackSide })
    );
    tempScene.add(sky);

    // Bright horizon ring for crisp side-body reflections
    const horizon = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 4.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: p.horizon, side: THREE.BackSide })
    );
    horizon.position.y = 0.2;
    tempScene.add(horizon);

    // Sun specular disc
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: p.sun })
    );
    const sd = new THREE.Vector3(...p.sunDir).normalize().multiplyScalar(14);
    sunDisc.position.copy(sd);
    tempScene.add(sunDisc);

    // Ground bounce hemisphere
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(18, 24),
      new THREE.MeshBasicMaterial({ color: biomeId === 'snow' ? 0xdbeafe : 0x1a202c })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    tempScene.add(ground);
  }

  const rt = pmrem.fromScene(tempScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}
