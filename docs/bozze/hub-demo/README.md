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

Prossimo passo: la hub (oggi `gestionale/public/demo.html`) rifatta in direzione `mercato`, con le tre demo d'esempio come vetrine.

## Come rifare gli screenshot

Dalla cartella `gestionale/`: `node strumenti/demo/foto-stili.mjs` (serve Playwright). Le stesse pagine sono controllate a 390 px con accessibilità e tastiera nelle schermate 23–25 di `strumenti/telefono/schermate.mjs`.

## Limiti

- Screenshot fatti in Chromium su Linux: i caratteri sono i sostituti presenti qui (es. TeX Gyre Pagella al posto di Palatino, Archivo Black al posto di Arial Black). Su iPhone, Mac e Windows l'aspetto sarà un po' diverso; su Android i titoli di `mercato` usano il grassetto di sistema.
- Non provati: Safari, telefono vero, lettore di schermo.
