#!/usr/bin/env node
// Generatore di demo: da un file di dati (nome, città, menu, orari, colori) produce un mini sito
// statico per un ristorante, con il pulsante di Ospite già dentro (public/ospite.js).
//
// Scelte (docs/ricerca-generatori-siti.md, sezione 4; docs/demo.md):
//   - una sola pagina HTML con CSS dentro, nessun pacchetto, nessun font o servizio esterno;
//   - testi sempre protetti (niente HTML dai dati), colori controllati per il contrasto WCAG;
//   - pagina marcata noindex e con l'avviso «demo con dati di esempio»;
//   - ospitata nel Worker (public/demo/<slug>/): le richieste dal pulsante finiscono in «Prove».
//
// Uso (dalla cartella gestionale/):
//   node strumenti/demo/genera.mjs strumenti/demo/esempi/trattoria-del-borgo.json [cartella]
// La cartella predefinita è public/demo; il file scritto è <cartella>/<slug>/index.html.
// Esce con 1 se i dati non vanno bene, con l'elenco dei problemi.
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";

export const STILI=["classico"];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLORE=/^#[0-9a-f]{6}$/i;
const VALUTE=["EUR","GBP"];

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
  if(d.valuta!==undefined&&!VALUTE.includes(d.valuta))e.push("valuta: una tra "+VALUTE.join(", "));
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

// ---------- pagina ----------
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

export function generaDemo(d){
  const errori=controllaDati(d);
  if(errori.length)throw Object.assign(new Error("dati della demo non validi:\n- "+errori.join("\n- ")),{errori});
  const {sfondo,testo:inchiostro,accento}=d.colori;
  // Testo secondario: il più chiaro tra le miscele che resta almeno 4.5:1 sullo sfondo tenue.
  const tenue=mescola(sfondo,accento,0.07);
  let secondario=inchiostro;
  for(const t of [0.45,0.4,0.35,0.3,0.25,0.2,0.15,0.1]){const c=mescola(inchiostro,sfondo,t);if(contrasto(c,tenue)>=4.6&&contrasto(c,sfondo)>=4.6){secondario=c;break;}}
  const linea=mescola(sfondo,inchiostro,0.18);
  const prezzo=new Intl.NumberFormat("it-IT",{style:"currency",currency:d.valuta??"EUR"});
  const script=d.ospite.script??"/ospite.js";
  const titolo=d.nome+" · "+d.tipo+" a "+d.citta;

  const menu=d.menu.map((s,i)=>`
      <section class="sezione" aria-labelledby="menu-${i}">
        <h3 id="menu-${i}">${esc(s.titolo)}</h3>
        <ul class="piatti">${s.piatti.map(p=>`
          <li><div class="riga"><span class="piatto">${esc(p.nome)}</span><span class="punti" aria-hidden="true"></span><span class="prezzo">${esc(prezzo.format(p.prezzo))}</span></div>${p.descrizione?`<p>${esc(p.descrizione)}</p>`:""}</li>`).join("")}
        </ul>
      </section>`).join("");
  const orari=d.orari.map(o=>`<div><dt>${esc(o.giorni)}</dt><dd>${esc(o.ore)}</dd></div>`).join("");

  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(d.motto)}">
<meta name="generator" content="Ospite · generatore di demo (stile ${esc(d.stile??"classico")})">
<style>
:root{--sfondo:${sfondo};--tenue:${tenue};--testo:${inchiostro};--secondario:${secondario};--accento:${accento};--linea:${linea};
  --titoli:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;--corpo:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}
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
.cta{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:999px;background:var(--accento);color:#fff;text-decoration:none;font-weight:600;border:2px solid var(--accento)}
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
footer p{margin:0 0 6px}
</style>
</head>
<body>
${d.fittizio?`<p class="avviso">Demo preparata da Ospite con dati di esempio: locale, piatti e prezzi sono inventati.</p>\n`:""}<header>
  <a class="marchio" href="#inizio">${esc(d.nome)}</a>
  <nav aria-label="Sezioni della pagina"><ul><li><a href="#storia">Chi siamo</a></li><li><a href="#menu">Menu</a></li><li><a href="#contatti">Orari e contatti</a></li></ul></nav>
</header>
<main id="inizio">
  <section class="apertura" aria-labelledby="titolo">
    <p class="occhiello">${esc(d.tipo)} · ${esc(d.citta)}</p>
    <h1 id="titolo">${esc(d.nome)}</h1>
    <p class="motto">${esc(d.motto)}</p>
    <div class="azioni"><a class="cta" href="#contatti" data-apri-ospite>Prenota o chiedi al locale</a><a class="cta secondaria" href="#menu">Guarda il menu</a></div>
  </section>
  <section class="blocco storia" id="storia" aria-labelledby="t-storia">
    <h2 id="t-storia">Chi siamo</h2>
    <p>${esc(d.descrizione)}</p>
  </section>
  <section class="blocco" id="menu" aria-labelledby="t-menu">
    <h2 id="t-menu">Menu</h2>
    <p>Una selezione dei piatti. Il menu cambia con le stagioni.</p>
    <div class="menu">${menu}
    </div>
  </section>
  <section class="blocco" id="contatti" aria-labelledby="t-contatti">
    <h2 id="t-contatti">Orari e contatti</h2>
    <p>Per prenotare, chiedere informazioni o organizzare una cena di gruppo usa il pulsante «Chiedi al locale» in basso a destra: rispondiamo appena possibile.</p>
    <div class="info">
      <div class="scheda"><h3>Orari</h3><dl>${orari}</dl></div>
      <div class="scheda"><h3>Dove siamo</h3><address><p>${esc(d.indirizzo)}</p></address><p>Per arrivare o per esigenze particolari (passeggini, sedie a rotelle, allergie) scrivici dal pulsante.</p></div>
    </div>
  </section>
</main>
<footer>
  <p>© ${esc(d.nome)}${d.fittizio?" · locale di esempio":""}</p>
  <p>Richieste gestite con Ospite.</p>
</footer>
<script>
// «Prenota o chiedi al locale» apre il pulsante di Ospite se è già comparso; altrimenti porta ai contatti.
document.querySelector("[data-apri-ospite]").addEventListener("click",function(e){
  var host=document.querySelector("[data-ospite-mounted]"),t=host&&host.shadowRoot&&host.shadowRoot.getElementById("toggle");
  if(!t)return;e.preventDefault();if(t.getAttribute("aria-expanded")!=="true")t.click();
});
</script>
<script src="${esc(script)}" data-locale="${esc(d.ospite.locale)}" defer></script>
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
