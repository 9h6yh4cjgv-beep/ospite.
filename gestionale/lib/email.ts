// Invio email del gestionale: link di accesso del gestore e avviso di nuova richiesta.
// Fornitore configurabile con tre variabili (nomi vuoti in .env.example, chiave solo con `wrangler secret put`):
//   OSPITE_EMAIL_FORNITORE  "resend" oppure "brevo"
//   OSPITE_EMAIL_MITTENTE   "Ospite <avvisi@dominio-verificato>" (dominio verificato presso il fornitore)
//   OSPITE_EMAIL_CHIAVE     chiave API del fornitore (segreta)
// Si usano le API HTTPS dei fornitori perché un Worker non può aprire connessioni SMTP.
// Nel registro finiscono solo fornitore ed esito, mai indirizzi, link o contenuti.

export type EmailEnv = {
  OSPITE_EMAIL_FORNITORE?: string;
  OSPITE_EMAIL_MITTENTE?: string;
  OSPITE_EMAIL_CHIAVE?: string;
};
export type Contenuto = {oggetto: string; testo: string; html: string};
export type Messaggio = Contenuto & {a: string};
export type Esito =
  | {inviato: true}
  | {inviato: false; motivo: "non-configurato" | "indirizzo" | "rifiutato" | "rete"; stato?: number};
type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export const FORNITORI = ["resend", "brevo"] as const;
type Fornitore = typeof FORNITORI[number];
const INDIRIZZO = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
const TEMPO_MASSIMO_MS = 8000;

// "Nome <indirizzo>" oppure solo "indirizzo".
export function leggiMittente(valore: unknown): {nome?: string; email: string} | null {
  if (typeof valore !== "string") return null;
  const v = valore.trim();
  const m = /^(.*?)\s*<([^<>]+)>$/.exec(v);
  const email = (m ? m[2] : v).trim();
  const nome = m ? m[1].trim().replace(/^"|"$/g, "") : "";
  if (!INDIRIZZO.test(email) || /[\r\n]/.test(nome)) return null;
  return nome ? {nome, email} : {email};
}

function fornitore(env: EmailEnv): Fornitore | null {
  const f = (env.OSPITE_EMAIL_FORNITORE ?? "").trim().toLowerCase();
  return (FORNITORI as readonly string[]).includes(f) ? f as Fornitore : null;
}

export function emailConfigurata(env: EmailEnv): boolean {
  return Boolean(fornitore(env) && leggiMittente(env.OSPITE_EMAIL_MITTENTE) && env.OSPITE_EMAIL_CHIAVE?.trim());
}

// Oggetto su una riga sola e di lunghezza ragionevole (nessun a-capo che altererebbe le intestazioni).
const unaRiga = (s: string, max = 150) => s.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);

function richiesta(f: Fornitore, chiave: string, mittente: {nome?: string; email: string}, msg: Messaggio): {url: string; init: RequestInit} {
  const oggetto = unaRiga(msg.oggetto);
  if (f === "resend") {
    return {url: "https://api.resend.com/emails", init: {method: "POST",
      headers: {"authorization": `Bearer ${chiave}`, "content-type": "application/json"},
      body: JSON.stringify({from: mittente.nome ? `${mittente.nome} <${mittente.email}>` : mittente.email, to: [msg.a], subject: oggetto, text: msg.testo, html: msg.html})}};
  }
  return {url: "https://api.brevo.com/v3/smtp/email", init: {method: "POST",
    headers: {"api-key": chiave, "content-type": "application/json", "accept": "application/json"},
    body: JSON.stringify({sender: mittente.nome ? {name: mittente.nome, email: mittente.email} : {email: mittente.email}, to: [{email: msg.a}], subject: oggetto, textContent: msg.testo, htmlContent: msg.html})}};
}

