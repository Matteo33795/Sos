// Le date sono gestite come stringhe 'YYYY-MM-DD' (come le colonne "date"
// di Postgres), sempre nel fuso orario locale del telefono, per evitare
// che una scadenza "slitti" di un giorno a causa dell'UTC.

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function daData(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function aData(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function oggi(): string {
  return daData(new Date())
}

export function aggiungiGiorni(s: string, giorni: number): string {
  const d = aData(s)
  d.setDate(d.getDate() + giorni)
  return daData(d)
}

/** Aggiunge mesi restando nel mese giusto (31 gen + 1 mese = 28/29 feb). */
export function aggiungiMesi(s: string, mesi: number): string {
  const d = aData(s)
  const giorno = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + mesi)
  const ultimoDelMese = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(giorno, ultimoDelMese))
  return daData(d)
}

/** Giorni da oggi alla data (negativo se già passata). */
export function giorniA(s: string): number {
  const ms = aData(s).getTime() - aData(oggi()).getTime()
  return Math.round(ms / 86_400_000)
}

export function formatta(s: string | null | undefined): string {
  if (!s) return '—'
  return aData(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formattaLunga(s: string): string {
  return aData(s).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
}

// Tipi di abbonamento predefiniti. La scadenza è l'ultimo giorno valido:
// un mensile dal 7 dicembre vale fino al 6 gennaio, e il rinnovo parte dal 7.
export const TIPI_ABBONAMENTO: { nome: string; mesi: number }[] = [
  { nome: 'Mensile', mesi: 1 },
  { nome: 'Bimestrale', mesi: 2 },
  { nome: 'Trimestrale', mesi: 3 },
  { nome: 'Semestrale', mesi: 6 },
  { nome: 'Annuale', mesi: 12 },
]

export function calcolaScadenza(dataInizio: string, mesi: number): string {
  return aggiungiGiorni(aggiungiMesi(dataInizio, mesi), -1)
}
