import * as THREE from 'three';
import type { RingSpec, TexturePreset } from '../types/solar';

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface NoiseTables {
  perm: Uint8Array;
  values: Float32Array;
}

interface CraterSpec {
  cx: number;
  cy: number;
  cz: number;
  cosRadius: number;
  invSpan: number;
  depth: number;
}

const PRESET_DIMENSIONS: Record<TexturePreset, { width: number; height: number }> = {
  sun: { width: 640, height: 320 },
  mercury: { width: 512, height: 256 },
  venus: { width: 512, height: 256 },
  earth: { width: 640, height: 320 },
  moon: { width: 384, height: 192 },
  mars: { width: 512, height: 256 },
  jupiter: { width: 640, height: 320 },
  saturn: { width: 512, height: 256 },
  uranus: { width: 384, height: 192 },
  neptune: { width: 512, height: 256 },
};

const PRESET_SEEDS: Record<TexturePreset, number> = {
  sun: 1019,
  mercury: 2027,
  venus: 3037,
  earth: 4049,
  moon: 5051,
  mars: 6067,
  jupiter: 7079,
  saturn: 8087,
  uranus: 9091,
  neptune: 10103,
};

function clamp01(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

function clampByte(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return Math.round(value);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp01(t);
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

function rgb(r: number, g: number, b: number): RGB {
  return { r, g, b };
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoiseTables(seed: number): NoiseTables {
  const rand = createMulberry32(seed);
  const base = new Uint8Array(256);
  const values = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    base[i] = i;
    values[i] = rand();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = base[i];
    base[i] = base[j];
    base[j] = tmp;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = base[i & 255];
  }
  return { perm, values };
}

function latticeValue(
  ix: number,
  iy: number,
  iz: number,
  tables: NoiseTables,
): number {
  const { perm, values } = tables;
  const x = ix & 255;
  const y = iy & 255;
  const z = iz & 255;
  const idx = perm[(perm[(perm[x] + y) & 255] + z) & 255];
  return values[idx];
}

function noise3(x: number, y: number, z: number, tables: NoiseTables): number {
  const fx = Math.floor(x);
  const fy = Math.floor(y);
  const fz = Math.floor(z);

  const tx = x - fx;
  const ty = y - fy;
  const tz = z - fz;

  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);
  const uz = tz * tz * (3 - 2 * tz);

  const c000 = latticeValue(fx, fy, fz, tables);
  const c100 = latticeValue(fx + 1, fy, fz, tables);
  const c010 = latticeValue(fx, fy + 1, fz, tables);
  const c110 = latticeValue(fx + 1, fy + 1, fz, tables);
  const c001 = latticeValue(fx, fy, fz + 1, tables);
  const c101 = latticeValue(fx + 1, fy, fz + 1, tables);
  const c011 = latticeValue(fx, fy + 1, fz + 1, tables);
  const c111 = latticeValue(fx + 1, fy + 1, fz + 1, tables);

  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;

  const y0 = x00 + (x10 - x00) * uy;
  const y1 = x01 + (x11 - x01) * uy;

  return y0 + (y1 - y0) * uz;
}

function fbm3(
  x: number,
  y: number,
  z: number,
  octaves: number,
  tables: NoiseTables,
): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise3(x * frequency, y * frequency, z * frequency, tables);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.04;
  }

  return sum / norm;
}

function buildCraters(seed: number, count: number, maxAngle: number): CraterSpec[] {
  const rand = createMulberry32(seed);
  const craters: CraterSpec[] = [];

  for (let i = 0; i < count; i++) {
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = Math.sqrt(Math.max(0, 1 - z * z));
    const cx = r * Math.cos(phi);
    const cy = z;
    const cz = r * Math.sin(phi);

    const radius = lerp(maxAngle * 0.25, maxAngle, Math.pow(rand(), 1.6));
    const cosRadius = Math.cos(radius);
    const invSpan = 1 / Math.max(1e-5, 1 - cosRadius);
    const depth = lerp(0.35, 0.85, rand());

    craters.push({ cx, cy, cz, cosRadius, invSpan, depth });
  }

  return craters;
}

