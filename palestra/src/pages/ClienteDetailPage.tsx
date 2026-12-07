import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Messaggio, StatoBadge } from '../components/ui'
import { useImpostazioni } from '../context/ImpostazioniContext'
import { linkWhatsApp, messaggioPromemoria, numeroInternazionale } from '../lib/contatti'
import { formatta } from '../lib/date'
import { descriviScadenza, statoDa } from '../lib/stato'
import { supabase } from '../lib/supabase'
import type { Abbonamento, Cliente } from '../lib/types'

export function ClienteDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { giorniPreavviso } = useImpostazioni()
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [abbonamenti, setAbbonamenti] = useState<Abbonamento[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const carica = useCallback(async () => {
    const [c, a] = await Promise.all([
      supabase.from('clienti').select('*').eq('id', id!).maybeSingle(),
      supabase.from('abbonamenti').select('*').eq('cliente_id', id!).order('data_scadenza', { ascending: false }),
    ])
    if (c.error || a.error) setError((c.error ?? a.error)!.message)
    setCliente(c.data as Cliente | null)
    setAbbonamenti((a.data ?? []) as Abbonamento[])
    setLoading(false)
  }, [id])

  useEffect(() => {
    carica()
  }, [carica])

  if (loading) return <p className="p-6 text-center text-slate-500">Caricamento...</p>
  if (!cliente) {
    return (
      <div className="p-4">
        <Messaggio tipo="errore">{error ?? 'Cliente non trovato.'}</Messaggio>
      </div>
    )
  }

  const ultimo = abbonamenti[0] ?? null
  const stato = statoDa(ultimo?.data_scadenza ?? null, giorniPreavviso)
  const wa = cliente.telefono
    ? linkWhatsApp(cliente.telefono, messaggioPromemoria(cliente.nome, ultimo?.data_scadenza ?? null))
    : null
  const tel = cliente.telefono ? numeroInternazionale(cliente.telefono) : null

  async function eliminaCliente() {
    if (!confirm(`Eliminare ${cliente!.nome} ${cliente!.cognome} e tutti i suoi abbonamenti?`)) return
    const { error } = await supabase.from('clienti').delete().eq('id', cliente!.id)
    if (error) alert(error.message)
    else navigate('/clienti', { replace: true })
  }

  async function eliminaAbbonamento(a: Abbonamento) {
    if (!confirm(`Eliminare l'abbonamento ${a.tipo} (fino al ${formatta(a.data_scadenza)})?`)) return
    const { error } = await supabase.from('abbonamenti').delete().eq('id', a.id)
    if (error) alert(error.message)
    else carica()
  }

  return (
    <div className="space-y-4 p-4">
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900">
              {cliente.nome} {cliente.cognome}
            </h2>
            {cliente.telefono && <p className="text-sm text-slate-600">{cliente.telefono}</p>}
            {cliente.email && <p className="truncate text-sm text-slate-600">{cliente.email}</p>}
          </div>
          <Link to={`/clienti/${cliente.id}/modifica`} className="text-sm font-medium text-brand-600">
            Modifica
          </Link>
        </div>
        {cliente.note && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{cliente.note}</p>}

        {(tel || cliente.email) && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-50 py-2 text-center text-sm font-medium text-emerald-700">
                💬 WhatsApp
              </a>
            )}
            {tel && (
              <a href={`tel:+${tel}`} className="rounded-lg bg-slate-100 py-2 text-center text-sm font-medium text-slate-700">
                📞 Chiama
              </a>
            )}
            {cliente.email && (
              <a href={`mailto:${cliente.email}`} className="rounded-lg bg-slate-100 py-2 text-center text-sm font-medium text-slate-700">
                ✉️ Email
              </a>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Abbonamento attuale</h3>
          <StatoBadge stato={stato} />
        </div>
        {ultimo ? (
          <p className="mt-1 text-sm text-slate-600">
            {ultimo.tipo} · dal {formatta(ultimo.data_inizio)} al <b>{formatta(ultimo.data_scadenza)}</b>
            <br />
            {descriviScadenza(ultimo.data_scadenza)}
            {!ultimo.pagato && <span className="ml-1 font-medium text-red-600">· Da pagare</span>}
          </p>
        ) : (
          <p className="mt-1 text-sm text-slate-500">Nessun abbonamento registrato.</p>
        )}
        <Link
          to={`/abbonamenti/nuovo?cliente=${cliente.id}`}
          className="mt-3 block rounded-lg bg-brand-600 py-2.5 text-center text-sm font-semibold text-white"
        >
          {ultimo ? '🔄 Rinnova abbonamento' : '+ Aggiungi abbonamento'}
        </Link>
      </div>

      {abbonamenti.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Storico</h3>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-sm">
            {abbonamenti.map((a) => (
              <li key={a.id} className="flex items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">
                    {a.tipo}
                    {a.importo != null && <span className="font-normal text-slate-500"> · € {Number(a.importo).toFixed(2)}</span>}
                    {!a.pagato && <span className="ml-1 text-xs font-medium text-red-600">da pagare</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatta(a.data_inizio)} → {formatta(a.data_scadenza)}
                  </p>
                  {a.note && <p className="text-xs text-slate-500">{a.note}</p>}
                </div>
                <Link to={`/abbonamenti/${a.id}/modifica`} className="px-2 text-sm text-brand-600">
                  ✏️
                </Link>
                <button onClick={() => eliminaAbbonamento(a)} className="px-2 text-sm" title="Elimina">
                  🗑️
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button onClick={eliminaCliente} className="w-full py-3 text-sm font-medium text-red-600">
        Elimina cliente
      </button>
    </div>
  )
}
