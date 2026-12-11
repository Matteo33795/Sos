import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

interface MembroStaff {
  user_id: string
  email: string | null
}

/** Sezione Impostazioni: link da condividere e persone che hanno accesso. */
export function InvitaStaff() {
  const { user } = useAuth()
  const [staff, setStaff] = useState<MembroStaff[]>([])
  const [copiato, setCopiato] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('staff').select('user_id,email').order('aggiunto_il')
    if (error) setErrore(error.message)
    setStaff((data ?? []) as MembroStaff[])
  }, [])

  useEffect(() => {
    carica()
  }, [carica])

  const link = `${window.location.origin}/registrati`
  const testoWhatsApp = `Ciao! Ecco l'app della palestra: ${link}\nAprila dal telefono, registrati con la tua email e puoi usarla subito.`

  async function copia() {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      window.prompt('Copia il link:', link)
      return
    }
    setCopiato(true)
    window.setTimeout(() => setCopiato(false), 2000)
  }

  async function rimuovi(m: MembroStaff) {
    if (!confirm(`Togliere l'accesso a ${m.email ?? 'questa persona'}?`)) return
    const { error } = await supabase.rpc('togli_accesso', { persona: m.user_id })
    if (error) setErrore(error.message)
    else carica()
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">👥 Condividi l'app</h2>
      <p className="text-sm text-slate-600">
        Manda questo link: chi si registra con la sua email entra subito e usa l'app.
      </p>

      <p className="break-all rounded-lg bg-slate-100 p-2 font-mono text-xs text-slate-700">{link}</p>
      <div className="grid grid-cols-2 gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(testoWhatsApp)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-emerald-50 py-2.5 text-center text-sm font-semibold text-emerald-700"
        >
          💬 Invia su WhatsApp
        </a>
        <button onClick={copia} className="rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-700">
          {copiato ? '✅ Copiato' : '📋 Copia link'}
        </button>
      </div>

      {errore && <p className="text-sm text-red-600">{errore}</p>}

      {staff.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-slate-700">Hanno accesso ({staff.length})</h3>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
            {staff.map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="truncate">
                  {m.email}
                  {m.user_id === user?.id && <span className="text-slate-400"> (tu)</span>}
                </span>
                {m.user_id !== user?.id && (
                  <button onClick={() => rimuovi(m)} className="flex-shrink-0 text-xs font-medium text-red-600">
                    Togli accesso
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
