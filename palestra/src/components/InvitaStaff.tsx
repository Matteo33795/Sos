import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { linkInvito } from '../lib/invito'
import { supabase } from '../lib/supabase'

interface MembroStaff {
  user_id: string
  email: string | null
}

/** Sezione Impostazioni: link di invito e persone che hanno accesso. */
export function InvitaStaff() {
  const { user } = useAuth()
  const [codice, setCodice] = useState<string | null>(null)
  const [staff, setStaff] = useState<MembroStaff[]>([])
  const [copiato, setCopiato] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const carica = useCallback(async () => {
    const [imp, st] = await Promise.all([
      supabase.from('impostazioni').select('codice_invito').eq('id', true).maybeSingle(),
      supabase.from('staff').select('user_id,email').order('aggiunto_il'),
    ])
    if (imp.error) setErrore(imp.error.message)
    setCodice((imp.data as { codice_invito?: string } | null)?.codice_invito ?? null)
    setStaff((st.data ?? []) as MembroStaff[])
  }, [])

  useEffect(() => {
    carica()
  }, [carica])

  const link = codice ? linkInvito(codice) : null
  const testoWhatsApp = link
    ? `Ciao! Ecco il link per usare l'app della palestra: ${link}\nAprilo dal telefono, registrati con la tua email e puoi usarla subito.`
    : ''

  async function copia() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      window.prompt('Copia il link:', link)
      return
    }
    setCopiato(true)
    window.setTimeout(() => setCopiato(false), 2000)
  }

  async function rigenera() {
    if (!confirm('Creare un nuovo link? Quello vecchio smetterà di funzionare (chi è già entrato mantiene l’accesso).')) return
    const { data, error } = await supabase.rpc('rigenera_invito')
    if (error) setErrore(error.message)
    else setCodice(data as string)
  }

  async function rimuovi(m: MembroStaff) {
    if (!confirm(`Togliere l'accesso a ${m.email ?? 'questa persona'}?`)) return
    const { error } = await supabase.from('staff').delete().eq('user_id', m.user_id)
    if (error) setErrore(error.message)
    else carica()
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">👥 Invita a usare l'app</h2>
      <p className="text-sm text-slate-600">
        Manda questo link a chi deve usare l'app: si registra con la sua email ed entra subito, senza che tu
        debba approvare. Chi non ha il link non vede nessun dato.
      </p>

      {errore && <p className="text-sm text-red-600">{errore}</p>}

      {link ? (
        <>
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
          <button onClick={rigenera} className="w-full py-1 text-xs font-medium text-slate-500 underline">
            Disattiva questo link e creane uno nuovo
          </button>
        </>
      ) : (
        !errore && <p className="text-sm text-slate-500">Caricamento…</p>
      )}

      {staff.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-slate-700">Hanno accesso</h3>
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
