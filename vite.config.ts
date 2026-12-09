import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: { enabled: true, type: 'module' },
      // Only the built app shell (JS/CSS/HTML/icons) is precached — the live
      // booking/job/payment data this app depends on must never be served
      // stale, so no runtimeCaching rule targets the API host. Requests to
      // 34.255.6.62.sslip.io always go straight to the network, same as
      // without a service worker at all.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallbackDenylist: [/^\/admin/],
      },
      manifest: {
        name: 'Urgent Help',
        short_name: 'Urgent Help',
        description: 'Book trusted helpers near you, or earn money helping others.',
        theme_color: '#1E4BB8',
        background_color: '#1E4BB8',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: { port: 5173 },
  build: { outDir: 'dist' },
  test: { environment: 'jsdom' },
});
