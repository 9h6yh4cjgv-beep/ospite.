#!/usr/bin/env node
// Prova delle schermate del gestionale a misura di telefono (390 × 844, come un iPhone recente).
//
// Mostra le pagine vere di app/ in Chromium con sessione, ambiente e API finti (dati fittizi),
// fa uno screenshot di ogni schermata e controlla:
//   - niente scorrimento orizzontale e nessun elemento che esce dallo schermo;
//   - pulsanti, menu, campi e link isolati alti almeno 44 px (misura consigliata per il dito);
//   - testo dei campi almeno 16 px (sotto, Safari su iPhone ingrandisce la pagina al tocco);
//   - nessun errore nella console del browser;
//   - accessibilità (vedi accessibilita()): contrasto del testo (WCAG 1.4.3) e dei bordi dei campi (1.4.11),
//     nome per ogni comando ed etichetta per ogni campo, titoli in ordine, lingua italiana, id unici;
//   - tastiera: con Tab si raggiunge ogni comando visibile e il fuoco si vede (WCAG 2.1.1, 2.4.7);
//   - niente salvato sul dispositivo di chi guarda: nessun cookie, localStorage, sessionStorage, IndexedDB
//     o Cache Storage (vedi memoriaDispositivo()). Così il pulsante sul sito del ristorante non obbliga il locale
//     a chiedere il consenso ai cookie per Ospite, come scritto nell'informativa e in docs/bozze/condizioni-servizio.md.
//     Il cookie di sessione del gestore (tecnico, HttpOnly) qui non c'è perché la sessione è finta.
// Le ultime schermate mostrano anche il pulsante dei clienti (public/ospite.js) su public/prova.html.
// Esce con 1 se una schermata non rispetta un controllo.
//
// Uso (dalla cartella gestionale/):  node strumenti/telefono/schermate.mjs [cartella-screenshot]
// Senza cartella non salva immagini. Servono esbuild, react, react-dom, zod e playwright:
// da node_modules oppure dai pacchetti dell'ambiente (NODE_PATH, vedi scripts/verifica.sh).
import {createRequire} from "node:module";
import {createServer} from "node:http";
import {readFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";

const qui=path.dirname(fileURLToPath(import.meta.url));
const gestionale=path.resolve(qui,"../..");
const cercaIn=[path.join(gestionale,"node_modules"),...(process.env.NODE_PATH??"").split(":").filter(Boolean)];
const require=createRequire(import.meta.url);
const carica=nome=>require(require.resolve(nome,{paths:cercaIn}));
const esbuild=carica("esbuild");
const {chromium}=carica("playwright");
const cartellaFoto=process.argv[2]?path.resolve(process.argv[2]):null;

// ---------- pacchetto per il browser ----------
const finti=nome=>path.join(qui,"finti",nome);
const pacchetto=await esbuild.build({
  entryPoints:[path.join(qui,"entrata.tsx")],bundle:true,write:false,outdir:"/__telefono",
  format:"esm",jsx:"automatic",target:"es2022",logLevel:"error",
  nodePaths:cercaIn,external:["*.otf"],define:{"process.env.NODE_ENV":'"production"'},
  plugins:[{name:"finti",setup(b){
    b.onResolve({filter:/^cloudflare:workers$/},()=>({path:finti("cloudflare-workers.ts")}));
    b.onResolve({filter:/^next\/navigation$/},()=>({path:finti("next-navigation.ts")}));
    b.onResolve({filter:/(^|\/)sessione$/},a=>a.importer.includes(path.sep+"app"+path.sep)?{path:finti("sessione.ts")}:undefined);
  }}],
});
const file=Object.fromEntries(pacchetto.outputFiles.map(f=>[path.basename(f.path),f.text]));
const pagina='<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
  '<title>Ospite · Area ristoratore</title><link rel="stylesheet" href="/__telefono/entrata.css"></head>'+
  '<body><div id="radice"></div><script type="module" src="/__telefono/entrata.js"></script></body></html>';

// Demo generate dal generatore (strumenti/demo/genera.mjs) con i dati di esempio, servite in memoria:
// /demo/esempio/ è lo stile «classico», /demo/<slug>/ gli altri esempi (uno per stile).
const {generaDemo}=await import("../demo/genera.mjs");
const esempiDemo=path.join(qui,"../demo/esempi");
const demoEsempio=generaDemo(JSON.parse(await readFile(path.join(esempiDemo,"trattoria-del-borgo.json"),"utf8")));
const demoPerSlug={};
for(const f of ["osteria-la-pergola","ristorante-ardesia","pizzeria-forno-matto","casa-esempio-cambridge"])demoPerSlug[f]=generaDemo(JSON.parse(await readFile(path.join(esempiDemo,f+".json"),"utf8")));

// Intestazioni dei file statici come le applica Cloudflare (public/_headers): blocchi «percorso» + righe rientrate,
// «/*» vale per tutto, stessi nomi uniti con una virgola. Così la Content-Security-Policy delle pagine del sito
// è attiva anche qui e ogni violazione compare come errore nella console della schermata.
const regoleStatiche=[];
for(const riga of (await readFile(path.join(gestionale,"public/_headers"),"utf8")).split("\n")){
  if(!riga.trim()||riga.trim().startsWith("#"))continue;
  if(!/^\s/.test(riga)){regoleStatiche.push({percorso:riga.trim(),intestazioni:[]});continue;}
  const at=riga.indexOf(":");regoleStatiche.at(-1).intestazioni.push([riga.slice(0,at).trim(),riga.slice(at+1).trim()]);
}
function intestazioniStatiche(percorso){
  const uscita={};
  for(const r of regoleStatiche)if(r.percorso==="/*"||r.percorso===percorso)
    for(const [n,v] of r.intestazioni){const k=n.toLowerCase();uscita[k]=uscita[k]?uscita[k]+", "+v:v;}
  return uscita;
}

const server=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://x");
  if(url.pathname==="/demo/esempio/"){res.writeHead(200,{"content-type":"text/html; charset=utf-8"});return res.end(demoEsempio);}
  const slug=/^\/demo\/([a-z0-9-]+)\/$/.exec(url.pathname)?.[1];
  if(slug&&demoPerSlug[slug]){res.writeHead(200,{"content-type":"text/html; charset=utf-8"});return res.end(demoPerSlug[slug]);}
  const nome=url.pathname.startsWith("/__telefono/")&&path.basename(url.pathname);
  if(nome&&file[nome]){res.writeHead(200,{"content-type":nome.endsWith(".css")?"text/css":"text/javascript"});return res.end(file[nome]);}
  if(/^\/[\w.-]+\.(otf|svg|png|html|js)$/.test(url.pathname)){
    const tipo={html:"text/html; charset=utf-8",js:"text/javascript"}[url.pathname.split(".").pop()];
    try{const dati=await readFile(path.join(gestionale,"public",url.pathname));res.writeHead(200,{...intestazioniStatiche(url.pathname),...(tipo?{"content-type":tipo}:{})});return res.end(dati);}catch{}
  }
  res.writeHead(200,{"content-type":"text/html; charset=utf-8"});res.end(pagina);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port;

// ---------- dati fittizi ----------
const oggi=new Date();const pad=n=>String(n).padStart(2,"0");
const giorno=(d=0)=>{const x=new Date(oggi.getTime()+d*86400000);return x.getFullYear()+"-"+pad(x.getMonth()+1)+"-"+pad(x.getDate());};
const ora=(h=0)=>new Date(oggi.getTime()-h*3600000).toISOString();
const gestore={userId:"gestore-a",email:"gestore.a@example.invalid",displayName:"gestore.a@example.invalid"};
const demo={userId:"demo-1",email:"demo.ospite.lungo@example.invalid",displayName:"demo.ospite.lungo@example.invalid"};
const locale={id:"7a0e6a52-1f7e-4c8c-9a3e-0f5d1c2b3a49",name:"Osteria del Ponte Vecchio e Giardino",origin:"https://www.osteriadelpontevecchio-esempio.example",info:"Aperti da martedì a domenica, 12–15 e 19–23.",privacy:"https://www.osteriadelpontevecchio-esempio.example/privacy",calendar_export:1};
const righe=[
  {id:"3f2b8c1e-9d4a-4e6b-8a1c-2d3e4f5a6b7c",submitted:ora(2),submitted_origin:locale.origin,event_date:giorno(0),guests:12,contact:"Giulia Esempio",email:"giulia.esempio.con.un.indirizzo.lungo@example.invalid",notes:"Cena di compleanno, una persona celiaca. Arriviamo verso le 20:30, se possibile un tavolo all'aperto.",status:"Confermata"},
  {id:"8c7d6e5f-4a3b-4c2d-9e1f-0a9b8c7d6e5f",submitted:ora(20),submitted_origin:locale.origin,event_date:giorno(9),guests:30,contact:"Marco Finto",email:"marco@example.invalid",notes:"",status:"In lavorazione"},
  {id:"1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",submitted:ora(50),submitted_origin:null,event_date:giorno(15),guests:4,contact:"Associazione Culturale Amici della Musica Antica",email:"info@example.invalid",notes:"Pranzo dopo il concerto.",status:"Da valutare"},
];
const cronologia=[
  {inquiry:righe[0].id,changed:ora(2),status:"Da valutare",previous:null,actor:null},
  {inquiry:righe[0].id,changed:ora(1),status:"In lavorazione",previous:"Da valutare",actor:"te"},
  {inquiry:righe[0].id,changed:ora(0.5),status:"Confermata",previous:"In lavorazione",actor:"collega.del.locale@example.invalid"},
  {inquiry:righe[1].id,changed:ora(20),status:"Da valutare",previous:null,actor:null},
];
const rapporto=(q,extra={})=>({venue:locale,channel:q.get("channel")??"live",period:q.get("days")==="7"?"7":q.get("days")==="all"?"all":"30",reference:q.get("reference")??"",
  guestOrigin:"https://ospite.example.invalid",ingress:"direct",stats:{total:3,open:2,confirmed:1},rows:righe,
  history:cronologia.slice().reverse().map(a=>({...a,contact:righe.find(r=>r.id===a.inquiry).contact})),timeline:cronologia,...extra});
const agenda=q=>({days:q.get("channel")==="live"?[{day:giorno(0),bookings:1,guests:12}]:[],bookings:q.get("channel")==="live"&&q.get("agenda")===giorno(0)?[{id:righe[0].id,event_date:giorno(0),contact:righe[0].contact,guests:12}]:[]});
const apiPannello=q=>{
  if(q.has("agenda"))return agenda(q);
  if(q.get("reference"))return rapporto(q,{rows:righe.filter(r=>r.id===q.get("reference")),timeline:cronologia.filter(a=>a.inquiry===q.get("reference"))});
  if(q.get("channel")==="test")return rapporto(q,{stats:{total:0,open:0,confirmed:0},rows:[],history:[],timeline:[]});
  return rapporto(q);
};

const apiPulsante=(q,metodo,url)=>url.includes("/api/chat/")?{risposta:"Abbiamo una sala per gruppi fino a 40 persone. Vuoi lasciare una richiesta per sabato?"}
  :{name:locale.name,info:locale.info,chat:true,privacy:locale.privacy};

// ---------- schermate ----------
const schermate=[
  {nome:"01-ingresso",url:"/"},
  {nome:"02-ingresso-gestore-demo",url:"/",utente:demo,demoOwner:demo.email},
  {nome:"03-accesso",url:"/accesso"},
  {nome:"04-accesso-errore",url:"/accesso?errore=troppi"},
  {nome:"05-accesso-link-inviato",url:"/accesso?inviato=1"},
  {nome:"39-accesso-uscito-ovunque",url:"/accesso?uscito=tutti",pronta:"text=Sei uscito da tutti i dispositivi"},
  {nome:"06-conferma",url:"/accesso/conferma#"+"ab".repeat(32)},
  {nome:"07-conferma-link-incompleto",url:"/accesso/conferma#abc"},
  {nome:"08-primo-accesso",url:"/gestione",utente:gestore,api:()=>({venue:null})},
  {nome:"09-pannello",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste"},
  {nome:"10-richiesta-aperta",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.locator("summary").first().click();await p.locator("summary").first().scrollIntoViewIfNeeded();}},
  {nome:"11-impostazioni",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.getByRole("button",{name:"Impostazioni"}).click();await p.waitForSelector("text=Impostazioni del locale");}},
  {nome:"12-ricerca-riferimento",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.getByLabel("Riferimento del cliente").fill(righe[1].id);await p.getByRole("button",{name:"Cerca riferimento"}).click();await p.waitForSelector("text=Torna all’elenco");}},
  // Cancellazione di una richiesta (art. 17 GDPR): scheda aperta, riquadro aperto, nome da riscrivere.
  {nome:"35-cancella-richiesta",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.locator("summary").first().click();await p.locator(".erase summary").first().click();await p.waitForSelector("text=Cancella per sempre");await p.locator(".erase").first().scrollIntoViewIfNeeded();}},
  // Esportazione dei dati del locale (art. 15 e 20 GDPR, fine contratto): i due pulsanti di download.
  {nome:"36-dati-locale",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.getByRole("heading",{name:"Dati del locale"}).scrollIntoViewIfNeeded();await p.waitForSelector("text=Scarica JSON");}},
  // «Esci da tutti i dispositivi» (telefono perso, computer condiviso): chiude ogni sessione del gestore.
  {nome:"38-esci-ovunque",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{const b=p.getByRole("button",{name:"Esci da tutti i dispositivi"});await b.waitFor();await b.scrollIntoViewIfNeeded();}},
  {nome:"13-prove-vuote",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.getByLabel("Tipo di richieste").selectOption("test");await p.waitForSelector("text=Agenda delle prove");}},
  {nome:"14-errore-caricamento",url:"/gestione",utente:gestore,api:()=>({status:500,body:{error:"guasto"}}),pronta:"text=Caricamento non riuscito"},
  {nome:"15-ginepro",url:"/gestione/ginepro",utente:demo,demoOwner:demo.email,api:apiPannello,pronta:"text=Elenco richieste"},
  {nome:"16-ginepro-riservata",url:"/gestione/ginepro",utente:gestore,demoOwner:demo.email},
  // Pulsante dei clienti sulla pagina di prova (la stessa che il gestore apre da «Anteprima interna»).
  {nome:"17-pulsante-chiuso",url:"/prova.html?locale="+locale.id,api:apiPulsante,pronta:"text=Chiedi al locale"},
  {nome:"18-pulsante-aperto",url:"/prova.html?locale="+locale.id,api:apiPulsante,pronta:"text=Chiedi al locale",
    azione:async p=>{await p.getByRole("button",{name:"Chiedi al locale"}).click();await p.waitForSelector("text=Come possiamo aiutarti?");}},
  {nome:"19-pulsante-modulo",url:"/prova.html?locale="+locale.id,api:apiPulsante,pronta:"text=Chiedi al locale",
    azione:async p=>{await p.getByRole("button",{name:"Chiedi al locale"}).click();await p.getByRole("button",{name:"Gruppi ed eventi"}).click();await p.waitForSelector("text=Invia al locale");}},
  {nome:"20-pulsante-chat",url:"/prova.html?locale="+locale.id,api:apiPulsante,pronta:"text=Chiedi al locale",
    azione:async p=>{await p.getByRole("button",{name:"Chiedi al locale"}).click();await p.getByRole("button",{name:"Scrivi all’assistente"}).click();
      await p.getByLabel("Il tuo messaggio").fill("Avete un tavolo per otto sabato sera?");await p.getByRole("button",{name:"Invia",exact:true}).click();await p.waitForSelector("text=Abbiamo una sala");}},
  // Link all'informativa del locale sotto «Invia al locale» (art. 13 GDPR), dalle impostazioni del gestore.
  {nome:"37-pulsante-informativa",url:"/prova.html?locale="+locale.id,api:apiPulsante,pronta:"text=Chiedi al locale",
    azione:async p=>{await p.getByRole("button",{name:"Chiedi al locale"}).click();await p.getByRole("button",{name:"Gruppi ed eventi"}).click();
      const link=p.getByRole("link",{name:/informativa privacy/});await link.waitFor();await link.scrollIntoViewIfNeeded();}},
  // Demo generata per un ristorante (dati fittizi), con il pulsante dei clienti dentro.
  {nome:"21-demo-generata",url:"/demo/esempio/",api:apiPulsante,pronta:"text=Chiedi al locale"},
  {nome:"22-demo-cta-apre-pulsante",url:"/demo/esempio/",api:apiPulsante,pronta:"text=Chiedi al locale",
    azione:async p=>{await p.getByRole("link",{name:"Prenota o chiedi al locale"}).click();await p.waitForSelector("text=Come possiamo aiutarti?");}},
  // Le tre direzioni visive della hub delle demo (stili «osteria», «notte», «mercato»), docs/bozze/hub-demo/.
  {nome:"23-demo-stile-osteria",url:"/demo/osteria-la-pergola/",api:apiPulsante,pronta:"text=Chiedi al locale"},
  {nome:"24-demo-stile-notte",url:"/demo/ristorante-ardesia/",api:apiPulsante,pronta:"text=Chiedi al locale"},
  {nome:"25-demo-stile-mercato",url:"/demo/pizzeria-forno-matto/",api:apiPulsante,pronta:"text=Chiedi al locale"},
  // Hub delle demo (public/demo.html, scritta da strumenti/demo/hub.mjs) nello stile «mercato».
  {nome:"26-hub-demo",url:"/demo.html",pronta:"text=Le demo"},
  // Demo in inglese per le prove a Cambridge: testi della pagina e del pulsante in inglese (data-lingua="en").
  {nome:"27-demo-inglese",lingua:"en",url:"/demo/casa-esempio-cambridge/",api:apiPulsante,pronta:"text=Ask the restaurant"},
  {nome:"28-demo-inglese-modulo",lingua:"en",url:"/demo/casa-esempio-cambridge/",api:apiPulsante,pronta:"text=Ask the restaurant",
    azione:async p=>{await p.getByRole("link",{name:"Book or ask the restaurant"}).click();await p.waitForSelector("text=How can we help?");
      await p.getByRole("button",{name:"Groups and events"}).click();await p.waitForSelector("text=Send to the restaurant");}},
  // Sito di Ospite (strumenti/sito/sito.mjs): servizio, richiesta in due passaggi, conferma, informativa.
  {nome:"29-sito-servizio",url:"/servizio.html",pronta:"text=Le richieste del tuo sito"},
  {nome:"30-richiedi-passo-1",url:"/richiedi.html",pronta:"text=Passo 1 di 2"},
  {nome:"31-richiedi-errore-passo-1",url:"/richiedi.html",pronta:"text=Passo 1 di 2",
    azione:async p=>{await p.getByRole("button",{name:"Avanti"}).click();await p.waitForSelector("text=Scrivi il nome del locale.");}},
  {nome:"32-richiedi-passo-2",url:"/richiedi.html",pronta:"text=Passo 1 di 2",azione:async p=>{await compilaPasso1(p);}},
  {nome:"33-richiedi-inviata",url:"/richiedi.html",pronta:"text=Passo 1 di 2",api:()=>({status:201,body:{ricevuta:true}}),
    azione:async p=>{await compilaPasso1(p);await p.getByLabel("Il tuo nome").fill("Anna Finta");await p.getByLabel("Email").fill("anna.finta@example.invalid");
      await p.getByLabel(/Ho letto/).check();await p.getByRole("button",{name:"Invia la richiesta"}).click();await p.waitForSelector("text=Richiesta ricevuta");}},
  {nome:"34-privacy",url:"/privacy.html",pronta:"text=Informativa sulla privacy"},
];
async function compilaPasso1(p){
  await p.getByLabel("Nome del locale").fill("Trattoria Fittizia del Ponte");await p.getByLabel("Città").fill("Bologna");
  await p.getByLabel("Tipo di locale").selectOption("Pizzeria");await p.getByRole("button",{name:"Avanti"}).click();await p.waitForSelector("text=Come ti ricontattiamo");
}

