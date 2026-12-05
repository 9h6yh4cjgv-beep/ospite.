# Generatori di siti per le demo dei ristoranti

Ricerca del 5 dicembre 2026 (Fase 2 del piano). Domanda: conviene usare un servizio esterno per creare i mini siti demo con Ospite dentro, invece di generarli noi? Criteri: prezzo, qualità, esportazione del codice, API per generare in automatico, possibilità di inserire il pulsante di Ospite, condizioni d'uso.

Fonti lette il 5 dicembre (elenco in fondo). Molte sono pagine dei venditori o recensioni con link di affiliazione; i prezzi in promozione possono essere già scaduti. Le condizioni d'uso complete **non** sono state lette: dove scrivo «non dichiarato» vuol dire che le pagine lette non ne parlano.

## 1. In breve

**Raccomandazione: le demo le generiamo noi, con un nostro modello di pagina riempito dai dati del locale. Nessun servizio esterno per ogni demo.**

Motivi:
1. **Costo per demo.** Con un nostro modello una demo costa zero (nessun credito, nessuna chiamata AI se il testo è fisso; pochi centesimi se un'AI scrive le descrizioni). Con i servizi esterni ogni sito pubblicato richiede di solito un abbonamento proprio (Framer, Durable, GoDaddy Airo) o consuma crediti (Lovable circa 2 crediti ≈ $0,50 per una pagina con immagini, Framer circa 300 crediti per una pagina).
2. **Generazione automatica.** Il piano chiede una demo «pronta da mandare a chi ci chiede il servizio», quindi va prodotta da un programma. Quasi nessun servizio ha un'API pubblica: 10Web ce l'ha ma solo su preventivo; v0 di Vercel ha un'API in beta (fonte secondaria, non verificata). Gli altri si usano solo a mano dal loro editor.
3. **Pulsante di Ospite dentro.** Nelle pagine lette nessun servizio dice chiaramente se si può aggiungere uno `<script>` esterno, e su quale piano. Con un nostro modello il pulsante è dentro per costruzione e lo possiamo provare nei test come le altre schermate.
4. **Ospitare le demo.** Le demo possono stare come pagine statiche nello stesso Worker Cloudflare del gestionale (o su Cloudflare Pages, gratuito), senza un account in più.
5. **Rischio di dipendenza.** Prezzi e piani di questi servizi cambiano spesso (v0 e Framer hanno cambiato struttura nell'ultimo anno, le fonti si contraddicono). Un nostro modello non dipende da nessuno.

Dove i servizi esterni restano utili:
- **Disegnare il modello una volta** (o le tre direzioni visive della hub): un'ora su Lovable, Bolt o v0 col piano gratuito o un mese a ~$25, poi si esporta il codice e lo si ripulisce. È una spesa: va chiesta a Federico, e non serve per forza (il modello lo posso scrivere io).
- **Sito vero per il cliente che lo compra** (il «sito €249» del listino proposto): qui un costruttore economico con esportazione del codice, come Hostinger, potrebbe ridurre il lavoro. Da rivalutare quando Federico decide i prezzi.

## 2. Confronto

Prezzi come scritti nelle fonti, IVA esclusa dove indicato. «Annuale» = prezzo mensile con pagamento anticipato per un anno.

| Servizio | Prezzo più basso a pagamento | Limiti AI | Esportazione del codice | API per generare in automatico | Script esterno (pulsante Ospite) |
|---|---|---|---|---|---|
| **Lovable** | Pro $25/mese, 100 crediti | ~$0,25 a credito; pagina con immagini ~1,7–2 crediti | Non dichiarato per Pro (sincronizzazione Git citata solo per Enterprise) | Nessuna trovata | Sì di fatto (scrive codice), non dichiarato |
| **Bolt.new** | Pro $25/mese, da 10M token | Gratis 1M token/mese | Non dichiarato nella pagina prezzi | Nessuna trovata | Sì di fatto (scrive codice), non dichiarato |
| **v0 (Vercel)** | Premium $20/mese o simile (fonti in contrasto) | Crediti in base ai token | Non dichiarato nelle pagine lette | **API in beta** sui piani a pagamento (fonte secondaria, non verificata) | Sì di fatto (scrive codice) |
| **Framer** | Basic $10/mese annuale, $15 mensile | 1.000 crediti/mese, pagina ~300 | Non dichiarato | Nessuna | Non dichiarato |
| **Durable** | Starter $15/mese ($12 annuale; prezzi del 2024) | Rigenerazioni illimitate | Non dichiarato | Nessuna; marchio bianco su piano «Premium» senza prezzo | Non dichiarato |
| **10Web** | AI Starter $14/mese annuale | 100 crediti/mese, extra $0,40 a credito | Siti WordPress, accesso SFTP/SSH su tutti i piani | **Sì, solo su preventivo**; marchio bianco su preventivo | Editor di codice su tutti i piani, script non dichiarato |
| **Hostinger AI Builder** | Premium 1,99 €/mese su 48 mesi anticipati (95,52 €), rinnovo 9,99 €/mese; prezzi da Black Friday | 250 crediti una tantum | **Sì** nei piani a pagamento, modalità «agentica» | Nessuna specifica | Non dichiarato (c'è Google Tag Manager) |
| **GoDaddy Airo** | Starter £7,49/mese annuale, £14,99 mensile, 1 sito | 150 crediti/mese, non si accumulano | Solo piano Ultimate (£74,99/mese annuale) via GitHub | Nessuna | Non dichiarato (ha una sua chat) |
| **Wix** | Prezzi non letti (pagina dei piani non aperta) | — | Non dichiarato per il costruttore normale; Wix Studio e Headless sono prodotti per sviluppatori | Wix Headless, server MCP | Non dichiarato |
| **Emergent** | $20/mese, 100 crediti (articolo del venditore) | 50 crediti/mese per tenere un'app online | Dichiara di sì | Non dichiarata | Non dichiarato |

Funzioni specifiche per ristoranti viste: Hostinger importa il menu da PDF o foto e crea un codice QR; GoDaddy prepara menu con sezioni e simboli per le diete e collega OpenTable, Resy e altri; Wix ha menu, ordini e prenotazioni. Nessuna di queste è utile per una demo di Ospite, dove la parte che conta è il nostro pulsante.

## 3. Conto per 50 demo al mese (ipotesi)

- **Nostro modello**: 0 € di servizi; ospitalità nel Worker gratuito; eventuale AI per le descrizioni dei piatti stimata sotto 1 € in tutto (stima, non misurata).
- **Lovable/Bolt a mano**: 50 pagine × ~2 crediti = 100 crediti ≈ un mese di Pro ($25) solo per generarle, più il tempo a mano per ogni demo e il pulsante da aggiungere ogni volta; poi vanno ospitate (Lovable dice che ospitare è gratis, ma 50 progetti nell'account non sono un flusso automatico).
- **Framer/Durable/GoDaddy**: ogni sito pubblicato con dominio è un abbonamento; 50 demo pubblicate non sono sostenibili. Sul piano gratuito restano anteprime con il marchio del servizio.
- **10Web API**: prezzo solo su preventivo; servirebbe contattare il venditore (cosa che solo Federico può decidere) e i siti sono WordPress, più pesanti di quanto serve.

## 4. Decisione per il piano

- Il punto «Generatore di demo» si fa con un **nostro modello statico** (HTML e CSS senza pacchetti esterni, adatto al telefono) riempito da un file di dati (nome, città, menu fittizio, colori), con il pulsante di Ospite collegato a un locale di prova. Si controlla con lo stesso controllo delle schermate a 390 px e accessibilità già in `scripts/verifica.sh`.
- La **hub delle demo** usa lo stesso modello: le tre direzioni visive chieste da Federico diventano tre varianti del modello, così hub e generatore condividono il lavoro.
- Nessuna spesa e nessun account necessari per questi due punti.
- Da riaprire quando Federico decide i prezzi: per il «sito €249» valutare Hostinger (codice esportabile, prezzo basso ma con 48 mesi anticipati e rinnovo più caro) contro un nostro modello più completo.

## 5. Cosa non è stato verificato

- Condizioni d'uso e proprietà del codice di ogni servizio (pagine dei termini non lette).
- Prezzi correnti di v0, Wix e Durable dalle loro pagine ufficiali (lette solo fonti secondarie o vecchie).
- Validità delle offerte Hostinger dopo il Black Friday.
- Qualità reale dei siti generati: nessun servizio è stato provato (servirebbero account).

## Fonti (lette il 5 dicembre 2026)

- Lovable: [piani e crediti](https://docs.lovable.dev/introduction/plans-and-credits), [prezzi](https://lovable.dev/pricing)
- Bolt: [prezzi](https://www.bolt.new/pricing), [articolo Dupple sui prezzi, novembre 2026](https://dupple.com/learn/bolt-new-pricing)
- v0: [Vercel, nuovi prezzi di v0 (maggio 2025)](https://vercel.com/blog/updated-v0-pricing), [articolo sull'API di v0 (fonte secondaria)](https://dev.to/digitalapplied/v0-platform-api-automate-ai-app-generation-with-rest-api-4maa)
- Framer: [annuncio crediti AI e piani](https://www.framer.com/blog/ai-credits-simpler-plans-and-lower-prices/), [recensione prezzi All About Cookies](https://allaboutcookies.org/framer-pricing)
- Durable: [recensione TechRadar (2024)](https://www.techradar.com/pro/software-services/durable), [blog Durable sui costi](https://durable.com/blog/how-much-does-an-ai-website-builder-cost)
- 10Web: [prezzi](https://10web.io/ai-website-builder/pricing), [API](https://10web.io/website-builder-api/), [marchio bianco](https://10web.io/white-label-website-builder/)
- Hostinger: [prezzi AI Builder](https://www.hostinger.com/it/pricing/ai-builder), [sito per ristorante](https://www.hostinger.com/it/sito-web-per-ristorante)
- GoDaddy: [Airo per ristorazione](https://www.godaddy.com/en-uk/airo/ai-builder/solutions/food-and-beverage.md)
- Wix: [costo di un sito per ristorante](https://www.wix.com/blog/restaurant-website-cost), [llms.txt](https://www.wix.com/llms.txt)
- Emergent: [costo di un sito per ristorante](https://emergent.sh/learn/restaurant-website-cost)
