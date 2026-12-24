# Design Lab

A private editor for trying colors, type, spacing, borders, grid texture and motion on the real pages.
It never changes the site: drafts stay in your browser until someone puts approved values into the tokens
at the top of `src/styles/global.css`.

| Command | What it does |
|---|---|
| `npm run lab` | Opens the lab with live reload at `http://localhost:4321/design-lab/` |
| `npm run lab:build` | Private build in `dist-lab/`. Do not deploy this folder. |
| `npm run build && npm run lab:build && npm run lab:test` | Tests, including that production contains nothing from the lab |

- `settings.ts` lists every control and the token it sets. Defaults must match `global.css`; a test checks this.
- `effects.css` holds the button ripple and card lift, which are prototypes and not in the site's code.
- Production uses `astro.config.mjs` in the main folder, which does not refer to this folder. Only
  `design-lab/astro.config.mjs` adds the lab.
