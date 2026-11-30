import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CelestialBodySpec, ProjectedLabel, SimulationState } from '../src/types/solar';
import { createControlBar } from '../src/ui/controlBar';
import { createIcon, type IconName } from '../src/ui/icons';
import { createInfoPanel } from '../src/ui/infoPanel';
import {
  createLabelsOverlay,
  LABEL_COLLISION_HEIGHT,
  resolveLabelOffsets,
} from '../src/ui/labelsOverlay';

const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

function expectNoEmoji(text: string | null | undefined): void {
  expect(text ?? '').not.toMatch(EMOJI_PATTERN);
}

function makeSimulationState(overrides: Partial<SimulationState> = {}): SimulationState {
  return {
    isPaused: false,
    speedMultiplier: 1,
    showOrbits: true,
    showLabels: true,
    selectedBodyId: null,
    elapsedSimSeconds: 0,
    ...overrides,
  };
}

function makeBodySpec(overrides: Partial<CelestialBodySpec> = {}): CelestialBodySpec {
  return {
    id: 'earth',
    name: 'Terre',
    subtitle: 'Planète bleue',
    category: 'terrestrial',
    texturePreset: 'earth',
    accentColor: '#38bdf8',
    atmosphereColor: '#60a5fa',
    visualRadius: 0.95,
    semiMajorAxis: 22,
    eccentricity: 0.017,
    orbitalInclinationDeg: 0,
    axialTiltDeg: 23.4,
    orbitalSpeedRadPerSec: 0.25,
    rotationSpeedRadPerSec: 1.2,
    initialAngleRad: 0.4,
    summary: 'Troisième planète du système solaire et seul astre connu abritant la vie.',
    metrics: {
      diameterKm: '12 742 km',
      distanceAu: '1,00 UA',
      orbitalPeriod: '365,25 jours',
      rotationPeriod: '23 h 56 min',
      meanTempC: '15 °C',
      moonsCount: 1,
      gravityMs2: '9,81 m/s²',
    },
    ...overrides,
  };
}

function makeProjectedLabel(overrides: Partial<ProjectedLabel> = {}): ProjectedLabel {
  return {
    id: 'earth',
    name: 'Terre',
    accentColor: '#38bdf8',
    x: 400,
    y: 300,
    visible: true,
    distanceToCamera: 42,
    isSelected: false,
    ...overrides,
  };
}

describe('HUD icons', () => {
  it('crée des icônes SVG accessibles sans emoji ni HTML brut', () => {
    const names: IconName[] = [
      'play',
      'pause',
      'orbit',
      'label',
      'resetView',
      'close',
      'prev',
      'next',
      'speed',
    ];

    for (const name of names) {
      const svg = createIcon(name, { size: 18, className: 'test-icon' });
      expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
      expect(svg.tagName.toLowerCase()).toBe('svg');
      expect(svg.getAttribute('width')).toBe('18');
      expect(svg.getAttribute('height')).toBe('18');
      expect(svg.getAttribute('class')).toBe('test-icon');
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.children.length).toBeGreaterThan(0);
      expectNoEmoji(svg.textContent);
    }
  });
});

