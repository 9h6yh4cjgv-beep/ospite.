import {env} from "cloudflare:workers";
import * as cloudflare from "cloudflare:workers";
import {json} from "../../../lib/restaurant";
import {contaInvio} from "../../../lib/richieste";
import {emailRichiestaServizio,leggiRichiestaServizio,origineDaReferer,salvaRichiestaServizio,SERVIZIO_ORA_IP} from "../../../lib/servizio";
import {emailConfigurata,inviaEmail} from "../../../lib/email";

// Richiesta del servizio dal sito di Ospite (public/richiedi.html). Due modi di arrivo:
//   - JSON da public/richiedi.js (risposta JSON, la pagina mostra il messaggio);
//   - modulo classico senza JavaScript (risposta 303 verso /grazie.html o di nuovo verso /richiedi.html?errore=…).
// Solo dallo stesso sito: un Origin diverso viene rifiutato (niente invii da pagine altrui).
export const dynamic="force-dynamic";
const LIMITE=8000;

function dopoLaRisposta(lavoro:Promise<unknown>):Promise<unknown> {
  const waitUntil=(cloudflare as {waitUntil?:(p:Promise<unknown>)=>void}).waitUntil;
  if(typeof waitUntil==="function"){waitUntil(lavoro);return Promise.resolve();}
  return lavoro;
}

async function leggiCorpo(request:Request):Promise<{dati:unknown,modulo:boolean}|null> {
  const tipo=request.headers.get("content-type")??"";
  const modulo=tipo.startsWith("application/x-www-form-urlencoded");
  if(!modulo&&!tipo.startsWith("application/json"))return null;
  const testo=await request.text().catch(()=>null);
  if(testo===null||testo.length>LIMITE)return null;
  if(modulo)return {dati:Object.fromEntries(new URLSearchParams(testo)),modulo};
  try{return {dati:JSON.parse(testo),modulo};}catch{return null;}
}

export async function POST(request:Request) {
  const self=new URL(request.url).origin;
  const origin=request.headers.get("origin");
  if(origin&&origin!==self)return json({error:"Invio non permesso da questo sito."},403);
  const corpo=await leggiCorpo(request);
  const rispondi=(esito:"ricevuta"|"campi"|"troppi"|"tecnico",stato:number,campi:string[]=[])=>{
    if(corpo?.modulo)return new Response(null,{status:303,headers:{location:esito==="ricevuta"?"/grazie.html":`/richiedi.html?errore=${esito}#errore-${esito}`,"Cache-Control":"private, no-store"}});
    const messaggi={ricevuta:"",campi:"Controlla i campi segnati.",troppi:"Troppi invii da questa connessione. Riprova tra un'ora.",tecnico:"Invio non riuscito. Riprova più tardi."};
    return esito==="ricevuta"?json({ricevuta:true},stato):json({error:messaggi[esito],campi},stato);
  };
  if(!corpo)return rispondi("campi",400);
  const letta=leggiRichiestaServizio(corpo.dati);
  // Campo trappola pieno: si risponde come se fosse andato tutto bene, senza salvare.
  if(!letta.ok&&letta.trappola)return rispondi("ricevuta",200);
  if(!letta.ok)return rispondi("campi",400,"campi" in letta?letta.campi:[]);
  if(!letta.dati.origine)letta.dati.origine=origineDaReferer(request.headers.get("referer"),self);
  const db=env.DB!;
  if(!(await contaInvio(db,request.headers.get("cf-connecting-ip")??"sconosciuto",new Date(),"servizio",SERVIZIO_ORA_IP,env.OSPITE_IP_CHIAVE)))return rispondi("troppi",429);
  const id=await salvaRichiestaServizio(db,letta.dati);
  if(!id)return rispondi("tecnico",503);
  const a=env.OSPITE_AVVISI_SERVIZIO?.trim();
  if(a&&emailConfigurata(env))await dopoLaRisposta(inviaEmail(env,{a,...emailRichiestaServizio(letta.dati,id)}).catch(()=>undefined));
  return rispondi("ricevuta",201);
}