function sampleCraterRelief(
  nx: number,
  ny: number,
  nz: number,
  craters: readonly CraterSpec[],
): number {
  let relief = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dot = nx * c.cx + ny * c.cy + nz * c.cz;
    if (dot <= c.cosRadius) {
      continue;
    }
    // Normalized radial coordinate from crater center (0) to outer rim (1)
    const radial = Math.sqrt(clamp01(1 - (dot - c.cosRadius) * c.invSpan));
    if (radial < 0.76) {
      const bowl = 1 - (radial / 0.76) * (radial / 0.76);
      relief -= bowl * c.depth * 0.52;
    } else {
      const rimT = (radial - 0.76) / 0.24;
      const rim = Math.sin(rimT * Math.PI);
      relief += rim * c.depth * 0.42;
    }
  }
  return relief;
}

function sampleSunPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
): RGB {
  const warp = fbm3(nx * 2.8, ny * 2.8, nz * 2.8, 4, tables);
  const granules = fbm3(
    nx * 9.5 + warp * 1.4,
    ny * 9.5 + warp * 1.4,
    nz * 9.5 + warp * 1.4,
    4,
    tables,
  );
  const fine = noise3(nx * 24, ny * 24, nz * 24, tables);
  const spotField = fbm3(nx * 3.6 + 7.1, ny * 3.6 - 2.4, nz * 3.6 + 1.9, 3, tables);

  const heat = clamp01(granules * 0.72 + fine * 0.28);
  const deepAmber = rgb(206, 76, 16);
  const brightOrange = rgb(252, 148, 34);
  const gold = rgb(255, 214, 96);
  const hotCore = rgb(255, 246, 188);

  let color =
    heat < 0.45
      ? lerpRgb(deepAmber, brightOrange, heat / 0.45)
      : heat < 0.8
        ? lerpRgb(brightOrange, gold, (heat - 0.45) / 0.35)
        : lerpRgb(gold, hotCore, (heat - 0.8) / 0.2);

  if (spotField < 0.31 && Math.abs(ny) < 0.65) {
    const spotStrength = smoothstep(0.31, 0.21, spotField);
    color = lerpRgb(color, rgb(118, 34, 8), spotStrength * 0.78);
  }

  return color;
}

function sampleMercuryPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
  craters: readonly CraterSpec[],
): RGB {
  const baseNoise = fbm3(nx * 4.2, ny * 4.2, nz * 4.2, 4, tables);
  const micro = fbm3(nx * 14, ny * 14, nz * 14, 3, tables);
  const relief = sampleCraterRelief(nx, ny, nz, craters);

  const tone = clamp01(baseNoise * 0.6 + micro * 0.28 + relief * 0.48 + 0.12);
  const darkBasalt = rgb(72, 70, 68);
  const midSlate = rgb(124, 120, 115);
  const brightEjecta = rgb(184, 178, 168);

  return tone < 0.52
    ? lerpRgb(darkBasalt, midSlate, tone / 0.52)
    : lerpRgb(midSlate, brightEjecta, (tone - 0.52) / 0.48);
}

function sampleVenusPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
): RGB {
  const swirl = fbm3(nx * 3.1, ny * 5.2, nz * 3.1, 4, tables);
  const chevron = Math.sin(ny * 10.5 + swirl * 3.8 + Math.atan2(nz, nx) * 0.4);
  const cloudFine = fbm3(nx * 7.5 + swirl, ny * 12, nz * 7.5 - swirl, 3, tables);

  const t = clamp01(0.45 + chevron * 0.22 + (cloudFine - 0.5) * 0.55);
  const deepOchre = rgb(184, 134, 72);
  const goldenSulfur = rgb(224, 184, 118);
  const paleCream = rgb(244, 222, 172);

  return t < 0.5
    ? lerpRgb(deepOchre, goldenSulfur, t * 2)
    : lerpRgb(goldenSulfur, paleCream, (t - 0.5) * 2);
}

function sampleEarthPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
): RGB {
  const warpX = fbm3(nx * 2.2 + 3.1, ny * 2.2, nz * 2.2 - 1.4, 3, tables);
  const warpZ = fbm3(nx * 2.2 - 2.7, ny * 2.2 + 1.8, nz * 2.2 + 4.3, 3, tables);

  const continent = fbm3(
    nx * 2.6 + warpX * 0.72,
    ny * 2.6 + warpZ * 0.45,
    nz * 2.6 - warpX * 0.58,
    5,
    tables,
  );
  const detail = fbm3(nx * 9.5, ny * 9.5, nz * 9.5, 3, tables);
  const moisture = fbm3(nx * 4.4 - 6.2, ny * 4.4 + 2.3, nz * 4.4 + 3.9, 3, tables);

  const seaLevel = 0.51;
  let surface: RGB;

  if (continent < seaLevel) {
    const depth = smoothstep(0.28, seaLevel, continent);
    const abyss = rgb(10, 38, 86);
    const midOcean = rgb(18, 72, 134);
    const shelf = rgb(36, 128, 168);
    surface =
      depth < 0.72
        ? lerpRgb(abyss, midOcean, depth / 0.72)
        : lerpRgb(midOcean, shelf, (depth - 0.72) / 0.28);
  } else {
    const elevation = clamp01((continent - seaLevel) / 0.32 + (detail - 0.5) * 0.25);
    const aridFactor = clamp01(
      (1 - Math.abs(Math.abs(ny) - 0.36) * 2.4) * smoothstep(0.42, 0.72, moisture),
    );
    const forest = rgb(44, 108, 58);
    const grassland = rgb(82, 136, 66);
    const desert = rgb(188, 158, 98);
    const highland = rgb(126, 118, 104);
    const snowPeak = rgb(232, 240, 246);

    const biome = lerpRgb(lerpRgb(forest, grassland, detail), desert, aridFactor * 0.85);
    surface =
      elevation < 0.65
        ? lerpRgb(biome, highland, smoothstep(0.35, 0.65, elevation))
        : lerpRgb(highland, snowPeak, smoothstep(0.65, 0.92, elevation));
  }

  // Polar ice caps modulated by coastline noise
  const polarEdge = 0.81 + (detail - 0.5) * 0.12;
  const iceMask = smoothstep(polarEdge, polarEdge + 0.08, Math.abs(ny));
  if (iceMask > 0) {
    surface = lerpRgb(surface, rgb(236, 244, 250), iceMask);
  }

  // Swirling atmospheric cloud bands
  const cloudSwirl = fbm3(
    nx * 4.5 + warpZ * 0.85,
    ny * 6.0 + warpX * 0.4,
    nz * 4.5 - warpX * 0.85,
    4,
    tables,
  );
  const cloudAlpha = smoothstep(0.55, 0.76, cloudSwirl) * 0.78;
  if (cloudAlpha > 0) {
    surface = lerpRgb(surface, rgb(246, 250, 255), cloudAlpha);
  }

  return surface;
}

function sampleMoonPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
  craters: readonly CraterSpec[],
): RGB {
  const maria = fbm3(nx * 2.4 + 1.2, ny * 2.4 - 0.8, nz * 2.4 + 2.5, 4, tables);
  const regolith = fbm3(nx * 11, ny * 11, nz * 11, 3, tables);
  const relief = sampleCraterRelief(nx, ny, nz, craters);

  const mareMask = smoothstep(0.48, 0.34, maria);
  const highland = lerpRgb(rgb(162, 160, 154), rgb(214, 212, 204), regolith);
  const mare = lerpRgb(rgb(82, 84, 90), rgb(118, 118, 122), regolith);
  const base = lerpRgb(highland, mare, mareMask);

  const shade = clamp01(0.5 + relief * 0.75);
  return shade < 0.5
    ? lerpRgb(rgb(54, 54, 58), base, shade * 2)
    : lerpRgb(base, rgb(236, 235, 230), (shade - 0.5) * 2);
}

function sampleMarsPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
  craters: readonly CraterSpec[],
): RGB {
  const terrain = fbm3(nx * 3.2, ny * 3.2, nz * 3.2, 4, tables);
  const dust = fbm3(nx * 10, ny * 10, nz * 10, 3, tables);
  const relief = sampleCraterRelief(nx, ny, nz, craters);

  const basalt = rgb(98, 44, 28);
  const ironOxide = rgb(186, 78, 42);
  const ochreDust = rgb(222, 124, 72);

  const t = clamp01(terrain * 0.68 + dust * 0.25 + relief * 0.32);
  let color =
    t < 0.42
      ? lerpRgb(basalt, ironOxide, t / 0.42)
      : lerpRgb(ironOxide, ochreDust, (t - 0.42) / 0.58);

  const polarCap = smoothstep(0.86 + (dust - 0.5) * 0.06, 0.93, Math.abs(ny));
  if (polarCap > 0) {
    color = lerpRgb(color, rgb(238, 240, 244), polarCap);
  }

  return color;
}

