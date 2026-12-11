// Link di invito: https://<app>/registrati?invito=CODICE
// Il codice viene salvato appena si apre il link, cosi' resta valido anche
// se la persona passa da "Registrati" ad "Accedi" o ricarica la pagina.

const CHIAVE = 'palestra_invito'

export function salvaInvitoDaUrl() {
  try {
    const codice = new URLSearchParams(window.location.search).get('invito')?.trim()
    if (codice) localStorage.setItem(CHIAVE, codice)
  } catch {
    // localStorage non disponibile (es. navigazione privata molto restrittiva)
  }
}

export function invitoSalvato(): string | null {
  try {
    return localStorage.getItem(CHIAVE)
  } catch {
    return null
  }
}

export function dimenticaInvito() {
  try {
    localStorage.removeItem(CHIAVE)
  } catch {
    // ignora
  }
}

export function linkInvito(codice: string) {
  return `${window.location.origin}/registrati?invito=${encodeURIComponent(codice)}`
}
