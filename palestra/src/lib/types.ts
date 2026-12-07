export interface Cliente {
  id: string
  nome: string
  cognome: string
  telefono: string | null
  email: string | null
  note: string | null
  creato_il: string
}

export interface Abbonamento {
  id: string
  cliente_id: string
  tipo: string
  /** YYYY-MM-DD */
  data_inizio: string
  /** YYYY-MM-DD, ultimo giorno valido (incluso) */
  data_scadenza: string
  importo: number | null
  pagato: boolean
  note: string | null
  creato_il: string
}

/** Riga della vista clienti_stato: cliente + abbonamento più recente. */
export interface ClienteStato extends Cliente {
  abbonamento_id: string | null
  tipo: string | null
  data_inizio: string | null
  data_scadenza: string | null
  importo: number | null
  pagato: boolean | null
}
