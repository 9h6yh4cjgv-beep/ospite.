// Intestazioni HTTP di sicurezza per ogni risposta del Worker (pagine, rotte API, redirect).
// Le stesse regole stanno in public/_headers per i file statici, che Cloudflare può servire senza passare dal Worker.
// Niente Content-Security-Policy completa sugli script del pannello: le pagine di vinext usano script in linea
// e una politica non provata in un browser vero rischierebbe di rompere il pannello (le pagine statiche
// del sito ne hanno una completa: CSP_PAGINE_SITO più sotto). Qui solo regole sicure:
// il gestionale non si può mettere dentro un iframe di un altro sito (clickjacking sui pulsanti di stato),
// niente plugin, niente <base> estranei, moduli solo verso questo sito.
export const INTESTAZIONI_SICUREZZA: Readonly<Record<string, string>> = Object.freeze({
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
});

// Politica completa per le pagine statiche del sito di Ospite (servizio, richiedi, grazie, privacy, hub delle demo):
// sono scritte da strumenti (sito.mjs, hub.mjs) senza script in linea, quindi qui si può chiudere tutto
// tranne i file di questo stesso sito. È la pagina dove un ristoratore scrive nome, email e telefono:
// se un giorno entrasse HTML estraneo, il browser non eseguirebbe script né manderebbe dati altrove.
// Gli stili in linea restano permessi (<style> e style="" generati dagli strumenti): un'impronta per ogni
// pagina andrebbe rifatta a ogni modifica grafica, e uno stile non può leggere o spedire i dati del modulo.
// Le demo dei locali (public/demo/<slug>/) e il pannello (vinext) hanno script in linea e restano fuori.
export const CSP_PAGINE_SITO = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "font-src 'self'", "connect-src 'self'", "form-action 'self'", "frame-ancestors 'none'",
  "base-uri 'none'", "object-src 'none'",
].join("; ");
// Percorsi con e senza «.html»: Cloudflare serve /servizio.html come /servizio (html_handling predefinito).
export const PAGINE_SITO: readonly string[] = Object.freeze(
  ["servizio", "richiedi", "grazie", "privacy", "demo"].flatMap(n => ["/" + n, "/" + n + ".html"]),
);

// Aggiunge le intestazioni mancanti senza toccare quelle già messe da una rotta (es. CORS del pulsante).
// Le risposte di Response.redirect hanno intestazioni immutabili: si crea sempre una copia.
export function conIntestazioni(risposta: Response): Response {
  if (risposta.status === 101) return risposta; // websocket: la risposta va restituita così com'è
  const copia = new Response(risposta.body, risposta);
  for (const [nome, valore] of Object.entries(INTESTAZIONI_SICUREZZA)) {
    if (!copia.headers.has(nome)) copia.headers.set(nome, valore);
  }
  return copia;
}
