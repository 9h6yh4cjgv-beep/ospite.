# Ospite · mettere online il gestionale (Cloudflare)

Guida passo passo per mettere il gestionale (`gestionale/`) su un **account Cloudflare nostro**, fuori da ChatGPT Sites. Scritta il 3 dicembre 2026 dall'agente. **Nessun passo è ancora stato eseguito**: l'account non esiste e da qui non si possono installare i pacchetti. L'agente non crea account e non spende: i passi segnati 👤 li fa Federico.

## Prima di cominciare: cosa serve e quando farlo

- **Quando:** il sito si può mettere online già adesso per provare le parti pubbliche (pulsante della chat per i clienti, `/demo.html`, `/prova.html`). Il **pannello del gestore** online funziona solo dopo il punto "notifica email" del piano, perché il link di accesso oggi non viene spedito (in locale si legge nel terminale). Il controllo del passo 6 lo ricorda con un avviso.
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
Applica le 6 migrazioni di `drizzle/` (dalla `0000` alla `0005`, quella dell'accesso dei gestori). Va rifatto solo quando arriva una migrazione nuova.

### 5. Variabili
- In `wrangler.jsonc`, sezione `vars`: `OSPITE_DEMO_SITE_URL` = indirizzo del sito dimostrativo di Trattoria Ginepro quando sarà online (vuoto per ora: il pulsante di Ginepro resta chiuso). `OSPITE_INGRESS_URL` resta **vuoto** (sito unico).
- Segreti, solo se servono, uno per volta (il valore si scrive quando lo chiede, non resta nel terminale né nel repository):
  ```
  npx wrangler secret put OSPITE_DEMO_OWNER_EMAIL   # email del gestore che vede il locale demo Ginepro
  ```
  `OSPITE_EXCHANGE_KEY` serve solo con il vecchio ingresso separato: non impostarlo. `OSPITE_DEMO_RUN` serve solo per le prove automatiche su Ginepro: lo prepara l'agente quando servirà. `OSPITE_ACCESSO_LINK_IN_CONSOLE` **mai** in produzione (e comunque online viene ignorato).

### 6. Controllo prima della pubblicazione
```
npm run controllo:online
```
Legge solo file locali e non chiama Cloudflare. Deve finire con `PRONTO: 0 errori`. Gli avvisi (Ginepro chiuso, email non collegata) non bloccano. Lo stesso controllo parte da solo prima di `npm run deploy` e lo ferma se c'è un errore, per esempio se il `database_id` è ancora il segnaposto o se un segreto è finito in `wrangler.jsonc`.

### 7. Build e pubblicazione
```
npm run build
npm run deploy
```
Alla fine wrangler stampa l'indirizzo, del tipo `https://ospite-gestionale.<nome-account>.workers.dev`. È già in HTTPS (serve al cookie di accesso, che funziona solo in HTTPS).

### 8. Prime verifiche (5 minuti)
1. `https://…workers.dev/` si apre.
2. `/ospite.js` risponde con codice JavaScript.
3. `/demo.html` e `/prova.html` si aprono. La chat di prova vera (`/prova.html?locale=…`, con il riferimento `OSP-…` alla fine) si prova solo dopo che un gestore è entrato e ha creato il suo locale, quindi dopo il collegamento dell'email.
4. `/accesso` mostra il modulo con l'email. Finché l'email non è collegata, dopo l'invio compare l'errore di invio: è previsto.
5. In dash.cloudflare.com → Workers & Pages → `ospite-gestionale` → Settings → Triggers: compare l'attività programmata (Cron) `17 3 * * *`.

Scrivere l'esito in `docs/STATO.md` come **prova ospitata** (o chiedere all'agente di farlo dicendogli cosa si è visto).

### 9. Dominio nostro (più avanti)
Quando ci sarà il dominio (vedi Fase 5 del piano), 👤 portarlo su Cloudflare e in Workers & Pages → `ospite-gestionale` → Settings → Domains & Routes aggiungere ad esempio `app.<dominio>`. Poi il codice da incollare nei siti dei locali va rigenerato dal pannello, perché contiene l'indirizzo del gestionale.

## Se qualcosa va storto

- **Tornare alla versione precedente:** `npx wrangler deployments list` e poi `npx wrangler rollback` (torna alla pubblicazione prima). I dati del database non cambiano.
- **Copia del database:** `npx wrangler d1 export ospite-gestionale --remote --output copia.sql`. La copia contiene dati personali dei clienti dei locali: **non** metterla nel repository né in cartelle condivise.
- **Ripristino del database a un momento passato:** D1 tiene una cronologia (Time Travel); `npx wrangler d1 time-travel info ospite-gestionale` e poi `restore`. Da usare solo dopo aver fatto una copia.
- **Leggere gli errori dal vivo:** `npx wrangler tail` mostra il registro del Worker. Nel registro non scriviamo email né token (la pulizia notturna registra solo quanti elementi ha tolto).
- **La build fallisce o il Worker non parte:** vinext è in versione beta e non è mai stato provato fuori da ChatGPT Sites. Annotare l'errore in `docs/STATO.md`; il ripiego previsto è OpenNext per Cloudflare (vedi `docs/gestionale.md` sezione 10).

## Cosa è già pronto nel repository

| Cosa | Dove | Provato come |
|---|---|---|
| Configurazione del Worker, database, attività notturna, nessun segreto | `gestionale/wrangler.jsonc` | test simulato (`tests/messa-online.test.cjs`, `tests/indipendenza.test.cjs`) |
| Pulizia notturna di sessioni e link scaduti | `gestionale/worker/index.ts`, `purgeExpired` in `gestionale/lib/accesso.ts` | test simulato su SQLite costruito dalle migrazioni |
| Controllo prima della pubblicazione | `gestionale/strumenti/controllo-messa-online.mjs` (`npm run controllo:online`, parte da solo prima di `npm run deploy`) | test simulato con 11 configurazioni sbagliate |
| Nomi delle variabili | `gestionale/.env.example` | controllo automatico: tutti i nomi usati dal codice, tutti vuoti |

**Non eseguiti:** `npm ci`, build, `wrangler dev`, deploy, migrazioni su D1 vero, attività programmata su Cloudflare. Tutto questo si prova la prima volta al passo 7.

## Nota tecnica per chi aggiunge migrazioni

La migrazione `0005_accesso_gestori.sql` è stata scritta a mano: wrangler la applica (legge i file `.sql` in ordine), ma `drizzle/meta/_journal.json` e le istantanee di drizzle-kit si fermano alla `0004`. Prima di usare `npm run db:generate` per una nuova migrazione, allineare le istantanee di drizzle-kit (con i pacchetti installati), altrimenti drizzle-kit proverebbe a ricreare le tabelle dell'accesso.
