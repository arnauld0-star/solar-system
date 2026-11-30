import * as THREE from 'three';
import type { Vec3 } from '../simulation/orbitalMechanics';
import type { CelestialBodySpec } from '../types/solar';

export const DEFAULT_OVERVIEW_POSITION: Readonly<Vec3> = {
  x: 0,
  y: 74,
  z: 162,
};

export const DEFAULT_OVERVIEW_TARGET: Readonly<Vec3> = {
  x: 0,
  y: 0,
  z: 0,
};

export interface CameraPose {
  position: Vec3;
  target: Vec3;
}

export interface ScreenProjection {
  x: number;
  y: number;
  visible: boolean;
  distanceToCamera: number;
}

export interface DeltaTrackingResult {
  cameraPosition: Vec3;
  controlsTarget: Vec3;
  delta: Vec3;
}

const _worldVec = new THREE.Vector3();
const _viewVec = new THREE.Vector3();
const _ndcVec = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();

/**
 * Courbe d'interpolation douce cubique en sortie pour les transitions caméra.
 */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

/**
 * Retourne le rayon effectif d'un astre en incluant ses anneaux éventuels.
 */
export function getEffectiveFramingRadius(
  body: Pick<CelestialBodySpec, 'visualRadius' | 'ring'>,
): number {
  if (!body.ring) {
    return body.visualRadius;
  }
  return Math.max(
    body.visualRadius,
    body.visualRadius * body.ring.outerRadiusRatio,
  );
}

/**
 * Calcule la distance idéale de cadrage caméra selon le rayon visuel et les anneaux.
 */
export function computeBodyFramingDistance(
  body: Pick<CelestialBodySpec, 'visualRadius' | 'ring'>,
): number {
  const baseDistance = body.visualRadius * 4.4;
  if (!body.ring) {
    return Math.max(baseDistance, 3.6);
  }
  const ringedDistance = body.visualRadius * body.ring.outerRadiusRatio * 3.8;
  return Math.max(baseDistance, ringedDistance, 3.6);
}

/**
 * Calcule la pose cible (position caméra + point visé) pour cadrer un astre
 * avec un angle de phase éclairé et une légère élévation au-dessus de l'écliptique.
 */
export function computeCameraFocusPose(
  bodyPosition: Vec3,
  body: Pick<CelestialBodySpec, 'visualRadius' | 'ring'>,
): CameraPose {
  const distance = computeBodyFramingDistance(body);
  const planarDist = Math.hypot(bodyPosition.x, bodyPosition.z);

  let dirX: number;
  let dirY: number;
  let dirZ: number;

  if (planarDist < 1e-4) {
    // Vue 3/4 plongeante par défaut pour le Soleil au centre
    dirX = 0.45;
    dirY = 0.36;
    dirZ = 0.82;
  } else {
    // Vecteur radial depuis le Soleil et tangente prograde pour garder un croissant éclairé
    const radX = bodyPosition.x / planarDist;
    const radZ = bodyPosition.z / planarDist;
    const tanX = -radZ;
    const tanZ = radX;

    dirX = -0.52 * radX + 0.76 * tanX;
    dirY = 0.39;
    dirZ = -0.52 * radZ + 0.76 * tanZ;
  }

  const norm = Math.hypot(dirX, dirY, dirZ) || 1;
  return {
    target: {
      x: bodyPosition.x,
      y: bodyPosition.y,
      z: bodyPosition.z,
    },
    position: {
      x: bodyPosition.x + (dirX / norm) * distance,
      y: bodyPosition.y + (dirY / norm) * distance,
      z: bodyPosition.z + (dirZ / norm) * distance,
    },
  };
}

/**
 * Applique le déplacement orbital instantané d'un astre suivi à la fois
 * à la position de la caméra et à la cible OrbitControls.
 */
export function applyTargetDelta(
  cameraPosition: Vec3,
  controlsTarget: Vec3,
  previousBodyPosition: Vec3,
  nextBodyPosition: Vec3,
): DeltaTrackingResult {
  const delta: Vec3 = {
    x: nextBodyPosition.x - previousBodyPosition.x,
    y: nextBodyPosition.y - previousBodyPosition.y,
    z: nextBodyPosition.z - previousBodyPosition.z,
  };

  return {
    cameraPosition: {
      x: cameraPosition.x + delta.x,
      y: cameraPosition.y + delta.y,
      z: cameraPosition.z + delta.z,
    },
    controlsTarget: {
      x: controlsTarget.x + delta.x,
      y: controlsTarget.y + delta.y,
      z: controlsTarget.z + delta.z,
    },
    delta,
  };
}

/**
 * Projette une coordonnée 3D du monde vers les coordonnées écran 2D du conteneur,
 * en vérifiant que le point se trouve devant la caméra et dans les bornes du viewport.
 */
export function projectWorldToScreen(
  worldPos: Vec3,
  camera: THREE.Camera,
  viewportWidth: number,
  viewportHeight: number,
  marginPx = 0,
): ScreenProjection {
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

  _worldVec.set(worldPos.x, worldPos.y, worldPos.z);
  _camWorldPos.setFromMatrixPosition(camera.matrixWorld);
  const distanceToCamera = _camWorldPos.distanceTo(_worldVec);

  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return {
      x: 0,
      y: 0,
      visible: false,
      distanceToCamera,
    };
  }

  _viewVec.copy(_worldVec).applyMatrix4(camera.matrixWorldInverse);
  // Dans l'espace caméra Three.js, les points devant la caméra ont z < 0.
  const isInFrontOfCamera = _viewVec.z < -0.01;

  _ndcVec.copy(_worldVec).project(camera);
  const x = (_ndcVec.x * 0.5 + 0.5) * viewportWidth;
  const y = (-_ndcVec.y * 0.5 + 0.5) * viewportHeight;

  const insideDepth = _ndcVec.z >= -1 && _ndcVec.z <= 1;
  const insideBounds =
    x >= -marginPx &&
    x <= viewportWidth + marginPx &&
    y >= -marginPx &&
    y <= viewportHeight + marginPx;

  return {
    x,
    y,
    visible: isInFrontOfCamera && insideDepth && insideBounds,
    distanceToCamera,
  };
}
