# Ospite · mettere online il gestionale (Cloudflare)

Guida passo passo per mettere il gestionale (`gestionale/`) su un **account Cloudflare nostro**, fuori da ChatGPT Sites. Scritta il 3 dicembre 2026 dall'agente. **Nessun passo è ancora stato eseguito**: l'account non esiste e da qui non si possono installare i pacchetti. L'agente non crea account e non spende: i passi segnati 👤 li fa Federico.

## Prima di cominciare: cosa serve e quando farlo

- **Quando:** il sito si può mettere online già adesso per provare le parti pubbliche (pulsante della chat per i clienti, `/demo.html`, `/prova.html`). Il **pannello del gestore** online funziona solo con l'invio email configurato (passo 5b): il link di accesso arriva per email, e con lo stesso servizio parte l'avviso al gestore per ogni nuova richiesta. Senza email il controllo del passo 6 lo ricorda con un avviso. Il codice dell'invio è pronto dal 4 dicembre (provato solo con un fornitore finto).
- **Costi:** il piano gratuito di Cloudflare comprende Workers, il database D1 e le attività programmate, con limiti giornalieri che per un pilota con pochi locali dovrebbero bastare. Prima di attivare, 👤 controllare i limiti aggiornati su cloudflare.com/plans/developer-platform. Nessuna carta di credito serve per il piano gratuito; se Cloudflare la chiede, fermarsi e decidere.
- **Sul computer:** Node.js 22.13 o più recente e Git. Tutti i comandi si lanciano nella cartella `gestionale/`.

## Il quadro in breve

Un solo **Worker** (programma che gira sui server di Cloudflare) fa tutto: sito pubblico del pulsante, pannello del gestore, API. I dati stanno in un database **D1** (SQLite) chiamato `ospite-gestionale`. Ogni notte alle 03:17 UTC il Worker toglie sessioni e link di accesso scaduti. La configurazione è in `gestionale/wrangler.jsonc`, senza segreti.

## Passi

### 1. 👤 Account Cloudflare
Creare un account su dash.cloudflare.com con un'email di Melis Lab/Ospite (non personale se possibile) e attivare la verifica in due passaggi. Piano: **Free**.

### 2. Pacchetti e collegamento all'account
```
cd gestionale
npm ci
npx wrangler login        # si apre il browser: 👤 autorizzare
npx wrangler whoami       # deve mostrare l'account giusto
```

### 3. Database D1
```
npx wrangler d1 create ospite-gestionale
```
Il comando stampa un `database_id` (forma `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`). Copiarlo in `wrangler.jsonc` al posto di `00000000-0000-4000-8000-000000000000`. L'id **non è un segreto** (senza accesso all'account non serve a nulla) e si può versionare: farlo con un commit su `sviluppo`.

### 4. Tabelle nel database
```
npx wrangler d1 migrations apply DB --remote
```
Applica le migrazioni di `drizzle/` (dalla `0000` alla `0011`; la `0010` aggiunge la lingua del locale, la `0011` l'indirizzo dell'informativa privacy del locale). Va rifatto solo quando arriva una migrazione nuova.

### 5. Variabili
- In `wrangler.jsonc`, sezione `vars`: `OSPITE_DEMO_SITE_URL` = indirizzo del sito dimostrativo di Trattoria Ginepro quando sarà online (vuoto per ora: il pulsante di Ginepro resta chiuso). `OSPITE_INGRESS_URL` resta **vuoto** (sito unico).
- Segreti, solo se servono, uno per volta (il valore si scrive quando lo chiede, non resta nel terminale né nel repository):
  ```
  npx wrangler secret put OSPITE_DEMO_OWNER_EMAIL   # email del gestore che vede il locale demo Ginepro
  ```
