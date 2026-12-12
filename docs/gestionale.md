# Il gestionale v11 · mappa e dipendenze da ChatGPT Sites

Scritto il 3 dicembre 2026 leggendo i sorgenti in `sorgenti-v11/` (gestionale v11 `3ab3bc6`, ingresso v3 `729884e`, Ginepro v1 `a489a2c`). Nessuna parte è stata eseguita dal vivo per scrivere questo documento: le build non partono qui perché l'ambiente non installa pacchetti. I 9 test del gestionale invece girano (`scripts/verifica.sh`).

## 1. In due parole

Il v11 sono **tre siti separati** ospitati su ChatGPT Sites (che sotto usa Cloudflare Workers con database D1):

| Pezzo | Cartella | Chi lo usa | Cosa fa |
|---|---|---|---|
| **Gestionale** | `sorgenti-v11/gestionale` | il ristoratore, dopo l'accesso | pannello con richieste, stati, cronologia, agenda, file .ics, impostazioni del locale |
| **Ingresso** | `sorgenti-v11/ingresso` | il cliente del ristorante, senza accesso | serve il pulsante "Chiedi al locale" (`ospite.js`) e riceve le richieste; le tiene in una "casella" finché il gestionale non le ritira |
| **Trattoria Ginepro** | `sorgenti-v11/trattoria-ginepro` | chiunque | sito statico di un locale finto, con il pulsante di Ospite già dentro, per le prove |