function sampleJupiterPixel(
  nx: number,
  ny: number,
  nz: number,
  theta: number,
  tables: NoiseTables,
): RGB {
  const eddy = fbm3(nx * 4.5, ny * 7.5, nz * 4.5, 4, tables);
  const fineShear = fbm3(nx * 11 + eddy * 0.9, ny * 18, nz * 11 - eddy * 0.9, 3, tables);
  const bandCoord = ny * 11.5 + (eddy - 0.5) * 1.45 + (fineShear - 0.5) * 0.45;

  const waveA = Math.sin(bandCoord * Math.PI);
  const waveB = Math.cos(bandCoord * Math.PI * 2.1 + eddy * 2.0);
  const zoneMix = clamp01(0.5 + waveA * 0.36 + waveB * 0.14);

  const creamZone = rgb(232, 216, 190);
  const warmTaupe = rgb(202, 152, 108);
  const rustBelt = rgb(168, 96, 54);
  const deepUmber = rgb(122, 72, 46);

  let color =
    zoneMix < 0.3
      ? lerpRgb(deepUmber, rustBelt, zoneMix / 0.3)
      : zoneMix < 0.65
        ? lerpRgb(rustBelt, warmTaupe, (zoneMix - 0.3) / 0.35)
        : lerpRgb(warmTaupe, creamZone, (zoneMix - 0.65) / 0.35);

  // Subtle polar haze
  const polarHaze = smoothstep(0.68, 0.96, Math.abs(ny));
  color = lerpRgb(color, rgb(134, 128, 126), polarHaze * 0.65);

  // Great Red Spot in the southern tropical belt
  const spotLat = -0.37;
  const spotLon = 1.95;
  const lat = Math.asin(clamp01((ny + 1) * 0.5) * 2 - 1);
  const dLat = lat - spotLat;
  const dLon = Math.atan2(Math.sin(theta - spotLon), Math.cos(theta - spotLon));
  const ellipDist = Math.hypot(dLon / 0.25, dLat / 0.125);

  if (ellipDist < 1.32) {
    const angle = Math.atan2(dLat / 0.125, dLon / 0.25) + (1.32 - ellipDist) * 3.2;
    const swirlRing = 0.5 + 0.5 * Math.sin(ellipDist * 9 + angle * 2 + eddy * 2.2);
    const spotCore = lerpRgb(rgb(186, 62, 36), rgb(224, 106, 68), swirlRing);
    const collar = rgb(238, 222, 198);

    if (ellipDist > 0.92) {
      const collarMask =
        smoothstep(0.92, 1.06, ellipDist) * (1 - smoothstep(1.08, 1.32, ellipDist));
      color = lerpRgb(color, collar, collarMask * 0.72);
    } else {
      const spotMask = 1 - smoothstep(0.68, 0.95, ellipDist);
      color = lerpRgb(color, spotCore, spotMask * 0.92);
    }
  }

  return color;
}

function sampleSaturnPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
): RGB {
  const shear = fbm3(nx * 3.5, ny * 8.0, nz * 3.5, 3, tables);
  const band = Math.sin((ny * 14 + (shear - 0.5) * 0.55) * Math.PI);
  const fineBand = Math.cos(ny * 28 + shear * 2.2);

  const t = clamp01(0.5 + band * 0.34 + fineBand * 0.12);
  const mutedAmber = rgb(188, 154, 102);
  const warmSand = rgb(218, 192, 142);
  const paleChampagne = rgb(240, 224, 184);

  let color =
    t < 0.48
      ? lerpRgb(mutedAmber, warmSand, t / 0.48)
      : lerpRgb(warmSand, paleChampagne, (t - 0.48) / 0.52);

  const polarTint = smoothstep(0.74, 0.98, Math.abs(ny));
  color = lerpRgb(color, rgb(142, 148, 140), polarTint * 0.58);
  return color;
}

