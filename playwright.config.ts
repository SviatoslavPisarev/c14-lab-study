import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use a Chromium that is already installed.
const use = { baseURL: 'http://localhost:4173', launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } };
export default defineConfig({
  testDir: 'tests', testMatch: '*.spec.ts', fullyParallel: true, timeout: 60_000, reporter: 'list',
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    { name: 'phone', use: { ...use, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'computer', use: { ...use, viewport: { width: 1280, height: 800 } } },
    // Safari's engine, with an iPhone's screen. Set WEBKIT=1 after npx playwright install webkit.
    ...(process.env.WEBKIT ? [{ name: 'iphone', use: { ...devices['iPhone 15'], baseURL: use.baseURL } }] : []),
  ],
});
