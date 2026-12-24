import { defineConfig } from 'astro/config';

// BASE_PATH lets the same code run at a domain root ("/") or under a
// sub-path such as "/Portfolio" on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
});
