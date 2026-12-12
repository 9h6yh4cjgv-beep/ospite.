"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Agenda from "./agenda";
type Venue={id:string;name:string;origin:string;info:string;lingua?:string;privacy?:string;calendar_export:number};
type Lead={id:string;submitted_origin:string|null;submitted:string;event_date:string;guests:number;email:string;contact:string;notes:string;status:string};
type Report={reference?:string;period?:string;guestOrigin?:string;ingress?:"direct"|"ready"|"offline"|"more";channel?:string;venue:Venue|null;stats?:{total:number;open:number;confirmed:number};rows?:Lead[];history?:(Step&{contact:string})[];timeline?:(Step&{inquiry:string})[]};
type Step={changed:string;status:string;previous:string|null;actor:string|null};
const options=["Da valutare","In lavorazione","Confermata","Archiviata"];
// "Ricevuta · Da valutare" per l'arrivo, "In lavorazione → Confermata · da te" per un cambio.
const step=(a:Step)=>(a.previous?a.previous+" → "+a.status:"Ricevuta · "+a.status)+(a.actor?" · da "+a.actor:"");
// Data dell'evento leggibile: "ven 4 dic", con l'anno solo se non è quello in corso.
const eventDay=(iso:string)=>{const d=new Date(iso+"T12:00:00");if(isNaN(d.getTime()))return iso;
  return d.toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short",...(d.getFullYear()!==new Date().getFullYear()?{year:"numeric"}:{})});};
const date=(value:string)=>new Date(value).toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
export default function Dashboard({account,demo=false}:{account:string;demo?:boolean}){
  const [report,setReport]=useState<Report|null>(null),[days,setDays]=useState("30"),[offset,setOffset]=useState(0);
  const [msg,setMsg]=useState(""),[busy,setBusy]=useState(false),[settings,setSettings]=useState(false);
  const [channel,setChannel]=useState(demo?"test":"live");
  const api=demo?"/api/locale?prova=ginepro":"/api/locale";
  const [reference,setReference]=useState(""),[draft,setDraft]=useState("");
  const generation=useRef(0);
  const load=useCallback(async()=>{
    const rev=++generation.current;
    try {
      const params=new URLSearchParams({days,offset:String(offset),channel});
      if(demo)params.set("prova","ginepro");
      if(reference)params.set("reference",reference);
      const response=await fetch("/api/locale?"+params,{cache:"no-store",headers:{"X-Ospite-Account":account}});
      if([401,403].includes(response.status)&&rev===generation.current)setReport(null);
      if (!response.ok) throw new Error(response.status===401?"La sessione è terminata. Rientra dalla pagina di accesso.":"Caricamento non riuscito. Riprova.");
      const data=await response.json() as Report;
      if(rev===generation.current){setReport(data);setMsg("");}
    }catch(e){if(rev===generation.current)setMsg((e as Error).message);}
  },[days,offset,account,channel,reference,demo]);
  useEffect(()=>{load();return ()=>{generation.current++;};},[load]);
  useEffect(()=>{
    const check=()=>{if(document.visibilityState==="visible")void load();};
    document.addEventListener("visibilitychange",check);return ()=>document.removeEventListener("visibilitychange",check);
  },[load]);
  async function save(method:string,body:unknown,done=""){
    setMsg("");setBusy(true);
    try{
      const r=await fetch(api,{method,headers:{"Content-Type":"application/json","X-Ospite-Account":account},body:JSON.stringify(body)});
      const data=await r.json() as {error?:string};
      if([401,403].includes(r.status))setReport(null);
      if(!r.ok)throw new Error(data.error||"Salvataggio non riuscito.");
      await load();setSettings(false);if(done)setMsg(done);
    }catch(e){setMsg((e as Error).message);}finally{setBusy(false);}
  }
  // Scarica tutti i dati del locale (richieste e cronologia). Serve l'intestazione dell'account, quindi fetch + Blob, non un link.
  async function esporta(formato:"json"|"csv"){
    setMsg("");setBusy(true);
    try{
      const params=new URLSearchParams({esporta:formato});if(demo)params.set("prova","ginepro");
      const r=await fetch("/api/locale?"+params,{cache:"no-store",headers:{"X-Ospite-Account":account}});
      if([401,403].includes(r.status))setReport(null);
      if(!r.ok)throw new Error(r.status===401?"La sessione è terminata. Rientra dalla pagina di accesso.":"Download non riuscito. Riprova.");
      const nome=/filename="([^"]+)"/.exec(r.headers.get("content-disposition")??"")?.[1]??"ospite-dati."+formato;
      const url=URL.createObjectURL(await r.blob());
      const link=document.createElement("a");link.href=url;link.download=nome;document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setMsg("File scaricato: "+nome+". Contiene dati personali dei clienti: conservalo con cura.");
    }catch(e){setMsg((e as Error).message);}finally{setBusy(false);}
  }
  const v=report?.venue;
  const snippet=v&&report?.guestOrigin?'<script defer src="'+report.guestOrigin+'/ospite.js" data-locale="'+v.id+'"'+(v.lingua==="en"?' data-lingua="en"':"")+'></script>':"";
  return <div className="desk"><div aria-live="polite">{msg&&<p className="notice">{msg} <button type="button" onClick={load}>Aggiorna</button></p>}</div>
    {!report&&!msg&&<p role="status">Caricamento del tuo locale…</p>}
    {report&&(!v||settings)&&<section className="panel"><h1>{v?"Impostazioni del locale":"Configura il tuo locale"}</h1>
      <form className="fields" onSubmit={e=>{e.preventDefault();save("PUT",Object.fromEntries(new FormData(e.currentTarget)));}}>
        <label>Nome del locale<input required name="name" maxLength={90} defaultValue={v?.name}/></label>
        <label>Dominio del sito<input required name="origin" type="url" placeholder="https://www.iltuoristorante.it" defaultValue={v?.origin}/></label>
        <label>Informazioni per i clienti<textarea name="info" rows={4} maxLength={1200} placeholder="Orari, indirizzo e indicazioni per gruppi ed eventi" defaultValue={v?.info}/></label>
        <label>Lingua per i clienti<select name="lingua" defaultValue={v?.lingua??"it"}><option value="it">Italiano</option><option value="en">Inglese (English)</option></select></label>
        <label>Indirizzo dell’informativa privacy (facoltativo)<input name="privacy" type="url" maxLength={500} placeholder="https://www.iltuoristorante.it/privacy" aria-describedby="privacy-aiuto" defaultValue={v?.privacy??""}/></label>
        <p id="privacy-aiuto" className="hint">I clienti vedono il link sotto il modulo e nella chat, quando lasciano i loro dati.</p>
        <div className="actions"><button className="button" disabled={busy}>Salva locale</button>{v&&<button type="button" onClick={()=>setSettings(false)}>Annulla</button>}</div>
      </form></section>}
    {v&&!settings&&<><div className="row"><h1>{v.name}</h1>{!demo&&<button onClick={()=>setSettings(true)}>Impostazioni</button>}</div>
      {report.ingress==="offline"&&<p role="status">Ultimo aggiornamento dal pulsante del sito non riuscito. Qui vedi le richieste già archiviate. Premi Aggiorna per riprovare.</p>}
      {report.ingress==="more"&&<p role="status">Sono arrivate altre richieste. Premi Aggiorna per completare la ricezione.</p>}
      <div className="row"><h2>Richieste</h2><div className="actions"><select aria-label="Tipo di richieste" value={channel} onChange={e=>{setChannel(e.target.value);setOffset(0);}}>
        <option value="live">Dal sito del locale</option><option value="test">Prove</option><option value="legacy">Storico precedente</option>
      </select><select aria-label="Periodo" value={days} onChange={e=>{setDays(e.target.value);setOffset(0);}}><option value="7">Ultimi 7 giorni</option><option value="30">Ultimi 30 giorni</option><option value="all">Dall’inizio</option></select><button onClick={load}>Aggiorna</button></div></div>
      {channel==="legacy"&&<p>La versione precedente non registrava la provenienza di queste richieste.</p>}
      {report.channel!==channel||report.period!==days||report.reference!==reference?<p role="status">Caricamento delle richieste…</p>:<><div className="metrics">{([["Ricevute",report?.stats?.total],["Da seguire",report?.stats?.open],["Confermate",report?.stats?.confirmed]]).map(([label,n])=><div key={label}><span>{label}</span><strong>{n}</strong></div>)}</div>
      <section className="panel"><h2>Elenco richieste</h2>
        <form className="fields" onSubmit={e=>{e.preventDefault();setOffset(0);setReference(draft.trim().toLowerCase());}}>
          <label>Riferimento del cliente<input type="search" value={draft} required maxLength={50}
            pattern="[ ]*[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}[ ]*" title="Incolla il riferimento completo, inclusi i trattini."
            aria-describedby="ref-help" onChange={e=>setDraft(e.target.value)}/></label>
          <small id="ref-help">Cerca in tutte le date della vista selezionata. I contatori in alto seguono il periodo.</small>
          <div className="actions"><button type="submit">Cerca riferimento</button>{reference&&<button type="button" onClick={()=>{setReference("");setDraft("");setOffset(0);}}>Torna all’elenco</button>}</div>
        </form>
        {!report?.rows?.length&&<p role="status">{reference?"Nessuna richiesta con questo riferimento nella vista selezionata.":"Non ci sono richieste in questo periodo."}</p>}
        {report?.rows?.map(r=><details key={r.id} open={reference?true:undefined}><summary><strong>{r.contact}</strong><span>{r.guests} ospiti · <time dateTime={r.event_date}>{eventDay(r.event_date)}</time> · {r.status}</span></summary><p>Riferimento richiesta <code>{r.id}</code></p><p>Ricevuta il {date(r.submitted)} · {r.email}</p>{r.submitted_origin&&<p>Provenienza: {r.submitted_origin}</p>}{r.notes&&<p>{r.notes}</p>}<label>Stato <select disabled={busy} value={r.status} onChange={e=>save("PATCH",{id:r.id,status:e.target.value,previous:r.status})}>{options.map(o=><option key={o}>{o}</option>)}</select></label>{(()=>{const steps=report?.timeline?.filter(a=>a.inquiry===r.id)??[];return steps.length?<><h3>Cronologia</h3><ol className="timeline">{steps.map((a,i)=><li key={i}><time dateTime={a.changed}>{date(a.changed)}</time> · {step(a)}</li>)}</ol></>:null;})()}
          {/* Cancellazione su richiesta del cliente (art. 17 GDPR): conferma riscrivendo il nome, niente tocchi per sbaglio. */}
          {!demo&&<details className="erase"><summary>Cancella richiesta</summary>
            <p>Usalo se il cliente chiede di cancellare i suoi dati. La richiesta e la sua cronologia spariscono per sempre, anche dall’agenda.</p>
            <form className="fields" onSubmit={e=>{e.preventDefault();const conferma=String(new FormData(e.currentTarget).get("conferma")??"");save("DELETE",{id:r.id,conferma},"Richiesta cancellata.");}}>
              <label>Per confermare scrivi il nome del cliente: {r.contact}<input name="conferma" required maxLength={200} autoComplete="off"/></label>
              <div className="actions"><button className="danger" disabled={busy}>Cancella per sempre</button></div>
            </form></details>}</details>)}
        {!reference&&(offset>0||(report?.stats?.total??0)>offset+30)&&<div className="actions"><button disabled={offset===0} onClick={()=>setOffset(offset-30)}>Precedenti</button><button disabled={(report?.stats?.total??0)<=offset+30} onClick={()=>setOffset(offset+30)}>Successive</button></div>}
      </section>
      {/* Sul telefono l'elenco viene prima dell'agenda: è la cosa che il gestore apre più spesso. */}
      <Agenda demo={demo} key={channel} account={account} channel={channel} exportEnabled={v.calendar_export===1} revision={report}/>
      <section className="panel"><h2>{reference?"Ultime 20 attività della richiesta":"Attività recenti"}</h2>{report?.history?.length?<ul>{report.history.map((a,i)=><li key={i}>{date(a.changed)} · {a.contact} · {step(a)}</li>)}</ul>:<p>{reference?"Nessuna attività per questo riferimento nella vista selezionata.":"Qui compariranno le richieste ricevute e i cambi di stato."}</p>}</section></>}
      <section className="panel"><h2>Servizi del locale</h2>
        <div className="row"><strong id="calendar-export-name">Esportazione calendario</strong>
          <button type="button" role="switch" aria-labelledby="calendar-export-name" aria-checked={v.calendar_export===1} disabled={busy}
            onClick={()=>save("PATCH",{service:"calendar-export",enabled:v.calendar_export!==1})}>{v.calendar_export===1?"Attiva · premi per disattivare":"Disattivata · premi per attivare"}</button></div>
        <p>Scarica una conferma dall’agenda come evento di giornata intera con data e numero di ospiti. La copia importata va aggiornata a mano se cambia la prenotazione.</p>
        {v.calendar_export===1&&<a className="link" href="https://support.google.com/calendar/answer/37118?hl=it" target="_blank" rel="noopener noreferrer">Come importare il file in Google Calendar</a>}
      </section>
      {/* Esportazione dei dati (art. 15 e 20 GDPR, fine contratto): tutte le richieste, di ogni periodo e tipo. */}
      <section className="panel"><h2>Dati del locale</h2>
        <p>Scarica tutte le richieste del locale, di ogni periodo, comprese le prove. Il file JSON contiene anche la cronologia di ogni richiesta; il file CSV si apre con Excel o Fogli Google.</p>
        <div className="actions"><button type="button" disabled={busy} onClick={()=>esporta("csv")}>Scarica CSV</button><button type="button" disabled={busy} onClick={()=>esporta("json")}>Scarica JSON</button></div>
      </section>
      <section className="panel"><h2>Accesso</h2>
        <p>Hai perso il telefono o sei entrato da un computer non tuo? Chiudi l’accesso al pannello su tutti i dispositivi, compreso questo. Per rientrare ti servirà un nuovo link via email.</p>
        <form method="post" action="/api/accesso/esci" className="actions"><input type="hidden" name="tutti" value="1"/><button type="submit">Esci da tutti i dispositivi</button></form>
      </section>
      {!demo&&<section className="panel"><h2>Installa l’assistente</h2><p>Incolla questo codice in fondo alla pagina (footer) o nel campo per il codice personalizzato di <strong>{v.origin}</strong>, poi pubblica il sito. Per il collaudo, apri il sito con il link di prova, invia una richiesta fittizia e seleziona «Prove» nel pannello.</p><textarea aria-label="Codice da inserire nel sito" readOnly value={snippet} rows={3} onFocus={e=>e.currentTarget.select()}/><div className="actions"><button onClick={async()=>{try{await navigator.clipboard.writeText(snippet);setMsg("Codice copiato.");}catch{setMsg("Seleziona e copia il codice nel campo.");}}}>Copia codice</button><a href={"/prova.html?locale="+v.id} target="_blank" rel="noopener">Anteprima interna</a><a href={v.origin+"/?ospite_prova="+v.id} target="_blank" rel="noopener noreferrer">Prova sul sito del locale</a></div></section>}
    </>}</div>;
}
