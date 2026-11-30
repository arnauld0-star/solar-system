import * as THREE from 'three';

const SUN_CORONA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDirection;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vLocalDirection = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SUN_CORONA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDirection;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 normalDir = normalize(vWorldNormal);

    // Back-face radial falloff: 0 at outer corona shell, peaking right outside photosphere limb
    float backRim = clamp(-dot(normalDir, viewDir), 0.0, 1.0);
    float radial = clamp(backRim / 0.74, 0.0, 1.0);

    // Smooth animated coronal streamers in local 3D direction space
    float waveA = sin(vLocalDirection.x * 9.0 + vLocalDirection.y * 7.0 + uTime * 0.75);
    float waveB = cos(vLocalDirection.y * 13.0 - vLocalDirection.z * 11.0 - uTime * 0.55);
    float waveC = sin(vLocalDirection.z * 17.0 + vLocalDirection.x * 12.0 + uTime * 0.95);
    float streamers = 0.5 + 0.5 * (waveA * 0.45 + waveB * 0.35 + waveC * 0.20);

    float intensity = pow(radial, 2.35) * (0.76 + 0.28 * streamers);

    vec3 outerColor = vec3(1.0, 0.38, 0.08);
    vec3 innerColor = vec3(1.0, 0.84, 0.46);
    vec3 finalColor = mix(outerColor, innerColor, pow(radial, 1.4));

    gl_FragColor = vec4(finalColor * intensity * 1.15, intensity);
  }
`;

const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunPosition;
  uniform float uIntensity;
  uniform float uPower;

  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 normalDir = normalize(vWorldNormal);

    // Rendered on a BackSide shell slightly larger than the planet (r ~ 1.11 * R)
    // so alpha drops smoothly to 0 at the outer silhouette with no hard edge.
    float backRim = clamp(-dot(normalDir, viewDir), 0.0, 1.0);
    float fresnel = pow(clamp(backRim / 0.435, 0.0, 1.0), uPower);

    vec3 toSun = normalize(uSunPosition - vWorldPosition);
    float sunFacing = smoothstep(-0.32, 0.55, dot(normalDir, toSun));
    float dayNightGain = mix(0.14, 1.0, sunFacing);

    float alpha = clamp(fresnel * dayNightGain * uIntensity, 0.0, 1.0);
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

/**
 * Crée le matériau GLSL additif de couronne solaire animée.
 */
export function createSunCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: SUN_CORONA_VERTEX_SHADER,
    fragmentShader: SUN_CORONA_FRAGMENT_SHADER,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Met à jour le temps d'animation du shader de couronne solaire.
 */
export function updateSunCoronaMaterial(
  material: THREE.ShaderMaterial,
  elapsedSeconds: number,
): void {
  const timeUniform = material.uniforms.uTime;
  if (timeUniform) {
    timeUniform.value = elapsedSeconds;
  }
}

/**
 * Crée un matériau GLSL Fresnel pour le halo atmosphérique d'une planète.
 */
export function createAtmosphereMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
      uIntensity: { value: 0.92 },
      uPower: { value: 2.8 },
    },
    vertexShader: ATMOSPHERE_VERTEX_SHADER,
    fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
