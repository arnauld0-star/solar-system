import type { ProjectedLabel } from '../types/solar';

/** Largeur horizontale approximative d'une étiquette pour détecter les collisions. */
export const LABEL_COLLISION_WIDTH = 112;

/** Espacement vertical minimal en pixels entre deux étiquettes proches. */
export const LABEL_COLLISION_HEIGHT = 28;

/** Étiquette enrichie d'une ordonnée ajustée anti-chevauchement. */
export type ResolvedProjectedLabel = ProjectedLabel & { renderY: number };

/** Contrôleur DOM de la surcouche d'étiquettes 3D projetées. */
export interface LabelsOverlayHandle {
  update(labels: readonly ProjectedLabel[], showLabels: boolean): void;
  dispose(): void;
}

interface LabelNodes {
  button: HTMLButtonElement;
  dot: HTMLSpanElement;
  name: HTMLSpanElement;
  onClick: () => void;
  lastVisible: boolean | null;
  lastSelected: boolean | null;
  lastTransform: string;
  lastZIndex: string;
  lastColor: string;
  lastName: string;
}

const SAFE_COLOR_PATTERN =
  /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s]+\))$/;

function sanitizeCssColor(color: string): string {
  const trimmed = color.trim();
  return SAFE_COLOR_PATTERN.test(trimmed) ? trimmed : '#60a5fa';
}

function isRenderableLabel(label: ProjectedLabel): boolean {
  return label.visible && Number.isFinite(label.x) && Number.isFinite(label.y);
}

/**
 * Calcule des positions verticales sans chevauchement pour les étiquettes proches.
 * Fonction pure : ne modifie pas le tableau ou les objets d'entrée et préserve l'ordre initial.
 */
export function resolveLabelOffsets(
  labels: readonly ProjectedLabel[],
): ResolvedProjectedLabel[] {
  const resolvedY = new Map<number, number>();
  const indexedVisible = labels
    .map((label, index) => ({ label, index }))
    .filter((entry) => isRenderableLabel(entry.label))
    .sort(
      (a, b) =>
        a.label.y - b.label.y ||
        a.label.x - b.label.x ||
        a.label.distanceToCamera - b.label.distanceToCamera ||
        a.label.id.localeCompare(b.label.id),
    );

  const placed: Array<{ x: number; renderY: number }> = [];

  for (const { label, index } of indexedVisible) {
    let candidateY = label.y;
    const nearby = placed
      .filter((other) => Math.abs(other.x - label.x) < LABEL_COLLISION_WIDTH)
      .sort((a, b) => a.renderY - b.renderY);

    for (const other of nearby) {
      if (Math.abs(candidateY - other.renderY) < LABEL_COLLISION_HEIGHT) {
        candidateY = other.renderY + LABEL_COLLISION_HEIGHT;
      }
    }

    placed.push({ x: label.x, renderY: candidateY });
    resolvedY.set(index, candidateY);
  }

  return labels.map((label, index) => ({
    ...label,
    renderY: resolvedY.get(index) ?? label.y,
  }));
}

/**
 * Crée la surcouche interactive d'étiquettes projetées au-dessus du canvas WebGL.
 */