// Misure fatte nella pagina: restituisce l'elenco dei problemi trovati.
function misura(){
  const vw=document.documentElement.clientWidth,problemi=[];
  const descr=el=>{const t=(el.getAttribute("aria-label")||el.textContent||el.getAttribute("name")||"").trim().replace(/\s+/g," ").slice(0,40);return el.tagName.toLowerCase()+(el.className&&typeof el.className==="string"?"."+el.className.split(" ")[0]:"")+(t?" «"+t+"»":"");};
  const visibile=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&!el.closest("details:not([open]) > :not(summary)");};
  if(document.documentElement.scrollWidth>vw)problemi.push("scorrimento orizzontale: larga "+document.documentElement.scrollWidth+" px su "+vw);
  for(const el of document.body.querySelectorAll("*")){
    if(!visibile(el))continue;
    const r=el.getBoundingClientRect();
    if(r.right>vw+0.5||r.left<-0.5)problemi.push("esce dallo schermo: "+descr(el)+" ("+Math.round(r.left)+"–"+Math.round(r.right)+" px)");
  }
  const comandi="button,select,input:not([type=hidden]),textarea,summary,a";
  // Anche i comandi dentro lo shadow DOM (pulsante dei clienti).
  const profondi=[];(function giro(r){for(const el of r.querySelectorAll("*")){if(el.matches(comandi))profondi.push(el);if(el.shadowRoot)giro(el.shadowRoot);}})(document);
  for(const el of profondi){
    if(!visibile(el))continue;
    // I link dentro una frase seguono la riga di testo (eccezione prevista dalle linee guida WCAG 2.5.8).
    if(el.tagName==="A"&&el.closest("p,li,small"))continue;
    const r=el.getBoundingClientRect();
    if(r.height<44-0.5)problemi.push("troppo basso per il dito: "+descr(el)+" ("+Math.round(r.height)+" px)");
    if(r.width<24-0.5)problemi.push("troppo stretto per il dito: "+descr(el)+" ("+Math.round(r.width)+" px)");
  }
  for(const el of document.querySelectorAll("input:not([type=hidden]),select,textarea")){
    if(visibile(el)&&parseFloat(getComputedStyle(el).fontSize)<16)problemi.push("testo del campo sotto 16 px: "+descr(el));
  }
  return [...new Set(problemi)];
}