- **Chi può entrare nel pannello (obbligatorio):** l'accesso è su invito. Senza questo segreto nessuno può creare un account, tranne il gestore del locale demo.
  ```
  npx wrangler secret put OSPITE_GESTORI_AMMESSI    # email ammesse, separate da virgole (es. la tua e quella del locale pilota)
  ```
  Una voce come `@tuodominio.it` ammette tutte le email di quel dominio. Per aggiungere o togliere un locale si rifà lo stesso comando con la lista nuova: chi viene tolto perde subito l'accesso, anche se era già collegato. A chi non è nella lista la pagina risponde «link inviato» ma non parte nessuna email (così nessuno scopre chi è cliente).
  `OSPITE_EXCHANGE_KEY` serve solo con il vecchio ingresso separato: non impostarlo. `OSPITE_DEMO_RUN` serve solo per le prove automatiche su Ginepro: lo prepara l'agente quando servirà. `OSPITE_ACCESSO_LINK_IN_CONSOLE` **mai** in produzione (e comunque online viene ignorato).

### 5b. 👤 Invio email (link di accesso e avvisi di nuova richiesta)
Il gestionale manda due email: il link per entrare nel pannello e l'avviso «Nuova richiesta» al gestore del locale (con data, persone, riferimento e il pulsante per aprire il pannello; **senza** nome, recapiti e note del cliente, che restano nel pannello). Funziona con due fornitori, a scelta: **Brevo** (azienda europea, consigliato per la privacy) oppure **Resend**. Entrambi hanno un piano gratuito; 👤 controllare i limiti aggiornati sui loro siti prima di scegliere, e fermarsi se chiedono una carta.
1. 👤 Creare l'account presso il fornitore scelto con l'email di Melis Lab/Ospite.
2. 👤 Verificare un dominio mittente (servono il dominio e l'accesso ai suoi DNS: il fornitore indica i record da aggiungere). Senza dominio verificato le email finiscono nello spam o vengono rifiutate.
3. 👤 Creare una chiave API con il solo permesso di inviare email.
4. In `wrangler.jsonc`, sezione `vars`: `OSPITE_EMAIL_FORNITORE` = `brevo` oppure `resend`; `OSPITE_EMAIL_MITTENTE` = ad esempio `Ospite <avvisi@dominio-verificato>`.
5. La chiave come segreto (mai in `wrangler.jsonc`):
   ```
   npx wrangler secret put OSPITE_EMAIL_CHIAVE
   ```
6. Facoltativo ma consigliato: l'indirizzo che riceve le richieste del servizio dal sito di Ospite (`/richiedi.html`), anche questo come segreto perché è un indirizzo personale:
   ```
   npx wrangler secret put OSPITE_AVVISI_SERVIZIO
   ```
   Senza, le richieste restano solo nel database (tabella `richieste_servizio`, si leggono con `npx wrangler d1 execute ospite-gestionale --remote --command "SELECT * FROM richieste_servizio ORDER BY creata DESC"`).

Se il fornitore rifiuta un invio, il gestore vede «invio non riuscito» su `/accesso`; la richiesta del cliente invece viene salvata comunque. Nel registro del Worker compaiono solo fornitore ed esito (es. `[email] invio non riuscito: brevo, risposta 401`), mai indirizzi o link.

### 5b-bis. Chiave per l'impronta degli indirizzi IP (consigliata, gratuita)
Per fermare gli abusi il gestionale conta gli invii per indirizzo IP, ma salva solo un'impronta dell'indirizzo. Con questa chiave l'impronta non si può far risalire all'indirizzo nemmeno da chi legge il database. Un solo comando, la chiave la crea il computer e non serve ricordarla:
```
openssl rand -hex 32 | npx wrangler secret put OSPITE_IP_CHIAVE
```
Senza, tutto funziona lo stesso con un'impronta più debole. Se la chiave cambia, i contatori dell'ora in corso ripartono da zero (nessun altro effetto).

### 5c. 👤 Chat con l'assistente AI (facoltativa)
Senza questo passo il pulsante sul sito del locale offre solo «Informazioni» e il modulo «Gruppi ed eventi». Con la chiave compare anche «Scrivi all'assistente»: l'AI risponde con le informazioni scritte dal gestore e, quando il cliente conferma, crea la richiesta nel gestionale (stesso riferimento e stesso avviso del modulo).
1. 👤 Creare un account sulla console di Anthropic e una chiave API. Comporta una spesa a consumo: 👤 impostare un limite di spesa mensile nella console prima di accendere la chat.
2. La chiave come segreto (mai in `wrangler.jsonc`):
   ```
   npx wrangler secret put OSPITE_AI_CHIAVE
   ```
3. Facoltativo, in `vars`: `OSPITE_AI_MODELLO` (vuoto = `claude-haiku-5-5`) e `OSPITE_AI_TETTO_MESE` (vuoto = 1000 messaggi al mese per locale; oltre il tetto il cliente viene mandato al modulo). C'è anche un limite fisso di 30 messaggi all'ora per indirizzo.
Nel registro compaiono solo i codici d'errore (es. `[chat] risposta non riuscita: ai-529`), mai i messaggi dei clienti. Le conversazioni non vengono salvate sul server.

### 6. Controllo prima della pubblicazione
```
npm run controllo:online
```
Legge solo file locali e non chiama Cloudflare. Deve finire con `PRONTO: 0 errori`. Gli avvisi (Ginepro chiuso, email non configurata) non bloccano; un fornitore email scritto male o un mittente non valido invece sì. La chiave dell'email non si vede da qui (sta tra i segreti di Cloudflare): il controllo ricorda di impostarla. Lo stesso controllo parte da solo prima di `npm run deploy` e lo ferma se c'è un errore, per esempio se il `database_id` è ancora il segnaposto o se un segreto è finito in `wrangler.jsonc`.

### 7. Build e pubblicazione
```
npm run build
npm run deploy
```
Alla fine wrangler stampa l'indirizzo, del tipo `https://ospite-gestionale.<nome-account>.workers.dev`. È già in HTTPS (serve al cookie di accesso, che funziona solo in HTTPS).

### 8. Prime verifiche (5 minuti)
1. `https://…workers.dev/` si apre.
2. `/ospite.js` risponde con codice JavaScript.
3. `/demo.html` e `/prova.html` si aprono. La chat di prova vera (`/prova.html?locale=…`, con il riferimento `OSP-…` alla fine) si prova solo dopo che un gestore è entrato e ha creato il suo locale, quindi dopo la configurazione dell'email (passo 5b).
4. `/accesso` mostra il modulo con l'email. Con l'email configurata, scrivere un indirizzo di prova nostro: deve arrivare «Il tuo link per entrare in Ospite» entro un minuto (guardare anche nello spam). Senza email configurata compare l'errore di invio: è previsto.
5. Entrati nel pannello e creato un locale di prova, mandare una richiesta dal link di prova: all'indirizzo del gestore deve arrivare «Prova · Nuova richiesta: …» con lo stesso riferimento che vede il cliente.
6. In dash.cloudflare.com → Workers & Pages → `ospite-gestionale` → Settings → Triggers: compare l'attività programmata (Cron) `17 3 * * *`.

Scrivere l'esito in `docs/STATO.md` come **prova ospitata** (o chiedere all'agente di farlo dicendogli cosa si è visto).

