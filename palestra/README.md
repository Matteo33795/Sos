# Palestra — Scadenze abbonamenti (PWA)

App per tenere sotto controllo le scadenze degli abbonamenti della palestra,
con **notifiche sul telefono ogni mattina** (anche ad app chiusa).

È una PWA: **non va pubblicata su App Store o Google Play**. Si apre un link
dal telefono, si sceglie "Aggiungi a Home" e diventa un'icona come un'app
normale.

## Cosa fa

- **Clienti**: nome, telefono, email, note. Ricerca e filtri per stato
  (attivo, in scadenza, scaduto, senza abbonamento).
- **Abbonamenti**: mensile, bimestrale, trimestrale, semestrale, annuale o
  personalizzato (es. "10 ingressi"). La scadenza si calcola da sola, ma puoi
  correggerla. Puoi segnare importo e "pagato / da pagare".
- **Rinnovo con un tocco**: riprende tipo e importo dell'abbonamento
  precedente e lo fa partire dal giorno dopo la vecchia scadenza (o da oggi,
  se era già scaduto). Lo storico resta visibile nella scheda del cliente.
- **Pagina Scadenze**: chi scade nei prossimi giorni e chi è scaduto da
  poco, con il pulsante 💬 per mandargli un **promemoria WhatsApp già
  scritto**.
- **Notifiche push**: ogni mattina un riepilogo di chi scade **tra N giorni**,
  **oggi**, o è **scaduto ieri senza rinnovo**. Ogni cliente ti viene
  segnalato al massimo tre volte, non tutti i giorni. I giorni di preavviso
  si cambiano nelle Impostazioni (predefinito: 7).
- **Esporta in CSV**, apribile con Excel, come backup dei clienti.
- **Dati protetti**: solo lo staff vede i dati. Il **primo account
  registrato** (il tuo) entra nello staff in automatico. Chiunque altro si
  registri con il link non vede nulla.

> L'app del magazzino nella cartella principale del repository non cambia:
> questa è un'app separata, nella cartella `palestra/`.

---

## 1. Crea il progetto Supabase

