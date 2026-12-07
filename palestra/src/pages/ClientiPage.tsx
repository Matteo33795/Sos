import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ClienteRiga } from '../components/ClienteRiga'
import { Messaggio, inputClass } from '../components/ui'
import { useImpostazioni } from '../context/ImpostazioniContext'
import { STILE_STATO, statoDa, type Stato } from '../lib/stato'
import { useClientiStato } from '../lib/useClientiStato'

const FILTRI: { valore: Stato | 'tutti'; etichetta: string }[] = [
  { valore: 'tutti', etichetta: 'Tutti' },
  { valore: 'attivo', etichetta: STILE_STATO.attivo.etichetta },
  { valore: 'in_scadenza', etichetta: STILE_STATO.in_scadenza.etichetta },
  { valore: 'scaduto', etichetta: STILE_STATO.scaduto.etichetta },
  { valore: 'nessuno', etichetta: 'Senza abbon.' },
]

export function ClientiPage() {
  const { clienti, loading, error } = useClientiStato()
  const { giorniPreavviso } = useImpostazioni()
  const [params, setParams] = useSearchParams()
  const [ricerca, setRicerca] = useState('')
  const filtro = (params.get('filtro') as Stato | 'tutti' | null) ?? 'tutti'

  const filtrati = useMemo(() => {
    const q = ricerca.trim().toLowerCase()
    return clienti.filter((c) => {
      if (filtro !== 'tutti' && statoDa(c.data_scadenza, giorniPreavviso) !== filtro) return false
      if (!q) return true
      return [c.nome, c.cognome, `${c.nome} ${c.cognome}`, `${c.cognome} ${c.nome}`, c.telefono ?? '', c.email ?? '']
        .some((v) => v.toLowerCase().includes(q))
    })
  }, [clienti, filtro, ricerca, giorniPreavviso])

  return (
    <div className="p-4 pb-20">
      <input
        type="search"
        value={ricerca}
        onChange={(e) => setRicerca(e.target.value)}
        placeholder="🔍 Cerca per nome, telefono, email"
        className={inputClass}
      />

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTRI.map((f) => (
          <button
            key={f.valore}
            onClick={() => setParams(f.valore === 'tutti' ? {} : { filtro: f.valore }, { replace: true })}
            className={`flex-shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
              filtro === f.valore ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 shadow-sm'
            }`}
          >
            {f.etichetta}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {error && <Messaggio tipo="errore">Errore nel caricamento: {error}</Messaggio>}
        {loading ? (
          <p className="p-6 text-center text-slate-500">Caricamento...</p>
        ) : filtrati.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            {clienti.length === 0 ? 'Nessun cliente inserito.' : 'Nessun cliente trovato.'}
          </p>
        ) : (
          <>
            <p className="mb-2 px-1 text-xs text-slate-500">
              {filtrati.length} {filtrati.length === 1 ? 'cliente' : 'clienti'}
            </p>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl shadow-sm">
              {filtrati.map((c) => (
                <ClienteRiga key={c.id} cliente={c} />
              ))}
            </ul>
          </>
        )}
      </div>

      <Link
        to="/clienti/nuovo"
        className="fixed bottom-20 right-4 z-10 mb-[env(safe-area-inset-bottom)] rounded-full bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg"
      >
        + Nuovo cliente
      </Link>
    </div>
  )
}
