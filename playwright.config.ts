import { defineConfig, devices } from '@playwright/test';

const base = (process.env.BASE_PATH ?? '').replace(/\/$/, '');
const baseURL = `http://localhost:4321${base}/`;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL },
  // Tests run against the production build: run `npm run build` first.
  webServer: { command: 'npm run preview -- --ignore-lock', url: baseURL, reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
