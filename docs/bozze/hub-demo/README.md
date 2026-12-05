# Hub delle demo · tre direzioni visive (5 dicembre 2026)

Federico trovava la hub troppo semplice e stilizzata. Prima di rifarla, tre direzioni diverse, costruite come **stili del generatore di demo** (`gestionale/strumenti/demo/genera.mjs`, campo `stile`): così ogni direzione è subito anche un modello per le demo dei locali. Stessi contenuti e stessa struttura in tutte (titolo, chi siamo, menu, orari, pulsante di Ospite); cambiano palette, caratteri, impaginazione e decorazioni. Nessuna immagine o font esterno: caratteri di sistema e disegni in CSS/SVG. Locali, piatti e prezzi inventati.

| Stile | Esempio fittizio | Carattere | Computer (1280 px) | Telefono (390 px) |
|---|---|---|---|---|
| `osteria` | Osteria La Pergola | Carta e inchiostro: tutto centrato come un menu stampato, filetti doppi, timbro rotondo con tipo e città, capolettera, menu in una cornice | `1-osteria-computer.jpg` | `1-osteria-telefono.jpg` |
| `notte` | Ardesia, cucina di mare | Fondo scuro, accento schiarito color ottone, titoli ad alto contrasto, sezioni numerate 01–03, apertura alta come una locandina, menu a due colonne | `2-notte-computer.jpg` | `2-notte-telefono.jpg` |
| `mercato` | Forno Matto, pizzeria | Colori pieni: apertura rossa a tutta larghezza con titolo enorme, bollino ruotato, striscia a quadretti da tovaglia, sezioni del menu come cartellini con ombra piena | `3-mercato-computer.jpg` | `3-mercato-telefono.jpg` |

I colori arrivano dal file di dati e sono controllati per il contrasto; lo stile `notte` scambia sfondo e testo e schiarisce l'accento finché resta leggibile (test in `gestionale/tests/demo-generatore.test.cjs`).

## Scelta per la hub

**`mercato`.** È la più lontana da quella di oggi (crema, serif sottile, toni spenti: proprio ciò che Federico trovava troppo semplice), si riconosce al primo sguardo anche sul telefono e regge bene titoli e prezzi grandi. `osteria` è elegante ma resta vicina all'attuale; `notte` è adatta a locali serali e di fascia alta, meno al ristorante di quartiere che è il primo cliente di Ospite. Tutte e tre restano disponibili come stili per le demo dei singoli locali: si sceglie quella più vicina al carattere del locale.

## Hub rifatta (5 dicembre, secondo giro)

`gestionale/public/demo.html` ora è scritta da `gestionale/strumenti/demo/hub.mjs` in stile `mercato` con i colori di Ospite (crema, verde quasi nero, terracotta): apertura rossa con «Meno messaggi. Più ospiti.», «Come funziona» in tre cartellini, una vetrina per ogni esempio in `strumenti/demo/esempi/` (anteprima con i colori e il carattere della demo, poi «Apri la demo →»), «Cosa provare» da cliente e da ristoratore. Lo stesso comando scrive le demo in `public/demo/<slug>/`, così dopo il deploy i link portano a pagine vere. Nessuno script, nessun font o servizio esterno (la vecchia hub caricava Google Fonts), nessun cookie. La vecchia hub «La Corte» (chat simulata e pannello finto nel browser) è stata tolta: resta nella storia di git; le demo hanno il pulsante vero di Ospite. Screenshot: `4-hub-computer.jpg`, `4-hub-telefono.jpg`.

## Come rifare gli screenshot

Dalla cartella `gestionale/`: `node strumenti/demo/foto-stili.mjs` (serve Playwright). Le stesse pagine sono controllate a 390 px con accessibilità e tastiera nelle schermate 23–25 di `strumenti/telefono/schermate.mjs`.

## Limiti

- Screenshot fatti in Chromium su Linux: i caratteri sono i sostituti presenti qui (es. TeX Gyre Pagella al posto di Palatino, Archivo Black al posto di Arial Black). Su iPhone, Mac e Windows l'aspetto sarà un po' diverso; su Android i titoli di `mercato` usano il grassetto di sistema.
- Non provati: Safari, telefono vero, lettore di schermo.
