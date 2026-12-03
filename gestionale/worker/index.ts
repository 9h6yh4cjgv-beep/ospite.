import handler from "vinext/server/fetch-handler";

// Punto d'ingresso del Worker: solo il gestore di vinext, senza i connettori di ChatGPT Sites.
const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return handler.fetch(request, env, ctx);
  },
};

export default worker;
