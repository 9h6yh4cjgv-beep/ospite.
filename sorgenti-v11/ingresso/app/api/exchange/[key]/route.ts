import {env} from "cloudflare:workers";
import {z} from "zod";
import {profile,json,readInput} from "../../../../lib/restaurant";
export const dynamic="force-dynamic";
const configuration=profile.extend({
 // A local installation bench can receive only demonstration traffic.
 origin:z.union([profile.shape.origin,z.literal("http://127.0.0.1:4173")]),
 revision:z.number().int().nonnegative()
});
const confirm=z.object({ids:z.array(z.string().uuid()).min(1).max(30)});
export async function POST(req:Request,ctx:{params:Promise<{key:string}>}){
 const secret=env.OSPITE_EXCHANGE_KEY;
 if(!secret||req.headers.get("authorization")!=="Bearer "+secret)return json({error:"Accesso riservato."},401);
 const {key}=await ctx.params;
 if(!z.string().uuid().safeParse(key).success)return json({error:"Locale non valido."},400);
 const body=await readInput(req),db=env.DB!;
 const ack=confirm.safeParse(body);
 if(ack.success){
  await db.batch(ack.data.ids.map(id=>db.prepare("UPDATE inbox SET payload=NULL WHERE venue=? AND id=?").bind(key,id)));
  return json({ok:true});
 }
 const data=configuration.safeParse(body);
 if(!data.success)return json({error:"Configurazione non valida."},400);
 const v=data.data;
 const [,pending]=await db.batch([
  db.prepare(`INSERT INTO venues(id,name,origin,info,revision) VALUES(?,?,?,?,?)
   ON CONFLICT(id) DO UPDATE SET name=excluded.name,origin=excluded.origin,info=excluded.info,revision=excluded.revision
   WHERE excluded.revision>venues.revision`).bind(key,v.name,v.origin,v.info,v.revision),
  db.prepare("SELECT id,submitted,origin,channel,payload FROM inbox WHERE venue=? AND payload IS NOT NULL ORDER BY submitted,id LIMIT 30").bind(key)
 ]);
 return json({rows:pending.results});
}
