import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: false,
  workers: 2,
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'ar-AE',
    timezoneId: 'Asia/Dubai',
    launchOptions: { executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium' },
  },
  projects: [
    { name: 'iphone-13', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
});
