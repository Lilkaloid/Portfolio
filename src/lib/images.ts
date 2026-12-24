// Widths to generate for each layout slot, and how wide that slot is on screen.
// Sources smaller than a listed width are never enlarged.

/** Half-width column: overview cards and galleries. */
export const columnImage = {
  widths: [400, 640, 960, 1280],
  sizes: '(min-width: 44rem) min(50vw, 35rem), 100vw',
};

/** Full content width: the key frame on a project page. */
export const fullImage = {
  widths: [640, 960, 1280, 1920, 2240],
  sizes: '(min-width: 72rem) 70rem, 100vw',
};
