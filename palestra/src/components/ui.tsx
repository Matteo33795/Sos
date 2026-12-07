import type { ReactNode } from 'react'
import { STILE_STATO, type Stato } from '../lib/stato'

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500'

export function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  )
}

export function StatoBadge({ stato }: { stato: Stato }) {
  const s = STILE_STATO[stato]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${s.classe}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.punto}`} />
      {s.etichetta}
    </span>
  )
}

export function Messaggio({ children, tipo = 'info' }: { children: ReactNode; tipo?: 'info' | 'errore' | 'avviso' }) {
  const classi = {
    info: 'bg-slate-100 text-slate-700',
    errore: 'bg-red-50 text-red-700',
    avviso: 'bg-amber-50 text-amber-800',
  }[tipo]
  return <div className={`rounded-xl p-3 text-sm ${classi}`}>{children}</div>
}
