#!/usr/bin/env node
// Hub delle demo (public/demo.html) nello stile «mercato» scelto il 5 dicembre (docs/bozze/hub-demo/README.md),
// con le demo d'esempio del generatore come vetrine. Scrive anche le demo stesse in public/demo/<slug>/,
// così dopo il deploy ogni vetrina porta a una pagina che esiste davvero.
//
// Scelte:
//   - pagina statica scritta da qui, come le demo: un solo file, CSS dentro, nessuno script,
//     nessun font o servizio esterno (la vecchia hub caricava Google Fonts), nessun cookie;
//   - le vetrine si costruiscono dai file in strumenti/demo/esempi/: aggiungere un esempio aggiunge una vetrina;
//   - ogni vetrina mostra un'anteprima con i colori della sua demo (gli stessi controllati dal generatore);
//   - la vecchia hub «La Corte» (chat simulata e pannello finto nel browser) resta nella storia di git:
//     le demo generate hanno il pulsante vero di Ospite, che dopo il deploy scrive nella vista «Prove».
//
// Uso (dalla cartella gestionale/):  node strumenti/demo/hub.mjs [cartella-public]
// Un test (tests/demo-hub.test.cjs) controlla che i file in public/ siano uguali a quelli generati qui.
import {readFile,readdir,writeFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {generaDemo,controllaDati,tavolozza} from "./genera.mjs";

const qui=path.dirname(fileURLToPath(import.meta.url));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

// Ordine delle vetrine: prima lo stile della hub, poi gli altri.
const ORDINE=["mercato","osteria","notte","classico"];
const NOME_STILE={classico:"Classico",osteria:"Osteria",notte:"Notte",mercato:"Mercato"};
const PER_CHI={
  classico:"Sobrio, per la trattoria di sempre.",
  osteria:"Carta e inchiostro, come un menu stampato.",
  notte:"Fondo scuro, per la cena della sera.",
  mercato:"Colori pieni, per pizzerie e locali allegri.",
};

export async function leggiEsempi(cartella=path.join(qui,"esempi")){
  const nomi=(await readdir(cartella)).filter(f=>f.endsWith(".json")).sort();
  const esempi=[];
  for(const f of nomi){
    const d=JSON.parse(await readFile(path.join(cartella,f),"utf8"));
    const errori=controllaDati(d);
    if(errori.length)throw new Error(f+": dati non validi:\n- "+errori.join("\n- "));
    esempi.push(d);
  }
  const posto=d=>ORDINE.indexOf(d.stile??"classico");
  return esempi.sort((a,b)=>posto(a)-posto(b)||a.slug.localeCompare(b.slug));
}

// Anteprima di una demo: un piccolo «manifesto» con i colori e il carattere della demo.
// Testo bianco sull'accento (≥ 4.5:1, controllato dal generatore); per «notte» testo chiaro su fondo scuro (≥ 7:1).
function vetrina(d){
  const stile=d.stile??"classico",t=tavolozza(stile,d.colori);
  const [fondo,inchiostro]=stile==="notte"?[t.sfondo,t.testo]:[t.accento,"#ffffff"];
  const piatti=d.menu.flatMap(s=>s.piatti).slice(0,3).map(p=>esc(p.nome)).join(" · ");
  // Demo in un'altra lingua (es. inglese per Cambridge): etichetta in italiano, testi del locale marcati con lang.
  const lingua=d.lingua??"it",lang=lingua==="it"?"":` lang="${esc(lingua)}"`;
  const inLingua={en:" · in inglese"}[lingua]??"";
  return `
      <li class="vetrina">
        <div class="anteprima stile-${esc(stile)}"${lang} style="--fondo:${fondo};--inchiostro:${inchiostro}" aria-hidden="true">
          <span class="anteprima-tipo">${esc(d.tipo)} · ${esc(d.citta)}</span>
          <span class="anteprima-nome">${esc(d.nome)}</span>
          <span class="anteprima-piatti">${piatti}</span>
        </div>
        <div class="vetrina-testo">
          <p class="etichetta">Stile ${esc(NOME_STILE[stile])}${inLingua}</p>
          <h3${lang}>${esc(d.nome)}</h3>
          <p${lang}>${esc(d.motto)}</p>
          <p class="per-chi">${esc(PER_CHI[stile])}</p>
          <a class="cta piena" href="/demo/${esc(d.slug)}/">Apri la demo<span class="nascosto"> di ${esc(d.nome)}</span> →</a>
        </div>
      </li>`;
}

export const CSS=`:root{--sfondo:#fbf6ec;--tenue:#f3e9d6;--testo:#1c2b25;--secondario:#4d5a54;--accento:#b03a22;--quadretti:#e7c3b3;
  --titoli:"Arial Black","Archivo Black","Helvetica Neue",Arial,system-ui,sans-serif;--corpo:"Helvetica Neue",Arial,"Segoe UI",Roboto,system-ui,sans-serif}
@font-face{font-family:OspiteBrand;src:url("/ospite-brand.otf");font-display:swap}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;overflow-x:clip}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--sfondo);color:var(--testo);font:17px/1.6 var(--corpo)}
a{color:inherit}
a:focus-visible{outline:3px solid var(--accento);outline-offset:3px;border-radius:6px}
.nascosto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.avviso{margin:0;padding:10px 16px;background:var(--testo);color:var(--sfondo);font-size:14px;text-align:center}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 20px;padding:10px max(16px,5vw);border-bottom:3px solid var(--testo)}
.marchio{font:34px/1 OspiteBrand,Georgia,serif;text-decoration:none;display:inline-flex;align-items:center;min-height:48px}
nav ul{display:flex;flex-wrap:wrap;gap:0 18px;margin:0;padding:0;list-style:none}
nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;font-weight:700;font-size:15px}
nav a:hover{text-decoration:underline}
main{max-width:1120px;margin:0 auto;padding:0 max(16px,5vw)}
.apertura{background:var(--accento);color:#fff;box-shadow:0 0 0 100vmax var(--accento);clip-path:inset(0 -100vmax);position:relative;padding:clamp(48px,9vw,104px) 0 clamp(56px,9vw,96px)}
.occhiello{margin:0 0 14px;font-size:13px;letter-spacing:.2em;text-transform:uppercase;font-weight:700}
h1{margin:0;font:900 clamp(44px,10vw,100px)/.94 var(--titoli);text-transform:uppercase;letter-spacing:-.03em;max-width:12ch}
.apertura .motto{margin:22px 0 0;font:700 clamp(19px,2.8vw,23px)/1.4 var(--corpo);max-width:34ch}
.bollino{position:absolute;right:max(0px,2vw);top:50%;width:124px;height:124px;margin-top:-62px;border-radius:50%;background:var(--testo);color:var(--sfondo);display:grid;place-items:center;text-align:center;font:900 13px/1.2 var(--titoli);text-transform:uppercase;transform:rotate(12deg);padding:14px}
@media (max-width:820px){.bollino{position:static;margin:0 0 22px;width:96px;height:96px;font-size:11.5px;padding:10px}}
.azioni{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.cta{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:10px;font-weight:800;text-decoration:none;border:3px solid var(--testo)}
.apertura .cta{background:#fff;color:var(--accento);border-color:#fff;box-shadow:4px 4px 0 var(--testo)}
.apertura .cta.secondaria{background:transparent;color:#fff;box-shadow:none}
.apertura a:focus-visible{outline-color:#fff}
.cta.piena{background:var(--accento);color:#fff;box-shadow:4px 4px 0 var(--testo)}
.cta:active{transform:translate(2px,2px);box-shadow:2px 2px 0 var(--testo)}
.tovaglia{height:28px;margin:0 calc(50% - 50vw);background-color:var(--sfondo);background-image:linear-gradient(90deg,var(--quadretti) 50%,transparent 50%),linear-gradient(var(--quadretti) 50%,transparent 50%);background-size:28px 28px;border-bottom:3px solid var(--testo)}
.blocco{padding:clamp(44px,8vw,84px) 0;border-bottom:3px solid var(--testo)}
.blocco:last-child{border-bottom:0}
h2{margin:0 0 10px;font:900 clamp(30px,5vw,46px)/1.05 var(--titoli);text-transform:uppercase;letter-spacing:-.02em}
.blocco>p{max-width:60ch;margin:0;color:var(--secondario);font-size:18px}
.passi{list-style:none;margin:36px 0 0;padding:0;display:grid;gap:28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));counter-reset:passo}
.passi li{background:var(--tenue);border:3px solid var(--testo);border-radius:16px;padding:0 20px 18px;box-shadow:6px 6px 0 var(--testo);counter-increment:passo}
.passi h3{display:inline-block;margin:-17px 0 10px;padding:6px 14px;background:var(--accento);color:#fff;border:3px solid var(--testo);border-radius:999px;font:900 14px/1.3 var(--titoli);letter-spacing:.06em;text-transform:uppercase}
.passi h3::before{content:counter(passo) " · "}
.passi p{margin:0}
.vetrine{list-style:none;margin:36px 0 0;padding:0;display:grid;gap:32px;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr))}
.vetrina{display:flex;flex-direction:column;background:#fff;border:3px solid var(--testo);border-radius:18px;overflow:hidden;box-shadow:6px 6px 0 var(--testo)}
.anteprima{display:flex;flex-direction:column;justify-content:flex-end;gap:6px;min-height:190px;padding:22px;background:var(--fondo);color:var(--inchiostro);border-bottom:3px solid var(--testo)}
.anteprima-tipo{font-size:12px;letter-spacing:.18em;text-transform:uppercase;font-weight:700}
.anteprima-nome{font:900 clamp(30px,5vw,40px)/1 var(--titoli);text-transform:uppercase;letter-spacing:-.02em;overflow-wrap:anywhere}
.anteprima-piatti{font-size:14px;opacity:1}
.stile-osteria .anteprima-nome{font:italic 400 clamp(32px,5vw,42px)/1.05 "Iowan Old Style","Palatino Linotype",Palatino,"TeX Gyre Pagella",Georgia,serif;text-transform:none}
.stile-notte .anteprima-nome{font:400 clamp(32px,5vw,44px)/1 Didot,"Bodoni 72","Bodoni MT","Noto Serif Display",Georgia,serif;text-transform:none;letter-spacing:0}
.stile-notte .anteprima-tipo{letter-spacing:.32em}
.stile-classico .anteprima-nome{font:500 clamp(32px,5vw,42px)/1.05 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;text-transform:none}
.vetrina-testo{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:20px 22px 24px;flex:1}
.vetrina-testo p{margin:0}
.etichetta{font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:700;color:var(--accento)}
.vetrina h3{margin:0;font:900 24px/1.15 var(--titoli);text-transform:uppercase}
.per-chi{color:var(--secondario);font-size:15px}
.vetrina .cta{margin-top:auto}
.vetrina-testo .per-chi{margin-bottom:10px}
.prova{display:grid;gap:28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));margin-top:28px}
.scheda{background:var(--tenue);border:3px solid var(--testo);border-radius:16px;padding:22px;box-shadow:6px 6px 0 var(--testo)}
.scheda h3{margin:0 0 10px;font:900 20px/1.2 var(--titoli);text-transform:uppercase}
.scheda ul{margin:0;padding-left:20px}
.scheda li{margin:4px 0}
.scheda p{margin:0 0 12px}
.scheda p:last-child{margin:0}
footer{max-width:1120px;margin:0 auto;padding:28px max(16px,5vw) 32px;font-size:14px;color:var(--secondario);border-top:3px solid var(--testo)}
footer p{margin:0 0 6px}
.marchio-piede{font:24px/1 OspiteBrand,Georgia,serif;color:var(--testo)}`;

export function generaHub(esempi){
  if(!Array.isArray(esempi)||esempi.length===0)throw new Error("serve almeno una demo d'esempio");
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ospite · Meno messaggi, più ospiti</title>
<meta name="description" content="Ospite raccoglie le richieste dal sito del tuo ristorante e le mette in ordine in un pannello. Guarda ${esempi.length} demo con locali di esempio.">
<meta name="generator" content="Ospite · hub delle demo (strumenti/demo/hub.mjs)">
<meta name="theme-color" content="#b03a22">
<meta property="og:title" content="Ospite · Meno messaggi, più ospiti">
<meta property="og:description" content="Le richieste dal sito del tuo ristorante, tutte in un posto.">
<meta property="og:image" content="/ospite-social.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
${CSS}
</style>
</head>
<body>
<p class="avviso">Pagina dimostrativa: i locali, i piatti e i prezzi delle demo sono inventati.</p>
<header>
  <a class="marchio" href="#inizio" aria-label="Ospite, inizio pagina">ospite.</a>
  <nav aria-label="Sezioni della pagina"><ul><li><a href="#come-funziona">Come funziona</a></li><li><a href="#demo">Le demo</a></li><li><a href="/servizio.html">Il servizio</a></li><li><a href="/">Area ristoratore</a></li></ul></nav>
</header>
<main id="inizio">
  <section class="apertura" aria-labelledby="titolo">
    <span class="bollino" aria-hidden="true">★<br>${esempi.length} demo<br>da provare<br>★</span>
    <p class="occhiello">Per ristoranti, trattorie e pizzerie</p>
    <h1 id="titolo">Meno messaggi. Più ospiti.</h1>
    <p class="motto">Un pulsante sul sito del tuo locale raccoglie prenotazioni, gruppi ed eventi. Tu ritrovi ogni richiesta in un pannello, dal telefono o dal computer.</p>
    <div class="azioni"><a class="cta" href="#demo">Guarda le demo</a><a class="cta secondaria" href="#come-funziona">Come funziona</a></div>
  </section>
  <div class="tovaglia" aria-hidden="true"></div>
  <section class="blocco" id="come-funziona" aria-labelledby="t-come">
    <h2 id="t-come">Come funziona</h2>
    <p>Niente app da installare per i tuoi clienti e niente registrazione: scrivono dal tuo sito, tu rispondi quando puoi.</p>
    <ol class="passi">
      <li><h3>Il cliente chiede</h3><p>Sul sito c'è il pulsante «Chiedi al locale». Il cliente lascia data, numero di persone e note, oppure scrive all'assistente se lo attivi.</p></li>
      <li><h3>Tu ricevi</h3><p>Ti arriva un avviso. La richiesta ha un riferimento (OSP-…) che il cliente vede: se riscrive, non si crea un doppione.</p></li>
      <li><h3>Tu confermi</h3><p>Sposti la richiesta da «Da valutare» a «Confermata» e ogni passaggio resta nella cronologia. Le date confermate vanno in agenda e nel tuo calendario.</p></li>
    </ol>
  </section>
  <section class="blocco" id="demo" aria-labelledby="t-demo">
    <h2 id="t-demo">Le demo</h2>
    <p>Ogni demo è il mini sito di un locale inventato, con il pulsante di Ospite già dentro. Scegli lo stile più vicino al tuo locale.</p>
    <ul class="vetrine">${esempi.map(vetrina).join("")}
    </ul>
  </section>
  <section class="blocco" id="prova" aria-labelledby="t-prova">
    <h2 id="t-prova">Cosa provare</h2>
    <div class="prova">
      <div class="scheda"><h3>Da cliente</h3><ul><li>Apri una demo e premi «Prenota o chiedi al locale».</li><li>Lascia una richiesta con dati di fantasia.</li><li>Annota il riferimento OSP-… che ricevi.</li></ul></div>
      <div class="scheda"><h3>Da ristoratore</h3><p>Le richieste fatte dalle demo finiscono in un locale di prova, nella vista «Prove» del pannello: non arrivano a nessun ristorante vero.</p><p><a href="/">Entra nell'area ristoratore</a></p></div>
    </div>
  </section>
</main>
<footer>
  <p class="marchio-piede">ospite.</p>
  <p><a href="/servizio.html">Il servizio</a> · <a href="/richiedi.html">Richiedi Ospite per il tuo locale</a> · <a href="/privacy.html">Privacy</a></p>
  <p>Questa pagina non usa cookie e non carica nulla da altri siti.</p>
</footer>
</body>
</html>
`;
}

// Scrive la hub e le demo in public/. Restituisce l'elenco dei file scritti.
export async function scriviTutto(cartellaPublic=path.resolve(qui,"../../public")){
  const esempi=await leggiEsempi(),scritti=[];
  for(const d of esempi){
    const cartella=path.join(cartellaPublic,"demo",d.slug);
    await mkdir(cartella,{recursive:true});
    await writeFile(path.join(cartella,"index.html"),generaDemo(d));scritti.push(path.join(cartella,"index.html"));
  }
  await writeFile(path.join(cartellaPublic,"demo.html"),generaHub(esempi));scritti.push(path.join(cartellaPublic,"demo.html"));
  return scritti;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for(const f of await scriviTutto(process.argv[2]?path.resolve(process.argv[2]):undefined))console.log("scritto "+f);
}