describe('controlBar', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('synchronise le badge, les contrôles et déclenche les callbacks utilisateur', () => {
    const callbacks = {
      onTogglePause: vi.fn(),
      onSpeedChange: vi.fn(),
      onToggleOrbits: vi.fn(),
      onToggleLabels: vi.fn(),
      onResetView: vi.fn(),
    };

    const bar = createControlBar(container, callbacks);

    const badge = container.querySelector('.hud-badge');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain('Système Solaire');
    expect(badge?.textContent).toContain('En cours');
    expectNoEmoji(container.textContent);

    const playPauseBtn = container.querySelector<HTMLButtonElement>(
      '[data-action="toggle-pause"]',
    );
    const slider = container.querySelector<HTMLInputElement>('.hud-speed-slider');
    const readout = container.querySelector<HTMLElement>('.hud-speed-value');
    const orbitsBtn = container.querySelector<HTMLButtonElement>(
      '[data-action="toggle-orbits"]',
    );
    const labelsBtn = container.querySelector<HTMLButtonElement>(
      '[data-action="toggle-labels"]',
    );
    const resetBtn = container.querySelector<HTMLButtonElement>('[data-action="reset-view"]');

    expect(playPauseBtn).not.toBeNull();
    expect(slider?.min).toBe('0.1');
    expect(slider?.max).toBe('10');
    expect(slider?.step).toBe('0.1');
    expect(readout?.textContent).toBe('1.0x');

    playPauseBtn?.click();
    expect(callbacks.onTogglePause).toHaveBeenCalledTimes(1);

    if (slider) {
      slider.value = '3.4';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    expect(callbacks.onSpeedChange).toHaveBeenCalledWith(3.4);

    const preset025 = container.querySelector<HTMLButtonElement>(
      '.hud-preset-btn[data-speed="0.25"]',
    );
    const preset10 = container.querySelector<HTMLButtonElement>(
      '.hud-preset-btn[data-speed="10"]',
    );
    preset025?.click();
    preset10?.click();
    expect(callbacks.onSpeedChange).toHaveBeenCalledWith(0.25);
    expect(callbacks.onSpeedChange).toHaveBeenCalledWith(10);

    orbitsBtn?.click();
    labelsBtn?.click();
    resetBtn?.click();
    expect(callbacks.onToggleOrbits).toHaveBeenCalledTimes(1);
    expect(callbacks.onToggleLabels).toHaveBeenCalledTimes(1);
    expect(callbacks.onResetView).toHaveBeenCalledTimes(1);

    bar.sync(
      makeSimulationState({
        isPaused: true,
        speedMultiplier: 0.25,
        showOrbits: false,
        showLabels: false,
      }),
    );

    expect(badge?.classList.contains('is-paused')).toBe(true);
    expect(badge?.textContent).toContain('En pause');
    expect(playPauseBtn?.textContent).toContain('Lecture');
    expect(playPauseBtn?.getAttribute('aria-label')).toContain('Reprendre');
    expect(readout?.textContent).toBe('0.25x');
    expect(preset025?.getAttribute('aria-pressed')).toBe('true');
    expect(orbitsBtn?.getAttribute('aria-pressed')).toBe('false');
    expect(labelsBtn?.getAttribute('aria-pressed')).toBe('false');
    expectNoEmoji(container.textContent);

    bar.dispose();
    expect(container.querySelector('.hud-badge')).toBeNull();
    expect(container.querySelector('.hud-control-bar')).toBeNull();
  });
});

