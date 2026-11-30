import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  applyTargetDelta,
  computeBodyFramingDistance,
  computeCameraFocusPose,
  DEFAULT_OVERVIEW_POSITION,
  DEFAULT_OVERVIEW_TARGET,
  easeOutCubic,
  getEffectiveFramingRadius,
  projectWorldToScreen,
} from '../src/scene/projection';

function createTestCamera(
  position: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
  width = 1280,
  height = 720,
): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1600);
  camera.position.set(position.x, position.y, position.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

describe('camera projection & framing helpers', () => {
  it('computes framing distance proportional to visualRadius and wider when rings are present', () => {
    const smallPlanet = { visualRadius: 0.48 };
    const mediumPlanet = { visualRadius: 1.3 };
    const largePlanet = { visualRadius: 2.45 };

    const smallDist = computeBodyFramingDistance(smallPlanet);
    const mediumDist = computeBodyFramingDistance(mediumPlanet);
    const largeDist = computeBodyFramingDistance(largePlanet);

    expect(smallDist).toBeGreaterThanOrEqual(3.6);
    expect(mediumDist).toBeGreaterThan(smallDist);
    expect(largeDist).toBeGreaterThan(mediumDist);

    const saturnWithoutRing = { visualRadius: 2.05 };
    const saturnWithRing = {
      visualRadius: 2.05,
      ring: {
        innerRadiusRatio: 1.28,
        outerRadiusRatio: 2.25,
        tiltDeg: 26.73,
        opacity: 0.9,
        palette: ['#e5d6b8'],
      },
    };

    expect(getEffectiveFramingRadius(saturnWithoutRing)).toBeCloseTo(2.05);
    expect(getEffectiveFramingRadius(saturnWithRing)).toBeCloseTo(2.05 * 2.25);
    expect(computeBodyFramingDistance(saturnWithRing)).toBeGreaterThan(
      computeBodyFramingDistance(saturnWithoutRing),
    );
  });

  it('computes a focus pose aiming at the body at the expected framing distance', () => {
    const bodyPos = { x: 22, y: 0, z: 0 };
    const earth = { visualRadius: 0.95 };
    const pose = computeCameraFocusPose(bodyPos, earth);

    expect(pose.target).toEqual(bodyPos);
    const offsetDist = Math.hypot(
      pose.position.x - pose.target.x,
      pose.position.y - pose.target.y,
      pose.position.z - pose.target.z,
    );
    expect(offsetDist).toBeCloseTo(computeBodyFramingDistance(earth), 5);
    expect(pose.position.y).toBeGreaterThan(bodyPos.y);

    // Fallback pour le Soleil centré à l'origine
    const sunPose = computeCameraFocusPose({ x: 0, y: 0, z: 0 }, { visualRadius: 5.5 });
    expect(sunPose.target).toEqual({ x: 0, y: 0, z: 0 });
    const sunDist = Math.hypot(
      sunPose.position.x,
      sunPose.position.y,
      sunPose.position.z,
    );
    expect(sunDist).toBeCloseTo(computeBodyFramingDistance({ visualRadius: 5.5 }), 5);
  });

  it('projects points in front of the camera to viewport pixel coordinates', () => {
    const camera = createTestCamera({ x: 0, y: 0, z: 40 }, { x: 0, y: 0, z: 0 });
    const center = projectWorldToScreen({ x: 0, y: 0, z: 0 }, camera, 1280, 720);

    expect(center.visible).toBe(true);
    expect(center.x).toBeCloseTo(640, 3);
    expect(center.y).toBeCloseTo(360, 3);
    expect(center.distanceToCamera).toBeCloseTo(40, 5);

    const rightPoint = projectWorldToScreen({ x: 5, y: 0, z: 0 }, camera, 1280, 720);
    expect(rightPoint.visible).toBe(true);
    expect(rightPoint.x).toBeGreaterThan(640);
    expect(rightPoint.y).toBeCloseTo(360, 3);

    const upperPoint = projectWorldToScreen({ x: 0, y: 5, z: 0 }, camera, 1280, 720);
    expect(upperPoint.visible).toBe(true);
    expect(upperPoint.x).toBeCloseTo(640, 3);
    expect(upperPoint.y).toBeLessThan(360);
  });

  it('marks points behind the camera or outside viewport bounds as invisible', () => {
    const camera = createTestCamera(
      DEFAULT_OVERVIEW_POSITION,
      DEFAULT_OVERVIEW_TARGET,
      1280,
      720,
    );

    const behindCamera = projectWorldToScreen(
      { x: 0, y: 95, z: 220 },
      camera,
      1280,
      720,
    );
    expect(behindCamera.visible).toBe(false);

    const farOffscreenRight = projectWorldToScreen(
      { x: 300, y: 0, z: 0 },
      camera,
      1280,
      720,
    );
    expect(farOffscreenRight.visible).toBe(false);

    const zeroViewport = projectWorldToScreen({ x: 0, y: 0, z: 0 }, camera, 0, 720);
    expect(zeroViewport.visible).toBe(false);
  });

  it('frames all four extremes of Neptune orbit inside 1440x900 and 1280x720 viewports', () => {
    const viewports: Array<[number, number]> = [
      [1440, 900],
      [1280, 720],
    ];
    const neptuneExtremes = [
      { x: 77, y: 0, z: 0 },
      { x: -77, y: 0, z: 0 },
      { x: 0, y: 0, z: 77 },
      { x: 0, y: 0, z: -77 },
    ];

    for (const [width, height] of viewports) {
      const camera = createTestCamera(
        DEFAULT_OVERVIEW_POSITION,
        DEFAULT_OVERVIEW_TARGET,
        width,
        height,
      );
      for (const point of neptuneExtremes) {
        const projected = projectWorldToScreen(point, camera, width, height);
        expect(projected.visible).toBe(true);
        expect(projected.x).toBeGreaterThan(40);
        expect(projected.x).toBeLessThan(width - 40);
        expect(projected.y).toBeGreaterThan(40);
        expect(projected.y).toBeLessThan(height - 40);
      }
    }
  });

  it('tracks orbital motion by applying the same target delta to camera and OrbitControls target', () => {
    const initialCam = { x: 25, y: 4, z: 6 };
    const initialTarget = { x: 22, y: 0, z: 0 };
    const prevBody = { x: 22, y: 0, z: 0 };
    const nextBody = { x: 21.4, y: 0.35, z: 3.1 };

    const tracked = applyTargetDelta(initialCam, initialTarget, prevBody, nextBody);

    expect(tracked.delta.x).toBeCloseTo(-0.6, 6);
    expect(tracked.delta.y).toBeCloseTo(0.35, 6);
    expect(tracked.delta.z).toBeCloseTo(3.1, 6);

    expect(tracked.controlsTarget.x).toBeCloseTo(nextBody.x, 6);
    expect(tracked.controlsTarget.y).toBeCloseTo(nextBody.y, 6);
    expect(tracked.controlsTarget.z).toBeCloseTo(nextBody.z, 6);

    // Le vecteur relatif caméra -> cible doit être strictement préservé
    expect(tracked.cameraPosition.x - tracked.controlsTarget.x).toBeCloseTo(
      initialCam.x - initialTarget.x,
      6,
    );
    expect(tracked.cameraPosition.y - tracked.controlsTarget.y).toBeCloseTo(
      initialCam.y - initialTarget.y,
      6,
    );
    expect(tracked.cameraPosition.z - tracked.controlsTarget.z).toBeCloseTo(
      initialCam.z - initialTarget.z,
      6,
    );
  });

  it('evaluates easeOutCubic monotonically between 0 and 1', () => {
    expect(easeOutCubic(-0.2)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(1.5)).toBe(1);
  });
});
