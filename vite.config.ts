import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const THEME_COLOR = '#1d4e89';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // A new version activates on the next load; the page loads no inline script,
      // so registration ships as its own file (CSP `script-src 'self'`).
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Icons and their <link> tags are generated from public/favicon.svg at build time.
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        name: 'WhereIsMyFlight',
        short_name: 'My Flight',
        description:
          'Track the aircraft that will fly your flight: its rotation, position and predicted departure.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: '/index.html',
        // The Proxy's answers are never served from the service worker: the app keeps
        // its own Snapshot of each Tracked Flight (ADR 0005).
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: {
    // `pnpm dev` also starts the Proxy (`dev:proxy`), on the PORT of .env.local (8787 in .env.example).
    proxy: { '/api': 'http://localhost:8787' },
  },
  test: {
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