// Controlli di accessibilità fatti nella pagina (anche dentro lo shadow DOM del pulsante dei clienti).
// Restituisce l'elenco dei problemi trovati.
function accessibilita(lingua="it"){
  const problemi=[],tutti=[],radici=[document];
  (function giro(r){for(const el of r.querySelectorAll("*")){tutti.push(el);if(el.shadowRoot){radici.push(el.shadowRoot);giro(el.shadowRoot);}}})(document);
  const sopra=el=>el.parentElement??el.getRootNode().host??null;
  const visibile=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(!(r.width>0&&r.height>0&&s.visibility!=="hidden"))return false;
    // In una scheda chiusa si vede solo il suo summary: un summary di una scheda annidata resta nascosto.
    for(let x=sopra(el);x;x=sopra(x)){if(x.tagName==="DETAILS"&&!x.open&&!x.querySelector(":scope > summary")?.contains(el))return false;}return true;};
  const testo=el=>(el.textContent||"").trim().replace(/\s+/g," ");
  const descr=el=>{const t=(el.getAttribute("aria-label")||testo(el)||el.getAttribute("name")||"").slice(0,40);return el.tagName.toLowerCase()+(t?" «"+t+"»":"");};
  const perId=(el,id)=>el.getRootNode().getElementById?.(id)??null;
  // Nome accessibile (approssimato secondo l'ordine di accname: labelledby, label, etichetta, testo, title).
  const nome=el=>{
    const lb=el.getAttribute("aria-labelledby");
    if(lb)return lb.split(/\s+/).map(id=>perId(el,id)).filter(Boolean).map(testo).join(" ").trim();
    if(el.getAttribute("aria-label")?.trim())return el.getAttribute("aria-label").trim();
    if(el.labels?.length)return [...el.labels].map(l=>{const c=l.cloneNode(true);c.querySelectorAll("input,select,textarea").forEach(x=>x.remove());return testo(c);}).join(" ").trim();
    if(/^(BUTTON|A|SUMMARY)$/.test(el.tagName))return (testo(el)||[...el.querySelectorAll("img[alt]")].map(i=>i.alt).join(" ")).trim()||el.title||"";
    return el.title||"";
  };
  // --- colori ---
  const rgba=v=>{const m=/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(v);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null;};
  const sopraA=(c,f)=>[0,1,2].map(i=>c[i]*c[3]+f[i]*(1-c[3])).concat(1);
  const lum=c=>{const [r,g,b]=c.slice(0,3).map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
  const rapporto=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);};
  // Sfondo effettivo dietro un elemento: somma gli sfondi semitrasparenti fino al primo pieno. null se c'è un'immagine.
  const sfondo=el=>{const strati=[];
    for(let x=el;x;x=sopra(x)){const s=getComputedStyle(x);if(s.backgroundImage!=="none")return null;const c=rgba(s.backgroundColor);if(c&&c[3]>0){strati.push(c);if(c[3]>=1)break;}}
    return strati.reverse().reduce((f,c)=>sopraA(c,f),[255,255,255,1]);};
  const disattivo=el=>{for(let x=el;x;x=sopra(x))if(x.matches?.(":disabled"))return true;return false;};
  for(const el of tutti){
    if(!/\S/.test([...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join(""))||!visibile(el)||disattivo(el))continue;
    const s=getComputedStyle(el),fg=rgba(s.color),bg=sfondo(el);if(!fg||!bg)continue;
    const grande=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.66&&+s.fontWeight>=700);
    const r=rapporto(sopraA(fg,bg),bg),minimo=grande?3:4.5;
    if(r<minimo-0.005)problemi.push("contrasto del testo "+r.toFixed(2)+":1 (minimo "+minimo+"): "+descr(el));
  }
  for(const el of tutti.filter(e=>e.matches("input:not([type=hidden]),select,textarea"))){
    if(!visibile(el)||disattivo(el))continue;
    const s=getComputedStyle(el),bordo=rgba(s.borderTopColor),dentro=sfondo(el),fuori=sopra(el)&&sfondo(sopra(el));
    if(!bordo||!dentro||!fuori||parseFloat(s.borderTopWidth)===0)continue;
    const r=Math.max(rapporto(sopraA(bordo,fuori),fuori),rapporto(sopraA(bordo,dentro),dentro));
    if(r<3-0.005)problemi.push("bordo del campo poco visibile "+r.toFixed(2)+":1 (minimo 3): "+descr(el));
  }
  // --- nomi, etichette, struttura ---
  for(const el of tutti.filter(e=>e.matches("input:not([type=hidden]),select,textarea,button,a[href],summary,[role=switch]"))){
    if(!visibile(el))continue;
    if(!nome(el))problemi.push("comando senza nome per i lettori di schermo: "+descr(el));
    const lb=el.getAttribute("aria-labelledby"),db=el.getAttribute("aria-describedby");
    for(const id of [lb,db].filter(Boolean).join(" ").split(/\s+/).filter(Boolean))if(!perId(el,id))problemi.push("riferimento aria a un id che non esiste: «"+id+"»");
  }
  for(const el of tutti.filter(e=>e.tagName==="IMG"&&!e.hasAttribute("alt")))problemi.push("immagine senza testo alternativo: "+el.src);
  for(const el of tutti.filter(e=>+e.getAttribute("tabindex")>0))problemi.push("tabindex positivo cambia l'ordine della tastiera: "+descr(el));
  for(const r of radici){const visti=new Set();for(const el of r.querySelectorAll("[id]")){if(visti.has(el.id))problemi.push("id ripetuto: «"+el.id+"»");visti.add(el.id);}}
  if(document.documentElement.lang!==lingua)problemi.push("lingua della pagina diversa da «"+lingua+"»: lang=«"+document.documentElement.lang+"»");
  if(!document.querySelector("main"))problemi.push("manca la zona principale (<main>)");
  const titoli=[...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(visibile);
  const h1=titoli.filter(h=>h.tagName==="H1").length;
  if(h1>1)problemi.push("titoli principali (h1) nella pagina: "+h1+", ne serve uno solo");
  titoli.reduce((prima,h)=>{const n=+h.tagName[1];if(n>prima+1)problemi.push("salto di livello nei titoli: da h"+prima+" a "+descr(h));return n;},0);
  return [...new Set(problemi)];
}

