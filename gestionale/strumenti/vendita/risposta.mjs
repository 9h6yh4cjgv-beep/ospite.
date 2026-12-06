#!/usr/bin/env node
// Flusso «ci chiedono il servizio» (piano, fase 4): da una richiesta arrivata dal modulo del sito
// (public/richiedi.html → /api/servizio → tabella richieste_servizio) prepara in BOZZA:
//   1. i dati di una demo sul locale (stesso formato di strumenti/demo/genera.mjs), con menu e testi di esempio;
//   2. la pagina della demo;
//   3. l'email di risposta (testo e HTML) con servizi, link alla demo e listino;
//   4. un promemoria con i controlli da fare prima di inviare.
//
// Regole (CLAUDE.md, docs/bozze/flusso-ci-chiedono.md):
//   - non invia niente e non chiama nessun servizio: l'email la manda Federico, a mano, dopo averla riletta;
//   - finché il listino non è deciso, al posto dei prezzi resta un segnaposto «[DA COMPLETARE …]» e
//     `segnaposto()` lo elenca: una bozza con segnaposto non è pronta;
//   - la demo è sempre «fittizio: true» (piatti e prezzi inventati) e ha un indirizzo con un suffisso casuale
//     ricavato dal riferimento della richiesta, così non si indovina partendo dal nome del locale;
//   - l'uscita va in outputs/vendita/<slug>/ (ignorata da git): contiene i recapiti di chi ha scritto e non
//     deve finire nel repository. Con --pubblica la sola pagina della demo va anche in public/p/<slug>/
//     (ignorata da git, pubblicata al deploy successivo).
//
// Uso (dalla cartella gestionale/):
//   node strumenti/vendita/risposta.mjs richiesta.json --base https://ospite.example [--listino listino.json]
//        [--locale-prova <uuid>] [--uscita cartella] [--pubblica]
// Esempio fittizio: strumenti/vendita/esempi/richiesta-esempio.json e strumenti/vendita/esempi/listino-esempio.json.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import path from "node:path";
import {controllaDati,generaDemo} from "../demo/genera.mjs";
import {TIPI_LOCALE} from "../sito/sito.mjs";

const qui=path.dirname(fileURLToPath(import.meta.url));
// Locale di prova degli esempi: va sostituito con quello creato nel gestionale vero (--locale-prova).
export const LOCALE_PROVA_ESEMPIO="0d3f5a7e-2b1c-4e8a-9f6d-5c4b3a291807";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;
export const SEGNAPOSTO=/\[DA COMPLETARE[^\]]*\]/g;

