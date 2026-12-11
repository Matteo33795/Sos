import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ClienteRiga } from '../components/ClienteRiga'
import { InstallaApp } from '../components/InstallaApp'
import { Messaggio } from '../components/ui'
import { useImpostazioni } from '../context/ImpostazioniContext'
import { giorniA } from '../lib/date'
import { pushConfigurato, pushSupportato, statoIscrizione } from '../lib/push'
import { statoDa } from '../lib/stato'
import { useClientiStato } from '../lib/useClientiStato'

// Gli scaduti da più di così tanti giorni non vengono più mostrati qui
// (restano visibili nella pagina Clienti con il filtro "Scaduti").
const GIORNI_SCADUTI_RECENTI = 30

export function ScadenzePage() {
  const { clienti, loading, error } = useClientiStato()
  const { giorniPreavviso } = useImpostazioni()
  const [notificheAttive, setNotificheAttive] = useState(true)

  useEffect(() => {
    if (pushSupportato && pushConfigurato) statoIscrizione().then(setNotificheAttive)
  }, [])

  const { inScadenza, scadutiRecenti, conteggi } = useMemo(() => {
    const inScadenza = clienti
      .filter((c) => statoDa(c.data_scadenza, giorniPreavviso) === 'in_scadenza')
      .sort((a, b) => a.data_scadenza!.localeCompare(b.data_scadenza!))
    const scaduti = clienti.filter((c) => statoDa(c.data_scadenza, giorniPreavviso) === 'scaduto')
    const scadutiRecenti = scaduti
      .filter((c) => giorniA(c.data_scadenza!) >= -GIORNI_SCADUTI_RECENTI)
      .sort((a, b) => b.data_scadenza!.localeCompare(a.data_scadenza!))
    const attivi = clienti.filter((c) => statoDa(c.data_scadenza, giorniPreavviso) === 'attivo').length
    return {
      inScadenza,
      scadutiRecenti,
      conteggi: { attivi, inScadenza: inScadenza.length, scaduti: scaduti.length },
    }
  }, [clienti, giorniPreavviso])

  // Numerino sull'icona dell'app (dove supportato) con quanti sono da gestire.
  useEffect(() => {
    if (loading) return
    const n = inScadenza.length + scadutiRecenti.length
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>
      clearAppBadge?: () => Promise<void>
    }
    if (n > 0) nav.setAppBadge?.(n).catch(() => {})
    else nav.clearAppBadge?.().catch(() => {})
  }, [loading, inScadenza.length, scadutiRecenti.length])

  if (loading) return <p className="p-6 text-center text-slate-500">Caricamento...</p>

  return (
    <div className="space-y-5 p-4">
      <InstallaApp />
      {error && <Messaggio tipo="errore">Errore nel caricamento: {error}</Messaggio>}

      {pushSupportato && pushConfigurato && !notificheAttive && (
        <Link to="/impostazioni" className="block">
          <Messaggio tipo="avviso">
            🔕 Le notifiche non sono attive su questo telefono. <b>Tocca qui per attivarle.</b>
          </Messaggio>
        </Link>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Contatore valore={conteggi.attivi} etichetta="Attivi" colore="text-emerald-600" filtro="attivo" />
        <Contatore valore={conteggi.inScadenza} etichetta="In scadenza" colore="text-amber-600" filtro="in_scadenza" />
        <Contatore valore={conteggi.scaduti} etichetta="Scaduti" colore="text-red-600" filtro="scaduto" />
      </div>

      <Sezione
        titolo={giorniPreavviso === 0 ? "Scadono oggi" : giorniPreavviso === 1 ? "Scadono oggi o domani" : `Scadono nei prossimi ${giorniPreavviso} giorni`}
        vuoto="Nessun abbonamento in scadenza 🎉"
      >
        {inScadenza.map((c) => (
          <ClienteRiga key={c.id} cliente={c} conWhatsApp />
        ))}
      </Sezione>

      <Sezione
        titolo={`Scaduti negli ultimi ${GIORNI_SCADUTI_RECENTI} giorni`}
        vuoto="Nessun abbonamento scaduto di recente"
      >
        {scadutiRecenti.map((c) => (
          <ClienteRiga key={c.id} cliente={c} conWhatsApp />
        ))}
      </Sezione>

      {clienti.length === 0 && !error && (
        <div className="text-center">
          <p className="mb-3 text-sm text-slate-500">Non hai ancora inserito clienti.</p>
          <Link
            to="/clienti/nuovo"
            className="inline-block rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            + Aggiungi il primo cliente
          </Link>
        </div>
      )}
    </div>
  )
}

function Contatore({
  valore,
  etichetta,
  colore,
  filtro,
}: {
  valore: number
  etichetta: string
  colore: string
  filtro: string
}) {
  return (
    <Link to={`/clienti?filtro=${filtro}`} className="rounded-xl bg-white p-3 text-center shadow-sm">
      <p className={`text-2xl font-bold ${colore}`}>{valore}</p>
      <p className="text-xs text-slate-500">{etichetta}</p>
    </Link>
  )
}

function Sezione({ titolo, vuoto, children }: { titolo: string; vuoto: string; children: ReactNode[] }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">{titolo}</h2>
      {children.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl shadow-sm">{children}</ul>
      ) : (
        <p className="rounded-xl bg-white p-4 text-center text-sm text-slate-500 shadow-sm">{vuoto}</p>
      )}
    </section>
  )
}
