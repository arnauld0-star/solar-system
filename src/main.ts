import './styles/main.css';
import {
  CELESTIAL_BODIES,
  getAdjacentBodyId,
  getBodyById,
} from './data/celestialBodies';
import { createSolarScene } from './scene/solarScene';
import {
  clampSpeedMultiplier,
  createInitialSimulationState,
  stepSimulationState,
} from './simulation/orbitalMechanics';
import type { ISolarScene, SimulationState } from './types/solar';
import { createControlBar } from './ui/controlBar';
import { createInfoPanel } from './ui/infoPanel';
import { createLabelsOverlay } from './ui/labelsOverlay';

function renderWebGLError(container: HTMLElement, detail: string): void {
  const wrapper = document.createElement('section');
  wrapper.setAttribute('role', 'alert');
  wrapper.style.position = 'fixed';
  wrapper.style.inset = '0';
  wrapper.style.display = 'flex';
  wrapper.style.alignItems = 'center';
  wrapper.style.justifyContent = 'center';
  wrapper.style.padding = '24px';
  wrapper.style.backgroundColor = 'var(--bg-space, #03050c)';

  const card = document.createElement('div');
  card.style.maxWidth = '460px';
  card.style.padding = '24px';
  card.style.borderRadius = '16px';
  card.style.background = 'var(--surface-glass-strong, rgba(10, 15, 28, 0.86))';
  card.style.border = '1px solid var(--border-subtle, rgba(148, 163, 184, 0.18))';
  card.style.boxShadow = 'var(--shadow-hud, 0 18px 48px rgba(2, 6, 23, 0.62))';
  card.style.color = 'var(--text-primary, #f8fafc)';

  const heading = document.createElement('h1');
  heading.textContent = 'Initialisation WebGL impossible';
  heading.style.margin = '0 0 10px 0';
  heading.style.fontSize = '18px';
  heading.style.fontWeight = '600';

  const message = document.createElement('p');
  message.textContent =
    'Le rendu 3D du Système solaire nécessite un navigateur prenant en charge WebGL avec accélération graphique active.';
  message.style.margin = '0 0 10px 0';
  message.style.fontSize = '14px';
  message.style.color = 'var(--text-secondary, #cbd5e1)';

  const technicalDetail = document.createElement('p');
  technicalDetail.textContent = detail;
  technicalDetail.style.margin = '0';
  technicalDetail.style.fontSize = '12px';
  technicalDetail.style.color = 'var(--text-muted, #94a3b8)';

  card.appendChild(heading);
  card.appendChild(message);
  card.appendChild(technicalDetail);
  wrapper.appendChild(card);
  container.replaceChildren(wrapper);
}

function isButtonTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return target.tagName === 'BUTTON' || target.closest('button') !== null;
}

function isTextInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
    return true;
  }
  if (target instanceof HTMLInputElement && target.type !== 'range') {
    return true;
  }
  return target.isContentEditable;
}

function isRangeInputTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement && target.type === 'range';
}

function mountSolarSystem(appContainer: HTMLElement): () => void {
  let simState: SimulationState = createInitialSimulationState();
  let scene: ISolarScene;

  const selectBody = (bodyId: string | null): void => {
    const body = bodyId !== null ? getBodyById(bodyId) : undefined;
    const nextId = body ? body.id : null;

    simState = {
      ...simState,
      selectedBodyId: nextId,
    };

    scene.focusBody(nextId);
    infoPanel.update(body ?? null);
    controlBar.sync(simState);
  };

  try {
    scene = createSolarScene({
      container: appContainer,
      bodies: CELESTIAL_BODIES,
      onSelectBody: selectBody,
    });
  } catch (error: unknown) {
    const detail =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : 'Contexte WebGL indisponible.';
    renderWebGLError(appContainer, detail);
    return () => {};
  }

  const labelsOverlay = createLabelsOverlay(appContainer, (bodyId) => {
    selectBody(bodyId);
  });

  const controlBar = createControlBar(appContainer, {
    onTogglePause: () => {
      simState = {
        ...simState,
        isPaused: !simState.isPaused,
      };
      controlBar.sync(simState);
    },
    onSpeedChange: (speedMultiplier) => {
      simState = {
        ...simState,
        speedMultiplier: clampSpeedMultiplier(speedMultiplier),
      };
      controlBar.sync(simState);
    },
    onToggleOrbits: () => {
      const nextShowOrbits = !simState.showOrbits;
      simState = {
        ...simState,
        showOrbits: nextShowOrbits,
      };
      scene.setOrbitsVisible(nextShowOrbits);
      controlBar.sync(simState);
    },
    onToggleLabels: () => {
      simState = {
        ...simState,
        showLabels: !simState.showLabels,
      };
      controlBar.sync(simState);
    },
    onResetView: () => {
      selectBody(null);
    },
  });

  const infoPanel = createInfoPanel(appContainer, {
    onClose: () => {
      selectBody(null);
    },
    onNavigate: (direction) => {
      const nextId = getAdjacentBodyId(simState.selectedBodyId, direction);
      if (nextId) {
        selectBody(nextId);
      }
    },
  });

  scene.setOrbitsVisible(simState.showOrbits);
  controlBar.sync(simState);
  infoPanel.update(null);

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.key === 'Escape') {
      if (simState.selectedBodyId !== null) {
        event.preventDefault();
        selectBody(null);
      }
      return;
    }

    if (event.code === 'Space' || event.key === ' ') {
      if (
        event.repeat ||
        isButtonTarget(event.target) ||
        isTextInputTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      simState = {
        ...simState,
        isPaused: !simState.isPaused,
      };
      controlBar.sync(simState);
      return;
    }

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (
        simState.selectedBodyId === null ||
        isRangeInputTarget(event.target) ||
        isTextInputTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? 'prev' : 'next';
      const nextId = getAdjacentBodyId(simState.selectedBodyId, direction);
      if (nextId) {
        selectBody(nextId);
      }
    }
  };

  const syncSize = (): void => {
    const width = Math.max(1, appContainer.clientWidth || window.innerWidth);
    const height = Math.max(1, appContainer.clientHeight || window.innerHeight);
    scene.resize(width, height);
  };

  let lastTimestampMs: number | null = null;
  let rafId = 0;
  let isDisposed = false;

  const handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      lastTimestampMs = null;
    }
  };

  const frame = (timestampMs: number): void => {
    if (isDisposed) {
      return;
    }

    const dtSeconds =
      lastTimestampMs === null
        ? 0
        : Math.max(0, (timestampMs - lastTimestampMs) / 1000);
    lastTimestampMs = timestampMs;

    simState = stepSimulationState(simState, dtSeconds);
    const projectedLabels = scene.update(dtSeconds, simState);
    labelsOverlay.update(projectedLabels, simState.showLabels);

    rafId = window.requestAnimationFrame(frame);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          syncSize();
        })
      : null;
  resizeObserver?.observe(appContainer);

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('resize', syncSize);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  syncSize();
  rafId = window.requestAnimationFrame(frame);

  return () => {
    if (isDisposed) {
      return;
    }
    isDisposed = true;

    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', syncSize);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    resizeObserver?.disconnect();

    labelsOverlay.dispose();
    controlBar.dispose();
    infoPanel.dispose();
    scene.dispose();
  };
}

function bootstrap(): void {
  const appContainer = document.getElementById('app');
  if (!appContainer) {
    return;
  }

  const disposeApp = mountSolarSystem(appContainer);
  const handleBeforeUnload = (): void => {
    disposeApp();
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
  window.addEventListener('beforeunload', handleBeforeUnload);
}

bootstrap();
