import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { applyTheme, storedTheme } from './shared/utils/Theme'
import './index.css'

/* Before the first paint, so a dark choice does not open on a white flash. */
applyTheme(storedTheme())

/*
 * Ask the browser to keep the saves. Without this a browser may clear a site's storage to free
 * disk space; with it, it will not without asking. An installed web app is normally granted it,
 * and the desktop app's storage is its own anyway. Asked and not waited on: refused, or
 * unsupported, the game plays the same.
 */
navigator.storage?.persist?.().catch(() => undefined)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
