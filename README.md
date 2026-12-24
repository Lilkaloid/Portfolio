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

## Managing projects

Each project is one Markdown file in `src/content/projects/`. To add one, copy `_template.md`, rename the copy (the file name becomes the web address) and fill it in. To remove one, delete its file.

**Order**

- Projects are sorted newest first by `year`, then `month` (optional, 1–12), then title.
- To place one project by hand, add `order` to its file: `order: 1` puts it first, `order: 2` second. The others keep their date order around it. Delete the line to go back to sorting by date.
- To reverse the default, set `projectOrder` to `'oldest-first'` in `src/config/site.ts`.

**Optional content**

- Required: `title`, `category`, `year`, `contribution`, `keyFrame`, `keyFrameAlt`. The build stops with a message if one is missing.
- Optional: `role`, `team`, `tools`, `video`, `gallery`, `links`, and all text below the second `---`. Leave a field blank or delete it, and it disappears from the page without a gap.
- Text sections are `##` headings. A heading with nothing under it is hidden, so unfinished sections can stay in the file. Add, rename or reorder headings freely.
- `project-01` is a full example, `project-07` is partly filled in, and `project-08` has only the required fields.

## Replacing placeholders

- **Projects:** see above. Fields are defined in `src/content.config.ts`.
- **Categories, name, role, summary, contact links, CV file:** `src/config/site.ts`
- **Bio and background:** `src/pages/index.astro`
- **CV page:** `src/pages/cv.astro`
- **Key frames and gallery images:** `src/assets/`. Use the original files, ideally 2240 px wide or more; smaller versions are made automatically.
- **Preview clips:** `public/media/`, as WebM, MP4 or both. Keep them short, silent and small, because they are not compressed for you.
- **After replacing placeholders:** some tests check the placeholder projects by name and need updating too.
- **Before launch:** work through [docs/pre-launch-review.md](docs/pre-launch-review.md), which covers open security warnings, remaining tests and launch settings.

## Behaviour

- **Filters** are stored in the URL (`?category=…`), so they can be shared.
- **Returning** from a project restores the filter and scroll position, through browser Back or "Back to works".
- **Previews with a mouse:** a project's clip plays only while its card is hovered, or focused by keyboard.
- **Previews on touch screens:** the project closest to the viewport centre plays, if at least half its media is on screen. Side-by-side cards on tablets are equally close, so the left one plays while the row is below the centre and the right one once it has moved above.
- **Pause previews** appears on touch screens and is remembered. For visitors who prefer reduced motion, it appears on every device and previews start off.
