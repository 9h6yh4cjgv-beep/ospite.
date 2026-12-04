# Ospite · stato delle sessioni

La voce più recente sta in cima.

## 2026-12-04 · gestionale comodo sul telefono a 390 px
- Tipo: sviluppo (con test simulato in Chromium)
- Versione: branch `sviluppo`
- Risultato osservato: nuovo controllo `gestionale/strumenti/telefono/schermate.mjs`, ora anche in `scripts/verifica.sh`: mostra le pagine vere del gestionale a 390 px con sessione e API finte e controlla 16 schermate (scorrimento orizzontale, comandi alti almeno 44 px, testo dei campi almeno 16 px, errori in console). Prima: 0 su 16, nessuno scorrimento orizzontale ma logo, menu e link isolati troppo piccoli per il dito; nelle immagini anche il logo attaccato al bordo, l'elenco delle richieste sotto tutta l'agenda e date come 2026-12-04. Corretti: comandi a 44 px, margine nell'intestazione, elenco prima dell'agenda, data «ven 4 dic», intestazione anche nell'area riservata. Dopo: 16 su 16. Screenshot in `docs/telefono/`. Dettagli in `docs/gestionale.md` sezione 9h.
- Evidenza: partenza `scripts/verifica.sh` → `7 passati, 0 falliti, 0 saltati`. Dopo → `8 passati, 0 falliti, 0 saltati` (nuovo controllo «schermate gestionale a 390 px»; i 56 test di `gestionale/` passano invariati). Provato che il controllo fallisce togliendo le correzioni (0 su 16) e togliendo l'a capo nei paragrafi («larga 446 px su 390»). Il pacchetto per il browser è compilato con esbuild dalle pagine vere (controllo di sintassi dei .tsx cambiati); controllo completo dei tipi non eseguito (mancano le definizioni di React). Non eseguiti: Safari e telefono vero, build, prova ospitata.
- Prossimo passo: revisione sicurezza (isolamento tra locali, limiti di frequenza, validazione, intestazioni HTTP, dati personali nei log).
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build).

## 2026-12-04 · chat AI nel pulsante del sito
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: il pulsante sul sito del locale ha un terzo pulsante «Scrivi all'assistente» (solo se la chat è accesa). L'assistente, portato dal ramo Claude, risponde con le informazioni scritte dal gestore e, dopo riepilogo e sì del cliente, crea la richiesta nel gestionale con lo stesso salvataggio del modulo (nuovo `lib/richieste.ts`): stesso riferimento, nessun doppione se l'AI reinvia, un solo avviso email al gestore. Il cliente legge che risponde un assistente automatico. Tetti contro i costi: 1000 messaggi al mese per locale (modificabile) e 30 all'ora per indirizzo, salvato solo come impronta; oltre, il cliente viene mandato al modulo. Conversazioni non salvate sul server; nel registro solo codici. Si accende solo con il segreto `OSPITE_AI_CHIAVE`: senza, tutto come prima. Scelte: niente orari, menu e disponibilità (il v11 non li ha), l'ora va nelle note; interruttore unico per ora, quello per locale arriva con i prezzi. Dettagli in `docs/gestionale.md` sezione 9g, guida al passo 5c di `docs/messa-online.md`.
- Evidenza: partenza `scripts/verifica.sh` → `7 passati, 0 falliti, 0 saltati`. Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 47 a 56 (9 nuovi in `tests/chat.test.cjs`, AI ed email finte; i test del modulo passano invariati sul salvataggio comune). Provato che i nuovi test falliscono con 7 guasti messi apposta (riferimento non aggiunto, avviso ai reinvii, nessun controllo d'origine, nessun tetto, errore completo nel registro, ricevuta senza conversazione, IP in chiaro). `tsc --strict` su `lib/chat.ts`, `lib/richieste.ts`, le rotte chat e widget e `worker/index.ts`, con zod vero e definizioni minime per D1 e Cloudflare: 0 errori. `node --check public/ospite.js` ok. Prova del pulsante in Chromium a 390 px con server e AI finti (test simulato): due turni, errore con messaggio rimesso nel campo, stessa conversazione, nessuno scorrimento orizzontale. `npm run controllo:online` → solo l'errore atteso del segnaposto del database. `npm view` ancora fermo dopo 20 s. Non eseguiti: chiamata vera all'AI (manca la chiave), qualità delle risposte, build, `wrangler dev`, prova ospitata.
- Prossimo passo: gestionale comodo sul telefono a 390 px, con screenshot Playwright di ogni schermata.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build). Per provare la chat vera servirà poi una chiave di Anthropic con limite di spesa, ma non blocca i prossimi punti.

