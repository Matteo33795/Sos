import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Compatibile anche con telefoni Android/iPhone non aggiornatissimi.
  build: { target: ['es2019', 'chrome70', 'safari13'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // La registrazione del service worker e' fatta in src/main.tsx, che
      // ricarica la pagina appena e' disponibile una versione nuova.
      injectRegister: null,
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Palestra - Scadenze abbonamenti',
        short_name: 'Palestra',
        description: 'Scadenze degli abbonamenti della palestra, con notifiche',
        theme_color: '#064e3b',
        background_color: '#064e3b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Le pagine (HTML) vengono sempre chieste prima alla rete: cosi' chi
        // apre l'app vede subito l'ultima versione pubblicata. La copia in
        // memoria si usa solo senza connessione.
        globPatterns: ['**/*.{js,css,svg,png,ico}'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: { cacheName: 'pagine', networkTimeoutSeconds: 4 },
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith('supabase.co'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
        ],
      },
    }),
  ],
})
