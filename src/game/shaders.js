import * as THREE from 'three';

// Animated Photorealistic Ocean / Lava Shader matching Photo #3:
// Deep sapphire-navy water -> Luminous subsurface turquoise wave bodies -> Lacy white breaking foam crests!
export function createWaterShaderMaterial(options = {}) {
  const isLava = !!options.isLava;
  const baseColor = new THREE.Color(options.color || (isLava ? 0xb91c08 : 0x057a8a)); // Vivid turquoise body!
  const deepColor = new THREE.Color(options.deepColor || (isLava ? 0x240602 : 0x04233d)); // Deep ocean navy
  const highlightColor = new THREE.Color(options.highlightColor || (isLava ? 0xffb300 : 0x22d3ee)); // Subsurface cyan glow
  const sunDir = new THREE.Vector3(...(options.sunDir || [0.45, 0.35, -0.82])).normalize();

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: baseColor },
      uDeepColor: { value: deepColor },
      uHighlight: { value: highlightColor },
      uSunDir: { value: sunDir },
      uIsLava: { value: isLava ? 1.0 : 0.0 }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uIsLava;
      varying vec3 vWorldPos;
      varying float vWave;
      varying float vCrest;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float speed = uIsLava > 0.5 ? 0.5 : 1.7;
        float swell1 = sin(wp.x * 0.02 + uTime * speed) * cos(wp.z * 0.018 + uTime * speed * 0.75);
        float swell2 = sin(wp.x * 0.055 - uTime * speed * 1.15 + wp.z * 0.042) * 0.48;
        float chop = cos(wp.x * 0.13 + wp.z * 0.11 + uTime * speed * 1.9) * 0.18;
        vWave = swell1 + swell2 + chop;
        vCrest = smoothstep(0.62, 1.32, vWave);
        wp.y += vWave * (uIsLava > 0.5 ? 0.3 : 1.05);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uDeepColor;
      uniform vec3 uHighlight;
      uniform vec3 uSunDir;
      uniform float uIsLava;
      varying vec3 vWorldPos;
      varying float vWave;
      varying float vCrest;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Layered animated wave normals
        vec2 uv = vWorldPos.xz;
        float nx = cos(uv.x * 0.048 + uTime * 1.7) * 0.22 + sin(uv.y * 0.11 - uTime * 2.3) * 0.1;
        float nz = sin(uv.y * 0.044 + uTime * 1.4) * 0.22 + cos(uv.x * 0.095 + uTime * 2.0) * 0.1;
        vec3 normal = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.8);

        if (uIsLava > 0.5) {
          float crack = vnoise(uv * 0.05 + uTime * 0.15) * 0.65 + vnoise(uv * 0.14 - uTime * 0.22) * 0.35;
          float glow = smoothstep(0.42, 0.8, crack);
          vec3 col = mix(uDeepColor, uHighlight, glow);
          col += uBaseColor * 0.55;
          gl_FragColor = vec4(col, 1.0);
          return;
        }

        // Deep ocean navy troughs -> Vivid luminous turquoise-cyan wave bodies!
        float depthMix = clamp(vWave * 0.42 + 0.5, 0.0, 1.0);
        vec3 col = mix(uDeepColor, uBaseColor, depthMix);
        // Subsurface sunlit cyan scattering right behind crests!
        col = mix(col, uHighlight, vCrest * 0.72 * (1.0 - fresnel * 0.5));

        // Sky reflection tint on oblique angles
        vec3 skyRefl = vec3(0.55, 0.78, 0.96);
        col = mix(col, skyRefl, fresnel * 0.46);

        // Crisp lacy white seafoam web along breaking crests!
        float foamTex = vnoise(uv * 0.18 + vec2(uTime * 0.8, -uTime * 0.5)) * 0.6
                      + vnoise(uv * 0.45 - vec2(uTime * 0.6, uTime * 0.9)) * 0.4;
        float foamLine = smoothstep(0.42, 0.74, vCrest * 0.95 + foamTex * 0.42 - 0.18);
        col = mix(col, vec3(0.95, 0.98, 1.0), foamLine * 0.88);

        // Bright sun specular sparkle glints
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 180.0);
        col += vec3(1.0, 0.98, 0.92) * spec * 1.95;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// High-detail procedural asphalt roughness/metallic look + sponsor banner canvas texture
export function getSponsorBannerTexture(text = 'MR. RACER GP', bg = '#0f172a', accent = '#00e5ff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getChevronSignTexture(color = '#ffb703') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 22;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(32, 18);
  ctx.lineTo(94, 64);
  ctx.lineTo(32, 110);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getRunwayTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#242933';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const v = 22 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(24, 0, 14, 512);
  ctx.fillRect(474, 0, 14, 512);
  for (let y = 24; y < 512; y += 128) ctx.fillRect(246, y, 20, 76);
  // Touchdown bars
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  [90, 124, 388, 422].forEach((x) => ctx.fillRect(x, 180, 18, 150));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 16);
  tex.anisotropy = 12;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
