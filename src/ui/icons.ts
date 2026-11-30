/**
 * Générateur d'icônes SVG épurées construites par DOM sécurisé (createElementNS).
 * Aucun emoji ni interpolation HTML dynamique n'est utilisé.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Identifiants d'icônes disponibles pour le HUD du système solaire. */
export type IconName =
  | 'play'
  | 'pause'
  | 'orbit'
  | 'label'
  | 'resetView'
  | 'close'
  | 'prev'
  | 'next'
  | 'speed';

/** Options d'affichage d'une icône SVG. */
export interface IconOptions {
  /** Largeur et hauteur en pixels (défaut : 16). */
  size?: number;
  /** Classe CSS optionnelle ajoutée à l'élément SVG. */
  className?: string;
}

interface SvgPrimitive {
  readonly tag: 'path' | 'circle' | 'ellipse' | 'line' | 'polyline';
  readonly attrs: Readonly<Record<string, string>>;
}

const ICON_DEFINITIONS: Record<IconName, readonly SvgPrimitive[]> = {
  play: [
    {
      tag: 'path',
      attrs: {
        d: 'M7.5 5.25L18.5 12L7.5 18.75V5.25Z',
        fill: 'currentColor',
      },
    },
  ],
  pause: [
    {
      tag: 'path',
      attrs: {
        d: 'M7 5.5H10.2V18.5H7V5.5ZM13.8 5.5H17V18.5H13.8V5.5Z',
        fill: 'currentColor',
      },
    },
  ],
  orbit: [
    {
      tag: 'circle',
      attrs: {
        cx: '12',
        cy: '12',
        r: '2.1',
        fill: 'currentColor',
        stroke: 'none',
      },
    },
    {
      tag: 'ellipse',
      attrs: {
        cx: '12',
        cy: '12',
        rx: '9.5',
        ry: '4.4',
        transform: 'rotate(-24 12 12)',
      },
    },
    {
      tag: 'circle',
      attrs: {
        cx: '19.2',
        cy: '8.8',
        r: '1.5',
        fill: 'currentColor',
        stroke: 'none',
      },
    },
  ],
  label: [
    {
      tag: 'path',
      attrs: {
        d: 'M4 12.2V5.5A1.5 1.5 0 0 1 5.5 4H12.2L19.8 11.6A1.5 1.5 0 0 1 19.8 13.7L13.7 19.8A1.5 1.5 0 0 1 11.6 19.8L4 12.2Z',
      },
    },
    {
      tag: 'circle',
      attrs: {
        cx: '8.5',
        cy: '8.5',
        r: '1.25',
        fill: 'currentColor',
        stroke: 'none',
      },
    },
  ],
  resetView: [
    {
      tag: 'path',
      attrs: { d: 'M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9' },
    },
    {
      tag: 'path',
      attrs: { d: 'M15 4H17.5A2.5 2.5 0 0 1 20 6.5V9' },
    },
    {
      tag: 'path',
      attrs: { d: 'M20 15V17.5A2.5 2.5 0 0 1 17.5 20H15' },
    },
    {
      tag: 'path',
      attrs: { d: 'M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15' },
    },
    {
      tag: 'circle',
      attrs: { cx: '12', cy: '12', r: '2.8' },
    },
  ],
  close: [
    {
      tag: 'line',
      attrs: { x1: '6', y1: '6', x2: '18', y2: '18' },
    },
    {
      tag: 'line',
      attrs: { x1: '18', y1: '6', x2: '6', y2: '18' },
    },
  ],
  prev: [
    {
      tag: 'polyline',
      attrs: { points: '14.5 6 8.5 12 14.5 18' },
    },
  ],
  next: [
    {
      tag: 'polyline',
      attrs: { points: '9.5 6 15.5 12 9.5 18' },
    },
  ],
  speed: [
    {
      tag: 'path',
      attrs: { d: 'M4.6 17A9 9 0 1 1 19.4 17' },
    },
    {
      tag: 'line',
      attrs: { x1: '12', y1: '13', x2: '16.2', y2: '8.8' },
    },
    {
      tag: 'circle',
      attrs: {
        cx: '12',
        cy: '13',
        r: '1.5',
        fill: 'currentColor',
        stroke: 'none',
      },
    },
  ],
};

/**
 * Construit un élément SVG accessible (`aria-hidden="true"`) pour le HUD.
 */
export function createIcon(name: IconName, options: IconOptions = {}): SVGSVGElement {
  const size = options.size ?? 16;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  if (options.className) {
    svg.setAttribute('class', options.className);
  }

  for (const primitive of ICON_DEFINITIONS[name]) {
    const node = document.createElementNS(SVG_NS, primitive.tag);
    for (const [attr, value] of Object.entries(primitive.attrs)) {
      node.setAttribute(attr, value);
    }
    svg.appendChild(node);
  }

  return svg;
}