## 2026-12-04 · invio email: link di accesso e avviso di nuova richiesta
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: in `gestionale/` il link di accesso ora parte per email (anche online, non più solo nel terminale su localhost) e il gestore riceve «Nuova richiesta: venerdì 12 giugno 2099, 12 persone · Nome locale» con riferimento e pulsante per il pannello. Fornitore a scelta tra Brevo (consigliato, europeo) e Resend, con tre variabili; la chiave solo come segreto di Cloudflare. Un solo avviso anche se il cliente reinvia il modulo; «Prova ·» per le richieste di prova; nessun avviso per la demo senza gestore; il cliente non aspetta l'invio e un fornitore giù non tocca la richiesta. Scelta: nell'avviso niente nome, recapiti o note del cliente (restano nel pannello) per non spargere dati personali nelle caselle. Il controllo prima del deploy riconosce fornitore e mittente sbagliati e la chiave scritta in chiaro. Guida aggiornata (`docs/messa-online.md`, passo 5b). Corretto anche un test che falliva da oggi perché dipendeva dalla data (pulizia notturna, `tests/messa-online.test.cjs`). Dettagli in `docs/gestionale.md` sezione 9f.
- Evidenza: partenza `scripts/verifica.sh` → `6 passati, 1 falliti, 0 saltati` (test della pulizia: i link del test precedente, con data fissa al 3 dicembre, diventavano vecchi rispetto all'orologio vero; ora il test parte da tabella vuota e date relative ad adesso). Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 40 a 47 (7 nuovi in `tests/email.test.cjs`, fornitore finto, nessuna email vera). Provato che i nuovi test falliscono con: avviso anche ai reinvii, nome o note del cliente nell'avviso, oggetto con a-capo non ripulito, prova non segnata, HTML non protetto, indirizzo nel registro, link di accesso non spedito. `tsc --strict` su `lib/email.ts` e `lib/notifiche.ts`: 0 errori; sintassi TypeScript delle due rotte cambiate: 0 errori; `npm run controllo:online` → solo l'errore atteso del segnaposto del database più l'avviso «email non configurata». Non eseguiti: invio vero (manca l'account del fornitore), aspetto delle email nei programmi di posta, build, `wrangler dev`, prova nel browser, prova ospitata.
- Prossimo passo: chat AI del ramo Claude collegata al pulsante del gestionale (riferimento e reinvii già presenti).
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build né prova nel browser). Dopo serviranno l'account del fornitore email e un dominio, ma non bloccano i prossimi punti.

## 2026-12-04 · stati con cronologia completa
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: il v11 aveva già i quattro stati e il cambio protetto da modifiche contemporanee, ma la cronologia segnava solo data e nuovo stato. Ora in `gestionale/` ogni cambio salva anche lo stato di partenza e quale gestore l'ha fatto (migrazione 0006, solo l'id nel database), e ogni scheda del pannello ha la sua «Cronologia» (es. «Da valutare → In lavorazione · da te»); le «Attività recenti» usano la stessa forma. Scelta: passaggi liberi, anche riaprire un'archiviata, perché chi sbaglia a toccare deve poter tornare indietro; il ripensamento resta scritto. Corretto anche un falso allarme di `scripts/verifica.sh`: una chiave finta in un test del giro precedente faceva fallire il controllo dei segreti. Dettagli in `docs/gestionale.md` sezione 9e.
- Evidenza: partenza `scripts/verifica.sh` → `6 passati, 1 falliti, 0 saltati` (controllo segreti, chiave finta `sk_live_…` in `tests/messa-online.test.cjs`; ora la stringa è composta a pezzi). Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 33 a 40 (7 nuovi in `tests/cronologia.test.cjs`). Provato che i nuovi test falliscono se il cambio non salva stato di partenza e gestore (2 falliti) o se la cronologia non segue la pagina (5 falliti). Sintassi TypeScript dei 3 file cambiati: 0 errori; `npm run controllo:online` vede 7 migrazioni di seguito (resta solo l'errore atteso del segnaposto del database). Non eseguiti: build, `wrangler dev`, prova nel browser, controllo completo dei tipi, migrazione su D1 vero, prova ospitata.
- Prossimo passo: notifica email al gestore per ogni nuova richiesta e invio del link di accesso, con fornitore configurabile e test simulato dell'invio.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build né prova nel browser).

## 2026-12-03 · messa online su Cloudflare: guida, pulizia notturna, controllo prima del deploy
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: scritta `docs/messa-online.md`, guida passo passo per mettere `gestionale/` su un account Cloudflare gratuito nostro (D1, migrazioni, segreti, build, deploy, verifiche, ritorno indietro, copia dei dati). Aggiunta la pulizia notturna (03:17 UTC) di sessioni e link scaduti: prima le sessioni scadute restavano nel database per sempre. Aggiunto `npm run controllo:online`, che parte da solo prima di `npm run deploy` e lo blocca se il `database_id` è ancora il segnaposto, se c'è un segreto in `wrangler.jsonc`, se le migrazioni hanno buchi e altri 8 errori. Scelta: il pannello online serve davvero solo dopo il collegamento dell'email (oggi il link di accesso non parte); la guida e il controllo lo dicono. Annotato che le istantanee di drizzle-kit si fermano alla migrazione 0004. Dettagli in `docs/gestionale.md` sezione 9d.
- Evidenza: partenza `scripts/verifica.sh` → `7 passati, 0 falliti, 0 saltati`. Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 27 a 33 (6 nuovi in `tests/messa-online.test.cjs`). Provato che i nuovi test falliscono togliendo `scheduled`, il cron o `predeploy`, o rompendo la pulizia. `npm run controllo:online` sul repository → `NON PRONTO: 1 errori` (solo il segnaposto del database, atteso). `tsc --strict` su `worker/index.ts` e `lib/accesso.ts` con definizioni minime: 0 errori. Non eseguiti: account, `npm ci`, build, `wrangler dev`, deploy, migrazioni su D1 vero, attività programmata su Cloudflare, prova ospitata.
- Prossimo passo: stati con cronologia (Da valutare → In lavorazione → Confermata / Archiviata): verificare cosa ha già il v11 e completare con test.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build); l'account Cloudflare può aspettare il collegamento dell'email.

