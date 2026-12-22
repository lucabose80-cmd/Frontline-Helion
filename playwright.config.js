import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Alle Geräte laufen in Chromium, damit nur ein Browser installiert sein muss.
const phone = (name) => ({ ...devices[name], browserName: 'chromium' });

export default defineConfig({
  testDir: 'tests/smoke',
  forbidOnly: true,
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
  },
  projects: [
    { name: 'iphone-se', use: phone('iPhone SE') },
    { name: 'iphone-13', use: phone('iPhone 13') },
    { name: 'pc', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
  ],
});