// ---------- richiesta ----------
// Stessi limiti di lib/servizio.ts (leggiRichiestaServizio): qui si rilegge la riga salvata.
export function controllaRichiesta(r){
  const e=[];
  if(!r||typeof r!=="object"||Array.isArray(r))return ["la richiesta deve essere un oggetto JSON"];
  const t=(k,max,obbl)=>{const v=r[k];if(v===undefined||v==="")return obbl?e.push(k+": obbligatorio"):0;if(typeof v!=="string"||v.length>max)e.push(k+": testo (max "+max+")");};
  t("id",64,true);t("locale",90,true);t("citta",80,true);t("nome",90,true);t("email",254,true);
  t("sito",200,false);t("telefono",30,false);t("messaggio",1000,false);
  if(!TIPI_LOCALE.includes(r.tipo))e.push("tipo: uno tra "+TIPI_LOCALE.join(", "));
  if(typeof r.email==="string"&&!EMAIL.test(r.email))e.push("email: indirizzo non valido");
  if(typeof r.sito==="string"&&r.sito&&!/^https?:\/\//.test(r.sito))e.push("sito: deve iniziare con http:// o https://");
  return e;
}

// ---------- demo ----------
// Stile, colori e menu di partenza per tipo di locale. Colori presi dagli esempi della hub (contrasto già controllato).
const MODELLI={
  "Ristorante":{stile:"classico",tipo:"Ristorante",colori:{sfondo:"#f8f4ec",testo:"#2a2420",accento:"#8a3b20"},
    motto:"Cucina di stagione, una sala accogliente e un servizio attento.",
    menu:[
      {titolo:"Antipasti",piatti:[{nome:"Tagliere del territorio",descrizione:"Salumi e formaggi con pane caldo.",prezzo:14},{nome:"Verdure grigliate",descrizione:"Olio extravergine ed erbe aromatiche.",prezzo:9}]},
      {titolo:"Primi",piatti:[{nome:"Tagliolini al burro e limone",prezzo:13},{nome:"Risotto ai funghi",descrizione:"Mantecato al parmigiano.",prezzo:15}]},
      {titolo:"Secondi",piatti:[{nome:"Filetto di manzo",descrizione:"Patate al forno e rosmarino.",prezzo:24},{nome:"Pesce del giorno",descrizione:"Secondo il mercato.",prezzo:22}]},
      {titolo:"Dolci",piatti:[{nome:"Tiramisù della casa",prezzo:7},{nome:"Panna cotta ai frutti di bosco",prezzo:6}]},
    ]},
  "Trattoria o osteria":{stile:"osteria",tipo:"Trattoria",colori:{sfondo:"#f6efe1",testo:"#2b211b",accento:"#7a2e1f"},
    motto:"Piatti di casa, vino della zona e tavolate per gli amici.",
    menu:[
      {titolo:"Per cominciare",piatti:[{nome:"Affettati misti",descrizione:"Con giardiniera della casa.",prezzo:12},{nome:"Polpette al sugo",prezzo:8}]},
      {titolo:"Primi",piatti:[{nome:"Tagliatelle al ragù",descrizione:"Pasta tirata a mano.",prezzo:12},{nome:"Gnocchi al pomodoro e basilico",prezzo:11}]},
      {titolo:"Secondi",piatti:[{nome:"Arrosto con patate",prezzo:16},{nome:"Trippa alla casalinga",prezzo:14}]},
      {titolo:"Dolci",piatti:[{nome:"Crostata della nonna",prezzo:5},{nome:"Zuppa inglese",prezzo:6}]},
    ]},
  "Pizzeria":{stile:"mercato",tipo:"Pizzeria",colori:{sfondo:"#fff8ec",testo:"#1d1a17",accento:"#b3261e"},
    motto:"Impasto a lunga lievitazione, forno caldo e ingredienti semplici.",
    menu:[
      {titolo:"Pizze classiche",piatti:[{nome:"Margherita",descrizione:"Pomodoro, fiordilatte e basilico.",prezzo:7},{nome:"Marinara",descrizione:"Pomodoro, aglio e origano.",prezzo:6},{nome:"Diavola",descrizione:"Pomodoro, fiordilatte e salame piccante.",prezzo:9}]},
      {titolo:"Pizze della casa",piatti:[{nome:"Ortolana",descrizione:"Verdure di stagione grigliate.",prezzo:10},{nome:"Bianca ai funghi",descrizione:"Fiordilatte, funghi e prezzemolo.",prezzo:10}]},
      {titolo:"Fritti",piatti:[{nome:"Supplì",prezzo:2.5},{nome:"Patatine",prezzo:4}]},
      {titolo:"Dolci",piatti:[{nome:"Pizza alla nutella",prezzo:6},{nome:"Tiramisù",prezzo:5}]},
    ]},
  "Bar o bistrot":{stile:"notte",tipo:"Bistrot",colori:{sfondo:"#f3efe6",testo:"#14181c",accento:"#8a5a1c"},
    motto:"Colazioni, pranzi veloci e aperitivi fino a sera.",
    menu:[
      {titolo:"Colazione",piatti:[{nome:"Cornetto e cappuccino",prezzo:3},{nome:"Yogurt, frutta e granola",prezzo:5}]},
      {titolo:"Pranzo",piatti:[{nome:"Insalata del giorno",prezzo:9},{nome:"Panino caldo",descrizione:"Pane di forno, verdure e formaggio.",prezzo:7}]},
      {titolo:"Aperitivo",piatti:[{nome:"Calice di vino con stuzzichini",prezzo:7},{nome:"Tagliere per due",prezzo:14}]},
    ]},
  "Altro":{stile:"classico",tipo:"Locale",colori:{sfondo:"#f8f4ec",testo:"#2a2420",accento:"#8a3b20"},
    motto:"Buona cucina e un posto dove stare bene.",
    menu:[
      {titolo:"Dalla cucina",piatti:[{nome:"Piatto del giorno",descrizione:"Secondo la stagione.",prezzo:12},{nome:"Insalata ricca",prezzo:9}]},
      {titolo:"Dolci",piatti:[{nome:"Dolce della casa",prezzo:6}]},
    ]},
};

const slugify=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");
// Suffisso di 8 caratteri dall'impronta del riferimento: stabile per la stessa richiesta, non ricavabile dal nome.
export const suffisso=id=>createHash("sha256").update("ospite-demo:"+id).digest("hex").slice(0,8);
export const slugDemo=r=>(slugify(r.locale)||"locale")+"-"+suffisso(r.id);

export function bozzaDemo(r,{localeProva=LOCALE_PROVA_ESEMPIO}={}){
  const m=MODELLI[r.tipo];
  return {
    slug:slugDemo(r),stile:m.stile,fittizio:true,per_locale:true,
    nome:r.locale,tipo:m.tipo,citta:r.citta,motto:m.motto,
    descrizione:`Questa è la demo che Ospite ha preparato per ${r.locale}. Testi, piatti e prezzi sono di esempio: servono solo a provare il pulsante «Chiedi al locale» come lo vedrebbero i vostri clienti. Se Ospite vi convince, mettiamo il pulsante sul vostro sito vero.`.slice(0,600),
    indirizzo:(r.citta+" · indirizzo di esempio").slice(0,160),
    orari:[{giorni:"Martedì – Domenica",ore:"12:00–14:30 · 19:00–23:00"},{giorni:"Lunedì",ore:"Chiuso"}],
    menu:structuredClone(m.menu),colori:{...m.colori},
    ospite:{locale:localeProva,script:"/ospite.js"},
  };
}

// ---------- listino ----------
// Formato: {"attivazione": 99, "nota_attivazione": "...", "canoni": [{"nome":"Essenziale","mese":29,"cosa":"..."}], "iva": "esclusa"}
export function controllaListino(l){
  const e=[];
  if(!l||typeof l!=="object"||Array.isArray(l))return ["il listino deve essere un oggetto JSON"];
  const prezzo=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=10000;
  if(!prezzo(l.attivazione))e.push("attivazione: numero tra 0 e 10000");
  if(l.nota_attivazione!==undefined&&!(typeof l.nota_attivazione==="string"&&l.nota_attivazione.length<=200))e.push("nota_attivazione: testo (max 200)");
  if(!Array.isArray(l.canoni)||l.canoni.length<1||l.canoni.length>4)e.push("canoni: da 1 a 4");
  else l.canoni.forEach((c,i)=>{
    if(!(typeof c?.nome==="string"&&c.nome.trim()&&c.nome.length<=40))e.push("canoni["+i+"].nome: obbligatorio (max 40)");
    if(!prezzo(c?.mese))e.push("canoni["+i+"].mese: numero tra 0 e 10000");
    if(!(typeof c?.cosa==="string"&&c.cosa.trim()&&c.cosa.length<=200))e.push("canoni["+i+"].cosa: obbligatorio (max 200)");
  });
  if(!["esclusa","inclusa"].includes(l.iva))e.push("iva: «esclusa» o «inclusa»");
  return e;
}
const euro=n=>new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR",minimumFractionDigits:Number.isInteger(n)?0:2}).format(n);
function righeListino(l){
  if(!l)return ["[DA COMPLETARE: listino (attivazione e canone mensile), quando Federico decide i prezzi]"];
  const iva=" (IVA "+l.iva+")";
  return [
    "Attivazione, una volta sola: "+euro(l.attivazione)+iva+(l.nota_attivazione?" · "+l.nota_attivazione:""),
    ...l.canoni.map(c=>c.nome+": "+euro(c.mese)+" al mese"+iva+" · "+c.cosa),
  ];
}

// ---------- email ----------
export const segnaposto=s=>[...new Set(s.match(SEGNAPOSTO)??[])];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const base=b=>String(b).replace(/\/+$/,"");

export function bozzaEmail(r,{base:b,slug,listino=null}){
  const B=base(b),demo=B+"/p/"+slug+"/";
  const nome=r.nome.split(/\s+/)[0];
  // Paragrafi: [testo, elenco?]. Lo stesso contenuto produce testo semplice e HTML.
  const blocchi=[
    {p:`Buongiorno ${nome},`},
    {p:`grazie per aver chiesto Ospite per ${r.locale}. Come promesso, abbiamo preparato una demo sul vostro locale:`},
    {link:demo},
    {p:"Cosa provare, da cliente, in due minuti:",elenco:[
      "premete «Prenota o chiedi al locale» e chiedete un tavolo per 8 persone sabato sera;",
      "guardate il riferimento che ricevete alla fine: è quello che vedrebbe il vostro cliente;",
      "se volete, riscrivete la stessa richiesta: Ospite la riconosce e non crea un doppione.",
    ]},
    {p:"Nella demo testi, piatti e prezzi sono di esempio. Il pulsante invece è quello vero."},
    ...(r.messaggio?[{p:`Nel modulo ci avete scritto: «${r.messaggio.replace(/\s+/g," ").slice(0,300)}${r.messaggio.length>300?"…":""}». [DA COMPLETARE: risposta a questa domanda]`}]:[]),
    {p:"Cosa ricevete con Ospite:",elenco:[
      r.sito?"il pulsante «Chiedi al locale» sul vostro sito, con i colori del locale (lo inseriamo noi se serve);"
        :"una pagina semplice per il vostro locale con il pulsante «Chiedi al locale» già dentro (ci avete scritto senza indicare un sito);",
      "un pannello, dal telefono o dal computer, con richieste, stati, cronologia, agenda e numeri del mese;",
      "un avviso per email a ogni nuova richiesta;",
      "se lo volete, un assistente che risponde ai clienti con le informazioni che scrivete voi.",
    ]},
    {p:"Quanto costa:",elenco:righeListino(listino)},
    {p:"Se vi interessa, rispondete a questa email: vi diciamo cosa ci serve (orari, menu, colori) e prepariamo Ospite per il vostro locale. Se avete domande, scriveteci pure."},
    {p:`Vi scriviamo perché avete chiesto informazioni dal modulo sul sito di Ospite: usiamo i vostri dati solo per rispondere a questa richiesta (informativa: ${B}/privacy.html). Se non vi interessa, basta rispondere «no grazie» e cancelliamo la richiesta.`,piccolo:true},
    {p:"Un saluto,\nIl team di Ospite"},
  ];
  const testo=blocchi.map(b=>b.link?b.link:b.p+(b.elenco?"\n"+b.elenco.map(x=>"- "+x).join("\n"):"")).join("\n\n")+"\n";
  const html=`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>La demo di Ospite per ${esc(r.locale)}</title></head>
<body style="margin:0;padding:24px 16px;background:#fbf6ec;color:#1c2b25;font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif"><div style="max-width:600px;margin:0 auto">
${blocchi.map(b=>{
  if(b.link)return `<p><a href="${esc(b.link)}" style="display:inline-block;background:#b03a22;color:#ffffff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">Apri la demo di ${esc(r.locale)}</a><br><span style="font-size:14px;color:#4d5a54">${esc(b.link)}</span></p>`;
  const p=`<p${b.piccolo?' style="font-size:14px;color:#4d5a54"':""}>${esc(b.p).replace(/\n/g,"<br>")}</p>`;
  return b.elenco?p+`<ul>${b.elenco.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:p;
}).join("\n")}
</div></body></html>
`;
  return {a:r.email,oggetto:`La demo di Ospite per ${r.locale}`,testo,html,demo,segnaposto:segnaposto(testo)};
}

// ---------- promemoria ----------
function promemoria(r,{email,dati,localeProva}){
  const mancanti=email.segnaposto;
  return `# Bozza di risposta · ${r.locale} (${r.citta})