function sampleUranusPixel(
  nx: number,
  ny: number,
  nz: number,
  tables: NoiseTables,
): RGB {
  const haze = fbm3(nx * 3.0, ny * 6.0, nz * 3.0, 3, tables);
  const band = Math.sin((ny * 9 + (haze - 0.5) * 0.35) * Math.PI);
  const t = clamp01(0.5 + band * 0.25 + (haze - 0.5) * 0.25);

  const deepCyan = rgb(92, 186, 204);
  const iceAqua = rgb(138, 222, 232);
  const polarHood = rgb(184, 238, 244);

  const color = lerpRgb(deepCyan, iceAqua, t);
  const hoodMask = smoothstep(0.62, 0.96, Math.abs(ny));
  return lerpRgb(color, polarHood, hoodMask * 0.65);
}

function sampleNeptunePixel(
  nx: number,
  ny: number,
  nz: number,
  theta: number,
  tables: NoiseTables,
): RGB {
  const flow = fbm3(nx * 4.2, ny * 7.8, nz * 4.2, 4, tables);
  const band = Math.sin((ny * 10 + (flow - 0.5) * 0.8) * Math.PI);
  const t = clamp01(0.5 + band * 0.3 + (flow - 0.5) * 0.35);

  const deepCobalt = rgb(24, 58, 164);
  const royalAzure = rgb(48, 102, 218);
  const cirrus = rgb(132, 188, 255);

  let color = lerpRgb(deepCobalt, royalAzure, t);

  // High-altitude methane cirrus streaks
  const streakField = fbm3(nx * 3.5 + flow * 1.4, ny * 18, nz * 3.5 - flow * 1.4, 3, tables);
  const streakMask = smoothstep(0.64, 0.78, streakField);
  color = lerpRgb(color, cirrus, streakMask * 0.65);

  // Great Dark Spot homage
  const dLat = Math.asin(clamp01((ny + 1) * 0.5) * 2 - 1) + 0.34;
  const dLon = Math.atan2(Math.sin(theta - 2.3), Math.cos(theta - 2.3));
  const dist = Math.hypot(dLon / 0.2, dLat / 0.11);
  if (dist < 1.15) {
    const mask = 1 - smoothstep(0.55, 1.15, dist);
    color = lerpRgb(color, rgb(16, 36, 112), mask * 0.78);
  }

  return color;
}

function createCanvas2D(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  wrapS: THREE.Wrapping,
  wrapT: THREE.Wrapping,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

function parseHexColor(hex: string): RGB {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0] + clean[0], 16);
    const g = Number.parseInt(clean[1] + clean[1], 16);
    const b = Number.parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)
      ? rgb(200, 190, 170)
      : rgb(r, g, b);
  }
  if (clean.length >= 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)
      ? rgb(200, 190, 170)
      : rgb(r, g, b);
  }
  return rgb(200, 190, 170);
}

/**
 * Génère de manière déterministe et 100 % locale une texture équirectangulaire
 * sur canvas 2D pour l'astre correspondant au préréglage donné.
 */
