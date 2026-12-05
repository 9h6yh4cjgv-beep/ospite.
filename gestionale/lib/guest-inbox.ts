import {z} from "zod";
import {env} from "cloudflare:workers";
// Indirizzo di un ingresso pubblico separato (vecchio schema a due siti), da wrangler.jsonc (vars).
// Vuoto (predefinito): sito unico, il pulsante e `/api/widget` stanno in questo stesso Worker
// e le richieste entrano subito nel database, senza scambio.
export const guestOrigin=(env.OSPITE_INGRESS_URL??"").trim().replace(/\/+$/,"");
// Origine da cui il sito del locale carica `ospite.js`: l'ingresso separato se configurato, altrimenti noi.
export function widgetOrigin(request:Request){return guestOrigin||new URL(request.url).origin;}
type Venue={id:string;name:string;info:string;origin:string;revision:number};
const lead=z.object({guests:z.number().int().positive(),contact:z.string(),notes:z.string(),email:z.string(),eventDate:z.string().date()});
const batch=z.object({rows:z.array(z.object({id:z.string().uuid(),submitted:z.string().datetime(),origin:z.string(),channel:z.enum(["live","test"]),payload:z.string()})).max(30)});
async function exchange(key:string,body:unknown){
 const res=await fetch(guestOrigin+"/api/exchange/"+encodeURIComponent(key),{
  method:"POST",headers:{Authorization:"Bearer "+env.OSPITE_EXCHANGE_KEY,"Content-Type":"application/json"},
  body:JSON.stringify(body),redirect:"manual",signal:AbortSignal.timeout(6500)
 });
 if(!res.ok)throw Error("Ingresso ospiti HTTP "+res.status);
 return res.json();
}
export async function syncInbox(venue:Venue,testOnly=false){
 if(!guestOrigin)return "direct";
 if(!env.OSPITE_EXCHANGE_KEY)return "offline";
 try{
  const {rows}=batch.parse(await exchange(venue.id,venue));
  if(!rows.length)return "ready";
  const db=env.DB!;
  const statements=rows.flatMap(row=>{
   const v=lead.parse(JSON.parse(row.payload));
   return [
    db.prepare(`INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status,channel,submitted_origin)
    VALUES(?,?,?,?,?,?,?,?,'Da valutare',?,?) ON CONFLICT(id) DO NOTHING`).bind(row.id,venue.id,row.submitted,v.eventDate,v.guests,v.contact,v.email,v.notes,testOnly?"test":row.channel,row.origin),
    db.prepare("INSERT INTO activity(inquiry,changed,status) SELECT id,submitted,status FROM inquiries WHERE id=? AND venue_id=? AND changes()=1").bind(row.id,venue.id)
   ];
  });
  await db.batch(statements);
  await exchange(venue.id,{ids:rows.map(row=>row.id)});
  return rows.length===30?"more":"ready";
 }catch(error){
  // Log the upstream status or transport category only. Never log request bodies or credentials.
  const reason=error instanceof Error?error.message:"unexpected";
  console.warn("Ospite ingress", /^Ingresso ospiti HTTP [0-9]{3}$/.test(reason)?reason:
    error instanceof z.ZodError?"invalid response":error instanceof Error?error.name:"unknown");
  return "offline";
 }
}
