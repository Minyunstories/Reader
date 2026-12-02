import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the app runs from a GitHub Pages project folder.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png', 'favicon.png'],
      manifest: {
        name: 'Reader',
        short_name: 'Reader',
        description: 'Deine Geschichten, dein Lesestand, neue Kapitel.',
        lang: 'de',
        start_url: './',
        // Android: Teilen → Reader opens the app with the shared link (src/ui/share.ts).
        share_target: { action: './', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0C1118',
        theme_color: '#0C1118',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
