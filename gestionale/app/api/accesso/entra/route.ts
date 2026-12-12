import {env} from "cloudflare:workers";
import {consumeLoginLink, sameOrigin, sessionCookie} from "../../../../lib/accesso";

export const dynamic="force-dynamic";

// Il pulsante "Entra" della pagina di conferma: usa il link e apre la sessione.
export async function POST(request:Request) {
  if(!sameOrigin(request))return new Response("Origine non valida.",{status:403});
  const db=env.DB;
  let token:FormDataEntryValue|null=null;
  try{token=(await request.formData()).get("token");}catch{}
  const opened=db?await consumeLoginLink(db,token,new Date(),{ammessi:env.OSPITE_GESTORI_AMMESSI,demo:env.OSPITE_DEMO_OWNER_EMAIL}):null;
  if(!opened)return Response.redirect(new URL("/accesso?errore=scaduto",request.url).toString(),303);
  return new Response(null,{status:303,headers:{Location:new URL(opened.returnTo,request.url).toString(),"Set-Cookie":sessionCookie(opened.sessionToken),"Cache-Control":"no-store"}});
}
