import { useEffect, useState, type ReactNode } from 'react'
import {
  giaInstallata,
  installa,
  installabileOra,
  isAndroid,
  isBrowserInterno,
  isIOS,
  onCambioInstallazione,
} from '../lib/installazione'

/** Riquadro che guida l'installazione dell'app sulla schermata Home. */
export function InstallaApp() {
  const [pronta, setPronta] = useState(installabileOra())
  const [aperto, setAperto] = useState(false)

  useEffect(() => onCambioInstallazione(() => setPronta(installabileOra())), [])

  if (giaInstallata) return null

  if (isBrowserInterno) {
    return (
      <Box>
        <p className="font-semibold">📲 Per installare l'app apri questo link in {isIOS ? 'Safari' : 'Chrome'}</p>
        <p className="mt-1">
          {isIOS
            ? 'Tocca i tre puntini o l’icona in basso e scegli "Apri in Safari".'
            : 'Tocca i tre puntini ⋮ in alto a destra e scegli "Apri in Chrome" (o "Apri nel browser").'}
        </p>
      </Box>
    )
  }

  if (pronta) {
    return (
      <button
        type="button"
        onClick={() => installa()}
        className="mb-4 w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-sm"
      >
        📲 Installa l'app sul telefono
      </button>
    )
  }

  if (isIOS) {
    return (
      <Box>
        <p className="font-semibold">📲 Installa l'app sull'iPhone</p>
        <p className="mt-1">
          In Safari tocca <b>Condividi</b> (il quadrato con la freccia ↑) e poi <b>Aggiungi alla schermata Home</b>.
        </p>
      </Box>
    )
  }

  if (isAndroid) {
    return (
      <Box>
        <button type="button" onClick={() => setAperto(!aperto)} className="w-full text-left font-semibold">
          📲 Come installare l'app {aperto ? '▲' : '▼'}
        </button>
        {aperto && (
          <p className="mt-1">
            In Chrome tocca i tre puntini <b>⋮</b> in alto a destra e scegli <b>Installa app</b> oppure{' '}
            <b>Aggiungi a schermata Home</b>. Se non compare, ricarica la pagina e attendi qualche secondo.
          </p>
        )}
      </Box>
    )
  }

  return null
}

function Box({ children }: { children: ReactNode }) {
  return <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{children}</div>
}
