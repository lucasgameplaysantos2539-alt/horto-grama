import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base relativa: funciona no GitHub Pages (/horto-grama/) e em qualquer outro host.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // No APK Android o app já vem instalado: sem service worker.
      disable: process.env.APK === '1',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icone.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Horto · Controle de Grama',
        short_name: 'Horto Grama',
        description: 'Controle de estoque e saída de grama do horto',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f3f7f1',
        theme_color: '#2e7d32',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/auth/, /^\/rest/],
      },
    }),
  ],
  test: { environment: 'node' },
});