Perché gestionale e ingresso sono separati: su ChatGPT Sites il gestionale è un sito privato (serve l'accesso con ChatGPT), quindi il pulsante pubblico per i clienti doveva vivere su un altro sito pubblico. I due si parlano con una chiave condivisa (`OSPITE_EXCHANGE_KEY`).

Tecnologia: Next.js 16 fatto girare da **vinext** (versione beta 1.0.0-beta.5) su Vite e Cloudflare Workers; database **D1** (SQLite) con migrazioni Drizzle; validazione con **zod**; React 19.

## 2. Il percorso di una richiesta

1. Sul sito del ristorante c'è una riga di codice: `<script defer src="https://<ingresso>/ospite.js" data-locale="<id del locale>">`.
2. Il cliente apre "Chiedi al locale" → sceglie "Informazioni" (mostra il testo del locale) oppure "Gruppi ed eventi" (modulo: nome, email, data, numero di ospiti, note).
3. Il modulo va a `POST /api/widget/<id>` dell'**ingresso**. L'ingresso accetta solo se la richiesta arriva dal dominio registrato per quel locale. Salva la richiesta nella tabella `inbox` e risponde con un **riferimento** (un UUID lungo, es. `0f3c…-…`). Se il cliente reinvia gli stessi dati, riceve lo stesso riferimento e non si crea un doppione.
4. Quando il ristoratore **apre o aggiorna il pannello**, il gestionale chiama l'ingresso (`POST /api/exchange/<id>` con la chiave condivisa), ritira fino a 30 richieste, le copia nella sua tabella `inquiries` con stato "Da valutare" e poi conferma il ritiro: l'ingresso cancella il contenuto (resta solo una traccia senza dati personali).
5. Nel pannello il ristoratore cambia lo stato; ogni cambio finisce nella cronologia (`activity`). Le richieste "Confermate" compaiono nell'agenda nel giorno dell'evento e, se il servizio è attivo, si scaricano come evento .ics.

Conseguenza importante: **le richieste arrivano nel gestionale solo quando qualcuno apre il pannello**. Oggi non esiste un momento in cui il sistema "sa" che è arrivata una richiesta nuova, quindi una notifica email al gestore non si può aggiungere senza cambiare questo schema (vedi sezione 7).

## 3. Le schermate

| Indirizzo | Chi entra | Cosa si vede |
|---|---|---|
| `/` (gestionale) | tutti | benvenuto, "Accedi con ChatGPT" o "Apri il tuo pannello", link alla demo |
| `/gestione` | ristoratore con accesso | se il locale non c'è: modulo "Configura il tuo locale" (nome, dominio HTTPS, informazioni). Poi il pannello: tre contatori (Ricevute, Da seguire, Confermate), agenda del mese, elenco richieste con ricerca per riferimento, cronologia recente, interruttore "Esportazione calendario", codice da incollare nel sito e link di prova |
| `/gestione/ginepro` | solo l'email impostata in `OSPITE_DEMO_OWNER_EMAIL` | lo stesso pannello sul locale finto Trattoria Ginepro, sola lettura delle impostazioni |
| `/demo.html` | tutti | hub delle demo in stile «mercato» (dal 5 dicembre, scritta da `strumenti/demo/hub.mjs`): come funziona e vetrine delle demo in `/demo/<slug>/`; nessuno script né risorsa esterna |
| `/prova.html?locale=<id>` | ristoratore | pagina interna per provare il pulsante; le richieste finiscono in "Prove" |
| `/pilota/` | chi fa il pilota | guida in inglese con video di 24 secondi per la prova a due dispositivi |
| `/` (ingresso) | tutti | una frase che rimanda al sito del ristorante |

Filtri del pannello: tipo di richieste (Dal sito del locale / Prove / Storico v4) e periodo (7 giorni, 30 giorni, dall'inizio). Si sfoglia 30 per volta.

## 4. I dati

Gestionale (D1, migrazioni `drizzle/0000`–`0004`):

- `venues`: un locale per account (`owner` è unico) con nome, dominio, informazioni, numero di revisione, servizio calendario acceso o spento.
- `inquiries`: le richieste. Campi: data di arrivo, data dell'evento (solo il giorno, **non l'ora**), ospiti, nome, email, note, stato, tipo (`live`, `test`, `legacy`), dominio di provenienza, ricevuta del browser.
- `activity`: cronologia dei cambi di stato (quando, da quale stato a quale; dal 4 dicembre anche quale gestore, vedi sezione 9e).

Ingresso: `venues` (copia di nome, dominio e informazioni, aggiornata dal gestionale) e `inbox` (richieste in attesa di ritiro).

Stati possibili: Da valutare, In lavorazione, Confermata, Archiviata. Da qualunque stato si può passare a qualunque altro; il cambio riesce solo se nel frattempo nessuno l'ha già modificato (altrimenti "La richiesta è cambiata. Aggiorna il pannello.").

## 5. Le rotte (API)

| Rotta | Sito | Uso |
|---|---|---|
| `GET /api/locale` | gestionale | dati del pannello; con `?agenda=AAAA-MM-GG` i dati dell'agenda; con `?reference=` la ricerca esatta; con `?prova=ginepro` il locale finto |
| `PUT /api/locale` | gestionale | salva le impostazioni del locale |
| `PATCH /api/locale` | gestionale | cambia uno stato oppure accende/spegne l'esportazione calendario |
| `GET /api/locale?esporta=json` o `csv` | gestionale | scarica tutti i dati del proprio locale (richieste di ogni periodo e tipo; il JSON ha anche la cronologia) |
| `GET/POST/OPTIONS /api/widget/<id>` | gestionale | versione "diretta" del pulsante (usata da `prova.html` e dalle richieste vecchie) |
| `GET/POST/OPTIONS /api/widget/<id>` | ingresso | pulsante pubblico sui siti dei locali |
| `POST /api/exchange/<id>` | ingresso | ritiro e conferma delle richieste, solo con la chiave condivisa |

Protezioni già presenti: ogni lettura e scrittura filtra per il locale dell'account; le modifiche richiedono la stessa origine (`Origin`) e l'intestazione `X-Ospite-Account` uguale all'account collegato; corpo delle richieste limitato a 12 KB; al massimo 120 richieste all'ora per locale; nei log solo il codice d'errore, mai dati o chiavi.

## 6. I test (9, tutti verdi il 3 dicembre)

In `sorgenti-v11/gestionale/tests/`. Non avviano il sito: caricano le rotte con un finto ambiente Cloudflare e un database SQLite in memoria costruito dalle migrazioni vere.

1. Conferma di ritiro persa: il gestionale riprova senza doppioni né cambi di stato.
2. Due locali ricevono una richiesta ciascuno e i riferimenti restano uguali dopo reinvio e riavvio.
3. Due gestori, pulsante anonimo, reinvio, contatori e cronologia.
4. Ogni locale riapre le proprie richieste; prove e storico separati dalle richieste vere.
5. L'agenda segue data, locale e tipo, indipendentemente dall'elenco.
6. Il file .ics ha un identificativo stabile e funziona anche a cavallo d'anno.
7. Il pulsante diretto lega ogni ricevuta al suo locale e riconosce i dati di prima della migrazione.
8. La ricerca per riferimento attraversa pagine e date ma resta nel locale e nel tipo scelti.
9. Ginepro è un locale di prova fisso, con accesso umano separato da quello temporaneo per i test automatici.

## 7. Dipendenze da ChatGPT Sites da sostituire

Elenco completo, file per file. "Peso" indica quanto lavoro serve.

| # | Cosa | Dove | Cosa fa oggi | Come si sostituisce | Peso |
|---|---|---|---|---|---|
| 1 | **Accesso con ChatGPT** | `gestionale/app/chatgpt-auth.ts`, usato da `app/page.tsx`, `app/gestione/page.tsx`, `app/gestione/ginepro/page.tsx`, `app/api/locale/route.ts` | legge le intestazioni `oai-authenticated-user-*` aggiunte da ChatGPT Sites; i percorsi `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback` li gestisce la piattaforma | accesso nostro con sessione in D1 (vedi decisione A); stessa interfaccia `getUser()` / `requireUser()` così le pagine cambiano poco | alto |
| 2 | **Sito privato** | impostazione della piattaforma, non nel codice | solo chi ha accesso al progetto apre il gestionale; su questo conta anche il commento di `demoRunner` in `lib/ginepro.ts` | con il nostro accesso il gestionale può essere pubblico: ogni pagina e rotta controlla la sessione | medio |
| 3 | **Configurazione di hosting** | `.openai/hosting.json` (gestionale, ingresso, Ginepro), letto da `vite.config.ts` | indica l'identificativo del progetto ChatGPT e il nome del database `DB` | un `wrangler.jsonc` nostro con nome del Worker, database D1, variabili; `vite.config.ts` lo legge al posto di `hosting.json` | basso |
| 4 | **Plugin di build di Sites** | `scripts/vite/sites-vite-plugin.ts` (copiato da `@openai/sites-vite-plugin`), `scripts/run-framework.mjs`, `scripts/build-verified.sh`, `scripts/sites-env.*`, `scripts/execution-profile.mjs`, `scripts/tool-environment.mjs`, `scripts/install-*`, `scripts/*-install.mjs` | finge l'accesso in locale (utente "Seedy"), prepara l'output, imposta l'ambiente di Codex/Sites | togliere; tenere solo `vinext` + `@cloudflare/vite-plugin` e script `dev`/`build`/`deploy` semplici | basso |
| 5 | **Connettori ChatGPT** | `worker/index.ts`, `lib/connector-*.ts/.mts`, `lib/connectors.ts`, `scripts/connector-preview/`, `scripts/vite/connector-preview-plugin.mjs`; nell'ingresso anche `components/connector-error.tsx` | collegamento ai connettori di ChatGPT; **nessuna funzione di Ospite li usa** | togliere; `worker/index.ts` diventa il solo `handler.fetch` di vinext | basso |
| 6 | **Indirizzi `*.chatgpt.site` scritti nel codice** | `gestionale/lib/guest-inbox.ts` (`guestOrigin`), `gestionale/lib/ginepro.ts` (dominio di Ginepro), `gestionale/public/demo.html` (canonical e anteprime social), `trattoria-ginepro/dist/index.html` (link all'area ristoratore), `trattoria-ginepro/dist/locale.js` (indirizzo di `ospite.js`) | puntano ai siti di prova su ChatGPT | variabili d'ambiente (`OSPITE_PUBLIC_URL`, `OSPITE_DEMO_SITE_URL`) e, per i file statici, un passaggio di build che sostituisce l'indirizzo | basso |
| 7 | **Variabili segrete impostate su Sites** | `cloudflare-env.d.ts` | `OSPITE_EXCHANGE_KEY`, `OSPITE_DEMO_OWNER_EMAIL`, `OSPITE_DEMO_RUN` stanno nei segreti della piattaforma | `wrangler secret put` sul nostro account; nomi vuoti in `.env.example` | basso |
| 8 | **Database D1 gestito da ChatGPT** | binding `DB` | contiene solo dati fittizi | nuovo D1 sul nostro account e migrazioni da zero; nessun dato da spostare | basso |
| 9 | **Sito Ginepro statico su Sites** | `trattoria-ginepro/` | pubblicato come sito statico | Cloudflare Pages o la cartella `public/` del Worker | basso |

Altro da sapere, non legato a ChatGPT ma da sistemare prima della pubblicazione (va nei punti "sicurezza" e "testi" del piano):

- `demo.html` carica i caratteri da Google Fonts: per la privacy in Europa è meglio servirli noi.
- L'ingresso accetta come dominio anche `http://127.0.0.1:4173` (banco di prova locale): da togliere in produzione.
- Il limite di 120 richieste all'ora è per locale: qualcuno che invia di continuo può bloccare il pulsante di un locale. Serve anche un limite per indirizzo.
- Il riferimento è un UUID di 36 caratteri: difficile da dettare al telefono. Il ramo Claude ha già un riferimento breve (`OSP-7K3Q9M`).
- La cronologia non dice chi ha fatto il cambio; con più persone nello stesso locale servirà.
- Le richieste hanno solo il giorno, non l'ora (la chat del ramo Claude chiede anche l'ora).

## 8. Decisioni prese per i prossimi punti

Prese dall'agente in modalità autonoma; si possono cambiare.

**A. Accesso del gestore: link via email, senza password.** Il gestore scrive la sua email, riceve un link valido 15 minuti, e resta collegato 30 giorni su quel dispositivo (cookie `HttpOnly`, `Secure`, `SameSite=Lax`; sessione salvata in D1 come impronta, mai in chiaro). Motivi: nessuna password da custodire o reimpostare, funziona su ogni dispositivo, e il servizio email serve comunque per le notifiche. Fino a quando Federico non crea l'account del servizio email, in prova il link si legge da un registro solo locale.

**B. Un solo sito al posto di gestionale + ingresso.** Con il nostro accesso il gestionale non deve più essere privato, quindi le rotte pubbliche del pulsante (`/api/widget`, `ospite.js`) e il pannello possono stare nello stesso Worker con lo stesso database. Motivi: niente chiave condivisa da custodire, una pubblicazione invece di due, e soprattutto la richiesta entra subito nel database, quindi la notifica email al gestore parte nel momento in cui arriva (oggi sarebbe impossibile, vedi sezione 2). La logica dei reinvii e dei riferimenti dell'ingresso si conserva. I test dello scambio (1 e 2) restano finché lo scambio esiste.

**C. Dove si lavora.** Le modifiche si fanno in una nuova cartella `gestionale/` alla radice (copia del v11), lasciando `sorgenti-v11/` intatta con le sue impronte come riferimento. `scripts/verifica.sh` farà girare i test di entrambe.

## 9. La copia di lavoro `gestionale/` (3 dicembre)

Fatte le righe 3–7 della tabella della sezione 7, solo nella copia `gestionale/` (la cartella `sorgenti-v11/` resta intatta):

- **3 · Hosting:** tolto `.openai/hosting.json`; al suo posto `gestionale/wrangler.jsonc` (Worker `ospite-gestionale`, database D1 `DB` con migrazioni da `drizzle/`, id del database segnaposto da sostituire dopo `wrangler d1 create`). `vite.config.ts` ora usa solo `vinext` e `@cloudflare/vite-plugin` con questo file.
- **4 · Plugin di build:** tolta tutta la cartella `scripts/` (plugin di Sites, avvio, installazioni, profili di Codex). Comandi nuovi in `package.json`: `dev`, `build`, `start`, `deploy`, `db:migrate:local`, `db:migrate:remote`, `test`. Le dipendenze non sono cambiate, così `package-lock.json` resta valido; `json-rpc-2.0` e `raw-body` servivano solo ai connettori e si toglieranno quando si potrà rigenerare il lock.
- **5 · Connettori:** tolti i cinque file `lib/connector*`; `worker/index.ts` passa le richieste direttamente a vinext.
- **6 · Indirizzi:** l'indirizzo dell'ingresso viene da `OSPITE_INGRESS_URL` (vuoto = scambio spento, senza chiamate) e quello di Ginepro da `OSPITE_DEMO_SITE_URL` (vuoto = `ginepro.example.invalid`, quindi il pulsante di Ginepro resta chiuso). In `demo.html` tolti canonical e `og:url`, immagine social con percorso relativo: l'indirizzo assoluto si rimette quando avremo il dominio. Il sito Ginepro statico non è ancora copiato (riga 9).
- **7 · Variabili:** nomi vuoti in `gestionale/.env.example`; in produzione i segreti con `wrangler secret put`.

Conseguenza temporanea: senza il plugin di Sites, in sviluppo locale non c'è più l'accesso finto, quindi il pannello si apre solo dopo il punto "Login proprio del gestore". Restano anche `app/chatgpt-auth.ts` (riga 1) e il sito privato (riga 2).

Test: i 9 test originali più 4 nuovi in `gestionale/tests/indipendenza.test.cjs` (nessun riferimento a Sites, ingresso e Ginepro da variabile, `wrangler.jsonc` senza segreti). Nei due test dello scambio è stata aggiunta solo la variabile `OSPITE_INGRESS_URL`. Sono in `scripts/verifica.sh`.

## 9b. Sito unico (3 dicembre, giro successivo)

Fatta la decisione B nella copia `gestionale/`: il pulsante per i clienti e il pannello stanno nello stesso Worker.

- Il gestionale aveva già la sua rotta `/api/widget/<id>` (quella "diretta" di `prova.html`), con riferimento, reinvii senza doppioni e limite di 120 richieste all'ora per locale: ora è lei la rotta pubblica. Accetta solo l'origine registrata per il locale (o il gestionale stesso, per l'anteprima interna, che finisce in «Prove»).
- `public/ospite.js` è ora quello dell'ingresso v3, che in più spiega al collaudatore che con il link di prova la richiesta finisce in «Prove».
- Il codice da incollare nel sito del locale punta al gestionale stesso quando `OSPITE_INGRESS_URL` è vuota (predefinito). Lo scambio con un ingresso separato resta solo se qualcuno imposta quella variabile.
- Con il sito unico il pannello riceve `ingress: "direct"` e non mostra più l'avviso "Ultimo aggiornamento dal widget non riuscito", che prima sarebbe comparso sempre.
- Conseguenza: la richiesta è nel database nel momento in cui arriva, quindi la notifica email al gestore ora si può fare (punto del piano).

Test: 5 nuovi in `gestionale/tests/sito-unico.test.cjs` (codice che punta a noi e pannello senza avvisi; richiesta subito nel pannello con lo stesso riferimento al reinvio e 429 se cambia il contenuto con la stessa ricevuta; nessun altro dominio o locale, nemmeno senza origine; link di prova e anteprima in «Prove»; `ospite.js` senza indirizzi fissi). Nessuna chiamata a siti esterni nei test. Provato che il primo test fallisce se si rimette il vecchio comportamento.

Da sapere: la rotta del gestionale considera "di prova" anche le richieste che arrivano dal gestionale stesso, mentre l'ingresso considerava di prova quelle da `http:`. Nel sito unico i domini dei locali sono solo `https:`, quindi il caso `http:` non può più presentarsi.

## 9c. Accesso proprio del gestore (3 dicembre, giro successivo)

Fatta la decisione A nella copia `gestionale/`: niente più accesso con ChatGPT (righe 1 e 2 della tabella della sezione 7).

Come funziona, per il gestore:
1. Apre `/accesso`, scrive l'email del locale e preme «Mandami il link».
2. Riceve un'email con un link che vale **15 minuti** e si usa **una volta sola**.
3. Il link apre una pagina con il pulsante «Entra»: solo premendolo si entra. Così gli antivirus delle email, che aprono i link da soli, non lo consumano.
4. Resta collegato **30 giorni** su quel dispositivo. «Esci» chiude la sessione anche nel database.
Il primo accesso con un'email nuova crea il suo account; il locale si crea poi dal pannello come prima.

Scelte di sicurezza:
- Nel database (`drizzle/0005_accesso_gestori.sql`: tabelle `managers`, `login_links`, `sessions`) link e sessioni sono salvati solo come impronta SHA-256; anche l'indirizzo IP di chi chiede il link è salvato solo come impronta.
- Cookie `__Host-ospite_sessione`: `HttpOnly`, `Secure`, `SameSite=Lax`, valido per tutto il sito e solo per questo dominio.
- Il token del link sta dopo il `#`, quindi non arriva ai server né ai registri; la pagina lo mette nel modulo e lo cancella dalla barra degli indirizzi.
- **Accesso su invito** (8 dicembre): entra solo chi è nella lista segreta `OSPITE_GESTORI_AMMESSI` (email esatte o `@dominio`), più il gestore della demo Ginepro. Agli altri la pagina risponde come sempre «link inviato», ma non parte nessuna email e il link non crea account. Chi viene tolto dalla lista perde subito l'accesso. Motivo: senza questo chiunque poteva aprire un locale e usare chat AI ed email a spese di Ospite, senza attivazione né canone. Resta così finché non arriva la registrazione con abbonamento (Stripe).
- Al massimo 5 link all'ora per email e 20 all'ora per indirizzo IP. La risposta è uguale per email nuove e già registrate (nessuno può scoprire chi è cliente).
- Chiedere il link, entrare e uscire funzionano solo da moduli di questo stesso sito (controllo `Origin`); il ritorno dopo l'accesso resta dentro il sito.
- Restano le protezioni del pannello: ogni lettura e scrittura filtra per il locale dell'account e l'intestazione `X-Ospite-Account` deve coincidere con l'account collegato.

Invio dell'email: **non ancora collegato**. Arriva con il punto "notifica email" del piano, quando Federico sceglie il servizio email. Fino ad allora, in sviluppo locale (`localhost` o `127.0.0.1`) con `OSPITE_ACCESSO_LINK_IN_CONSOLE=1` nel file `.env` il link si legge nel terminale; online la pagina dice "Non siamo riusciti a mandare l'email", e la variabile viene ignorata anche se impostata per errore.

File: `lib/accesso.ts` (logica), `app/sessione.ts` (al posto di `app/chatgpt-auth.ts`, stessa idea `getUser()` / `requireUser()`), `app/accesso/` (pagine), `app/api/accesso/` (chiedi, entra, esci), `app/gestione/esci.tsx`.

Test: 9 nuovi in `gestionale/tests/accesso.test.cjs`, che usano le rotte vere con un database SQLite costruito dalle migrazioni: link usabile una volta, scadenze (15 minuti, 30 giorni), token falsi, solo impronte nel database, **due gestori che vedono e modificano solo il proprio locale** (anche cercando per riferimento o fingendo l'intestazione dell'altro), «Esci», moduli da altri siti, stessa risposta per email nuove e note, limite di 5 link, registro solo su localhost, ritorno dentro il sito. Provato che i test falliscono se si toglie l'uso singolo, la scadenza della sessione, il controllo dell'intestazione, la chiusura nel database o il limite a localhost.

Da sapere:
- I file `drizzle/meta/*` (usati solo da `drizzle-kit generate`) non sono aggiornati per la migrazione 0005, perché `drizzle-kit` non si può eseguire qui. Prima di generare la prossima migrazione con `drizzle-kit`, rigenerare l'istantanea; `wrangler d1 migrations apply` invece legge solo i file `.sql` e funziona già.
- Gli account creati con ChatGPT nel vecchio database non si spostano: contiene solo dati fittizi.
- ~~La cronologia non dice ancora chi ha fatto il cambio di stato~~: fatto il 4 dicembre (sezione 9e).

## 9d. Messa online su Cloudflare (3 dicembre, giro successivo)

- **Guida:** `docs/messa-online.md`, passo passo per Federico (account gratuito, database D1, migrazioni, segreti, controllo, build, deploy, verifiche, ritorno indietro, copia dei dati).
- **Pulizia notturna:** `worker/index.ts` ha ora anche `scheduled`, lanciata ogni notte alle 03:17 UTC da `triggers.crons` in `wrangler.jsonc`. Chiama `purgeExpired` (`lib/accesso.ts`): toglie le sessioni scadute (prima restavano per sempre) e i link scaduti da più di un giorno; quelli dell'ultima ora restano perché contano per il limite di 5 all'ora. Nel registro solo i conteggi.
- **Controllo prima del deploy:** `strumenti/controllo-messa-online.mjs` (`npm run controllo:online`, e da solo come `predeploy` prima di `npm run deploy`). Blocca se il `database_id` è il segnaposto o non ha la forma giusta, se un segreto o un valore che sembra una chiave è in `vars`, se `OSPITE_ACCESSO_LINK_IN_CONSOLE` è acceso, se la data di compatibilità è nel futuro, se le migrazioni hanno buchi, se il cron è sbagliato, se `.env.example` non elenca tutte le variabili del codice o ha valori, se `.gitignore` non esclude `.env`/`.dev.vars`/`.wrangler`. Avvisa (senza bloccare) se l'email non è collegata o Ginepro non ha indirizzo. Cartella `strumenti/` e non `scripts/`, perché `scripts/` è vietata dal test di indipendenza da Sites.

Test: 6 nuovi in `tests/messa-online.test.cjs` (repository attuale = solo l'errore del segnaposto e deploy bloccato; con un id finto passa; 11 configurazioni sbagliate, ognuna trovata da sola; commenti JSONC; pulizia su SQLite dalle migrazioni con il limite orario ancora valido; Worker con `scheduled` e registro senza email né token). Provato che falliscono togliendo `scheduled`, `predeploy` o il cron, o rompendo la pulizia.

## 9e. Stati con cronologia completa (4 dicembre)

Cosa c'era già nel v11: i quattro stati (Da valutare, In lavorazione, Confermata, Archiviata), il cambio protetto da modifiche contemporanee (se lo stato è cambiato nel frattempo: «La richiesta è cambiata. Aggiorna il pannello.») e una tabella `activity` con data e nuovo stato. Mancavano lo stato di partenza, chi aveva fatto il cambio e una cronologia visibile nella scheda della richiesta.

Cosa ho aggiunto:
- **Migrazione `drizzle/0006_cronologia_stati.sql`:** due colonne in `activity`, `previous` (stato di partenza) e `manager_id` (id del gestore, non l'email). Vuote per l'arrivo di una richiesta e per le righe scritte prima. Nessun vincolo verso `managers`, così la cronologia resta leggibile anche se un gestore viene tolto.
- **Rotta `app/api/locale/route.ts`:** ogni cambio salva stato di partenza e gestore. La risposta ha `timeline`, la cronologia di ogni richiesta della pagina mostrata (le stesse 30 righe, dalla più vecchia; massimo 300 voci), e `history` («Attività recenti») con gli stessi campi. Il gestore è `te` se è chi guarda, l'email se è un altro gestore dello stesso locale, «un altro gestore» se non esiste più.
- **Pannello `app/gestione/dashboard.tsx`:** nella scheda di ogni richiesta c'è «Cronologia», per esempio «3 dic, 10:00 · Ricevuta · Da valutare», «3 dic, 11:20 · Da valutare → In lavorazione · da te». Le «Attività recenti» usano la stessa forma.

Scelta: **i passaggi restano liberi** (da qualunque stato a qualunque altro, anche riaprire un'archiviata). Il percorso tipico è Da valutare → In lavorazione → Confermata o Archiviata, ma un ristoratore che sbaglia a toccare deve poter tornare indietro subito; vietare passaggi creerebbe richieste bloccate. Ora ogni ripensamento resta scritto in cronologia, che era il motivo per cui servivano regole.

Test: 7 nuovi in `tests/cronologia.test.cjs`, con rotte vere, accesso vero con link e SQLite dalle migrazioni: passaggi con stato di partenza e gestore (e nel database solo l'id), stessa cronologia cercando per riferimento, cambio su stato vecchio o uguale rifiutato senza righe in più, riapertura di un'archiviata, isolamento tra due locali anche col riferimento, email di un altro gestore e gestore tolto, cronologia limitata alla pagina (31 richieste, due pagine, una vecchia ritrovata col riferimento), migrazione 0006 su dati vecchi. Provato che falliscono se il cambio non salva stato di partenza e gestore o se la cronologia non segue la pagina.

Da sapere: come per la 0005, i file `drizzle/meta/*` non sono aggiornati (serve `drizzle-kit`, non eseguibile qui).

## 9f. Invio email: link di accesso e avviso di nuova richiesta (4 dicembre)

Prima il link di accesso si leggeva solo nel terminale su localhost, quindi online nessun gestore poteva entrare, e il gestore non sapeva dell'arrivo di una richiesta finché non apriva il pannello.

Cosa ho aggiunto:
- **`lib/email.ts`:** invio con fornitore configurabile, scelto con `OSPITE_EMAIL_FORNITORE` (`brevo` o `resend`), mittente in `OSPITE_EMAIL_MITTENTE`, chiave segreta in `OSPITE_EMAIL_CHIAVE` (solo `wrangler secret put`; nomi vuoti in `.env.example`). Si usano le API HTTPS dei fornitori perché un Worker non apre connessioni SMTP. Ogni invio ha un tempo massimo di 8 secondi; l'oggetto è sempre su una riga (niente a-capo che altererebbero le intestazioni); nell'HTML i testi sono protetti (`<`, `&`, virgolette). Nel registro solo fornitore ed esito, mai indirizzi, chiave o link.
- **Link di accesso (`app/api/accesso/route.ts`):** con l'email configurata il link parte verso l'indirizzo scritto nel modulo, anche fuori da localhost; se il fornitore rifiuta, il gestore vede «invio non riuscito». Senza email resta il comportamento di prima (terminale solo su localhost).
- **Avviso di nuova richiesta (`lib/notifiche.ts`, chiamato da `app/api/widget/[key]/route.ts`):** parte solo per richieste nuove (un reinvio dello stesso modulo non manda un secondo avviso), solo se il locale ha un gestore con account (la demo Ginepro no). Le richieste del link di prova e dell'anteprima arrivano con «Prova ·» nell'oggetto. Sul Worker l'invio parte dopo la risposta al cliente (`waitUntil`), così il cliente non aspetta il fornitore; un errore di invio non tocca mai la richiesta, che è già salvata.
- **Controllo prima del deploy:** `OSPITE_EMAIL_CHIAVE` tra i segreti vietati in `vars`; errore se il fornitore non è `brevo`/`resend` o il mittente non è un indirizzo; avviso se l'email non è configurata; con l'email configurata ricorda di impostare la chiave.

Scelte:
- **Nell'avviso niente nome, email, telefono o note del cliente**, solo data, persone, riferimento e il pulsante «Apri il pannello». L'email passa per un fornitore esterno e resta nelle caselle (anche su telefoni condivisi); il gestore legge i dettagli nel pannello, dove serve l'accesso. Costa un tocco in più al gestore, ma riduce i dati personali in giro. Si può rivedere con i primi locali.
- **Brevo consigliato** nella guida perché è un'azienda europea (meno passaggi per la privacy); Resend resta possibile. Limiti dei piani gratuiti non verificati in questo giro: vanno controllati sui siti prima della scelta.
- Il limite di 120 richieste all'ora per locale vale anche per gli avvisi; il limite di 5 link all'ora per email e 20 per IP vale per i link.

Test: 7 nuovi in `tests/email.test.cjs` con fornitore finto (nessuna email vera): formato di Resend e Brevo, nessun invio senza configurazione completa, oggetto con a-capo ripulito, rifiuto e rete giù senza indirizzi o chiave nel registro, link di accesso spedito fuori da localhost e poi usato davvero una sola volta, un solo avviso anche col reinvio e senza dati del cliente, prove segnate, demo senza gestore, nome del locale con `<` e `&` protetto, fornitore giù senza effetti sul cliente, `waitUntil`, controllo prima del deploy. Provato che falliscono con avviso ai reinvii, nome o note del cliente nell'avviso, oggetto non ripulito, prova non segnata, HTML non protetto, indirizzo nel registro e link di accesso non spedito.

## 9g. Chat AI nel pulsante del sito (4 dicembre)

La chat del ramo Claude (`lib/agent.ts`) ora vive dentro `gestionale/`, sullo stesso Worker e lo stesso database del modulo.

Cosa c'è:
- **Pulsante (`public/ospite.js`):** terzo pulsante «Scrivi all'assistente», visibile solo se il servizio lo offre (`GET /api/widget/<id>` risponde `chat: true`). Conversazione in un riquadro con `role="log"`; Invio manda, Maiusc+Invio va a capo. All'apertura il cliente legge che risponde un assistente automatico e che il locale conferma via email (trasparenza sull'uso dell'AI). Se l'AI non risponde, il messaggio torna nel campo e si può riprovare o usare il modulo.
- **Rotta `POST /api/chat/<id>`:** stesse regole d'origine del modulo (solo il dominio del locale o l'anteprima interna, che finisce in «Prove»; vale anche `?test=1`). Accetta al massimo 20 messaggi da 1000 caratteri, l'ultimo del cliente. Nessuna conversazione salvata: la cronologia sta nel browser del cliente.
- **Assistente (`lib/chat.ts`):** istruzioni in italiano con nome e informazioni del locale (racchiuse come dati, non come ordini), data di oggi in ora italiana, regole: non inventare, non confermare, riepilogo e sì esplicito prima dell'invio, riferimento sempre scritto. Un solo strumento, `invia_richiesta` (giorno, persone, nome, email, note con ora, occasione e allergie).
- **Stesso percorso del modulo:** la richiesta passa da `lib/richieste.ts`, lo stesso salvataggio che ora usa anche il modulo. Quindi stesso riferimento, stesso limite di 120 richieste all'ora per locale, stessa cronologia e stesso avviso email al gestore. La ricevuta della chat è calcolata da conversazione e dati: se l'AI invia due volte la stessa richiesta, il cliente riceve lo stesso riferimento e il gestore un solo avviso. Se il modello si dimentica di scrivere il riferimento, lo aggiunge il server.
- **Costi e abusi:** tabella `chat_contatori` (migrazione 0007): tetto di messaggi al mese per locale (`OSPITE_AI_TETTO_MESE`, predefinito 1000) e 30 messaggi all'ora per indirizzo IP, salvato solo come impronta. Oltre il tetto il cliente viene mandato al modulo senza chiamare l'AI. La pulizia notturna toglie i contatori scaduti.
- **Accensione:** solo con il segreto `OSPITE_AI_CHIAVE` (guida `docs/messa-online.md`, passo 5c). Senza, tutto funziona come prima. Modello predefinito `claude-haiku-5-5` (`OSPITE_AI_MODELLO`), tempo massimo 20 secondi per chiamata.

Scelte:
- **Rispetto al ramo Claude** non ci sono orari, menu, pacchetti e controllo della disponibilità, perché il gestionale v11 non ha questi dati: l'assistente usa solo il testo «Informazioni» del gestore e dice che il locale valuterà la disponibilità. L'ora desiderata finisce nelle note (il gestionale salva solo il giorno). Pacchetti e disponibilità si possono aggiungere quando il gestore potrà inserirli.
- **Interruttore unico per tutto il sito**, non per locale: per ora la chat si accende per tutti con la chiave. Un interruttore nel pannello del gestore (come «Esportazione calendario») è il passo naturale quando ci saranno i prezzi (la chat è nel piano «Completo»).
- **Fuso orario fisso Europe/Rome** per «oggi»: va bene per l'Italia; per la prova a Cambridge le date relative («domani») possono sbagliare di un giorno solo tra mezzanotte e l'una.

Test: 9 nuovi in `tests/chat.test.cjs` con AI finta e fornitore email finto: chat spenta senza chiave; conversazione completa (chiave, modello, informazioni del locale, strumento, richiesta salvata, riferimento aggiunto dal server, un avviso senza dati del cliente, richiesta nel pannello, registro pulito); reinvio con stesso riferimento e un solo avviso; dati non validi con i campi da correggere; origini rifiutate, Prove e isolamento tra locali; messaggi non validi rifiutati prima dell'AI; tetti per IP e per locale; AI giù o lenta. Provato che falliscono togliendo il riferimento aggiunto, il controllo dei reinvii sull'avviso, il controllo d'origine, i tetti, la conversazione nella ricevuta, l'impronta dell'IP e scrivendo l'errore completo nel registro. I test esistenti del modulo passano invariati sul nuovo `lib/richieste.ts`. Prova del pulsante in Chromium (Playwright, 390 px, server e AI finti): due turni, errore con messaggio rimesso nel campo, stessa conversazione, nessuno scorrimento orizzontale.

## 9h. Gestionale sul telefono a 390 px (4 dicembre)

Nuovo controllo `gestionale/strumenti/telefono/schermate.mjs` (anche in `scripts/verifica.sh`): mostra in Chromium le pagine vere di `app/` a 390 × 844 con sessione, ambiente e API finti e dati fittizi, e per 16 schermate (ingresso, accesso con errore e link inviato, conferma, primo accesso, pannello, richiesta aperta, impostazioni, ricerca per riferimento, Prove vuote, errore di caricamento, Ginepro e area riservata) controlla: nessuno scorrimento orizzontale né elementi fuori schermo, comandi alti almeno 44 px (i link dentro una frase sono esclusi, come prevede WCAG 2.5.8), testo dei campi almeno 16 px (sotto, Safari su iPhone ingrandisce la pagina), nessun errore in console. Con una cartella come argomento salva gli screenshot: quelli di oggi sono in `docs/telefono/`.

Prima delle correzioni: 0 schermate su 16 a posto. Nessuno scorrimento orizzontale, ma comandi troppo piccoli per il dito: logo 38 px, menu 42 px, link «Esplora la demo», «Anteprima interna», «Prova sul sito del locale», «Come importare…» e «Apri il tuo locale» tra 20 e 25 px. Inoltre, guardando le immagini: nel pannello il logo toccava il bordo alto quando l'intestazione va a capo, l'elenco delle richieste arrivava solo dopo tutta l'agenda e la data dell'evento era scritta 2026-12-04.

Correzioni: pulsanti e menu alti almeno 44 px, logo e link isolati con la stessa altezza, margine sopra e sotto l'intestazione. Scelte: l'elenco delle richieste viene prima dell'agenda (su tutti gli schermi, perché è la cosa che il gestore apre più spesso); la data dell'evento è scritta «ven 4 dic», con l'anno solo se non è quello in corso; l'area dimostrativa riservata ha l'intestazione con il logo come le altre pagine. Dopo: 16 schermate su 16 a posto.

Provato che il controllo se ne accorge: togliendo le correzioni tornano 0 su 16; togliendo l'a capo nei paragrafi del pannello segnala «scorrimento orizzontale: larga 446 px su 390».

**Aggiunta dell'8 dicembre: niente salvato sul dispositivo.** Dopo azioni e giro con la tastiera, ogni schermata (pannello, pulsante dei clienti, demo, sito di Ospite) controlla che la pagina non abbia lasciato cookie, `localStorage`, `sessionStorage`, IndexedDB o Cache Storage. Serve a mantenere vera la promessa scritta nell'informativa e nella bozza delle condizioni di servizio (`docs/bozze/condizioni-servizio.md`, punto 8.3): il pulsante di Ospite sul sito del ristorante non obbliga il locale a chiedere il consenso ai cookie. Il cookie di sessione del gestore (tecnico, `HttpOnly`) qui non compare perché la sessione è finta. Provato che se ne accorge: aggiungendo per prova un `localStorage` e un cookie a `public/ospite.js` e un IndexedDB a `public/richiedi.js` le schermate a posto scendono da 36 a 21 (tutte quelle con il pulsante o il modulo segnalate), poi file ripristinati.

Limiti: è un test simulato in Chromium, non Safari né un telefono vero; il campo «Mese» mostra il mese in inglese perché Chromium senza interfaccia non usa la lingua italiana per quel controllo (su iPhone in italiano va visto dal vivo). La sessione, il database e le API sono finti, quindi non prova il caricamento vero.

## 9i. Revisione di sicurezza (4 dicembre)

Letto tutto il codice lato server di `gestionale/` (rotte in `app/api/`, `app/sessione.ts`, `lib/`, `worker/index.ts`) sui cinque punti del piano.

| Punto | Cosa ho trovato | Esito |
|---|---|---|
| Isolamento tra locali | Ogni lettura e scrittura del pannello parte dal locale del gestore collegato (`venues.owner`) e filtra per `venue_id`: elenco, ricerca per riferimento, agenda, cronologia, cambio di stato, impostazioni. Un id di un altro locale dà «La richiesta è cambiata» (409) senza toccare nulla. Ginepro solo per l'email dimostrativa o la prova automatica a tempo. Le richieste nuove ricevono un id diverso se la ricevuta del browser coincide con una richiesta di un altro locale. Già coperto dai test di `accesso.test.cjs` e `cronologia.test.cjs`. | a posto, nessuna modifica |
| Limiti di frequenza | Accesso: 5 link all'ora per email e 20 per IP. Chat: 30 messaggi all'ora per IP e tetto mensile per locale. **Modulo del pulsante: solo 120 richieste all'ora per locale, nessun limite per persona.** Una sola persona poteva riempire il tetto del locale (i clienti veri ricevevano «Riprova più tardi») e far arrivare al gestore 120 email di avviso all'ora. | **corretto**: massimo 20 invii all'ora per indirizzo IP, su tutti i locali insieme; oltre, risposta 429 «Troppi invii da questa connessione…», niente salvataggio e niente avviso |
| Validazione degli input | Tutti gli ingressi passano da zod con lunghezze massime (nome 120, note 1200, email 254, ospiti 1–10.000, data non passata, dominio solo HTTPS senza percorso); corpo JSON letto con un tetto in byte (12 KB, 24 KB per la chat); id e riferimenti controllati come UUID; query SQL sempre con parametri; `return_to` accetta solo percorsi interni; oggetto delle email su una riga sola e HTML protetto. | a posto, nessuna modifica |
| Intestazioni HTTP | **Nessuna intestazione di sicurezza.** Il pannello si poteva mettere dentro un iframe di un altro sito (rischio di clic ingannevoli sui pulsanti di stato). | **corretto**: ogni risposta del Worker esce con `frame-ancestors 'none'` e `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, HSTS di un anno, `Permissions-Policy` e `Cross-Origin-Opener-Policy` (`lib/sicurezza.ts`); le stesse regole in `public/_headers` per i file statici. Le intestazioni messe da una rotta (CORS del pulsante, `Cache-Control`) restano. |
| Dati personali nel registro | Il registro riceve solo codici ed esiti: fornitore email e stato HTTP, `ai-<stato>` per la chat, conteggi della pulizia notturna. Il link di accesso si stampa solo su localhost con una variabile apposta. IP salvati solo come impronta; il token del link sta dopo il `#`, quindi non esce mai come Referer. | a posto; ora c'è un test che fa passare una richiesta dal ramo di errore dell'email e controlla che nel registro non ci siano IP, nome, email, note o chiave |

Scelte:
- Tetto di 20 per IP e non più basso: dietro la stessa connessione possono esserci più persone (wifi di un ufficio, rete mobile); 20 richieste di gruppo all'ora da un solo indirizzo restano tante per un uso normale e sono un sesto del tetto del locale. Conta anche i reinvii e le prove, perché il parametro `?test=1` lo può aggiungere chiunque. I contatori stanno nella stessa tabella a scadenza della chat (`chat_contatori`, chiave `modulo-ip:<impronta>:<ora>`), pulita ogni notte: nessuna migrazione nuova.
- Niente Content-Security-Policy completa sugli script: le pagine di vinext usano script in linea e una politica non provata in un browser vero rischierebbe di rompere il pannello. Da valutare al primo deploy, guardando la console.
- HSTS senza `includeSubDomains` perché il dominio definitivo non è deciso.

Rischi rimasti (bassi, annotati per dopo):
- L'impronta SHA-256 di un indirizzo IPv4 senza segreto si può risalire provando tutti gli indirizzi. Le righe durano al massimo un giorno (contatori a fine ora o mese, link di accesso), ma una impronta con chiave segreta sarebbe meglio: servirebbe un segreto in più da impostare al deploy.
  **Risolto il 6 dicembre:** con il segreto `OSPITE_IP_CHIAVE` (`docs/messa-online.md`, passo 5b-bis) l'impronta è un HMAC-SHA-256 in `lib/richieste.ts` (`improntaIp`: modulo, servizio, chat) e in `lib/accesso.ts` (`digest` con chiave: chi chiede il link). Senza chiave resta lo SHA-256 di prima, così sviluppo locale e test non cambiano. 3 test in `tests/sicurezza.test.cjs`; la rotta `/api/servizio` ha il suo test in `tests/sito.test.cjs` (ultimo test del file).
- Fuori da Cloudflare (sviluppo locale) l'intestazione `cf-connecting-ip` manca e tutti finiscono nello stesso contatore «sconosciuto»: va bene in locale, non va messo dietro un altro proxy senza cambiarlo.
- Chiunque conosca l'id del locale e falsifichi l'intestazione `Origin` con un programma (non un browser) può comunque mandare richieste: ora al massimo 20 all'ora per indirizzo. Un CAPTCHA (es. Cloudflare Turnstile) è il passo successivo se servirà.

Test: `gestionale/tests/sicurezza.test.cjs` (5 nuovi, 61 in `gestionale/`). Il test della cronologia che manda 32 richieste ora le fa arrivare da indirizzi diversi, come clienti diversi. Provato che i nuovi test falliscono togliendo il tetto per IP, togliendo le intestazioni dal Worker, senza la copia della risposta (i redirect hanno intestazioni immutabili), salvando l'IP in chiaro e con `public/_headers` incompleto.

## 9j. Testi italiani e accessibilità (4 dicembre)

Il controllo delle schermate a 390 px (`gestionale/strumenti/telefono/schermate.mjs`, in `scripts/verifica.sh` come «schermate e accessibilità a 390 px») ora controlla anche l'accessibilità, su 20 schermate: le 16 del gestionale più 4 del pulsante dei clienti (`public/ospite.js`) mostrato sulla pagina di prova `public/prova.html` (chiuso, aperto, modulo, chat con AI finta). Controlli nuovi, scritti a mano perché non si possono installare strumenti come axe:
- contrasto del testo almeno 4,5:1 (3:1 per il testo grande), calcolato sullo sfondo vero dietro ogni scritta (WCAG 1.4.3);
- bordo dei campi almeno 3:1, perché è ciò che fa capire dove si scrive (WCAG 1.4.11);
- ogni comando ha un nome per i lettori di schermo e ogni campo un'etichetta; i riferimenti `aria-labelledby`/`aria-describedby` puntano a id esistenti; id unici; immagini con testo alternativo;
- pagina in italiano (`lang="it"`), zona principale `<main>`, un solo titolo h1 e nessun salto di livello nei titoli;
- tastiera: premendo Tab si raggiunge ogni comando visibile, anche dentro il pulsante dei clienti, e il fuoco si vede sempre (contorno di almeno 2 px).

Prima delle correzioni: 7 schermate su 20 a posto. Problemi trovati: bordi di campi e menu a tendina quasi invisibili (1,8–2:1) nel pannello e nel pulsante; con la tastiera, sul simbolo del calendario dentro i campi data e mese il contorno spariva (Chromium non applica `:focus-visible` al campo in quel momento); nel pulsante dei clienti comandi alti 43 px e campi 36 px; la pagina di prova senza `<main>`, con un link di 21 px e senza contorno del fuoco. Nessun problema di contrasto del testo né di etichette mancanti.

Correzioni: bordo di campi e menu `#6f8073` (4,2:1 sul bianco); contorno del fuoco con `:focus-within` sui campi; nel pulsante comandi e campi alti almeno 44 px; pagina di prova con `<main>`, link alto 44 px e contorno. Dopo: 20 su 20.

Testi: tolte le parole tecniche che il gestore o il cliente non conoscono. «Storico v4» → «Storico precedente»; «aggiornamento dal widget» → «dal pulsante del sito»; «nel footer» → «in fondo alla pagina (footer)»; l'interruttore del calendario dice «Attiva · premi per disattivare» invece di «Attiva · disattiva», che si poteva leggere come due comandi. Nel pulsante dei clienti «Prova del widget» → «Prova del pulsante · usa dati inventati» e «vista Prove del gestionale» → «vista «Prove» del pannello», la parola che il gestore vede davvero. La pagina di prova spiega dove si trova il pulsante («in basso a destra»).

Provato che il controllo se ne accorge: le correzioni tolte danno 7 su 20 (elenco sopra); togliendo solo `min-height` e `:focus-within` dal pulsante tornano 4 schermate con errori (43 px e fuoco invisibile sul campo data); schiarendo il testo dell'ingresso a `#9aa59d` segnala «contrasto del testo 2.34:1».

Limiti: è un test simulato in Chromium senza interfaccia, non un lettore di schermo vero (VoiceOver, TalkBack) né Safari; il nome accessibile è calcolato in modo approssimato; il contrasto salta le scritte su immagini di sfondo e i comandi disattivati (esclusi anche da WCAG). Campi data e mese restano in inglese («mm/dd/yyyy») solo perché Chromium senza interfaccia non usa l'italiano: su un telefono in italiano va visto dal vivo.

## 9k. Lingua del locale: assistente e messaggi in inglese (7 dicembre)

Per i locali di Cambridge il gestore sceglie nelle Impostazioni «Lingua per i clienti»: Italiano (predefinita) o Inglese. Si salva nella colonna `venues.lingua` (migrazione `0010_lingua_locale.sql`, valore `it` per i locali già esistenti). Il gestionale resta in italiano: la lingua riguarda solo ciò che leggono i clienti.

Con l'inglese:
- l'assistente AI riceve istruzioni in inglese (stesse 9 regole), la descrizione dello strumento `invia_richiesta` in inglese e il giorno di oggi nel fuso del Regno Unito (`Europe/London`) invece di quello italiano; il nome dello strumento e la forma dei dati non cambiano;
- il server risponde in inglese ai clienti: dati del modulo sbagliati, troppi invii, invio non disponibile, sito non configurato, chat spenta, messaggio non valido, assistente che non risponde o con troppi messaggi; se l'AI dimentica il riferimento il server aggiunge «Reference: …»;
- il codice da incollare nel sito mostrato nel gestionale aggiunge `data-lingua="en"`, così anche i testi fissi del pulsante sono in inglese; il pulsante ora mostra i messaggi del server anche in inglese (prima, in inglese, li sostituiva con un messaggio generico perché erano solo in italiano).

Testi in `lib/restaurant.ts` (`testiPer`, `FUSI`). Scelta: un solo file già usato da tutte le rotte invece di un modulo nuovo, così i banchi di prova esistenti non cambiano. Lingua e fuso vanno insieme (Italia o Regno Unito): se servirà un locale inglese in Italia si separeranno.

Restano in italiano: l'email di avviso al gestore, il gestionale, il messaggio «Widget non trovato» (arriva prima di sapere quale locale è, e il pulsante in quel caso mostra già un suo messaggio). Prova con l'AI vera non eseguita (serve la chiave).

Test: `gestionale/tests/lingua.test.cjs`, 6 test simulati (AI e fornitore email finti). Provato che falliscono togliendo le istruzioni in inglese (2 test su 6).

## 9l. Conservazione delle richieste dei clienti (7 dicembre)

Prima le richieste dei clienti (nome, email, note) restavano nel database per sempre: contro il principio di limitazione della conservazione del GDPR (art. 5.1.e). Ora la pulizia notturna (`worker/index.ts`) chiama `pulisciRichiesteVecchie` in `lib/richieste.ts`: cancella le richieste con data di invio **e** data dell'evento più vecchie di 24 mesi (`CONSERVAZIONE_RICHIESTE_MESI`), insieme alla loro cronologia (`activity`), prove comprese. Il registro scrive solo il numero di richieste tolte.

Scelta dei 24 mesi: il gestore conserva due anni di storico per i numeri e le prenotazioni fatte con molto anticipo restano fino a 24 mesi dopo l'evento. Il titolare dei dati è il ristorante: il valore va confermato dal professionista insieme all'accordo di nomina a responsabile (art. 28) e, se un locale lo chiede, si potrà rendere configurabile per locale. L'informativa del sito (`public/privacy.html`, sezione «Se hai scritto a un ristorante con Ospite») ora lo dice; versione dell'informativa `2026-12-07-bozza`.

Test: `gestionale/tests/messa-online.test.cjs`, 1 test nuovo (casi al limite: evento recente con invio vecchio, stesso giorno del limite, prove, nessuna cronologia orfana, seconda passata senza effetti) e il test del Worker esteso. Provato che falliscono se la cronologia non viene cancellata. Non eseguito su D1 vero.

## 9m. Cancellare una singola richiesta (7 dicembre)

Serve quando un cliente del ristorante chiede di cancellare i suoi dati (art. 17 GDPR; il titolare è il ristorante, Ospite esegue). Nella scheda di ogni richiesta c'è ora «Cancella richiesta»: si apre un riquadro che spiega l'effetto e chiede di **riscrivere il nome del cliente** (spazi e maiuscole non contano) prima di «Cancella per sempre». Così un tocco sbagliato sul telefono non cancella nulla.

Rotta: `DELETE /api/locale` con `{id, conferma}` (schema `cancellazione` in `lib/restaurant.ts`, campi in più rifiutati). Stessi controlli dei cambi di stato: sessione, intestazione `X-Ospite-Account`, origine uguale al sito. La richiesta si cerca solo nel locale del gestore collegato: per un altro locale risponde 404 come se non esistesse. Richiesta e cronologia (`activity`) si cancellano nella stessa transazione; sparisce quindi anche dall'agenda e dal file .ics. Nessuna traccia resta nel database; il registro scrive solo «una richiesta cancellata dal gestore», senza nome, email o riferimento. Nel locale dimostrativo Ginepro la cancellazione è rifiutata (405) e il riquadro non compare.

Scelta: niente «cestino» con recupero. Un cestino terrebbe i dati che il cliente ha chiesto di togliere; la conferma con il nome basta a evitare gli errori.

## 9n. Scaricare i dati del locale (8 dicembre)

Serve a fine contratto (l'accordo art. 28 prevede esportazione e poi cancellazione) e quando un cliente chiede una copia dei suoi dati (art. 15 e 20 GDPR). Nel pannello c'è la sezione **«Dati del locale»** con due pulsanti: **Scarica CSV** (le richieste, si apre con Excel o Fogli Google) e **Scarica JSON** (profilo del locale, richieste e cronologia di ognuna). Si scaricano tutte le richieste, di ogni periodo, comprese prove e richieste precedenti.

Rotta: `GET /api/locale?esporta=json|csv`, stessi controlli del pannello (sessione e intestazione `X-Ospite-Account`; per questo il pannello scarica con `fetch` e non con un link). Le query filtrano sempre per il locale del gestore collegato. Il codice sta in `lib/esportazione.ts`. Risposta con `Content-Disposition: attachment`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`; nome del file `ospite-dati-AAAA-MM-GG.json|csv` (senza il nome del locale). Il registro scrive solo «dati del locale scaricati dal gestore (json/csv)».

CSV: separatore virgola, BOM UTF-8 (Excel mostra bene gli accenti), intestazioni in italiano, celle tra virgolette quando serve. Un testo del cliente che inizia con `=`, `+`, `-`, `@` (o tab/a capo) riceve un apostrofo davanti: altrimenti Excel lo eseguirebbe come formula (attacco «CSV injection»). Nel locale dimostrativo Ginepro l'esportazione funziona (dati fittizi).

Test: `gestionale/tests/esportazione.test.cjs`, 6 test (contenuto del JSON con cronologia, CSV con BOM, virgolette e formule neutralizzate, isolamento tra due locali, sessione/account/formato sbagliati, richiesta cancellata assente, pulsanti nel pannello). Provato che falliscono togliendo il filtro sul locale (3 su 6) e la neutralizzazione delle formule (2 su 6). Schermata `docs/telefono/36-dati-locale.jpg`.

Test: `gestionale/tests/cancellazione.test.cjs`, 5 test simulati (cancellazione con cronologia e agenda, isolamento tra due locali, conferma sbagliata, origine estranea, account cambiato, senza sessione, campi in più, Ginepro, pannello). Provato che il test di isolamento fallisce se si toglie il filtro sul locale. Nuova schermata 35 nel controllo a 390 px; il controllo ora tratta correttamente un `summary` dentro una scheda chiusa (prima lo considerava visibile). Non eseguito su D1 vero né su un telefono vero.

## 9o. Link all'informativa privacy del locale (8 dicembre)

Il cliente lascia nome, email e dettagli nel modulo o nella chat: in quel momento deve poter leggere l'informativa del locale (art. 13 GDPR). Nelle Impostazioni c'è **«Indirizzo dell'informativa privacy (facoltativo)»**, salvato nella colonna `venues.privacy` (migrazione `0011_informativa_locale.sql`, vuota per i locali esistenti). Se è compilato, il pulsante mostra una riga con il link sotto «Invia al locale» e sotto la chat, nella lingua del pulsante; il link si apre in una nuova scheda (`rel="noopener noreferrer"`) e lo annuncia ai lettori di schermo.

Controlli: solo indirizzi `https://` con un dominio vero, senza utente e password, al massimo 500 caratteri (`indirizzoInformativa` in `lib/restaurant.ts`); campo vuoto o assente = nessun link (i pannelli vecchi continuano a funzionare). La rotta del pulsante ricontrolla il valore letto dal database e `ospite.js` crea il link come elemento DOM accettando solo `https:`, quindi un `javascript:` non arriva mai al sito del cliente. L'esportazione JSON del locale include il campo `informativa`.

Test: un test nuovo in `gestionale/tests/restaurant.test.cjs` (salvataggio e normalizzazione, isolamento tra due locali, 8 valori rifiutati, campo assente o vuoto che toglie il link, valore cattivo scritto a mano nel database non mostrato). Provato che fallisce togliendo, uno per volta, il controllo `https`, il ricontrollo nella rotta del pulsante e il salvataggio della colonna. Schermate: nuova `docs/telefono/37-pulsante-informativa.jpg`; aggiornate 11, 19, 20 e 28 (inglese). Il controllo di accessibilità ha trovato il fuoco della tastiera invisibile sul link: aggiunto `a:focus-visible`. Non eseguito su D1 vero né su un telefono vero.

## 9p. Fine del contratto: cancellare tutto un locale (8 dicembre)

L'accordo art. 28 (punto 12) e le condizioni di servizio (punto 7.2) promettono che, a fine contratto e dopo i 30 giorni per scaricare i dati, Ospite cancella tutti i dati del locale. Prima non c'era un modo sicuro per farlo: andavano scritte a mano query su sette tabelle. Ora c'è `gestionale/strumenti/fine-contratto.mjs --email <email del gestore>`: non tocca Cloudflare, scrive due file SQL in una cartella temporanea fuori dal repository (contengono l'email) e stampa i comandi `npx wrangler d1 execute ... --remote --file` da lanciare a mano: prima il conteggio (non cambia nulla), poi la cancellazione, poi di nuovo il conteggio, che deve dare tutti 0.

Cancella, in quest'ordine: cronologia delle richieste (`activity`), contatori della chat del locale (`chat_contatori` con chiave `locale:<id>:...`), richieste (`inquiries`), locale (`venues`), sessioni, link di accesso e account del gestore (`managers`). Non tocca gli altri locali, il locale dimostrativo Ginepro, i contatori per impronta IP (scadono da soli) né `richieste_servizio` (si cancellano dopo 12 mesi). Rilanciarlo non fa danni. L'email accetta solo lettere, cifre e `._%+-`, quindi non può rompere la query. Prima di usarlo: togliere l'email da `OSPITE_GESTORI_AMMESSI` (altrimenti il gestore può rientrare e ricreare il locale) e fare una copia del database (vedi `docs/messa-online.md`, «Fine del contratto con un locale»). Le copie di D1 (Time Travel) restano per il periodo previsto da Cloudflare [DA VERIFICARE] e poi spariscono.

Test: `gestionale/tests/fine-contratto.test.cjs`, 4 test simulati su SQLite costruito dalle migrazioni (cancellazione completa del locale A con B, Ginepro, contatori IP e richieste del servizio intatti, rilancio senza effetti, gestore inesistente; ogni tabella del database deve essere coperta o dichiarata non legata, così una tabella nuova fa fallire il test; 9 email cattive rifiutate; riga di comando). Provato che falliscono invertendo l'ordine locale/richieste (2 su 4), togliendo le sessioni (3 su 4) e allargando il filtro dei contatori a tutti i locali (1 su 4). Non eseguito su D1 vero.

## 9q. Esci da tutti i dispositivi (9 dicembre)

Prima «Esci» chiudeva solo la sessione del dispositivo in uso: se il gestore perdeva il telefono o entrava da un computer non suo, quella sessione restava aperta fino a 30 giorni e lui non poteva chiuderla. Ora nel pannello c'è la sezione «Accesso» con il pulsante «Esci da tutti i dispositivi»: un modulo POST verso `/api/accesso/esci` con `tutti=1`, accettato solo dallo stesso sito, che cancella tutte le sessioni del gestore (`endAllSessions` in `lib/accesso.ts`) e porta a `/accesso?uscito=tutti` con un avviso. Le sessioni degli altri gestori restano. Senza una sessione valida non cancella niente.

Test: `gestionale/tests/accesso.test.cjs`, 1 test simulato nuovo (due sessioni dello stesso gestore chiuse insieme, un altro gestore resta dentro, richiesta da un altro sito rifiutata, pannello che risponde 401 dopo, token falso senza effetti). Provato che fallisce se si chiude solo la sessione corrente o tutte le sessioni di tutti. Schermate 38 e 39 nel controllo a 390 px. Dal vivo non provato.

## 9r. Content-Security-Policy completa sulle pagine del sito (9 dicembre)

Le pagine statiche del sito di Ospite (`servizio`, `richiedi`, `grazie`, `privacy` e l'hub `demo`, con e senza `.html`) ora ricevono da `public/_headers` una politica completa (`CSP_PAGINE_SITO` in `lib/sicurezza.ts`): script, collegamenti, immagini e caratteri solo da questo sito, nessuno script in linea, moduli solo verso questo sito. È la pagina dove un ristoratore scrive nome, email e telefono: se un giorno ci finisse HTML estraneo, il browser non eseguirebbe script né manderebbe i dati altrove.

Scelte:
- Stili in linea ancora permessi (`<style>` e `style=""` scritti da `sito.mjs` e `hub.mjs`): un'impronta per pagina andrebbe rifatta a ogni modifica grafica, e uno stile non legge né spedisce i dati del modulo.
- Restano fuori il pannello (vinext ha script in linea) e le demo dei locali (`public/demo/<slug>/`, script in linea): per loro resta la politica minima di prima, da rivedere al primo deploy guardando la console.
- Cloudflare unisce con una virgola la politica di `/*` e quella della pagina: il browser le applica entrambe.

Controlli: il server delle schermate (`strumenti/telefono/schermate.mjs`) ora applica `public/_headers` come Cloudflare, quindi ogni violazione della politica compare come errore nella console e fa fallire la schermata; per le pagine del sito controlla anche che la politica arrivi davvero. Nuovo test in `tests/sicurezza.test.cjs`: direttive, un blocco per ogni pagina, pagine senza script in linea, gestori `on…=` o risorse di altri domini. Provato che falliscono con guasti messi apposta (script in linea e immagine esterna in `richiedi.html`: 4 schermate NO; blocco di `privacy.html` tolto: schermata 34 NO; `onload`, script in linea, foglio di stile esterno, `'unsafe-inline'`, blocco mancante: il test fallisce ogni volta), poi ripristinato. Non provato su Cloudflare vero né in Safari.

## 9s. Controllo dei tipi del gestionale in `scripts/verifica.sh` (9 dicembre)

Prima `scripts/verifica.sh` controllava i tipi solo del vecchio ramo Claude; il gestionale, cioè il prodotto, era controllato a mano un file per volta. Ora c'è il passo «tipi gestionale/»: `tsc` in modalità strict su `lib/`, `app/api/`, `app/sessione.ts`, `worker/` e `cloudflare-env.d.ts` (24 file). Senza pacchetti usa definizioni minime di Cloudflare (D1, `cloudflare:workers`), vinext e Next in `scripts/tipi-gestionale/`, con le firme dei pacchetti ufficiali, e zod 3.25 dall'ambiente; dopo un `npm ci` riuscito usa il `tsconfig.json` del gestionale con i pacchetti veri.

Trovato e corretto un errore di tipo vero: in `lib/accesso.ts` il risultato di `createLoginLink` univa «non valida» e «troppe richieste» in un solo caso, così `tsc` non capiva che dopo i due controlli in `app/api/accesso/route.ts` restava solo «creato» (`result.inviare`, `result.token`). Il codice funzionava, ma un controllo dei tipi alla build si sarebbe fermato. Ora sono due casi separati; nessun cambiamento di comportamento.

Provato che il passo fallisce rimettendo il tipo vecchio e cambiando apposta un campo in `lib/notifiche.ts` (errori in tre file), poi ripristinato. Restano fuori le pagine `.tsx` (servono React e Next veri) e `db/` (drizzle).

## 9t. Controllo dei tipi anche sulle pagine `.tsx` (9 dicembre)

Il passo «tipi gestionale/» ora controlla anche le 10 pagine `.tsx` di `app/` (pannello, agenda, accesso, conferma, layout): 35 file in tutto. Senza `npm ci` usa `scripts/tipi-gestionale/react.d.ts`, con gli hook di React usati, gli eventi (`onSubmit` riceve un modulo, `onChange` di una tendina riceve la tendina) e gli attributi di ogni elemento elencati uno per uno. Nessun errore nel codice attuale.

Provato che il passo fallisce con guasti messi apposta, uno per volta, poi ripristinati: `maxlength` al posto di `maxLength`, `onsubmit` al posto di `onSubmit`, un numero passato all'agenda dove serve un sì/no, un testo dove lo stato vuole un numero, un elemento generico passato a `FormData` invece del modulo, `useState<number|null>` per il token di conferma, un numero passato a `redirect`. Resta fuori `db/`, che nessun file importa (le query usano D1 direttamente in `lib/`). Le definizioni sono più larghe di quelle vere di React (non controllano, per esempio, quali figli può avere ogni elemento): il controllo completo resta quello con i pacchetti veri.

## 10. Cosa non è stato verificato

- Build di gestionale e ingresso: non eseguita (pacchetti non installabili qui).
- Chat AI con l'AI vera: non eseguita (serve la chiave di Anthropic); qualità delle risposte, rispetto delle regole e tempi non misurati. Prova del pulsante solo in Chromium con risposte finte. Se il sito del locale non è in UTF-8 e il Worker non dichiara `charset=utf-8` per `ospite.js`, gli apostrofi tipografici si vedono male (già vero prima, da controllare al primo deploy).
- Invio email vero: non eseguito (serve un account del fornitore e un dominio verificato); provato solo con un fornitore finto. Aspetto delle email nei programmi di posta non controllato. `waitUntil` di `cloudflare:workers` da confermare al primo deploy.
- Cronologia nel browser vero (aspetto della scheda, telefono): non eseguita; provata solo con test simulati sulle rotte.
- Funzionamento dal vivo su ChatGPT Sites: non riverificato in questo giro.
- Accesso con link via email nel browser vero (pagine, cookie, reindirizzamenti di vinext): non eseguito; provato solo con test simulati sulle rotte. Il controllo completo dei tipi delle pagine con React e Next non è stato eseguito (pacchetti non installabili); `lib/`, rotte API, sessione e Worker passano `tsc --strict` in `scripts/verifica.sh` (sezione 9s).
- Che vinext beta funzioni su un account Cloudflare normale fuori da Sites: da provare al primo deploy; se non funziona, il ripiego è OpenNext per Cloudflare.
- Che il plugin Cloudflare di Vite porti nel Worker finale anche la funzione `scheduled` (oltre a `fetch`) e che il Cron Trigger parta: da controllare al primo deploy (passo 8 di `docs/messa-online.md`) e con `wrangler dev --test-scheduled` in locale.
- Intestazioni di sicurezza su Cloudflare vero: non verificate. Da controllare al primo deploy con `curl -I` su una pagina, su `/api/widget/<id>` e su `/ospite.js` (file statico, regole di `public/_headers`), e che il pannello funzioni con `frame-ancestors 'none'` e `form-action 'self'`.
- Accessibilità con un lettore di schermo vero (VoiceOver su iPhone, TalkBack su Android) e in Safari: non eseguita; il controllo di `schermate.mjs` è un test simulato in Chromium (sezione 9j).
