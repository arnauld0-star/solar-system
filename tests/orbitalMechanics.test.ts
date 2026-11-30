import { describe, expect, it } from 'vitest';
import { CELESTIAL_BODIES, getBodyById } from '../src/data/celestialBodies';
import {
  MAX_SPEED_MULTIPLIER,
  MIN_SPEED_MULTIPLIER,
  clampSpeedMultiplier,
  computeAxialRotation,
  computeMoonPosition,
  computeOrbitalPosition,
  createInitialSimulationState,
  sampleOrbitPath,
  stepSimulationState,
  type Vec3,
} from '../src/simulation/orbitalMechanics';

function lengthOf(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

describe('simulation state and speed clamping', () => {
  it('exposes expected speed bounds and clamps values cleanly', () => {
    expect(MIN_SPEED_MULTIPLIER).toBe(0.1);
    expect(MAX_SPEED_MULTIPLIER).toBe(10);

    expect(clampSpeedMultiplier(-5)).toBe(0.1);
    expect(clampSpeedMultiplier(0)).toBe(0.1);
    expect(clampSpeedMultiplier(0.1)).toBe(0.1);
    expect(clampSpeedMultiplier(2.5)).toBe(2.5);
    expect(clampSpeedMultiplier(10)).toBe(10);
    expect(clampSpeedMultiplier(42)).toBe(10);
    expect(clampSpeedMultiplier(Number.POSITIVE_INFINITY)).toBe(10);
    expect(clampSpeedMultiplier(Number.NEGATIVE_INFINITY)).toBe(0.1);
    expect(clampSpeedMultiplier(Number.NaN)).toBe(1);
  });

  it('creates expected deterministic initial simulation state', () => {
    expect(createInitialSimulationState()).toEqual({
      isPaused: false,
      speedMultiplier: 1,
      showOrbits: true,
      showLabels: true,
      selectedBodyId: null,
      elapsedSimSeconds: 0,
    });
  });

  it('advances elapsed time scaled by speedMultiplier and clamped dtSeconds in [0, 0.1]', () => {
    const initial = createInitialSimulationState();
    const fast = { ...initial, speedMultiplier: 4 };

    const stepped = stepSimulationState(fast, 0.05);
    expect(stepped.elapsedSimSeconds).toBeCloseTo(0.2, 10);
    expect(fast.elapsedSimSeconds).toBe(0);

    const clampedLargeDt = stepSimulationState(fast, 5);
    expect(clampedLargeDt.elapsedSimSeconds).toBeCloseTo(0.4, 10);

    const clampedNegativeDt = stepSimulationState(fast, -0.5);
    expect(clampedNegativeDt.elapsedSimSeconds).toBe(0);

    const clampedNanDt = stepSimulationState(fast, Number.NaN);
    expect(clampedNanDt.elapsedSimSeconds).toBe(0);
  });

  it('does not advance elapsed time when paused', () => {
    const paused = {
      ...createInitialSimulationState(),
      isPaused: true,
      speedMultiplier: 5,
      elapsedSimSeconds: 12.5,
    };

    const next = stepSimulationState(paused, 0.05);
    expect(next.elapsedSimSeconds).toBe(12.5);
    expect(next).not.toBe(paused);
  });
});

describe('computeOrbitalPosition and sampleOrbitPath', () => {
  it('places the Sun at the origin and produces an empty orbit path', () => {
    const sun = getBodyById('sun');
    expect(sun).toBeDefined();
    if (!sun) return;

    expect(computeOrbitalPosition(sun, 0)).toEqual({ x: 0, y: 0, z: 0 });
    expect(computeOrbitalPosition(sun, 123.45)).toEqual({ x: 0, y: 0, z: 0 });
    expect(sampleOrbitPath(sun)).toEqual([]);
  });

  it('maintains orbital periodicity after one full revolution', () => {
    for (const body of CELESTIAL_BODIES) {
      if (body.semiMajorAxis <= 0) continue;

      const periodSec = (Math.PI * 2) / body.orbitalSpeedRadPerSec;
      const start = computeOrbitalPosition(body, 0);
      const afterOnePeriod = computeOrbitalPosition(body, periodSec);

      expect(afterOnePeriod.x).toBeCloseTo(start.x, 9);
      expect(afterOnePeriod.y).toBeCloseTo(start.y, 9);
      expect(afterOnePeriod.z).toBeCloseTo(start.z, 9);
    }
  });

  it('satisfies Keplerian ellipse geometry with focus at origin and inclination out of XZ', () => {
    const mercury = getBodyById('mercury');
    const earth = getBodyById('earth');
    expect(mercury).toBeDefined();
    expect(earth).toBeDefined();
    if (!mercury || !earth) return;

    const perihelionTime = -mercury.initialAngleRad / mercury.orbitalSpeedRadPerSec;
    const aphelionTime =
      (Math.PI - mercury.initialAngleRad) / mercury.orbitalSpeedRadPerSec;

    const periPos = computeOrbitalPosition(mercury, perihelionTime);
    const apPos = computeOrbitalPosition(mercury, aphelionTime);

    expect(lengthOf(periPos)).toBeCloseTo(
      mercury.semiMajorAxis * (1 - mercury.eccentricity),
      9,
    );
    expect(lengthOf(apPos)).toBeCloseTo(
      mercury.semiMajorAxis * (1 + mercury.eccentricity),
      9,
    );

    // Earth defines the ecliptic reference plane (0 deg inclination)
    const earthPath = sampleOrbitPath(earth, 64);
    for (const point of earthPath) {
      expect(point.y).toBe(0);
    }

    // Mercury is inclined (7 deg), so orbit samples reach non-zero Y
    const mercuryPath = sampleOrbitPath(mercury, 64);
    const maxAbsY = Math.max(...mercuryPath.map((point) => Math.abs(point.y)));
    expect(maxAbsY).toBeGreaterThan(1);
  });

  it('returns segments + 1 closed points matching computeOrbitalPosition exactly', () => {
    const mars = getBodyById('mars');
    expect(mars).toBeDefined();
    if (!mars) return;

    const defaultPath = sampleOrbitPath(mars);
    expect(defaultPath).toHaveLength(193);
    expect(defaultPath[defaultPath.length - 1]).toEqual(defaultPath[0]);

    const segments = 48;
    const path = sampleOrbitPath(mars, segments);
    expect(path).toHaveLength(segments + 1);
    expect(path[path.length - 1]).toEqual(path[0]);

    for (let i = 0; i < segments; i += 6) {
      const targetAngle = (i / segments) * Math.PI * 2;
      const simTime = (targetAngle - mars.initialAngleRad) / mars.orbitalSpeedRadPerSec;
      const pos = computeOrbitalPosition(mars, simTime);
      expect(pos.x).toBeCloseTo(path[i].x, 9);
      expect(pos.y).toBeCloseTo(path[i].y, 9);
      expect(pos.z).toBeCloseTo(path[i].z, 9);
    }
  });
});

describe('computeMoonPosition and computeAxialRotation', () => {
  it('computes circular inclined moon orbit at constant distance from parent planet', () => {
    const earth = getBodyById('earth');
    expect(earth?.moon).toBeDefined();
    if (!earth?.moon) return;

    const moon = earth.moon;
    const period = (Math.PI * 2) / moon.orbitalSpeedRadPerSec;

    const p0 = computeMoonPosition(moon, 0);
    const pQuarter = computeMoonPosition(moon, period * 0.25);
    const pFull = computeMoonPosition(moon, period);

    expect(lengthOf(p0)).toBeCloseTo(moon.orbitDistance, 9);
    expect(lengthOf(pQuarter)).toBeCloseTo(moon.orbitDistance, 9);
    expect(pQuarter.y).not.toBe(0);
    expect(pFull.x).toBeCloseTo(p0.x, 9);
    expect(pFull.y).toBeCloseTo(p0.y, 9);
    expect(pFull.z).toBeCloseTo(p0.z, 9);
  });

  it('computes prograde and retrograde axial rotations deterministically', () => {
    const earth = getBodyById('earth');
    const venus = getBodyById('venus');
    const uranus = getBodyById('uranus');
    expect(earth).toBeDefined();
    expect(venus).toBeDefined();
    expect(uranus).toBeDefined();
    if (!earth || !venus || !uranus) return;

    expect(computeAxialRotation(earth, 0)).toBe(0);
    expect(computeAxialRotation(venus, 0)).toBe(0);
    expect(computeAxialRotation(earth, 10)).toBeGreaterThan(0);
    expect(computeAxialRotation(venus, 10)).toBeLessThan(0);
    expect(computeAxialRotation(uranus, 10)).toBeLessThan(0);
    expect(computeAxialRotation(earth, Number.NaN)).toBe(0);
  });
});
