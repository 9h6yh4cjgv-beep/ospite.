import handler from "vinext/server/fetch-handler";
import {purgeExpired} from "../lib/accesso";

// Punto d'ingresso del Worker: il gestore di vinext per pagine e rotte (senza i connettori
// di ChatGPT Sites) e la pulizia notturna di sessioni e link scaduti
// (orario in `triggers.crons` di wrangler.jsonc).
const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return handler.fetch(request, env, ctx);
  },
  async scheduled(_controller: ScheduledController, env: Cloudflare.Env, _ctx: ExecutionContext) {
    if (!env.DB) return;
    const removed = await purgeExpired(env.DB);
    // Solo conteggi nel registro, mai email o token.
    console.info(`[pulizia] link tolti: ${removed.links}, sessioni tolte: ${removed.sessions}`);
  },
};

export default worker;
