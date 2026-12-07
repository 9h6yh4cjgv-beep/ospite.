#!/usr/bin/env node
// Sito di Ospite: pagine statiche scritte da qui in public/ (come la hub delle demo).
//   public/servizio.html  cosa fa Ospite, come funziona, cosa riceve il ristoratore, costo (senza cifre), domande
//   public/richiedi.html  richiesta del servizio in due passaggi (il locale, poi il contatto) → POST /api/servizio
//   public/grazie.html    conferma dopo l'invio
//   public/privacy.html   informativa per chi usa il sito e il modulo (BOZZA da far verificare)
// Lo script dei due passaggi è public/richiedi.js, scritto a mano: senza JavaScript il modulo mostra
// entrambe le parti e si invia lo stesso (il server risponde con un redirect).
//
// Scelte:
//   - stesso stile «mercato» e stesso CSS della hub (strumenti/demo/hub.mjs), nessuna risorsa esterna, nessun cookie;
//   - nessun prezzo finché Federico non decide (docs/PIANO.md, Fase 3): si dice solo come è fatto il costo;
//   - finché BOZZA è vero le pagine hanno noindex e l'informativa ha un avviso in cima e segnaposto
//     «[DA COMPLETARE …]»: il controllo prima del deploy lo ricorda (strumenti/controllo-messa-online.mjs).
//
// Uso (dalla cartella gestionale/):  node strumenti/sito/sito.mjs [cartella-public]
// Un test (tests/sito.test.cjs) controlla che i file in public/ siano uguali a quelli generati qui.
import {writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {CSS} from "../demo/hub.mjs";

const qui=path.dirname(fileURLToPath(import.meta.url));
export const BOZZA=true;
export const TIPI_LOCALE=["Ristorante","Trattoria o osteria","Pizzeria","Bar o bistrot","Altro"];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);

const CSS_SITO=`
.stretta{max-width:720px}
.schede{display:grid;gap:28px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));margin-top:32px}
.costo{margin-top:24px;background:#fff;border:3px solid var(--testo);border-radius:16px;padding:22px;box-shadow:6px 6px 0 var(--testo);max-width:60ch}
.costo p{margin:0 0 10px}.costo p:last-child{margin:0}
.domande{margin-top:28px;display:grid;gap:14px}
.domande details{background:#fff;border:3px solid var(--testo);border-radius:14px}
.domande summary{cursor:pointer;min-height:48px;display:flex;align-items:center;padding:8px 18px;font-weight:800}
.domande summary:focus-visible{outline:3px solid var(--accento);outline-offset:3px;border-radius:10px}
.domande details p{margin:0;padding:0 18px 16px}
.finale{text-align:left}
.finale .azioni{margin-top:20px}
footer nav ul{gap:0 18px;margin:4px 0 10px}
footer nav a{font-weight:700;font-size:15px}
.titolo-pagina{padding:clamp(36px,7vw,72px) 0 8px}
.titolo-pagina h1{font-size:clamp(36px,8vw,64px);max-width:none}
.titolo-pagina p{margin:14px 0 0;font-size:18px;color:var(--secondario);max-width:60ch}
form{margin:24px 0 clamp(44px,8vw,84px)}
fieldset{margin:0 0 24px;padding:4px 20px 22px;border:3px solid var(--testo);border-radius:16px;background:#fff;box-shadow:6px 6px 0 var(--testo);min-width:0}
fieldset[hidden]{display:none}
legend{float:left;width:100%;padding:0;margin:18px 0 0}
legend+*{clear:both}
legend h2{margin:0;font-size:clamp(22px,4vw,28px)}
legend h2:focus{outline:none}
legend h2:focus-visible{outline:3px solid var(--accento);outline-offset:3px}
.campo{display:flex;flex-direction:column;gap:6px;margin-top:18px}
.campo label{font-weight:800}
.campo .aiuto{font-size:15px;color:var(--secondario);margin:0}
input[type=text],input[type=email],input[type=tel],select,textarea{font:inherit;font-size:17px;color:var(--testo);background:#fff;border:2px solid #6b6259;border-radius:10px;padding:10px 12px;min-height:48px;width:100%}
textarea{min-height:120px;resize:vertical}
input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--accento);outline-offset:2px}
input[aria-invalid=true],select[aria-invalid=true],textarea[aria-invalid=true]{border-color:var(--accento);border-width:3px}
.spunta{display:flex;gap:12px;align-items:flex-start;margin-top:20px}
.spunta input{width:44px;height:44px;margin:0;flex:none;font-size:17px;accent-color:var(--accento)}
.spunta label{min-height:44px;display:flex;align-items:center}
.spunta a{display:inline;font-weight:800}
.trappola{display:none}
.passo{margin:0 0 6px;font-size:13px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--accento)}
.pulsanti{display:flex;flex-wrap:wrap;gap:12px;margin-top:22px}
button{font:inherit;cursor:pointer}
button.cta{background:#fff;color:var(--testo)}
button.cta.piena{background:var(--accento);color:#fff}
button:focus-visible{outline:3px solid var(--accento);outline-offset:3px}
button[disabled]{opacity:.7;cursor:progress}
.errore{display:none;margin:0 0 20px;padding:14px 18px;border:3px solid var(--accento);border-radius:12px;background:#fff;font-weight:700}
.errore:target,.errore.visibile{display:block}
.nota{font-size:15px;color:var(--secondario)}
.testo-legale{padding-bottom:clamp(44px,8vw,84px)}
.testo-legale h2{font-size:clamp(22px,4vw,28px);margin-top:36px}
.testo-legale p,.testo-legale li{max-width:68ch}
.testo-legale ul{padding-left:22px}
.bozza{margin:24px 0 0;padding:14px 18px;border:3px dashed var(--accento);border-radius:12px;background:#fff;font-weight:700}
.segnaposto{background:#fff3c4;padding:0 4px;border-radius:4px}`;

