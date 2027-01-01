import { rmSync } from 'node:fs'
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
 * - `vite build --mode v1` — version 1: the same game without the live world, on its flat map and
 *   with fights in turns. Published beside the other, in `v1/`, and installable by itself. It
 *   shares the saves, because a browser keeps them for the whole site.
 *
 * All use relative paths (`base: './'`), so the one build runs at `/` locally, under
 * `/adventures/` on Pages, and at `app://adventures/` in the desktop app.
 */
export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    __VERSION_ONE__: mode === 'v1',
    __OTHER_VERSION__: JSON.stringify(mode === 'web' ? './v1/' : mode === 'v1' ? '../' : '')
  },
  ...(mode === 'v1' ? { build: { outDir: 'dist/v1', emptyOutDir: true } } : {}),
  plugins: [
    react(),
    ...(mode === 'v1' ? [{
      name: 'version-one',
      transformIndexHtml: (html: string) => html.replace('<title>Adventures</title>', '<title>Adventures, version 1</title>'),
      /* The engine's six megabytes, which it never loads. */
      writeBundle: () => rmSync('dist/v1/world', { recursive: true, force: true })
    }] : []),
    ...(mode === 'web' || mode === 'v1' ? [VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.png', 'icon-192.png', 'icon-maskable-512.png'],
      manifest: {
        name: mode === 'v1' ? 'Adventures, version 1' : 'Adventures',
        short_name: mode === 'v1' ? 'Adventures 1' : 'Adventures',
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
        /* Version 1 answers for itself: without this, its address would open version 2 offline and on. */
        navigateFallbackDenylist: [/\/v1(\/|$)/],
        /* Everything the game loads, the story's pictures and readings included, for play offline. */
        globPatterns: ['**/*.{js,css,html,json,png,jpg,mp3,wasm,ntpak}'],
        /* The world's models are too much to fetch ahead. What a place needed once stays: the parts are
           named by what is in them, so none ever goes stale. */
        runtimeCaching: [{
          urlPattern: /\/world\/\w+\.parts\//,
          handler: 'CacheFirst',
          options: { cacheName: 'world-parts', cacheableResponse: { statuses: [200] } }
        }],
        /* The room catalogue alone is four megabytes, and the engine eight; the default ceiling is two. */
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024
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