// Tastiera: elementi raggiungibili con Tab (anche nello shadow DOM), nell'ordine del documento.
function raggiungibili(){
  const out=[];
  const sopra=el=>el.parentElement??el.getRootNode().host??null;
  const visibile=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(!(r.width>0&&r.height>0&&s.visibility!=="hidden"))return false;
    // In una scheda chiusa si vede solo il suo summary: un summary di una scheda annidata resta nascosto.
    for(let x=sopra(el);x;x=sopra(x)){if(x.tagName==="DETAILS"&&!x.open&&!x.querySelector(":scope > summary")?.contains(el))return false;}return true;};
  (function giro(r){for(const el of r.querySelectorAll("*")){
    if(el.matches('a[href],button:not(:disabled),input:not([type=hidden]):not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex="-1"])')&&visibile(el)){
      el.dataset.tastiera=String(out.length);out.push((el.getAttribute("aria-label")||el.textContent||el.name||el.tagName).trim().replace(/\s+/g," ").slice(0,40)||el.tagName.toLowerCase());}
    if(el.shadowRoot)giro(el.shadowRoot);}})(document);
  return out;
}
// Elemento con il fuoco (anche dentro lo shadow DOM) e se il fuoco si vede: contorno di almeno 2 px o ombra.
function fuoco(){
  let el=document.activeElement;while(el?.shadowRoot?.activeElement)el=el.shadowRoot.activeElement;
  if(!el||el===document.body)return null;
  const s=getComputedStyle(el);
  const contorno=s.outlineStyle!=="none"&&parseFloat(s.outlineWidth)>=2;
  return {indice:el.dataset.tastiera??null,descr:el.tagName.toLowerCase()+" «"+(el.getAttribute("aria-label")||el.textContent||el.name||"").trim().replace(/\s+/g," ").slice(0,40)+"»",visibile:contorno||s.boxShadow!=="none"};
}

