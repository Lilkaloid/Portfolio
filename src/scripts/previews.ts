// Plays the preview of the project closest to the viewport centre; every other
// card shows its key frame. At most one video plays at any time.

const SETTLE_MS = 120; // wait for scrolling to settle before switching
const MIN_VISIBLE = 0.5; // share of the media that must be on screen
const STORAGE_KEY = 'previews';

export function createPreviews(cards: HTMLElement[], toggle: HTMLButtonElement) {
  let active: HTMLElement | null = null;
  let enabled = initialPreference();
  let timer = 0;

  const videoOf = (card: HTMLElement) => card.querySelector<HTMLVideoElement>('[data-preview]');

  function findClosest(): HTMLElement | null {
    const centre = window.innerHeight / 2;
    const candidates = cards
      .filter((card) => !card.hidden)
      .map((card) => {
        const rect = card.querySelector('[data-media]')!.getBoundingClientRect();
        const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
        const offset = rect.top + rect.height / 2 - centre;
        return { card, offset, visible: rect.height ? visible / rect.height : 0 };
      })
      .filter((c) => c.visible >= MIN_VISIBLE);
    if (!candidates.length) return null;

    const nearest = Math.min(...candidates.map((c) => Math.abs(c.offset)));
    const row = candidates.filter((c) => Math.abs(Math.abs(c.offset) - nearest) < 1);
    // Cards side by side are equally close. The first plays while the row is
    // below the centre and the last once it has scrolled above it, so both get a turn.
    return row[0].offset >= 0 ? row[0].card : row[row.length - 1].card;
  }

  function stop(card: HTMLElement) {
    delete card.dataset.playing;
    const video = videoOf(card);
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  }

  function apply() {
    const next = enabled && !document.hidden ? findClosest() : null;
    if (next === active) return;
    if (active) stop(active);
    active = next;
    const video = next && videoOf(next);
    if (!video) return;
    video.muted = true;
    // If the browser refuses autoplay, the key frame simply stays visible.
    video.play().catch(() => {});
  }

  function update() {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, SETTLE_MS);
  }

  function renderToggle() {
    toggle.textContent = enabled ? 'Pause previews' : 'Play previews';
  }

  for (const card of cards) {
    // Reveal the video only once frames are really playing, to avoid a blank flash.
    videoOf(card)?.addEventListener('playing', () => {
      if (card === active) card.dataset.playing = '';
      else stop(card);
    });
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
    renderToggle();
    apply();
  });

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', apply);
  renderToggle();

  return { update };
}

/** An explicit choice wins; otherwise previews are off for reduced-motion visitors. */
function initialPreference(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored === 'on';
  } catch {
    // Fall through to the system setting.
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
