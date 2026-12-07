import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AbbonamentoCampi, datiIniziali, versoDatabase } from '../components/AbbonamentoCampi'
import { Campo, Messaggio, inputClass } from '../components/ui'
import { supabase } from '../lib/supabase'
import type { Cliente } from '../lib/types'

export function ClienteFormPage() {
  const { id } = useParams<{ id: string }>()
  const modifica = Boolean(id)
  const navigate = useNavigate()

  const [nome, setNome] = useState('')
  const [cognome, setCognome] = useState('')
  const [telefono, setTelefono] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [conAbbonamento, setConAbbonamento] = useState(true)
  const [abbonamento, setAbbonamento] = useState(datiIniziali())
  const [error, setError] = useState<string | null>(null)
  const [salvataggio, setSalvataggio] = useState(false)

  useEffect(() => {
    if (!id) return
    supabase
      .from('clienti')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        const c = data as Cliente | null
        if (!c) return
        setNome(c.nome)
        setCognome(c.cognome)
        setTelefono(c.telefono ?? '')
        setEmail(c.email ?? '')
        setNote(c.note ?? '')
      })
  }, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const rigaAbbonamento = !modifica && conAbbonamento ? versoDatabase(abbonamento) : null
    if (typeof rigaAbbonamento === 'string') {
      setError(rigaAbbonamento)
      return
    }

    setSalvataggio(true)
    const riga = {
      nome: nome.trim(),
      cognome: cognome.trim(),
      telefono: telefono.trim() || null,
      email: email.trim() || null,
      note: note.trim() || null,
    }

    if (modifica) {
      const { error } = await supabase.from('clienti').update(riga).eq('id', id!)
      setSalvataggio(false)
      if (error) setError(error.message)
      else navigate(`/clienti/${id}`, { replace: true })
      return
    }

    const { data, error } = await supabase.from('clienti').insert(riga).select('id').single()
    if (error || !data) {
      setSalvataggio(false)
      setError(error?.message ?? 'Errore nel salvataggio')
      return
    }
    const nuovoId = (data as { id: string }).id

    if (rigaAbbonamento) {
      const { error: errAbb } = await supabase.from('abbonamenti').insert({ ...rigaAbbonamento, cliente_id: nuovoId })
      if (errAbb) {
        setSalvataggio(false)
        alert(`Cliente salvato, ma l'abbonamento no: ${errAbb.message}`)
      }
    }
    navigate(`/clienti/${nuovoId}`, { replace: true })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-4">
      <h2 className="text-lg font-semibold">{modifica ? 'Modifica cliente' : 'Nuovo cliente'}</h2>

      <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Nome">
            <input required value={nome} onChange={(e) => setNome(e.target.value)} className={inputClass} autoCapitalize="words" />
          </Campo>
          <Campo label="Cognome">
            <input value={cognome} onChange={(e) => setCognome(e.target.value)} className={inputClass} autoCapitalize="words" />
          </Campo>
        </div>
        <Campo label="Telefono (per WhatsApp)">
          <input type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="333 1234567" className={inputClass} />
        </Campo>
        <Campo label="Email (facoltativa)">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Campo>
        <Campo label="Note (facoltative)">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputClass} />
        </Campo>
      </div>

      {!modifica && (
        <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
          <label className="flex items-center gap-2 font-medium text-slate-900">
            <input
              type="checkbox"
              checked={conAbbonamento}
              onChange={(e) => setConAbbonamento(e.target.checked)}
              className="h-5 w-5 accent-emerald-600"
            />
            Aggiungi subito l'abbonamento
          </label>
          {conAbbonamento && <AbbonamentoCampi dati={abbonamento} onChange={setAbbonamento} />}
        </div>
      )}

      {error && <Messaggio tipo="errore">{error}</Messaggio>}

      <div className="flex gap-2">
        <button type="button" onClick={() => navigate(-1)} className="flex-1 rounded-lg bg-slate-100 py-3 text-sm font-semibold text-slate-700">
          Annulla
        </button>
        <button type="submit" disabled={salvataggio} className="flex-1 rounded-lg bg-brand-600 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {salvataggio ? 'Salvataggio...' : 'Salva'}
        </button>
      </div>
    </form>
  )
}