const navSito=`<nav aria-label="Sito di Ospite"><ul><li><a href="/servizio.html#come-funziona">Come funziona</a></li><li><a href="/demo.html">Le demo</a></li><li><a href="/richiedi.html">Richiedi</a></li><li><a href="/">Area ristoratore</a></li></ul></nav>`;

function pagina({titolo,descrizione,corpo,script=""}){
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titolo)}</title>
<meta name="description" content="${esc(descrizione)}">
<meta name="generator" content="Ospite · sito (strumenti/sito/sito.mjs)">
${BOZZA?'<meta name="robots" content="noindex">\n':""}<meta name="theme-color" content="#b03a22">
<meta property="og:title" content="${esc(titolo)}">
<meta property="og:description" content="${esc(descrizione)}">
<meta property="og:image" content="/ospite-social.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
${CSS}
${CSS_SITO}
</style>
</head>
<body>
<header>
  <a class="marchio" href="/servizio.html" aria-label="Ospite, pagina del servizio">ospite.</a>
  ${navSito}
</header>
${corpo}
<footer>
  <p class="marchio-piede">ospite.</p>
  <nav aria-label="Piè di pagina"><ul><li><a href="/servizio.html">Il servizio</a></li><li><a href="/privacy.html">Privacy</a></li><li><a href="/demo.html">Le demo</a></li></ul></nav>
  <p>Questo sito non usa cookie e non carica nulla da altri siti.</p>
