import {z} from "zod";

export const states = ["Da valutare", "In lavorazione", "Confermata", "Archiviata"] as const;
const domain = z.string().trim().max(255).url().refine(value => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash;
  } catch { return false; }
}, "Inserisci il dominio HTTPS, senza un percorso.").transform(value => new URL(value).origin);
// Informativa privacy del locale: pagina HTTPS qualsiasi (anche con percorso), senza credenziali; vuota = nessun link.
// Solo https: così il pulsante non apre mai indirizzi javascript:, data: o http: sul sito del cliente.
export function indirizzoInformativa(valore: unknown): string | null {
  if (typeof valore !== "string") return null;
  const testo = valore.trim();
  if (!testo) return "";
  if (testo.length > 500) return null;
  try {
    const u = new URL(testo);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
    return u.href;
  } catch { return null; }
}
const informativa = z.string().max(600).default("")
  .refine(valore => indirizzoInformativa(valore) !== null, "Inserisci l'indirizzo HTTPS della pagina dell'informativa.")
  .transform(valore => indirizzoInformativa(valore) ?? "");
export const profile = z.object({
  name:z.string().trim().min(1).max(90),
  origin:domain,
  info:z.string().trim().max(1200),
  // Lingua dei testi per i clienti (assistente AI e messaggi del server). Assente = italiano, come prima.
  lingua:z.enum(["it","en"]).default("it"),
  // Assente = nessun link, come prima (locali salvati prima della migrazione 0011).
  privacy:informativa
});
export const statusChange = z.object({ id:z.string().uuid(), status:z.enum(states), previous:z.enum(states) });
// Cancellazione di una richiesta dal pannello (diritto alla cancellazione del cliente, art. 17 GDPR):
// il gestore deve riscrivere il nome del cliente come conferma, così un tocco sbagliato non cancella nulla.
export const cancellazione = z.object({id:z.string().uuid(), conferma:z.string().max(200)}).strict();
export const agendaDay = z.string().date();
export const calendarSetting = z.object({service:z.literal("calendar-export"),enabled:z.boolean()}).strict();
export const booking = z.object({
  id:z.string().uuid(),
  contact:z.string().trim().min(1).max(120),
  email:z.string().trim().email().max(254),
  eventDate:z.string().date().refine(value => value >= new Date(Date.now()-86400000).toISOString().slice(0,10)),
  guests:z.number().int().min(1).max(10000),
  notes:z.string().trim().max(1200)
});
export async function readInput(request:Request,limite=12000) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks:Uint8Array[]=[]; let size=0;
  try {
    while (true) {
      const {done,value}=await reader.read(); if(done) break;
      size+=value.byteLength;
      if(size>limite){await reader.cancel();return null;}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size); let pos=0;
    for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {return null;}
}
export function json(data:unknown,status=200,headers:Record<string,string>={}) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store",...headers}});
}

// Lingua del locale (impostazioni del gestore): testi che il server manda ai clienti del pulsante.
// "it" per i locali italiani, "en" per le prove a Cambridge. Il gestionale resta in italiano.
// Fuso orario: scelto insieme alla lingua (Italia oppure Regno Unito), serve all'assistente per capire "domani".
export const LINGUE = ["it", "en"] as const;
export type Lingua = typeof LINGUE[number];

export function lingua(valore: unknown): Lingua {
  return valore === "en" ? "en" : "it";
}

export const FUSI: Record<Lingua, string> = {it: "Europe/Rome", en: "Europe/London"};

const testi = {
  it: {
    dominio: "Dominio non configurato.",
    datiModulo: "Controlla data, ospiti e recapito.",
    troppiInvii: "Troppi invii da questa connessione. Riprova tra un'ora o contatta il locale.",
    invioNonDisponibile: "Invio non disponibile ora. Riprova più tardi.",
    chatNonAttiva: "Chat non attiva.",
    messaggioNonValido: "Messaggio non valido.",
    aiGiu: "L’assistente non risponde in questo momento. Puoi lasciare la richiesta con il modulo «Gruppi ed eventi».",
    tetto: "L’assistente ha ricevuto troppi messaggi. Puoi lasciare la richiesta con il modulo «Gruppi ed eventi».",
    riferimento: "Riferimento",
    arrivata: "La richiesta è arrivata al locale.",
    statoAttesa: "in attesa di risposta del locale",
  },
  en: {
    dominio: "This website is not set up for the assistant.",
    datiModulo: "Check the date, number of guests and contact details.",
    troppiInvii: "Too many requests from this connection. Try again in an hour or contact the restaurant.",
    invioNonDisponibile: "Sending is not available right now. Please try again later.",
    chatNonAttiva: "Chat not available.",
    messaggioNonValido: "This message could not be read. Please try again.",
    aiGiu: "The assistant is not replying right now. You can leave your request with the “Groups and events” form.",
    tetto: "The assistant has received too many messages. You can leave your request with the “Groups and events” form.",
    riferimento: "Reference",
    arrivata: "Your request has reached the restaurant.",
    statoAttesa: "waiting for the restaurant's reply",
  },
} satisfies Record<Lingua, Record<string, string>>;

export type Testi = typeof testi.it;

export function testiPer(valore: unknown): Testi {
  return testi[lingua(valore)];
}
