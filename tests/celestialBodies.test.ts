import { describe, expect, it } from 'vitest';
import {
  CELESTIAL_BODIES,
  getAdjacentBodyId,
  getBodyById,
} from '../src/data/celestialBodies';
import { computeOrbitalPosition } from '../src/simulation/orbitalMechanics';
import type { CelestialBodySpec } from '../src/types/solar';

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

function collectBodyStrings(body: CelestialBodySpec): string[] {
  const strings = [
    body.id,
    body.name,
    body.subtitle,
    body.accentColor,
    body.summary,
    body.metrics.diameterKm,
    body.metrics.distanceAu,
    body.metrics.orbitalPeriod,
    body.metrics.rotationPeriod,
    body.metrics.meanTempC,
    body.metrics.gravityMs2,
  ];
  if (body.atmosphereColor !== undefined) {
    strings.push(body.atmosphereColor);
  }
  if (body.moon !== undefined) {
    strings.push(body.moon.id, body.moon.name);
  }
  if (body.ring !== undefined) {
    strings.push(...body.ring.palette);
  }
  return strings;
}

function getOuterEnvelopeRadius(body: CelestialBodySpec): number {
  let extent = body.visualRadius;
  if (body.ring !== undefined) {
    extent = Math.max(extent, body.visualRadius * body.ring.outerRadiusRatio);
  }
  if (body.moon !== undefined) {
    extent = Math.max(extent, body.moon.orbitDistance + body.moon.visualRadius);
  }
  return extent;
}

