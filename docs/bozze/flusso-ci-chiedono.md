# Bozza · flusso «ci chiedono il servizio»

> **Stato: BOZZA.** Nessuna email è mai stata inviata. Lo strumento prepara solo file da rileggere; l'invio lo fa Federico, a mano, dalla sua casella, finché non approva il sistema.
> Scritto il 6 dicembre 2026. Esempi solo con dati inventati.

## Lo schema

```
Ristoratore                  Sito di Ospite                  Federico (oggi a mano)
-----------                  --------------                  ----------------------
compila /richiedi.html  →    /api/servizio salva in
(2 passaggi)                 richieste_servizio e manda
                             l'avviso a OSPITE_AVVISI_SERVIZIO →  legge l'avviso
                                                                  ↓
                                                             salva la richiesta in un file JSON
                                                             (fuori dal repository) e lancia
                                                             strumenti/vendita/risposta.mjs
                                                                  ↓
                                                             cartella outputs/vendita/<slug>/:
                                                             demo, email in bozza, PROMEMORIA.md
                                                                  ↓
                                                             completa i [DA COMPLETARE], controlla
                                                             la demo, deploy con --pubblica
                                                                  ↓
riceve l'email con   ←────────────────────────────────────  invia l'email dalla sua casella
demo, servizi, prezzi
```

Promessa sul sito: risposta «di solito entro due giorni lavorativi».

## Come si usa (dalla cartella `gestionale/`)

```
node strumenti/vendita/risposta.mjs richiesta.json --base https://<indirizzo del sito> \
     --listino listino.json --locale-prova <id del locale di prova> --pubblica
```

- `richiesta.json`: la riga di `richieste_servizio` (campi `id`, `locale`, `citta`, `tipo`, `sito`, `nome`, `email`, `telefono`, `messaggio`). Esempio inventato: `strumenti/vendita/esempi/richiesta-esempio.json`.
- `--listino`: facoltativo. Senza, al posto dei prezzi resta `[DA COMPLETARE: listino …]` e lo strumento scrive «NON pronta da inviare». `strumenti/vendita/esempi/listino-esempio.json` ha le cifre dell'ipotesi di `docs/ricerca-prezzi.md` (sezione 7): **non sono decise**.
- `--locale-prova`: l'id di un locale di prova nel gestionale vero, così le richieste fatte dalla demo finiscono in «Prove». Senza, resta quello degli esempi e il promemoria lo segnala.
- `--pubblica`: copia la pagina della demo in `public/p/<slug>/`, che va online al deploy successivo all'indirizzo `/p/<slug>/`.