describe('infoPanel', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('affiche les données, gère navigation et fermeture, et protège contre les injections HTML', () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const panelHandle = createInfoPanel(container, { onClose, onNavigate });

    const aside = container.querySelector<HTMLElement>('.info-panel');
    expect(aside).not.toBeNull();
    expect(aside?.getAttribute('aria-hidden')).toBe('true');
    expect(aside?.classList.contains('is-open')).toBe(false);

    const prevBtn = container.querySelector<HTMLButtonElement>('[data-action="prev-body"]');
    const nextBtn = container.querySelector<HTMLButtonElement>('[data-action="next-body"]');
    const closeBtn = container.querySelector<HTMLButtonElement>('[data-action="close-panel"]');
    const globalBtn = container.querySelector<HTMLButtonElement>('[data-action="global-view"]');

    expect(closeBtn?.tabIndex).toBe(-1);

    const earth = makeBodySpec();
    panelHandle.update(earth);

    expect(aside?.getAttribute('aria-hidden')).toBe('false');
    expect(aside?.classList.contains('is-open')).toBe(true);
    expect(closeBtn?.tabIndex).toBe(0);
    expect(aside?.textContent).toContain('Planète tellurique');
    expect(aside?.textContent).toContain('Terre');
    expect(aside?.textContent).toContain('Planète bleue');
    expect(aside?.textContent).toContain('Diamètre');
    expect(aside?.textContent).toContain('12 742 km');
    expect(aside?.textContent).toContain('Distance');
    expect(aside?.textContent).toContain('1,00 UA');
    expect(aside?.textContent).toContain('Période orbitale');
    expect(aside?.textContent).toContain('365,25 jours');
    expect(aside?.textContent).toContain('Rotation');
    expect(aside?.textContent).toContain('23 h 56 min');
    expect(aside?.textContent).toContain('Température moy.');
    expect(aside?.textContent).toContain('15 °C');
    expect(aside?.textContent).toContain('Gravité');
    expect(aside?.textContent).toContain('9,81 m/s²');
    expect(aside?.textContent).toContain('Satellites');
    expectNoEmoji(aside?.textContent);

    prevBtn?.click();
    nextBtn?.click();
    closeBtn?.click();
    globalBtn?.click();

    expect(onNavigate).toHaveBeenNthCalledWith(1, 'prev');
    expect(onNavigate).toHaveBeenNthCalledWith(2, 'next');
    expect(onClose).toHaveBeenCalledTimes(2);

    const subtitleEl = container.querySelector<HTMLElement>('.info-panel__subtitle');
    expect(subtitleEl?.hidden).toBe(false);

    panelHandle.update(
      makeBodySpec({
        subtitle: 'Planète tellurique',
      }),
    );
    expect(subtitleEl?.hidden).toBe(true);
    expect(subtitleEl?.textContent).toBe('');

    const maliciousBody = makeBodySpec({
      id: 'xss',
      name: '<script>window.__xss=true</script>',
      subtitle: '<img src="x" onerror="alert(1)">',
      summary: '<b>Injecté</b>',
      accentColor: 'javascript:alert(1)',
    });
    panelHandle.update(maliciousBody);

    expect(aside?.querySelector('script')).toBeNull();
    expect(aside?.querySelector('img')).toBeNull();
    expect(aside?.querySelector('b')).toBeNull();
    expect(aside?.textContent).toContain('<script>window.__xss=true</script>');
    expect(aside?.textContent).toContain('<img src="x" onerror="alert(1)">');
    const swatch = container.querySelector<HTMLElement>('.info-panel__swatch');
    expect(swatch?.style.backgroundColor).not.toContain('javascript');

    panelHandle.update(null);
    expect(aside?.getAttribute('aria-hidden')).toBe('true');
    expect(aside?.classList.contains('is-open')).toBe(false);
    expect(closeBtn?.tabIndex).toBe(-1);

    panelHandle.dispose();
    expect(container.querySelector('.info-panel')).toBeNull();
  });
});

