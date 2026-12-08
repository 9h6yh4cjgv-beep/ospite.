// Esportazione di tutti i dati di un locale (richieste e cronologia) dal pannello del gestore.
// Serve a fine contratto (accordo art. 28: esportazione, poi cancellazione) e quando un cliente
// chiede una copia dei suoi dati (art. 15 e 20 GDPR; il titolare è il ristorante).
// Formati: JSON completo (profilo, richieste, cronologia) oppure CSV delle richieste per Excel/Fogli.

export type FormatoEsportazione="json"|"csv";
export type RigaRichiesta={id:string,channel:string,submitted:string,submitted_origin:string|null,event_date:string,guests:number,contact:string,email:string,notes:string,status:string};
export type RigaCronologia={inquiry:string,changed:string,previous:string|null,status:string,actor:string|null};
type Locale={id:string,name:string,origin:string,info:string,lingua:string,privacy?:string};

// Colonne del CSV, nell'ordine in cui il gestore le vede. Le intestazioni sono in italiano semplice.
const colonne:[keyof RigaRichiesta,string][]=[
  ["id","Riferimento"],["channel","Tipo"],["submitted","Ricevuta"],["submitted_origin","Provenienza"],
  ["event_date","Data evento"],["guests","Ospiti"],["contact","Nome"],["email","Email"],["notes","Note"],["status","Stato"]
];
const tipi:Record<string,string>={live:"vera",test:"prova",legacy:"precedente"};

// Una cella CSV (RFC 4180). Un testo scritto dal cliente che inizia con = + - @ (o tab/a capo) verrebbe
// eseguito come formula da Excel o Fogli: si mette un apostrofo davanti, così resta testo.
export function cellaCsv(value:unknown):string{
  let s=value===null||value===undefined?"":String(value);
  if(/^[=+\-@\t\r]/.test(s))s="'"+s;
  return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}
export function csvRichieste(righe:RigaRichiesta[]):string{
  const linee=[colonne.map(([,t])=>cellaCsv(t)).join(",")];
  for(const r of righe)linee.push(colonne.map(([k])=>cellaCsv(k==="channel"?tipi[r.channel]??r.channel:r[k])).join(","));
  // BOM: Excel apre il file in UTF-8 e mostra bene accenti ed emoji.
  return "﻿"+linee.join("\r\n")+"\r\n";
}
export function jsonLocale(locale:Locale,richieste:RigaRichiesta[],cronologia:RigaCronologia[],adesso=new Date()):string{
  return JSON.stringify({
    formato:"ospite-esportazione-1",
    esportato:adesso.toISOString(),
    locale:{nome:locale.name,dominio:locale.origin,informazioni:locale.info,lingua:locale.lingua,informativa:locale.privacy??""},
    richieste:richieste.map(r=>({...r,cronologia:cronologia.filter(a=>a.inquiry===r.id).map(({inquiry:_,...a})=>a)}))
  },null,2);
}
// Nome del file: niente nome del locale (potrebbe contenere caratteri strani), solo data e formato.
export function nomeFile(formato:FormatoEsportazione,adesso=new Date()):string{
  return "ospite-dati-"+adesso.toISOString().slice(0,10)+"."+formato;
}

type Db={prepare:(sql:string)=>{bind:(...v:unknown[])=>{run:()=>Promise<{results?:unknown[]}>|{results?:unknown[]}}}};
// Legge tutte le richieste del locale (tutti i tipi: vere, prove, precedenti) e la loro cronologia.
// Sempre filtrato per venue_id: un gestore esporta solo il proprio locale.
export async function esportaLocale(db:Db,locale:Locale,formato:FormatoEsportazione,adesso=new Date()):Promise<Response>{
  const richieste=((await db.prepare("SELECT id,channel,submitted,submitted_origin,event_date,guests,contact,email,notes,status FROM inquiries WHERE venue_id=? ORDER BY submitted,id").bind(locale.id).run()).results??[]) as RigaRichiesta[];
  let corpo:string,tipo:string;
  if(formato==="csv"){corpo=csvRichieste(richieste);tipo="text/csv; charset=utf-8";}
  else{
    // actor: email del gestore che ha cambiato lo stato; NULL per l'arrivo della richiesta.
    const cronologia=((await db.prepare("SELECT a.inquiry,a.changed,a.previous,a.status,CASE WHEN a.manager_id IS NULL THEN NULL ELSE COALESCE(m.email,'un altro gestore') END AS actor FROM activity a JOIN inquiries i ON i.id=a.inquiry LEFT JOIN managers m ON m.id=a.manager_id WHERE i.venue_id=? ORDER BY a.id").bind(locale.id).run()).results??[]) as RigaCronologia[];
    corpo=jsonLocale(locale,richieste,cronologia,adesso);tipo="application/json; charset=utf-8";
  }
  return new Response(corpo,{headers:{
    "Content-Type":tipo,
    "Content-Disposition":'attachment; filename="'+nomeFile(formato,adesso)+'"',
    "Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff"
  }});
}
