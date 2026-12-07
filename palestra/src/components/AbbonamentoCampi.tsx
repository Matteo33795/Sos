import { Campo, inputClass } from './ui'
import { TIPI_ABBONAMENTO, calcolaScadenza, oggi } from '../lib/date'
import type { Abbonamento } from '../lib/types'

export const PERSONALIZZATO = 'Personalizzato'

export interface DatiAbbonamento {
  /** Uno dei TIPI_ABBONAMENTO oppure PERSONALIZZATO */
  preset: string
  tipoPersonalizzato: string
  dataInizio: string
  dataScadenza: string
  importo: string
  pagato: boolean
  note: string
}

export function datiIniziali(dataInizio = oggi(), tipo = 'Mensile'): DatiAbbonamento {
  const preset = TIPI_ABBONAMENTO.find((t) => t.nome === tipo)
  return {
    preset: preset ? preset.nome : PERSONALIZZATO,
    tipoPersonalizzato: preset ? '' : tipo,
    dataInizio,
    dataScadenza: calcolaScadenza(dataInizio, preset?.mesi ?? 1),
    importo: '',
    pagato: true,
    note: '',
  }
}

export function datiDaAbbonamento(a: Abbonamento): DatiAbbonamento {
  const preset = TIPI_ABBONAMENTO.find((t) => t.nome === a.tipo)
  return {
    preset: preset ? preset.nome : PERSONALIZZATO,
    tipoPersonalizzato: preset ? '' : a.tipo,
    dataInizio: a.data_inizio,
    dataScadenza: a.data_scadenza,
    importo: a.importo != null ? String(a.importo) : '',
    pagato: a.pagato,
    note: a.note ?? '',
  }
}

/** Valida e converte in riga per il database. Ritorna una stringa se c'è un errore. */
export function versoDatabase(d: DatiAbbonamento) {
  const tipo = d.preset === PERSONALIZZATO ? d.tipoPersonalizzato.trim() : d.preset
  if (!tipo) return 'Indica il tipo di abbonamento.'
  if (!d.dataInizio || !d.dataScadenza) return 'Indica le date di inizio e scadenza.'
  if (d.dataScadenza < d.dataInizio) return 'La scadenza non può essere prima dell’inizio.'
  const importo = d.importo.trim() ? Number(d.importo.replace(',', '.')) : null
  if (importo !== null && Number.isNaN(importo)) return 'Importo non valido.'
  return {
    tipo,
    data_inizio: d.dataInizio,
    data_scadenza: d.dataScadenza,
    importo,
    pagato: d.pagato,
    note: d.note.trim() || null,
  }
}

export function AbbonamentoCampi({
  dati,
  onChange,
}: {
  dati: DatiAbbonamento
  onChange: (d: DatiAbbonamento) => void
}) {
  function ricalcola(preset: string, dataInizio: string): string {
    const t = TIPI_ABBONAMENTO.find((x) => x.nome === preset)
    return t && dataInizio ? calcolaScadenza(dataInizio, t.mesi) : dati.dataScadenza
  }

  return (
    <div className="space-y-4">
      <Campo label="Tipo di abbonamento">
        <div className="grid grid-cols-3 gap-2">
          {[...TIPI_ABBONAMENTO.map((t) => t.nome), PERSONALIZZATO].map((nome) => (
            <button
              type="button"
              key={nome}
              onClick={() => onChange({ ...dati, preset: nome, dataScadenza: ricalcola(nome, dati.dataInizio) })}
              className={`rounded-lg px-2 py-2 text-sm font-medium ${
                dati.preset === nome ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {nome === PERSONALIZZATO ? 'Altro…' : nome}
            </button>
          ))}
        </div>
      </Campo>

      {dati.preset === PERSONALIZZATO && (
        <Campo label="Nome abbonamento">
          <input
            value={dati.tipoPersonalizzato}
            onChange={(e) => onChange({ ...dati, tipoPersonalizzato: e.target.value })}
            placeholder="Es. 10 ingressi, Open, Corso yoga…"
            className={inputClass}
          />
        </Campo>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo label="Inizio">
          <input
            type="date"
            required
            value={dati.dataInizio}
            onChange={(e) =>
              onChange({ ...dati, dataInizio: e.target.value, dataScadenza: ricalcola(dati.preset, e.target.value) })
            }
            className={inputClass}
          />
        </Campo>
        <Campo label="Valido fino al">
          <input
            type="date"
            required
            value={dati.dataScadenza}
            min={dati.dataInizio}
            onChange={(e) => onChange({ ...dati, dataScadenza: e.target.value })}
            className={inputClass}
          />
        </Campo>
      </div>

      <div className="grid grid-cols-2 items-end gap-3">
        <Campo label="Importo € (facoltativo)">
          <input
            inputMode="decimal"
            value={dati.importo}
            onChange={(e) => onChange({ ...dati, importo: e.target.value })}
            placeholder="0,00"
            className={inputClass}
          />
        </Campo>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={dati.pagato}
            onChange={(e) => onChange({ ...dati, pagato: e.target.checked })}
            className="h-5 w-5 accent-emerald-600"
          />
          Pagato
        </label>
      </div>

      <Campo label="Note (facoltative)">
        <input value={dati.note} onChange={(e) => onChange({ ...dati, note: e.target.value })} className={inputClass} />
      </Campo>
    </div>
  )
}