describe('labelsOverlay et resolveLabelOffsets', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('résout les collisions verticales des étiquettes proches sans muter l’entrée', () => {
    const input: ProjectedLabel[] = [
      makeProjectedLabel({ id: 'sun', name: 'Soleil', x: 500, y: 300, distanceToCamera: 100 }),
      makeProjectedLabel({ id: 'mercury', name: 'Mercure', x: 512, y: 304, distanceToCamera: 90 }),
      makeProjectedLabel({ id: 'venus', name: 'Vénus', x: 520, y: 308, distanceToCamera: 80 }),
      makeProjectedLabel({ id: 'far', name: 'Saturne', x: 820, y: 305, distanceToCamera: 120 }),
      makeProjectedLabel({
        id: 'hidden',
        name: 'Neptune',
        x: 505,
        y: 302,
        visible: false,
        distanceToCamera: 150,
      }),
    ];
    const snapshot = structuredClone(input);

    const resolved = resolveLabelOffsets(input);
    expect(input).toEqual(snapshot);
    expect(resolved.map((item) => item.id)).toEqual([
      'sun',
      'mercury',
      'venus',
      'far',
      'hidden',
    ]);

    const sun = resolved[0];
    const mercury = resolved[1];
    const venus = resolved[2];
    const far = resolved[3];
    const hidden = resolved[4];

    expect(Math.abs(mercury.renderY - sun.renderY)).toBeGreaterThanOrEqual(
      LABEL_COLLISION_HEIGHT,
    );
    expect(Math.abs(venus.renderY - mercury.renderY)).toBeGreaterThanOrEqual(
      LABEL_COLLISION_HEIGHT,
    );
    expect(far.renderY).toBe(305);
    expect(hidden.renderY).toBe(302);
  });

  it('sépare aussi les étiquettes proches entrelacées avec des étiquettes éloignées horizontalement', () => {
    const resolved = resolveLabelOffsets([
      makeProjectedLabel({ id: 'a', x: 100, y: 300 }),
      makeProjectedLabel({ id: 'b', x: 600, y: 305 }),
      makeProjectedLabel({ id: 'c', x: 108, y: 310 }),
      makeProjectedLabel({ id: 'd', x: 112, y: 325 }),
    ]);

    const a = resolved[0];
    const b = resolved[1];
    const c = resolved[2];
    const d = resolved[3];

    expect(b.renderY).toBe(305);
    expect(c.renderY - a.renderY).toBeGreaterThanOrEqual(LABEL_COLLISION_HEIGHT);
    expect(d.renderY - c.renderY).toBeGreaterThanOrEqual(LABEL_COLLISION_HEIGHT);
  });

  it('affiche, positionne en translate3d, sélectionne et masque proprement les étiquettes', () => {
    const onSelectBody = vi.fn();
    const overlayHandle = createLabelsOverlay(container, onSelectBody);

    const overlay = container.querySelector<HTMLElement>('.labels-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay?.style.pointerEvents).toBe('none');

    overlayHandle.update(
      [
        makeProjectedLabel({
          id: 'mars',
          name: 'Mars',
          accentColor: '#ef4444',
          x: 240,
          y: 180,
          isSelected: true,
        }),
        makeProjectedLabel({
          id: 'jupiter',
          name: 'Jupiter',
          accentColor: '#f59e0b',
          x: 620,
          y: 260,
          isSelected: false,
        }),
        makeProjectedLabel({
          id: 'uranus',
          name: 'Uranus',
          x: -50,
          y: 200,
          visible: false,
        }),
      ],
      true,
    );

    const marsBtn = container.querySelector<HTMLButtonElement>('[data-body-id="mars"]');
    const jupiterBtn = container.querySelector<HTMLButtonElement>('[data-body-id="jupiter"]');
    const uranusBtn = container.querySelector<HTMLButtonElement>('[data-body-id="uranus"]');

    expect(marsBtn?.hidden).toBe(false);
    expect(marsBtn?.style.pointerEvents).toBe('auto');
    expect(marsBtn?.style.transform).toContain('translate3d(240.0px, 180.0px, 0)');
    expect(marsBtn?.classList.contains('is-selected')).toBe(true);
    expect(marsBtn?.getAttribute('aria-pressed')).toBe('true');

    expect(jupiterBtn?.classList.contains('is-selected')).toBe(false);
    expect(jupiterBtn?.textContent).toBe('Jupiter');
    expect(uranusBtn?.hidden).toBe(true);
    expectNoEmoji(overlay?.textContent);

    marsBtn?.click();
    jupiterBtn?.click();
    expect(onSelectBody).toHaveBeenNthCalledWith(1, 'mars');
    expect(onSelectBody).toHaveBeenNthCalledWith(2, 'jupiter');

    overlayHandle.update([], false);
    expect(overlay?.hidden).toBe(true);
    expect(overlay?.getAttribute('aria-hidden')).toBe('true');

    overlayHandle.dispose();
    expect(container.querySelector('.labels-overlay')).toBeNull();
  });
});
