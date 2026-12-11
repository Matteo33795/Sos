import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { dimenticaInvito, invitoSalvato } from '../lib/invito'

interface AuthContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  /** null = non ancora verificato */
  isStaff: boolean | null
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [isStaff, setIsStaff] = useState<boolean | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) {
      setIsStaff(null)
      return
    }
    let annullato = false
    async function verifica() {
      const { data, error } = await supabase.rpc('is_staff')
      // In caso di errore (es. rete assente) non blocchiamo l'app: le regole
      // del database impediscono comunque l'accesso ai dati a chi non e'
      // dello staff.
      if (error) return !annullato && setIsStaff(true)
      if (data) {
        dimenticaInvito()
        return !annullato && setIsStaff(true)
      }
      // Non ancora nello staff: se la persona e' arrivata da un link di
      // invito, entra in automatico.
      const codice = invitoSalvato()
      if (codice) {
        const r = await supabase.rpc('usa_invito', { codice })
        if (!r.error) dimenticaInvito()
        if (r.data === true) return !annullato && setIsStaff(true)
      }
      if (!annullato) setIsStaff(false)
    }
    verifica()
    return () => {
      annullato = true
    }
  }, [userId])

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  const signUp: AuthContextValue['signUp'] = async (email, password) => {
    const { error } = await supabase.auth.signUp({ email, password })
    return { error: error?.message ?? null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading, isStaff, signIn, signUp, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider')
  return ctx
}
