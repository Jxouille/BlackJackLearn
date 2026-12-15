/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Nom du dépôt GitHub : l'app est servie sous https://<pseudo>.github.io/<REPO>/
// Si tu renommes le dépôt, change cette constante (et rien d'autre).
const REPO = 'BlackJackLearn';
const BASE = `/${REPO}/`;

export default defineConfig({
  base: BASE,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt' : la nouvelle version n'est activée que lorsque l'utilisateur
      // clique sur « Recharger » (voir src/ui/components/UpdateToast.tsx).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BlackJackLearn — apprendre le blackjack',
        short_name: 'BlackJack',
        description: 'Apprendre la stratégie de base du blackjack par la logique, hors ligne.',
        lang: 'fr',
        dir: 'ltr',
        // scope et start_url DOIVENT correspondre au sous-chemin GitHub Pages,
        // sinon l'app installée sur l'écran d'accueil ne fonctionne pas hors ligne.
        scope: BASE,
        start_url: BASE,
        id: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b3d2e',
        theme_color: '#0b3d2e',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tout est précaché : l'app fonctionne en mode avion après la 1re visite.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
