import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { ClienteStato } from './types'

export function useClientiStato() {
  const [clienti, setClienti] = useState<ClienteStato[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const ricarica = useCallback(async () => {
    const { data, error } = await supabase
      .from('clienti_stato')
      .select('*')
      .order('cognome')
      .order('nome')
    if (error) setError(error.message)
    else {
      setError(null)
      setClienti((data ?? []) as ClienteStato[])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    ricarica()
  }, [ricarica])

  return { clienti, loading, error, ricarica }
}
