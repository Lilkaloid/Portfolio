// On pages other than the overview, point links to the overview at the filter
// the visitor last used. Without JS or saved state they stay plain links.
import { loadState, RETURN_HASH } from './overview-state';

const state = loadState();
if (state) {
  const selector = 'a[data-return-link], a[data-overview-link]';
  for (const link of document.querySelectorAll<HTMLAnchorElement>(selector)) {
    const target = new URL(link.href);
    if (state.category !== 'all') target.searchParams.set('category', state.category);
    if ('returnLink' in link.dataset) target.hash = RETURN_HASH;
    link.href = target.href;
  }
}
