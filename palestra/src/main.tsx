import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './lib/installazione'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'

// Appena e' pronta una versione nuova dell'app la pagina si ricarica da sola;
// in piu' si controlla se ce n'e' una ogni volta che si torna sull'app.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {})
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
