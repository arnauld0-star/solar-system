import type { CelestialBodySpec, MoonSpec, SimulationState } from '../types/solar';

/** Vecteur tridimensionnel exprimé dans le repère de scène (axe Y vertical). */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Multiplicateur de vitesse minimal autorisé pour la simulation temporelle. */
export const MIN_SPEED_MULTIPLIER = 0.1;

/** Multiplicateur de vitesse maximal autorisé pour la simulation temporelle. */
export const MAX_SPEED_MULTIPLIER = 10;

const MAX_DT_SECONDS = 0.1;
const DEG_TO_RAD = Math.PI / 180;
const FULL_TURN_RAD = Math.PI * 2;
const DEFAULT_ORBIT_SEGMENTS = 192;

/**
 * Borne le multiplicateur de vitesse dans l'intervalle autorisé [0.1, 10].
 * @param speed Multiplicateur demandé.
 * @returns Valeur bornée (ou 1 si l'entrée vaut NaN).
 */
export function clampSpeedMultiplier(speed: number): number {
  if (Number.isNaN(speed)) {
    return 1;
  }
  return Math.min(MAX_SPEED_MULTIPLIER, Math.max(MIN_SPEED_MULTIPLIER, speed));
}

/**
 * Crée l'état initial déterministe de la simulation du système solaire.
 * @returns État initial prêt pour le démarrage de la scène et du HUD.
 */
export function createInitialSimulationState(): SimulationState {
  return {
    isPaused: false,
    speedMultiplier: 1,
    showOrbits: true,
    showLabels: true,
    selectedBodyId: null,
    elapsedSimSeconds: 0,
  };
}

/**
 * Fait progresser l'état de simulation d'un pas de temps réel borné à [0, 0.1] s.
 * Lorsque la simulation est en pause, le temps écoulé reste inchangé.
 * @param state État courant de la simulation.
 * @param dtSeconds Intervalle réel écoulé en secondes.
 * @returns Nouvel état de simulation immuable.
 */
export function stepSimulationState(
  state: SimulationState,
  dtSeconds: number,
): SimulationState {
  const clampedSpeed = clampSpeedMultiplier(state.speedMultiplier);
  if (state.isPaused) {
    return {
      ...state,
      speedMultiplier: clampedSpeed,
    };
  }

  const safeDt = Number.isFinite(dtSeconds)
    ? Math.min(MAX_DT_SECONDS, Math.max(0, dtSeconds))
    : 0;

  return {
    ...state,
    speedMultiplier: clampedSpeed,
    elapsedSimSeconds: state.elapsedSimSeconds + safeDt * clampedSpeed,
  };
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

/**
 * Évalue un point sur une ellipse képlérienne dans le plan XZ avec foyer à l'origine,
 * puis applique l'inclinaison orbitale autour de l'axe X.
 */
function evaluateOrbitAtAngle(
  semiMajorAxis: number,
  eccentricity: number,
  orbitalInclinationDeg: number,
  angleRad: number,
): Vec3 {
  if (semiMajorAxis <= 0) {
    return { x: 0, y: 0, z: 0 };
  }

  const safeE = Math.min(0.99, Math.max(0, eccentricity));
  const focalOffset = semiMajorAxis * safeE;
  const semiMinorAxis = semiMajorAxis * Math.sqrt(1 - safeE * safeE);

  const xPlane = semiMajorAxis * Math.cos(angleRad) - focalOffset;
  const zPlane = semiMinorAxis * Math.sin(angleRad);

  const inclinationRad = orbitalInclinationDeg * DEG_TO_RAD;
  const cosInc = Math.cos(inclinationRad);
  const sinInc = Math.sin(inclinationRad);

  return {
    x: normalizeZero(xPlane),
    y: normalizeZero(zPlane * sinInc),
    z: normalizeZero(zPlane * cosInc),
  };
}

/**
 * Calcule la position héliocentrique 3D d'un astre à un instant simulé donné.
 * Retourne { x: 0, y: 0, z: 0 } pour l'étoile centrale (semiMajorAxis <= 0).
 * @param body Spécification de l'astre.
 * @param elapsedSimSeconds Temps simulé écoulé en secondes.
 * @returns Position 3D dans le repère de la scène.
 */
export function computeOrbitalPosition(
  body: CelestialBodySpec,
  elapsedSimSeconds: number,
): Vec3 {
  if (body.semiMajorAxis <= 0) {
    return { x: 0, y: 0, z: 0 };
  }

  const time = Number.isFinite(elapsedSimSeconds) ? elapsedSimSeconds : 0;
  const angleRad = body.initialAngleRad + body.orbitalSpeedRadPerSec * time;

  return evaluateOrbitAtAngle(
    body.semiMajorAxis,
    body.eccentricity,
    body.orbitalInclinationDeg,
    angleRad,
  );
}

/**
 * Échantillonne la courbe orbitale fermée d'un astre en segments + 1 points
 * le long de l'équation exacte de 0 à 2*PI.
 * Retourne un tableau vide si semiMajorAxis <= 0.
 * @param body Spécification de l'astre.
 * @param segments Nombre de segments de discrétisation (192 par défaut).
 * @returns Liste ordonnée de points formant une boucle fermée.
 */
export function sampleOrbitPath(
  body: CelestialBodySpec,
  segments = DEFAULT_ORBIT_SEGMENTS,
): Vec3[] {
  if (body.semiMajorAxis <= 0) {
    return [];
  }

  const safeSegments = Math.max(3, Math.floor(Number.isFinite(segments) ? segments : DEFAULT_ORBIT_SEGMENTS));
  const points: Vec3[] = [];

  for (let i = 0; i <= safeSegments; i += 1) {
    if (i === safeSegments) {
      const start = points[0];
      points.push({ x: start.x, y: start.y, z: start.z });
      continue;
    }

    const angleRad = (i / safeSegments) * FULL_TURN_RAD;
    points.push(
      evaluateOrbitAtAngle(
        body.semiMajorAxis,
        body.eccentricity,
        body.orbitalInclinationDeg,
        angleRad,
      ),
    );
  }

  return points;
}

/**
 * Calcule la position locale d'un satellite naturel par rapport au centre de sa planète parente.
 * @param moon Spécification du satellite.
 * @param elapsedSimSeconds Temps simulé écoulé en secondes.
 * @returns Décalage 3D relatif au centre de la planète parente.
 */
export function computeMoonPosition(
  moon: MoonSpec,
  elapsedSimSeconds: number,
): Vec3 {
  const radius = Math.max(0, moon.orbitDistance);
  if (radius === 0) {
    return { x: 0, y: 0, z: 0 };
  }

  const time = Number.isFinite(elapsedSimSeconds) ? elapsedSimSeconds : 0;
  const angleRad = moon.orbitalSpeedRadPerSec * time;

  return evaluateOrbitAtAngle(radius, 0, moon.inclinationDeg, angleRad);
}

/**
 * Calcule l'angle cumulé de rotation propre autour de l'axe polaire de l'astre.
 * Les rotations rétrogrades produisent un angle décroissant (négatif pour t > 0).
 * @param body Spécification de l'astre.
 * @param elapsedSimSeconds Temps simulé écoulé en secondes.
 * @returns Angle de rotation en radians.
 */
export function computeAxialRotation(
  body: CelestialBodySpec,
  elapsedSimSeconds: number,
): number {
  const time = Number.isFinite(elapsedSimSeconds) ? elapsedSimSeconds : 0;
  return normalizeZero(body.rotationSpeedRadPerSec * time);
}