</footer>${script}
</body>
</html>
`;
}

export function generaServizio(){
  return pagina({
    titolo:"Ospite · Le richieste del tuo sito, in ordine",
    descrizione:"Ospite raccoglie prenotazioni, gruppi ed eventi dal sito del tuo ristorante e li mette in ordine in un pannello, dal telefono o dal computer.",
    corpo:`<main id="inizio">
  <section class="apertura" aria-labelledby="titolo">
    <p class="occhiello">Per ristoranti, trattorie e pizzerie</p>
    <h1 id="titolo">Le richieste del tuo sito, in ordine.</h1>
    <p class="motto">Un pulsante sul sito del tuo locale raccoglie prenotazioni, gruppi ed eventi. Tu le ritrovi tutte in un pannello e rispondi quando puoi.</p>
    <div class="azioni"><a class="cta" href="/richiedi.html">Richiedi il servizio</a><a class="cta secondaria" href="/demo.html">Guarda le demo</a></div>
  </section>
  <div class="tovaglia" aria-hidden="true"></div>
  <section class="blocco" id="come-funziona" aria-labelledby="t-come">
    <h2 id="t-come">Come funziona</h2>
    <p>I tuoi clienti non installano niente e non si registrano: scrivono dal tuo sito. Tu non cambi sito.</p>
    <ol class="passi">
      <li><h3>Il cliente chiede</h3><p>Preme «Chiedi al locale», lascia data, persone e note. Se lo attivi, può anche scrivere all'assistente.</p></li>
      <li><h3>Tu ricevi</h3><p>Ti arriva un avviso. Ogni richiesta ha un riferimento che vede anche il cliente: se riscrive, non nasce un doppione.</p></li>
      <li><h3>Tu confermi</h3><p>Passi da «Da valutare» a «Confermata». Ogni passaggio resta nella cronologia e le date confermate vanno in agenda.</p></li>
    </ol>
  </section>
  <section class="blocco" id="cosa-ricevi" aria-labelledby="t-cosa">
    <h2 id="t-cosa">Cosa ricevi</h2>
    <p>Tutto quello che serve per non perdere richieste, senza un programma complicato.</p>
    <div class="schede">
      <div class="scheda"><h3>Il pulsante</h3><p>Sul tuo sito, con i colori del locale. Funziona su quasi ogni sito: basta una riga, e se vuoi la inseriamo noi.</p></div>
      <div class="scheda"><h3>Il pannello</h3><p>Dal telefono o dal computer: richieste, stati, cronologia, agenda e numeri del mese. Le date confermate vanno anche nel tuo calendario.</p></div>
      <div class="scheda"><h3>L'assistente</h3><p>Facoltativo. Risponde ai clienti con le informazioni che scrivi tu (orari, sala, menu) e, se serve, prepara la richiesta per te.</p></div>
      <div class="scheda"><h3>Senza sito?</h3><p>Possiamo preparare una pagina semplice per il tuo locale con Ospite già dentro. Scrivilo nel modulo di richiesta.</p></div>
    </div>
  </section>
  <section class="blocco" id="costo" aria-labelledby="t-costo">
    <h2 id="t-costo">Quanto costa</h2>
    <div class="costo"><p>Un costo di attivazione, una volta sola, e un canone mensile.</p><p>Il listino è in preparazione: lo ricevi insieme alla risposta alla tua richiesta, con una demo fatta sul tuo locale.</p></div>
  </section>
  <section class="blocco" id="domande" aria-labelledby="t-domande">
    <h2 id="t-domande">Domande</h2>
    <div class="domande stretta">
      <details><summary>I miei clienti devono registrarsi?</summary><p>No. Scrivono dal pulsante sul tuo sito, senza account e senza app.</p></details>
      <details><summary>Devo cambiare il mio sito?</summary><p>No. Il pulsante si aggiunge con una riga di codice. Se non sai come fare, lo facciamo noi.</p></details>
      <details><summary>Chi vede le richieste del mio locale?</summary><p>Solo chi entra con l'account del tuo locale. Ogni locale vede soltanto le proprie richieste.</p></details>
      <details><summary>Posso provarlo prima?</summary><p>Sì. Nelle <a href="/demo.html">demo</a> trovi locali inventati con il pulsante vero. Nel pannello c'è anche la vista «Prove», separata dalle richieste vere.</p></details>
      <details><summary>Uso già un sistema di prenotazione.</summary><p>Ospite serve soprattutto per le richieste che non stanno in un tavolo da due: gruppi, eventi, domande. Scrivici quale sistema usi e ti diciamo se conviene.</p></details>
    </div>
  </section>
  <section class="blocco finale" aria-labelledby="t-finale">
    <h2 id="t-finale">Proviamo sul tuo locale?</h2>
    <p>Due passaggi, meno di un minuto. Ti rispondiamo via email.</p>
    <div class="azioni"><a class="cta piena" href="/richiedi.html">Richiedi il servizio</a></div>
  </section>
