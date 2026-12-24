// `npm run build && npm run lab:build && npm run lab:test`
import { defineConfig, devices } from '@playwright/test';

const lab = 'http://localhost:4322';

export default defineConfig({
  testDir: 'tests',
  outputDir: '../test-results/design-lab',
  fullyParallel: true,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 900 }, baseURL: `${lab}/` },
  webServer: {
    command: 'npm run preview -- --config design-lab/astro.config.mjs --port 4322 --ignore-lock',
    cwd: '..', url: `${lab}/design-lab/`, reuseExistingServer: false,
  },
});
