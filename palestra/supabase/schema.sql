-- Schema per l'app "Palestra - Scadenze abbonamenti"
-- Esegui questo file nell'SQL Editor del tuo progetto Supabase (supabase.com).
-- Si puo' rieseguire senza problemi: non cancella i dati gia' inseriti.

create extension if not exists "pgcrypto";
create extension if not exists "pg_net";
create extension if not exists "pg_cron";

-- ============================================================
-- STAFF: chi puo' usare l'app
-- ============================================================
-- Chiunque si registri dall'app entra subito e la usa: il consenso del
-- titolare e' dare il link. Il titolare puo' togliere l'accesso a una
-- persona da Impostazioni (finisce in staff_rimossi e non rientra piu' in
-- automatico).
create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  aggiunto_il timestamptz not null default now()
);

alter table public.staff enable row level security;

create table if not exists public.staff_rimossi (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rimosso_il timestamptz not null default now()
);

alter table public.staff_rimossi enable row level security;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer set search_path = public
as 'select exists (select 1 from public.staff where user_id = auth.uid())';

drop policy if exists "Lo staff vede lo staff" on public.staff;
create policy "Lo staff vede lo staff"
  on public.staff for select
  to authenticated
  using (public.is_staff());

create or replace function public.primo_utente_nello_staff()
returns trigger
language plpgsql
security definer set search_path = public
as '
begin
  insert into public.staff (user_id, email) values (new.id, new.email)
  on conflict (user_id) do nothing;
  return new;
end;
';

drop trigger if exists on_auth_user_created_palestra on auth.users;
create trigger on_auth_user_created_palestra
  after insert on auth.users
  for each row execute procedure public.primo_utente_nello_staff();

-- Chi si era gia' registrato entra nello staff (tranne chi e' stato
-- rimosso dal titolare).
insert into public.staff (user_id, email)
select u.id, u.email from auth.users u
where not exists (select 1 from public.staff_rimossi r where r.user_id = u.id)
on conflict (user_id) do nothing;

create or replace function public.togli_accesso(persona uuid)
returns void
language plpgsql
security definer set search_path = public
as '
begin
  if not public.is_staff() or persona = auth.uid() then
    raise exception ''Non autorizzato'';
  end if;
  delete from public.staff where user_id = persona;
  delete from public.dispositivi_notifiche where user_id = persona;
  insert into public.staff_rimossi (user_id) values (persona)
  on conflict (user_id) do nothing;
end;
';

revoke execute on function public.togli_accesso(uuid) from public, anon;
grant execute on function public.togli_accesso(uuid) to authenticated;

-- ============================================================
-- CLIENTI
-- ============================================================
create table if not exists public.clienti (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cognome text not null default '',
  telefono text,
  email text,
  note text,
  creato_il timestamptz not null default now()
);

alter table public.clienti enable row level security;

drop policy if exists "Lo staff gestisce i clienti" on public.clienti;
create policy "Lo staff gestisce i clienti"
  on public.clienti for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ============================================================
-- ABBONAMENTI
-- ============================================================
create table if not exists public.abbonamenti (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clienti (id) on delete cascade,
  tipo text not null,
  data_inizio date not null,
  -- Ultimo giorno valido (incluso)
  data_scadenza date not null,
  importo numeric(10, 2),
  pagato boolean not null default true,
  note text,
  creato_il timestamptz not null default now(),
  constraint abbonamenti_date_valide check (data_scadenza >= data_inizio)
);

create index if not exists abbonamenti_cliente_scadenza_idx
  on public.abbonamenti (cliente_id, data_scadenza desc);

alter table public.abbonamenti enable row level security;

drop policy if exists "Lo staff gestisce gli abbonamenti" on public.abbonamenti;
create policy "Lo staff gestisce gli abbonamenti"
  on public.abbonamenti for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Ogni cliente con il suo abbonamento piu' recente (quello che scade per