// Cosa la pagina ha lasciato sul dispositivo (dopo azioni e tastiera). Deve essere tutto vuoto.
async function memoriaDispositivo(){
  const out=[];
  if(document.cookie)out.push("cookie leggibile dalla pagina: "+document.cookie.split(";").map(c=>c.split("=")[0].trim()).join(", "));
  for(const [nome,m] of [["localStorage",localStorage],["sessionStorage",sessionStorage]])
    if(m.length)out.push(nome+" usato: "+Array.from({length:m.length},(_,i)=>m.key(i)).join(", "));
  const basi=indexedDB.databases?await indexedDB.databases():[];
  if(basi.length)out.push("IndexedDB usato: "+basi.map(d=>d.name).join(", "));
  const cache=globalThis.caches?await caches.keys():[];
  if(cache.length)out.push("Cache Storage usata: "+cache.join(", "));
  return out;
}

const browser=await chromium.launch();
if(cartellaFoto)await mkdir(cartellaFoto,{recursive:true});
let errori=0;
for(const s of schermate){
  const contesto=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:cartellaFoto?2:1,isMobile:true,hasTouch:true,locale:"it-IT",timezoneId:"Europe/Rome"});
  const p=await contesto.newPage();
  const console_=[];
  p.on("console",m=>{if(m.type()==="error")console_.push(m.text());});
  p.on("pageerror",e=>console_.push(e.message));
  await p.addInitScript(sc=>{globalThis.__scenario=sc;},{utente:s.utente??null,demoOwner:s.demoOwner});
  await p.route("**/api/**",async route=>{
    const req=route.request(),q=new URL(req.url()).searchParams;
    const out=s.api?s.api(q,req.method(),req.url()):{status:404,body:{}};
    const {status=200,body=out}=out&&out.status?out:{body:out};
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(req.method()==="GET"||req.url().includes("/api/chat/")?body:{})});
  });
  let problemi=[];
  try{
    const risposta=await p.goto(base+s.url,{waitUntil:"networkidle"});
    // Pagine del sito di Ospite: la politica completa di public/_headers deve arrivare davvero al browser.
    if(/^\/(servizio|richiedi|grazie|privacy|demo)\.html$/.test(new URL(base+s.url).pathname)&&!/default-src 'none'/.test(risposta?.headers()["content-security-policy"]??""))
      console_.push("Content-Security-Policy completa assente sulla pagina del sito");
    if(s.pronta)await p.waitForSelector(s.pronta,{timeout:5000});
    if(s.azione)await s.azione(p);
    await p.evaluate(()=>document.fonts.ready);
    problemi=await p.evaluate(misura);
    problemi.push(...await p.evaluate(accessibilita,s.lingua??"it"));
    // Tastiera: Tab da cima a fondo, senza cambiare la schermata (lo screenshot si fa dopo, in cima).
    const elenco=await p.evaluate(raggiungibili),visti=new Set();
    await p.evaluate(()=>{let e=document.activeElement;while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;e?.blur?.();window.scrollTo(0,0);});
    // I campi data e mese prendono più Tab (giorno, mese, anno, calendario): margine abbondante.
    for(let i=0;i<elenco.length+15;i++){
      await p.keyboard.press("Tab");
      const f=await p.evaluate(fuoco);if(!f)continue;
      if(f.indice!==null)visti.add(f.indice);
      if(!f.visibile)problemi.push("fuoco della tastiera invisibile su "+f.descr);
    }
    elenco.forEach((d,i)=>{if(!visti.has(String(i)))problemi.push("non raggiungibile con Tab: «"+d+"»");});
    await p.evaluate(()=>{document.activeElement?.blur?.();window.scrollTo(0,0);});
    problemi.push(...await p.evaluate(memoriaDispositivo));
    for(const c of await contesto.cookies())problemi.push("cookie salvato sul dispositivo: "+c.name+" ("+c.domain+")");
    // Gli errori di rete simulati apposta (schermata 14) non contano.
    problemi.push(...console_.filter(t=>!(s.nome.includes("errore")&&/500/.test(t))).map(t=>"errore nella console: "+t));
    if(cartellaFoto)await p.screenshot({path:path.join(cartellaFoto,s.nome+".jpg"),fullPage:true,type:"jpeg",quality:72});
  }catch(e){problemi.push("schermata non mostrata: "+e.message.split("\n")[0]);}
  await contesto.close();
  if(problemi.length){errori++;console.log("NO  "+s.nome);for(const x of problemi)console.log("    - "+x);}
  else console.log("OK  "+s.nome);
}
await browser.close();server.close();
console.log("\n"+(schermate.length-errori)+" schermate su "+schermate.length+" a posto a 390 px (telefono, accessibilità, tastiera)"+(cartellaFoto?" · screenshot in "+cartellaFoto:""));
process.exit(errori?1:0);
