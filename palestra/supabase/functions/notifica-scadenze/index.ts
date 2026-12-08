// Edge Function Supabase: controlla gli abbonamenti e invia UNA notifica
// push di riepilogo a tutti i dispositivi registrati.
//
// Viene chiamata dal database (funzione public.controlla_scadenze in
// supabase/schema.sql), ogni mattina da pg_cron oppure dal pulsante
// "Invia notifica di prova" dell'app. Corpo JSON: { secret, prova }
// (il segreto arriva anche nell'intestazione x-function-secret).
//
// Avvisa per gli abbonamenti (l'ultimo di ogni cliente) che:
//   - scadono tra N giorni (N = "giorni di preavviso" nelle impostazioni)
//   - scadono oggi
//   - sono scaduti ieri e non sono stati rinnovati
// Cosi' ogni cliente compare al massimo 3 volte, non tutti i giorni.
//
// Secrets da impostare sulla funzione (vedi README.md):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, FUNCTION_SECRET
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY sono gia' disponibili in
// automatico in ogni Edge Function.

import webpush from "npm:web-push@3.6.7";

// I valori vengono "puliti": spazi, a capo e virgolette incollati per
// sbaglio insieme alla chiave fanno fallire l'invio.
function segreto(nome: string): string {
  return (Deno.env.get(nome) ?? "").trim().replace(/^["']+|["']+$/g, "").trim();
}

const VAPID_PUBLIC_KEY = segreto("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE_KEY = segreto("VAPID_PRIVATE_KEY");
const FUNCTION_SECRET = segreto("FUNCTION_SECRET");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

// VAPID_SUBJECT deve essere "mailto:indirizzo" oppure un sito https://.
// Se e' stata scritta solo l'email, aggiungiamo noi "mailto:".
function soggettoVapid(): string {
  const v = segreto("VAPID_SUBJECT").replace(/\s+/g, "");
  if (!v) return "mailto:info@example.com";
  if (v.startsWith("mailto:") || v.startsWith("https://")) return v;
  if (v.includes("@")) return `mailto:${v}`;
  return "mailto:info@example.com";
}

// Configurazione fatta dentro la richiesta (non all'avvio): cosi' un
// errore nelle chiavi viene restituito come messaggio leggibile invece di
// far "crollare" la funzione con un generico WORKER_ERROR.
let vapidPronto = false;
function configuraVapid() {
  if (vapidPronto) return;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    throw new Error("Mancano i secrets VAPID_PUBLIC_KEY e/o VAPID_PRIVATE_KEY");
  }
  try {
    webpush.setVapidDetails(soggettoVapid(), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (err) {
    throw new Error(
      `Chiavi VAPID non valide (controlla che Public e Private non siano scambiate ` +
        `e che VAPID_SUBJECT sia tipo mailto:nome@email.it): ${(err as Error).message}`,
    );
  }
  vapidPronto = true;
}

const headersDb = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
};

interface ClienteStato {
  nome: string;
  cognome: string;
  data_scadenza: string;
}

interface Dispositivo {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

// Data di oggi in Italia, formato YYYY-MM-DD
function oggiInItalia(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function aggiungiGiorni(data: string, giorni: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + giorni);
  return d.toISOString().slice(0, 10);
}

async function leggi<T>(percorso: string): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${percorso}`, { headers: headersDb });
  if (!r.ok) throw new Error(`Lettura ${percorso} fallita: ${r.status} ${await r.text()}`);
  return r.json();
}

function nomi(clienti: ClienteStato[]): string {
  const elenco = clienti.map((c) => `${c.nome} ${c.cognome}`.trim());
  if (elenco.length <= 4) return elenco.join(", ");
  return `${elenco.slice(0, 4).join(", ")} e altri ${elenco.length - 4}`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  // Il segreto e il flag "prova" arrivano nel corpo JSON e, per sicurezza,
  // anche nell'intestazione x-function-secret e nel parametro ?prova=1
  // (in alcune configurazioni il corpo della richiesta arriva vuoto).
  const testo = await req.text();
  let payload: { secret?: string; prova?: boolean } = {};
  try {
    if (testo.trim()) {
      let letto = JSON.parse(testo);
      if (typeof letto === "string") letto = JSON.parse(letto);
      if (letto && typeof letto === "object") payload = letto;
    }
  } catch {
    // corpo non leggibile: si usano intestazione e parametro qui sotto
  }

  const segretoRicevuto = (payload.secret ?? req.headers.get("x-function-secret") ?? "").trim();
  const prova = payload.prova === true || new URL(req.url).searchParams.get("prova") === "1";

  if (!FUNCTION_SECRET || segretoRicevuto !== FUNCTION_SECRET) {
    const motivo = !FUNCTION_SECRET
      ? "manca il secret FUNCTION_SECRET sulla funzione"
      : !segretoRicevuto
      ? `nessuna password ricevuta (campi nel corpo: ${Object.keys(payload).join(",") || "nessuno"}; ` +
        `intestazioni: ${[...req.headers.keys()].filter((h) => !h.startsWith("x-forwarded") && !h.startsWith("cf-")).join(",")})`
      : "la password ricevuta non coincide con FUNCTION_SECRET";
    return Response.json({ errore: `Non autorizzato: ${motivo}` }, { status: 401 });
  }

  try {
    const [impostazioni] = await leggi<{ giorni_preavviso: number }[]>(
      "impostazioni?select=giorni_preavviso&id=eq.true",
    );
    const preavviso = impostazioni?.giorni_preavviso ?? 7;

    const oggi = oggiInItalia();
    const ieri = aggiungiGiorni(oggi, -1);
    const traPreavviso = aggiungiGiorni(oggi, preavviso);

    const clienti = await leggi<ClienteStato[]>(
      `clienti_stato?select=nome,cognome,data_scadenza` +
        `&data_scadenza=in.(${ieri},${oggi},${traPreavviso})&order=cognome,nome`,
    );

    const scadonoOggi = clienti.filter((c) => c.data_scadenza === oggi);
    const scadutiIeri = clienti.filter((c) => c.data_scadenza === ieri);
    const traPoco = preavviso > 0 ? clienti.filter((c) => c.data_scadenza === traPreavviso) : [];

    const righe: string[] = [];
    if (scadonoOggi.length) righe.push(`Scadono oggi: ${nomi(scadonoOggi)}`);
    if (traPoco.length) {
      const quando = preavviso === 1 ? "domani" : `tra ${preavviso} giorni`;
      righe.push(`Scadono ${quando}: ${nomi(traPoco)}`);
    }
    if (scadutiIeri.length) righe.push(`Scaduti ieri, non rinnovati: ${nomi(scadutiIeri)}`);

    const totale = scadonoOggi.length + traPoco.length + scadutiIeri.length;

    let titolo: string;
    let corpo: string;
    if (totale > 0) {
      titolo = totale === 1 ? "1 abbonamento da controllare" : `${totale} abbonamenti da controllare`;
      corpo = righe.join("\n");
    } else if (prova) {
      titolo = "Notifiche attive ✅";
      corpo = "Funziona! Oggi non ci sono abbonamenti in scadenza.";
    } else {
      return Response.json({ inviate: 0, motivo: "nessuna scadenza oggi" });
    }

    configuraVapid();

    const dispositivi = await leggi<Dispositivo[]>(
      "dispositivi_notifiche?select=id,endpoint,p256dh,auth",
    );

    let inviate = 0;
    const errori: string[] = [];
    await Promise.all(
      dispositivi.map(async (d) => {
        try {
          await webpush.sendNotification(
            { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
            JSON.stringify({ title: titolo, body: corpo, url: "/" }),
          );
          inviate += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          // 404/410: il dispositivo non e' piu' iscritto, lo togliamo.
          if (statusCode === 404 || statusCode === 410) {
            await fetch(`${SUPABASE_URL}/rest/v1/dispositivi_notifiche?id=eq.${d.id}`, {
              method: "DELETE",
              headers: headersDb,
            });
          } else {
            console.error("Invio fallito", statusCode, err);
            const corpoErr = (err as { body?: string }).body ?? "";
            errori.push(`${statusCode ?? ""} ${(err as Error).message ?? err} ${corpoErr}`.trim());
          }
        }
      }),
    );

    return Response.json({ dispositivi: dispositivi.length, inviate, totale, errori });
  } catch (err) {
    console.error(err);
    return Response.json({ errore: String((err as Error)?.message ?? err) }, { status: 500 });
  }
});
