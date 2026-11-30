import type { CelestialBodySpec } from '../types/solar';

/**
 * Catalogue ordonné des principaux astres du Système solaire.
 * Les rayons et demi-grands axes utilisent une échelle artistique compressée
 * garantissant la lisibilité visuelle et l'absence de chevauchement orbital,
 * tandis que les métriques et résumés reflètent les données astronomiques réelles.
 */
export const CELESTIAL_BODIES: readonly CelestialBodySpec[] = [
  {
    id: 'sun',
    name: 'Soleil',
    subtitle: 'Étoile naine jaune (G2V)',
    category: 'star',
    texturePreset: 'sun',
    accentColor: '#ffb347',
    visualRadius: 5.5,
    semiMajorAxis: 0,
    eccentricity: 0,
    orbitalInclinationDeg: 0,
    axialTiltDeg: 7.25,
    orbitalSpeedRadPerSec: 0,
    rotationSpeedRadPerSec: 0.14,
    initialAngleRad: 0,
    summary:
      "Étoile naine jaune concentrant 99,86 % de la masse du Système solaire. Son cœur thermonucléaire fusionne l'hydrogène en hélium à près de 15 millions de degrés.",
    metrics: {
      diameterKm: '1 392 700 km',
      distanceAu: '0,00 UA',
      orbitalPeriod: "230 millions d'années (Voie lactée)",
      rotationPeriod: '25,4 jours (équateur)',
      meanTempC: '5 500 °C (photosphère)',
      moonsCount: 0,
      gravityMs2: '274,0 m/s²',
    },
  },
  {
    id: 'mercury',
    name: 'Mercure',
    subtitle: 'Planète tellurique',
    category: 'terrestrial',
    texturePreset: 'mercury',
    accentColor: '#b8b0a4',
    visualRadius: 0.48,
    semiMajorAxis: 11,
    eccentricity: 0.205,
    orbitalInclinationDeg: 7.0,
    axialTiltDeg: 0.03,
    orbitalSpeedRadPerSec: 0.58,
    rotationSpeedRadPerSec: 0.18,
    initialAngleRad: 2.7,
    summary:
      "Planète la plus proche du Soleil et la plus petite du Système solaire. Dépourvue d'atmosphère dense, sa surface cratérisée subit des écarts thermiques extrêmes.",
    metrics: {
      diameterKm: '4 879 km',
      distanceAu: '0,39 UA',
      orbitalPeriod: '88,0 jours',
      rotationPeriod: '58,6 jours',
      meanTempC: '167 °C',
      moonsCount: 0,
      gravityMs2: '3,7 m/s²',
    },
  },
  {
    id: 'venus',
    name: 'Vénus',
    subtitle: 'Planète tellurique',
    category: 'terrestrial',
    texturePreset: 'venus',
    accentColor: '#e7c27c',
    atmosphereColor: '#e6c385',
    visualRadius: 0.86,
    semiMajorAxis: 16,
    eccentricity: 0.007,
    orbitalInclinationDeg: 3.39,
    axialTiltDeg: 177.4,
    orbitalSpeedRadPerSec: 0.38,
    rotationSpeedRadPerSec: -0.09,
    initialAngleRad: 5.55,
    summary:
      "Planète rocheuse enveloppée d'une atmosphère très dense de dioxyde de carbone et de nuages sulfuriques. Son effet de serre extrême et sa rotation rétrograde lente la distinguent des autres mondes telluriques.",
    metrics: {
      diameterKm: '12 104 km',
      distanceAu: '0,72 UA',
      orbitalPeriod: '224,7 jours',
      rotationPeriod: '243,0 jours (rétrograde)',
      meanTempC: '464 °C',
      moonsCount: 0,
      gravityMs2: '8,9 m/s²',
    },
  },
  {
    id: 'earth',
    name: 'Terre',
    subtitle: 'Planète tellurique',
    category: 'terrestrial',
    texturePreset: 'earth',
    accentColor: '#4fa3ff',
    atmosphereColor: '#5daeff',
    visualRadius: 0.95,
    semiMajorAxis: 22,
    eccentricity: 0.017,
    orbitalInclinationDeg: 0,
    axialTiltDeg: 23.44,
    orbitalSpeedRadPerSec: 0.26,
    rotationSpeedRadPerSec: 0.85,
    initialAngleRad: 4.15,
    moon: {
      id: 'moon',
      name: 'Lune',
      texturePreset: 'moon',
      visualRadius: 0.27,
      orbitDistance: 2.1,
      orbitalSpeedRadPerSec: 1.4,
      inclinationDeg: 5.14,
    },
    summary:
      "Seule planète connue à abriter de l'eau liquide stable en surface et une biosphère active. Son champ magnétique protège l'atmosphère des vents solaires, tandis que la Lune stabilise son inclinaison axiale.",
    metrics: {
      diameterKm: '12 742 km',
      distanceAu: '1,00 UA',
      orbitalPeriod: '365,25 jours',
      rotationPeriod: '23 h 56 min',
      meanTempC: '15 °C',
      moonsCount: 1,
      gravityMs2: '9,8 m/s²',
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    subtitle: 'Planète tellurique',
    category: 'terrestrial',
    texturePreset: 'mars',
    accentColor: '#e06f4c',
    atmosphereColor: '#d47355',
    visualRadius: 0.62,
    semiMajorAxis: 28.5,
    eccentricity: 0.093,
    orbitalInclinationDeg: 1.85,
    axialTiltDeg: 25.19,
    orbitalSpeedRadPerSec: 0.18,
    rotationSpeedRadPerSec: 0.82,
    initialAngleRad: 6.1,
    summary:
      "Planète tellurique riche en oxydes de fer lui donnant sa teinte rougeâtre caractéristique. Elle abrite le plus haut volcan connu du Système solaire, Olympus Mons, et des calottes polaires saisonnières.",
    metrics: {
      diameterKm: '6 779 km',
      distanceAu: '1,52 UA',
      orbitalPeriod: '687,0 jours',
      rotationPeriod: '24 h 37 min',
      meanTempC: '-65 °C',
      moonsCount: 2,
      gravityMs2: '3,7 m/s²',
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    subtitle: 'Géante gazeuse',
    category: 'gas-giant',
    texturePreset: 'jupiter',
    accentColor: '#e0a96d',
    atmosphereColor: '#d4b48c',
    visualRadius: 2.45,
    semiMajorAxis: 40,
    eccentricity: 0.049,
    orbitalInclinationDeg: 1.31,
    axialTiltDeg: 3.13,
    orbitalSpeedRadPerSec: 0.095,
    rotationSpeedRadPerSec: 1.45,
    initialAngleRad: 2.85,
    summary:
      "Plus grande planète du Système solaire, composée principalement d'hydrogène et d'hélium. Sa rotation rapide de moins de dix heures engendre de puissantes bandes nuageuses et la Grande Tache rouge.",
    metrics: {
      diameterKm: '139 820 km',
      distanceAu: '5,20 UA',
      orbitalPeriod: '11,86 ans',
      rotationPeriod: '9 h 55 min',
      meanTempC: '-110 °C',
      moonsCount: 95,
      gravityMs2: '24,8 m/s²',
    },
  },
  {
    id: 'saturn',
    name: 'Saturne',
    subtitle: 'Géante gazeuse',
    category: 'gas-giant',
    texturePreset: 'saturn',
    accentColor: '#e6cf95',
    atmosphereColor: '#dfd0a6',
    visualRadius: 2.05,
    semiMajorAxis: 53,
    eccentricity: 0.052,
    orbitalInclinationDeg: 2.49,
    axialTiltDeg: 26.73,
    orbitalSpeedRadPerSec: 0.062,
    rotationSpeedRadPerSec: 1.32,
    initialAngleRad: 5.2,
    ring: {
      innerRadiusRatio: 1.28,
      outerRadiusRatio: 2.25,
      tiltDeg: 26.73,
      opacity: 0.9,
      palette: ['#e5d6b8', '#cdb58d', '#9b8362', '#dfd0b0', '#b29b77'],
    },
    summary:
      "Géante gazeuse célèbre pour son système d'anneaux brillants formés de glace d'eau et de poussières. Sa densité moyenne inférieure à celle de l'eau est la plus faible de toutes les planètes.",
    metrics: {
      diameterKm: '116 460 km',
      distanceAu: '9,58 UA',
      orbitalPeriod: '29,45 ans',
      rotationPeriod: '10 h 33 min',
      meanTempC: '-140 °C',
      moonsCount: 274,
      gravityMs2: '10,4 m/s²',
    },
  },
  {
    id: 'uranus',
    name: 'Uranus',
    subtitle: 'Géante de glaces',
    category: 'ice-giant',
    texturePreset: 'uranus',
    accentColor: '#74dce8',
    atmosphereColor: '#84e3ed',
    visualRadius: 1.35,
    semiMajorAxis: 66,
    eccentricity: 0.044,
    orbitalInclinationDeg: 0.77,
    axialTiltDeg: 97.77,
    orbitalSpeedRadPerSec: 0.038,
    rotationSpeedRadPerSec: -0.98,
    initialAngleRad: 3.45,
    ring: {
      innerRadiusRatio: 1.48,
      outerRadiusRatio: 1.75,
      tiltDeg: 97.77,
      opacity: 0.35,
      palette: ['#7fa5b8', '#9bc0cf', '#607f91'],
    },
    summary:
      "Géante de glaces dont l'atmosphère riche en méthane absorbe le rouge et lui confère sa teinte bleu-vert pâle. Son axe de rotation incliné à près de 98 degrés la fait rouler sur son orbite.",
    metrics: {
      diameterKm: '50 724 km',
      distanceAu: '19,22 UA',
      orbitalPeriod: '84,02 ans',
      rotationPeriod: '17 h 14 min (rétrograde)',
      meanTempC: '-195 °C',
      moonsCount: 28,
      gravityMs2: '8,7 m/s²',
    },
  },
  {
    id: 'neptune',
    name: 'Neptune',
    subtitle: 'Géante de glaces',
    category: 'ice-giant',
    texturePreset: 'neptune',
    accentColor: '#4f7eff',
    atmosphereColor: '#4c7dff',
    visualRadius: 1.3,
    semiMajorAxis: 77,
    eccentricity: 0.009,
    orbitalInclinationDeg: 1.77,
    axialTiltDeg: 28.32,
    orbitalSpeedRadPerSec: 0.025,
    rotationSpeedRadPerSec: 1.05,
    initialAngleRad: 5.85,
    summary:
      "Planète majeure la plus éloignée du Soleil, balayée par les vents les plus rapides du Système solaire. Sa couleur bleu intense provient du méthane atmosphérique et de sa dynamique interne active.",
    metrics: {
      diameterKm: '49 244 km',
      distanceAu: '30,05 UA',
      orbitalPeriod: '164,8 ans',
      rotationPeriod: '16 h 06 min',
      meanTempC: '-200 °C',
      moonsCount: 16,
      gravityMs2: '11,2 m/s²',
    },
  },
];

const BODY_BY_ID: ReadonlyMap<string, CelestialBodySpec> = new Map(
  CELESTIAL_BODIES.map((body) => [body.id, body]),
);

/**
 * Recherche un astre du catalogue par son identifiant unique.
 * @param id Identifiant de l'astre (ex. "earth", "saturn").
 * @returns La spécification correspondante ou undefined si introuvable.
 */
export function getBodyById(id: string): CelestialBodySpec | undefined {
  return BODY_BY_ID.get(id);
}

/**
 * Retourne l'identifiant de l'astre précédent ou suivant dans l'ordre du catalogue,
 * avec bouclage circulaire aux extrémités.
 * @param currentId Identifiant actuellement sélectionné, ou null.
 * @param direction Sens de navigation ('prev' ou 'next').
 * @returns L'identifiant du prochain astre à cibler.
 */
export function getAdjacentBodyId(
  currentId: string | null,
  direction: 'prev' | 'next',
): string {
  const count = CELESTIAL_BODIES.length;
  if (count === 0) {
    return '';
  }

  if (currentId === null) {
    return direction === 'next' ? CELESTIAL_BODIES[0].id : CELESTIAL_BODIES[count - 1].id;
  }

  const currentIndex = CELESTIAL_BODIES.findIndex((body) => body.id === currentId);
  if (currentIndex === -1) {
    return direction === 'next' ? CELESTIAL_BODIES[0].id : CELESTIAL_BODIES[count - 1].id;
  }

  const offset = direction === 'next' ? 1 : -1;
  const nextIndex = (currentIndex + offset + count) % count;
  return CELESTIAL_BODIES[nextIndex].id;
}
