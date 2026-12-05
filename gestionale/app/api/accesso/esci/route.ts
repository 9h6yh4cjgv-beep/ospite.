import {env} from "cloudflare:workers";
import {clearedSessionCookie, endSession, readCookie, sameOrigin} from "../../../../lib/accesso";

export const dynamic="force-dynamic";

// "Esci": chiude la sessione nel database (non solo nel browser) e cancella il cookie.
export async function POST(request:Request) {
  if(!sameOrigin(request))return new Response("Origine non valida.",{status:403});
  if(env.DB)await endSession(env.DB,readCookie(request.headers.get("cookie")));
  return new Response(null,{status:303,headers:{Location:new URL("/",request.url).toString(),"Set-Cookie":clearedSessionCookie(),"Cache-Control":"no-store"}});
}
