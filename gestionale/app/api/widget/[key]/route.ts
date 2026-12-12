import {env} from "cloudflare:workers";
import * as cloudflare from "cloudflare:workers";
import {booking,json,readInput,testiPer,lingua,indirizzoInformativa} from "../../../../lib/restaurant";
import {avvisaGestore} from "../../../../lib/notifiche";
import {contaInvio,INVII_ORA_IP,salvaRichiesta} from "../../../../lib/richieste";
import {chatAttiva} from "../../../../lib/chat";

export const dynamic="force-dynamic";
type Context={params:Promise<{key:string}>};
type Venue={id:string,name:string,origin:string,info:string,lingua:string,privacy:string};
// L'avviso al gestore parte dopo la risposta al cliente (waitUntil del Worker), così il cliente non aspetta il fornitore email.
// Dove waitUntil non c'è (test, vecchi runtime) si aspetta l'invio, che comunque non fa mai fallire la richiesta.
function dopoLaRisposta(lavoro:Promise<unknown>):Promise<unknown> {
  const waitUntil=(cloudflare as {waitUntil?:(p:Promise<unknown>)=>void}).waitUntil;
  if(typeof waitUntil==="function"){waitUntil(lavoro);return Promise.resolve();}
  return lavoro;
}
async function handle(request:Request,ctx:Context) {
  const {key}=await ctx.params;
  if(!/^[0-9a-f-]{36}$/i.test(key))return json({error:"Widget non trovato."},404);
  const db=env.DB!;
  const venue=await db.prepare("SELECT id,name,origin,info,lingua,privacy FROM venues WHERE id=?").bind(key).first<Venue>();
  if(!venue)return json({error:"Widget non trovato."},404);
  // Da qui i messaggi per il cliente sono nella lingua scelta dal gestore (lib/restaurant.ts, testiPer).
  const t=testiPer(venue.lingua);
  const self=new URL(request.url).origin;
  const origin=request.headers.get("origin")??(request.method==="GET"?self:"");
  if(origin!==venue.origin && origin!==self)return json({error:t.dominio},403);
  const cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type"};
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(request.method==="GET")return json({name:venue.name,info:venue.info,chat:chatAttiva(env),lingua:lingua(venue.lingua),privacy:indirizzoInformativa(venue.privacy)||""},200,cors);
  const parsed=booking.safeParse(await readInput(request));
  if(!parsed.success)return json({error:t.datiModulo},400,cors);
  const v=parsed.data;
  // Tetto per indirizzo IP prima di salvare (lib/richieste.ts): una sola persona non riempie il tetto del locale.
  if(!(await contaInvio(db,request.headers.get("cf-connecting-ip")??"sconosciuto",new Date(),"modulo",INVII_ORA_IP,env.OSPITE_IP_CHIAVE)))
    return json({error:t.troppiInvii},429,cors);
  const isTest = origin === self || new URL(request.url).searchParams.get("test") === "1";
  const channel = isTest ? "test" : "live";
  const {riferimento:reference,nuova}=await salvaRichiesta(env.DB!,venue.id,v,channel,origin);
  if(!reference)return json({error:t.invioNonDisponibile},429,cors);
  if(nuova)await dopoLaRisposta(avvisaGestore(db,env,{venueId:venue.id,locale:venue.name,riferimento:reference,data:v.eventDate,ospiti:v.guests,prova:isTest},self));
  return json({received:true,reference},nuova?201:200,cors);
}
export const GET=handle;
export const OPTIONS=handle;
export const POST=handle;