export function createPlanetTexture(
  preset: TexturePreset,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const { width, height } = PRESET_DIMENSIONS[preset];
  const { canvas, ctx } = createCanvas2D(width, height);
  if (!ctx) {
    return configureTexture(
      canvas,
      THREE.RepeatWrapping,
      THREE.ClampToEdgeWrapping,
      maxAnisotropy,
    );
  }

  const tables = createNoiseTables(PRESET_SEEDS[preset]);
  const craters =
    preset === 'mercury'
      ? buildCraters(PRESET_SEEDS.mercury + 97, 52, 0.22)
      : preset === 'moon'
        ? buildCraters(PRESET_SEEDS.moon + 97, 46, 0.24)
        : preset === 'mars'
          ? buildCraters(PRESET_SEEDS.mars + 97, 22, 0.14)
          : [];

  const image = ctx.createImageData(width, height);
  const data = image.data;

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const ny = Math.cos(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * sinPhi;
      const nz = Math.sin(theta) * sinPhi;

      let pixel: RGB;
      switch (preset) {
        case 'sun':
          pixel = sampleSunPixel(nx, ny, nz, tables);
          break;
        case 'mercury':
          pixel = sampleMercuryPixel(nx, ny, nz, tables, craters);
          break;
        case 'venus':
          pixel = sampleVenusPixel(nx, ny, nz, tables);
          break;
        case 'earth':
          pixel = sampleEarthPixel(nx, ny, nz, tables);
          break;
        case 'moon':
          pixel = sampleMoonPixel(nx, ny, nz, tables, craters);
          break;
        case 'mars':
          pixel = sampleMarsPixel(nx, ny, nz, tables, craters);
          break;
        case 'jupiter':
          pixel = sampleJupiterPixel(nx, ny, nz, theta, tables);
          break;
        case 'saturn':
          pixel = sampleSaturnPixel(nx, ny, nz, tables);
          break;
        case 'uranus':
          pixel = sampleUranusPixel(nx, ny, nz, tables);
          break;
        case 'neptune':
          pixel = sampleNeptunePixel(nx, ny, nz, theta, tables);
          break;
      }

      const idx = (py * width + px) * 4;
      data[idx] = clampByte(pixel.r);
      data[idx + 1] = clampByte(pixel.g);
      data[idx + 2] = clampByte(pixel.b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  return configureTexture(
    canvas,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping,
    maxAnisotropy,
  );
}

/**
 * Génère une texture radiale sur canvas 2D avec bandes alpha concentriques
 * alignée sur les coordonnées UV planaires de `THREE.RingGeometry`.
 */
export function createRingTexture(
  ring: Pick<RingSpec, 'palette' | 'innerRadiusRatio' | 'outerRadiusRatio'>,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 512;
  const half = size / 2;
  const { canvas, ctx } = createCanvas2D(size, size);
  if (!ctx) {
    return configureTexture(
      canvas,
      THREE.ClampToEdgeWrapping,
      THREE.ClampToEdgeWrapping,
      maxAnisotropy,
    );
  }

  const paletteColors =
    ring.palette.length > 0
      ? ring.palette.map(parseHexColor)
      : [rgb(218, 200, 166), rgb(176, 152, 118)];

  const safeOuter = Math.max(0.01, ring.outerRadiusRatio);
  const innerNorm = clamp01(ring.innerRadiusRatio / safeOuter);
  const span = Math.max(0.05, 1 - innerNorm);

  const image = ctx.createImageData(size, size);
  const data = image.data;

  for (let py = 0; py < size; py++) {
    const dy = (py + 0.5 - half) / half;
    for (let px = 0; px < size; px++) {
      const dx = (px + 0.5 - half) / half;
      const r = Math.hypot(dx, dy);
      const idx = (py * size + px) * 4;

      if (r < innerNorm || r > 1) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      const t = clamp01((r - innerNorm) / span);

      // Multi-frequency concentric ringlet modulation
      const ringletA = 0.5 + 0.5 * Math.sin(t * 78);
      const ringletB = 0.5 + 0.5 * Math.sin(t * 184 + 1.1);
      const broadBand = 0.5 + 0.5 * Math.sin(t * 14 - 0.6);

      // Edge feathering + Cassini-like division gap + outer Encke dip
      const innerFade = smoothstep(0, 0.06, t);
      const outerFade = 1 - smoothstep(0.92, 1, t);
      const cassiniGap =
        1 - 0.86 * (smoothstep(0.58, 0.615, t) * (1 - smoothstep(0.645, 0.68, t)));
      const enckeGap =
        1 - 0.55 * (smoothstep(0.84, 0.855, t) * (1 - smoothstep(0.868, 0.885, t)));

      const density =
        (0.42 + broadBand * 0.28 + ringletA * 0.18 + ringletB * 0.12) *
        innerFade *
        outerFade *
        cassiniGap *
        enckeGap;

      // Interpolate along palette stops
      const palettePos = t * (paletteColors.length - 1);
      const stopIdx = Math.min(paletteColors.length - 2, Math.floor(palettePos));
      const stopT = palettePos - Math.max(0, stopIdx);
      const baseColor =
        paletteColors.length === 1
          ? paletteColors[0]
          : lerpRgb(paletteColors[stopIdx], paletteColors[stopIdx + 1], stopT);

      const brightness = 0.84 + ringletA * 0.12 + ringletB * 0.08;

      data[idx] = clampByte(baseColor.r * brightness);
      data[idx + 1] = clampByte(baseColor.g * brightness);
      data[idx + 2] = clampByte(baseColor.b * brightness);
      data[idx + 3] = clampByte(clamp01(density) * 255);
    }
  }

  ctx.putImageData(image, 0, 0);
  return configureTexture(
    canvas,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping,
    maxAnisotropy,
  );
}
