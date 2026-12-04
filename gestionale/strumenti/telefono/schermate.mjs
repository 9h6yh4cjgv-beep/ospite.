#!/usr/bin/env node
// Prova delle schermate del gestionale a misura di telefono (390 × 844, come un iPhone recente).
//
// Mostra le pagine vere di app/ in Chromium con sessione, ambiente e API finti (dati fittizi),
// fa uno screenshot di ogni schermata e controlla:
//   - niente scorrimento orizzontale e nessun elemento che esce dallo schermo;
//   - pulsanti, menu, campi e link isolati alti almeno 44 px (misura consigliata per il dito);
//   - testo dei campi almeno 16 px (sotto, Safari su iPhone ingrandisce la pagina al tocco);
//   - nessun errore nella console del browser.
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

const server=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://x");
  const nome=url.pathname.startsWith("/__telefono/")&&path.basename(url.pathname);
  if(nome&&file[nome]){res.writeHead(200,{"content-type":nome.endsWith(".css")?"text/css":"text/javascript"});return res.end(file[nome]);}
  if(/^\/[\w.-]+\.(otf|svg|png)$/.test(url.pathname)){
    try{const dati=await readFile(path.join(gestionale,"public",url.pathname));res.writeHead(200);return res.end(dati);}catch{}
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
const locale={id:"7a0e6a52-1f7e-4c8c-9a3e-0f5d1c2b3a49",name:"Osteria del Ponte Vecchio e Giardino",origin:"https://www.osteriadelpontevecchio-esempio.example",info:"Aperti da martedì a domenica, 12–15 e 19–23.",calendar_export:1};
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

// ---------- schermate ----------
const schermate=[
  {nome:"01-ingresso",url:"/"},
  {nome:"02-ingresso-gestore-demo",url:"/",utente:demo,demoOwner:demo.email},
  {nome:"03-accesso",url:"/accesso"},
  {nome:"04-accesso-errore",url:"/accesso?errore=troppi"},
  {nome:"05-accesso-link-inviato",url:"/accesso?inviato=1"},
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
  {nome:"13-prove-vuote",url:"/gestione",utente:gestore,api:apiPannello,pronta:"text=Elenco richieste",
    azione:async p=>{await p.getByLabel("Tipo di richieste").selectOption("test");await p.waitForSelector("text=Agenda delle prove");}},
  {nome:"14-errore-caricamento",url:"/gestione",utente:gestore,api:()=>({status:500,body:{error:"guasto"}}),pronta:"text=Caricamento non riuscito"},
  {nome:"15-ginepro",url:"/gestione/ginepro",utente:demo,demoOwner:demo.email,api:apiPannello,pronta:"text=Elenco richieste"},
  {nome:"16-ginepro-riservata",url:"/gestione/ginepro",utente:gestore,demoOwner:demo.email},
];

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
  for(const el of document.querySelectorAll(comandi)){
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
    const out=s.api?s.api(q,req.method()):{status:404,body:{}};
    const {status=200,body=out}=out&&out.status?out:{body:out};
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(req.method()==="GET"?body:{})});
  });
  let problemi=[];
  try{
    await p.goto(base+s.url,{waitUntil:"networkidle"});
    if(s.pronta)await p.waitForSelector(s.pronta,{timeout:5000});
    if(s.azione)await s.azione(p);
    await p.evaluate(()=>document.fonts.ready);
    problemi=await p.evaluate(misura);
    // Gli errori di rete simulati apposta (schermata 14) non contano.
    problemi.push(...console_.filter(t=>!(s.nome.includes("errore")&&/500/.test(t))).map(t=>"errore nella console: "+t));
    if(cartellaFoto)await p.screenshot({path:path.join(cartellaFoto,s.nome+".jpg"),fullPage:true,type:"jpeg",quality:72});
  }catch(e){problemi.push("schermata non mostrata: "+e.message.split("\n")[0]);}
  await contesto.close();
  if(problemi.length){errori++;console.log("NO  "+s.nome);for(const x of problemi)console.log("    - "+x);}
  else console.log("OK  "+s.nome);
}
await browser.close();server.close();
console.log("\n"+(schermate.length-errori)+" schermate su "+schermate.length+" a posto a 390 px"+(cartellaFoto?" · screenshot in "+cartellaFoto:""));
process.exit(errori?1:0);
