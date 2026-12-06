# Generatore di demo

Serve a preparare in pochi minuti un mini sito di prova per un ristorante, con il pulsante di Ospite già dentro, da mostrare a chi ci chiede il servizio. Deciso in `docs/ricerca-generatori-siti.md` (sezione 4): nessun servizio esterno, nessuna spesa.

## Come si usa

1. Copia `gestionale/strumenti/demo/esempi/trattoria-del-borgo.json` e cambia i dati: nome, tipo, città, frase breve («motto»), descrizione, indirizzo, orari, menu (fino a 8 sezioni da 20 piatti), colori.
2. Dalla cartella `gestionale/`:
   `node strumenti/demo/genera.mjs percorso/dati.json`
   Il sito viene scritto in `public/demo/<slug>/index.html`, quindi dopo il deploy si apre su `https://<indirizzo del gestionale>/demo/<slug>/`.
3. Se i dati non vanno bene il comando si ferma e dice cosa correggere (campo mancante, prezzo non numerico, colori poco leggibili…).

## Hub e demo pubblicate

`node strumenti/demo/hub.mjs` (dalla cartella `gestionale/`) rigenera insieme `public/demo.html` (la hub, una vetrina per ogni file in `esempi/`) e tutte le demo in `public/demo/<slug>/`. Dopo aver cambiato il generatore o un esempio va rilanciato: il test `tests/demo-hub.test.cjs` fallisce se i file in `public/` non sono aggiornati. Una demo per un locale vero non va messa in `esempi/` senza il suo permesso scritto.

## Stili

Campo `stile` nel file di dati (se manca: `classico`). Stessi contenuti, aspetto diverso; esempi fittizi in `gestionale/strumenti/demo/esempi/`:

- `classico` (Trattoria del Borgo): sobrio, crema e serif.
- `osteria` (Osteria La Pergola): carta e inchiostro, centrato, timbro e cornice del menu.
- `notte` (Ardesia): fondo scuro, accento schiarito in automatico, sezioni numerate.
- `mercato` (Forno Matto): apertura a colori pieni, bollino, quadretti da tovaglia, cartellini del menu.

Confronto e screenshot in `docs/bozze/hub-demo/`.

## Lingua (demo in inglese per Cambridge)

Campo `lingua` nel file di dati: `it` (se manca) oppure `en`. Con `en` cambiano tutti i testi fissi della pagina (menu di navigazione, pulsanti, titoli delle sezioni, avviso «sample data», piè di pagina), il titolo diventa «… in Cambridge», i prezzi si scrivono `£14.00` (sterline se `valuta` manca) e anche il pulsante di Ospite parla inglese («Ask the restaurant», modulo, chat), perché la pagina gli passa `data-lingua="en"`. I testi del locale (nome, descrizione, menu, orari) vanno scritti già in inglese nel file di dati. Esempio fittizio: `esempi/casa-esempio-cambridge.json` (Casa Esempio, stile `osteria`), che compare nella hub come «Stile Osteria · in inglese». Screenshot a 390 px: `docs/telefono/27-demo-inglese.jpg` e `docs/telefono/28-demo-inglese-modulo.jpg`.

Cosa resta in italiano anche con `en`: i messaggi d'errore del server (il pulsante mostra al loro posto un messaggio generico in inglese), le email al gestore, il pannello del gestore e le risposte dell'assistente AI (oggi le sue istruzioni sono in italiano; non provato con la chiave vera).

## Regole che il generatore fa rispettare

- `per_locale: true` (solo insieme a `fittizio: true`): demo per un locale vero che ha chiesto il servizio, fatta da `strumenti/vendita/risposta.mjs` (vedi `docs/bozze/flusso-ci-chiedono.md`). L'avviso in cima dice che testi, piatti e prezzi sono di esempio, senza dire che il locale è inventato.

- `fittizio` va scritto sempre: `true` per dati inventati (compare in cima «Demo preparata da Ospite con dati di esempio»), `false` solo quando il locale ha dato il permesso scritto di usare i suoi dati veri.
- I colori devono essere leggibili: testo su sfondo almeno 7:1, testo bianco sul colore principale almeno 4,5:1, colore principale sullo sfondo almeno 4,5:1.
- Nessun testo dei dati diventa codice HTML; nessun font, immagine o script preso da altri siti; la pagina chiede ai motori di ricerca di non indicizzarla.
- `ospite.locale` è l'id di un locale di prova nel gestionale. Poiché la demo è ospitata nello stesso sito del gestionale, le richieste fatte dal pulsante arrivano nella vista «Prove» di quel locale e non si mescolano con quelle vere.

## Cosa c'è nella pagina

Avviso dati di esempio · nome e menu di navigazione · apertura con nome, tipo, città, frase e due pulsanti («Prenota o chiedi al locale» apre direttamente il pulsante di Ospite) · Chi siamo · Menu con prezzi · Orari e Dove siamo · pulsante «Chiedi al locale» in basso a destra.

Screenshot a 390 px: `docs/telefono/21-demo-generata.jpg` e `docs/telefono/22-demo-cta-apre-pulsante.jpg`.

## Come è controllato

- `gestionale/tests/demo-generatore.test.cjs` (12 test: 2 sugli stili, 3 sulla lingua inglese, compreso il pulsante): dati di esempio validi, pulsante incluso, nessuna risorsa esterna, testi protetti, errori leggibili, contrasto, riga di comando.
- Le schermate 21–28 del controllo a 390 px (`scripts/verifica.sh`): niente scorrimento orizzontale, comandi da 44 px, contrasto, etichette, titoli, tastiera; la 22 prova che il pulsante «Prenota o chiedi al locale» apre l'assistente.

## Limiti di oggi

- Due lingue (italiano, inglese); in inglese restano in italiano i messaggi del server e l'assistente AI (vedi sopra).
- Niente foto né mappa: si aggiungeranno solo con immagini con diritti chiari.
- Il locale di prova va creato nel gestionale vero: finché non c'è un deploy il pulsante della demo non può rispondere (provato solo con risposte finte, test simulato).