> **BOZZA, non inviata.** Ospite non manda email da solo: la invia Federico dalla sua casella, dopo averla riletta.
> Questa cartella contiene i recapiti di chi ha scritto: non va copiata nel repository né condivisa.

- Riferimento della richiesta: ${r.id}
- A: ${r.email}
- Oggetto: ${email.oggetto}
- Demo: ${email.demo}
- Pronta da inviare: ${mancanti.length?"**no**, mancano "+mancanti.length+" punti:\n"+mancanti.map(m=>"  - "+m).join("\n"):"sì, nessun segnaposto rimasto"}

## Prima di inviare

- [ ] La richiesta è vera (non un test o uno scherzo): il locale esiste${r.sito?" e il sito "+r.sito+" è il suo":""}.
- [ ] Il locale di prova esiste nel gestionale vero e il suo id è nella demo${localeProva===LOCALE_PROVA_ESEMPIO?" (**oggi c'è quello degli esempi**: rigenera con --locale-prova <id>)":""}.
- [ ] La demo è pubblicata (\`--pubblica\` e deploy) e il link si apre da un telefono.
- [ ] Il pulsante nella demo risponde e la richiesta di prova compare in «Prove».
- [ ] I prezzi nell'email sono quelli decisi da Federico.
- [ ] Nessuna promessa non provata (tempi di attivazione, integrazioni con altri sistemi).

## Dopo l'invio

- [ ] Stato della richiesta nel database: da «Nuova» a «Risposta inviata» (a mano, finché non c'è la vista nel pannello).
- [ ] Se rispondono «no grazie»: cancellare la richiesta e la demo (\`public/p/${dati.slug}/\`), poi deploy.

## File in questa cartella

- \`dati-demo.json\`: dati della demo (si possono ritoccare e rigenerare la pagina con \`node strumenti/demo/genera.mjs dati-demo.json public/p\`).
- \`demo.html\`: la pagina della demo.
- \`email.txt\` e \`email.html\`: il testo da incollare nella casella di Federico.
`;
}

