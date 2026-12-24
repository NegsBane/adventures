import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/*
 * Two builds from one config:
 *
 * - `vite build` — the game, for the desktop app (`electron/main.cjs`, `npm run dist:win`).
 * - `vite build --mode web` — the same game as an installable web app (`npm run build:web`),
 *   published to GitHub Pages: a manifest, so the browser offers to install it, and a service
 *   worker that keeps every file of the build, so it plays offline once loaded.
 *
 * Both use relative paths (`base: './'`), so the one build runs at `/` locally, under
 * `/adventures/` on Pages, and at `app://adventures/` in the desktop app.
 */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    ...(mode === 'web' ? [VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.png', 'icon-192.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'Adventures',
        short_name: 'Adventures',
        description: 'An open-world, party-based RPG: build a character, explore a seeded world, gather a party.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#1a1a1a',
        theme_color: '#2a2018',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        /* Everything the game loads, the story's pictures and readings included, for play offline. */
        globPatterns: ['**/*.{js,css,html,json,png,jpg,mp3}'],
        /* The room catalogue alone is four megabytes; the default ceiling is two. */
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024
      }
    })] : [])
  ],
  server: {
    /*
     * Poll for changes rather than trusting the file system's events.
     *
     * The project lives in a OneDrive folder, and there the second of two quick writes to a
     * file is sometimes never reported: Vite kept serving the half-edited module, and the
     * game failed in ways that pointed nowhere near the cause — a dead "Enter" button
     * (`CONSTRUCTION_NAMES is not defined`) and a game that would not start
     * (`withTiers is not defined`), both on 2026-09-29, both with the file on disk correct.
     */
    watch: { usePolling: true, interval: 250 }
  }
}))
