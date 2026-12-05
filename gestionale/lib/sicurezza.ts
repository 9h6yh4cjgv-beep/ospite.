// Intestazioni HTTP di sicurezza per ogni risposta del Worker (pagine, rotte API, redirect).
// Le stesse regole stanno in public/_headers per i file statici, che Cloudflare può servire senza passare dal Worker.
// Niente Content-Security-Policy completa sugli script: le pagine di vinext usano script in linea
// e una politica non provata in un browser vero rischierebbe di rompere il pannello. Qui solo regole sicure:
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