export function preparaRisposta(r,{base:b,listino=null,localeProva=LOCALE_PROVA_ESEMPIO}={}){
  const errori=[...controllaRichiesta(r)];
  if(typeof b!=="string"||!/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(b))errori.push("base: indirizzo https del sito di Ospite, es. https://ospite.example");
  if(!UUID.test(localeProva))errori.push("locale-prova: id del locale di prova (uuid)");
  if(listino!==null)errori.push(...controllaListino(listino).map(e=>"listino: "+e));
  if(errori.length)return {ok:false,errori};
  const dati=bozzaDemo(r,{localeProva});
  const e=controllaDati(dati);
  if(e.length)return {ok:false,errori:e.map(x=>"demo: "+x)};
  const email=bozzaEmail(r,{base:b,slug:dati.slug,listino});
  return {ok:true,dati,demoHtml:generaDemo(dati),email,promemoria:promemoria(r,{email,dati,localeProva})};
}

// ---------- riga di comando ----------
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const arg=process.argv.slice(2),opz={},pos=[];
  for(let i=0;i<arg.length;i++){
    if(arg[i]==="--pubblica")opz.pubblica=true;
    else if(arg[i].startsWith("--"))opz[arg[i].slice(2)]=arg[++i];
    else pos.push(arg[i]);
  }
  if(!pos[0]){console.error("uso: node strumenti/vendita/risposta.mjs richiesta.json --base https://… [--listino listino.json] [--locale-prova uuid] [--uscita cartella] [--pubblica]");process.exit(2);}
  const leggi=async f=>{try{return JSON.parse(await readFile(f,"utf8"));}catch(e){console.error("file illeggibile ("+f+"): "+e.message);process.exit(1);}};
  const r=await leggi(pos[0]),listino=opz.listino?await leggi(opz.listino):null;
  const ris=preparaRisposta(r,{base:opz.base,listino,localeProva:opz["locale-prova"]??LOCALE_PROVA_ESEMPIO});
  if(!ris.ok){console.error("Non posso preparare la bozza:\n- "+ris.errori.join("\n- "));process.exit(1);}
  const uscita=path.join(opz.uscita?path.resolve(opz.uscita):path.resolve(qui,"../../outputs/vendita"),ris.dati.slug);
  await mkdir(uscita,{recursive:true});
  await writeFile(path.join(uscita,"dati-demo.json"),JSON.stringify(ris.dati,null,2)+"\n");
  await writeFile(path.join(uscita,"demo.html"),ris.demoHtml);
  await writeFile(path.join(uscita,"email.txt"),"A: "+ris.email.a+"\nOggetto: "+ris.email.oggetto+"\n\n"+ris.email.testo);
  await writeFile(path.join(uscita,"email.html"),ris.email.html);
  await writeFile(path.join(uscita,"PROMEMORIA.md"),ris.promemoria);
  console.log("bozza scritta in "+uscita);
  if(opz.pubblica){
    const p=path.resolve(qui,"../../public/p",ris.dati.slug);
    await mkdir(p,{recursive:true});await writeFile(path.join(p,"index.html"),ris.demoHtml);
    console.log("demo pronta per il deploy in "+path.join(p,"index.html"));
  }
  if(ris.email.segnaposto.length)console.log("NON pronta da inviare: "+ris.email.segnaposto.length+" segnaposto da completare (vedi PROMEMORIA.md)");
}