### 9. Dominio nostro (più avanti)
Quando ci sarà il dominio (vedi Fase 5 del piano), 👤 portarlo su Cloudflare e in Workers & Pages → `ospite-gestionale` → Settings → Domains & Routes aggiungere ad esempio `app.<dominio>`. Poi il codice da incollare nei siti dei locali va rigenerato dal pannello, perché contiene l'indirizzo del gestionale.

## Se qualcosa va storto

- **Tornare alla versione precedente:** `npx wrangler deployments list` e poi `npx wrangler rollback` (torna alla pubblicazione prima). I dati del database non cambiano.
- **Copia del database:** `npx wrangler d1 export ospite-gestionale --remote --output copia.sql`. La copia contiene dati personali dei clienti dei locali: **non** metterla nel repository né in cartelle condivise.
- **Ripristino del database a un momento passato:** D1 tiene una cronologia (Time Travel); `npx wrangler d1 time-travel info ospite-gestionale` e poi `restore`. Da usare solo dopo aver fatto una copia.
- **Fine del contratto con un locale:** dopo i 30 giorni per scaricare i dati (punto 7 delle condizioni di servizio), 1) togliere la sua email da `OSPITE_GESTORI_AMMESSI` (`npx wrangler secret put OSPITE_GESTORI_AMMESSI` con la lista nuova), 2) fare una copia del database come sopra, 3) `node strumenti/fine-contratto.mjs --email <email del gestore>` e seguire i tre comandi che stampa (conteggio, cancellazione, conteggio di nuovo: tutti 0), 4) confermare al locale per email (👤) e cancellare la cartella temporanea dei file SQL.
- **Leggere gli errori dal vivo:** `npx wrangler tail` mostra il registro del Worker. Nel registro non scriviamo email né token (la pulizia notturna registra solo quanti elementi ha tolto).
- **La build fallisce o il Worker non parte:** vinext è in versione beta e non è mai stato provato fuori da ChatGPT Sites. Annotare l'errore in `docs/STATO.md`; il ripiego previsto è OpenNext per Cloudflare (vedi `docs/gestionale.md` sezione 10).

