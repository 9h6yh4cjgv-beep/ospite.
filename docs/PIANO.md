# Ospite · piano fino alla pubblicazione

**Obiettivo (Federico, 2 dicembre sera):** Ospite pronto per la pubblicazione, fatto bene, il prima possibile e comunque entro il 10 gennaio 2027. Si parte dal **gestionale**. L'agente lavora in autonomia, un punto per giro, senza chiedere a Federico se non per ciò che solo lui può fare (account, spese, invii, firme, scelte legali). Quando la lista "Pronto per la pubblicazione" in fondo è tutta spuntata con prove vere, l'agente avvisa Federico per i controlli finali.

Legenda: [ ] da fare · [x] fatto · [F] aspetta Federico (non blocca gli altri punti)

Ordine: si prende il primo [ ] dall'alto. Una fase non va finita per forza prima della successiva se il punto è bloccato.

## Decisioni prese

- [x] **Base del gestionale: v11** (`sorgenti-v11/gestionale` + `sorgenti-v11/ingresso`). Decisa dall'agente il 2 dicembre su mandato di Federico ("fai quello che pensi sia giusto"). Motivi: è l'unico codice con 9 test superati e una prova ospitata; ha già riferimento, reinvii, vista Prove, agenda ed esportazione .ics. Dal ramo Claude (`app/`, `lib/`) si porta la chat con l'assistente AI. Da fare: renderlo indipendente da ChatGPT Sites (login e hosting nostri).

## Fase 0 · Banco di prova (prima di partire a pieno ritmo)