Escono cinque file in `outputs/vendita/<slug>/`: `dati-demo.json`, `demo.html`, `email.txt`, `email.html`, `PROMEMORIA.md` (controlli prima e dopo l'invio).

## Scelte

- **Demo sul locale, ma con contenuti di esempio.** Nome e città sono quelli della richiesta; stile, colori, menu e orari vengono da un modello per tipo di locale (trattoria → stile osteria, pizzeria → mercato, ristorante → classico, bar o bistrot → notte). In cima alla pagina: «Demo preparata da Ospite per questo locale: testi, piatti e prezzi sono di esempio». Non copiamo menu o foto dal loro sito: servirebbe il loro permesso, e la demo serve a provare il pulsante, non a rifare il sito.
- **Indirizzo non indovinabile.** `/p/<nome-del-locale>-<8 caratteri>`: il suffisso è un'impronta del riferimento della richiesta, quindi nessuno arriva alla demo di un altro locale partendo dal nome. La pagina ha `noindex`.
- **Niente nel repository.** `outputs/` e `public/p/` sono esclusi da git: contengono il nome e l'email di chi ha scritto e le demo di locali veri.
- **Email senza volto.** Firma «Il team di Ospite», come deciso per la vendita. Tono cortese con il «voi», frasi brevi, un solo invito all'azione: rispondere all'email.
- **Niente promesse non provate.** L'email elenca solo ciò che esiste nel codice (pulsante, pannello, avviso per email, assistente facoltativo). Non promette tempi di attivazione, integrazioni o prove gratuite: sono decisioni di Federico.
- **Il messaggio del ristoratore si risponde a mano.** Se nel modulo ha scritto qualcosa, l'email lo cita e lascia `[DA COMPLETARE: risposta a questa domanda]`.

## Testo dell'email (esempio inventato, senza listino)

**Oggetto:** La demo di Ospite per Trattoria Esempio da Gino

Buongiorno Mario,

grazie per aver chiesto Ospite per Trattoria Esempio da Gino. Come promesso, abbiamo preparato una demo sul vostro locale:

https://ospite.example/p/trattoria-esempio-da-gino-4f311235/

Cosa provare, da cliente, in due minuti:
- premete «Prenota o chiedi al locale» e chiedete un tavolo per 8 persone sabato sera;
- guardate il riferimento che ricevete alla fine: è quello che vedrebbe il vostro cliente;
- se volete, riscrivete la stessa richiesta: Ospite la riconosce e non crea un doppione.

Nella demo testi, piatti e prezzi sono di esempio. Il pulsante invece è quello vero.

Nel modulo ci avete scritto: «Riceviamo molte richieste per cene di gruppo il sabato. Funziona anche con WhatsApp?». [DA COMPLETARE: risposta a questa domanda]

Cosa ricevete con Ospite:
- il pulsante «Chiedi al locale» sul vostro sito, con i colori del locale (lo inseriamo noi se serve);
- un pannello, dal telefono o dal computer, con richieste, stati, cronologia, agenda e numeri del mese;
- un avviso per email a ogni nuova richiesta;
- se lo volete, un assistente che risponde ai clienti con le informazioni che scrivete voi.

Quanto costa:
- [DA COMPLETARE: listino (attivazione e canone mensile), quando Federico decide i prezzi]

Se vi interessa, rispondete a questa email: vi diciamo cosa ci serve (orari, menu, colori) e prepariamo Ospite per il vostro locale. Se avete domande, scriveteci pure.

Vi scriviamo perché avete chiesto informazioni dal modulo sul sito di Ospite: usiamo i vostri dati solo per rispondere a questa richiesta (informativa: https://ospite.example/privacy.html). Se non vi interessa, basta rispondere «no grazie» e cancelliamo la richiesta.

Un saluto,
Il team di Ospite

## Privacy e regole (da far verificare a un professionista)

- È una risposta a una richiesta fatta dal ristoratore stesso: non è una comunicazione commerciale non richiesta. La base è la richiesta dell'interessato prima di un contratto (GDPR art. 6.1.b), come scritto nella bozza di informativa (`public/privacy.html`). **Da confermare.**
- Una sola risposta, più le eventuali risposte alle sue email. Niente newsletter o solleciti ripetuti senza un consenso separato.
- Se risponde «no grazie»: si cancellano la richiesta e la demo (`public/p/<slug>/`). Comunque tutto si cancella dopo 12 mesi.

## Cosa manca per automatizzarlo (dopo l'approvazione di Federico)

1. Prezzi decisi (`listino.json` vero).
2. Account email e dominio (`docs/messa-online.md`, passo 5b) e primo deploy.
3. Una vista delle richieste del servizio nel pannello, per un account amministratore, con il pulsante «Prepara risposta» al posto della riga di comando.
4. Solo dopo, e solo se Federico lo vuole: invio dal pannello con un clic di conferma, mai automatico.

## Come è controllato

- `gestionale/tests/vendita.test.cjs` (11 test simulati): demo valida per ogni tipo di locale, avviso corretto per un locale vero, nessuna cifra senza listino, segnaposto per il messaggio, testi protetti nell'HTML, indirizzo non ricavabile dal nome, errori leggibili, riga di comando che scrive fuori dal repository, cartelle escluse da git, nessuna chiamata di rete nel codice.
- Non eseguiti: invio di un'email vera, apertura dell'email in Gmail/Outlook, demo servita da Cloudflare.
