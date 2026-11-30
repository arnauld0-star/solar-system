import type { SimulationState } from '../types/solar';
import { createIcon, type IconName } from './icons';

/** Callbacks déclenchés par les interactions de la barre de contrôle HUD. */
export interface ControlBarCallbacks {
  onTogglePause: () => void;
  onSpeedChange: (speedMultiplier: number) => void;
  onToggleOrbits: () => void;
  onToggleLabels: () => void;
  onResetView: () => void;
}

/** Contrôleur de la barre flottante inférieure et du badge d'état supérieur gauche. */
export interface ControlBarHandle {
  sync(state: SimulationState): void;
  dispose(): void;
}

/** Paliers rapides de vitesse proposés dans le HUD. */
export const SPEED_PRESETS: readonly number[] = [0.25, 1, 2, 5, 10];

export const MIN_CONTROL_SPEED = 0.1;
export const MAX_CONTROL_SPEED = 10;

function formatSpeedMultiplier(speed: number): string {
  const rounded = Math.round(speed * 100) / 100;
  if (Math.round(rounded * 100) % 10 !== 0) {
    return `${rounded.toFixed(2)}x`;
  }
  return `${rounded.toFixed(1)}x`;
}

function formatPresetLabel(preset: number): string {
  return `${preset}x`;
}

function replaceIcon(slot: HTMLElement, iconName: IconName, size = 16): void {
  slot.replaceChildren(createIcon(iconName, { size }));
}

/**
 * Construit le badge discret en haut à gauche (« Système Solaire » + état)
 * et la barre de contrôle flottante en bas centrée.
 *
 * Note d'intégration : les raccourcis clavier globaux (`Espace`, `Échap`) sont
 * gérés par `src/main.ts` pour éviter tout doublon d'écouteurs. Tous les boutons
 * et le curseur de cette barre sont nativement navigables au clavier (`Tab`/`Enter`).
 */
