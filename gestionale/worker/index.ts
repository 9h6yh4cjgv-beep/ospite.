import handler from "vinext/server/fetch-handler";
import {purgeExpired} from "../lib/accesso";
import {pulisciContatori} from "../lib/chat";
import {pulisciRichiesteVecchie} from "../lib/richieste";
import {pulisciRichiesteServizio} from "../lib/servizio";
import {conIntestazioni} from "../lib/sicurezza";

// Punto d'ingresso del Worker: il gestore di vinext per pagine e rotte (senza i connettori
// di ChatGPT Sites) e la pulizia notturna di sessioni, link e contatori della chat scaduti
// (orario in `triggers.crons` di wrangler.jsonc).
const worker = {
  // Ogni risposta esce con le intestazioni di sicurezza (lib/sicurezza.ts).
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return conIntestazioni(await handler.fetch(request, env, ctx));
  },
  async scheduled(_controller: ScheduledController, env: Cloudflare.Env, _ctx: ExecutionContext) {
    if (!env.DB) return;
    const removed = await purgeExpired(env.DB);
    // Solo conteggi nel registro, mai email o token.
    const contatori = await pulisciContatori(env.DB);
    // Richieste del servizio più vecchie di 12 mesi (informativa in public/privacy.html).
    const servizio = await pulisciRichiesteServizio(env.DB);
    // Richieste dei clienti (e loro cronologia) oltre CONSERVAZIONE_RICHIESTE_MESI dall'invio e dall'evento.
    const clienti = await pulisciRichiesteVecchie(env.DB);
    console.info(`[pulizia] link tolti: ${removed.links}, sessioni tolte: ${removed.sessions}, contatori chat tolti: ${contatori}, richieste del servizio tolte: ${servizio}, richieste dei clienti tolte: ${clienti}`);
  },
};

export default worker;
