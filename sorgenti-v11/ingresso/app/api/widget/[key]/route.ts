import {env} from "cloudflare:workers";
import {booking,json,readInput} from "../../../../lib/restaurant";
export const dynamic="force-dynamic";
type Context={params:Promise<{key:string}>};
type Venue={origin:string;name:string;info:string};
async function handle(req:Request,ctx:Context){
 const {key}=await ctx.params;
 if(!/^[0-9a-f-]{36}$/i.test(key))return json({error:"Assistente non trovato."},404);
 const db=env.DB!;
 const venue=await db.prepare("SELECT origin,name,info FROM venues WHERE id=?").bind(key).first<Venue>();
 const origin=req.headers.get("origin");
 if(!venue||!origin||origin!==venue.origin)return json({error:"Assistente non disponibile su questo dominio."},403);
 const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method==="GET")return json({name:venue.name,info:venue.info},200,cors);
 const parsed=booking.safeParse(await readInput(req));
 if(!parsed.success)return json({error:"Controlla data, ospiti e recapito."},400,cors);
 const {id:receipt,...lead}=parsed.data;
 const channel=origin.startsWith("http:")||new URL(req.url).searchParams.get("test")==="1"?"test":"live";
 const payload=JSON.stringify(lead);
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([origin,channel,lead])));
 const digest=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
 const now=new Date();
 const reference=crypto.randomUUID();
 const result=await db.prepare(`INSERT INTO inbox(id,venue,receipt,digest,submitted,origin,channel,payload)
 SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM venues WHERE id=? AND origin=?)
 AND (SELECT count(*) FROM inbox WHERE venue=? AND submitted>?)<120 ON CONFLICT(venue,receipt) DO NOTHING`)
 .bind(reference,key,receipt,digest,now.toISOString(),origin,channel,payload,key,origin,key,new Date(+now-3600000).toISOString()).run();
 if(!result.meta.changes){
  const prior=await db.prepare("SELECT id,digest FROM inbox WHERE venue=? AND receipt=?").bind(key,receipt).first<{id:string;digest:string}>();
  if(prior?.digest!==digest)return json({error:"Invio non disponibile ora. Riprova più tardi."},429,cors);
  return json({received:true,reference:prior.id},200,cors);
 }
 return json({received:true,reference},201,cors);
}
export const GET=handle,OPTIONS=handle,POST=handle;
