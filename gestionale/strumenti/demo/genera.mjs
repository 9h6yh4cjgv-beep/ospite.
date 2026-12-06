#!/usr/bin/env node
// Generatore di demo: da un file di dati (nome, città, menu, orari, colori) produce un mini sito
// statico per un ristorante, con il pulsante di Ospite già dentro (public/ospite.js).
//
// Scelte (docs/ricerca-generatori-siti.md, sezione 4; docs/demo.md):
//   - una sola pagina HTML con CSS dentro, nessun pacchetto, nessun font o servizio esterno;
//   - testi sempre protetti (niente HTML dai dati), colori controllati per il contrasto WCAG;
//   - pagina marcata noindex e con l'avviso «demo con dati di esempio»; con «per_locale» (demo per un locale vero
//     che ha chiesto il servizio, strumenti/vendita/risposta.mjs) l'avviso dice che solo testi e menu sono di esempio;
//   - ospitata nel Worker (public/demo/<slug>/): le richieste dal pulsante finiscono in «Prove»;
//   - quattro stili («classico», «osteria», «notte», «mercato») con gli stessi contenuti, vedi docs/demo.md;
//   - due lingue per i testi fissi della pagina e del pulsante («it» predefinito, «en» per le prove a Cambridge):
//     i testi dei dati (nome, menu, orari…) si scrivono già nella lingua scelta.
//
// Uso (dalla cartella gestionale/):
//   node strumenti/demo/genera.mjs strumenti/demo/esempi/trattoria-del-borgo.json [cartella]
// La cartella predefinita è public/demo; il file scritto è <cartella>/<slug>/index.html.
// Esce con 1 se i dati non vanno bene, con l'elenco dei problemi.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";

export const STILI=["classico","osteria","notte","mercato"];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLORE=/^#[0-9a-f]{6}$/i;
const VALUTE=["EUR","GBP"];
export const LINGUE=["it","en"];

// Testi fissi della pagina per lingua. Le funzioni ricevono i dati della demo.
const TESTI={
  it:{
    locale:"it-IT",valuta:"EUR",
    titolo:d=>d.nome+" · "+d.tipo+" a "+d.citta,
    avviso:"Demo preparata da Ospite con dati di esempio: locale, piatti e prezzi sono inventati.",
    navEtichetta:"Sezioni della pagina",chiSiamo:"Chi siamo",menu:"Menu",contatti:"Orari e contatti",
    prenota:"Prenota o chiedi al locale",guardaMenu:"Guarda il menu",
    menuNota:"Una selezione dei piatti. Il menu cambia con le stagioni.",
    contattiNota:"Per prenotare, chiedere informazioni o organizzare una cena di gruppo usa il pulsante «Chiedi al locale» in basso a destra: rispondiamo appena possibile.",
    orari:"Orari",dove:"Dove siamo",
    doveNota:"Per arrivare o per esigenze particolari (passeggini, sedie a rotelle, allergie) scrivici dal pulsante.",
    esempio:" · locale di esempio",gestite:"Richieste gestite con Ospite.",
    avvisoPerLocale:"Demo preparata da Ospite per questo locale: testi, piatti e prezzi sono di esempio.",esempioPerLocale:" · demo con dati di esempio",
  },
  en:{
    locale:"en-GB",valuta:"GBP",
    titolo:d=>d.nome+" · "+d.tipo+" in "+d.citta,
    avviso:"Demo prepared by Ospite with sample data: the restaurant, dishes and prices are made up.",
    navEtichetta:"Page sections",chiSiamo:"About us",menu:"Menu",contatti:"Opening hours and contact",
    prenota:"Book or ask the restaurant",guardaMenu:"See the menu",
    menuNota:"A selection of our dishes. The menu changes with the seasons.",
    contattiNota:"To book, ask a question or plan a group dinner, use the “Ask the restaurant” button at the bottom right: we will reply as soon as we can.",
    orari:"Opening hours",dove:"Find us",
    doveNota:"For directions or special needs (pushchairs, wheelchairs, allergies), message us from the button.",
    esempio:" · sample restaurant",gestite:"Requests handled with Ospite.",
    avvisoPerLocale:"Demo prepared by Ospite for this restaurant: texts, dishes and prices are samples.",esempioPerLocale:" · demo with sample data",
  },
};

