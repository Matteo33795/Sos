import { Link } from 'react-router-dom'
import type { ClienteStato } from '../lib/types'
import { descriviScadenza, statoDa } from '../lib/stato'
import { linkWhatsApp, messaggioPromemoria } from '../lib/contatti'
import { useImpostazioni } from '../context/ImpostazioniContext'
import { StatoBadge } from './ui'

export function ClienteRiga({ cliente, conWhatsApp = false }: { cliente: ClienteStato; conWhatsApp?: boolean }) {
  const { giorniPreavviso } = useImpostazioni()
  const stato = statoDa(cliente.data_scadenza, giorniPreavviso)
  const wa =
    conWhatsApp && cliente.telefono
      ? linkWhatsApp(cliente.telefono, messaggioPromemoria(cliente.nome, cliente.data_scadenza))
      : null

  return (
    <li className="flex items-center gap-2 bg-white">
      <Link to={`/clienti/${cliente.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 active:bg-slate-50">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-slate-900">
            {cliente.cognome} {cliente.nome}
          </p>
          <p className="truncate text-xs text-slate-500">
            {descriviScadenza(cliente.data_scadenza)}
            {cliente.tipo ? ` · ${cliente.tipo}` : ''}
          </p>
        </div>
        <StatoBadge stato={stato} />
      </Link>
      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          title="Manda promemoria su WhatsApp"
          className="mr-3 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 text-lg"
        >
          💬
        </a>
      )}
    </li>
  )
}
