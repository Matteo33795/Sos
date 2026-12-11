import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ImpostazioniProvider } from '../context/ImpostazioniContext'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading, isStaff, signOut, user } = useAuth()
  const location = useLocation()

  if (loading || (session && isStaff === null)) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        Caricamento...
      </div>
    )
  }

  if (!session) {
    // Dopo l'accesso si torna alla pagina richiesta dal link
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (!isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-sm">
          <p className="text-3xl">🔒</p>
          <h1 className="mt-2 text-lg font-semibold">Accesso non ancora autorizzato</h1>
          <p className="mt-2 text-sm text-slate-600">
            L'account <b>{user?.email}</b> è registrato, ma per usare l'app serve il{' '}
            <b>link di invito</b> della palestra. Chiedilo al titolare e aprilo da questo telefono:
            entrerai subito.
          </p>
          <button
            onClick={() => signOut()}
            className="mt-5 w-full rounded-lg bg-slate-100 py-2.5 text-sm font-semibold text-slate-700"
          >
            Esci
          </button>
        </div>
      </div>
    )
  }

  return <ImpostazioniProvider>{children}</ImpostazioniProvider>
}
