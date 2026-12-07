import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AbbonamentoCampi,
  datiDaAbbonamento,
  datiIniziali,
  versoDatabase,
  type DatiAbbonamento,
} from '../components/AbbonamentoCampi'
import { Messaggio } from '../components/ui'
import { aggiungiGiorni, formatta, oggi } from '../lib/date'
import { supabase } from '../lib/supabase'
import type { Abbonamento, Cliente } from '../lib/types'

// /abbonamenti/nuovo?cliente=ID   → nuovo abbonamento o rinnovo
// /abbonamenti/:id/modifica       → modifica
export function AbbonamentoFormPage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const [clienteId, setClienteId] = useState<string | null>(params.get('cliente'))
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [dati, setDati] = useState<DatiAbbonamento | null>(null)
  const [rinnovoDi, setRinnovoDi] = useState<Abbonamento | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [salvataggio, setSalvataggio] = useState(false)

  useEffect(() => {
    async function carica() {
      if (id) {
        const { data } = await supabase.from('abbonamenti').select('*').eq('id', id).maybeSingle()
        const a = data as Abbonamento | null
        if (!a) return setError('Abbonamento non trovato.')
        setClienteId(a.cliente_id)
        setDati(datiDaAbbonamento(a))
        return
      }
      const cid = params.get('cliente')
      if (!cid) return setError('Cliente non indicato.')
      // Rinnovo: stesso tipo dell'ultimo abbonamento, che parte dal giorno
      // dopo la sua scadenza (o da oggi, se è già scaduto).
      const { data } = await supabase
        .from('abbonamenti')
        .select('*')
        .eq('cliente_id', cid)
        .order('data_scadenza', { ascending: false })
        .limit(1)
      const ultimo = (data?.[0] ?? null) as Abbonamento | null
      if (ultimo) {
        const giornoDopo = aggiungiGiorni(ultimo.data_scadenza, 1)
        const inizio = giornoDopo > oggi() ? giornoDopo : oggi()
        const nuovi = datiIniziali(inizio, ultimo.tipo)
        setRinnovoDi(ultimo)
        setDati({ ...nuovi, importo: ultimo.importo != null ? String(ultimo.importo) : '' })
      } else {
        setDati(datiIniziali())
      }
    }
    carica()
  }, [id, params])

  useEffect(() => {
    if (!clienteId) return
    supabase
      .from('clienti')
      .select('*')
      .eq('id', clienteId)
      .maybeSingle()
      .then(({ data }) => setCliente(data as Cliente | null))
  }, [clienteId])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!dati || !clienteId) return
    const riga = versoDatabase(dati)
    if (typeof riga === 'string') {
      setError(riga)
      return
    }
    setSalvataggio(true)
    const { error } = id
      ? await supabase.from('abbonamenti').update(riga).eq('id', id)
      : await supabase.from('abbonamenti').insert({ ...riga, cliente_id: clienteId })
    setSalvataggio(false)
    if (error) setError(error.message)
    else navigate(`/clienti/${clienteId}`, { replace: true })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-4">
      <div>
        <h2 className="text-lg font-semibold">
          {id ? 'Modifica abbonamento' : rinnovoDi ? 'Rinnovo abbonamento' : 'Nuovo abbonamento'}
        </h2>
        {cliente && (
          <p className="text-sm text-slate-500">
            {cliente.nome} {cliente.cognome}
          </p>
        )}
        {rinnovoDi && (
          <p className="mt-1 text-xs text-slate-500">
            Precedente: {rinnovoDi.tipo}, valido fino al {formatta(rinnovoDi.data_scadenza)}
          </p>
        )}
      </div>

      {dati && (
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <AbbonamentoCampi dati={dati} onChange={setDati} />
        </div>
      )}

      {error && <Messaggio tipo="errore">{error}</Messaggio>}

      <div className="flex gap-2">
        <button type="button" onClick={() => navigate(-1)} className="flex-1 rounded-lg bg-slate-100 py-3 text-sm font-semibold text-slate-700">
          Annulla
        </button>
        <button
          type="submit"
          disabled={salvataggio || !dati}
          className="flex-1 rounded-lg bg-brand-600 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {salvataggio ? 'Salvataggio...' : 'Salva'}
        </button>
      </div>
    </form>
  )
}
