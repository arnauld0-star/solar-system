import * as THREE from 'three';

export interface StarfieldController {
  readonly group: THREE.Group;
  update(elapsedSeconds: number): void;
  dispose(): void;
}

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkleAmplitude;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    float pulse = sin(uTime * 1.35 + aPhase) * 0.5 + sin(uTime * 0.65 + aPhase * 1.7) * 0.5;
    vTwinkle = 1.0 - uTwinkleAmplitude * 0.5 + uTwinkleAmplitude * 0.5 * pulse;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPosition.z, 1.0)), 1.0, 7.5);
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float dist = length(centered) * 2.0;
    if (dist > 1.0) {
      discard;
    }

    float core = exp(-dist * dist * 4.2);
    float halo = pow(1.0 - dist, 2.2) * 0.35;
    float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);

    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vDirection;

  float hash31(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3d(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise3d(p);
      p *= 2.07;
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec3 dir = normalize(vDirection);

    // Subtle inclined galactic plane
    float plane = 1.0 - smoothstep(0.0, 0.58, abs(dir.y * 0.85 + dir.x * 0.34 - dir.z * 0.22));
    float cloudA = fbm(dir * 2.6 + vec3(1.2, -0.7, 2.4));
    float cloudB = fbm(dir * 5.2 - vec3(2.1, 1.3, -1.8));
    float dust = smoothstep(0.38, 0.82, cloudA * 0.68 + cloudB * 0.32);

    vec3 deepSpace = vec3(0.0117, 0.0196, 0.0471); // #03050c
    vec3 coolIndigo = vec3(0.031, 0.055, 0.125);
    vec3 faintSlateViolet = vec3(0.055, 0.047, 0.118);

    vec3 nebulaTint = mix(coolIndigo, faintSlateViolet, cloudB);
    vec3 finalColor = deepSpace + nebulaTint * (plane * dust * 0.42 + dust * 0.09);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function disableRaycast(): void {
  // Intentionally empty: background stars and nebula never block planet selection.
}

function createStarLayer(
  count: number,
  minRadius: number,
  maxRadius: number,
  minSize: number,
  maxSize: number,
  twinkleAmplitude: number,
  seed: number,
  pixelRatio: number,
): { points: THREE.Points; geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const spectralBlue = new THREE.Color(0xb8d4ff);
  const spectralWhite = new THREE.Color(0xf2f6ff);
  const spectralWarm = new THREE.Color(0xfff0d6);
  const spectralAmber = new THREE.Color(0xffcfa0);
  const scratchColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const radial = Math.sqrt(Math.max(0, 1 - z * z));
    const distance = minRadius + rand() * (maxRadius - minRadius);

    positions[i * 3] = radial * Math.cos(phi) * distance;
    positions[i * 3 + 1] = z * distance;
    positions[i * 3 + 2] = radial * Math.sin(phi) * distance;

    const spectralRoll = rand();
    if (spectralRoll < 0.28) {
      scratchColor.copy(spectralBlue).lerp(spectralWhite, rand() * 0.45);
    } else if (spectralRoll < 0.72) {
      scratchColor.copy(spectralWhite);
    } else if (spectralRoll < 0.9) {
      scratchColor.copy(spectralWarm);
    } else {
      scratchColor.copy(spectralAmber);
    }

    const brightness = 0.55 + rand() * 0.45;
    colors[i * 3] = scratchColor.r * brightness;
    colors[i * 3 + 1] = scratchColor.g * brightness;
    colors[i * 3 + 2] = scratchColor.b * brightness;

    sizes[i] = minSize + Math.pow(rand(), 1.8) * (maxSize - minSize);
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uTwinkleAmplitude: { value: twinkleAmplitude },
    },
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.raycast = disableRaycast;

  return { points, geometry, material };
}

/**
 * Construit un arrière-plan spatial multi-couches (nébuleuse sombre et étoiles spectrales)
 * avec scintillement subtil et sans interception de raycasting.
 */
export function createStarfield(pixelRatio = 1): StarfieldController {
  const group = new THREE.Group();
  group.name = 'starfield-backdrop';

  const nebulaGeometry = new THREE.SphereGeometry(760, 48, 32);
  const nebulaMaterial = new THREE.ShaderMaterial({
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const nebulaMesh = new THREE.Mesh(nebulaGeometry, nebulaMaterial);
  nebulaMesh.frustumCulled = false;
  nebulaMesh.raycast = disableRaycast;
  group.add(nebulaMesh);

  const clampedPixelRatio = Math.min(2, Math.max(1, pixelRatio));
  const layers = [
    createStarLayer(2800, 480, 640, 1.1, 2.2, 0.08, 1301, clampedPixelRatio),
    createStarLayer(1350, 400, 520, 1.8, 3.2, 0.14, 2909, clampedPixelRatio),
    createStarLayer(420, 350, 450, 2.6, 4.4, 0.22, 4703, clampedPixelRatio),
  ];

  for (const layer of layers) {
    group.add(layer.points);
  }

  return {
    group,
    update(elapsedSeconds: number): void {
      for (const layer of layers) {
        const timeUniform = layer.material.uniforms.uTime;
        if (timeUniform) {
          timeUniform.value = elapsedSeconds;
        }
      }
    },
    dispose(): void {
      nebulaGeometry.dispose();
      nebulaMaterial.dispose();
      for (const layer of layers) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
    },
  };
}
