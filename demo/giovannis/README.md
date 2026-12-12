# Demo · Giovanni's Caffè and Pizzeria (Cambridge)

> Demo commerciale. **Non pubblicare** senza il permesso scritto del locale. Pagina con `noindex`.
> Fatta il 6 dicembre 2026 dal sito ufficiale e dal menù PDF. Instagram non era leggibile (accesso bloccato).

- `index.html`: la demo, un solo file. Si rigenera con `node demo/giovannis/genera.mjs` (contenuti in cima allo script).
- Controllata in Chromium a 390 px e a 1280 px (test simulato): nessuno scorrimento orizzontale, link interni funzionanti, «View menu» visibile nella prima schermata, i tre percorsi della richiesta superati. Non provata su un telefono vero né in Safari.

## Da confermare prima della pubblicazione

1. **Foto**: nessuna foto autorizzata. Pizza, tiramisù e tazza sono illustrazioni segnaposto (`data-sostituire="foto"`). Servono foto di Giovanni's: una pizza da vicino per l'apertura, Dr Johnny, Salsiccia e Friarielli, tiramisù. Per l'anteprima su WhatsApp serve anche una foto 1200×630 da indicare in `og:image` quando il sito ha un indirizzo.
2. **Prezzi delle pizze**: abbinati ai nomi in base all'ordine del testo estratto dal PDF (34 nomi, 34 coppie). Il primo prezzo è stato letto come Mini e il secondo come Regular. Vanno controllati sul PDF, soprattutto Dr Johnny £9/£16 e Salsiccia e Friarielli £10/£18.
3. **Ingredienti**: verificati solo per Dr Johnny e Salsiccia e Friarielli. Per le altre pizze la pagina rimanda al PDF.
4. **Altre sezioni del menù**: panini, ciabatta, contorni, insalate, caffè, cocktail e bibite non hanno voci né prezzi leggibili nel PDF: la pagina rimanda al PDF. Prezzi dei piatti al forno (13,95 / 12,25 / 11,95) abbinati in base all'ordine. Il tiramisù è senza prezzo.
5. **Vini**: nomi presi dal testo estratto. «Carignano · Rocca Rubia» e «Terre Brune Superiore» vanno controllati sul menù stampato.
6. **Simboli dietetici**: nel PDF compare solo (V), senza legenda. Supplementi per la base senza glutine o vegana: non indicati.
7. **Orari**: il sito indica solo apertura (8:00) e ultimo ordine (21:00 lun–gio, 22:00 ven–dom), non l'ora di chiusura.
8. **Sconto del 10% per studenti e NHS**: nel PDF è vicino alle bibite, ma non è chiaro a cosa si applica.
9. **Contatti**: non c'è un'email ufficiale. I corsi di pizza si chiedono per telefono, gli eventi privati dal modulo del sito attuale (`/#contact`). Se Giovanni ha un'email, si può preparare un messaggio già compilato.
10. **Nome**: Facebook, Deliveroo e Uber Eats usano ancora il vecchio nome «Charlie's Coffee Company»; i link per le consegne non sono nella demo.
11. **Mappa**: «Get directions» usa il link Google Maps del sito ufficiale. Va controllato che porti alla porta giusta.