- [x] Script unico `scripts/verifica.sh` (3 dicembre, 6 controlli verdi; i tipi con definizioni minime non controllano l'uso delle librerie): test del ramo Claude (`npm test`), 9 test v11 (con `NODE_PATH` sui pacchetti già presenti se `npm install` fallisce), controllo dei tipi con definizioni minime versionate in `scripts/tipi-minimi/`, `node --check` sui JS, impronte di `sorgenti-v11/`. Esce con errore se qualcosa fallisce. Ogni giro lo lancia prima e dopo il lavoro e non fa push se peggiora.
- [ ] Prova di build: se l'ambiente installa pacchetti, `npm ci` e build di gestionale, ingresso e ramo Claude; altrimenti "non eseguita" in STATO.md. (3 dicembre: ancora non eseguita, `npm view` scade senza rete.)

## Fase 1 · Gestionale (prima priorità)

- [x] `docs/gestionale.md` (3 dicembre): mappa del v11 in italiano semplice (cosa fa, schermate, dati, rotte, test) e elenco preciso delle 9 dipendenze da ChatGPT Sites. Decisioni: accesso con link via email, un solo sito al posto di gestionale + ingresso, lavoro in una nuova cartella `gestionale/`.
- [x] (3 dicembre: 13 test verdi, build non eseguita, vedi `docs/gestionale.md` sezione 9) Cartella `gestionale/` alla radice: copia del v11 ripulita dalle parti di ChatGPT Sites che non servono (plugin di build, connettori, `hosting.json`, indirizzi `*.chatgpt.site` in variabili; righe 3–7 della tabella in `docs/gestionale.md`), 9 test ancora verdi e aggiunti a `scripts/verifica.sh`.
- [x] (3 dicembre: 18 test verdi, build non eseguita, vedi `docs/gestionale.md` sezione 9b) Un solo sito: rotte pubbliche dell'ingresso (`ospite.js`, `/api/widget`) dentro `gestionale/`, con reinvii e riferimenti conservati e test.
- [x] (3 dicembre: 9 test nuovi, 27 in tutto in `gestionale/`; email non ancora collegata, vedi `docs/gestionale.md` sezione 9c) Login proprio del gestore (link via email o password) al posto dell'identità ChatGPT, con test: due gestori, ognuno vede e modifica solo il proprio locale.
- [x] (3 dicembre: configurazione, pulizia notturna e controllo prima del deploy con 6 test nuovi, 33 in `gestionale/`; deploy non eseguito, manca l'account) Hosting indipendente: configurazione Cloudflare Workers + D1 per un nostro account, con guida passo passo in `docs/messa-online.md`. Nessuna spesa o account creato dall'agente.
- [F] Account Cloudflare (gratuito) e primo deploy seguendo `docs/messa-online.md` (passi 1–8).
- [F] Account del fornitore email (Brevo consigliato, o Resend), dominio mittente verificato e chiave API (`docs/messa-online.md`, passo 5b). Serve un dominio: si lega alla Fase 5.
- [x] (4 dicembre: stato di partenza e gestore in cronologia, cronologia in ogni scheda, 7 test nuovi, 40 in `gestionale/`; vedi `docs/gestionale.md` sezione 9e) Stati con cronologia "Da valutare → In lavorazione → Confermata / Archiviata": verificare cosa ha già il v11, completare, test.
- [x] (4 dicembre: Brevo o Resend, 7 test nuovi con fornitore finto, 47 in `gestionale/`; nessuna email vera inviata, vedi `docs/gestionale.md` sezione 9f) Notifica email al gestore per ogni nuova richiesta e invio del link di accesso (oggi solo nel terminale su localhost) con lo stesso servizio (fornitore configurabile, chiave solo in `.env.example` come nome vuoto), test simulato dell'invio.
- [x] (4 dicembre: «Scrivi all'assistente» nel pulsante, stesso salvataggio del modulo, tetti di costo, 9 test nuovi con AI finta, 56 in `gestionale/`; AI vera non provata, vedi `docs/gestionale.md` sezione 9g) Chat AI del ramo Claude collegata all'ingresso v11 (riferimento e reinvii sono già fatti nel ramo Claude).
- [F] Chiave API di Anthropic con limite di spesa mensile (`docs/messa-online.md`, passo 5c): serve per provare la chat vera. Non blocca gli altri punti.
- [x] (4 dicembre: 16 schermate a 390 px senza problemi in Chromium, controllo in `scripts/verifica.sh`, screenshot in `docs/telefono/`; telefono vero non provato, vedi `docs/gestionale.md` sezione 9h) Telefono: gestionale comodo a 390 px; controllo con screenshot Playwright di ogni schermata.
- [x] (4 dicembre: tetto di 20 invii all'ora per IP sul modulo e intestazioni di sicurezza su ogni risposta, 5 test nuovi, 61 in `gestionale/`; isolamento, validazione e registro già a posto; vedi `docs/gestionale.md` sezione 9i) Revisione sicurezza: isolamento tra locali, limiti di frequenza, validazione degli input, intestazioni HTTP, nessun dato personale nei log. Test per ogni correzione.
- [x] (4 dicembre: 20 schermate, gestionale e pulsante dei clienti, con controlli di contrasto, etichette, titoli e tastiera in `scripts/verifica.sh`; da 7 a 20 su 20; lettore di schermo vero non provato, vedi `docs/gestionale.md` sezione 9j) Testi italiani e accessibilità (contrasto, etichette, tastiera) rivisti su tutte le schermate.
- [x] (6 dicembre: HMAC-SHA-256 con il segreto `OSPITE_IP_CHIAVE` per modulo, servizio, chat e richieste del link di accesso; senza chiave SHA-256 come prima; 3 test, 112 in `gestionale/`; dal vivo non provato, il segreto si imposta al deploy, passo 5b-bis) Impronta degli indirizzi IP con una chiave segreta.
- [x] (7 dicembre: pulizia notturna delle richieste dei clienti con invio ed evento oltre 24 mesi, cronologia compresa; riga nell'informativa; 1 test nuovo, 121 in `gestionale/`; durata da confermare con il professionista; vedi `docs/gestionale.md` sezione 9l) Conservazione limitata delle richieste dei clienti (prima restavano per sempre).
- [x] (7 dicembre: `docs/bozze/accordo-responsabile-trattamento.md` scritto leggendo il codice: dati, durate, misure di sicurezza, sub-responsabili Cloudflare, Brevo/Resend, Anthropic; 6 domande aperte per il professionista; non firmato né inviato) Bozza dell'accordo di nomina a responsabile del trattamento (art. 28 GDPR) da firmare con ogni locale prima del pilota.
- [F] Professionista verifica l'accordo art. 28 (sezione «Note per il professionista») e i punti `[DA COMPLETARE]`.
- [x] (7 dicembre: «Cancella richiesta» in ogni scheda con il nome del cliente da riscrivere, `DELETE /api/locale`, cronologia e agenda comprese, rifiutata in Ginepro; 5 test simulati, 126 in `gestionale/`, schermata 35; dal vivo non provato; vedi `docs/gestionale.md` sezione 9m) Cancellare una singola richiesta dal pannello del gestore (diritto alla cancellazione del cliente), con cronologia, test di isolamento tra locali.
- [x] Scaricare tutti i dati del proprio locale dal pannello (richieste e cronologia, file CSV o JSON) per la fine del contratto e le richieste di accesso, con test. (8 dicembre: sezione «Dati del locale», 6 test.)
- [x] (8 dicembre: segreto `OSPITE_GESTORI_AMMESSI` con email o `@dominio`, stessa risposta per chi non è in lista ma nessuna email e nessun account, revoca immediata anche a sessione aperta; 3 test, 135 in `gestionale/`; dal vivo non provato, il segreto si imposta al deploy, passo 5 di `docs/messa-online.md`) Accesso al pannello su invito finché non c'è la registrazione con abbonamento: prima chiunque poteva aprire un locale e usare chat AI ed email gratis.
- [x] (8 dicembre: `docs/bozze/informativa-locale-esempio.md`, italiano e inglese, ogni frase legata al file del codice; da far verificare) Testo di esempio per l'informativa privacy del locale (punto 8.2 delle condizioni di servizio).
- [x] (8 dicembre: colonna `venues.privacy`, migrazione 0011, solo `https://`, link sotto «Invia al locale» e sotto la chat in italiano e inglese; 1 test simulato, 136 in `gestionale/`; schermata 37; dal vivo non provato; vedi `docs/gestionale.md` sezione 9o) Link all'informativa del locale nel pulsante: campo «Indirizzo dell'informativa privacy» nelle impostazioni e una riga con il link sotto «Invia» e nella chat (art. 13 GDPR: informare quando si raccolgono i dati), con test e schermate.
- [x] (8 dicembre: `gestionale/strumenti/fine-contratto.mjs` scrive i file SQL di conteggio e cancellazione per un gestore, fuori dal repository, e stampa i comandi `wrangler`; 4 test simulati, 140 in `gestionale/`; su D1 vero non provato; vedi `docs/gestionale.md` sezione 9p) Cancellazione completa di un locale a fine contratto (promessa dal punto 12 dell'accordo art. 28 e dal punto 7.2 delle condizioni di servizio).
- [x] (9 dicembre: sezione «Accesso» nel pannello, `tutti=1` su `/api/accesso/esci`, solo stesso sito, sessioni degli altri gestori intatte; 1 test simulato, 141 in `gestionale/`; schermate 38–39; dal vivo non provato; vedi `docs/gestionale.md` sezione 9q) «Esci da tutti i dispositivi»: chiudere ogni sessione del gestore in caso di telefono perso o computer condiviso (prima restavano aperte fino a 30 giorni).
- [x] (9 dicembre: `CSP_PAGINE_SITO` in `lib/sicurezza.ts` e `public/_headers` per servizio, richiedi, grazie, privacy e hub delle demo; schermate con le intestazioni di Cloudflare attive; 1 test simulato, 142 in `gestionale/`; dal vivo non provato; vedi `docs/gestionale.md` sezione 9r) Content-Security-Policy completa sulle pagine del sito dove il ristoratore lascia i suoi dati.
- [x] (9 dicembre: passo «tipi gestionale/» in `scripts/verifica.sh`, strict su lib, rotte API, sessione e Worker con definizioni minime in `scripts/tipi-gestionale/`; corretto un errore di tipo in `lib/accesso.ts`; pagine `.tsx` e `db/` ancora fuori; vedi `docs/gestionale.md` sezione 9s) Controllo dei tipi del gestionale in ogni giro, non solo a mano.
- [F] Prova sul telefono con account A e B (era fissata per il 6 dicembre). Le due email di prova vanno messe in `OSPITE_GESTORI_AMMESSI`.
- [ ] Registrare in STATO.md i risultati della prova A/B appena ci sono.

## Fase 2 · Vetrina e demo

- [x] (5 dicembre: stili `osteria`, `notte`, `mercato` nel generatore, screenshot a 1280 e 390 px in `docs/bozze/hub-demo/`, schermate 23–25 a posto; scelta `mercato`) Hub delle demo, prima parte: tre direzioni visive diverse e più particolari, come varianti del modello del generatore.
- [x] (5 dicembre: `strumenti/demo/hub.mjs` scrive `public/demo.html` e le 4 demo in `public/demo/<slug>/`, 6 test, schermata 26 a posto; dal vivo non provata) Hub delle demo rifatta nella direzione scelta (`mercato`, vedi `docs/bozze/hub-demo/README.md`) al posto di `gestionale/public/demo.html`, con le tre demo d'esempio come vetrine.
- [x] (5 dicembre: 10 servizi confrontati; decisione: demo generate da un nostro modello statico, nessun servizio esterno per ogni demo, nessuna spesa) `docs/ricerca-generatori-siti.md`: servizi esterni che creano siti demo per ristoranti a basso costo (prezzo, qualità, esportazione del codice, API, condizioni d'uso), per spendere pochi token sulle demo.
- [x] (5 dicembre: `strumenti/demo/genera.mjs` da file JSON a pagina statica con il pulsante di Ospite, 7 test, schermate 21–22 nel controllo a 390 px; uno stile, solo italiano, pulsante provato con risposte finte; vedi `docs/demo.md`) Generatore di demo: da nome, città e menu fittizio (o pubblico) produce un mini sito con Ospite già dentro, pronto da mandare a chi ci chiede il servizio.
- [x] (5 dicembre: campo `lingua` «en», testi fissi della pagina e del pulsante di Ospite in inglese, esempio fittizio Casa Esempio a Cambridge nella hub, 3 test, schermate 27–28 a posto; messaggi del server e assistente AI ancora in italiano) Generatore di demo in inglese (testi fissi della pagina) per le prove a Cambridge.
- [x] (7 dicembre: «Lingua per i clienti» nelle impostazioni, migrazione 0010, istruzioni dell'AI e messaggi del server in inglese, fuso del Regno Unito, `data-lingua="en"` nel codice da incollare; 6 test simulati con AI finta, 118 in `gestionale/`; vedi `docs/gestionale.md` sezione 9k) Assistente AI e messaggi d'errore del server in inglese per i locali di Cambridge (lingua scelta per locale nelle impostazioni).
- [ ] Prova dell'assistente in inglese con l'AI vera, dopo il primo deploy e la chiave di Anthropic. Email di avviso al gestore in inglese se un locale di Cambridge lo chiede.
- [x] (5 dicembre: `strumenti/sito/sito.mjs` scrive `servizio.html`, `richiedi.html`, `grazie.html`, `privacy.html`; `/api/servizio` salva in `richieste_servizio` e avvisa per email; 15 test, schermate 29–34 a posto; prezzi non mostrati, informativa in bozza; vedi `docs/sito.md`) Sito di Ospite: cosa fa, prezzi, richiesta del servizio in due passaggi, privacy.
- [F] Informativa sulla privacy del sito verificata da un professionista e punti `[DA COMPLETARE]` riempiti (titolare, contatto, Cloudflare, fornitore email); poi `BOZZA=false` in `strumenti/sito/sito.mjs`.
- [ ] Prezzi sul sito quando Federico li decide (sezione «Quanto costa» di `strumenti/sito/sito.mjs`).

## Fase 3 · Prezzi e offerta

- [x] `docs/ricerca-prezzi.md` (prima versione, 2 dicembre): ricerca di mercato approfondita su prezzi di siti per ristoranti, assistenti di prenotazione e chat, canoni e concorrenti in Italia e Regno Unito, con fonti. Da approfondire con le domande ai primi locali e il costo reale dell'AI.
- [x] Listino abbordabile proposto (in `docs/ricerca-prezzi.md`, sezione 7): sito (ipotesi di Federico €249), attivazione dell'assistente (ipotesi €100), canone mensile; conti di costo e di rientro per cliente.
- [F] Federico decide i prezzi.

## Fase 4 · Vendita automatizzata (bozze finché Federico non approva il sistema)

- [x] (6 dicembre: `strumenti/vendita/risposta.mjs` dalla richiesta del modulo a demo sul locale + email in bozza + promemoria, fuori da git; prezzi come segnaposto finché Federico non decide; 11 test simulati; schema e testi in `docs/bozze/flusso-ci-chiedono.md`; nessuna email inviata) Flusso "ci chiedono il servizio": modulo → demo generata → email con servizi, demo e prezzi. Testi e schema in `docs/bozze/`; invio reale solo dopo approvazione di Federico.
- [F] Federico approva testo e flusso di risposta (`docs/bozze/flusso-ci-chiedono.md`) e decide da quale indirizzo si risponde.
- [x] (6 dicembre: `docs/bozze/flusso-proponiamo-noi.md`; in Italia niente email a freddo nemmeno tra aziende, quindi lettera di carta; a Cambridge email solo a Ltd/LLP; 5 punti aperti per il professionista; nessun contatto fatto) Flusso "proponiamo noi": testi in bozza e regole italiane ed europee sulle email commerciali non richieste e sulla privacy, da far verificare a un professionista.
- [F] Professionista verifica `docs/bozze/flusso-proponiamo-noi.md` (punti 1–5) prima di qualsiasi lettera o email.
- [x] (6 dicembre: `docs/bozze/piano-instagram.md`; profilo unico senza volto, 9 primi post, prova di €70 in 14 giorni con due messaggi A/B, niente pixel né moduli Meta, regole di stop a €100 per richiesta; nessun account creato, niente pubblicato o speso) Piano Instagram e prime inserzioni (bozza: profilo, primi post, budget di prova).
- [F] Federico approva il piano Instagram e la spesa di prova, sceglie nome utente e città, crea profilo e account pubblicitario.
- [x] (6 dicembre: migrazione 0009, campo nascosto riempito da `richiedi.js`, ripiego sulla pagina di partenza senza JavaScript, «Origine» nell'email di avviso, riga nell'informativa; 4 test nuovi, 108 in `gestionale/`; dal vivo non provato) Campo `origine` in `richieste_servizio` letto da `utm_campaign` del link, con test, per sapere da quale inserzione arriva ogni richiesta.

## Fase 5 · Marchio e azienda

- [x] (6 dicembre: prima versione da fonti pubbliche; nessun conflitto per Melis Lab nel software, Ospite descrittivo da non registrare da solo, UniMate già usato da UNIMATE LTD nel Regno Unito per app per studenti; registri ufficiali e domini non verificati da qui) Melis Lab come marchio dell'azienda (prodotti: Ospite, UniMate): disponibilità del nome, domini e marchi registrati simili, in `docs/ricerca-marchio.md`.
- [F] Controllo dei domini `melislab.*` presso un registrar e ricerca sui registri ufficiali (`docs/ricerca-marchio.md`, sezione 5); acquisto del dominio (spesa).
- [x] (8 dicembre: `docs/bozze/condizioni-servizio.md` per i locali in Italia, fatti presi dal codice con tabella delle fonti, clausole vessatorie da approvare a parte, 6 domande per il professionista; prezzi segnaposto; nuovo controllo «niente salvato sul dispositivo» nelle 36 schermate a sostegno del punto sui cookie; non firmata né inviata) Bozza delle condizioni di servizio con i locali (parte «termini e cookie» della lista di pubblicazione).
- [F] Forma dell'attività, fatturazione, condizioni di servizio (professionista). Verifica anche `docs/bozze/condizioni-servizio.md`.

## Pronto per la pubblicazione

Si spunta solo con una prova vera, scritta in STATO.md.

- [ ] `scripts/verifica.sh` verde e build riuscite.
- [ ] Gestionale online fuori da ChatGPT Sites (prova ospitata): richiesta dal sito → riferimento → gestionale → conferma → agenda e .ics.
- [ ] Due gestori isolati, provato con due account veri su due dispositivi.
- [ ] Notifica al gestore recapitata a un indirizzo di prova.
- [ ] Chat AI che risponde e crea richieste sul sito di prova.
- [ ] Telefono: tutte le schermate controllate.
- [ ] Privacy, termini e cookie in bozza, verificati da un professionista.
- [ ] Prezzi decisi e pagina di richiesta del servizio funzionante.
- [ ] Hub delle demo e generatore di demo pronti.
- [ ] Raccomandazione finale `docs/raccomandazione.md`: cosa funziona, con evidenza, e cosa resta.

## Dopo la pubblicazione

- [ ] Controllo quotidiano: sito, chat e gestionale rispondono.
- [ ] Riepilogo settimanale: richieste, conferme, tempi, problemi.
- [ ] Ricerca locali candidati e bozze di proposta (mai inviate senza approvazione).
- [ ] Registrazione autonoma dei ristoratori e abbonamento (Stripe).
- [ ] App per telefono del gestore.
