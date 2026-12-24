# Portfolio V2

Recruiter-first portfolio, built as a static site with [Astro](https://astro.build).
**Status: functional skeleton.** All projects, text and media are placeholders, and the visual design is not final.

`content/` holds the text and image inventory from the old site. The site does not read from it.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (Node 22.23.4 or later) |
| `npm run dev` | Local site at http://localhost:4321 |
| `npm run build` | Build to `dist/` |
| `npm run check` | Type check |
| `npm test` | Browser tests against `dist/` (build first; needs `npx playwright install chromium` once) |
| `npm run placeholders` | Regenerate placeholder media (needs ffmpeg) |

Set `BASE_PATH=/Portfolio` when building for a sub-path, such as a GitHub Pages project site.

## Replacing placeholders

- **Projects:** one Markdown file each in `src/content/projects/`. The file name becomes the URL. Fields are defined in `src/content.config.ts`, and a missing or invalid field fails the build.
- **Categories, name, role, summary, contact links, CV file:** `src/config/site.ts`
- **Bio and background:** `src/pages/index.astro`
- **CV page:** `src/pages/cv.astro`
- **Key frames and gallery images:** `src/assets/` (resized automatically)
- **Preview clips:** `public/media/`, as WebM and MP4. Keep them short, silent and small.
- **Before launch:** set `noindex` to `false` in `src/config/site.ts`.

## Behaviour

- **Filters** are stored in the URL (`?category=…`), so they can be shared.
- **Returning** from a project restores the filter and scroll position, through browser Back or "Back to works".
- **Previews with a mouse:** a project's clip plays only while its card is hovered, or focused by keyboard.
- **Previews on touch screens:** the project closest to the viewport centre plays, if at least half its media is on screen. Side-by-side cards on tablets are equally close, so the left one plays while the row is below the centre and the right one once it has moved above.
- **Pause previews** appears on touch screens and is remembered. For visitors who prefer reduced motion, it appears on every device and previews start off.
