import type { SimulationState } from './types/solar';

const INITIAL_STATE: SimulationState = {
  isPaused: false,
  speedMultiplier: 1,
  showOrbits: true,
  showLabels: true,
  selectedBodyId: null,
  elapsedSimSeconds: 0,
};

function bootstrapPlaceholder(): void {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  root.dataset.simulationReady = INITIAL_STATE.isPaused ? 'paused' : 'pending';
  root.textContent = 'Système Solaire 3D - Initialisation en cours.';
}

bootstrapPlaceholder();
