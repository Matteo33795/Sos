import { giorniA } from './date'

export type Stato = 'attivo' | 'in_scadenza' | 'scaduto' | 'nessuno'

export function statoDa(dataScadenza: string | null, giorniPreavviso: number): Stato {
  if (!dataScadenza) return 'nessuno'
  const g = giorniA(dataScadenza)
  if (g < 0) return 'scaduto'
  if (g <= giorniPreavviso) return 'in_scadenza'
  return 'attivo'
}

export function descriviScadenza(dataScadenza: string | null): string {
  if (!dataScadenza) return 'Nessun abbonamento'
  const g = giorniA(dataScadenza)
  if (g === 0) return 'Scade oggi'
  if (g === 1) return 'Scade domani'
  if (g > 1) return `Scade tra ${g} giorni`
  if (g === -1) return 'Scaduto ieri'
  return `Scaduto da ${-g} giorni`
}

export const STILE_STATO: Record<Stato, { etichetta: string; classe: string; punto: string }> = {
  attivo: { etichetta: 'Attivo', classe: 'bg-emerald-50 text-emerald-700', punto: 'bg-emerald-500' },
  in_scadenza: { etichetta: 'In scadenza', classe: 'bg-amber-50 text-amber-800', punto: 'bg-amber-500' },
  scaduto: { etichetta: 'Scaduto', classe: 'bg-red-50 text-red-700', punto: 'bg-red-500' },
  nessuno: { etichetta: 'Nessun abbon.', classe: 'bg-slate-100 text-slate-600', punto: 'bg-slate-400' },
}
