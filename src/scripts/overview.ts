import { loadState, RETURN_HASH, saveState } from './overview-state';
import { createPreviews } from './previews';

const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')];
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
const status = document.querySelector<HTMLElement>('[data-filter-status]')!;
const toolbar = document.querySelector<HTMLElement>('[data-toolbar]')!;
const toggle = document.querySelector<HTMLButtonElement>('[data-preview-toggle]')!;

const previews = createPreviews(cards, toggle);
let category = 'all';

function applyFilter(requested: string | null) {
  const button = buttons.find((b) => b.dataset.filter === requested) ?? buttons[0];
  category = button.dataset.filter!;
  for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));

  let shown = 0;
  for (const card of cards) {
    card.hidden = category !== 'all' && card.dataset.category !== category;
    if (!card.hidden) shown++;
  }
  status.textContent =
    category === 'all'
      ? `${shown} projects`
      : `${shown} of ${cards.length} projects: ${button.textContent!.trim()}`;
  previews.update();
}

/** The URL is the source of truth for the filter, so it survives Back and can be shared. */
function writeUrl(hash = location.hash) {
  const next = new URL(location.href);
  if (category === 'all') next.searchParams.delete('category');
  else next.searchParams.set('category', category);
  next.hash = hash;
  history.replaceState(history.state, '', next);
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    applyFilter(button.dataset.filter!);
    writeUrl();
  });
}

// --- Initial state, and restoring position on return ---

toolbar.hidden = false;
applyFilter(new URLSearchParams(location.search).get('category'));

const viaReturnLink = location.hash === RETURN_HASH;
const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (viaReturnLink) writeUrl('');
if (viaReturnLink || navigation?.type === 'back_forward') {
  const saved = loadState();
  if (saved?.category === category) {
    // Cards reserve their media height, so the layout is already final here.
    window.scrollTo({ top: saved.scrollY, behavior: 'instant' });
  }
}

window.addEventListener('pagehide', () => saveState({ category, scrollY: window.scrollY }));
