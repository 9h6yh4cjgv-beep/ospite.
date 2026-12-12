# Sito di Ospite

Pagine pubbliche di Ospite per i ristoratori, scritte dal 5 dicembre 2026. Stanno nel Worker del gestionale, accanto alla hub delle demo.

## Cosa c'è

| Pagina | Cosa fa |
|---|---|
| `/servizio.html` | Cosa fa Ospite, come funziona in tre passi, cosa riceve il ristoratore (pulsante, pannello, assistente, pagina per chi non ha un sito), come è fatto il costo (senza cifre), domande frequenti. |
| `/richiedi.html` | Richiesta del servizio in due passaggi: 1) il locale (nome, città, tipo, sito facoltativo); 2) il contatto (nome, email, telefono e messaggio facoltativi, casella dell'informativa). |
| `/grazie.html` | Conferma dopo l'invio. |
| `/privacy.html` | Informativa per chi visita il sito e per chi usa il modulo. **Bozza** con punti `[DA COMPLETARE …]`. |

La pagina d'ingresso del gestionale (`/`) e la hub delle demo (`/demo.html`) hanno un link «Il servizio».

## Come funziona la richiesta

- Il modulo manda i dati a `/api/servizio` (`gestionale/app/api/servizio/route.ts`, regole in `gestionale/lib/servizio.ts`).
- Con JavaScript (`public/richiedi.js`): un passo alla volta, controllo dei campi prima di andare avanti, invio senza ricaricare, poi `/grazie.html`.
- Senza JavaScript: si vedono entrambe le parti, il modulo si invia lo stesso e il server risponde con un redirect alla conferma o di nuovo al modulo con il messaggio d'errore.
- Le richieste finiscono nella tabella `richieste_servizio` (migrazione `0008`) e, se è impostato il segreto `OSPITE_AVVISI_SERVIZIO`, arrivano per email a quell'indirizzo con tutti i dati per rispondere.
- Protezioni: solo dallo stesso sito; campo trappola per i programmi automatici; massimo 5 invii all'ora dalla stessa connessione (impronta dell'IP, non l'indirizzo) e 200 al giorno in tutto.
- Provenienza (campo `origine`, migrazione `0009`, dal 6 dicembre): se la persona arriva da un link marcato, per esempio `richiedi.html?utm_source=instagram&utm_campaign=a-it`, con la richiesta si salva `a-it` e l'email di avviso mostra «Origine: a-it» (oppure «diretta»). Con JavaScript la campagna si legge dall'indirizzo della pagina, o da quello della pagina del nostro sito da cui si è arrivati (es. `servizio.html?utm_campaign=a-it` → «Richiedi»); senza JavaScript il server la legge dalla pagina di partenza dell'invio. Si accettano solo lettere minuscole, cifre, `.`, `_`, `-` (massimo 60): altrimenti resta vuota, e la richiesta passa comunque. Limite: senza JavaScript, dopo un errore nel modulo la campagna si perde. Per contare: `SELECT origine, count(*) FROM richieste_servizio GROUP BY origine`.
- Le richieste si cancellano da sole dopo 12 mesi (pulizia notturna), come scritto nell'informativa.

## Scelte

- Pagine statiche scritte da `gestionale/strumenti/sito/sito.mjs`, stesso stile «mercato» e stesso CSS della hub: nessuna risorsa da altri siti, nessun cookie. Per cambiare un testo si modifica lo script e si rigenera con `node strumenti/sito/sito.mjs` (dalla cartella `gestionale/`); un test controlla che i file in `public/` siano aggiornati.
- Nessun prezzo finché Federico non decide: la pagina dice solo «costo di attivazione e canone mensile» e che il listino arriva con la risposta.
- Sulla conferma promettiamo una risposta «di solito entro due giorni lavorativi»: se è troppo stretto per Federico, si cambia in `generaGrazie`.
- Finché `BOZZA` è vero in `sito.mjs`: `noindex` su tutte le pagine (i motori di ricerca non le mostrano) e avviso in cima all'informativa. Il controllo prima del deploy (`npm run controllo:online`) avvisa finché ci sono punti `[DA COMPLETARE`.
- Per ora le richieste del servizio si leggono solo nell'email di avviso o nel database: una vista nel pannello verrà quando ci sarà un account amministratore.

## Prima di far girare il link

1. Un professionista verifica l'informativa e completa i punti tra parentesi quadre (titolare, contatto privacy, Cloudflare e trasferimenti fuori UE, fornitore email, rapporto con i ristoranti come responsabile).
2. Si mette `BOZZA=false` e si rigenera.
3. Si imposta `OSPITE_AVVISI_SERVIZIO` (guida `docs/messa-online.md`, passo 5b).

## Cosa non è ancora provato

- Pagine e modulo serviti da Cloudflare vero (prova ospitata): non eseguita.
- Invio di un'email vera a `OSPITE_AVVISI_SERVIZIO`: non eseguito (solo fornitore finto nei test).
- Safari, telefono vero, lettore di schermo: non eseguiti.
