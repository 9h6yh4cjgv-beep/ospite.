import {env} from "cloudflare:workers";
import * as cloudflare from "cloudflare:workers";
import {z} from "zod";
import {json,readInput} from "../../../../lib/restaurant";
import {avvisaGestore} from "../../../../lib/notifiche";
import {chatAttiva,contaMessaggio,rispondi} from "../../../../lib/chat";

// Chat con l'assistente AI nel pulsante del sito del locale. Stesse regole d'origine del modulo
// (/api/widget/<id>): solo il dominio registrato per il locale, oppure questo sito per l'anteprima (Prove).
export const dynamic="force-dynamic";
type Context={params:Promise<{key:string}>};
type Venue={id:string,name:string,origin:string,info:string};
const turno=z.object({
  conversazione:z.string().uuid(),
  messaggi:z.array(z.object({ruolo:z.enum(["cliente","assistente"]),testo:z.string().trim().min(1).max(1000)})).min(1).max(20)
}).strict();
const AI_GIU="L’assistente non risponde in questo momento. Puoi lasciare la richiesta con il modulo «Gruppi ed eventi».";
const TETTO="L’assistente ha ricevuto troppi messaggi. Puoi lasciare la richiesta con il modulo «Gruppi ed eventi».";
// Il codice "ai-<stato>" viene da lib/chat.ts; tutto il resto diventa "errore interno".
function codice(errore:unknown):string {
  const m=(errore as {message?:unknown}|null)?.message;
  return typeof m==="string"&&/^ai-\d{3}$/.test(m)?m:"errore interno";
}
function dopoLaRisposta(lavoro:Promise<unknown>):Promise<unknown> {
  const waitUntil=(cloudflare as {waitUntil?:(p:Promise<unknown>)=>void}).waitUntil;
  if(typeof waitUntil==="function"){waitUntil(lavoro);return Promise.resolve();}
  return lavoro;
}
async function handle(request:Request,ctx:Context) {
  const {key}=await ctx.params;
  if(!/^[0-9a-f-]{36}$/i.test(key))return json({error:"Chat non trovata."},404);
  const db=env.DB!;
  const venue=await db.prepare("SELECT id,name,origin,info FROM venues WHERE id=?").bind(key).first<Venue>();
  if(!venue)return json({error:"Chat non trovata."},404);
  const self=new URL(request.url).origin;
  const origin=request.headers.get("origin")??"";
  if(origin!==venue.origin && origin!==self)return json({error:"Dominio non configurato."},403);
  const cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type"};
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(!chatAttiva(env))return json({error:"Chat non attiva."},404,cors);
  const parsed=turno.safeParse(await readInput(request,24000));
  if(!parsed.success)return json({error:"Messaggio non valido."},400,cors);
  const cronologia=parsed.data.messaggi.map(m=>({role:m.ruolo==="cliente"?"user" as const:"assistant" as const,content:m.testo}));
  // L'AI vuole una conversazione che inizia e finisce con il cliente.
  while(cronologia.length&&cronologia[0].role!=="user")cronologia.shift();
  if(!cronologia.length||cronologia[cronologia.length-1].role!=="user")return json({error:"Messaggio non valido."},400,cors);
  const ip=request.headers.get("cf-connecting-ip")??"sconosciuto";
  const conteggio=await contaMessaggio(db,env,venue.id,ip);
  if(conteggio!=="ok")return json({risposta:TETTO,riferimento:null,limite:true},429,cors);
  const isTest=origin===self||new URL(request.url).searchParams.get("test")==="1";
  try{
    const {risposta,riferimento}=await rispondi({db,env,venue,canale:isTest?"test":"live",origin,conversazione:parsed.data.conversazione,
      nuovaRichiesta:r=>dopoLaRisposta(avvisaGestore(db,env,{venueId:venue.id,locale:venue.name,riferimento:r.riferimento,data:r.data,ospiti:r.ospiti,prova:isTest},self))},cronologia);
    return json({risposta:risposta||AI_GIU,riferimento},200,cors);
  }catch(errore){
    // Solo il codice nel registro (es. ai-529), mai testi o recapiti del cliente.
    console.warn(`[chat] risposta non riuscita: ${codice(errore)}`);
    return json({risposta:AI_GIU,riferimento:null},502,cors);
  }
}
export const OPTIONS=handle;
export const POST=handle;
