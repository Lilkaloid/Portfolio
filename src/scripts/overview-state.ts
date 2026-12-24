// The overview's last filter and scroll position, kept for this tab only.

export interface OverviewState {
  category: string;
  scrollY: number;
}

/** Hash used by "Back to works" to ask the overview to restore its position. */
export const RETURN_HASH = '#return';
const KEY = 'overview-state';

export function saveState(state: OverviewState) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage blocked: returning still works, just without the saved position.
  }
}

export function loadState(): OverviewState | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as OverviewState) : null;
  } catch {
    return null;
  }
}