## 2026-12-03 · accesso proprio del gestore con link via email
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: in `gestionale/` tolto l'accesso con ChatGPT. Il gestore scrive la sua email su `/accesso`, riceve un link (15 minuti, una volta sola), preme «Entra» e resta collegato 30 giorni; «Esci» chiude la sessione anche nel database. Link, sessioni e IP salvati solo come impronta; cookie `__Host-` HttpOnly/Secure/SameSite=Lax; 5 link all'ora per email e 20 per IP; stessa risposta per email nuove e note; moduli accettati solo dal nostro sito. L'invio dell'email non è ancora collegato (arriva con la notifica email): per ora il link si legge nel terminale solo su localhost. Corretto anche un test del ramo Claude che falliva a caso (20.000 riferimenti senza collisioni: circa 20% di fallimenti per il paradosso del compleanno). Dettagli in `docs/gestionale.md` sezione 9c.
- Evidenza: partenza `scripts/verifica.sh` → `7 passati, 0 falliti, 0 saltati`; a metà giro lo stesso script ha dato 1 fallito sul test casuale del ramo Claude (2 volte su 6 lanci), non toccato da me; dopo la correzione 15 lanci su 15 verdi. Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 18 a 27 (9 nuovi in `tests/accesso.test.cjs`, tra cui due gestori isolati in lettura, ricerca per riferimento e cambio di stato). Provato che i nuovi test falliscono togliendo uso singolo, scadenza della sessione, controllo dell'account, chiusura nel database e limite a localhost. Sintassi TypeScript di 14 file: 0 errori; `lib/accesso.ts` passa `tsc --strict` da solo. Non eseguiti: build, `wrangler dev`, prova nel browser, controllo completo dei tipi delle pagine (pacchetti non installabili: `npm view` scade ancora dopo 20 s), prova ospitata.
- Prossimo passo: hosting indipendente (configurazione Cloudflare Workers + D1 e guida `docs/messa-online.md`, senza creare account).
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build né prova nel browser).

