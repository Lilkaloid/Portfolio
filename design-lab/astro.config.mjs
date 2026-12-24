// Config for the Design Lab only: `npm run lab` and `npm run lab:build`.
// The production config (../astro.config.mjs) never refers to this folder, so
// `npm run build` cannot include any of it.
import { defineConfig } from 'astro/config';
import production from '../astro.config.mjs';

const designLab = {
  name: 'design-lab',
  hooks: {
    'astro:config:setup': ({ injectRoute, injectScript }) => {
      injectRoute({ pattern: '/design-lab', entrypoint: new URL('./lab.astro', import.meta.url) });
      // Lets the lab style a page before its first paint. Does nothing outside the lab.
      injectScript('head-inline', 'try { if (parent !== window) parent.designLab.attach(window); } catch {}');
    },
  },
};

export default defineConfig({
  ...production,
  outDir: './dist-lab',
  integrations: [...(production.integrations ?? []), designLab],
});
