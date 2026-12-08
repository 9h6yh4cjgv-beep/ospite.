import {env} from "cloudflare:workers";
import {getUser} from "../../sessione";
import {ginepro, isDemoManager, demoRunner, prepareGinepro} from "../../../lib/ginepro";
import {syncInbox,widgetOrigin} from "../../../lib/guest-inbox";
import {agendaDay, calendarSetting, cancellazione, json, profile, readInput, statusChange} from "../../../lib/restaurant";
import {esportaLocale} from "../../../lib/esportazione";

export const dynamic="force-dynamic";
type Venue={id:string,name:string,origin:string,info:string,lingua:string,privacy:string,revision:number,calendar_export:number};
async function workspace(owner:string) {
  return env.DB!.prepare("SELECT id,name,origin,info,lingua,privacy,revision,calendar_export FROM venues WHERE owner=?").bind(owner).first<Venue>();
}
async function authorizedWorkspace(request:Request) {
  const demo=new URL(request.url).searchParams.get("prova")==="ginepro";
  const user=await getUser();
  if (!demo || !(await demoRunner(request))) {
    if (!user) return json({error:"Accedi di nuovo."},401);
    if (request.headers.get("x-ospite-account")!==user.userId) return json({error:"Account cambiato. Riapri il pannello."},403);
    if (!demo) return {owner:user.userId,demo:false,actor:user.userId};
    if (!isDemoManager(user.email)) return json({error:"Locale di prova riservato."},403);
  }
  if(request.method==="PUT") return json({error:"Il locale dimostrativo ha un dominio dedicato."},405);
  if(request.method==="DELETE") return json({error:"Le richieste del locale dimostrativo non si cancellano."},405);
  await prepareGinepro();
  // actor: il gestore collegato, se c'è (la prova automatica di Ginepro può girare senza sessione).
  return {owner:ginepro.owner,demo:true,actor:user?.userId??null};
}
export async function GET(request:Request) {
  const access=await authorizedWorkspace(request);
  if(access instanceof Response)return access;
  const owner=access.owner;
  const venue=await workspace(owner);
  if(!venue)return json({venue:null});
  const params=new URL(request.url).searchParams;
  const channel = params.get("channel") ?? "live";
  if (!["live","test","legacy"].includes(channel)) return json({error:"Tipo di richiesta non valido."},400);
  const inputReference=params.get("reference");
  const reference=inputReference?.trim().toLowerCase();
  if(inputReference!==null && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(reference??""))
    return json({error:"Inserisci il riferimento completo della richiesta."},400);
  const period=params.get("days");
  const days=period==="7"?7:period==="all"?null:30;
  const from=days===null?"":new Date(Date.now()-days*86400000).toISOString();
  const offset=Number(params.get("offset")||0);
  if(!Number.isSafeInteger(offset)||offset<0)return json({error:"Pagina non valida."},400);
  const db=env.DB!;
  if (params.has("agenda")) {
    const day=agendaDay.safeParse(params.get("agenda"));
    if (!day.success) return json({error:"Giorno non valido."},400);
    const month=day.data.slice(0,7);
    const [days,bookings]=await db.batch([
      db.prepare("SELECT event_date AS day, COUNT(*) AS bookings, SUM(guests) AS guests FROM inquiries WHERE venue_id=? AND channel=? AND status='Confermata' AND event_date BETWEEN ? AND ? GROUP BY event_date ORDER BY event_date")
        .bind(venue.id,channel,month+"-01",month+"-31"),
      db.prepare("SELECT id, event_date, contact, guests FROM inquiries WHERE venue_id=? AND channel=? AND status='Confermata' AND event_date=? ORDER BY id LIMIT 30 OFFSET ?")
        .bind(venue.id,channel,day.data,offset)
    ]);
    return json({days:days.results,bookings:bookings.results});
  }
  // Esportazione di tutti i dati del locale (fine contratto, richieste di accesso dei clienti).
  if (params.has("esporta")) {
    const formato=params.get("esporta");
    if (formato!=="json" && formato!=="csv") return json({error:"Formato non valido: scegli JSON o CSV."},400);
    const risposta=await esportaLocale(db,venue,formato);
    // Il registro non scrive nulla dei dati esportati.
    console.info("[esportazione] dati del locale scaricati dal gestore ("+formato+")");
    return risposta;
  }
  const ingress=await syncInbox(venue,access.demo);
  // An exact lookup covers the archive. Keep dashboard totals scoped to the selected period.
  const rowFields="id,submitted,submitted_origin,event_date,guests,contact,email,notes,status";
  // Cronologia: previous NULL = richiesta arrivata; actor "te" = il gestore che guarda, altrimenti l'email di chi ha cambiato.
  const actorField="CASE WHEN a.manager_id IS NULL THEN NULL WHEN a.manager_id=? THEN 'te' ELSE COALESCE(m.email,'un altro gestore') END AS actor";
  const activityFrom=" FROM activity a JOIN inquiries i ON i.id=a.inquiry LEFT JOIN managers m ON m.id=a.manager_id";
  const historyFields="SELECT a.changed,a.status,a.previous,i.contact,"+actorField+activityFrom;
  const timelineFields="SELECT a.inquiry,a.changed,a.status,a.previous,"+actorField+activityFrom;
  const viewer=access.actor;
  const [stats,rows,history,timeline]=await db.batch([
    db.prepare("SELECT COUNT(*) AS total,COUNT(CASE WHEN status IN ('Da valutare','In lavorazione') THEN 1 END) AS open,COUNT(CASE WHEN status='Confermata' THEN 1 END) AS confirmed FROM inquiries WHERE venue_id=? AND channel=? AND submitted>=?").bind(venue.id,channel,from),
    reference
      ? db.prepare("SELECT "+rowFields+" FROM inquiries WHERE venue_id=? AND channel=? AND id=?").bind(venue.id,channel,reference)
      : db.prepare("SELECT "+rowFields+" FROM inquiries WHERE venue_id=? AND channel=? AND submitted>=? ORDER BY submitted DESC,id DESC LIMIT 30 OFFSET ?").bind(venue.id,channel,from,offset),
    reference
      ? db.prepare(historyFields+" WHERE i.venue_id=? AND i.channel=? AND i.id=? ORDER BY a.id DESC LIMIT 20").bind(viewer,venue.id,channel,reference)
      : db.prepare(historyFields+" WHERE i.venue_id=? AND i.channel=? AND a.changed>=? ORDER BY a.id DESC LIMIT 20").bind(viewer,venue.id,channel,from),
    // Cronologia di ogni richiesta della pagina mostrata (stesse 30 righe di sopra), dalla più vecchia.
    reference
      ? db.prepare(timelineFields+" WHERE i.venue_id=? AND i.channel=? AND i.id=? ORDER BY a.id LIMIT 300").bind(viewer,venue.id,channel,reference)
      : db.prepare(timelineFields+" WHERE i.venue_id=? AND i.channel=? AND a.inquiry IN (SELECT id FROM inquiries WHERE venue_id=? AND channel=? AND submitted>=? ORDER BY submitted DESC,id DESC LIMIT 30 OFFSET ?) ORDER BY a.id LIMIT 300").bind(viewer,venue.id,channel,venue.id,channel,from,offset)
  ]);
  return json({venue,channel,period:days?.toString()??"all",reference:reference??"",guestOrigin:widgetOrigin(request),ingress,stats:stats.results[0],rows:rows.results,history:history.results,timeline:timeline.results});
}
async function mutate(request:Request,changeStatus:boolean) {
  const access=await authorizedWorkspace(request);
  if(access instanceof Response)return access;
  const owner=access.owner;
  if(request.headers.get("origin")!==new URL(request.url).origin)return json({error:"Origine non valida."},403);
  const input=await readInput(request);const db=env.DB!;
  if(!changeStatus) {
    const parsed=profile.safeParse(input);
    if(!parsed.success)return json({error:"Controlla nome, dominio HTTPS, informazioni e indirizzo HTTPS dell’informativa del locale."},400);
    const v=parsed.data;
    await db.prepare("INSERT INTO venues (id,owner,name,origin,info,lingua,privacy) VALUES(?,?,?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name, origin=excluded.origin, info=excluded.info, lingua=excluded.lingua, privacy=excluded.privacy,revision=venues.revision+1").bind(crypto.randomUUID(),owner,v.name,v.origin,v.info,v.lingua,v.privacy).run();
    return json({ok:true});
  }
  const setting=calendarSetting.safeParse(input);
  if(setting.success){
    const result=await db.prepare("UPDATE venues SET calendar_export=? WHERE owner=?")
      .bind(Number(setting.data.enabled),owner).run();
    return result.meta.changes?json({ok:true}):json({error:"Locale mancante."},404);
  }
  const parsed=statusChange.safeParse(input);
  if(!parsed.success)return json({error:"Stato non valido."},400);
  const v=parsed.data; const venue=await workspace(owner);
  if(!venue)return json({error:"Locale mancante."},404);
  const [result]=await db.batch([
    db.prepare("UPDATE inquiries SET status=? WHERE id=? AND venue_id=? AND status=? AND status<>?").bind(v.status,v.id,venue.id,v.previous,v.status),
    db.prepare("INSERT INTO activity(inquiry,changed,status,previous,manager_id) SELECT id,?,status,?,? FROM inquiries WHERE id=? AND venue_id=? AND changes()=1").bind(new Date().toISOString(),v.previous,access.actor,v.id,venue.id)
  ]);
  if(!result.meta.changes)return json({error:"La richiesta è cambiata. Aggiorna il pannello."},409);
  return json({ok:true});
}
// Cancellazione definitiva di una richiesta e della sua cronologia, solo nel locale del gestore collegato.
// Serve quando un cliente chiede di cancellare i suoi dati (art. 17 GDPR; il titolare è il ristorante).
// Conferma: il nome del cliente riscritto dal gestore (spazi e maiuscole non contano).
// Nessuna traccia della richiesta resta nel database; il registro scrive solo che c'è stata una cancellazione.
export async function DELETE(request:Request){
  const access=await authorizedWorkspace(request);
  if(access instanceof Response)return access;
  if(request.headers.get("origin")!==new URL(request.url).origin)return json({error:"Origine non valida."},403);
  const parsed=cancellazione.safeParse(await readInput(request));
  if(!parsed.success)return json({error:"Richiesta da cancellare non valida."},400);
  const {id,conferma}=parsed.data; const venue=await workspace(access.owner);
  if(!venue)return json({error:"Locale mancante."},404);
  const db=env.DB!;
  const row=await db.prepare("SELECT contact FROM inquiries WHERE id=? AND venue_id=?").bind(id,venue.id).first<{contact:string}>();
  if(!row)return json({error:"Richiesta non trovata. Aggiorna il pannello."},404);
  const norm=(s:string)=>s.trim().replace(/\s+/g," ").toLocaleLowerCase("it-IT");
  if(norm(conferma)!==norm(row.contact))return json({error:"Per confermare scrivi il nome del cliente come compare nella richiesta."},400);
  // Prima la cronologia (activity.inquiry punta a inquiries.id), poi la richiesta; tutto nella stessa transazione.
  const [,tolta]=await db.batch([
    db.prepare("DELETE FROM activity WHERE inquiry IN (SELECT id FROM inquiries WHERE id=? AND venue_id=?)").bind(id,venue.id),
    db.prepare("DELETE FROM inquiries WHERE id=? AND venue_id=?").bind(id,venue.id)
  ]);
  if(!tolta.meta.changes)return json({error:"Richiesta non trovata. Aggiorna il pannello."},404);
  console.info("[cancellazione] una richiesta cancellata dal gestore");
  return json({ok:true});
}
export async function PUT(req:Request){return mutate(req,false);}
export async function PATCH(req:Request){return mutate(req,true);}
