import { useEffect, useState } from 'react'
import { Messaggio } from '../components/ui'
import { InvitaStaff } from '../components/InvitaStaff'
import { useAuth } from '../context/AuthContext'
import { useImpostazioni } from '../context/ImpostazioniContext'
import { attivaNotifiche, disattivaNotifiche, pushConfigurato, pushSupportato, statoIscrizione } from '../lib/push'
import { supabase } from '../lib/supabase'
import { oggi } from '../lib/date'
import type { ClienteStato } from '../lib/types'

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
const isInstallata =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export function ImpostazioniPage() {
  const { user, signOut } = useAuth()
  const { giorniPreavviso, salvaGiorniPreavviso } = useImpostazioni()
  const [iscritto, setIscritto] = useState(false)
  const [occupato, setOccupato] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'info' | 'errore' | 'avviso'; testo: string } | null>(null)
  const [preavviso, setPreavviso] = useState(String(giorniPreavviso))

  useEffect(() => setPreavviso(String(giorniPreavviso)), [giorniPreavviso])

  useEffect(() => {
    if (pushSupportato) statoIscrizione().then(setIscritto)
  }, [])

  async function toggleNotifiche() {
    if (!user) return
    setOccupato(true)
    setEsito(null)
    const r = iscritto ? await disattivaNotifiche() : await attivaNotifiche(user.id)
    setOccupato(false)
    if (r.error) setEsito({ tipo: 'errore', testo: r.error })
    else {
      setIscritto(!iscritto)
      setEsito({
        tipo: 'info',
        testo: iscritto ? 'Notifiche disattivate su questo dispositivo.' : 'Notifiche attivate ✅ Prova il pulsante qui sotto.',
      })
    }
  }

  async function notificaDiProva() {
    setOccupato(true)
    setEsito(null)
    const { data, error } = await supabase.rpc('controlla_scadenze', { prova: true })
    setOccupato(false)
    if (error) setEsito({ tipo: 'errore', testo: error.message })
    else if (data === 'non_configurato')
      setEsito({ tipo: 'avviso', testo: 'Il server delle notifiche non è ancora collegato (README, punto 4.3).' })
    else setEsito({ tipo: 'info', testo: 'Richiesta inviata: la notifica dovrebbe arrivare entro qualche secondo.' })
  }

  async function salvaPreavviso() {
    const n = Number(preavviso)
    if (!Number.isInteger(n) || n < 0 || n > 60) {
      setEsito({ tipo: 'errore', testo: 'Inserisci un numero di giorni tra 0 e 60.' })
      return
    }
    const r = await salvaGiorniPreavviso(n)
    setEsito(r.error ? { tipo: 'errore', testo: r.error } : { tipo: 'info', testo: 'Preavviso salvato.' })
  }

  async function esportaCsv() {
    const { data, error } = await supabase.from('clienti_stato').select('*').order('cognome')
    if (error) return setEsito({ tipo: 'errore', testo: error.message })
    const righe = (data ?? []) as ClienteStato[]
    const intestazione = ['Cognome', 'Nome', 'Telefono', 'Email', 'Abbonamento', 'Inizio', 'Scadenza', 'Importo', 'Pagato', 'Note']
    const csv = [intestazione, ...righe.map((c) => [
      c.cognome, c.nome, c.telefono, c.email, c.tipo, c.data_inizio, c.data_scadenza,
      c.importo, c.pagato == null ? '' : c.pagato ? 'sì' : 'no', c.note,
    ])]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `clienti-palestra-${oggi()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4 p-4">
      {esito && <Messaggio tipo={esito.tipo}>{esito.testo}</Messaggio>}

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">🔔 Notifiche su questo telefono</h2>
        <p className="text-sm text-slate-600">
          Ogni mattina ricevi un riepilogo degli abbonamenti che scadono oggi
          {giorniPreavviso === 1 ? ', domani' : giorniPreavviso > 1 ? `, tra ${giorniPreavviso} giorni` : ''} o che sono
          scaduti ieri senza rinnovo. Arriva anche ad app chiusa.
        </p>

        {!pushSupportato ? (
          isIOS && !isInstallata ? (
            <Messaggio tipo="avviso">
              Su iPhone le notifiche funzionano solo con l'app installata: in Safari tocca{' '}
              <b>Condividi → Aggiungi alla schermata Home</b>, poi apri l'app dall'icona e torna qui.
            </Messaggio>
          ) : (
            <Messaggio tipo="avviso">Questo browser non supporta le notifiche push.</Messaggio>
          )
        ) : !pushConfigurato ? (
          <Messaggio tipo="avviso">
            Notifiche non ancora configurate su questa installazione (manca VITE_VAPID_PUBLIC_KEY, vedi README).
          </Messaggio>
        ) : (
          <>
            <button
              onClick={toggleNotifiche}
              disabled={occupato}
              className={`w-full rounded-lg py-2.5 text-sm font-semibold disabled:opacity-60 ${
                iscritto ? 'bg-slate-100 text-slate-700' : 'bg-brand-600 text-white'
              }`}
            >
              {iscritto ? '🔕 Disattiva notifiche' : '🔔 Attiva notifiche'}
            </button>
            {iscritto && (
              <button
                onClick={notificaDiProva}
                disabled={occupato}
                className="w-full rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                Invia notifica di prova
              </button>
            )}
          </>
        )}
      </section>

      <InvitaStaff />

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">⏳ Preavviso</h2>
        <p className="text-sm text-slate-600">Quanti giorni prima della scadenza vuoi essere avvisato.</p>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={preavviso}
            onChange={(e) => setPreavviso(e.target.value)}
            className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
          <span className="self-center text-sm text-slate-600">giorni</span>
          <button onClick={salvaPreavviso} className="ml-auto rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white">
            Salva
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">📄 Dati</h2>
        <button onClick={esportaCsv} className="w-full rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-700">
          Esporta clienti (Excel / CSV)
        </button>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-600">
          Accesso come <b>{user?.email}</b>
        </p>
        <button onClick={() => signOut()} className="mt-3 w-full rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-red-600">
          Esci
        </button>
      </section>
    </div>
  )
}
