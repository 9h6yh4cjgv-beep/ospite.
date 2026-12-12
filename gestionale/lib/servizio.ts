// Richieste del servizio dal sito di Ospite (public/richiedi.html → /api/servizio): un ristoratore chiede
// la demo e le informazioni. Niente zod qui, così i test la caricano senza pacchetti.
//
// Scelte:
//   - campi minimi in due passaggi: il locale (nome, città, tipo, sito facoltativo), poi il contatto
//     (nome, email, telefono e messaggio facoltativi) e la presa visione dell'informativa;
//   - campo trappola «sito_secondario» nascosto alle persone: se è pieno è un programma, si risponde «ricevuto»
//     senza salvare né avvisare;
//   - tetti: SERVIZIO_ORA_IP invii all'ora per impronta dell'IP e SERVIZIO_GIORNO in tutto al giorno,
//     così nessuno riempie il database o la casella di Federico;
//   - le richieste si cancellano da sole dopo CONSERVAZIONE_MESI mesi (pulizia notturna, informativa in public/privacy.html);
//   - «origine»: la campagna da cui arriva la persona (utm_campaign del link, es. «a-it»), per contare le richieste
//     di ogni inserzione. Non è un dato personale, non blocca mai l'invio: se è strana si salva vuota.

type Statement = {bind(...values: unknown[]): Statement};
type BatchResult = {results: Record<string, unknown>[]; meta: {changes?: number}};
export type DbServizio = {prepare(sql: string): Statement; batch(statements: Statement[]): Promise<BatchResult[]> | BatchResult[]};

export const TIPI_LOCALE = ["Ristorante", "Trattoria o osteria", "Pizzeria", "Bar o bistrot", "Altro"] as const;
export const VERSIONE_INFORMATIVA = "2026-12-07-bozza";
export const SERVIZIO_ORA_IP = 5;
export const SERVIZIO_GIORNO = 200;
export const CONSERVAZIONE_MESI = 12;

export type RichiestaServizio = {
  locale: string; citta: string; tipo: typeof TIPI_LOCALE[number]; sito: string;
  nome: string; email: string; telefono: string; messaggio: string; origine: string;
};
export type Lettura = {ok: true; dati: RichiestaServizio} | {ok: false; trappola: true} | {ok: false; trappola: false; campi: string[]};

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
const testo = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max + 1) : "";
const unaRiga = (s: string) => s.replace(/\s+/g, " ");

// Nome della campagna: solo lettere minuscole, cifre, «.», «_», «-», al massimo 60 caratteri; altrimenti vuoto.
export function leggiOrigine(v: unknown): string {
  const o = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^[a-z0-9][a-z0-9._-]{0,59}$/.test(o) ? o : "";
}

// Senza JavaScript il campo nascosto resta vuoto: si legge utm_campaign dalla pagina da cui parte l'invio
// (intestazione Referer, inviata intera solo tra pagine dello stesso sito), e solo se è il nostro sito.
export function origineDaReferer(referer: string | null, sito: string): string {
  if (!referer) return "";
  try {
    const u = new URL(referer);
    return u.origin === sito ? leggiOrigine(u.searchParams.get("utm_campaign")) : "";
  } catch { return ""; }
}

// Il sito è facoltativo: si accetta «trattoria.it» o «https://trattoria.it/menu» e si tiene solo http(s).
function leggiSito(v: string): string | null {
  if (!v) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : "https://" + v);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes(".")) return null;
    return u.toString().slice(0, 200);
  } catch { return null; }
}

