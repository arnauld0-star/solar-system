/**
 * Contrats TypeScript canoniques partagés pour la simulation 3D du système solaire.
 * Ces types définissent l'interface stable entre les données astronomiques,
 * le moteur de simulation, la scène Three.js et l'interface HUD.
 */

/** Catégorie astronomique d'un corps céleste représenté dans la scène. */
export type BodyCategory = 'star' | 'terrestrial' | 'gas-giant' | 'ice-giant' | 'moon';

/** Identifiant de préréglage pour la génération procédurale de texture sur canvas. */
export type TexturePreset =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'moon'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

/** Spécification visuelle et géométrique d'un système d'anneaux planétaires. */
export interface RingSpec {
  /** Rayon interne exprimé en multiple du rayon visuel de la planète. */
  innerRadiusRatio: number;
  /** Rayon externe exprimé en multiple du rayon visuel de la planète. */
  outerRadiusRatio: number;
  /** Inclinaison propre du plan des anneaux en degrés. */
  tiltDeg: number;
  /** Opacité globale de rendu comprise entre 0 et 1. */
  opacity: number;
  /** Palette hexadécimale utilisée pour bander la texture des anneaux. */
  palette: readonly string[];
}

/** Spécification d'un satellite naturel en orbite autour d'une planète. */
export interface MoonSpec {
  /** Identifiant unique du satellite (ex. "moon"). */
  id: string;
  /** Nom affiché dans l'interface utilisateur. */
  name: string;
  /** Préréglage de texture procédurale appliqué au satellite. */
  texturePreset: TexturePreset;
  /** Rayon visuel du satellite dans l'échelle de la scène. */
  visualRadius: number;
  /** Distance orbitale autour du centre de la planète parente. */
  orbitDistance: number;
  /** Vitesse angulaire orbitale en radians par seconde de simulation. */
  orbitalSpeedRadPerSec: number;
  /** Inclinaison orbitale par rapport au plan équatorial local en degrés. */
  inclinationDeg: number;
}

/** Indicateurs scientifiques formatés pour la fiche pédagogique d'un astre. */
export interface ScientificMetrics {
  /** Diamètre équatorial formaté (ex. "12 742 km"). */
  diameterKm: string;
  /** Distance moyenne à l'étoile en unités astronomiques (ex. "1,00 UA"). */
  distanceAu: string;
  /** Période de révolution orbitale formatée. */
  orbitalPeriod: string;
  /** Période de rotation sidérale formatée. */
  rotationPeriod: string;
  /** Température moyenne de surface ou atmosphérique en degrés Celsius. */
  meanTempC: string;
  /** Nombre de satellites naturels recensés. */
  moonsCount: number;
  /** Gravité de surface formatée en m/s^2. */
  gravityMs2: string;
}

/** Spécification complète d'un astre principal (étoile ou planète). */
export interface CelestialBodySpec {
  /** Identifiant unique stable de l'astre (ex. "sun", "earth", "saturn"). */
  id: string;
  /** Nom français affiché dans le HUD et les étiquettes 3D. */
  name: string;
  /** Sous-titre descriptif court (classification ou surnom). */
  subtitle: string;
  /** Catégorie principale de l'astre (hors satellites). */
  category: Exclude<BodyCategory, 'moon'>;
  /** Préréglage utilisé par le générateur de textures procédurales. */
  texturePreset: TexturePreset;
  /** Couleur d'accentuation hexadécimale associée à l'astre dans le HUD. */
  accentColor: string;
  /** Couleur optionnelle du halo atmosphérique (si applicable). */
  atmosphereColor?: string;
  /** Rayon visuel de la sphère dans l'échelle de scène. */
  visualRadius: number;
  /** Demi-grand axe orbital dans l'échelle de scène (0 pour l'étoile centrale). */
  semiMajorAxis: number;
  /** Excentricité orbitale comprise dans [0, 1). */
  eccentricity: number;
  /** Inclinaison du plan orbital par rapport à l'écliptique en degrés. */
  orbitalInclinationDeg: number;
  /** Obliquité de l'axe de rotation en degrés. */
  axialTiltDeg: number;
  /** Vitesse angulaire orbitale moyenne en radians par seconde de simulation. */
  orbitalSpeedRadPerSec: number;
  /** Vitesse angulaire de rotation propre en radians par seconde de simulation. */
  rotationSpeedRadPerSec: number;
  /** Anomalie/angle initial de positionnement sur l'orbite en radians. */
  initialAngleRad: number;
  /** Spécification optionnelle des anneaux planétaires. */
  ring?: RingSpec;
  /** Spécification optionnelle d'un satellite principal représenté en 3D. */
  moon?: MoonSpec;
  /** Résumé éditorial concis destiné au panneau d'inspection. */
  summary: string;
  /** Données scientifiques structurées de l'astre. */
  metrics: ScientificMetrics;
}

/** État global pilotable de la simulation temporelle et de l'affichage. */
export interface SimulationState {
  /** Indique si l'avance du temps de simulation est suspendue. */
  isPaused: boolean;
  /** Multiplicateur de vitesse de simulation (ex. 1, 5, 25). */
  speedMultiplier: number;
  /** Affiche ou masque les tracés d'orbites dans la scène 3D. */
  showOrbits: boolean;
  /** Affiche ou masque les étiquettes projetées à l'écran. */
  showLabels: boolean;
  /** Identifiant de l'astre actuellement focalisé/sélectionné, ou null. */
  selectedBodyId: string | null;
  /** Temps écoulé cumulé dans la simulation en secondes simulées. */
  elapsedSimSeconds: number;
}

/** Coordonnées écran et métadonnées d'une étiquette projetée depuis la scène 3D. */
export interface ProjectedLabel {
  /** Identifiant de l'astre correspondant. */
  id: string;
  /** Nom affiché sur l'étiquette. */
  name: string;
  /** Couleur d'accentuation de l'étiquette. */
  accentColor: string;
  /** Position horizontale en pixels dans le repère du conteneur de rendu. */
  x: number;
  /** Position verticale en pixels dans le repère du conteneur de rendu. */
  y: number;
  /** Indique si le point projeté se trouve devant la caméra et dans le champ visible. */
  visible: boolean;
  /** Distance entre l'astre et la caméra en unités de scène. */
  distanceToCamera: number;
  /** Indique si cet astre correspond à la sélection active. */
  isSelected: boolean;
}

/** Contrat minimal exposé par le contrôleur de scène 3D WebGL. */
export interface ISolarScene {
  /**
   * Fait avancer la scène d'un pas de temps et retourne les positions projetées des étiquettes.
   * @param dtSeconds Intervalle réel écoulé depuis la dernière image, en secondes.
   * @param simState État courant de la simulation.
   */
  update(dtSeconds: number, simState: SimulationState): ProjectedLabel[];
  /** Oriente et rapproche la caméra vers l'astre demandé, ou réinitialise la vue si null. */
  focusBody(bodyId: string | null): void;
  /** Met à jour la visibilité des courbes orbitales dans la scène. */
  setOrbitsVisible(visible: boolean): void;
  /** Adapte le moteur de rendu et la caméra aux nouvelles dimensions du conteneur. */
  resize(width: number, height: number): void;
  /** Libère proprement les ressources GPU, écouteurs et objets Three.js. */
  dispose(): void;
}