export async function inviaEmail(env: EmailEnv, msg: Messaggio, fetchFn: Fetch = fetch): Promise<Esito> {
  const f = fornitore(env), mittente = leggiMittente(env.OSPITE_EMAIL_MITTENTE), chiave = env.OSPITE_EMAIL_CHIAVE?.trim();
  if (!f || !mittente || !chiave) return {inviato: false, motivo: "non-configurato"};
  if (!INDIRIZZO.test(msg.a) || msg.a.length > 254) return {inviato: false, motivo: "indirizzo"};
  const {url, init} = richiesta(f, chiave, mittente, msg);
  let risposta: Response;
  try {
    risposta = await fetchFn(url, {...init, signal: AbortSignal.timeout(TEMPO_MASSIMO_MS)});
  } catch {
    console.warn(`[email] invio non riuscito: ${f}, rete o tempo scaduto`);
    return {inviato: false, motivo: "rete"};
  }
  if (risposta.ok) return {inviato: true};
  console.warn(`[email] invio non riuscito: ${f}, risposta ${risposta.status}`);
  return {inviato: false, motivo: "rifiutato", stato: risposta.status};
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]!));

function pagina(titolo: string, righe: string[], pulsante: {testo: string; url: string}, nota: string): string {
  return `<!doctype html><html lang="it"><body style="margin:0;padding:24px;background:#f6f4ef;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1f1d1a">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:24px">
<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(titolo)}</h1>
${righe.map(r => `<p style="font-size:16px;line-height:1.5;margin:0 0 12px">${escapeHtml(r)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${escapeHtml(pulsante.url)}" style="display:inline-block;background:#1f4d3a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:16px">${escapeHtml(pulsante.testo)}</a></p>
<p style="font-size:13px;line-height:1.5;color:#5c574f;margin:0">${escapeHtml(nota)}</p>
</div></body></html>`;
}

export function emailLinkAccesso(link: string, minuti: number): Contenuto {
  const nota = `Il link vale ${minuti} minuti e si usa una volta sola. Se non hai chiesto tu l'accesso, ignora questa email: senza il link nessuno entra.`;
  return {
    oggetto: "Il tuo link per entrare in Ospite",
    testo: `Ciao,\n\nper entrare nel pannello di Ospite apri questo link e premi «Entra»:\n${link}\n\n${nota}\n`,
    html: pagina("Entra in Ospite", ["Per entrare nel pannello apri il link e premi «Entra»."], {testo: "Apri il link di accesso", url: link}, nota),
  };
}

// Data dell'evento in italiano ("venerdì 12 giugno 2099"); se non è una data valida resta com'è.
export function dataItaliana(iso: string): string {
  const d = new Date(iso + "T12:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("it-IT", {weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"}).format(d);
}

// Avviso al gestore. Di proposito senza nome, email, telefono o note del cliente:
// l'email passa per un fornitore esterno e resta nelle caselle, i dettagli si leggono nel pannello.
export function emailNuovaRichiesta(r: {locale: string; riferimento: string; data: string; ospiti: number; pannello: string; prova: boolean}): Contenuto {
  const locale = unaRiga(r.locale, 80);
  const quando = dataItaliana(r.data);
  const persone = r.ospiti === 1 ? "1 persona" : `${r.ospiti} persone`;
  const prefisso = r.prova ? "Prova · " : "";
  const righe = [
    r.prova ? `È arrivata una richiesta di prova per ${locale} (inviata dal pannello o con il link di prova).` : `È arrivata una nuova richiesta per ${locale}.`,
    `Per ${quando}, ${persone}.`,
    `Riferimento: ${r.riferimento}`,
  ];
  const nota = "Nome e recapiti del cliente sono nel pannello, non in questa email. Ricevi questo avviso perché gestisci questo locale su Ospite.";
  return {
    oggetto: `${prefisso}Nuova richiesta: ${quando}, ${persone} · ${locale}`,
    testo: `${righe.join("\n")}\n\nApri il pannello per rispondere:\n${r.pannello}\n\n${nota}\n`,
    html: pagina(r.prova ? "Richiesta di prova" : "Nuova richiesta", righe, {testo: "Apri il pannello", url: r.pannello}, nota),
  };
}
