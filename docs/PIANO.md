# Ospite · piano fino al lancio

Obiettivo: il 10 gennaio 2027 Federico decide se aprire, aprire con limiti o proseguire il pilota. L'8 gennaio serve una raccomandazione scritta basata sulle prove.

Legenda: [ ] da fare · [x] fatto · [F] aspetta Federico

## Decisione aperta (prima di tutto)

- [F] Quale codice diventa la base: il gestionale v11 su ChatGPT Sites (unico collaudato) o il ramo Claude in questo repository. Proposta: v11 per le prove di dicembre, poi portare nel ramo Claude riferimento, reinvii, vista Prove ed esportazione .ics.

## Entro il 6 dicembre · prova con due gestori

- [x] Caricare nel repository lo zip dei sorgenti (gestionale v11, ingresso v3, Ginepro v1) in `sorgenti-v11/`. Fatto il 2 dicembre.
- [x] Appena c'è lo zip: verificare `VERSIONI-SHA256.txt`, rieseguire i 9 test (`OSPITE_INGRESS_CHECKOUT=../ingresso node --test tests/*.test.cjs`), registrare il risultato. 198/198 impronte e 9/9 test, 2 dicembre.
- [F] Prova del 6 dicembre sul telefono con account A e B (scheda nel documento "Ospite – Registro prove").
- [ ] Leggere i risultati della prova e registrarli in STATO.md.

## Entro il 20 dicembre · primo pilota

- [x] Ramo Claude: aggiungere riferimento visibile al cliente dopo l'invio e gestione dei reinvii (stessa richiesta = stesso record). Fatto nel codice il 2 dicembre (PR dell'agente), da provare dal vivo.
- [ ] Ramo Claude: vista "Prove" separata dalle richieste vere, contatori per periodo (7 giorni, 30 giorni, dall'inizio).
- [ ] Ramo Claude: stati "Da valutare → In lavorazione → Confermata / Archiviata" con cronologia.
- [ ] Ramo Claude: esportazione calendario .ics delle conferme.
- [ ] Ramo Claude: test automatici per isolamento tra due locali (un gestore non legge né modifica i dati di un altro).
- [x] Bozza di invito per un locale pilota italiano (in `docs/bozze/invito-pilota-italia.md`), da approvare da Federico.
- [F] Scegliere il locale pilota e ottenere l'autorizzazione scritta per il dominio.
- [F] Mettere online il ramo Claude (Vercel + Supabase + chiave Anthropic + Resend), seguendo `README.md`.

## Entro il 3 gennaio · correzioni e notifiche

- [ ] Correggere ciò che è emerso dal pilota.
- [ ] Notifica al gestore per ogni nuova richiesta (email), con prova di recapito al destinatario concordato.
- [ ] Rieseguire tutti i test e la prova a due dispositivi.

## 8 gennaio · raccomandazione

- [ ] Documento `docs/raccomandazione-8-gennaio.md`: cosa funziona con evidenza, cosa blocca l'apertura, proposta (aprire / aprire con limiti / proseguire il pilota).

## Dopo il lancio (se Federico apre)

- [ ] Controllo quotidiano: sito, chat e dashboard rispondono; segnalare problemi con proposta di correzione.
- [ ] Riepilogo settimanale: richieste ricevute, confermate, tempi di presa in carico, problemi.
- [ ] Ricerca locali candidati e bozze di proposta (mai inviate senza approvazione).
- [ ] Registrazione autonoma dei ristoratori e abbonamento (Stripe), con prezzi decisi da Federico.
- [ ] App per telefono del gestore.