export function createLabelsOverlay(
  container: HTMLElement,
  onSelectBody: (bodyId: string) => void,
): LabelsOverlayHandle {
  const overlay = document.createElement('div');
  overlay.className = 'labels-overlay';
  overlay.style.pointerEvents = 'none';
  overlay.setAttribute('role', 'region');
  overlay.setAttribute('aria-label', 'Étiquettes des astres');
  container.appendChild(overlay);

  const items = new Map<string, LabelNodes>();
  let disposed = false;
  let lastShowLabels: boolean | null = null;

  const createItem = (bodyId: string): LabelNodes => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'planet-label';
    button.style.pointerEvents = 'auto';
    button.dataset.bodyId = bodyId;

    const dot = document.createElement('span');
    dot.className = 'planet-label__dot';
    dot.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'planet-label__name';

    button.appendChild(dot);
    button.appendChild(name);

    const onClick = (): void => {
      onSelectBody(bodyId);
    };
    button.addEventListener('click', onClick);
    overlay.appendChild(button);

    return {
      button,
      dot,
      name,
      onClick,
      lastVisible: null,
      lastSelected: null,
      lastTransform: '',
      lastZIndex: '',
      lastColor: '',
      lastName: '',
    };
  };

  const removeItem = (id: string, entry: LabelNodes): void => {
    entry.button.removeEventListener('click', entry.onClick);
    entry.button.remove();
    items.delete(id);
  };

  const update = (labels: readonly ProjectedLabel[], showLabels: boolean): void => {
    if (disposed) {
      return;
    }

    if (lastShowLabels !== showLabels) {
      lastShowLabels = showLabels;
      overlay.dataset.visible = showLabels ? 'true' : 'false';
      overlay.hidden = !showLabels;
      overlay.classList.toggle('is-hidden', !showLabels);
      overlay.setAttribute('aria-hidden', showLabels ? 'false' : 'true');
    }

    if (!showLabels) {
      for (const entry of items.values()) {
        if (entry.lastVisible !== false) {
          entry.lastVisible = false;
          entry.button.hidden = true;
          entry.button.setAttribute('aria-hidden', 'true');
        }
      }
      return;
    }

    const activeIds = new Set<string>();
    const resolved = resolveLabelOffsets(labels);

    for (const label of resolved) {
      activeIds.add(label.id);
      const entry = items.get(label.id) ?? createItem(label.id);
      if (!items.has(label.id)) {
        items.set(label.id, entry);
      }

      if (!isRenderableLabel(label)) {
        if (entry.lastVisible !== false) {
          entry.lastVisible = false;
          entry.lastSelected = false;
          entry.button.hidden = true;
          entry.button.setAttribute('aria-hidden', 'true');
          entry.button.classList.remove('is-selected');
          entry.button.setAttribute('aria-pressed', 'false');
        }
        continue;
      }

      if (entry.lastVisible !== true) {
        entry.lastVisible = true;
        entry.button.hidden = false;
        entry.button.setAttribute('aria-hidden', 'false');
      }

      if (entry.lastName !== label.name) {
        entry.lastName = label.name;
        entry.name.textContent = label.name;
        entry.button.setAttribute('aria-label', `Sélectionner ${label.name}`);
      }

      if (entry.lastSelected !== label.isSelected) {
        entry.lastSelected = label.isSelected;
        entry.button.setAttribute('aria-pressed', label.isSelected ? 'true' : 'false');
        entry.button.classList.toggle('is-selected', label.isSelected);
      }

      const safeColor = sanitizeCssColor(label.accentColor);
      if (entry.lastColor !== safeColor) {
        entry.lastColor = safeColor;
        entry.button.style.setProperty('--label-accent', safeColor);
        entry.dot.style.backgroundColor = safeColor;
        entry.dot.style.color = safeColor;
      }

      const transform = `translate3d(${label.x.toFixed(1)}px, ${label.renderY.toFixed(1)}px, 0) translate(-50%, -120%)`;
      if (entry.lastTransform !== transform) {
        entry.lastTransform = transform;
        entry.button.style.transform = transform;
      }

      const depthOrder = label.isSelected
        ? '100'
        : String(Math.max(1, Math.min(99, Math.round(100 - label.distanceToCamera * 0.3))));
      if (entry.lastZIndex !== depthOrder) {
        entry.lastZIndex = depthOrder;
        entry.button.style.zIndex = depthOrder;
      }
    }

    for (const [id, entry] of items.entries()) {
      if (!activeIds.has(id)) {
        removeItem(id, entry);
      }
    }
  };

  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    for (const [id, entry] of items.entries()) {
      removeItem(id, entry);
    }
    overlay.remove();
  };

  return { update, dispose };
}