describe('CELESTIAL_BODIES catalog', () => {
  it('contains all 9 expected bodies in exact astronomical order', () => {
    expect(CELESTIAL_BODIES.map((body) => body.id)).toEqual([
      'sun',
      'mercury',
      'venus',
      'earth',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
    ]);
  });

  it('has unique IDs, unique French names, and valid hex accent colors', () => {
    const ids = new Set(CELESTIAL_BODIES.map((body) => body.id));
    const names = new Set(CELESTIAL_BODIES.map((body) => body.name));

    expect(ids.size).toBe(CELESTIAL_BODIES.length);
    expect(names.size).toBe(CELESTIAL_BODIES.length);

    for (const body of CELESTIAL_BODIES) {
      expect(body.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      if (body.atmosphereColor !== undefined) {
        expect(body.atmosphereColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  it('contains zero emojis in any text, label, or metric field', () => {
    for (const body of CELESTIAL_BODIES) {
      for (const value of collectBodyStrings(body)) {
        expect(EMOJI_PATTERN.test(value)).toBe(false);
      }
    }
  });

  it('guarantees non-overlapping radial envelopes and decreasing orbital speeds', () => {
    const [sun, ...planets] = CELESTIAL_BODIES;
    expect(sun.semiMajorAxis).toBe(0);
    expect(sun.visualRadius).toBe(5.5);
    expect(sun.orbitalSpeedRadPerSec).toBe(0);

    let previousOuterEdge = sun.visualRadius;
    let previousSemiMajor = 0;
    let previousSpeed = Number.POSITIVE_INFINITY;

    for (const planet of planets) {
      expect(planet.semiMajorAxis).toBeGreaterThan(previousSemiMajor);
      expect(planet.eccentricity).toBeGreaterThanOrEqual(0);
      expect(planet.eccentricity).toBeLessThan(1);
      expect(planet.orbitalSpeedRadPerSec).toBeGreaterThan(0);
      expect(planet.orbitalSpeedRadPerSec).toBeLessThan(previousSpeed);

      const perihelion = planet.semiMajorAxis * (1 - planet.eccentricity);
      const aphelion = planet.semiMajorAxis * (1 + planet.eccentricity);
      const envelope = getOuterEnvelopeRadius(planet);

      expect(perihelion - envelope).toBeGreaterThan(previousOuterEdge);

      previousOuterEdge = aphelion + envelope;
      previousSemiMajor = planet.semiMajorAxis;
      previousSpeed = planet.orbitalSpeedRadPerSec;
    }
  });

  it('encodes key planetary features accurately (Earth moon, Saturn/Uranus rings, retrograde spins)', () => {
    const earth = getBodyById('earth');
    const venus = getBodyById('venus');
    const saturn = getBodyById('saturn');
    const uranus = getBodyById('uranus');

    expect(earth?.moon).toBeDefined();
    expect(earth?.moon?.id).toBe('moon');
    expect(earth?.moon?.orbitDistance).toBeCloseTo(2.1, 1);
    expect(earth?.moon?.visualRadius).toBeCloseTo(0.27, 2);

    expect(saturn?.ring).toBeDefined();
    expect(saturn?.ring?.outerRadiusRatio).toBeCloseTo(2.25, 2);
    expect(saturn?.ring?.palette.length).toBeGreaterThanOrEqual(3);

    expect(uranus?.ring).toBeDefined();
    expect(uranus?.axialTiltDeg).toBeCloseTo(97.8, 0);
    expect(uranus?.rotationSpeedRadPerSec).toBeLessThan(0);

    expect(venus?.rotationSpeedRadPerSec).toBeLessThan(0);
    expect(earth?.rotationSpeedRadPerSec).toBeGreaterThan(0);
  });

  it('includes populated French scientific metrics for every body', () => {
    for (const body of CELESTIAL_BODIES) {
      expect(body.summary.trim().length).toBeGreaterThan(20);
      expect(body.metrics.diameterKm).toContain('km');
      expect(body.metrics.distanceAu).toContain('UA');
      expect(body.metrics.orbitalPeriod.trim().length).toBeGreaterThan(0);
      expect(body.metrics.rotationPeriod.trim().length).toBeGreaterThan(0);
      expect(body.metrics.meanTempC).toContain('°C');
      expect(body.metrics.gravityMs2).toContain('m/s²');
      expect(body.metrics.moonsCount).toBeGreaterThanOrEqual(0);
    }
  });

  it('positions every planet clear of the Sun silhouette and well lit at launch', () => {
    const [sun, ...planets] = CELESTIAL_BODIES;
    for (const planet of planets) {
      const p0 = computeOrbitalPosition(planet, 0);
      // Avoid dark +Z foreground edge directly facing away from the Sun
      expect(p0.z).toBeLessThan(planet.semiMajorAxis * 0.45);
      // Ensure clear lateral separation from the solar disc at launch
      expect(Math.abs(p0.x)).toBeGreaterThan(sun.visualRadius + planet.visualRadius);

      // Ensure Mercury stays out of the front solar transit corridor during initial load
      if (planet.id === 'mercury') {
        for (const t of [0, 0.5, 1, 1.5, 2]) {
          const pt = computeOrbitalPosition(planet, t);
          const transitsInFront =
            pt.z > 0 && Math.abs(pt.x) < sun.visualRadius + planet.visualRadius;
          expect(transitsInFront).toBe(false);
        }
      }
    }
  });
});

describe('getBodyById and getAdjacentBodyId', () => {
  it('resolves known bodies and returns undefined for unknown IDs', () => {
    expect(getBodyById('sun')?.name).toBe('Soleil');
    expect(getBodyById('saturn')?.name).toBe('Saturne');
    expect(getBodyById('pluto')).toBeUndefined();
    expect(getBodyById('')).toBeUndefined();
  });

  it('navigates prev/next sequentially with circular wrap-around', () => {
    expect(getAdjacentBodyId('sun', 'next')).toBe('mercury');
    expect(getAdjacentBodyId('mercury', 'prev')).toBe('sun');
    expect(getAdjacentBodyId('neptune', 'next')).toBe('sun');
    expect(getAdjacentBodyId('sun', 'prev')).toBe('neptune');
  });

  it('handles null and unknown IDs gracefully during prev/next navigation', () => {
    expect(getAdjacentBodyId(null, 'next')).toBe('sun');
    expect(getAdjacentBodyId(null, 'prev')).toBe('neptune');
    expect(getAdjacentBodyId('unknown-body', 'next')).toBe('sun');
    expect(getAdjacentBodyId('unknown-body', 'prev')).toBe('neptune');
  });
});
