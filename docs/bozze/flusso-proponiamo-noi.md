# Bozza · flusso «proponiamo noi»

> **Stato: BOZZA, da far verificare a un professionista prima di qualsiasi contatto.** Nessun messaggio è mai stato inviato. Scritto il 6 dicembre 2026 dall'agente, che non è un avvocato: qui sotto c'è una lettura delle fonti ufficiali, non un parere legale. Esempi solo con dati inventati.

## In breve

| | Italia | Regno Unito (Cambridge) |
|---|---|---|
| Email a freddo a un'azienda (es. `info@trattoria.it`) | **No** senza consenso preventivo, anche se l'indirizzo è pubblico | **Sì** se il destinatario è una società (Ltd, LLP), con mittente chiaro e modo di disiscriversi |
| Email a freddo a una ditta individuale | **No** | **No** (serve consenso) |
| Prima email «posso mandarvi informazioni?» | **No**: il Garante la considera già promozionale | Non serve se è una società |
| PEC presa da INI-PEC | **No** (sanzione di €20.000 nel 2021 a una microimpresa) | — |
| Messaggio su Instagram o Facebook | **No** per prudenza (trattato come l'email, da confermare) | Da verificare caso per caso |
| Lettera di carta | Possibile, con informativa e diritto di opposizione: **da verificare** | Possibile |
| Telefonata | Possibile verso numeri pubblici non iscritti al Registro delle opposizioni: **da verificare** per i numeri di aziende | Possibile se il numero non è nel TPS/CTPS |

**Conseguenza pratica:** in Italia il flusso «proponiamo noi» non può essere fatto per email. La strada consigliata è la **lettera di carta** con un indirizzo breve alla demo, e l'email solo dopo che il locale ha risposto (a quel punto diventa il flusso «ci chiedono il servizio», già pronto in `flusso-ci-chiedono.md`). A Cambridge l'email a freddo è possibile verso le società, con le regole sotto.

## Le regole, con le fonti

### Italia

- **Consenso preventivo anche tra aziende.** L'art. 130 del Codice privacy chiede il consenso preventivo del «contraente o utente» per le email promozionali; le linee guida del Garante del 4 luglio 2013 (sez. 2.2) dicono che «contraente» comprende «certamente anche le persone giuridiche». Un indirizzo `nome.cognome@locale.it` va trattato come indirizzo personale.
- **Indirizzi pubblici non bastano.** Sezione 2.5: niente messaggi promozionali senza consenso «neanche nel caso in cui i dati personali siano tratti da registri pubblici», né se si trovano su siti web o documenti conoscibili da chiunque. Vale anche per le PEC dell'indice INI-PEC.
- **La prima email non può chiedere il consenso.** Sezione 2.5: non è lecito, con un primo messaggio promozionale, chiedere il consenso o avvisare della possibilità di opporsi agli invii successivi. Il link «disiscriviti» non rimedia.
- **Precedente:** provvedimento n. 149 del 21 aprile 2021, email promozionali a PEC di avvocati prese da INI-PEC, €20.000 di sanzione a una microimpresa, divieto e cancellazione dei dati.
- **Eccezione «soft spam»** (art. 130, comma 4): vale solo per chi ci ha già dato la sua email comprando un nostro servizio, e solo per servizi analoghi. Non si applica ai locali che non conosciamo.
- **Social network:** le linee guida 2013 trattano anche lo «spam sui social», ma quella parte non è stata letta per intero: per prudenza qui si applicano le stesse regole dell'email (punto 5 da confermare).

Punti che l'agente **non** ha potuto chiarire e che il professionista deve confermare:
1. Lettera di carta a un locale con indirizzo preso dal suo sito o dalle Pagine Gialle: è lecita con informativa e diritto di opposizione? Che cosa deve contenere?
2. Telefonata al numero fisso pubblico di un locale (azienda): si applica il Registro pubblico delle opposizioni? Va consultato prima di ogni giro di chiamate?
3. Modulo di contatto sul sito del locale: un messaggio promozionale scritto lì conta come email promozionale?
4. Cosa dire nell'informativa (titolare, base giuridica, conservazione) per i dati dei locali contattati.
5. Messaggi privati promozionali su Instagram o Facebook a un locale: servono le stesse cautele dell'email?

### Regno Unito

- **PECR, società:** per le email di marketing a «corporate subscribers» (Ltd, LLP, partnership scozzesi) il consenso non serve. L'indirizzo di un dipendente di una società conta come aziendale.
- **PECR, persone:** ditte individuali e alcune partnership sono «individual subscribers»: serve il consenso (o il soft opt-in, che con un locale nuovo non c'è). **Se non si sa se è una società, va trattato come una persona.** Prima di scrivere, controllare su Companies House che sia una Ltd o LLP.
- **Ogni email:** mittente non nascosto e un indirizzo valido per disiscriversi. Chi chiede di non essere contattato va messo subito nella lista «non contattare», anche se è una società.
- **UK GDPR:** se l'indirizzo identifica una persona (`giulia@…`), servono base giuridica (interesse legittimo, con valutazione scritta), informativa e diritto assoluto di opporsi al marketing.
- **Attenzione:** la pagina dell'ICO dice che la guida è in revisione per il Data (Use and Access) Act 2025. Verificare che le regole non siano cambiate prima di partire.

## Il flusso proposto

```
1. Lista dei locali (a mano, fonti pubbliche)       solo nome del locale, indirizzo, tipo,
   in un file fuori dal repository                  forma giuridica (UK), data e fonte
        ↓
2. Controlli prima del contatto                      Italia: niente email/PEC/social.
                                                     UK: Ltd/LLP su Companies House? non in lista
                                                     «non contattare»? TPS/CTPS per i telefoni
        ↓
3. Demo sul locale                                   strumenti/vendita/risposta.mjs (stessa demo con
                                                     contenuti di esempio, indirizzo /p/<slug>-<codice>)
        ↓
4. Contatto                                          Italia: lettera di carta (testo A)
                                                     UK: email a una società (testo B)
        ↓
5. Se rispondono                                     diventa «ci chiedono il servizio»
   Se chiedono di non essere contattati              lista «non contattare», mai più
   Se non rispondono                                 Italia: nessun sollecito. UK: al massimo
                                                     un promemoria dopo 10 giorni, poi basta
```

Scelte:
- **Un solo contatto, niente sequenze automatiche.** Anche dove è lecito, una serie di solleciti a un ristoratore che non ci conosce danneggia il marchio più di quanto venda.
- **Lista minima e a scadenza.** Solo dati del locale, nessun nome di persona se non serve; cancellata dopo 6 mesi se non c'è risposta (durata da confermare col professionista). La lista «non contattare» si conserva, perché serve a rispettare l'opposizione.
- **Senza volto, ma non anonimi.** Firma «Il team di Ospite», con nome del titolare, indirizzo e contatti veri: la legge chiede un mittente riconoscibile.
- **Volumi bassi all'inizio.** Prime 10 lettere (Italia) e 10 email (Cambridge), poi si misura.

## Testo A · lettera di carta (Italia)

> Da usare solo dopo il via del professionista. Formato A4, una pagina.

**[Logo di Ospite]**
[DA COMPLETARE: titolare, indirizzo, email, partita IVA]

Spett.le Trattoria Esempio da Gino
Via Inventata 1, 00000 Città

Gentili titolari,

quante volte al giorno rispondete alla stessa domanda: «Avete posto stasera?», «Fate senza glutine?», «Si può portare il cane?»

Ospite è un pulsante che si aggiunge al sito del locale. I clienti scrivono la loro richiesta in qualsiasi momento; voi la trovate ordinata in un pannello, dal telefono o dal computer, con lo stato e la cronologia. Se lo volete, un assistente risponde alle domande frequenti con le informazioni che decidete voi.

Abbiamo preparato una demo sul vostro locale, con piatti e testi di esempio, da provare in due minuti:

**[DA COMPLETARE: indirizzo breve della demo]**

Se vi interessa, scriveteci a [DA COMPLETARE: email] o rispondete dalla demo. Se non vi interessa, non vi scriveremo più.

Cordiali saluti,
Il team di Ospite

---
*Informativa breve:* abbiamo trovato il nome e l'indirizzo del locale su [fonte]. Li usiamo solo per questa lettera e li cancelliamo entro [DA COMPLETARE] se non rispondete. Potete opporvi in qualsiasi momento scrivendo a [email]: vi togliamo subito dall'elenco. Informativa completa: [indirizzo]/privacy.html. [DA COMPLETARE dal professionista]

## Testo B · email a una società (Cambridge)

> Solo a Ltd o LLP verificate su Companies House, all'indirizzo generico del locale (`hello@`, `info@`) quando c'è.

**Subject:** A demo of Ospite for Example Kitchen

Hello,

We've made a short demo of Ospite on a sample page for Example Kitchen: [DA COMPLETARE: demo link]

Ospite adds a button to your website where guests can ask about a table, allergies or private events at any time. You see every request in one tidy dashboard, on your phone or computer, with its status and history. An optional assistant can answer common questions using only what you tell it.

If it looks useful, just reply to this email. If not, no problem: reply "no thanks" or use the link below and we won't contact you again.

Kind regards,
The Ospite team
[DA COMPLETARE: legal name of the business, postal address]

---
You're receiving this one-off email because Example Kitchen Ltd's business address is listed publicly at [source]. Unsubscribe: [DA COMPLETARE: link or reply address]. Privacy notice: [address]/privacy.html

## Controlli prima di ogni invio (anche per il professionista)

- [ ] Paese: Italia → niente email, PEC, social. Regno Unito → società verificata su Companies House.
- [ ] Il locale non è nella lista «non contattare».
- [ ] La demo si apre e dice chiaramente che i contenuti sono di esempio.
- [ ] Mittente, indirizzo postale e modo di opporsi presenti e funzionanti.
- [ ] Nessun prezzo inventato: solo il listino deciso da Federico.
- [ ] Registrato nella lista: data, canale, fonte dell'indirizzo.

## Cosa serve da Federico

1. Far leggere questo documento a un professionista (punti 1–5 sopra) prima di qualsiasi lettera o email.
2. Decidere se partire da Cambridge (email possibili) o dall'Italia (solo lettere).
3. Nome del titolare e indirizzo da mettere come mittente.

## Fonti

- Garante privacy, [Linee guida in materia di attività promozionale e contrasto allo spam, 4 luglio 2013](https://www.garanteprivacy.it/home/docweb/-/docweb-display/print/2542348) (lette circa due terzi; sezioni 2.2, 2.5, 2.7)
- Cybersecurity360, [Uso delle PEC pubblicate online per attività di marketing](https://www.cybersecurity360.it/legal/privacy-dati-personali/uso-delle-pec-pubblicate-online-per-attivita-di-marketing-cosa-devono-imparare-le-imprese/) (commento al provvedimento n. 149 del 21 aprile 2021; il provvedimento non è stato letto direttamente)
- ICO, [Business-to-business marketing](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/) (pagina in revisione per il Data (Use and Access) Act 2025)
