import { defineConfig, devices } from '@playwright/test';

// Uses the installed Microsoft Edge (no browser download). One worker, production build on loopback.
const launchOptions = { channel: 'msedge' as const, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] };

export default defineConfig({
  testDir: 'e2e',
  outputDir: '.evidence/playwright',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:3200', trace: 'off', screenshot: 'only-on-failure', launchOptions },
  webServer: { command: 'npm run start', url: 'http://127.0.0.1:3200', reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions, channel: undefined } },
  ],
});
