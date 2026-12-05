import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { applyTheme, storedTheme } from './shared/utils/Theme'
import './index.css'

/* Before the first paint, so a dark choice does not open on a white flash. */
applyTheme(storedTheme())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
