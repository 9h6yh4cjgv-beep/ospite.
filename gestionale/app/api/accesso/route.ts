import {env} from "cloudflare:workers";
import {confirmUrl, createLoginLink, LINK_MINUTES, normalizeEmail, sameOrigin} from "../../../lib/accesso";
import {emailConfigurata, emailLinkAccesso, inviaEmail} from "../../../lib/email";

export const dynamic="force-dynamic";
const back=(request:Request,query:string)=>Response.redirect(new URL("/accesso?"+query,request.url).toString(),303);

// Il modulo di /accesso chiede un link. La risposta è la stessa sia che l'email sia già registrata sia che no.
export async function POST(request:Request) {
  if(!sameOrigin(request))return new Response("Origine non valida.",{status:403});
  const db=env.DB;
  if(!db)return back(request,"errore=servizio");
  let form:FormData;
  try{form=await request.formData();}catch{return back(request,"errore=email");}
  const requester=request.headers.get("cf-connecting-ip")??"sconosciuto";
  const result=await createLoginLink(db,{email:form.get("email"),returnTo:form.get("return_to"),requester,chiave:env.OSPITE_IP_CHIAVE,ammessi:env.OSPITE_GESTORI_AMMESSI,demo:env.OSPITE_DEMO_OWNER_EMAIL});
  if(result.status==="invalid")return back(request,"errore=email");
  if(result.status==="limited")return back(request,"errore=troppi");
  // Email non ammessa (OSPITE_GESTORI_AMMESSI): stessa risposta di un invio riuscito, ma nessuna email parte.
  if(!result.inviare){console.info("[accesso] link non spedito: email non ammessa");return back(request,"inviato=1");}
  const delivered=await deliverLink(request,normalizeEmail(form.get("email"))!,confirmUrl(request,result.token));
  return back(request,delivered?"inviato=1":"errore=invio");
}

// Con l'email configurata (lib/email.ts) il link parte verso l'indirizzo scritto nel modulo.
// Senza email, solo in sviluppo su localhost, il link si legge nel terminale:
// in produzione la variabile non va mai impostata e, anche se lo fosse, qui non verrebbe usata.
async function deliverLink(request:Request,email:string,link:string):Promise<boolean> {
  if(emailConfigurata(env))return (await inviaEmail(env,{a:email,...emailLinkAccesso(link,LINK_MINUTES)})).inviato;
  const host=new URL(request.url).hostname;
  const local=host==="localhost"||host==="127.0.0.1";
  if(local&&env.OSPITE_ACCESSO_LINK_IN_CONSOLE==="1"){console.info("[accesso] link per lo sviluppo locale: "+link);return true;}
  return false;
}