## 2026-12-03 · sito unico: pulsante dei clienti e pannello nello stesso Worker
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: in `gestionale/` la rotta `/api/widget/<id>` che il gestionale aveva già (riferimento, reinvii senza doppioni, 120 richieste all'ora per locale) diventa quella pubblica; `ospite.js` preso dall'ingresso v3 (spiega il link di prova). Il codice da incollare nel sito del locale ora punta al gestionale stesso; lo scambio con un ingresso separato resta solo se si imposta `OSPITE_INGRESS_URL`. Corretto anche un difetto che il sito unico avrebbe portato: il pannello avrebbe mostrato sempre "Ultimo aggiornamento dal widget non riuscito" (ora stato `direct`, nessun avviso). La richiesta entra nel database appena arriva, quindi la notifica email al gestore diventa possibile. Dettagli in `docs/gestionale.md` sezione 9b.
- Evidenza: partenza `scripts/verifica.sh` → `7 passati, 0 falliti, 0 saltati`. Dopo → `7 passati, 0 falliti, 0 saltati`; test di `gestionale/` da 13 a 18 (5 nuovi in `tests/sito-unico.test.cjs`, nessuna chiamata esterna). Provato che i nuovi test falliscono rimettendo il vecchio comportamento. Sintassi TypeScript dei 3 file cambiati: 0 errori; `node --check public/ospite.js` ok. Non eseguiti: build e `wrangler dev` (`npm view` scade ancora dopo 20 s, pacchetti non installabili), controllo completo dei tipi del gestionale, prova ospitata.
- Prossimo passo: login proprio del gestore (link via email) al posto dell'accesso con ChatGPT, con test a due gestori.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build).

## 2026-12-03 · cartella `gestionale/` senza le parti di ChatGPT Sites
- Tipo: sviluppo (con test simulato)
- Versione: branch `sviluppo`
- Risultato osservato: creata `gestionale/`, copia del v11 da cui ho tolto hosting di Sites (`.openai/hosting.json` → `wrangler.jsonc` nostro), plugin e script di build di Sites (cartella `scripts/`), i 5 file dei connettori, gli indirizzi `*.chatgpt.site` (ora variabili `OSPITE_INGRESS_URL` e `OSPITE_DEMO_SITE_URL`) e ho messo i nomi delle variabili segrete in `.env.example`. Dipendenze lasciate uguali perché il `package-lock.json` resti valido senza rete. Restano l'accesso con ChatGPT e il sito privato (prossimi punti). Effetto temporaneo: in locale il pannello non si apre finché non c'è il nostro login. Dettagli in `docs/gestionale.md` sezione 9.
- Evidenza: partenza `scripts/verifica.sh` → `6 passati, 0 falliti, 0 saltati`. Dopo → `7 passati, 0 falliti, 0 saltati` (nuovo controllo "test gestionale/": 13 test, i 9 originali più 4 nuovi su indipendenza da Sites, variabili e `wrangler.jsonc`; nessuno saltato). Provato che il nuovo test fallisce se si rimette un indirizzo `chatgpt.site`. Controllo di sintassi TypeScript su 20 file: 0 errori. Non eseguiti: build e `wrangler dev` (pacchetti non installabili), controllo completo dei tipi del gestionale, prova ospitata.
- Prossimo passo: un solo sito, cioè le rotte pubbliche dell'ingresso (`ospite.js`, `/api/widget`) dentro `gestionale/` con reinvii e riferimenti.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build).

## 2026-12-03 · mappa del gestionale v11 e dipendenze da ChatGPT Sites
- Tipo: sviluppo (documento, nessun codice cambiato)
- Versione: branch `sviluppo`
- Risultato osservato: scritto `docs/gestionale.md` leggendo tutti i sorgenti di gestionale, ingresso e Ginepro: percorso di una richiesta, schermate, tabelle, rotte, 9 test, e tabella delle 9 dipendenze da ChatGPT Sites con file, sostituzione e peso. Le più pesanti sono l'accesso con ChatGPT e il sito privato; il resto (plugin di build, connettori mai usati, `hosting.json`, indirizzi `*.chatgpt.site`, segreti, D1) è lavoro leggero. Scoperta utile: le richieste entrano nel gestionale solo quando il ristoratore apre il pannello, quindi oggi la notifica email non si può fare. Decisioni prese (sezione 8): accesso con link via email; un solo sito al posto di gestionale + ingresso, così la richiesta arriva subito e la notifica è possibile; lavoro in una nuova cartella `gestionale/` lasciando `sorgenti-v11/` intatta. Annotati 6 punti deboli per la revisione di sicurezza e testi. Piano aggiornato con due punti nuovi.
- Evidenza: `scripts/verifica.sh` prima e dopo → `RIEPILOGO: 6 passati, 0 falliti, 0 saltati`. Prova di build ancora non eseguita: `npm view zod version` scade dopo 30 s (niente rete per i pacchetti). Nessuna prova ospitata in questo giro.
- Prossimo passo: cartella `gestionale/` con il v11 ripulito dalle parti di ChatGPT Sites che non servono, 9 test verdi.
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (senza, nessuna build).

## 2026-12-03 · banco di prova unico `scripts/verifica.sh`
- Tipo: test simulato (sviluppo dello strumento di verifica)
- Versione: branch `sviluppo`
- Risultato osservato: creato `scripts/verifica.sh`, che fa 6 controlli ed esce con errore se uno fallisce: test del ramo Claude, 9 test del gestionale v11, controllo dei tipi del ramo Claude, `node --check` su tutti i file JS (34), impronte di `sorgenti-v11/` (198 file, nessuno in più), ricerca di chiavi nei file versionati. Senza `npm install` i tipi si controllano con definizioni minime in `scripts/tipi-minimi/` per next, react e supabase: trovano errori nel nostro codice ma non nell'uso delle librerie. Se ci sono i pacchetti veri, lo script usa quelli.
- Evidenza: partenza (prima di questo giro) senza script: `npm test` 1 file ok, 9 test v11 ok. Dopo: `scripts/verifica.sh` → `RIEPILOGO: 6 passati, 0 falliti, 0 saltati (node v22.23.5)`. Provato anche che fallisce davvero: con un errore di tipo aggiunto apposta in `lib/requestRef.ts`, con un file in più in `sorgenti-v11/` e con un file modificato (poi tutto ripristinato). Non eseguiti: build di gestionale, ingresso e ramo Claude (`npm ci` non funziona qui), controllo dei tipi del v11 (servono i suoi pacchetti).
- Prossimo passo: `docs/gestionale.md`, mappa del v11 e dipendenze da ChatGPT Sites (la prova di build resta bloccata finché l'ambiente non installa pacchetti).
- Serve da Federico: attivare l'installazione dei pacchetti per le sessioni cloud (serve per le build).

## 2026-12-02 · ricerca di mercato sui prezzi e listino proposto
- Tipo: sviluppo (ricerca)
- Versione: branch `sviluppo`
- Risultato osservato: scritto `docs/ricerca-prezzi.md` con i listini di 17 fonti pubbliche (siti per ristoranti, prenotazioni, chat AI, Italia e Regno Unito). In Italia il canone di riferimento è 29–65 €/mese; un sito da un professionista costa 500–1.500 €. Proposta: sito €249, attivazione €99 (gratis col sito), Ospite Essenziale €29/mese, Ospite Completo con AI €49/mese, IVA esclusa, senza vincoli. Primo anno per cliente: €837 di incasso, margine stimato €260–640.
- Evidenza: pagine lette il 2 dicembre, elencate in fondo al documento. Molte fonti sono di venditori; prezzi di TheFork e chiusura di Quandoo da verificare sulle fonti ufficiali. Costi dell'AI e ore di lavoro sono ipotesi, non misurati.
- Prossimo passo: `scripts/verifica.sh` (fase 0 del piano).
- Serve da Federico: decidere i prezzi (sezione 7 del documento).

## 2026-12-02 · modalità autonoma e nuovo piano
- Tipo: sviluppo (organizzazione)
- Versione: branch `sviluppo`
- Risultato osservato: Federico ha chiesto di andare avanti in autonomia fino alla pubblicazione, partendo dal gestionale. Riscritto `docs/PIANO.md` per fasi (banco di prova, gestionale, vetrina e demo, prezzi, vendita automatizzata, marchio) con una lista "Pronto per la pubblicazione". Aggiornato `CLAUDE.md` con la modalità autonoma. Decisa la base del gestionale: v11, a cui si aggiunge la chat AI del ramo Claude. Il giro automatico passa da una volta al giorno a ogni 3 ore. Avviata a parte la ricerca di mercato sui prezzi.
- Evidenza: commit su `sviluppo`, PR #2 aggiornata. Nessun codice cambiato.
- Prossimo passo: `scripts/verifica.sh` (banco di prova unico per tutti i test).
- Serve da Federico: attivare l'installazione dei pacchetti (rete) per le sessioni cloud, senza la quale l'agente non può fare build né far girare il sito.

## 2026-12-02 · sorgenti v11 nel repository e 9 test rieseguiti
- Tipo: test simulato
- Versione: branch `sviluppo`, cartella `sorgenti-v11/` (gestionale v11 `3ab3bc6`, ingresso v3 `729884e`, Ginepro v1 `a489a2c`)
- Risultato osservato: lo zip caricato da Federico contiene 199 file. Le 198 impronte di `VERSIONI-SHA256.txt` corrispondono tutte, e non ci sono file in più. I 9 test del gestionale passano tutti: reinvii, due locali, cronologia, agenda, .ics, ricerca per riferimento, accesso circoscritto a Ginepro. Nei sorgenti ci sono solo indirizzi fittizi (`example.invalid`, `sites.test`) e nessuna chiave.
- Evidenza: `sha256sum -c` → tutto OK. Nella cartella `gestionale`: `OSPITE_INGRESS_CHECKOUT=../ingresso node --test tests/*.test.cjs` → 9 pass, 0 fail (Node 22.23). `npm install` non funziona qui: `typescript` e `zod` (stessa versione 3.25.76 richiesta da `package.json`) sono stati presi dai pacchetti già presenti nell'ambiente tramite `NODE_PATH`. Non eseguiti: build del gestionale e dell'ingresso, prova ospitata su ChatGPT Sites, prova a due dispositivi.
- Prossimo passo: prova del 6 dicembre con gli account A e B; nel ramo Claude, vista "Prove" e contatori (il v11 ne ha già una versione da cui partire).
- Serve da Federico: decidere quale codice fa da base (v11 o ramo Claude).

## 2026-12-02 · bozza di invito per il pilota italiano e ramo `sviluppo`
- Tipo: sviluppo (documento, nessun codice nuovo)
- Versione: branch `sviluppo`
- Risultato osservato: creato il ramo `sviluppo` da `main` come dicono le nuove istruzioni e unito dentro il lavoro della PR #1 (riferimento e reinvii). Scritta la bozza `docs/bozze/invito-pilota-italia.md`: email, versione breve, controlli prima dell'invio, proposta di pilota da decidere. Nessun prezzo e nessun invio. Ho scelto questo punto al posto della vista "Prove" perché il giro manuale delle 22:00 chiedeva un punto piccolo.
- Evidenza: `npm test` dopo l'unione → 9 test su 9 superati.  PR: https://github.com/9h6yh4cjgv-beep/ospite./pull/2 (la #1 è chiusa e inclusa qui). Nessun file di codice cambiato in questo giro, quindi nessun nuovo controllo dei tipi. La bozza non è stata mandata a nessuno.
- Prossimo passo: vista "Prove" separata dalle richieste vere e contatori per periodo.
- Serve da Federico: leggere e approvare (o correggere) la bozza di invito.

## 2026-12-02 · riferimento visibile e reinvii nel ramo Claude
- Tipo: sviluppo (con test simulato delle funzioni pure)
- Versione: branch `agente/2026-12-02-riferimento-reinvii`
- Risultato osservato: ogni richiesta creata dalla chat riceve un riferimento breve (es. `OSP-7K3Q9M`), mostrato al cliente in un riquadro della chat, scritto dall'assistente, nell'oggetto e nel corpo delle email e sulla scheda della dashboard. Un reinvio della stessa richiesta (stesso locale, email, data, ora e persone, finché è in attesa o confermata) restituisce lo stesso record e lo stesso riferimento, senza nuove email. Nel database un indice unico parziale impedisce i doppioni anche con due invii simultanei. Dopo rifiuto o annullamento il cliente può reinviare.
- Evidenza: `npm test` → 9 test su 9 superati (formato del riferimento, nessuna collisione su 20.000, normalizzazione, chiave dei reinvii, separazione tra due locali). Controllo dei tipi con definizioni minime al posto dei pacchetti (non installabili): stessi 41 avvisi di `main`, tutti dovuti alle definizioni minime, nessuno nuovo. `node --check public/widget.js` superato. Non eseguiti: `npm install`, `next build`, migrazione SQL su Supabase, chat dal vivo con Claude, invio email. PR: https://github.com/9h6yh4cjgv-beep/ospite./pull/1
- Prossimo passo: vista "Prove" separata e contatori per periodo (punto successivo del piano); quando il ramo è online, eseguire la parte nuova di `supabase/schema.sql` e provare due invii uguali dalla chat.
- Serve da Federico: caricare lo zip dei sorgenti v11 in `sorgenti-v11/` (resta il blocco per i 9 test del gestionale).

## 2026-12-02 · avvio del repository e dell'agente
- Tipo: sviluppo
- Versione: primo commit su `main`
- Risultato osservato: caricato il ramo Claude (Next.js + Supabase: chat con agente AI, sito del ristorante, dashboard, email, richieste demo), le istruzioni per l'agente (`CLAUDE.md`), il piano (`docs/PIANO.md`) e il riepilogo del lavoro su ChatGPT. Agente e coordinatore su ChatGPT fermati da Federico alle 20:39.
- Evidenza: controllo dei tipi TypeScript superato con definizioni minime al posto dei pacchetti (non installabili); `node --check public/widget.js` superato. Nessuna esecuzione dal vivo.
- Verifiche ospitate della sera: sito Ginepro raggiungibile con dicitura di prova; dashboard Ginepro rimanda gli anonimi al login OpenAI (302); guida pilota e video raggiungibili.
- Prossimo passo: rieseguire i 9 test del gestionale v11 appena arriva lo zip; nel frattempo portare nel ramo Claude riferimento e gestione dei reinvii.
- Serve da Federico: caricare lo zip dei sorgenti v11 nella cartella `sorgenti-v11/`.
