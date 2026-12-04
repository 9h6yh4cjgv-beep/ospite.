import {env} from "cloudflare:workers";
import * as cloudflare from "cloudflare:workers";
import {booking,json,readInput} from "../../../../lib/restaurant";
import {avvisaGestore} from "../../../../lib/notifiche";

export const dynamic="force-dynamic";
type Context={params:Promise<{key:string}>};
type Venue={id:string,name:string,origin:string,info:string};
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
  const venue=await db.prepare("SELECT id,name,origin,info FROM venues WHERE id=?").bind(key).first<Venue>();
  if(!venue)return json({error:"Widget non trovato."},404);
  const self=new URL(request.url).origin;
  const origin=request.headers.get("origin")??(request.method==="GET"?self:"");
  if(origin!==venue.origin && origin!==self)return json({error:"Dominio non configurato."},403);
  const cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type"};
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(request.method==="GET")return json({name:venue.name,info:venue.info},200,cors);
  const parsed=booking.safeParse(await readInput(request));
  if(!parsed.success)return json({error:"Controlla data, ospiti e recapito."},400,cors);
  const v=parsed.data;
  const now=new Date().toISOString();
  const isTest = origin === self || new URL(request.url).searchParams.get("test") === "1";
  const channel = isTest ? "test" : "live";
  // Legacy direct submissions used the browser receipt as their record ID.
  const receiptMatch="venue_id=? AND (direct_receipt=? OR (direct_receipt IS NULL AND id=?))";
  const [saved, ,lookup]=await db.batch<{id:string}>([
    db.prepare(`INSERT INTO inquiries(id,venue_id,direct_receipt,submitted,event_date,guests,contact,email,notes,status,channel,submitted_origin)
      SELECT CASE WHEN EXISTS(SELECT 1 FROM inquiries WHERE id=?) THEN ? ELSE ? END,
      ?,?,?,?,?,?,?,?,'Da valutare',?,?
      WHERE NOT EXISTS(SELECT 1 FROM inquiries WHERE ${receiptMatch})
      AND (SELECT count(*) FROM inquiries WHERE venue_id=? AND submitted>?)<120`)
      .bind(v.id,crypto.randomUUID(),v.id,venue.id,v.id,now,v.eventDate,v.guests,v.contact,v.email,v.notes,channel,origin,
        venue.id,v.id,v.id,venue.id,new Date(Date.now()-3600000).toISOString()),
    db.prepare("INSERT INTO activity(inquiry,changed,status) SELECT id,submitted,status FROM inquiries WHERE venue_id=? AND direct_receipt=? AND changes()=1")
      .bind(venue.id,v.id),
    db.prepare(`SELECT id FROM inquiries WHERE ${receiptMatch} AND email=? AND event_date=? AND guests=? AND contact=? AND notes=?
      AND (channel='legacy' OR (channel=? AND submitted_origin=?))`)
      .bind(venue.id,v.id,v.id,v.email,v.eventDate,v.guests,v.contact,v.notes,channel,origin)
  ]);
  const reference=lookup.results[0]?.id;
  if(!reference)return json({error:"Invio non disponibile ora. Riprova più tardi."},429,cors);
  if(saved.meta.changes)await dopoLaRisposta(avvisaGestore(db,env,{venueId:venue.id,locale:venue.name,riferimento:reference,data:v.eventDate,ospiti:v.guests,prova:isTest},self));
  return json({received:true,reference},saved.meta.changes?201:200,cors);
}
export const GET=handle;
export const OPTIONS=handle;
export const POST=handle;
