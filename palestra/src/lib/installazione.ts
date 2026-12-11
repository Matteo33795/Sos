// Gestione dell'installazione della PWA sulla schermata Home.
//
// Su Android/Chrome il browser emette "beforeinstallprompt" quando l'app è
// installabile: lo intercettiamo subito (anche prima che React parta) per
// poter mostrare un nostro pulsante "Installa l'app".

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let eventoInstallazione: BeforeInstallPromptEvent | null = null
const ascoltatori = new Set<() => void>()

function notifica() {
  ascoltatori.forEach((f) => f())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    eventoInstallazione = e as BeforeInstallPromptEvent
    notifica()
  })
  window.addEventListener('appinstalled', () => {
    eventoInstallazione = null
    notifica()
  })
}

export function onCambioInstallazione(f: () => void) {
  ascoltatori.add(f)
  return () => {
    ascoltatori.delete(f)
  }
}

export function installabileOra() {
  return eventoInstallazione !== null
}

export async function installa(): Promise<boolean> {
  if (!eventoInstallazione) return false
  await eventoInstallazione.prompt()
  const { outcome } = await eventoInstallazione.userChoice
  eventoInstallazione = null
  notifica()
  return outcome === 'accepted'
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

export const giaInstallata =
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true)

export const isIOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
export const isAndroid = /android/i.test(ua)

/** Browser "interni" di altre app (WhatsApp, Instagram, Facebook...), dove non si può installare. */
export const isBrowserInterno =
  /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)/i.test(ua) ||
  (isIOS && /CriOS|FxiOS|EdgiOS|GSA\//i.test(ua))