export function leggiRichiestaServizio(input: unknown): Lettura {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  if (testo(o.sito_secondario, 200)) return {ok: false, trappola: true};
  const campi: string[] = [];
  const locale = unaRiga(testo(o.locale, 90)), citta = unaRiga(testo(o.citta, 80)), nome = unaRiga(testo(o.nome, 90));
  const email = testo(o.email, 254).toLowerCase(), telefono = unaRiga(testo(o.telefono, 30)), messaggio = testo(o.messaggio, 1000);
  const tipo = testo(o.tipo, 40) as RichiestaServizio["tipo"];
  const sito = leggiSito(testo(o.sito, 200));
  if (!locale || locale.length > 90) campi.push("locale");
  if (!citta || citta.length > 80) campi.push("citta");
  if (!(TIPI_LOCALE as readonly string[]).includes(tipo)) campi.push("tipo");
  if (sito === null) campi.push("sito");
  if (!nome || nome.length > 90) campi.push("nome");
  if (!EMAIL.test(email) || email.length > 254) campi.push("email");
  if (telefono && !/^\+?[0-9 ().\/-]{6,30}$/.test(telefono)) campi.push("telefono");
  if (messaggio.length > 1000) campi.push("messaggio");
  // Casella spuntata: dal modulo arriva "si" (senza JavaScript) oppure true (JSON).
  if (!(o.informativa === true || o.informativa === "si")) campi.push("informativa");
  if (campi.length) return {ok: false, trappola: false, campi};
  return {ok: true, dati: {locale, citta, tipo, sito: sito ?? "", nome, email, telefono, messaggio, origine: leggiOrigine(o.origine)}};
}

// Salva la richiesta se il tetto giornaliero lo permette. Restituisce l'id, oppure null se il tetto è pieno.
export async function salvaRichiestaServizio(db: DbServizio, d: RichiestaServizio, now = new Date()): Promise<string | null> {
  const id = crypto.randomUUID(), stamp = now.toISOString();
  const [r] = await db.batch([
    db.prepare(`INSERT INTO richieste_servizio(id,creata,locale,citta,tipo,sito,nome,email,telefono,messaggio,informativa,stato,origine)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,'Nuova',?
      WHERE (SELECT count(*) FROM richieste_servizio WHERE creata>?)<?`)
      .bind(id, stamp, d.locale, d.citta, d.tipo, d.sito, d.nome, d.email, d.telefono, d.messaggio, VERSIONE_INFORMATIVA, d.origine,
        new Date(now.getTime() - 86400_000).toISOString(), SERVIZIO_GIORNO),
  ]);
  return r.meta.changes ? id : null;
}

// Pulizia notturna: via le richieste più vecchie del periodo di conservazione scritto nell'informativa.
export async function pulisciRichiesteServizio(db: DbServizio, now = new Date()): Promise<number> {
  const limite = new Date(now);
  limite.setUTCMonth(limite.getUTCMonth() - CONSERVAZIONE_MESI);
  const [r] = await db.batch([db.prepare("DELETE FROM richieste_servizio WHERE creata<?").bind(limite.toISOString())]);
  return Number(r.meta.changes ?? 0);
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]!));

// Avviso a chi gestisce Ospite (indirizzo nel segreto OSPITE_AVVISI_SERVIZIO). Qui i recapiti servono per rispondere:
// è l'unico posto dove li legge finché non c'è una vista nel pannello. Il fornitore email è indicato nell'informativa.
export function emailRichiestaServizio(d: RichiestaServizio, id: string): {oggetto: string; testo: string; html: string} {
  const righe: [string, string][] = [
    ["Locale", d.locale], ["Città", d.citta], ["Tipo", d.tipo], ["Sito", d.sito || "—"],
    ["Nome", d.nome], ["Email", d.email], ["Telefono", d.telefono || "—"], ["Messaggio", d.messaggio || "—"],
    ["Origine", d.origine || "diretta"], ["Riferimento", id],
  ];
  return {
    oggetto: `Richiesta del servizio: ${d.locale} (${d.citta})`,
    testo: `Nuova richiesta dal sito di Ospite.\n\n${righe.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nRispondi entro due giorni lavorativi, come promesso sul sito.\n`,
    html: `<!doctype html><html lang="it"><body style="font-family:system-ui,sans-serif;color:#1f1d1a"><h1 style="font-size:20px">Nuova richiesta dal sito di Ospite</h1>
<table style="border-collapse:collapse;font-size:15px">${righe.map(([k, v]) => `<tr><th style="text-align:left;padding:4px 12px 4px 0;vertical-align:top">${esc(k)}</th><td style="padding:4px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table>
<p style="font-size:14px">Rispondi entro due giorni lavorativi, come promesso sul sito.</p></body></html>`,
  };
}