</main>`,
  });
}

export function generaRichiedi(){
  const tipi=TIPI_LOCALE.map(t=>`<option>${esc(t)}</option>`).join("");
  return pagina({
    titolo:"Ospite · Richiedi il servizio",
    descrizione:"Chiedi Ospite per il tuo locale: due passaggi, meno di un minuto.",
    corpo:`<main>
  <div class="titolo-pagina stretta">
    <h1>Richiedi il servizio</h1>
    <p>Due passaggi: prima il tuo locale, poi come ti ricontattiamo. Ti rispondiamo via email con il listino e una demo fatta sul tuo locale.</p>
  </div>
  <div class="stretta">
    <p class="errore" id="errore-campi" role="alert" tabindex="-1">Controlla i campi: alcuni mancano o non sono validi.</p>
    <p class="errore" id="errore-troppi" role="alert" tabindex="-1">Troppi invii da questa connessione. Riprova tra un'ora.</p>
    <p class="errore" id="errore-tecnico" role="alert" tabindex="-1">Invio non riuscito per un problema nostro. Riprova più tardi.</p>
    <p class="errore" id="stato-invio" role="alert" tabindex="-1"></p>
    <form id="richiesta" method="post" action="/api/servizio" novalidate>
      <p class="passo" id="segno-passo" hidden>Passo 1 di 2</p>
      <fieldset id="passo-1">
        <legend><h2 tabindex="-1">Il tuo locale</h2></legend>
        <div class="campo"><label for="locale">Nome del locale</label><input type="text" id="locale" name="locale" required maxlength="90" autocomplete="organization"></div>
        <div class="campo"><label for="citta">Città</label><input type="text" id="citta" name="citta" required maxlength="80" autocomplete="address-level2"></div>
        <div class="campo"><label for="tipo">Tipo di locale</label><select id="tipo" name="tipo" required><option value="">Scegli…</option>${tipi}</select></div>
        <div class="campo"><label for="sito">Sito del locale <span class="nota">(facoltativo)</span></label><p class="aiuto" id="aiuto-sito">Per esempio trattoria-esempio.it. Se non hai un sito, lascia vuoto.</p><input type="text" id="sito" name="sito" maxlength="200" inputmode="url" autocomplete="url" aria-describedby="aiuto-sito"></div>
        <div class="pulsanti"><button type="button" class="cta piena" id="avanti" hidden>Avanti</button></div>
      </fieldset>
      <fieldset id="passo-2">
        <legend><h2 tabindex="-1">Come ti ricontattiamo</h2></legend>
        <div class="campo"><label for="nome">Il tuo nome</label><input type="text" id="nome" name="nome" required maxlength="90" autocomplete="name"></div>
        <div class="campo"><label for="email">Email</label><input type="email" id="email" name="email" required maxlength="254" autocomplete="email"></div>
        <div class="campo"><label for="telefono">Telefono <span class="nota">(facoltativo)</span></label><input type="tel" id="telefono" name="telefono" maxlength="30" autocomplete="tel"></div>
        <div class="campo"><label for="messaggio">Qualcosa da dirci? <span class="nota">(facoltativo)</span></label><textarea id="messaggio" name="messaggio" maxlength="1000"></textarea></div>
        <input type="hidden" id="origine" name="origine" value="">
        <div class="trappola" aria-hidden="true"><label for="sito_secondario">Non compilare</label><input type="text" id="sito_secondario" name="sito_secondario" tabindex="-1" autocomplete="off"></div>
        <div class="spunta"><input type="checkbox" id="informativa" name="informativa" value="si" required><label for="informativa"><span>Ho letto l'<a href="/privacy.html" target="_blank" rel="noopener">informativa sulla privacy</a> (si apre in una nuova scheda).</span></label></div>
        <p class="nota">Usiamo questi dati solo per risponderti. Niente newsletter.</p>
        <div class="pulsanti"><button type="button" class="cta" id="indietro" hidden>Indietro</button><button type="submit" class="cta piena" id="invia">Invia la richiesta</button></div>
      </fieldset>
    </form>
  </div>
</main>`,
    script:`\n<script src="/richiedi.js" defer></script>`,
  });
}

export function generaGrazie(){
  return pagina({
    titolo:"Ospite · Richiesta ricevuta",
    descrizione:"La tua richiesta è arrivata.",
    corpo:`<main>
  <div class="titolo-pagina stretta">
    <h1>Richiesta ricevuta</h1>
    <p>Grazie. Ti rispondiamo all'email che hai lasciato, di solito entro due giorni lavorativi, con il listino e una demo del tuo locale.</p>
    <div class="azioni"><a class="cta piena" href="/demo.html">Intanto guarda le demo</a><a class="cta" href="/servizio.html">Torna al servizio</a></div>
  </div>
  <p class="nota stretta">Se non trovi la nostra risposta, controlla la posta indesiderata.</p>
