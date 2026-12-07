import { formattaLunga, giorniA } from './date'

/** Numero in formato internazionale senza "+" (per wa.me). Default Italia. */
export function numeroInternazionale(telefono: string): string | null {
  let n = telefono.replace(/[^\d+]/g, '')
  if (n.startsWith('+')) n = n.slice(1)
  else if (n.startsWith('00')) n = n.slice(2)
  else if (n.length >= 6 && n.length <= 11) n = `39${n}`
  return n.length >= 8 ? n : null
}

export function messaggioPromemoria(nome: string, dataScadenza: string | null): string {
  if (!dataScadenza) {
    return `Ciao ${nome}! Ti aspettiamo in palestra 💪`
  }
  const g = giorniA(dataScadenza)
  const quando = formattaLunga(dataScadenza)
  if (g > 0) {
    return `Ciao ${nome}! Ti ricordiamo che il tuo abbonamento scade ${quando}. Passa in reception per il rinnovo 💪`
  }
  if (g === 0) {
    return `Ciao ${nome}! Ti ricordiamo che il tuo abbonamento scade oggi. Passa in reception per il rinnovo 💪`
  }
  return `Ciao ${nome}! Il tuo abbonamento è scaduto ${quando}. Ti aspettiamo per il rinnovo 💪`
}

export function linkWhatsApp(telefono: string, testo: string): string | null {
  const numero = numeroInternazionale(telefono)
  if (!numero) return null
  return `https://wa.me/${numero}?text=${encodeURIComponent(testo)}`
}
