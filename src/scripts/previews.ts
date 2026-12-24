// Card previews. At most one video plays at any time; every other card shows
// its key frame.
//
// - With a mouse: the hovered card plays, or the one focused by keyboard.
// - On touch screens, which have no hover: the card closest to the viewport
//   centre plays.

const SETTLE_MS = 120; // ignore quick mouse passes, and wait for scrolling to settle
const MIN_VISIBLE = 0.5; // touch only: share of the media that must be on screen
const STORAGE_KEY = 'previews';

const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export function createPreviews(cards: HTMLElement[], toggle: HTMLButtonElement) {
  let usesMouse = canHover.matches;
  let active: HTMLElement | null = null;
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;
  let choice = storedChoice();
  let timer = 0;

  const videoOf = (card: HTMLElement) => card.querySelector<HTMLVideoElement>('[data-preview]');

  // Hovering is already a choice, so the on/off button only appears where videos
  // would start by themselves, or for visitors who asked for less motion.
  const hasToggle = () => !usesMouse || reducedMotion.matches;
  const enabled = () => !hasToggle() || (choice ?? !reducedMotion.matches);

  function pick(): HTMLElement | null {
    if (!enabled() || document.hidden) return null;
    if (!usesMouse) return findClosest();
    return [hovered, focused].find((card) => card && !card.hidden) ?? null;
  }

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
    // Cards side by side (tablets) are equally close. The first plays while the row
    // is below the centre and the last once it has scrolled above it.
    return row[0].offset >= 0 ? row[0].card : row[row.length - 1].card;
  }

  function stop(card: HTMLElement) {
    delete card.dataset.playing;
    videoOf(card)?.pause();
  }

  function apply() {
    window.clearTimeout(timer);
    const next = pick();
    if (next === active) return;
    if (active) stop(active);
    active = next;
    const video = next && videoOf(next);
    if (!video) return;
    video.muted = true;
    // Rewind here, not when stopping: WebKit can stall on the next play() if a
    // paused video was rewound.
    if (video.currentTime > 0) video.currentTime = 0;
    // If the browser refuses to play, the key frame simply stays visible.
    video.play().catch(() => {});
  }

  function update() {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, SETTLE_MS);
  }

  function renderToggle() {
    toggle.dataset.ready = '';
    toggle.hidden = !hasToggle();
    toggle.textContent = enabled() ? 'Pause previews' : 'Play previews';
  }

  for (const card of cards) {
    // Reveal the video only once frames are really playing, to avoid a blank flash.
    videoOf(card)?.addEventListener('playing', () => {
      if (card === active) card.dataset.playing = '';
      else stop(card);
    });

    card.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      hovered = card;
      update();
    });
    card.addEventListener('pointerleave', () => {
      if (hovered === card) hovered = null;
      apply();
    });
    card.addEventListener('focusin', (event) => {
      if (!(event.target as HTMLElement).matches(':focus-visible')) return;
      focused = card;
      update();
    });
    card.addEventListener('focusout', () => {
      focused = null;
      apply();
    });
  }

  toggle.addEventListener('click', () => {
    choice = !enabled();
    try {
      localStorage.setItem(STORAGE_KEY, choice ? 'on' : 'off');
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
    renderToggle();
    apply();
  });

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('pageshow', update);
  window.addEventListener('pagehide', () => {
    hovered = null; // the mouse may be elsewhere when the visitor comes back
  });
  document.addEventListener('visibilitychange', apply);

  function setMouse(value: boolean) {
    usesMouse = value;
    renderToggle();
    apply();
  }
  canHover.addEventListener('change', () => setMouse(canHover.matches));
  // Some devices with both a touch screen and a mouse report no hover support,
  // so the first real mouse movement also switches to hover.
  window.addEventListener(
    'pointerover',
    (event) => {
      if (!usesMouse && event.pointerType === 'mouse') setMouse(true);
    },
    { capture: true, passive: true },
  );
  reducedMotion.addEventListener('change', () => setMouse(usesMouse));
  renderToggle();

  return { update };
}

/** The visitor's saved on/off choice, or null if they never made one. */
function storedChoice(): boolean | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? stored === 'on' : null;
  } catch {
    return null;
  }
}