-- ultimo). security_invoker: la vista rispetta le stesse regole RLS delle
-- tabelle, quindi la vede solo lo staff.
create or replace view public.clienti_stato
with (security_invoker = true)
as
select
  c.id,
  c.nome,
  c.cognome,
  c.telefono,
  c.email,
  c.note,
  c.creato_il,
  a.id as abbonamento_id,
  a.tipo,
  a.data_inizio,
  a.data_scadenza,
  a.importo,
  a.pagato
from public.clienti c
left join lateral (
  select *
  from public.abbonamenti ab
  where ab.cliente_id = c.id
  order by ab.data_scadenza desc
  limit 1
) a on true;

-- ============================================================
-- IMPOSTAZIONI (modificabili dall'app)
-- ============================================================
create table if not exists public.impostazioni (
  id boolean primary key default true check (id),
  -- Quanti giorni prima della scadenza arriva il preavviso
  giorni_preavviso integer not null default 7 check (giorni_preavviso between 0 and 60)
);

insert into public.impostazioni (id) values (true) on conflict (id) do nothing;

alter table public.impostazioni enable row level security;

drop policy if exists "Lo staff legge le impostazioni" on public.impostazioni;
create policy "Lo staff legge le impostazioni"
  on public.impostazioni for select
  to authenticated
  using (public.is_staff());

drop policy if exists "Lo staff modifica le impostazioni" on public.impostazioni;
create policy "Lo staff modifica le impostazioni"
  on public.impostazioni for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ============================================================
-- LINK DI INVITO: chi si registra dal link entra subito nello staff
-- ============================================================
-- Il codice fa parte del link che il titolare manda (Impostazioni ->
-- Invita). Senza il codice giusto ci si puo' registrare ma non si vede
-- nulla. Rigenerando il codice, il link vecchio smette di funzionare.
alter table public.impostazioni
  add column if not exists codice_invito text not null
  default left(replace(gen_random_uuid()::text, '-', ''), 16);

create or replace function public.usa_invito(codice text)
returns boolean
language plpgsql
security definer set search_path = public
as '
declare
  v_codice text;
  v_email text;
begin
  if auth.uid() is null then
    return false;
  end if;
  v_codice := (select i.codice_invito from public.impostazioni i where i.id = true);
  if v_codice is null or codice is null or trim(codice) <> v_codice then
    return false;
  end if;
  v_email := (select u.email from auth.users u where u.id = auth.uid());
  insert into public.staff (user_id, email) values (auth.uid(), v_email)
  on conflict (user_id) do nothing;
  return true;
end;
';

revoke execute on function public.usa_invito(text) from public, anon;
grant execute on function public.usa_invito(text) to authenticated;

create or replace function public.rigenera_invito()
returns text
language plpgsql
security definer set search_path = public
as '
declare
  v_nuovo text;
begin
  if not public.is_staff() then
    raise exception ''Non autorizzato'';
  end if;
  v_nuovo := left(replace(gen_random_uuid()::text, ''-'', ''''), 16);
  update public.impostazioni set codice_invito = v_nuovo where id = true;
  return v_nuovo;
end;
';

revoke execute on function public.rigenera_invito() from public, anon;
grant execute on function public.rigenera_invito() to authenticated;

-- Lo staff puo' togliere l'accesso agli altri (non a se stesso).
drop policy if exists "Lo staff rimuove altri membri" on public.staff;
create policy "Lo staff rimuove altri membri"
  on public.staff for delete
  to authenticated
  using (public.is_staff() and user_id <> auth.uid());

-- ============================================================
-- NOTIFICHE PUSH
-- ============================================================
-- Telefoni/browser su cui sono state attivate le notifiche.
create table if not exists public.dispositivi_notifiche (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creato_il timestamptz not null default now()
);

alter table public.dispositivi_notifiche enable row level security;

drop policy if exists "Ognuno vede i propri dispositivi" on public.dispositivi_notifiche;
create policy "Ognuno vede i propri dispositivi"
  on public.dispositivi_notifiche for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Lo staff registra i propri dispositivi" on public.dispositivi_notifiche;
create policy "Lo staff registra i propri dispositivi"
  on public.dispositivi_notifiche for insert
  to authenticated
  with check (auth.uid() = user_id and public.is_staff());

drop policy if exists "Ognuno aggiorna i propri dispositivi" on public.dispositivi_notifiche;
create policy "Ognuno aggiorna i propri dispositivi"
  on public.dispositivi_notifiche for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Ognuno cancella i propri dispositivi" on public.dispositivi_notifiche;
create policy "Ognuno cancella i propri dispositivi"
  on public.dispositivi_notifiche for delete
  to authenticated
  using (auth.uid() = user_id);

-- Indirizzo e segreto della Edge Function che invia le notifiche.
-- Nessuna policy: dall'app non e' leggibile. Si imposta una volta con una
-- UPDATE dall'SQL Editor (vedi README.md, punto 4.3).
create table if not exists public.config_notifiche (
  id boolean primary key default true check (id),
  edge_function_url text,
  edge_function_secret text,
  -- Chiave anon/publishable del progetto, inviata come Authorization nel
  -- caso la Edge Function abbia ancora attiva la verifica JWT.
  edge_function_anon_key text
);

insert into public.config_notifiche (id) values (true) on conflict (id) do nothing;

alter table public.config_notifiche enable row level security;

-- Chiama la Edge Function, che controlla le scadenze e manda le notifiche.
-- prova = true: manda comunque una notifica (pulsante "Invia notifica di
-- prova" nell'app), anche se oggi non scade nessuno.
-- Se chiamata dall'app e' consentita solo allo staff; dal job pianificato
-- (pg_cron) non c'e' nessun utente collegato ed e' consentita.
-- Spazi e "a capo" incollati per sbaglio nei valori di config_notifiche
-- vengono tolti: un a capo in un'intestazione rompe la richiesta HTTP.
-- Nota: dentro il corpo della funzione (tra apici) non ci sono commenti,
-- perche' l'SQL Editor di Supabase li interpreta male.
create or replace function public.controlla_scadenze(prova boolean default false)
returns text
language plpgsql
security definer set search_path = public
as '
declare
  v_url text;
  v_segreto text;
  v_chiave text;
begin
  if auth.uid() is not null and not public.is_staff() then
    raise exception ''Non autorizzato'';
  end if;

  v_url := regexp_replace((select c.edge_function_url from public.config_notifiche c where c.id = true), ''\s'', '''', ''g'');
  v_segreto := regexp_replace((select c.edge_function_secret from public.config_notifiche c where c.id = true), ''\s'', '''', ''g'');
  v_chiave := coalesce(regexp_replace((select c.edge_function_anon_key from public.config_notifiche c where c.id = true), ''\s'', '''', ''g''), ''-'');

  if coalesce(v_url, ''-'') = ''-'' or length(trim(v_url)) < 10 then
    return ''non_configurato'';
  end if;

  if prova then
    v_url := v_url || ''?prova=1'';
  end if;

  perform net.http_post(
    v_url,
    jsonb_build_object(''secret'', v_segreto, ''prova'', prova),
    ''{}''::jsonb,
    jsonb_build_object(
      ''Content-Type'', ''application/json'',
      ''x-function-secret'', v_segreto,
      ''apikey'', v_chiave,
      ''Authorization'', ''Bearer '' || v_chiave
    )
  );

  return ''inviato'';
end;
';

revoke execute on function public.controlla_scadenze(boolean) from public, anon;
grant execute on function public.controlla_scadenze(boolean) to authenticated;

-- Controllo automatico ogni mattina alle 7:00 UTC
-- (= 8:00 in Italia d'inverno, 9:00 d'estate).
-- Per cambiare orario modifica '0 7 * * *' e riesegui questa riga.
select cron.schedule(
  'palestra-controlla-scadenze',
  '0 7 * * *',
  'select public.controlla_scadenze(false)'
);
