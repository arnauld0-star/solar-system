import type { CelestialBodySpec } from '../types/solar';
import { createIcon } from './icons';

/** Callbacks déclenchés depuis le panneau d'inspection astronomique. */
export interface InfoPanelCallbacks {
  onClose: () => void;
  onNavigate: (direction: 'prev' | 'next') => void;
}

/** Contrôleur du panneau latéral droit affichant la fiche scientifique d'un astre. */
export interface InfoPanelHandle {
  update(body: CelestialBodySpec | null): void;
  dispose(): void;
}

const CATEGORY_LABELS: Record<CelestialBodySpec['category'], string> = {
  star: 'Étoile',
  terrestrial: 'Planète tellurique',
  'gas-giant': 'Géante gazeuse',
  'ice-giant': 'Géante de glaces',
};

const SAFE_COLOR_PATTERN =
  /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s]+\))$/;

function sanitizeCssColor(color: string): string {
  const trimmed = color.trim();
  return SAFE_COLOR_PATTERN.test(trimmed) ? trimmed : '#38bdf8';
}

/**
 * Crée le panneau latéral droit rétractable sans aucun usage de `innerHTML`.
 * Tout contenu dynamique est injecté exclusivement via `textContent`.
 */
export function createInfoPanel(
  container: HTMLElement,
  callbacks: InfoPanelCallbacks,
): InfoPanelHandle {
  const panel = document.createElement('aside');
  panel.className = 'info-panel';
  panel.setAttribute('aria-hidden', 'true');
  panel.setAttribute('aria-label', 'Fiche astronomique de l’astre sélectionné');

  const header = document.createElement('header');
  header.className = 'info-panel__header';

  const identity = document.createElement('div');
  identity.className = 'info-panel__identity';

  const categoryRow = document.createElement('div');
  categoryRow.className = 'info-panel__category-row';

  const swatch = document.createElement('span');
  swatch.className = 'info-panel__swatch';
  swatch.setAttribute('aria-hidden', 'true');

  const categoryLabel = document.createElement('span');
  categoryLabel.className = 'info-panel__category';

  categoryRow.appendChild(swatch);
  categoryRow.appendChild(categoryLabel);

  const title = document.createElement('h2');
  title.className = 'info-panel__title';

  const subtitle = document.createElement('p');
  subtitle.className = 'info-panel__subtitle';

  identity.appendChild(categoryRow);
  identity.appendChild(title);
  identity.appendChild(subtitle);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'info-panel__close';
  closeBtn.dataset.action = 'close-panel';
  closeBtn.setAttribute('aria-label', 'Fermer la fiche et revenir à la vue globale');
  closeBtn.appendChild(createIcon('close', { size: 16 }));

  header.appendChild(identity);
  header.appendChild(closeBtn);

  const bodySection = document.createElement('div');
  bodySection.className = 'info-panel__body';

  const summary = document.createElement('p');
  summary.className = 'info-panel__summary';

  const metricsList = document.createElement('dl');
  metricsList.className = 'info-panel__metrics';

  const createMetricItem = (label: string, wide = false): HTMLElement => {
    const item = document.createElement('div');
    item.className = wide ? 'info-panel__metric info-panel__metric--wide' : 'info-panel__metric';

    const dt = document.createElement('dt');
    dt.className = 'info-panel__metric-label';
    dt.textContent = label;

    const dd = document.createElement('dd');
    dd.className = 'info-panel__metric-value';
    dd.textContent = '-';

    item.appendChild(dt);
    item.appendChild(dd);
    metricsList.appendChild(item);

    return dd;
  };

  const diameterValue = createMetricItem('Diamètre');
  const distanceValue = createMetricItem('Distance');
  const orbitalPeriodValue = createMetricItem('Période orbitale');
  const rotationValue = createMetricItem('Rotation');
  const tempValue = createMetricItem('Température moy.');
  const gravityValue = createMetricItem('Gravité');
  const moonsValue = createMetricItem('Satellites', true);

  bodySection.appendChild(summary);
  bodySection.appendChild(metricsList);

  const footer = document.createElement('footer');
  footer.className = 'info-panel__footer';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'hud-btn info-panel__nav-btn';
  prevBtn.dataset.action = 'prev-body';
  prevBtn.setAttribute('aria-label', 'Astre précédent');
  const prevIcon = document.createElement('span');
  prevIcon.className = 'hud-btn__icon';
  prevIcon.appendChild(createIcon('prev', { size: 15 }));
  const prevLabel = document.createElement('span');
  prevLabel.textContent = 'Précédent';
  prevBtn.appendChild(prevIcon);
  prevBtn.appendChild(prevLabel);

  const globalViewBtn = document.createElement('button');
  globalViewBtn.type = 'button';
  globalViewBtn.className = 'hud-btn info-panel__nav-btn';
  globalViewBtn.dataset.action = 'global-view';
  globalViewBtn.setAttribute('aria-label', 'Revenir à la vue globale');
  const globalIcon = document.createElement('span');
  globalIcon.className = 'hud-btn__icon';
  globalIcon.appendChild(createIcon('resetView', { size: 15 }));
  const globalLabel = document.createElement('span');
  globalLabel.textContent = 'Vue globale';
  globalViewBtn.appendChild(globalIcon);
  globalViewBtn.appendChild(globalLabel);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'hud-btn info-panel__nav-btn';
  nextBtn.dataset.action = 'next-body';
  nextBtn.setAttribute('aria-label', 'Astre suivant');
  const nextLabel = document.createElement('span');
  nextLabel.textContent = 'Suivant';
  const nextIcon = document.createElement('span');
  nextIcon.className = 'hud-btn__icon';
  nextIcon.appendChild(createIcon('next', { size: 15 }));
  nextBtn.appendChild(nextLabel);
  nextBtn.appendChild(nextIcon);

  footer.appendChild(prevBtn);
  footer.appendChild(globalViewBtn);
  footer.appendChild(nextBtn);

  panel.appendChild(header);
  panel.appendChild(bodySection);
  panel.appendChild(footer);
  container.appendChild(panel);

  const interactiveButtons: readonly HTMLButtonElement[] = [
    closeBtn,
    prevBtn,
    globalViewBtn,
    nextBtn,
  ];

  const setButtonsFocusable = (focusable: boolean): void => {
    const tabIndex = focusable ? 0 : -1;
    for (const btn of interactiveButtons) {
      btn.tabIndex = tabIndex;
    }
  };
  setButtonsFocusable(false);

  const handleClose = (): void => {
    callbacks.onClose();
  };
  const handlePrev = (): void => {
    callbacks.onNavigate('prev');
  };
  const handleNext = (): void => {
    callbacks.onNavigate('next');
  };

  closeBtn.addEventListener('click', handleClose);
  globalViewBtn.addEventListener('click', handleClose);
  prevBtn.addEventListener('click', handlePrev);
  nextBtn.addEventListener('click', handleNext);

  let disposed = false;

  const update = (body: CelestialBodySpec | null): void => {
    if (disposed) {
      return;
    }

    if (body === null) {
      panel.setAttribute('aria-hidden', 'true');
      panel.classList.remove('is-open');
      delete panel.dataset.bodyId;
      setButtonsFocusable(false);
      return;
    }

    const safeAccent = sanitizeCssColor(body.accentColor);
    const categoryText = CATEGORY_LABELS[body.category];
    const trimmedSubtitle = body.subtitle.trim();
    const hasDistinctSubtitle =
      trimmedSubtitle.length > 0 &&
      trimmedSubtitle.toLowerCase() !== categoryText.toLowerCase();

    panel.style.setProperty('--panel-accent', safeAccent);
    swatch.style.backgroundColor = safeAccent;
    categoryLabel.textContent = categoryText;
    title.textContent = body.name;
    subtitle.hidden = !hasDistinctSubtitle;
    subtitle.textContent = hasDistinctSubtitle ? trimmedSubtitle : '';
    summary.textContent = body.summary;

    diameterValue.textContent = body.metrics.diameterKm;
    distanceValue.textContent = body.metrics.distanceAu;
    orbitalPeriodValue.textContent = body.metrics.orbitalPeriod;
    rotationValue.textContent = body.metrics.rotationPeriod;
    tempValue.textContent = body.metrics.meanTempC;
    gravityValue.textContent = body.metrics.gravityMs2;
    moonsValue.textContent = String(body.metrics.moonsCount);

    panel.dataset.bodyId = body.id;
    panel.setAttribute('aria-hidden', 'false');
    panel.classList.add('is-open');
    setButtonsFocusable(true);
  };

  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    closeBtn.removeEventListener('click', handleClose);
    globalViewBtn.removeEventListener('click', handleClose);
    prevBtn.removeEventListener('click', handlePrev);
    nextBtn.removeEventListener('click', handleNext);
    panel.remove();
  };

  return { update, dispose };
}