1. Su [supabase.com](https://supabase.com) crea un **nuovo progetto**
   (consigliato: separato da quello del magazzino; il piano gratuito ne
   consente due).
2. Apri **SQL Editor → New query**, incolla il contenuto di
   [`supabase/schema.sql`](./supabase/schema.sql) ed esegui con ▶ Run.
   Come per il magazzino, copia il file dal pulsante **"Raw"** di GitHub, non
   passando da app di note o chat che possono alterare i caratteri.
   - Se Supabase segnala che manca l'estensione `pg_cron` o `pg_net`, abilitala
     da **Database → Extensions** (cerca "pg_cron" / "pg_net" → Enable) e
     riesegui il file.
3. **Project Settings → API**: copia **Project URL** e la chiave **anon
   public**.
4. (Facoltativo) **Authentication → Providers → Email**: puoi disattivare
   "Confirm email" per non dover confermare l'indirizzo.

## 2. Pubblica l'app online (Vercel)

Come per il magazzino, ma **impostando la cartella `palestra`**:

1. Su [vercel.com](https://vercel.com) → **Add New → Project** → scegli
   questo repository.
2. In **Root Directory** clicca *Edit* e scegli **`palestra`**.
3. In **Environment Variables** aggiungi:
   - `VITE_SUPABASE_URL` → Project URL del punto 1.3
   - `VITE_SUPABASE_ANON_KEY` → chiave anon del punto 1.3
   - `VITE_VAPID_PUBLIC_KEY` → la trovi al punto 4.1 (puoi aggiungerla anche
     dopo, ma poi devi rifare il deploy)
4. **Deploy**.

## 3. Primo accesso e installazione sul telefono

1. Apri il link di Vercel dal telefono, tocca **Registrati** e crea il tuo
   account. Essendo il primo, diventi automaticamente il titolare (staff).
2. Installa l'app:
   - **Android (Chrome)**: menu ⋮ → "Installa app" / "Aggiungi a schermata
     Home".
   - **iPhone (Safari)**: Condividi → "Aggiungi alla schermata Home".
     ⚠️ Su iPhone le notifiche funzionano **solo** aprendo l'app dall'icona
     sulla Home (iOS 16.4 o successivo).

## 4. Attiva le notifiche (una volta sola)

### 4.1 Genera le chiavi VAPID

Dal computer, con Node.js installato:

```bash
npx web-push generate-vapid-keys
```

Tieni da parte la **Public Key** e la **Private Key**.
(Se nel `.env` del magazzino hai già una coppia di chiavi, puoi riusarla.)

### 4.2 Crea la Edge Function

1. In Supabase: **Edge Functions → Deploy a new function**, chiamala
   esattamente **`notifica-scadenze`**.
2. Incolla il contenuto di
   [`supabase/functions/notifica-scadenze/index.ts`](./supabase/functions/notifica-scadenze/index.ts)
   (sempre dal pulsante "Raw") e premi **Deploy**.
3. Se puoi, disattiva **"Verify JWT"**. Se non ci riesci, va bene lo stesso:
   al punto 4.3 inserisci la chiave anon.
4. **Edge Functions → Secrets**: aggiungi
   - `VAPID_PUBLIC_KEY` → la Public Key
   - `VAPID_PRIVATE_KEY` → la Private Key
   - `VAPID_SUBJECT` → `mailto:` + una tua email (es. `mailto:info@tuapalestra.it`)
   - `FUNCTION_SECRET` → una password lunga inventata da te
5. Copia l'**URL della funzione**
   (`https://xxxx.supabase.co/functions/v1/notifica-scadenze`).

### 4.3 Collega il database alla funzione

Nell'SQL Editor esegui, sostituendo i tre valori:

```sql
update public.config_notifiche
set
  edge_function_url = 'https://xxxx.supabase.co/functions/v1/notifica-scadenze',
  edge_function_secret = 'lo-stesso-valore-di-FUNCTION_SECRET',
  edge_function_anon_key = 'la-tua-chiave-anon-public'
where id = true;
```

### 4.4 Attivale sul telefono

Controlla che `VITE_VAPID_PUBLIC_KEY` sia impostata su Vercel (punto 2.3) e
che dopo averla aggiunta tu abbia rifatto il deploy. Poi, dall'app installata:
**Impostazioni → 🔔 Attiva notifiche** → consenti → **Invia notifica di
prova**. Entro qualche secondo deve arrivare "Notifiche attive ✅".

Da quel momento il controllo parte da solo **ogni mattina alle 8:00** (alle
9:00 con l'ora legale). Per cambiare orario, nell'SQL Editor:

```sql
-- '0 7 * * *' = 7:00 UTC. Esempio: le 9:00 italiane d'inverno → '0 8 * * *'
select cron.schedule('palestra-controlla-scadenze', '0 8 * * *', 'select public.controlla_scadenze(false)');
```

Se la notifica di prova non arriva: Supabase → **Edge Functions →
notifica-scadenze → Logs** mostra l'errore. Un `401` indica che
`FUNCTION_SECRET` e `edge_function_secret` non coincidono, oppure che manca la
chiave anon con "Verify JWT" ancora attivo.

## 5. (Facoltativo) Aggiungere un collaboratore

Fallo registrare dall'app (vedrà "Accesso non ancora autorizzato"), poi
nell'SQL Editor esegui:

```sql
insert into public.staff (user_id, email)
select id, email from auth.users where email = 'collaboratore@email.it';
```

Ogni collaboratore può attivare le notifiche sul proprio telefono.

---

## Sviluppo in locale

```bash
cd palestra
cp .env.example .env    # e compila i valori
npm install
npm run dev
```

Altri comandi: `npm run build`, `npm run lint`, `npm run icons` (rigenera le
icone).

## Struttura

```
palestra/
  src/
    pages/        Scadenze, Clienti, scheda cliente, moduli, Impostazioni
    components/   Layout, campi abbonamento, riga cliente, ...
    context/      Login/staff e impostazioni
    lib/          Supabase, notifiche push, date, stato, WhatsApp
  public/push-sw.js           Ricezione notifiche nel service worker
  supabase/schema.sql         Database, permessi, controllo giornaliero
  supabase/functions/notifica-scadenze/   Invio delle notifiche
```
