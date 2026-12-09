import {env} from "cloudflare:workers";
import {clearedSessionCookie, endAllSessions, endSession, readCookie, sameOrigin} from "../../../../lib/accesso";

export const dynamic="force-dynamic";

// "Esci": chiude la sessione nel database (non solo nel browser) e cancella il cookie.
// Con il campo tutti=1 ("Esci da tutti i dispositivi") chiude tutte le sessioni del gestore.
export async function POST(request:Request) {
  if(!sameOrigin(request))return new Response("Origine non valida.",{status:403});
  let tutti=false;
  try{tutti=(await request.formData()).get("tutti")==="1";}catch{}
  const token=readCookie(request.headers.get("cookie"));
  if(env.DB){if(tutti)await endAllSessions(env.DB,token);else await endSession(env.DB,token);}
  const dove=tutti?"/accesso?uscito=tutti":"/";
  return new Response(null,{status:303,headers:{Location:new URL(dove,request.url).toString(),"Set-Cookie":clearedSessionCookie(),"Cache-Control":"no-store"}});
}
