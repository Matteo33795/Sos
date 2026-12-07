import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'

interface ImpostazioniValue {
  giorniPreavviso: number
  salvaGiorniPreavviso: (giorni: number) => Promise<{ error: string | null }>
}

const ImpostazioniContext = createContext<ImpostazioniValue | undefined>(undefined)

export function ImpostazioniProvider({ children }: { children: ReactNode }) {
  const [giorniPreavviso, setGiorniPreavviso] = useState(7)

  useEffect(() => {
    supabase
      .from('impostazioni')
      .select('giorni_preavviso')
      .eq('id', true)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setGiorniPreavviso((data as { giorni_preavviso: number }).giorni_preavviso)
      })
  }, [])

  const salvaGiorniPreavviso = useCallback(async (giorni: number) => {
    const { error } = await supabase
      .from('impostazioni')
      .update({ giorni_preavviso: giorni })
      .eq('id', true)
    if (!error) setGiorniPreavviso(giorni)
    return { error: error?.message ?? null }
  }, [])

  return (
    <ImpostazioniContext.Provider value={{ giorniPreavviso, salvaGiorniPreavviso }}>
      {children}
    </ImpostazioniContext.Provider>
  )
}

export function useImpostazioni() {
  const ctx = useContext(ImpostazioniContext)
  if (!ctx) throw new Error('useImpostazioni deve essere usato dentro ImpostazioniProvider')
  return ctx
}
