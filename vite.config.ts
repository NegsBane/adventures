import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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
})