## Cosa è già pronto nel repository

| Cosa | Dove | Provato come |
|---|---|---|
| Configurazione del Worker, database, attività notturna, nessun segreto | `gestionale/wrangler.jsonc` | test simulato (`tests/messa-online.test.cjs`, `tests/indipendenza.test.cjs`) |
| Pulizia notturna di sessioni e link scaduti, richieste del servizio dopo 12 mesi, richieste dei clienti dopo 24 mesi | `gestionale/worker/index.ts`, `purgeExpired` in `gestionale/lib/accesso.ts`, `pulisciRichiesteVecchie` in `gestionale/lib/richieste.ts` | test simulato su SQLite costruito dalle migrazioni |
| Controllo prima della pubblicazione | `gestionale/strumenti/controllo-messa-online.mjs` (`npm run controllo:online`, parte da solo prima di `npm run deploy`) | test simulato con 11 configurazioni sbagliate |
| Invio email (link di accesso, avviso di nuova richiesta) con Brevo o Resend | `gestionale/lib/email.ts`, `gestionale/lib/notifiche.ts` | test simulato con fornitore finto (`tests/email.test.cjs`): nessuna email vera inviata |
| Chat AI nel pulsante (risposte e creazione delle richieste), tetti di messaggi | `gestionale/lib/chat.ts`, `gestionale/app/api/chat/[key]/route.ts`, `gestionale/public/ospite.js` | test simulato con AI finta (`tests/chat.test.cjs`) e prova del pulsante in Chromium con risposte finte; nessuna chiamata vera all'AI |
| Nomi delle variabili | `gestionale/.env.example` | controllo automatico: tutti i nomi usati dal codice, tutti vuoti |

**Non eseguiti:** account del fornitore email e invio vero, chiamata vera all'AI, `npm ci`, build, `wrangler dev`, deploy, migrazioni su D1 vero, attività programmata su Cloudflare. Tutto questo si prova la prima volta al passo 7.

## Nota tecnica per chi aggiunge migrazioni

La migrazione `0005_accesso_gestori.sql` è stata scritta a mano: wrangler la applica (legge i file `.sql` in ordine), ma `drizzle/meta/_journal.json` e le istantanee di drizzle-kit si fermano alla `0004`. Prima di usare `npm run db:generate` per una nuova migrazione, allineare le istantanee di drizzle-kit (con i pacchetti installati), altrimenti drizzle-kit proverebbe a ricreare le tabelle dell'accesso.