</main>`,
  });
}

const DA=s=>`<span class="segnaposto">[DA COMPLETARE: ${esc(s)}]</span>`;
export function generaPrivacy(){
  return pagina({
    titolo:"Ospite · Informativa sulla privacy",
    descrizione:"Come Ospite tratta i dati di chi visita il sito e di chi richiede il servizio.",
    corpo:`<main>
  <div class="titolo-pagina stretta">
    <h1>Informativa sulla privacy</h1>
    <p>Per chi visita questo sito e per chi ci scrive con il modulo «Richiedi il servizio». Versione del 7 dicembre 2026.</p>
    ${BOZZA?'<p class="bozza">Bozza: questo testo non è ancora stato verificato da un professionista e i punti tra parentesi quadre sono da completare.</p>':""}
  </div>
  <div class="testo-legale stretta">
    <h2>Chi tratta i dati</h2>
    <p>Titolare del trattamento: ${DA("nome o ragione sociale, indirizzo, partita IVA")}. Per qualsiasi domanda sui tuoi dati: ${DA("indirizzo email per la privacy")}.</p>
    <h2>Quali dati e perché</h2>
    <ul>
      <li><strong>Modulo «Richiedi il servizio».</strong> Nome del locale, città, tipo di locale, sito (se lo indichi), il tuo nome, email, telefono e messaggio (se li scrivi). Li usiamo solo per risponderti e preparare la proposta per il tuo locale. Base giuridica: misure precontrattuali richieste da te (art. 6.1.b del GDPR). Se arrivi da un nostro link marcato (per esempio da un'inserzione), salviamo con la richiesta anche il nome della campagna, per sapere quali annunci funzionano.</li>
      <li><strong>Protezione dagli abusi.</strong> Per limitare gli invii ripetuti teniamo un'impronta dell'indirizzo IP, non l'indirizzo in chiaro, insieme a un contatore. Si cancella entro un giorno. Base giuridica: legittimo interesse a tenere il servizio funzionante (art. 6.1.f).</li>
      <li><strong>Visita del sito.</strong> Non usiamo cookie, strumenti di statistica o pubblicità e non carichiamo caratteri o script da altri siti. Il fornitore dell'infrastruttura può registrare dati tecnici (per esempio l'indirizzo IP) per la sicurezza della rete.</li>
    </ul>
    <h2>Per quanto tempo</h2>
    <p>Le richieste del servizio si cancellano automaticamente dopo 12 mesi. Se diventi cliente, i dati necessari al contratto si conservano per il tempo previsto dalla legge.</p>
    <h2>A chi arrivano</h2>
    <p>Non vendiamo e non cediamo i tuoi dati. Li trattano per nostro conto, come responsabili del trattamento:</p>
    <ul>
      <li>Cloudflare, per l'hosting del sito e il database ${DA("verificare con il professionista accordo sul trattamento dei dati e trasferimenti fuori dall'Unione europea")};</li>
      <li>il fornitore che recapita le email di avviso ${DA("Brevo oppure Resend, secondo la scelta fatta alla messa online")}.</li>
    </ul>
    <h2>I tuoi diritti</h2>
    <p>Puoi chiedere di vedere i tuoi dati, correggerli, cancellarli, limitarne l'uso o opporti, e riceverli in un formato leggibile (articoli 15–22 del GDPR), scrivendo all'indirizzo indicato sopra. Puoi anche presentare un reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).</p>
    <h2>Se hai scritto a un ristorante con Ospite</h2>
    <p>Se hai usato il pulsante «Chiedi al locale» sul sito di un ristorante, titolare dei tuoi dati è quel ristorante: Ospite li conserva per suo conto e li cancella automaticamente 24 mesi dopo l'invio o la data della prenotazione, se è più lontana. Per i tuoi diritti rivolgiti al ristorante ${DA("rinvio all'informativa del locale e accordo di nomina a responsabile")}.</p>
  </div>
</main>`,
  });
}

export function generaSito(){
  return {"servizio.html":generaServizio(),"richiedi.html":generaRichiedi(),"grazie.html":generaGrazie(),"privacy.html":generaPrivacy()};
}

export async function scriviSito(cartellaPublic=path.resolve(qui,"../../public")){
  const scritti=[];
  for(const [nome,html] of Object.entries(generaSito())){await writeFile(path.join(cartellaPublic,nome),html);scritti.push(path.join(cartellaPublic,nome));}
  return scritti;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for(const f of await scriviSito(process.argv[2]?path.resolve(process.argv[2]):undefined))console.log("scritto "+f);
}