export function createControlBar(
  container: HTMLElement,
  callbacks: ControlBarCallbacks,
): ControlBarHandle {
  const badge = document.createElement('header');
  badge.className = 'hud-badge';
  badge.setAttribute('aria-label', 'État de la simulation du système solaire');

  const badgeDot = document.createElement('span');
  badgeDot.className = 'hud-badge__dot';
  badgeDot.setAttribute('aria-hidden', 'true');

  const badgeTitle = document.createElement('span');
  badgeTitle.className = 'hud-badge__title';
  badgeTitle.textContent = 'Système Solaire';

  const badgeDivider = document.createElement('span');
  badgeDivider.className = 'hud-badge__divider';
  badgeDivider.setAttribute('aria-hidden', 'true');

  const badgeStatus = document.createElement('span');
  badgeStatus.className = 'hud-badge__status';
  badgeStatus.setAttribute('aria-live', 'polite');
  badgeStatus.textContent = 'En cours';

  badge.appendChild(badgeDot);
  badge.appendChild(badgeTitle);
  badge.appendChild(badgeDivider);
  badge.appendChild(badgeStatus);

  const nav = document.createElement('nav');
  nav.className = 'hud-control-bar';
  nav.setAttribute('aria-label', 'Contrôles de simulation');

  const playbackGroup = document.createElement('div');
  playbackGroup.className = 'hud-control-group';

  const playPauseBtn = document.createElement('button');
  playPauseBtn.type = 'button';
  playPauseBtn.className = 'hud-btn hud-btn--primary';
  playPauseBtn.dataset.action = 'toggle-pause';
  playPauseBtn.setAttribute('aria-label', 'Mettre la simulation en pause (Espace)');

  const playPauseIcon = document.createElement('span');
  playPauseIcon.className = 'hud-btn__icon';
  replaceIcon(playPauseIcon, 'pause', 15);

  const playPauseText = document.createElement('span');
  playPauseText.className = 'hud-btn__label';
  playPauseText.textContent = 'Pause';

  const playPauseHint = document.createElement('kbd');
  playPauseHint.className = 'hud-kbd';
  playPauseHint.textContent = 'Espace';

  playPauseBtn.appendChild(playPauseIcon);
  playPauseBtn.appendChild(playPauseText);
  playPauseBtn.appendChild(playPauseHint);
  playbackGroup.appendChild(playPauseBtn);

  const firstDivider = document.createElement('span');
  firstDivider.className = 'hud-divider';
  firstDivider.setAttribute('aria-hidden', 'true');

  const speedGroup = document.createElement('div');
  speedGroup.className = 'hud-speed-control';

  const speedIcon = document.createElement('span');
  speedIcon.className = 'hud-speed-icon';
  replaceIcon(speedIcon, 'speed', 15);

  const speedSlider = document.createElement('input');
  speedSlider.type = 'range';
  speedSlider.className = 'hud-speed-slider';
  speedSlider.min = String(MIN_CONTROL_SPEED);
  speedSlider.max = String(MAX_CONTROL_SPEED);
  speedSlider.step = '0.1';
  speedSlider.value = '1';
  speedSlider.setAttribute('aria-label', 'Vitesse de simulation');
  speedSlider.setAttribute('aria-valuetext', '1.0x');

  const speedReadout = document.createElement('span');
  speedReadout.className = 'hud-speed-value';
  speedReadout.textContent = '1.0x';

  const presetsGroup = document.createElement('div');
  presetsGroup.className = 'hud-speed-presets';
  presetsGroup.setAttribute('role', 'group');
  presetsGroup.setAttribute('aria-label', 'Paliers rapides de vitesse');

  const presetButtons = new Map<number, HTMLButtonElement>();
  const presetListeners: Array<{ btn: HTMLButtonElement; handler: () => void }> = [];

  for (const preset of SPEED_PRESETS) {
    const presetBtn = document.createElement('button');
    presetBtn.type = 'button';
    presetBtn.className = 'hud-preset-btn';
    presetBtn.dataset.speed = String(preset);
    presetBtn.setAttribute('aria-pressed', preset === 1 ? 'true' : 'false');
    presetBtn.setAttribute('aria-label', `Vitesse ${formatPresetLabel(preset)}`);
    presetBtn.textContent = formatPresetLabel(preset);

    const handler = (): void => {
      callbacks.onSpeedChange(preset);
    };
    presetBtn.addEventListener('click', handler);
    presetListeners.push({ btn: presetBtn, handler });
    presetButtons.set(preset, presetBtn);
    presetsGroup.appendChild(presetBtn);
  }

  speedGroup.appendChild(speedIcon);
  speedGroup.appendChild(speedSlider);
  speedGroup.appendChild(speedReadout);
  speedGroup.appendChild(presetsGroup);

  const secondDivider = document.createElement('span');
  secondDivider.className = 'hud-divider';
  secondDivider.setAttribute('aria-hidden', 'true');

  const displayGroup = document.createElement('div');
  displayGroup.className = 'hud-control-group';

  const orbitsBtn = document.createElement('button');
  orbitsBtn.type = 'button';
  orbitsBtn.className = 'hud-btn';
  orbitsBtn.dataset.action = 'toggle-orbits';
  orbitsBtn.setAttribute('aria-pressed', 'true');
  const orbitsIcon = document.createElement('span');
  orbitsIcon.className = 'hud-btn__icon';
  replaceIcon(orbitsIcon, 'orbit', 15);
  const orbitsLabel = document.createElement('span');
  orbitsLabel.textContent = 'Orbites';
  orbitsBtn.appendChild(orbitsIcon);
  orbitsBtn.appendChild(orbitsLabel);

  const labelsBtn = document.createElement('button');
  labelsBtn.type = 'button';
  labelsBtn.className = 'hud-btn';
  labelsBtn.dataset.action = 'toggle-labels';
  labelsBtn.setAttribute('aria-pressed', 'true');
  const labelsIcon = document.createElement('span');
  labelsIcon.className = 'hud-btn__icon';
  replaceIcon(labelsIcon, 'label', 15);
  const labelsText = document.createElement('span');
  labelsText.textContent = 'Étiquettes';
  labelsBtn.appendChild(labelsIcon);
  labelsBtn.appendChild(labelsText);

  const resetViewBtn = document.createElement('button');
  resetViewBtn.type = 'button';
  resetViewBtn.className = 'hud-btn';
  resetViewBtn.dataset.action = 'reset-view';
  resetViewBtn.setAttribute('aria-label', 'Réinitialiser la vue globale');
  const resetIcon = document.createElement('span');
  resetIcon.className = 'hud-btn__icon';
  replaceIcon(resetIcon, 'resetView', 15);
  const resetText = document.createElement('span');
  resetText.textContent = 'Vue globale';
  resetViewBtn.appendChild(resetIcon);
  resetViewBtn.appendChild(resetText);

  displayGroup.appendChild(orbitsBtn);
  displayGroup.appendChild(labelsBtn);
  displayGroup.appendChild(resetViewBtn);

  nav.appendChild(playbackGroup);
  nav.appendChild(firstDivider);
  nav.appendChild(speedGroup);
  nav.appendChild(secondDivider);
  nav.appendChild(displayGroup);

  container.appendChild(badge);
  container.appendChild(nav);

  const handlePauseClick = (): void => {
    callbacks.onTogglePause();
  };
  const handleSliderInput = (): void => {
    const parsed = Number.parseFloat(speedSlider.value);
    if (Number.isFinite(parsed)) {
      callbacks.onSpeedChange(parsed);
    }
  };
  const handleOrbitsClick = (): void => {
    callbacks.onToggleOrbits();
  };
  const handleLabelsClick = (): void => {
    callbacks.onToggleLabels();
  };
  const handleResetClick = (): void => {
    callbacks.onResetView();
  };

  playPauseBtn.addEventListener('click', handlePauseClick);
  speedSlider.addEventListener('input', handleSliderInput);
  orbitsBtn.addEventListener('click', handleOrbitsClick);
  labelsBtn.addEventListener('click', handleLabelsClick);
  resetViewBtn.addEventListener('click', handleResetClick);

  let disposed = false;
  let lastPaused: boolean | null = null;
  let lastSpeed: number | null = null;
  let lastShowOrbits: boolean | null = null;
  let lastShowLabels: boolean | null = null;

  const sync = (state: SimulationState): void => {
    if (disposed) {
      return;
    }

    if (lastPaused !== state.isPaused) {
      lastPaused = state.isPaused;
      badge.classList.toggle('is-paused', state.isPaused);
      badgeStatus.textContent = state.isPaused ? 'En pause' : 'En cours';

      replaceIcon(playPauseIcon, state.isPaused ? 'play' : 'pause', 15);
      playPauseText.textContent = state.isPaused ? 'Lecture' : 'Pause';
      playPauseBtn.setAttribute(
        'aria-label',
        state.isPaused
          ? 'Reprendre la simulation (Espace)'
          : 'Mettre la simulation en pause (Espace)',
      );
      playPauseBtn.dataset.paused = state.isPaused ? 'true' : 'false';
    }

    if (lastSpeed !== state.speedMultiplier) {
      lastSpeed = state.speedMultiplier;
      const formattedSpeed = formatSpeedMultiplier(state.speedMultiplier);
      speedReadout.textContent = formattedSpeed;
      speedSlider.value = String(state.speedMultiplier);
      speedSlider.setAttribute('aria-valuetext', formattedSpeed);

      for (const [preset, btn] of presetButtons.entries()) {
        const isSelected = Math.abs(state.speedMultiplier - preset) < 0.01;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      }
    }

    if (lastShowOrbits !== state.showOrbits) {
      lastShowOrbits = state.showOrbits;
      orbitsBtn.setAttribute('aria-pressed', state.showOrbits ? 'true' : 'false');
    }

    if (lastShowLabels !== state.showLabels) {
      lastShowLabels = state.showLabels;
      labelsBtn.setAttribute('aria-pressed', state.showLabels ? 'true' : 'false');
    }
  };

  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    playPauseBtn.removeEventListener('click', handlePauseClick);
    speedSlider.removeEventListener('input', handleSliderInput);
    orbitsBtn.removeEventListener('click', handleOrbitsClick);
    labelsBtn.removeEventListener('click', handleLabelsClick);
    resetViewBtn.removeEventListener('click', handleResetClick);
    for (const { btn, handler } of presetListeners) {
      btn.removeEventListener('click', handler);
    }
    badge.remove();
    nav.remove();
  };

  return { sync, dispose };
}
