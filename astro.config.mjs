import { defineConfig } from 'astro/config';

// BASE_PATH lets the same code run at a domain root ("/") or under a
// sub-path such as "/Portfolio" on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
  // Keep styles inside each page, as they were when they were small enough for Astro to
  // do so by default: no extra request, and the same loading order.
  build: { inlineStylesheets: 'always' },
});
