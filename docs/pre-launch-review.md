# Pre-launch review

Open items to settle once the visual design and real content are final.

## 1. Dependency vulnerabilities

Last checked: 2026-12-24, with Astro 7.5.3 (the newest release).

`npm audit` reports 5 vulnerable packages (2 high, 3 moderate). There is no non-breaking fix yet. All five are one chain: Astro includes SVGO, an SVG optimizer, which uses the packages with the actual flaws.

| Package | Installed | Severity | Problem | Fixed in |
|---|---|---|---|---|
| `domutils` | 3.2.2 | High | Six flaws: very large or deeply nested documents cause slow processing or a crash | 4.1.0 (major version) |
| `css-what` | 7.0.0 | Moderate | Three flaws: deeply nested selectors cause a crash; special characters in selectors are written back unescaped | 8.1.0 (major version) |
| `css-select` | 6.0.0 | High | Uses the two above | 7.0.0 (major version) |
| `svgo` | 4.1.0 | Moderate | Uses the packages above | No fixed release yet |
| `astro` | 7.5.3 | Moderate | Includes `svgo` | No fixed release yet |

Advisories: [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr), [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w), [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762), [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj), [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp), [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff)

### Actual impact: none at present

- **Visitors are not exposed.** The published site is static files, and none of these packages are in it.
- **The build does not use them.** Astro loads SVGO only if `svgoOptimizer` is set in `astro.config.mjs`, and it is not. With `svgo`, `css-select`, `css-what` and `domutils` deleted, the site still builds and the output is identical.
- **This changes if** someone turns on `svgoOptimizer`. Even then, the flaws need a malicious or extreme SVG file, so the risk is limited to processing SVGs from people you don't trust.

### Recommended actions before launch

1. Run `npm outdated`, `npm update`, then `npm audit`. If Astro or SVGO has released a fix by then, this picks it up.
2. If the warnings remain, accept them and launch. They do not affect the site.
3. Only if a clean audit is required, add this to `package.json`, run `npm install`, and test again. It forces versions SVGO has not declared support for, so remove it once Astro updates. A trial on 2026-12-24 cleared all warnings and passed the build and all tests.

   ```json
   "overrides": { "css-select": "^7.0.0", "css-what": "^8.1.0", "domutils": "^4.1.2" }
   ```

Do **not** run `npm audit fix --force`. It downgrades Astro by two major versions, to 5.15.9.

### Newer versions held back on purpose

| Package | Installed | Newest | Why |
|---|---|---|---|
| `@playwright/test`, `playwright-core` | 1.63.0 | 1.66.1 | Test tools only. Pinned to match each other and the test browser; update both together. |
| `typescript` | 6.0.3 | 7.1.2 | Major version. Astro's type checker supports only 5 and 6. |
| `@types/node` | 22.20.8 | 26.6.12 | Should match the Node version in use (22). |

## 2. Testing still to do

Tested so far: Chromium (real browser; phones simulated), Firefox 153 and WebKitGTK 2.52 on Linux (real engines; touch simulated). WebKitGTK is related to Safari but is not Safari.

- [ ] **Safari on Mac:** previews play on hover, and again on a second hover; Back and "Back to works" restore filter and position.
- [ ] **iPhone and iPad:** previews play while scrolling, and again when scrolling back; Low Power Mode falls back to key frames; the sticky header behaves; Back and the swipe-back gesture restore position; rotation works.
- [ ] **Performance with real media:** loading speed on a phone connection, preview clip sizes, image quality.
- [ ] **Accessibility:** VoiceOver and keyboard-only use, color contrast in the final design, alt text for every real image, reduced motion. Automated checks pass on the placeholders, but they cannot judge these.

## 3. Before going live

- [ ] Replace all placeholders: `src/config/site.ts`, `src/content/projects/`, `src/pages/index.astro` (bio), `src/pages/cv.astro`, media.
- [ ] Decide on video support. Each project takes one silent, self-hosted clip; YouTube, Vimeo, sound and several videos per project are not supported yet.
- [ ] Update the tests that check placeholder projects by name.
- [ ] Add a favicon.
- [ ] Set `noindex` to `false` in `src/config/site.ts` so search engines can list the site.