// ---------- colori ----------
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const luminanza=h=>{const [r,g,b]=rgb(h).map(v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
export const contrasto=(a,b)=>{const [x,y]=[luminanza(a),luminanza(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);};
// Mescola due colori (t=0 → a, t=1 → b): serve per linee e sfondi tenui derivati dalla palette.
const mescola=(a,b,t)=>"#"+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t).toString(16).padStart(2,"0")).join("");

// ---------- controllo dei dati ----------
const testo=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
export function controllaDati(d){
  const e=[];
  if(!d||typeof d!=="object"||Array.isArray(d))return ["i dati devono essere un oggetto JSON"];
  if(typeof d.slug!=="string"||!SLUG.test(d.slug)||d.slug.length>60)e.push("slug: solo lettere minuscole, numeri e trattini (max 60)");
  for(const [k,max] of [["nome",80],["citta",60],["tipo",40],["motto",120],["descrizione",600],["indirizzo",160]])
    if(!testo(d[k],max))e.push(k+": testo obbligatorio (max "+max+" caratteri)");
  if(d.stile!==undefined&&!STILI.includes(d.stile))e.push("stile: uno tra "+STILI.join(", "));
  if(d.lingua!==undefined&&!LINGUE.includes(d.lingua))e.push("lingua: una tra "+LINGUE.join(", "));
  if(d.valuta!==undefined&&!VALUTE.includes(d.valuta))e.push("valuta: una tra "+VALUTE.join(", "));
  if(d.per_locale!==undefined&&!(d.per_locale===true&&d.fittizio===true))e.push("per_locale: solo true, insieme a fittizio true (nome del locale vero, testi e menu di esempio)");
  if(d.fittizio!==true&&d.fittizio!==false)e.push("fittizio: true per dati inventati, false solo con il permesso scritto del locale");
  if(!Array.isArray(d.orari)||d.orari.length<1||d.orari.length>10)e.push("orari: da 1 a 10 righe");
  else d.orari.forEach((o,i)=>{if(!testo(o?.giorni,40)||!testo(o?.ore,60))e.push("orari["+i+"]: servono «giorni» (max 40) e «ore» (max 60)");});
  if(!Array.isArray(d.menu)||d.menu.length<1||d.menu.length>8)e.push("menu: da 1 a 8 sezioni");
  else d.menu.forEach((s,i)=>{
    if(!testo(s?.titolo,40))e.push("menu["+i+"].titolo: obbligatorio (max 40)");
    if(!Array.isArray(s?.piatti)||s.piatti.length<1||s.piatti.length>20)e.push("menu["+i+"].piatti: da 1 a 20");
    else s.piatti.forEach((p,j)=>{
      const dove="menu["+i+"].piatti["+j+"]";
      if(!testo(p?.nome,80))e.push(dove+".nome: obbligatorio (max 80)");
      if(p?.descrizione!==undefined&&!testo(p.descrizione,200))e.push(dove+".descrizione: max 200 caratteri");
      if(typeof p?.prezzo!=="number"||!Number.isFinite(p.prezzo)||p.prezzo<0||p.prezzo>1000)e.push(dove+".prezzo: numero tra 0 e 1000");
    });
  });
  const c=d.colori;
  if(!c||!["sfondo","testo","accento"].every(k=>typeof c[k]==="string"&&COLORE.test(c[k])))e.push("colori: servono sfondo, testo e accento in formato #rrggbb");
  else{
    const r1=contrasto(c.testo,c.sfondo),r2=contrasto("#ffffff",c.accento),r3=contrasto(c.accento,c.sfondo);
    if(r1<7)e.push("colori: testo su sfondo "+r1.toFixed(2)+":1, serve almeno 7:1 (anche il testo secondario deve restare leggibile)");
    if(r2<4.5)e.push("colori: testo bianco sull'accento "+r2.toFixed(2)+":1, serve almeno 4.5:1");
    if(r3<4.5)e.push("colori: accento sullo sfondo "+r3.toFixed(2)+":1, serve almeno 4.5:1");
  }
  const o=d.ospite;
  if(!o||typeof o.locale!=="string"||!UUID.test(o.locale))e.push("ospite.locale: id del locale di prova (uuid)");
  if(o?.script!==undefined&&!(typeof o.script==="string"&&/^(\/[\w./-]*|https:\/\/[\w.-]+(:\d+)?\/[\w./-]*)ospite\.js$/.test(o.script)))
    e.push("ospite.script: percorso «/ospite.js» o indirizzo https che finisce con ospite.js");
  return e;
}

// ---------- stili ----------
// «classico» è il modello di partenza. Gli altri tre sono le direzioni visive della hub delle demo
// (docs/bozze/hub-demo/): stessi contenuti e stessa struttura (titoli, sezioni, pulsante di Ospite),
// cambiano palette, caratteri, impaginazione e decorazioni. Solo caratteri di sistema e disegni in CSS/SVG
// scritti qui: nessuna immagine o font esterno. Le decorazioni non stanno mai dietro al testo (il controllo
// del contrasto le salterebbe) e sono aria-hidden.
const CARATTERI={
  classico:{titoli:'"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif',corpo:'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'},
  osteria:{titoli:'"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua","TeX Gyre Pagella",Georgia,serif',corpo:'"Iowan Old Style","Palatino Linotype",Palatino,"TeX Gyre Pagella",Georgia,serif'},
  notte:{titoli:'Didot,"Bodoni 72","Bodoni MT","Noto Serif Display","Crimson Text",Georgia,serif',corpo:'"Avenir Next",Avenir,"Segoe UI",Montserrat,system-ui,sans-serif'},
  mercato:{titoli:'"Arial Black","Archivo Black","Helvetica Neue",Arial,system-ui,sans-serif',corpo:'"Helvetica Neue",Arial,"Segoe UI",Roboto,system-ui,sans-serif'},
};

// Palette per stile, sempre derivata dai tre colori controllati in controllaDati.
export function tavolozza(stile,c){
  let sfondo=c.sfondo,testo=c.testo,accento=c.accento,suAccento="#ffffff";
  if(stile==="notte"){
    // Sfondo scuro: si scambiano sfondo e testo (il contrasto resta ≥ 7:1) e si schiarisce l'accento
    // finché non è leggibile sul fondo scuro; sui pulsanti il testo diventa scuro.
    [sfondo,testo]=[c.testo,c.sfondo];
    for(let t=0;t<=1.0001;t+=0.05){const a=mescola(c.accento,c.sfondo,t);if(contrasto(a,sfondo)>=6){accento=a;break;}}
    suAccento=sfondo;
  }
  const tenue=mescola(sfondo,accento,stile==="notte"?0.1:0.07);
  // Testo secondario: il più chiaro tra le miscele che resta almeno 4.5:1 sullo sfondo tenue.
  let secondario=testo;
  for(const t of [0.45,0.4,0.35,0.3,0.25,0.2,0.15,0.1]){const x=mescola(testo,sfondo,t);if(contrasto(x,tenue)>=4.6&&contrasto(x,sfondo)>=4.6){secondario=x;break;}}
  return {sfondo,testo,accento,suAccento,tenue,secondario,linea:mescola(sfondo,testo,0.18)};
}

const CSS_BASE=`*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--sfondo);color:var(--testo);font:17px/1.6 var(--corpo);padding-bottom:96px}
a{color:inherit}
a:focus-visible,.cta:focus-visible{outline:3px solid var(--accento);outline-offset:3px;border-radius:4px}
.avviso{margin:0;padding:10px 16px;background:var(--testo);color:var(--sfondo);font-size:14px;text-align:center}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 20px;padding:12px max(16px,5vw);border-bottom:1px solid var(--linea)}
.marchio{font:600 21px/1.2 var(--titoli);text-decoration:none;display:inline-flex;align-items:center;min-height:44px}
nav ul{display:flex;flex-wrap:wrap;gap:0 18px;margin:0;padding:0;list-style:none}
nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;font-size:15px;color:var(--secondario)}
nav a:hover{color:var(--testo);text-decoration:underline}
main{max-width:1080px;margin:0 auto;padding:0 max(16px,5vw)}
.apertura{padding:clamp(48px,10vw,112px) 0 clamp(40px,8vw,88px);border-bottom:1px solid var(--linea)}
.occhiello{margin:0 0 14px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--accento);font-weight:600}
h1{margin:0;font:500 clamp(42px,9vw,84px)/1.02 var(--titoli);letter-spacing:-.02em;overflow-wrap:anywhere}
.motto{margin:18px 0 0;font:italic clamp(20px,3.2vw,27px)/1.35 var(--titoli);color:var(--secondario);max-width:30ch}
.azioni{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.cta{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:999px;background:var(--accento);color:var(--su-accento);text-decoration:none;font-weight:600;border:2px solid var(--accento)}
.cta.secondaria{background:transparent;color:var(--testo);border-color:var(--linea)}
h2{margin:0 0 8px;font:500 clamp(30px,5vw,44px)/1.1 var(--titoli)}
.blocco{padding:clamp(44px,8vw,80px) 0;border-bottom:1px solid var(--linea)}
.blocco>p{max-width:62ch;color:var(--secondario);margin:0}
.storia p{font-size:19px;max-width:58ch;color:var(--testo)}
.menu{display:grid;gap:8px 56px;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));margin-top:28px}
.sezione h3{margin:20px 0 6px;font:600 13px/1.4 var(--corpo);letter-spacing:.14em;text-transform:uppercase;color:var(--accento)}
.piatti{list-style:none;margin:0;padding:0}
.piatti li{padding:12px 0;border-top:1px solid var(--linea)}
.riga{display:flex;align-items:baseline;gap:10px}
.piatto{font:500 19px/1.3 var(--titoli)}
.punti{flex:1;min-width:16px;border-bottom:1px dotted var(--linea);transform:translateY(-4px)}
.prezzo{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:500}
.piatti p{margin:4px 0 0;color:var(--secondario);font-size:15px}
.info{display:grid;gap:32px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));margin-top:24px}
.scheda{background:var(--tenue);border-radius:18px;padding:24px}
.scheda h3{margin:0 0 12px;font:500 24px/1.2 var(--titoli)}
dl{margin:0}dl div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px;padding:8px 0;border-top:1px solid var(--linea)}
dt{font-weight:500}dd{margin:0 0 0 auto;text-align:right;color:var(--secondario);white-space:nowrap}
address{font-style:normal}
.scheda p{margin:0 0 12px}
footer{max-width:1080px;margin:0 auto;padding:32px max(16px,5vw) 24px;font-size:14px;color:var(--secondario)}
footer p{margin:0 0 6px}`;

const CSS_STILE={
  classico:"",
  // Osteria: carta e inchiostro. Impaginazione centrata come un menu stampato, filetti doppi,
  // fregi, un timbro rotondo con tipo e città, il menu dentro una cornice.
  osteria:`
header{justify-content:center;flex-direction:column;border-bottom:3px double var(--testo);padding-top:16px}
.marchio{font-size:24px;letter-spacing:.06em;text-transform:uppercase}
nav ul{justify-content:center}
nav a{font-style:italic;font-size:16px}
.apertura{text-align:center;position:relative;padding-top:clamp(40px,8vw,88px);border-bottom:3px double var(--testo)}
.timbro{display:block;width:132px;height:132px;margin:0 auto 22px;color:var(--accento)}
.timbro svg{width:100%;height:100%;display:block}
.timbro text{fill:currentColor;font:600 11.5px/1 var(--corpo);letter-spacing:.2em;text-transform:uppercase}
.timbro circle{fill:none;stroke:currentColor}
.occhiello{font-style:italic;text-transform:none;letter-spacing:.02em;font-size:17px;font-weight:400}
h1{font-weight:400;font-style:italic;letter-spacing:-.01em}
.motto{margin-inline:auto;font-style:normal;max-width:34ch}
.fregio{display:flex;align-items:center;justify-content:center;gap:14px;margin:26px auto 0;color:var(--accento);max-width:320px}
.fregio::before,.fregio::after{content:"";flex:1;border-top:1px solid currentColor}
.fregio span{font-size:15px;letter-spacing:.5em;padding-left:.5em}
.azioni{justify-content:center}
.cta{border-radius:2px;letter-spacing:.08em;text-transform:uppercase;font-size:14px;font-family:var(--corpo)}
.cta.secondaria{border-color:var(--testo)}
h2{text-align:center;font-style:italic;font-weight:400}
.blocco{border-bottom:1px solid var(--linea)}
.blocco>p{margin-inline:auto;text-align:center}
.storia p{font-size:20px;line-height:1.7;text-align:left;margin-inline:auto}
.storia p::first-letter{float:left;font:400 3.6em/.8 var(--titoli);color:var(--accento);padding:.06em .08em 0 0}
.menu{border:3px double var(--testo);padding:clamp(12px,4vw,36px);background:var(--tenue)}
.sezione h3{text-align:center;font:italic 400 24px/1.3 var(--titoli);letter-spacing:0;text-transform:none;color:var(--accento);margin:18px 0 8px}
.piatti li{border-top:0;padding:9px 0}
.piatto{font-weight:400}
.piatti p{font-style:italic}
.scheda{border-radius:0;border:1px solid var(--testo);background:transparent;text-align:center}
.scheda h3{font-style:italic;font-weight:400}
footer{text-align:center;font-style:italic}`,
  // Notte: fondo scuro, accento schiarito, caratteri ad alto contrasto, sezioni numerate,
  // apertura alta come una locandina, menu a due colonne con prezzi nel colore d'accento.
  notte:`
body{counter-reset:sezione;letter-spacing:.01em}
header{border-bottom-color:var(--linea)}
.marchio{font-weight:400;letter-spacing:.32em;text-transform:uppercase;font-size:16px}
nav a{text-transform:uppercase;letter-spacing:.16em;font-size:13px}
.apertura{min-height:min(78vh,720px);display:flex;flex-direction:column;justify-content:flex-end;position:relative;border-bottom:0}
.apertura{overflow:hidden}
.alone{position:absolute;inset:6% 0 auto auto;width:min(62vw,440px);aspect-ratio:1;border-radius:50%;border:1px solid var(--accento);opacity:.55;pointer-events:none}
.alone::after{content:"";position:absolute;inset:14%;border-radius:50%;border:1px solid var(--accento);opacity:.6}
.occhiello{letter-spacing:.32em;font-weight:500;font-size:12px;position:relative}
h1{font-weight:400;font-size:clamp(48px,11vw,112px);line-height:.98;letter-spacing:-.01em;position:relative}
.motto{font-style:italic;max-width:26ch;position:relative}
.azioni{position:relative}
.cta{border-radius:0;text-transform:uppercase;letter-spacing:.18em;font-size:13px;padding:0 26px}
.cta.secondaria{border-color:var(--testo)}
.filetto{height:1px;background:var(--accento);width:96px;margin:38px 0 0;position:relative}
h2{font-weight:400}
h2::before{counter-increment:sezione;content:"0" counter(sezione);display:block;font:500 12px/1 var(--corpo);letter-spacing:.3em;color:var(--accento);margin-bottom:14px}
.blocco{border-bottom-color:var(--linea)}
.storia p{font:italic 400 clamp(22px,3.4vw,30px)/1.45 var(--titoli);max-width:34ch}
.menu{gap:8px 72px}
.sezione h3{font:italic 400 28px/1.2 var(--titoli);letter-spacing:0;text-transform:none;margin:28px 0 10px}
.piatti li{border-top-color:var(--linea)}
.piatto{font:500 15px/1.4 var(--corpo);text-transform:uppercase;letter-spacing:.12em}
.punti{border-bottom-style:solid;opacity:.6}
.prezzo{color:var(--accento)}
.scheda{border-radius:0;background:transparent;border:1px solid var(--linea)}
.scheda h3{font-style:italic;font-weight:400}
footer{letter-spacing:.08em}`,
  // Mercato: colori pieni e caratteri pesanti. Apertura a tutta larghezza nel colore d'accento,
  // bollino ruotato, striscia a quadretti da tovaglia, sezioni del menu come cartellini con ombra piena.
  mercato:`
html{overflow-x:clip}
header{border-bottom:3px solid var(--testo)}
.marchio{font-weight:900;text-transform:uppercase;letter-spacing:-.01em}
nav a{font-weight:700;color:var(--testo)}
.apertura{background:var(--accento);color:#fff;box-shadow:0 0 0 100vmax var(--accento);clip-path:inset(0 -100vmax);position:relative;border-bottom:0;padding-bottom:clamp(56px,9vw,96px)}
.apertura .occhiello{color:#fff;letter-spacing:.2em;font-weight:700}
h1{font-weight:900;text-transform:uppercase;font-size:clamp(46px,11vw,108px);line-height:.92;letter-spacing:-.03em;max-width:11ch}
.apertura .motto{color:#fff;font:700 clamp(19px,3vw,24px)/1.35 var(--corpo);max-width:28ch}
.bollino{position:absolute;right:max(0px,2vw);top:50%;width:112px;height:112px;margin-top:-56px;border-radius:50%;background:var(--testo);color:var(--sfondo);display:grid;place-items:center;text-align:center;font:900 13px/1.15 var(--titoli);text-transform:uppercase;transform:rotate(12deg);padding:12px}
@media (max-width:760px){.bollino{position:static;margin:0 0 22px;width:92px;height:92px;font-size:11.5px}}
.apertura .cta{background:#fff;color:var(--accento);border-color:#fff;border-radius:10px;font-weight:800;box-shadow:4px 4px 0 var(--testo)}
.apertura .cta.secondaria{background:transparent;color:#fff;border-color:#fff;box-shadow:none}
.apertura a:focus-visible{outline-color:#fff}
.tovaglia{height:28px;margin:0 calc(50% - 50vw);background-color:var(--sfondo);background-image:linear-gradient(90deg,var(--quadretti) 50%,transparent 50%),linear-gradient(var(--quadretti) 50%,transparent 50%);background-size:28px 28px;border-bottom:3px solid var(--testo)}
h2{font-weight:900;text-transform:uppercase;letter-spacing:-.02em}
.blocco{border-bottom:3px solid var(--testo)}
.storia p{font-size:21px;font-weight:500}
.menu{gap:28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
.sezione{background:var(--tenue);border:3px solid var(--testo);border-radius:16px;padding:0 18px 10px;box-shadow:6px 6px 0 var(--testo)}
.sezione h3{display:inline-block;margin:-16px 0 8px;padding:6px 14px;background:var(--accento);color:#fff;border:3px solid var(--testo);border-radius:999px;font:900 14px/1.3 var(--titoli);letter-spacing:.08em}
.piatti li:first-child{border-top:0}
.piatto{font:800 18px/1.3 var(--corpo)}
.prezzo{font-weight:900}
.punti{border-bottom-style:dashed}
.scheda{border:3px solid var(--testo);border-radius:16px;box-shadow:6px 6px 0 var(--testo)}
.scheda h3{font:900 22px/1.2 var(--titoli);text-transform:uppercase}
.cta{font-weight:800}`,
};

// Parti di markup in più per stile, tutte decorative (aria-hidden).
function decorazioni(stile,d){
  if(stile==="osteria"){
    const giro=(d.tipo+" · "+d.citta+" · ").toUpperCase();
    // Il testo gira due volte se è corto, così il timbro è sempre pieno.
    const anello=giro.length<26?giro+giro:giro;
    return {primaTitolo:`<span class="timbro" aria-hidden="true"><svg viewBox="0 0 132 132" focusable="false"><defs><path id="giro-timbro" d="M66 66m-50 0a50 50 0 1 1 100 0a50 50 0 1 1-100 0"/></defs><circle cx="66" cy="66" r="64" stroke-width="1.5"/><circle cx="66" cy="66" r="38" stroke-width="1"/><text><textPath href="#giro-timbro" textLength="312" lengthAdjust="spacingAndGlyphs">${esc(anello)}</textPath></text><text x="66" y="73" text-anchor="middle" style="font-size:22px;letter-spacing:0">✦</text></svg></span>`,
      dopoMotto:`<div class="fregio" aria-hidden="true"><span>✦✦✦</span></div>`,dopoApertura:""};
  }
  if(stile==="notte")return {primaTitolo:`<span class="alone" aria-hidden="true"></span>`,dopoMotto:"",dopoAzioni:`<div class="filetto" aria-hidden="true"></div>`,dopoApertura:""};
  if(stile==="mercato")return {primaTitolo:`<span class="bollino" aria-hidden="true">★<br>${esc(d.tipo)}<br>★</span>`,dopoMotto:"",dopoApertura:`<div class="tovaglia" aria-hidden="true"></div>`};
  return {primaTitolo:"",dopoMotto:"",dopoApertura:""};
}

// ---------- pagina ----------
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export function generaDemo(d){
  const errori=controllaDati(d);
  if(errori.length)throw Object.assign(new Error("dati della demo non validi:\n- "+errori.join("\n- ")),{errori});
  const stile=d.stile??"classico";
  const t=tavolozza(stile,d.colori),f=CARATTERI[stile],dec=decorazioni(stile,d);
  const lingua=d.lingua??"it",T=TESTI[lingua];
  const prezzo=new Intl.NumberFormat(T.locale,{style:"currency",currency:d.valuta??T.valuta});
  const script=d.ospite.script??"/ospite.js";
  const titolo=T.titolo(d);

  const menu=d.menu.map((s,i)=>`
      <section class="sezione" aria-labelledby="menu-${i}">
        <h3 id="menu-${i}">${esc(s.titolo)}</h3>
        <ul class="piatti">${s.piatti.map(p=>`
          <li><div class="riga"><span class="piatto">${esc(p.nome)}</span><span class="punti" aria-hidden="true"></span><span class="prezzo">${esc(prezzo.format(p.prezzo))}</span></div>${p.descrizione?`<p>${esc(p.descrizione)}</p>`:""}</li>`).join("")}
        </ul>
      </section>`).join("");
  const orari=d.orari.map(o=>`<div><dt>${esc(o.giorni)}</dt><dd>${esc(o.ore)}</dd></div>`).join("");

  return `<!doctype html>
<html lang="${lingua}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(d.motto)}">
<meta name="generator" content="Ospite · generatore di demo (stile ${esc(stile)})">
<meta name="theme-color" content="${stile==="mercato"?t.accento:t.sfondo}">
<style>
:root{--sfondo:${t.sfondo};--tenue:${t.tenue};--testo:${t.testo};--secondario:${t.secondario};--accento:${t.accento};--su-accento:${t.suAccento};--linea:${t.linea};--quadretti:${mescola(t.sfondo,t.accento,0.35)}cc;
  --titoli:${f.titoli};--corpo:${f.corpo}}
${CSS_BASE}${CSS_STILE[stile]}
</style>
</head>
<body class="stile-${esc(stile)}">
${d.fittizio?`<p class="avviso">${d.per_locale?T.avvisoPerLocale:T.avviso}</p>\n`:""}<header>
  <a class="marchio" href="#inizio">${esc(d.nome)}</a>
  <nav aria-label="${T.navEtichetta}"><ul><li><a href="#storia">${T.chiSiamo}</a></li><li><a href="#menu">${T.menu}</a></li><li><a href="#contatti">${T.contatti}</a></li></ul></nav>
</header>
<main id="inizio">
  <section class="apertura" aria-labelledby="titolo">
    ${dec.primaTitolo}<p class="occhiello">${esc(d.tipo)} · ${esc(d.citta)}</p>
    <h1 id="titolo">${esc(d.nome)}</h1>
    <p class="motto">${esc(d.motto)}</p>${dec.dopoMotto}
    <div class="azioni"><a class="cta" href="#contatti" data-apri-ospite>${T.prenota}</a><a class="cta secondaria" href="#menu">${T.guardaMenu}</a></div>${dec.dopoAzioni??""}
  </section>${dec.dopoApertura}
  <section class="blocco storia" id="storia" aria-labelledby="t-storia">
    <h2 id="t-storia">${T.chiSiamo}</h2>
    <p>${esc(d.descrizione)}</p>
  </section>
  <section class="blocco" id="menu" aria-labelledby="t-menu">
    <h2 id="t-menu">${T.menu}</h2>
    <p>${T.menuNota}</p>
    <div class="menu">${menu}
    </div>
  </section>
  <section class="blocco" id="contatti" aria-labelledby="t-contatti">
    <h2 id="t-contatti">${T.contatti}</h2>
    <p>${T.contattiNota}</p>
    <div class="info">
      <div class="scheda"><h3>${T.orari}</h3><dl>${orari}</dl></div>
      <div class="scheda"><h3>${T.dove}</h3><address><p>${esc(d.indirizzo)}</p></address><p>${T.doveNota}</p></div>
    </div>
  </section>
</main>
<footer>
  <p>© ${esc(d.nome)}${d.fittizio?(d.per_locale?T.esempioPerLocale:T.esempio):""}</p>
  <p>${T.gestite}</p>
</footer>
<script>
// «Prenota o chiedi al locale» apre il pulsante di Ospite se è già comparso; altrimenti porta ai contatti.
document.querySelector("[data-apri-ospite]").addEventListener("click",function(e){
  var host=document.querySelector("[data-ospite-mounted]"),t=host&&host.shadowRoot&&host.shadowRoot.getElementById("toggle");
  if(!t)return;e.preventDefault();if(t.getAttribute("aria-expanded")!=="true")t.click();
});
</script>
<script src="${esc(script)}" data-locale="${esc(d.ospite.locale)}"${lingua==="it"?"":` data-lingua="${lingua}"`} defer></script>
</body>
</html>
`;
}

// ---------- uso da riga di comando ----------
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [file,cartella]=process.argv.slice(2);
  if(!file){console.error("uso: node strumenti/demo/genera.mjs dati.json [cartella]");process.exit(2);}
  let dati;
  try{dati=JSON.parse(await readFile(file,"utf8"));}catch(e){console.error("file di dati illeggibile: "+e.message);process.exit(1);}
  const errori=controllaDati(dati);
  if(errori.length){console.error("Dati non validi:\n- "+errori.join("\n- "));process.exit(1);}
  const uscita=path.join(cartella??path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../public/demo"),dati.slug);
  await mkdir(uscita,{recursive:true});
  await writeFile(path.join(uscita,"index.html"),generaDemo(dati));
  console.log("demo scritta in "+path.join(uscita,"index.html"));
}
